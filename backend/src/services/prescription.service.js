import prescriptionRepository from "../repositories/prescription.repository.js";
import medicalRecordRepository from "../repositories/medical-record.repository.js";
import medicineRepository from "../repositories/medicine.repository.js";
import auditLogService from "./audit-log.service.js";
import inventoryService from "./inventory.service.js";
import prisma from "../config/prisma.js";

const statusLabel = {
  DRAFT: "Đang soạn",
  ISSUED: "Đã phát hành",
  VOIDED: "Đã hủy",
};

const statusSourceLabel = {
  USER: "Người dùng",
  BACKFILL: "Dữ liệu cũ",
};

function prescriptionAuditSnapshot(prescription) {
  if (!prescription) return null;

  return {
    id: prescription.id,
    medical_record_id: prescription.medical_record_id,
    version_number: prescription.version_number,
    status: prescription.status,
    status_source: prescription.status_source,
    previous_prescription_id: prescription.previous_prescription_id ?? null,
    note: prescription.note || null,
    late_entry_reason: prescription.late_entry_reason || null,
    created_by: prescription.created_by ?? null,
    issued_by: prescription.issued_by ?? null,
    issued_at: prescription.issued_at ?? null,
    voided_by: prescription.voided_by ?? null,
    voided_at: prescription.voided_at ?? null,
    void_reason: prescription.void_reason || null,
    items: (prescription.prescription_details || []).map((item) => ({
      medicine_id: item.medicine_id,
      quantity: item.quantity,
      price_at_sale: item.price_at_sale,
      dosage: item.dosage || null,
      instruction: item.instruction || null,
    })),
  };
}

function fullName(user) {
  return user
    ? [user.last_name, user.first_name].filter(Boolean).join(" ").trim() ||
        user.email ||
        null
    : null;
}

class PrescriptionService {
  formatPrescription(prescription) {
    if (!prescription) return null;

    const record = prescription.medical_records;
    const appointment = record?.appointments;
    const patient = appointment?.patient_profiles;
    const schedule = appointment?.schedules;
    const workplace = schedule?.doctor_workplaces;

    const items = (prescription.prescription_details || []).map((detail) => ({
      id: detail.id,
      medicine_id: detail.medicine_id,
      medicine_name: detail.medicines?.name || null,
      unit: detail.medicines?.unit || null,
      quantity: detail.quantity,
      price_at_sale: Number(detail.price_at_sale),
      line_total: Number(detail.price_at_sale) * detail.quantity,
      dosage: detail.dosage || null,
      instruction: detail.instruction || null,
    }));

    const totalAmount = items.reduce((sum, item) => sum + item.line_total, 0);
    const status = prescription.status || "DRAFT";
    const statusSource = prescription.status_source || "USER";

    return {
      id: prescription.id,
      medical_record_id: prescription.medical_record_id,
      appointment_id: record?.appointment_id || null,
      note: prescription.note || null,
      booking_code: appointment?.booking_code || null,
      patient_name: patient?.full_name || null,
      doctor_id:
        workplace?.doctor_id ||
        workplace?.doctor_profiles?.users?.id ||
        null,
      status,
      status_label: statusLabel[status] || status,
      status_source: statusSource,
      status_source_label: statusSourceLabel[statusSource] || statusSource,
      version_number: prescription.version_number || 1,
      previous_prescription_id:
        prescription.previous_prescription_id ?? null,
      is_current: !prescription.next_prescription,
      created_by: prescription.created_by ?? null,
      created_by_name: fullName(prescription.created_by_user),
      created_at: prescription.created_at,
      issued_by: prescription.issued_by ?? null,
      issued_by_name: fullName(prescription.issued_by_user),
      issued_at: prescription.issued_at ?? null,
      voided_by: prescription.voided_by ?? null,
      voided_by_name: fullName(prescription.voided_by_user),
      voided_at: prescription.voided_at ?? null,
      void_reason: prescription.void_reason || null,
      late_entry_reason: prescription.late_entry_reason || null,
      items,
      total_amount: totalAmount,
    };
  }

