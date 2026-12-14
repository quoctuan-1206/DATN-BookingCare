import test from "node:test";
import assert from "node:assert/strict";
import prisma from "../src/config/prisma.js";
import prescriptionService from "../src/services/prescription.service.js";
import medicalRecordService from "../src/services/medical-record.service.js";
import healthRecordService from "../src/services/health-record.service.js";
import auditLogRepository from "../src/repositories/audit-log.repository.js";

const dbName = (() => {
  const url = process.env.DATABASE_URL || "";
  const match = url.match(/\/([^/?]+)(?:\?|$)/);
  return match?.[1] || "";
})();
const shouldRun = /_test$/i.test(dbName);
const skip = shouldRun ? false : "requires a *_test database";

let sequence = 0;
function uniqueCode(prefix) {
  sequence += 1;
  return `${prefix}-${Date.now()}-${sequence}-${Math.floor(Math.random() * 10000)}`;
}

async function loadFixture() {
  const schedule = await prisma.schedules.findFirst({
    include: {
      doctor_workplaces: {
        include: {
          doctor_profiles: { include: { users: { include: { role: true } } } },
        },
      },
    },
    orderBy: { id: "asc" },
  });
  assert.ok(schedule?.doctor_workplaces?.doctor_profiles?.users);
  const profileRows = await prisma.patient_profiles.findMany({
    select: { id: true, account_id: true },
    orderBy: { id: "asc" },
  });
  const patients = [];
  const seenAccounts = new Set();
  for (const profile of profileRows) {
    if (seenAccounts.has(profile.account_id)) continue;
    seenAccounts.add(profile.account_id);
    patients.push(profile);
    if (patients.length === 2) break;
  }
  assert.equal(patients.length, 2);
  const medicine = await prisma.medicines.findFirst({
    where: { id: 2 },
    select: { id: true, name: true, price: true },
  });
  assert.ok(medicine);

  return {
    scheduleId: schedule.id,
    doctor: {
      id: schedule.doctor_workplaces.doctor_profiles.users.id,
      role: { name: "Doctor" },
    },
    patientId: patients[0].id,
    patientAccountId: patients[0].account_id,
    otherPatientAccountId: patients[1].account_id,
    medicine,
  };
}

async function createRecord(fixture, { appointmentStatus = "IN_PROGRESS", completedAt = null } = {}) {
  const appointment = await prisma.appointments.create({
    data: {
      schedule_id: fixture.scheduleId,
      patient_profile_id: fixture.patientId,
      status: appointmentStatus,
      consultation_type: "IN_PERSON",
      booking_code: uniqueCode("C01P4B"),
      completed_at: completedAt,
    },
  });
  const record = await prisma.medical_records.create({
    data: {
      appointment_id: appointment.id,
      symptoms: "Sốt",
      diagnosis: "Cúm",
      status: appointmentStatus === "COMPLETED" ? "FINALIZED" : "DRAFT",
      created_by: fixture.doctor.id,
    },
  });
  return { appointment, record };
}

function item(fixture, overrides = {}) {
  return {
    medicine_id: fixture.medicine.id,
    quantity: 2,
    dosage: "1 viên x 2 lần/ngày",
    instruction: "Uống sau ăn",
    ...overrides,
  };
}

async function cleanup({ appointmentIds = [], recordIds = [] }) {
  if (recordIds.length > 0) {
    const prescriptions = await prisma.prescriptions.findMany({
      where: { medical_record_id: { in: recordIds } },
      select: { id: true },
    });
    const ids = prescriptions.map((row) => row.id);
    if (ids.length > 0) {
      await prisma.prescriptions.updateMany({
        where: { id: { in: ids } },
        data: { previous_prescription_id: null },
      });
      await prisma.prescription_details.deleteMany({
        where: { prescription_id: { in: ids } },
      });
      await prisma.audit_logs.deleteMany({
        where: { resource: "PRESCRIPTION", resource_id: { in: ids.map(String) } },
      });
      await prisma.prescriptions.deleteMany({ where: { id: { in: ids } } });
    }
    await prisma.medical_records.deleteMany({ where: { id: { in: recordIds } } });
  }
  if (appointmentIds.length > 0) {
    await prisma.appointments.deleteMany({ where: { id: { in: appointmentIds } } });
  }
}

