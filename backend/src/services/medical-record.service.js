import medicalRecordRepository from "../repositories/medical-record.repository.js";
import appointmentRepository from "../repositories/appointment.repository.js";
import prisma from "../config/prisma.js";
import notificationService from "./notification.service.js";
import auditLogService from "./audit-log.service.js";
import { CLINICAL_SERVICE_LABELS } from "./lab.service.js";
import {
  formatDateOnly,
  formatTimeOnly,
  formatDateDisplay,
} from "../utils/datetime.js";

const genderLabel = {
  Male: "Nam",
  Female: "Nữ",
  Other: "Khác",
};

const relationshipLabel = {
  Self: "Bản thân",
  Spouse: "Vợ/Chồng",
  Child: "Con",
  Parent: "Cha/Mẹ",
  Sibling: "Anh/Chị/Em",
  Other: "Khác",
};

const statusLabel = {
  DRAFT: "Đang soạn",
  FINALIZED: "Đã xác nhận",
};

const medicalRecordAuditFields = [
  "appointment_id",
  "symptoms",
  "blood_pressure",
  "heart_rate",
  "temperature",
  "spo2",
  "respiratory_rate",
  "weight",
  "height",
  "clinical_examination",
  "diagnosis",
  "icd10_code",
  "secondary_diagnosis",
  "assessment",
  "follow_up_date",
  "conclusion",
  "note",
  "status",
  "finalized_at",
  "finalized_by",
  "created_by",
  "late_entry_reason",
];

function medicalRecordAuditSnapshot(record, fields = medicalRecordAuditFields) {
  if (!record) return null;

  return Object.fromEntries(
    fields
      .filter((field) => Object.prototype.hasOwnProperty.call(record, field))
      .map((field) => [field, record[field]]),
  );
}

function addendumAuditSnapshot(addendum) {
  if (!addendum) return null;

  return {
    id: addendum.id,
    medical_record_id: addendum.medical_record_id,
    content: addendum.content,
    reason: addendum.reason,
    created_by: addendum.created_by,
    created_at: addendum.created_at,
    references_addendum_id: addendum.references_addendum_id ?? null,
  };
}

class MedicalRecordService {
  formatPatient(patient) {
    if (!patient) return {};
    const relationship = patient.relationship || "Self";
    return {
      patient_name: patient.full_name || null,
      patient_profile_id: patient.id || null,
      account_id: patient.account_id || null,
      patient_phone: patient.phone || null,
      patient_gender: patient.gender || null,
      patient_gender_label:
        genderLabel[patient.gender] || patient.gender || null,
      patient_date_of_birth: formatDateOnly(patient.date_of_birth),
      patient_relationship: relationship,
      patient_relationship_label:
        relationshipLabel[relationship] || relationship,
      patient_blood_type: patient.blood_type || null,
      patient_height:
        patient.height != null ? Number(patient.height) : null,
      patient_weight:
        patient.weight != null ? Number(patient.weight) : null,
      patient_insurance_number: patient.insurance_number || null,
      patient_emergency_contact: patient.emergency_contact || null,
    };
  }

  formatPrescriptionSummary(prescription, viewerRole = null) {
    const list = Array.isArray(prescription)
      ? prescription
      : prescription
        ? [prescription]
        : [];
    const visible =
      viewerRole === "Patient"
        ? list.filter((item) => item.status !== "DRAFT")
        : list;
    const current = visible
      .slice()
      .sort((a, b) => (b.version_number || 1) - (a.version_number || 1))[0];

    if (!current?.id) return null;

    const items = (current.prescription_details || []).map((detail) => ({
      id: detail.id,
      medicine_id: detail.medicine_id,
      medicine_name: detail.medicines?.name || null,
      unit: detail.medicines?.unit || null,
      quantity: detail.quantity,
      price_at_sale: Number(detail.price_at_sale || 0),
      line_total: Number(detail.price_at_sale || 0) * detail.quantity,
      dosage: detail.dosage || null,
      instruction: detail.instruction || null,
    }));

    return {
      id: current.id,
      status: current.status || "DRAFT",
      status_label:
        current.status === "ISSUED"
          ? "Đã phát hành"
          : current.status === "VOIDED"
            ? "Đã hủy"
            : "Đang soạn",
      status_source: current.status_source || "USER",
      version_number: current.version_number || 1,
      previous_prescription_id: current.previous_prescription_id ?? null,
      issued_at: current.issued_at || null,
      voided_at: current.voided_at || null,
      void_reason: current.void_reason || null,
      late_entry_reason: current.late_entry_reason || null,
      note: current.note || null,
      items,
      total_amount: items.reduce((sum, item) => sum + item.line_total, 0),
      created_at: current.created_at || null,
    };
  }