  parseId(id) {
    const n = Number(id);
    if (!Number.isInteger(n) || n <= 0) {
      const error = new Error("ID không hợp lệ");
      error.statusCode = 400;
      throw error;
    }
    return n;
  }

  requireText(value, message) {
    if (typeof value !== "string" || !value.trim()) {
      const error = new Error(message);
      error.statusCode = 400;
      throw error;
    }
    return value.trim();
  }

  getDoctorId(record) {
    return (
      record?.appointments?.schedules?.doctor_workplaces?.doctor_id ||
      record?.appointments?.schedules?.doctor_workplaces?.doctor_profiles?.users
        ?.id
    );
  }

  assertCanView(user, prescription) {
    const role = user.role?.name;
    if (role === "Admin") return;

    const record = prescription.medical_records;
    const doctorId = this.getDoctorId(record);
    const accountId = record?.appointments?.patient_profiles?.account_id;

    if (role === "Doctor" && Number(doctorId) === Number(user.id)) return;
    if (role === "Patient" && Number(accountId) === Number(user.id)) return;

    const error = new Error("Bạn không có quyền xem đơn thuốc này");
    error.statusCode = 403;
    throw error;
  }

  assertDoctorOwner(user, record) {
    if (user.role?.name !== "Doctor") {
      const error = new Error("Chỉ bác sĩ phụ trách được thao tác đơn thuốc");
      error.statusCode = 403;
      throw error;
    }

    if (Number(this.getDoctorId(record)) !== Number(user.id)) {
      const error = new Error("Bạn không có quyền thao tác đơn thuốc này");
      error.statusCode = 403;
      throw error;
    }
  }

  assertAppointmentNotCancelled(record) {
    if (record?.appointments?.status === "CANCELLED") {
      const error = new Error("Không thể thay đổi đơn thuốc của lịch hẹn đã hủy");
      error.statusCode = 409;
      throw error;
    }
  }

  assertCurrent(prescription) {
    if (prescription.next_prescription) {
      const error = new Error(
        "Đây không phải phiên bản hiện hành của đơn thuốc",
      );
      error.statusCode = 409;
      throw error;
    }
  }

  assertStatus(prescription, expected, message) {
    if (prescription.status !== expected) {
      const error = new Error(message);
      error.statusCode = 409;
      throw error;
    }
  }

  async resolveItems(items = []) {
    const resolved = [];

    for (const item of items) {
      const medicine = await medicineRepository.findById(item.medicine_id);
      if (!medicine) {
        const error = new Error(`Không tìm thấy thuốc ID ${item.medicine_id}`);
        error.statusCode = 404;
        throw error;
      }

      const price = medicine.price != null ? Number(medicine.price) : 0;
      const available = await inventoryService.availability(medicine.id);
      if (available < item.quantity) {
        const error = new Error(
          `Tồn khả dụng của ${medicine.name} không đủ (còn ${available})`,
        );
        error.statusCode = 409;
        throw error;
      }

      resolved.push({
        medicine_id: medicine.id,
        quantity: item.quantity,
        price_at_sale: price,
        dosage: item.dosage || null,
        instruction: item.instruction || null,
      });
    }

    return resolved;
  }

  async getById(user, id) {
    const prescriptionId = this.parseId(id);
    const prescription = await prescriptionRepository.findById(prescriptionId);
    if (!prescription) {
      const error = new Error("Không tìm thấy đơn thuốc");
      error.statusCode = 404;
      throw error;
    }

    this.assertCanView(user, prescription);
    if (user.role?.name === "Patient" && prescription.status === "DRAFT") {
      const error = new Error("Không tìm thấy đơn thuốc");
      error.statusCode = 404;
      throw error;
    }

    const response = this.formatPrescription(prescription);
    await auditLogService.record({
      userId: user.id,
      action: "VIEW",
      resource: "PRESCRIPTION",
      resourceId: prescription.id,
      metadata: {
        medicalRecordId: prescription.medical_record_id,
        appointmentId: response.appointment_id,
        versionNumber: prescription.version_number,
      },
    });
    return response;
  }