async function auditFor(action, prescriptionId) {
  return prisma.audit_logs.findFirst({
    where: {
      action,
      resource: "PRESCRIPTION",
      resource_id: String(prescriptionId),
    },
    orderBy: { id: "desc" },
  });
}

test("DB: prescription lifecycle DRAFT -> ISSUED, draft edits and issued lock", { skip }, async () => {
  const fixture = await loadFixture();
  const { appointment, record } = await createRecord(fixture);
  try {
    const created = await prescriptionService.create(fixture.doctor, {
      medical_record_id: record.id,
      note: "Đơn nháp",
      items: [item(fixture)],
    });

    assert.equal(created.status, "DRAFT");
    assert.equal(created.version_number, 1);
    assert.equal(created.created_by, fixture.doctor.id);
    assert.equal(created.items.length, 1);
    const createAudit = await auditFor("CREATE_PRESCRIPTION", created.id);
    assert.equal(createAudit.user_id, fixture.doctor.id);
    assert.equal(createAudit.metadata.versionNumber, 1);
    assert.equal(createAudit.metadata.lateEntry, false);

    const noteOnly = await prescriptionService.update(fixture.doctor, created.id, {
      note: "Chỉ sửa ghi chú",
    });
    assert.equal(noteOnly.note, "Chỉ sửa ghi chú");
    assert.equal(noteOnly.items.length, 1);

    const updated = await prescriptionService.update(fixture.doctor, created.id, {
      note: "Đơn đã sửa",
      items: [item(fixture), item(fixture, { medicine_id: 4, quantity: 3 })],
    });
    assert.equal(updated.note, "Đơn đã sửa");
    assert.equal(updated.items.length, 2);
    assert.ok(await auditFor("UPDATE_PRESCRIPTION_DRAFT", created.id));

    const emptied = await prescriptionService.update(fixture.doctor, created.id, {
      note: "Tạm xóa hết thuốc",
      items: [],
    });
    assert.equal(emptied.items.length, 0);
    await assert.rejects(
      () => prescriptionService.issue(fixture.doctor, created.id),
      (error) => error.statusCode === 400,
    );

    await prescriptionService.update(fixture.doctor, created.id, {
      note: "Đơn đã sửa",
      items: [item(fixture), item(fixture, { medicine_id: 4, quantity: 3 })],
    });

    await assert.rejects(
      () =>
        prescriptionService.createVersion(fixture.doctor, created.id, {
          reason: "Kiểm tra trạng thái",
        }),
      (error) => error.statusCode === 409,
    );

    for (const actor of [
      { id: fixture.patientAccountId, role: { name: "Patient" } },
      { id: fixture.doctor.id + 1, role: { name: "Doctor" } },
      { id: 1, role: { name: "Admin" } },
      { id: 2, role: { name: "STAFF" } },
    ]) {
      await assert.rejects(
        () => prescriptionService.issue(actor, created.id),
        (error) => error.statusCode === 403,
      );
    }

    const issued = await prescriptionService.issue(fixture.doctor, created.id);
    assert.equal(issued.status, "ISSUED");
    assert.equal(issued.issued_by, fixture.doctor.id);
    assert.ok(issued.issued_at);
    assert.ok(await auditFor("ISSUE_PRESCRIPTION", created.id));

    await assert.rejects(
      () =>
        prescriptionService.update(fixture.doctor, created.id, {
          note: "Sửa sau phát hành",
          items: [item(fixture)],
        }),
      (error) => error.statusCode === 409,
    );
    for (const actor of [
      { id: 1, role: { name: "Admin" } },
      { id: fixture.doctor.id + 1, role: { name: "Doctor" } },
      { id: fixture.patientAccountId, role: { name: "Patient" } },
    ]) {
      await assert.rejects(
        () =>
          prescriptionService.update(actor, created.id, {
            note: "Không được sửa",
            items: [item(fixture)],
          }),
        (error) => error.statusCode === 403,
      );
    }

    await assert.rejects(
      () => prisma.prescriptions.delete({ where: { id: created.id } }),
      (error) => error.code === "P2003" || /foreign key/i.test(error.message),
    );

    const current = await prescriptionService.getByMedicalRecordId(
      fixture.doctor,
      record.id,
    );
    assert.equal(current.id, created.id);
    assert.equal(current.status, "ISSUED");
  } finally {
    await cleanup({ appointmentIds: [appointment.id], recordIds: [record.id] });
  }
});