  formatClinicalServices(orders = [], hideUnreleased = false) {
    return orders.map((order) => {
      const hideOrderResults = hideUnreleased && order.status !== "COMPLETED";
      return {
        id: order.id,
        service_type: order.service_type || "LAB",
        service_type_label:
          CLINICAL_SERVICE_LABELS[order.service_type || "LAB"] ||
          order.service_type,
        status: order.status,
        indication: order.indication || null,
        ordered_at: order.ordered_at,
        performed_at: order.performed_at,
        completed_at: order.completed_at,
        performed_by: order.performed_by,
        performed_by_name:
          [
            order.performed_by_user?.last_name,
            order.performed_by_user?.first_name,
          ]
            .filter(Boolean)
            .join(" ") || null,
        results: (order.lab_results || []).map((result) => ({
          id: result.id,
          test_id: result.test_id,
          service_name:
            result.service_name_snapshot || result.lab_tests?.name || null,
          price: Number(
            result.price_snapshot ?? result.lab_tests?.price ?? 0,
          ),
          result: hideOrderResults ? null : result.result,
          unit: hideOrderResults ? null : result.unit,
          reference_range: hideOrderResults ? null : result.reference_range,
          findings: hideOrderResults ? null : result.findings,
          conclusion: hideOrderResults ? null : result.conclusion,
          measurements: hideOrderResults ? null : result.measurements,
          note: hideOrderResults ? null : result.note,
        })),
        attachments: hideOrderResults
          ? []
          : (order.clinical_attachments || []).map((attachment) => ({
              id: attachment.id,
              kind: attachment.kind,
              name: attachment.original_name,
              mime_type: attachment.mime_type,
              size: attachment.file_size,
              created_at: attachment.created_at,
              download_url: `/api/clinical/attachments/${attachment.id}/file`,
            })),
      };
    });
  }

  formatAddendum(addendum) {
    if (!addendum) return null;
    const user = addendum.users;
    const createdByName = user
      ? [user.last_name, user.first_name].filter(Boolean).join(" ").trim()
      : null;

    return {
      id: addendum.id,
      medical_record_id: addendum.medical_record_id,
      content: addendum.content,
      reason: addendum.reason,
      created_by: addendum.created_by,
      created_by_name: createdByName || user?.email || null,
      created_at: addendum.created_at,
      references_addendum_id: addendum.references_addendum_id ?? null,
    };
  }