  async getByMedicalRecordId(user, medicalRecordId) {
    const recordId = this.parseId(medicalRecordId);
    const versions = await prescriptionRepository.findVersionsByMedicalRecordId(
      recordId,
    );
    if (!versions.length) {
      const error = new Error("Chưa có đơn thuốc cho bệnh án này");
      error.statusCode = 404;
      throw error;
    }

    const visible =
      user.role?.name === "Patient"
        ? versions.filter((item) => item.status !== "DRAFT")
        : versions;
    const prescription = visible.at(-1) || null;
    if (!prescription) {
      const error = new Error("Chưa có đơn thuốc cho bệnh án này");
      error.statusCode = 404;
      throw error;
    }

    this.assertCanView(user, prescription);
    const response = this.formatPrescription(prescription);
    await auditLogService.record({
      userId: user.id,
      action: "VIEW",
      resource: "PRESCRIPTION",
      resourceId: prescription.id,
      metadata: {
        medicalRecordId: prescription.medical_record_id,
        appointmentId: response.appointment_id,
        versionNumber: prescription.version_number,
      },
    });
    return response;
  }

  async getVersions(user, id) {
    const prescriptionId = this.parseId(id);
    const prescription = await prescriptionRepository.findById(prescriptionId);
    if (!prescription) {
      const error = new Error("Không tìm thấy đơn thuốc");
      error.statusCode = 404;
      throw error;
    }

    this.assertCanView(user, prescription);
    if (user.role?.name === "Patient" && prescription.status === "DRAFT") {
      const error = new Error("Không tìm thấy đơn thuốc");
      error.statusCode = 404;
      throw error;
    }

    const versions = await prescriptionRepository.findVersionsByMedicalRecordId(
      prescription.medical_record_id,
    );
    const visible =
      user.role?.name === "Patient"
        ? versions.filter((item) => item.status !== "DRAFT")
        : versions;
    return visible.map((item) => this.formatPrescription(item));
  }

  async create(user, data) {
    if (user.role?.name !== "Doctor") {
      const error = new Error("Chỉ bác sĩ được kê đơn thuốc");
      error.statusCode = 403;
      throw error;
    }

    const record = await medicalRecordRepository.findById(data.medical_record_id);
    if (!record) {
      const error = new Error("Không tìm thấy bệnh án");
      error.statusCode = 404;
      throw error;
    }

    this.assertDoctorOwner(user, record);
    this.assertAppointmentNotCancelled(record);

    const lateEntryReason =
      record.appointments?.status === "COMPLETED"
        ? this.requireText(
            data.late_entry_reason,
            "Vui lòng nhập lý do kê đơn muộn",
          )
        : null;

    const items = await this.resolveItems(data.items || []);

    let prescription;
    try {
      prescription = await prisma.$transaction(async (tx) => {
        await prescriptionRepository.lockMedicalRecord(record.id, tx);
        const existing =
          await prescriptionRepository.findVersionsByMedicalRecordId(
            record.id,
            tx,
          );
        if (existing.length > 0) {
          const error = new Error(
            "Bệnh án này đã có đơn thuốc. Vui lòng tạo phiên bản mới.",
          );
          error.statusCode = 409;
          throw error;
        }

        const created = await prescriptionRepository.create(
          {
            medical_record_id: record.id,
            note: data.note,
            status: "DRAFT",
            status_source: "USER",
            version_number: 1,
            created_by: user.id,
            late_entry_reason: lateEntryReason,
          },
          items,
          tx,
        );

        await auditLogService.create(
          {
            userId: user.id,
            action: "CREATE_PRESCRIPTION",
            resource: "PRESCRIPTION",
            resourceId: created.id,
            newValue: prescriptionAuditSnapshot(created),
            metadata: {
              medicalRecordId: record.id,
              appointmentId: record.appointment_id,
              versionNumber: created.version_number,
              lateEntry: Boolean(lateEntryReason),
              ...(lateEntryReason ? { lateEntryReason } : {}),
            },
          },
          { db: tx },
        );

        return created;
      });
    } catch (error) {
      if (error.code === "P2002") {
        const err = new Error(
          "Bệnh án này đã có đơn thuốc. Vui lòng tạo phiên bản mới.",
        );
        err.statusCode = 409;
        throw err;
      }
      throw error;
    }

    return this.formatPrescription(prescription);
  }