test("DB: late prescription requires a reason, stays DRAFT and does not change appointment", { skip }, async () => {
  const fixture = await loadFixture();
  const { appointment, record } = await createRecord(fixture, {
    appointmentStatus: "COMPLETED",
    completedAt: new Date(),
  });
  try {
    await assert.rejects(
      () =>
        prescriptionService.create(fixture.doctor, {
          medical_record_id: record.id,
          items: [item(fixture)],
        }),
      (error) => error.statusCode === 400,
    );

    const created = await prescriptionService.create(fixture.doctor, {
      medical_record_id: record.id,
      late_entry_reason: "Đơn giấy bổ sung sau khám",
      items: [item(fixture)],
    });
    assert.equal(created.status, "DRAFT");
    assert.equal(created.late_entry_reason, "Đơn giấy bổ sung sau khám");
    assert.equal(created.created_by, fixture.doctor.id);

    const appointmentAfter = await prisma.appointments.findUnique({
      where: { id: appointment.id },
    });
    assert.equal(appointmentAfter.status, "COMPLETED");

    const audit = await auditFor("CREATE_PRESCRIPTION", created.id);
    assert.equal(audit.metadata.lateEntry, true);
    assert.equal(audit.metadata.lateEntryReason, "Đơn giấy bổ sung sau khám");
  } finally {
    await cleanup({ appointmentIds: [appointment.id], recordIds: [record.id] });
  }
});

test("DB: versioning keeps the old version immutable and copies a full snapshot", { skip }, async () => {
  const fixture = await loadFixture();
  const { appointment, record } = await createRecord(fixture);
  try {
    const created = await prescriptionService.create(fixture.doctor, {
      medical_record_id: record.id,
      note: "Bản 1",
      items: [item(fixture)],
    });
    await prescriptionService.issue(fixture.doctor, created.id);
    const oldDetails = await prisma.prescription_details.findMany({
      where: { prescription_id: created.id },
      orderBy: { id: "asc" },
    });

    const version2 = await prescriptionService.createVersion(
      fixture.doctor,
      created.id,
      { reason: "Điều chỉnh liều" },
    );
    assert.equal(version2.status, "DRAFT");
    assert.equal(version2.version_number, 2);
    assert.equal(version2.previous_prescription_id, created.id);
    assert.equal(version2.items.length, oldDetails.length);
    assert.equal(version2.items[0].medicine_id, oldDetails[0].medicine_id);
    assert.notEqual(version2.items[0].id, oldDetails[0].id);
    assert.ok(await auditFor("CREATE_PRESCRIPTION_VERSION", version2.id));

    const oldAfter = await prisma.prescriptions.findUnique({
      where: { id: created.id },
      include: { prescription_details: true },
    });
    assert.equal(oldAfter.status, "ISSUED");
    assert.deepEqual(
      oldAfter.prescription_details.map((row) => row.id),
      oldDetails.map((row) => row.id),
    );

    const versions = await prescriptionService.getVersions(fixture.doctor, created.id);
    assert.equal(versions.length, 2);
    assert.equal(versions.find((row) => row.id === created.id).is_current, false);
    assert.equal(versions.find((row) => row.id === version2.id).is_current, true);
    assert.equal(versions.filter((row) => row.is_current).length, 1);

    await assert.rejects(
      () =>
        prescriptionService.update(fixture.doctor, created.id, {
          note: "Sửa version cũ",
          items: [item(fixture)],
        }),
      (error) => error.statusCode === 409,
    );

    const versionAudit = await auditFor("CREATE_PRESCRIPTION_VERSION", version2.id);
    assert.equal(versionAudit.metadata.sourcePrescriptionId, created.id);
    assert.equal(versionAudit.metadata.versionNumber, 2);
    assert.equal(versionAudit.metadata.reason, "Điều chỉnh liều");

    const patientUser = {
      id: fixture.patientAccountId,
      role: { name: "Patient" },
    };
    const patientCurrent = await prescriptionService.getByMedicalRecordId(
      patientUser,
      record.id,
    );
    assert.equal(patientCurrent.id, created.id);
    assert.equal(patientCurrent.status, "ISSUED");
    await assert.rejects(
      () => prescriptionService.getById(patientUser, version2.id),
      (error) => error.statusCode === 404,
    );
    const patientVersions = await prescriptionService.getVersions(
      patientUser,
      created.id,
    );
    assert.equal(patientVersions.length, 1);
    assert.equal(patientVersions[0].id, created.id);

    const issued2 = await prescriptionService.issue(fixture.doctor, version2.id);
    assert.equal(issued2.status, "ISSUED");
    const current = await prescriptionService.getByMedicalRecordId(
      fixture.doctor,
      record.id,
    );
    assert.equal(current.id, version2.id);

    const medicalRecord = await medicalRecordService.getById(
      fixture.doctor,
      record.id,
    );
    assert.equal(medicalRecord.prescription.id, version2.id);
    assert.equal(medicalRecord.prescription.status, "ISSUED");

    const patientHealthUser = {
      id: fixture.patientAccountId,
      role: { name: "Patient" },
    };
    const medications = await healthRecordService.medications(
      fixture.patientId,
      patientHealthUser,
    );
    const currentMedications = medications.filter(
      (row) => row.medical_record_id === record.id,
    );
    assert.equal(currentMedications.length, 1);
    assert.equal(currentMedications[0].id, version2.id);

    const summary = await healthRecordService.summary(
      fixture.patientId,
      patientHealthUser,
    );
    assert.ok(summary.prescription_count >= 1);

    const timeline = await healthRecordService.timeline(
      fixture.patientId,
      patientHealthUser,
      { page: 1, limit: 100, type: "PRESCRIPTION" },
    );
    const timelineVersions = timeline.data.filter((event) =>
      [created.id, version2.id].includes(event.source_id),
    );
    assert.equal(timelineVersions.length, 1);
    assert.equal(timelineVersions[0].source_id, version2.id);
  } finally {
    await cleanup({ appointmentIds: [appointment.id], recordIds: [record.id] });
  }
});