  // Chuẩn hóa định dạng dữ liệu bệnh án trả về cho API
  formatRecord(record, viewerRole = null) {
    if (!record) return null;

    const appointment = record.appointments;
    const schedule = appointment?.schedules;
    const workplace = schedule?.doctor_workplaces;
    const doctorUser = workplace?.doctor_profiles?.users;
    const doctorName = doctorUser
      ? [doctorUser.last_name, doctorUser.first_name]
          .filter(Boolean)
          .join(" ")
          .trim()
      : null;

    const workDate = formatDateOnly(schedule?.work_date);
    const followUpDate = formatDateOnly(record.follow_up_date);
    const startTime = formatTimeOnly(schedule?.start_time);
    const endTime = formatTimeOnly(schedule?.end_time);
    const patient = appointment?.patient_profiles;
    const prescription = this.formatPrescriptionSummary(
      record.prescriptions,
      viewerRole,
    );
    const clinicalServices = this.formatClinicalServices(
      appointment?.lab_orders,
      viewerRole === "Patient",
    );
    const finalizedBy = record.finalized_by_user;
    const createdBy = record.created_by_user;
    const status = record.status || "DRAFT";

    return {
      id: record.id,
      appointment_id: record.appointment_id,
      status,
      status_label: statusLabel[status] || status,
      symptoms: record.symptoms || null,
      blood_pressure: record.blood_pressure || null,
      heart_rate: record.heart_rate ?? null,
      temperature:
        record.temperature != null ? Number(record.temperature) : null,
      spo2: record.spo2 ?? null,
      respiratory_rate: record.respiratory_rate ?? null,
      weight: record.weight != null ? Number(record.weight) : null,
      height: record.height != null ? Number(record.height) : null,
      clinical_examination: record.clinical_examination || null,
      diagnosis: record.diagnosis || null,
      icd10_code: record.icd10_code || null,
      secondary_diagnosis: record.secondary_diagnosis || null,
      assessment: record.assessment || record.conclusion || null,
      follow_up_date: followUpDate,
      follow_up_date_display: formatDateDisplay(followUpDate),
      conclusion: record.conclusion || null,
      note: record.note || null,
      booking_code: appointment?.booking_code || null,
      appointment_status: appointment?.status || null,
      work_date: workDate,
      date_display: formatDateDisplay(workDate),
      start_time: startTime,
      end_time: endTime,
      time: startTime && endTime ? `${startTime} - ${endTime}` : null,
      doctor_id: workplace?.doctor_id || doctorUser?.id || null,
      doctor_name: doctorName,
      doctor_avatar: doctorUser?.avatar || null,
      specialty: workplace?.specialties?.name || null,
      clinic: workplace?.clinics?.name || null,
      clinic_address: workplace?.clinics?.address || null,
      ...this.formatPatient(patient),
      has_prescription: Boolean(prescription?.id),
      prescription,
      has_clinical_services: clinicalServices.length > 0,
      clinical_services: clinicalServices,
      created_by: record.created_by ?? null,
      created_by_name: createdBy
        ? [createdBy.last_name, createdBy.first_name].filter(Boolean).join(" ").trim() ||
          createdBy.email
        : null,
      finalized_by: record.finalized_by ?? null,
      finalized_by_name: finalizedBy
        ? [finalizedBy.last_name, finalizedBy.first_name].filter(Boolean).join(" ").trim() ||
          finalizedBy.email
        : null,
      finalized_at: record.finalized_at || null,
      late_entry_reason: record.late_entry_reason || null,
      addenda: (record.medical_record_addenda || []).map((item) =>
        this.formatAddendum(item),
      ),
      created_at: record.created_at,
    };
  }

  // Validate id là số nguyên dương
  parseId(id) {
    const n = Number(id);
    if (!Number.isInteger(n) || n <= 0) {
      const error = new Error("ID bệnh án không hợp lệ");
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
      record.appointments?.schedules?.doctor_workplaces?.doctor_id ||
      record.appointments?.schedules?.doctor_workplaces?.doctor_profiles?.users
        ?.id
    );
  }

  assertDoctorOwner(user, record) {
    if (user.role?.name !== "Doctor") {
      const error = new Error("Chỉ bác sĩ phụ trách được thực hiện thao tác này");
      error.statusCode = 403;
      throw error;
    }

    if (Number(this.getDoctorId(record)) !== Number(user.id)) {
      const error = new Error("Bạn không có quyền thao tác bệnh án này");
      error.statusCode = 403;
      throw error;
    }
  }