  async update(user, id, data) {
    const prescriptionId = this.parseId(id);

    const updated = await prisma.$transaction(async (tx) => {
      await prescriptionRepository.lock(prescriptionId, tx);
      const existing = await prescriptionRepository.findById(
        prescriptionId,
        tx,
      );
      if (!existing) {
        const error = new Error("Không tìm thấy đơn thuốc");
        error.statusCode = 404;
        throw error;
      }

      this.assertDoctorOwner(user, existing.medical_records);
      this.assertAppointmentNotCancelled(existing.medical_records);
      this.assertStatus(
        existing,
        "DRAFT",
        "Chỉ có thể sửa đơn thuốc ở trạng thái Đang soạn",
      );
      this.assertCurrent(existing);

      const items =
        data.items === undefined ? null : await this.resolveItems(data.items);
      const changed = await prescriptionRepository.updateDraft(
        prescriptionId,
        { note: data.note },
        items,
        tx,
      );

      await auditLogService.create(
        {
          userId: user.id,
          action: "UPDATE_PRESCRIPTION_DRAFT",
          resource: "PRESCRIPTION",
          resourceId: prescriptionId,
          oldValue: prescriptionAuditSnapshot(existing),
          newValue: prescriptionAuditSnapshot(changed),
          metadata: {
            medicalRecordId: changed.medical_record_id,
            versionNumber: changed.version_number,
            changedFields: [
              "note",
              ...(data.items !== undefined ? ["items"] : []),
            ],
          },
        },
        { db: tx },
      );

      return changed;
    });

    return this.formatPrescription(updated);
  }

  async assertIssueReady(prescription) {
    const details = prescription.prescription_details || [];
    if (details.length === 0) {
      const error = new Error("Đơn thuốc phải có ít nhất một loại thuốc");
      error.statusCode = 400;
      throw error;
    }

    const totalsByMedicine = new Map();

    for (const detail of details) {
      if (!detail.medicines) {
        const error = new Error(
          `Thuốc ID ${detail.medicine_id} không còn tồn tại trong hệ thống`,
        );
        error.statusCode = 400;
        throw error;
      }

      const quantity = Number(detail.quantity);
      if (!Number.isInteger(quantity) || quantity <= 0) {
        const error = new Error(
          `Số lượng thuốc ${detail.medicines.name} không hợp lệ`,
        );
        error.statusCode = 400;
        throw error;
      }

      const price = Number(detail.price_at_sale);
      if (!Number.isFinite(price) || price < 0) {
        const error = new Error(
          `Giá bán của ${detail.medicines.name} không hợp lệ`,
        );
        error.statusCode = 400;
        throw error;
      }

      totalsByMedicine.set(
        detail.medicine_id,
        (totalsByMedicine.get(detail.medicine_id) || 0) + quantity,
      );
    }

    for (const [medicineId, quantity] of totalsByMedicine.entries()) {
      const available = await inventoryService.availability(medicineId);
      if (available < quantity) {
        const detail = details.find((item) => item.medicine_id === medicineId);
        const error = new Error(
          `Tồn khả dụng của ${detail?.medicines?.name || `thuốc #${medicineId}`} không đủ (còn ${available}, cần ${quantity})`,
        );
        error.statusCode = 409;
        throw error;
      }
    }
  }