test("DB: concurrent version creation is serialized by the database", { skip }, async () => {
  const fixture = await loadFixture();
  const { appointment, record } = await createRecord(fixture);
  try {
    const created = await prescriptionService.create(fixture.doctor, {
      medical_record_id: record.id,
      items: [item(fixture)],
    });
    await prescriptionService.issue(fixture.doctor, created.id);

    const results = await Promise.allSettled([
      prescriptionService.createVersion(fixture.doctor, created.id, {
        reason: "Cạnh tranh 1",
      }),
      prescriptionService.createVersion(fixture.doctor, created.id, {
        reason: "Cạnh tranh 2",
      }),
    ]);
    const fulfilled = results.filter((result) => result.status === "fulfilled");
    const rejected = results.filter((result) => result.status === "rejected");
    assert.equal(fulfilled.length, 1);
    assert.equal(rejected.length, 1);
    assert.equal(rejected[0].reason.statusCode, 409);

    const versions = await prisma.prescriptions.findMany({
      where: { medical_record_id: record.id },
      orderBy: { version_number: "asc" },
    });
    assert.deepEqual(versions.map((row) => row.version_number), [1, 2]);
  } finally {
    await cleanup({ appointmentIds: [appointment.id], recordIds: [record.id] });
  }
});

test("DB: void and reissue preserve the old prescription and audit both steps", { skip }, async () => {
  const fixture = await loadFixture();
  const { appointment, record } = await createRecord(fixture);
  try {
    const created = await prescriptionService.create(fixture.doctor, {
      medical_record_id: record.id,
      items: [item(fixture)],
    });
    await prescriptionService.issue(fixture.doctor, created.id);

    await assert.rejects(
      () => prescriptionService.voidPrescription(fixture.doctor, created.id, "   "),
      (error) => error.statusCode === 400,
    );

    const voided = await prescriptionService.voidPrescription(
      fixture.doctor,
      created.id,
      "Sai liều",
    );
    assert.equal(voided.status, "VOIDED");
    assert.equal(voided.void_reason, "Sai liều");
    assert.equal(voided.voided_by, fixture.doctor.id);
    assert.ok(voided.voided_at);
    const voidAudit = await auditFor("VOID_PRESCRIPTION", created.id);
    assert.equal(voidAudit.metadata.reason, "Sai liều");
    assert.equal(voidAudit.user_id, fixture.doctor.id);
    assert.equal(voidAudit.metadata.versionNumber, 1);

    await assert.rejects(
      () => prisma.prescriptions.delete({ where: { id: created.id } }),
      (error) => error.code === "P2003" || /foreign key/i.test(error.message),
    );

    await assert.rejects(
      () => prescriptionService.issue(fixture.doctor, created.id),
      (error) => error.statusCode === 409,
    );
    await assert.rejects(
      () =>
        prescriptionService.update(fixture.doctor, created.id, {
          note: "Sửa sau hủy",
          items: [item(fixture)],
        }),
      (error) => error.statusCode === 409,
    );

    const replacement = await prescriptionService.createVersion(
      fixture.doctor,
      created.id,
      { reason: "Tạo đơn thay thế" },
    );
    assert.equal(replacement.status, "DRAFT");
    assert.equal(replacement.previous_prescription_id, created.id);
    assert.equal(replacement.items.length, 1);

    const oldAfter = await prisma.prescriptions.findUnique({
      where: { id: created.id },
    });
    assert.equal(oldAfter.status, "VOIDED");
    assert.equal(oldAfter.void_reason, "Sai liều");

    const reissued = await prescriptionService.issue(fixture.doctor, replacement.id);
    assert.equal(reissued.status, "ISSUED");
  } finally {
    await cleanup({ appointmentIds: [appointment.id], recordIds: [record.id] });
  }
});