  assertCanEditDraft(user, record) {
    const role = user.role?.name;
    if (role === "Admin") return;
    if (role !== "Doctor") {
      const error = new Error("Bạn không có quyền sửa bệnh án này");
      error.statusCode = 403;
      throw error;
    }
    this.assertDoctorOwner(user, record);
  }

  assertCanManageFollowUp(user, record) {
    const role = user.role?.name;
    if (role === "Admin") return;
    if (role !== "Doctor") {
      const error = new Error("Bạn không có quyền cập nhật lịch tái khám");
      error.statusCode = 403;
      throw error;
    }
    this.assertDoctorOwner(user, record);
  }

  assertNotCancelled(record) {
    if (record.appointments?.status === "CANCELLED") {
      const error = new Error("Không thể thay đổi bệnh án của lịch hẹn đã hủy");
      error.statusCode = 409;
      throw error;
    }
  }

  assertDraft(record) {
    if (record.status !== "DRAFT") {
      const error = new Error(
        "Bệnh án đã xác nhận, không thể chỉnh sửa trực tiếp. Vui lòng tạo bổ sung bệnh án.",
      );
      error.statusCode = 409;
      throw error;
    }
  }

  // Xây điều kiện lọc bệnh án theo quyền người dùng
  buildWhere(user, query) {
    const role = user.role?.name;
    const where = {};

    if (query.appointment_id) {
      where.appointment_id = query.appointment_id;
    }

    if (query.search) {
      where.OR = [
        { diagnosis: { contains: query.search, mode: "insensitive" } },
        { symptoms: { contains: query.search, mode: "insensitive" } },
        { conclusion: { contains: query.search, mode: "insensitive" } },
        {
          appointments: {
            booking_code: { contains: query.search, mode: "insensitive" },
          },
        },
        {
          appointments: {
            patient_profiles: {
              full_name: { contains: query.search, mode: "insensitive" },
            },
          },
        },
      ];
    }

    if (role === "Admin") return where;

    if (role === "Doctor") {
      where.appointments = {
        ...(where.appointments || {}),
        schedules: {
          doctor_workplaces: { doctor_id: user.id },
        },
      };
      return where;
    }

    // Patient
    where.appointments = {
      ...(where.appointments || {}),
      patient_profiles: { account_id: user.id },
    };
    return where;
  }

  // Kiểm tra quyền xem bệnh án
  assertCanView(user, record) {
    const role = user.role?.name;
    if (role === "Admin") return;

    const doctorId = this.getDoctorId(record);
    const accountId = record.appointments?.patient_profiles?.account_id;

    if (role === "Doctor" && Number(doctorId) === Number(user.id)) return;
    if (role === "Patient" && Number(accountId) === Number(user.id)) return;

    const error = new Error("Bạn không có quyền xem bệnh án này");
    error.statusCode = 403;
    throw error;
  }

  // Lấy danh sách bệnh án theo quyền người dùng
  async getRecords(user, query) {
    const where = this.buildWhere(user, query);
    const { total, records, page, limit } =
      await medicalRecordRepository.findAll(where, query);

    const response = {
      total,
      page,
      limit,
      total_pages: Math.ceil(total / limit) || 0,
      data: records.map((r) => this.formatRecord(r, user.role?.name)),
    };

    await auditLogService.record({
      userId: user.id,
      action: "VIEW",
      resource: "MEDICAL_RECORD",
      metadata: {
        scope: "LIST",
        page,
        limit,
        resultCount: records.length,
      },
    });

    return response;
  }

  // Lấy chi tiết bệnh án theo ID
  async getById(user, id) {
    const record = await medicalRecordRepository.findById(this.parseId(id));
    if (!record) {
      const error = new Error("Không tìm thấy bệnh án");
      error.statusCode = 404;
      throw error;
    }
    this.assertCanView(user, record);
    const response = this.formatRecord(record, user.role?.name);
    await auditLogService.record({
      userId: user.id,
      action: "VIEW",
      resource: "MEDICAL_RECORD",
      resourceId: record.id,
      metadata: { appointmentId: record.appointment_id },
    });
    return response;
  }