  async issue(user, id) {
    const prescriptionId = this.parseId(id);

    const issued = await prisma.$transaction(async (tx) => {
      await prescriptionRepository.lock(prescriptionId, tx);
      const existing = await prescriptionRepository.findById(
        prescriptionId,
        tx,
      );
      if (!existing) {
        const error = new Error("Không tìm thấy đơn thuốc");
        error.statusCode = 404;
        throw error;
      }

      this.assertDoctorOwner(user, existing.medical_records);
      this.assertAppointmentNotCancelled(existing.medical_records);
      this.assertStatus(
        existing,
        "DRAFT",
        "Chỉ có thể phát hành đơn thuốc ở trạng thái Đang soạn",
      );
      this.assertCurrent(existing);
      await this.assertIssueReady(existing);

      const changed = await prescriptionRepository.issue(
        prescriptionId,
        user.id,
        tx,
      );

      await auditLogService.create(
        {
          userId: user.id,
          action: "ISSUE_PRESCRIPTION",
          resource: "PRESCRIPTION",
          resourceId: prescriptionId,
          oldValue: prescriptionAuditSnapshot(existing),
          newValue: prescriptionAuditSnapshot(changed),
          metadata: {
            medicalRecordId: changed.medical_record_id,
            versionNumber: changed.version_number,
          },
        },
        { db: tx },
      );

      return changed;
    });

    return this.formatPrescription(issued);
  }

  async voidPrescription(user, id, reason) {
    const prescriptionId = this.parseId(id);
    const voidReason = this.requireText(reason, "Vui lòng nhập lý do hủy đơn thuốc");

    const voided = await prisma.$transaction(async (tx) => {
      await prescriptionRepository.lock(prescriptionId, tx);
      const existing = await prescriptionRepository.findById(
        prescriptionId,
        tx,
      );
      if (!existing) {
        const error = new Error("Không tìm thấy đơn thuốc");
        error.statusCode = 404;
        throw error;
      }

      this.assertDoctorOwner(user, existing.medical_records);
      this.assertStatus(
        existing,
        "ISSUED",
        "Chỉ có thể hủy đơn thuốc đã phát hành",
      );
      this.assertCurrent(existing);

      const changed = await prescriptionRepository.voidPrescription(
        prescriptionId,
        user.id,
        voidReason,
        tx,
      );

      await auditLogService.create(
        {
          userId: user.id,
          action: "VOID_PRESCRIPTION",
          resource: "PRESCRIPTION",
          resourceId: prescriptionId,
          oldValue: prescriptionAuditSnapshot(existing),
          newValue: prescriptionAuditSnapshot(changed),
          metadata: {
            medicalRecordId: changed.medical_record_id,
            versionNumber: changed.version_number,
            reason: voidReason,
          },
        },
        { db: tx },
      );

      return changed;
    });

    return this.formatPrescription(voided);
  }