test("DB: reissue endpoint voids and creates a replacement in one transaction", { skip }, async () => {
  const fixture = await loadFixture();
  const { appointment, record } = await createRecord(fixture);
  try {
    const created = await prescriptionService.create(fixture.doctor, {
      medical_record_id: record.id,
      items: [item(fixture)],
    });
    await prescriptionService.issue(fixture.doctor, created.id);

    await assert.rejects(
      () => prescriptionService.reissue(fixture.doctor, created.id, "   "),
      (error) => error.statusCode === 400,
    );

    const result = await prescriptionService.reissue(
      fixture.doctor,
      created.id,
      "Đổi thuốc",
    );
    assert.equal(result.voided.status, "VOIDED");
    assert.equal(result.voided.void_reason, "Đổi thuốc");
    assert.equal(result.replacement.status, "DRAFT");
    assert.equal(result.replacement.previous_prescription_id, created.id);
    assert.equal(result.replacement.version_number, 2);
    assert.equal(result.replacement.items.length, 1);
    assert.ok(await auditFor("VOID_PRESCRIPTION", created.id));
    const reissueAudit = await auditFor("REISSUE_PRESCRIPTION", result.replacement.id);
    assert.equal(reissueAudit.metadata.reason, "Đổi thuốc");
    assert.equal(reissueAudit.metadata.sourcePrescriptionId, created.id);
    assert.equal(reissueAudit.metadata.versionNumber, 2);
  } finally {
    await cleanup({ appointmentIds: [appointment.id], recordIds: [record.id] });
  }
});

test("DB: patient and non-owner access is rejected", { skip }, async () => {
  const fixture = await loadFixture();
  const { appointment, record } = await createRecord(fixture);
  try {
    const created = await prescriptionService.create(fixture.doctor, {
      medical_record_id: record.id,
      items: [item(fixture)],
    });
    await prescriptionService.issue(fixture.doctor, created.id);

    const patient = { id: fixture.patientAccountId, role: { name: "Patient" } };
    const otherPatient = {
      id: fixture.otherPatientAccountId,
      role: { name: "Patient" },
    };
    const otherDoctor = { id: fixture.doctor.id + 1, role: { name: "Doctor" } };
    const admin = { id: 1, role: { name: "Admin" } };

    const own = await prescriptionService.getById(patient, created.id);
    assert.equal(own.id, created.id);
    await assert.rejects(
      () => prescriptionService.getById(otherPatient, created.id),
      (error) => error.statusCode === 403,
    );
    await assert.rejects(
      () => prescriptionService.getVersions(otherPatient, created.id),
      (error) => error.statusCode === 403,
    );
    await assert.rejects(
      () =>
        prescriptionService.create(patient, {
          medical_record_id: record.id,
          items: [item(fixture)],
        }),
      (error) => error.statusCode === 403,
    );
    await assert.rejects(
      () =>
        prescriptionService.update(otherDoctor, created.id, {
          note: "Không được sửa",
          items: [item(fixture)],
        }),
      (error) => error.statusCode === 403,
    );
    await assert.rejects(
      () =>
        prescriptionService.update(patient, created.id, {
          note: "Patient không được sửa",
          items: [item(fixture)],
        }),
      (error) => error.statusCode === 403,
    );
    await assert.rejects(
      () => prescriptionService.issue(patient, created.id),
      (error) => error.statusCode === 403,
    );
    await assert.rejects(
      () => prescriptionService.voidPrescription(patient, created.id, "Patient hủy"),
      (error) => error.statusCode === 403,
    );
    await assert.rejects(
      () => prescriptionService.issue(admin, created.id),
      (error) => error.statusCode === 403,
    );
    await assert.rejects(
      () => prescriptionService.voidPrescription(admin, created.id, "Admin hủy"),
      (error) => error.statusCode === 403,
    );
  } finally {
    await cleanup({ appointmentIds: [appointment.id], recordIds: [record.id] });
  }
});