  // Lấy bệnh án theo ID lịch hẹn
  async getByAppointmentId(user, appointmentId) {
    const record = await medicalRecordRepository.findByAppointmentId(
      appointmentId,
    );
    if (!record) {
      const error = new Error("Chưa có bệnh án cho lịch hẹn này");
      error.statusCode = 404;
      throw error;
    }
    this.assertCanView(user, record);
    const response = this.formatRecord(record, user.role?.name);
    await auditLogService.record({
      userId: user.id,
      action: "VIEW",
      resource: "MEDICAL_RECORD",
      resourceId: record.id,
      metadata: { appointmentId: record.appointment_id },
    });
    return response;
  }

  // Tạo bệnh án mới ở trạng thái DRAFT
  async create(user, data) {
    if (user.role?.name !== "Doctor" && user.role?.name !== "Admin") {
      const error = new Error("Chỉ bác sĩ được tạo bệnh án");
      error.statusCode = 403;
      throw error;
    }

    const appointment = await appointmentRepository.findById(
      data.appointment_id,
    );
    if (!appointment) {
      const error = new Error("Không tìm thấy lịch hẹn");
      error.statusCode = 404;
      throw error;
    }

    const doctorId = this.getDoctorId({ appointments: appointment });

    if (
      user.role?.name === "Doctor" &&
      Number(doctorId) !== Number(user.id)
    ) {
      const error = new Error("Lịch hẹn không thuộc bác sĩ này");
      error.statusCode = 403;
      throw error;
    }

    const completedOnlineConsultation =
      user.role?.name === "Doctor" &&
      appointment.consultation_type === "ONLINE" &&
      appointment.status === "CONFIRMED" &&
      (await prisma.consultation_sessions.findUnique({
        where: { appointment_id: appointment.id },
        select: { status: true },
      }))?.status === "COMPLETED";

    if (
      appointment.status !== "IN_PROGRESS" &&
      appointment.status !== "COMPLETED" &&
      !completedOnlineConsultation
    ) {
      const error = new Error(
        "Chỉ tạo bệnh án khi lượt khám đang diễn ra hoặc đã hoàn thành",
      );
      error.statusCode = 400;
      throw error;
    }

    const lateEntryReason =
      appointment.status === "COMPLETED"
        ? this.requireText(
            data.late_entry_reason,
            "Vui lòng nhập lý do ghi nhận bệnh án muộn",
          )
        : null;

    const existing = await medicalRecordRepository.findByAppointmentId(
      data.appointment_id,
    );
    if (existing) {
      const error = new Error("Lịch hẹn này đã có bệnh án");
      error.statusCode = 409;
      throw error;
    }

    let record;
    try {
      record = await prisma.$transaction(async (tx) => {
        const created = await medicalRecordRepository.create(
          {
            ...data,
            late_entry_reason: lateEntryReason,
            created_by: user.id,
          },
          tx,
        );

        await auditLogService.create(
          {
            userId: user.id,
            action: "CREATE_MEDICAL_RECORD",
            resource: "MEDICAL_RECORD",
            resourceId: created.id,
            newValue: medicalRecordAuditSnapshot(created),
            metadata: {
              appointmentId: created.appointment_id,
              lateEntry: Boolean(lateEntryReason),
              ...(lateEntryReason
                ? { lateEntryReason }
                : {}),
            },
          },
          { db: tx },
        );

        return created;
      });
    } catch (error) {
      if (error.code === "P2002") {
        const err = new Error("Lịch hẹn này đã có bệnh án");
        err.statusCode = 409;
        throw err;
      }
      throw error;
    }

    const accountId = record.appointments?.patient_profiles?.account_id;
    if (accountId) {
      try {
        await notificationService.notify(accountId, {
          title: "Có bệnh án mới",
          content: `Bác sĩ đã tạo bệnh án cho lịch ${record.appointments?.booking_code || ""}.`,
          link: `/patient/medical-records/${record.id}`,
          type: "MEDICAL_RECORD",
        });
      } catch {
        // Không chặn tạo bệnh án nếu gửi thông báo lỗi
      }
    }

    return this.formatRecord(record, user.role?.name);
  }