  async createVersion(user, id, data = {}) {
    const prescriptionId = this.parseId(id);
    const reason = this.requireText(
      data.reason,
      "Vui lòng nhập lý do tạo phiên bản mới",
    );

    const created = await prisma.$transaction(async (tx) => {
      await prescriptionRepository.lock(prescriptionId, tx);
      const source = await prescriptionRepository.findById(prescriptionId, tx);
      if (!source) {
        const error = new Error("Không tìm thấy đơn thuốc");
        error.statusCode = 404;
        throw error;
      }

      this.assertDoctorOwner(user, source.medical_records);
      this.assertAppointmentNotCancelled(source.medical_records);
      if (!["ISSUED", "VOIDED"].includes(source.status)) {
        const error = new Error(
          "Chỉ có thể tạo phiên bản mới từ đơn đã phát hành hoặc đã hủy",
        );
        error.statusCode = 409;
        throw error;
      }
      this.assertCurrent(source);

      const versionNumber =
        (await prescriptionRepository.maxVersion(
          source.medical_record_id,
          tx,
        )) + 1;

      const replacement = await prescriptionRepository.create(
        {
          medical_record_id: source.medical_record_id,
          note: source.note,
          status: "DRAFT",
          status_source: "USER",
          version_number: versionNumber,
          previous_prescription_id: source.id,
          created_by: user.id,
          late_entry_reason: source.late_entry_reason,
        },
        [],
        tx,
      );

      await prescriptionRepository.copyDetails(source.id, replacement.id, tx);
      const hydrated = await prescriptionRepository.findById(
        replacement.id,
        tx,
      );

      await auditLogService.create(
        {
          userId: user.id,
          action: "CREATE_PRESCRIPTION_VERSION",
          resource: "PRESCRIPTION",
          resourceId: hydrated.id,
          oldValue: prescriptionAuditSnapshot(source),
          newValue: prescriptionAuditSnapshot(hydrated),
          metadata: {
            medicalRecordId: hydrated.medical_record_id,
            sourcePrescriptionId: source.id,
            versionNumber: hydrated.version_number,
            reason,
          },
        },
        { db: tx },
      );

      return hydrated;
    });

    return this.formatPrescription(created);
  }

  async reissue(user, id, reason) {
    const prescriptionId = this.parseId(id);
    const voidReason = this.requireText(
      reason,
      "Vui lòng nhập lý do hủy và tạo đơn thay thế",
    );

    const result = await prisma.$transaction(async (tx) => {
      await prescriptionRepository.lock(prescriptionId, tx);
      const source = await prescriptionRepository.findById(prescriptionId, tx);
      if (!source) {
        const error = new Error("Không tìm thấy đơn thuốc");
        error.statusCode = 404;
        throw error;
      }

      this.assertDoctorOwner(user, source.medical_records);
      this.assertAppointmentNotCancelled(source.medical_records);
      this.assertStatus(
        source,
        "ISSUED",
        "Chỉ có thể hủy và tạo đơn thay thế từ đơn đã phát hành",
      );
      this.assertCurrent(source);

      const voided = await prescriptionRepository.voidPrescription(
        source.id,
        user.id,
        voidReason,
        tx,
      );

      const versionNumber =
        (await prescriptionRepository.maxVersion(
          source.medical_record_id,
          tx,
        )) + 1;

      const replacement = await prescriptionRepository.create(
        {
          medical_record_id: source.medical_record_id,
          note: source.note,
          status: "DRAFT",
          status_source: "USER",
          version_number: versionNumber,
          previous_prescription_id: source.id,
          created_by: user.id,
          late_entry_reason: source.late_entry_reason,
        },
        [],
        tx,
      );

      await prescriptionRepository.copyDetails(source.id, replacement.id, tx);
      const hydrated = await prescriptionRepository.findById(
        replacement.id,
        tx,
      );

      await auditLogService.create(
        {
          userId: user.id,
          action: "VOID_PRESCRIPTION",
          resource: "PRESCRIPTION",
          resourceId: source.id,
          oldValue: prescriptionAuditSnapshot(source),
          newValue: prescriptionAuditSnapshot(voided),
          metadata: {
            medicalRecordId: source.medical_record_id,
            versionNumber: source.version_number,
            reason: voidReason,
          },
        },
        { db: tx },
      );

      await auditLogService.create(
        {
          userId: user.id,
          action: "REISSUE_PRESCRIPTION",
          resource: "PRESCRIPTION",
          resourceId: hydrated.id,
          oldValue: prescriptionAuditSnapshot(voided),
          newValue: prescriptionAuditSnapshot(hydrated),
          metadata: {
            medicalRecordId: hydrated.medical_record_id,
            sourcePrescriptionId: source.id,
            versionNumber: hydrated.version_number,
            reason: voidReason,
          },
        },
        { db: tx },
      );

      return { voided, replacement: hydrated };
    });

    return {
      voided: this.formatPrescription(result.voided),
      replacement: this.formatPrescription(result.replacement),
    };
  }
}

export default new PrescriptionService();