test("DB: version creation requires a non-empty reason and audits it", { skip }, async () => {
  const fixture = await loadFixture();
  const { appointment, record } = await createRecord(fixture);
  try {
    const created = await prescriptionService.create(fixture.doctor, {
      medical_record_id: record.id,
      items: [item(fixture)],
    });
    await prescriptionService.issue(fixture.doctor, created.id);

    await assert.rejects(
      () => prescriptionService.createVersion(fixture.doctor, created.id, {}),
      (error) => error.statusCode === 400,
    );
    await assert.rejects(
      () =>
        prescriptionService.createVersion(fixture.doctor, created.id, {
          reason: "   ",
        }),
      (error) => error.statusCode === 400,
    );

    const version2 = await prescriptionService.createVersion(
      fixture.doctor,
      created.id,
      { reason: "  Đổi liều  " },
    );
    assert.equal(version2.version_number, 2);
    const audit = await auditFor("CREATE_PRESCRIPTION_VERSION", version2.id);
    assert.equal(audit.metadata.reason, "Đổi liều");
  } finally {
    await cleanup({ appointmentIds: [appointment.id], recordIds: [record.id] });
  }
});

test("DB: issue revalidates current details, stock and rejects changed quantities", { skip }, async () => {
  const fixture = await loadFixture();
  const { appointment, record } = await createRecord(fixture);
  try {
    const created = await prescriptionService.create(fixture.doctor, {
      medical_record_id: record.id,
      items: [item(fixture)],
    });

    await prisma.prescription_details.updateMany({
      where: { prescription_id: created.id },
      data: { quantity: 999999 },
    });
    await assert.rejects(
      () => prescriptionService.issue(fixture.doctor, created.id),
      (error) => error.statusCode === 409,
    );
    assert.equal(
      (await prisma.prescriptions.findUnique({ where: { id: created.id } })).status,
      "DRAFT",
    );
    assert.equal(
      await prisma.audit_logs.count({
        where: {
          action: "ISSUE_PRESCRIPTION",
          resource_id: String(created.id),
        },
      }),
      0,
    );

    await prisma.prescription_details.updateMany({
      where: { prescription_id: created.id },
      data: { quantity: 0 },
    });
    await assert.rejects(
      () => prescriptionService.issue(fixture.doctor, created.id),
      (error) => error.statusCode === 400,
    );
  } finally {
    await cleanup({ appointmentIds: [appointment.id], recordIds: [record.id] });
  }
});

test("DB: patient-facing health record shows the last issued version when current is DRAFT", { skip }, async () => {
  const fixture = await loadFixture();
  const { appointment, record } = await createRecord(fixture);
  const patient = {
    id: fixture.patientAccountId,
    role: { name: "Patient" },
  };
  try {
    const created = await prescriptionService.create(fixture.doctor, {
      medical_record_id: record.id,
      items: [item(fixture)],
    });
    await prescriptionService.issue(fixture.doctor, created.id);
    const version2 = await prescriptionService.createVersion(
      fixture.doctor,
      created.id,
      { reason: "Bản nháp điều chỉnh" },
    );
    assert.equal(version2.status, "DRAFT");

    const currentForPatient = await prescriptionService.getByMedicalRecordId(
      patient,
      record.id,
    );
    assert.equal(currentForPatient.id, created.id);

    const summary = await healthRecordService.summary(
      fixture.patientId,
      patient,
    );
    assert.ok(summary.prescription_count >= 1);

    const medications = await healthRecordService.medications(
      fixture.patientId,
      patient,
    );
    const medicationRows = medications.filter(
      (row) => row.medical_record_id === record.id,
    );
    assert.equal(medicationRows.length, 1);
    assert.equal(medicationRows[0].id, created.id);

    const timeline = await healthRecordService.timeline(
      fixture.patientId,
      patient,
      { page: 1, limit: 100, type: "PRESCRIPTION" },
    );
    const timelineRows = timeline.data.filter((event) =>
      [created.id, version2.id].includes(event.source_id),
    );
    assert.equal(timelineRows.length, 1);
    assert.equal(timelineRows[0].source_id, created.id);
  } finally {
    await cleanup({ appointmentIds: [appointment.id], recordIds: [record.id] });
  }
});