  // Cập nhật bệnh án DRAFT
  async update(user, id, data) {
    const recordId = this.parseId(id);

    const updated = await prisma.$transaction(async (tx) => {
      const existing = await medicalRecordRepository.findById(recordId, tx);
      if (!existing) {
        const error = new Error("Không tìm thấy bệnh án");
        error.statusCode = 404;
        throw error;
      }

      this.assertCanEditDraft(user, existing);
      this.assertNotCancelled(existing);
      this.assertDraft(existing);

      const changed = await medicalRecordRepository.update(recordId, data, tx);
      const changedFields = Object.keys(data);

      await auditLogService.create(
        {
          userId: user.id,
          action: "UPDATE_MEDICAL_RECORD",
          resource: "MEDICAL_RECORD",
          resourceId: recordId,
          oldValue: medicalRecordAuditSnapshot(existing, changedFields),
          newValue: medicalRecordAuditSnapshot(changed, changedFields),
          metadata: {
            appointmentId: changed.appointment_id,
            changedFields,
          },
        },
        { db: tx },
      );

      return changed;
    });

    return this.formatRecord(updated, user.role?.name);
  }

  // Xác nhận bệnh án, khóa nội dung gốc
  async finalize(user, id) {
    const recordId = this.parseId(id);

    if (user.role?.name !== "Doctor") {
      const error = new Error("Chỉ bác sĩ phụ trách được xác nhận bệnh án");
      error.statusCode = 403;
      throw error;
    }

    const finalized = await prisma.$transaction(async (tx) => {
      const existing = await medicalRecordRepository.findById(recordId, tx);
      if (!existing) {
        const error = new Error("Không tìm thấy bệnh án");
        error.statusCode = 404;
        throw error;
      }

      this.assertDoctorOwner(user, existing);
      this.assertNotCancelled(existing);
      this.assertDraft(existing);

      if (!existing.diagnosis?.trim()) {
        const error = new Error(
          "Cần bổ sung chẩn đoán trước khi xác nhận bệnh án",
        );
        error.statusCode = 400;
        throw error;
      }

      const updated = await medicalRecordRepository.finalize(
        recordId,
        user.id,
        tx,
      );

      await auditLogService.create(
        {
          userId: user.id,
          action: "FINALIZE_MEDICAL_RECORD",
          resource: "MEDICAL_RECORD",
          resourceId: recordId,
          oldValue: {
            status: existing.status,
            finalized_at: existing.finalized_at ?? null,
            finalized_by: existing.finalized_by ?? null,
          },
          newValue: {
            status: updated.status,
            finalized_at: updated.finalized_at ?? null,
            finalized_by: updated.finalized_by ?? null,
          },
          metadata: { appointmentId: updated.appointment_id },
        },
        { db: tx },
      );

      return updated;
    });

    return this.formatRecord(finalized, user.role?.name);
  }

  // Cập nhật lịch tái khám, không sửa nội dung lâm sàng
  async updateFollowUp(user, id, followUpDate) {
    const recordId = this.parseId(id);

    const updated = await prisma.$transaction(async (tx) => {
      const existing = await medicalRecordRepository.findById(recordId, tx);
      if (!existing) {
        const error = new Error("Không tìm thấy bệnh án");
        error.statusCode = 404;
        throw error;
      }

      this.assertCanManageFollowUp(user, existing);
      this.assertNotCancelled(existing);

      const changed = await medicalRecordRepository.updateFollowUp(
        recordId,
        followUpDate,
        tx,
      );

      await auditLogService.create(
        {
          userId: user.id,
          action: "UPDATE_MEDICAL_RECORD",
          resource: "MEDICAL_RECORD",
          resourceId: recordId,
          oldValue: { follow_up_date: existing.follow_up_date ?? null },
          newValue: { follow_up_date: changed.follow_up_date ?? null },
          metadata: {
            appointmentId: changed.appointment_id,
            changedFields: ["follow_up_date"],
          },
        },
        { db: tx },
      );

      return changed;
    });

    return this.formatRecord(updated, user.role?.name);
  }

  async getAddenda(user, medicalRecordId) {
    const recordId = this.parseId(medicalRecordId);
    const record = await medicalRecordRepository.findById(recordId);
    if (!record) {
      const error = new Error("Không tìm thấy bệnh án");
      error.statusCode = 404;
      throw error;
    }
    this.assertCanView(user, record);

    const addenda = await medicalRecordRepository.findAddenda(recordId);
    return addenda.map((item) => this.formatAddendum(item));
  }

  async getAddendum(user, medicalRecordId, addendumId) {
    const recordId = this.parseId(medicalRecordId);
    const addendumKey = this.parseId(addendumId);
    const record = await medicalRecordRepository.findById(recordId);
    if (!record) {
      const error = new Error("Không tìm thấy bệnh án");
      error.statusCode = 404;
      throw error;
    }
    this.assertCanView(user, record);

    const addendum = await medicalRecordRepository.findAddendum(
      recordId,
      addendumKey,
    );
    if (!addendum) {
      const error = new Error("Không tìm thấy bổ sung bệnh án");
      error.statusCode = 404;
      throw error;
    }
    return this.formatAddendum(addendum);
  }

  // Bổ sung bệnh án đã xác nhận; chỉ tạo mới, không sửa/xóa
  async createAddendum(user, medicalRecordId, data) {
    const recordId = this.parseId(medicalRecordId);

    if (user.role?.name !== "Doctor") {
      const error = new Error("Chỉ bác sĩ phụ trách được bổ sung bệnh án");
      error.statusCode = 403;
      throw error;
    }

    const content = this.requireText(
      data.content,
      "Nội dung bổ sung không được để trống",
    );
    const reason = this.requireText(
      data.reason,
      "Lý do bổ sung không được để trống",
    );

    const addendum = await prisma.$transaction(async (tx) => {
      const record = await medicalRecordRepository.findById(recordId, tx);
      if (!record) {
        const error = new Error("Không tìm thấy bệnh án");
        error.statusCode = 404;
        throw error;
      }

      this.assertDoctorOwner(user, record);
      if (record.status !== "FINALIZED") {
        const error = new Error(
          "Chỉ có thể bổ sung bệnh án đã được xác nhận",
        );
        error.statusCode = 409;
        throw error;
      }

      let referencesAddendumId = null;
      if (data.references_addendum_id != null) {
        const referenced = await medicalRecordRepository.findAddendum(
          recordId,
          data.references_addendum_id,
          tx,
        );
        if (!referenced) {
          const error = new Error(
            "Bổ sung được tham chiếu không thuộc bệnh án này",
          );
          error.statusCode = 400;
          throw error;
        }
        referencesAddendumId = referenced.id;
      }

      const created = await medicalRecordRepository.createAddendum(
        {
          medical_record_id: recordId,
          content,
          reason,
          created_by: user.id,
          references_addendum_id: referencesAddendumId,
        },
        tx,
      );

      await auditLogService.create(
        {
          userId: user.id,
          action: "CREATE_MEDICAL_RECORD_ADDENDUM",
          resource: "MEDICAL_RECORD",
          resourceId: recordId,
          newValue: addendumAuditSnapshot(created),
          metadata: {
            medicalRecordId: recordId,
            addendumId: created.id,
            reason,
            referencesAddendumId,
          },
        },
        { db: tx },
      );

      return created;
    });

    return this.formatAddendum(addendum);
  }
}

export default new MedicalRecordService();