test("DB: audit failure rolls back prescription create/update/issue/void/version", { skip }, async () => {
  const fixture = await loadFixture();
  const { appointment, record } = await createRecord(fixture);
  const originalAuditCreate = auditLogRepository.create;
  try {
    auditLogRepository.create = async () => {
      throw new Error("audit unavailable");
    };
    await assert.rejects(
      () =>
        prescriptionService.create(fixture.doctor, {
          medical_record_id: record.id,
          items: [item(fixture)],
        }),
      /audit unavailable/,
    );
    assert.equal(
      await prisma.prescriptions.count({ where: { medical_record_id: record.id } }),
      0,
    );

    auditLogRepository.create = originalAuditCreate;
    const created = await prescriptionService.create(fixture.doctor, {
      medical_record_id: record.id,
      items: [item(fixture)],
    });

    auditLogRepository.create = async () => {
      throw new Error("audit unavailable");
    };
    await assert.rejects(
      () =>
        prescriptionService.update(fixture.doctor, created.id, {
          note: "Không được lưu",
          items: [item(fixture)],
        }),
      /audit unavailable/,
    );
    const afterUpdate = await prisma.prescriptions.findUnique({
      where: { id: created.id },
      include: { prescription_details: true },
    });
    assert.equal(afterUpdate.note, null);
    assert.equal(afterUpdate.prescription_details.length, 1);

    await assert.rejects(
      () => prescriptionService.issue(fixture.doctor, created.id),
      /audit unavailable/,
    );
    assert.equal(
      (await prisma.prescriptions.findUnique({ where: { id: created.id } })).status,
      "DRAFT",
    );

    auditLogRepository.create = originalAuditCreate;
    await prescriptionService.issue(fixture.doctor, created.id);
    auditLogRepository.create = async () => {
      throw new Error("audit unavailable");
    };
    await assert.rejects(
      () => prescriptionService.voidPrescription(fixture.doctor, created.id, "Lý do"),
      /audit unavailable/,
    );
    assert.equal(
      (await prisma.prescriptions.findUnique({ where: { id: created.id } })).status,
      "ISSUED",
    );

    auditLogRepository.create = originalAuditCreate;
    auditLogRepository.create = async () => {
      throw new Error("audit unavailable");
    };
    await assert.rejects(
      () => prescriptionService.createVersion(fixture.doctor, created.id, { reason: "Lý do" }),
      /audit unavailable/,
    );
    assert.equal(
      await prisma.prescriptions.count({ where: { medical_record_id: record.id } }),
      1,
    );

    await assert.rejects(
      () => prescriptionService.reissue(fixture.doctor, created.id, "Lý do"),
      /audit unavailable/,
    );
    const afterFailedReissue = await prisma.prescriptions.findUnique({
      where: { id: created.id },
    });
    assert.equal(afterFailedReissue.status, "ISSUED");
    assert.equal(
      await prisma.prescriptions.count({ where: { medical_record_id: record.id } }),
      1,
    );
  } finally {
    auditLogRepository.create = originalAuditCreate;
    await cleanup({ appointmentIds: [appointment.id], recordIds: [record.id] });
  }
});

test("DB: legacy prescriptions are classified as ISSUED/BACKFILL without fabricated actor/time", { skip }, async () => {
  const rows = await prisma.prescriptions.findMany({
    where: { medical_record_id: { in: [4, 17, 29, 30, 31] } },
    select: {
      id: true,
      status: true,
      status_source: true,
      version_number: true,
      issued_by: true,
      issued_at: true,
      created_by: true,
    },
    orderBy: { id: "asc" },
  });
  assert.equal(rows.length, 5);
  for (const row of rows) {
    assert.equal(row.status, "ISSUED");
    assert.equal(row.status_source, "BACKFILL");
    assert.equal(row.version_number, 1);
    assert.equal(row.issued_by, null);
    assert.equal(row.issued_at, null);
    assert.equal(row.created_by, null);
  }
});

test.after(async () => {
  await prisma.$disconnect();
});
