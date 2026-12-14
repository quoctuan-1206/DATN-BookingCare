import test from "node:test";
import assert from "node:assert/strict";
import prisma from "../src/config/prisma.js";
import medicalRecordService from "../src/services/medical-record.service.js";
import notificationService from "../src/services/notification.service.js";
import auditLogService from "../src/services/audit-log.service.js";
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
          doctor_profiles: {
            include: {
              users: { include: { role: true } },
            },
          },
        },
      },
    },
    orderBy: { id: "asc" },
  });
  assert.ok(schedule?.doctor_workplaces?.doctor_profiles?.users, "doctor fixture is required");
  const patient = await prisma.patient_profiles.findFirst({
    select: { id: true },
    orderBy: { id: "asc" },
  });
  assert.ok(patient, "patient fixture is required");

  const doctorUser = schedule.doctor_workplaces.doctor_profiles.users;
  return {
    scheduleId: schedule.id,
    patientId: patient.id,
    doctor: { id: doctorUser.id, role: { name: "Doctor" } },
  };
}

async function createAppointment(fixture, { status = "IN_PROGRESS", completedAt = null } = {}) {
  return prisma.appointments.create({
    data: {
      schedule_id: fixture.scheduleId,
      patient_profile_id: fixture.patientId,
      status,
      consultation_type: "IN_PERSON",
      booking_code: uniqueCode("C01P4A"),
      completed_at: completedAt,
    },
  });
}

async function cleanup({ appointmentIds = [], recordIds = [] }) {
  if (recordIds.length > 0) {
    await prisma.medical_record_addenda.updateMany({
      where: { medical_record_id: { in: recordIds } },
      data: { references_addendum_id: null },
    });
    await prisma.medical_record_addenda.deleteMany({
      where: { medical_record_id: { in: recordIds } },
    });
    await prisma.audit_logs.deleteMany({
      where: {
        resource: "MEDICAL_RECORD",
        resource_id: { in: recordIds.map(String) },
      },
    });
    await prisma.medical_records.deleteMany({ where: { id: { in: recordIds } } });
  }
  if (appointmentIds.length > 0) {
    await prisma.appointments.deleteMany({ where: { id: { in: appointmentIds } } });
  }
}

async function rollbackAfter(operation) {
  const sentinel = new Error("C01_PHASE4A1_ROLLBACK");
  await assert.rejects(
    () =>
      prisma.$transaction(async (tx) => {
        await operation(tx);
        throw sentinel;
      }),
    (error) => error === sentinel,
  );
}

async function expectForeignKeyViolation(operation) {
  await assert.rejects(
    () => prisma.$transaction(operation),
    (error) => error.code === "P2003" || /foreign key/i.test(error.message),
  );
}

test("DB: DRAFT -> FINALIZED keeps audit in the same transaction and addenda are immutable", { skip }, async () => {
  const fixture = await loadFixture();
  const originalNotify = notificationService.notify;
  notificationService.notify = async () => {};
  const appointmentIds = [];
  const recordIds = [];

  try {
    const appointment = await createAppointment(fixture);
    appointmentIds.push(appointment.id);

    const created = await medicalRecordService.create(fixture.doctor, {
      appointment_id: appointment.id,
      symptoms: "Sốt",
      diagnosis: "Cúm",
      assessment: "Theo dõi",
    });
    recordIds.push(created.id);

    assert.equal(created.status, "DRAFT");
    assert.equal(created.created_by, fixture.doctor.id);

    const updated = await medicalRecordService.update(fixture.doctor, created.id, {
      diagnosis: "Cúm mùa",
    });
    assert.equal(updated.diagnosis, "Cúm mùa");

    const updateAudit = await prisma.audit_logs.findFirst({
      where: {
        action: "UPDATE_MEDICAL_RECORD",
        resource: "MEDICAL_RECORD",
        resource_id: String(created.id),
      },
    });
    assert.ok(updateAudit);
    assert.equal(updateAudit.user_id, fixture.doctor.id);
    assert.equal(updateAudit.resource_id, String(created.id));
    assert.ok(updateAudit.created_at);

    const finalized = await medicalRecordService.finalize(fixture.doctor, created.id);
    assert.equal(finalized.status, "FINALIZED");
    assert.equal(finalized.finalized_by, fixture.doctor.id);

    const appointmentAfter = await prisma.appointments.findUnique({
      where: { id: appointment.id },
    });
    assert.equal(appointmentAfter.status, "IN_PROGRESS");

    const finalizeAudit = await prisma.audit_logs.findFirst({
      where: {
        action: "FINALIZE_MEDICAL_RECORD",
        resource: "MEDICAL_RECORD",
        resource_id: String(created.id),
      },
    });
    assert.ok(finalizeAudit);
    assert.equal(finalizeAudit.user_id, fixture.doctor.id);
    assert.equal(finalizeAudit.resource_id, String(created.id));
    assert.ok(finalizeAudit.created_at);

    await assert.rejects(
      () => medicalRecordService.update(fixture.doctor, created.id, { diagnosis: null }),
      (error) => error.statusCode === 409,
    );

    const unchanged = await prisma.medical_records.findUnique({
      where: { id: created.id },
    });
    assert.equal(unchanged.diagnosis, "Cúm mùa");

    const first = await medicalRecordService.createAddendum(fixture.doctor, created.id, {
      content: "Bổ sung kết quả xét nghiệm",
      reason: "Kết quả về sau",
    });
    const second = await medicalRecordService.createAddendum(fixture.doctor, created.id, {
      content: "Đính chính nội dung bổ sung",
      reason: "Ghi nhầm",
      references_addendum_id: first.id,
    });

    assert.equal(second.references_addendum_id, first.id);
    const firstAfter = await prisma.medical_record_addenda.findUnique({
      where: { id: first.id },
    });
    assert.equal(firstAfter.content, "Bổ sung kết quả xét nghiệm");

    const addendumAudit = await prisma.audit_logs.findFirst({
      where: {
        action: "CREATE_MEDICAL_RECORD_ADDENDUM",
        resource: "MEDICAL_RECORD",
        resource_id: String(created.id),
      },
    });
    assert.ok(addendumAudit);
    assert.equal(addendumAudit.user_id, fixture.doctor.id);
    assert.equal(addendumAudit.resource_id, String(created.id));
    assert.ok(addendumAudit.created_at);

    const addenda = await medicalRecordService.getAddenda(fixture.doctor, created.id);
    assert.equal(addenda.length, 2);
  } finally {
    notificationService.notify = originalNotify;
    await cleanup({ appointmentIds, recordIds });
  }
});

test("DB: late entry requires a reason, remains DRAFT and does not change appointment status", { skip }, async () => {
  const fixture = await loadFixture();
  const originalNotify = notificationService.notify;
  notificationService.notify = async () => {};
  const appointmentIds = [];
  const recordIds = [];

  try {
    const appointment = await createAppointment(fixture, {
      status: "COMPLETED",
      completedAt: new Date(),
    });
    appointmentIds.push(appointment.id);

    await assert.rejects(
      () =>
        medicalRecordService.create(fixture.doctor, {
          appointment_id: appointment.id,
          diagnosis: "Cúm",
        }),
      (error) => error.statusCode === 400,
    );

    const created = await medicalRecordService.create(fixture.doctor, {
      appointment_id: appointment.id,
      diagnosis: "Cúm",
      late_entry_reason: "Hồ sơ giấy bổ sung sau khám",
    });
    recordIds.push(created.id);

    assert.equal(created.status, "DRAFT");
    assert.equal(created.late_entry_reason, "Hồ sơ giấy bổ sung sau khám");

    const appointmentAfter = await prisma.appointments.findUnique({
      where: { id: appointment.id },
    });
    assert.equal(appointmentAfter.status, "COMPLETED");
  } finally {
    notificationService.notify = originalNotify;
    await cleanup({ appointmentIds, recordIds });
  }
});

test("DB: audit failure rolls back finalize and addendum writes", { skip }, async () => {
  const fixture = await loadFixture();
  const originalNotify = notificationService.notify;
  const originalAuditCreate = auditLogRepository.create;
  notificationService.notify = async () => {};
  const appointmentIds = [];
  const recordIds = [];

  try {
    const appointment = await createAppointment(fixture);
    appointmentIds.push(appointment.id);
    const draft = await medicalRecordService.create(fixture.doctor, {
      appointment_id: appointment.id,
      diagnosis: "Cúm",
    });
    recordIds.push(draft.id);

    auditLogRepository.create = async () => {
      throw new Error("audit unavailable");
    };

    await assert.rejects(
      () => medicalRecordService.finalize(fixture.doctor, draft.id),
      /audit unavailable/,
    );

    const stillDraft = await prisma.medical_records.findUnique({
      where: { id: draft.id },
    });
    assert.equal(stillDraft.status, "DRAFT");

    const noAudit = await prisma.audit_logs.findFirst({
      where: {
        action: "FINALIZE_MEDICAL_RECORD",
        resource_id: String(draft.id),
      },
    });
    assert.equal(noAudit, null);
  } finally {
    auditLogRepository.create = originalAuditCreate;
    notificationService.notify = originalNotify;
    await cleanup({ appointmentIds, recordIds });
  }
});

test("DB: audit failure rolls back addendum writes", { skip }, async () => {
  const fixture = await loadFixture();
  const originalNotify = notificationService.notify;
  const originalAuditCreate = auditLogRepository.create;
  notificationService.notify = async () => {};
  const appointmentIds = [];
  const recordIds = [];

  try {
    const appointment = await createAppointment(fixture);
    appointmentIds.push(appointment.id);
    const draft = await medicalRecordService.create(fixture.doctor, {
      appointment_id: appointment.id,
      diagnosis: "Cúm",
    });
    recordIds.push(draft.id);
    await medicalRecordService.finalize(fixture.doctor, draft.id);

    auditLogRepository.create = async () => {
      throw new Error("audit unavailable");
    };

    await assert.rejects(
      () =>
        medicalRecordService.createAddendum(fixture.doctor, draft.id, {
          content: "Bổ sung",
          reason: "Lý do",
        }),
      /audit unavailable/,
    );

    const addenda = await prisma.medical_record_addenda.findMany({
      where: { medical_record_id: draft.id },
    });
    assert.equal(addenda.length, 0);
  } finally {
    auditLogRepository.create = originalAuditCreate;
    notificationService.notify = originalNotify;
    await cleanup({ appointmentIds, recordIds });
  }
});

test("DB: audit failure rolls back create and update writes", { skip }, async () => {
  const fixture = await loadFixture();
  const originalNotify = notificationService.notify;
  const originalAuditCreate = auditLogRepository.create;
  notificationService.notify = async () => {};
  const appointmentIds = [];
  const recordIds = [];

  try {
    const appointment = await createAppointment(fixture);
    appointmentIds.push(appointment.id);

    auditLogRepository.create = async () => {
      throw new Error("audit unavailable");
    };

    await assert.rejects(
      () =>
        medicalRecordService.create(fixture.doctor, {
          appointment_id: appointment.id,
          diagnosis: "Cúm",
        }),
      /audit unavailable/,
    );

    const afterFailedCreate = await prisma.medical_records.findFirst({
      where: { appointment_id: appointment.id },
    });
    assert.equal(afterFailedCreate, null);

    auditLogRepository.create = originalAuditCreate;
    const created = await medicalRecordService.create(fixture.doctor, {
      appointment_id: appointment.id,
      diagnosis: "Cúm",
    });
    recordIds.push(created.id);

    auditLogRepository.create = async () => {
      throw new Error("audit unavailable");
    };

    await assert.rejects(
      () => medicalRecordService.update(fixture.doctor, created.id, { diagnosis: "Khác" }),
      /audit unavailable/,
    );

    const afterFailedUpdate = await prisma.medical_records.findUnique({
      where: { id: created.id },
    });
    assert.equal(afterFailedUpdate.diagnosis, "Cúm");
  } finally {
    auditLogRepository.create = originalAuditCreate;
    notificationService.notify = originalNotify;
    await cleanup({ appointmentIds, recordIds });
  }
});

test("DB: finalized records are protected by API/relations, not by database permissions", { skip }, async () => {
  const fixture = await loadFixture();
  const recordId = 16;
  const recordWithPrescriptionId = 4;
  const before = await prisma.medical_records.findUnique({ where: { id: recordId } });
  assert.ok(before);

  // Direct UPDATE is allowed by MySQL; the API guard is what blocks it.
  await rollbackAfter(async (tx) => {
    await tx.medical_records.update({
      where: { id: recordId },
      data: { diagnosis: "C01 direct DB update" },
    });
  });
  const afterUpdate = await prisma.medical_records.findUnique({ where: { id: recordId } });
  assert.equal(afterUpdate.diagnosis, before.diagnosis);

  // A finalized record without prescription/addendum can be deleted directly.
  await rollbackAfter(async (tx) => {
    await tx.medical_records.delete({ where: { id: recordId } });
  });
  assert.ok(await prisma.medical_records.findUnique({ where: { id: recordId } }));

  // A prescription blocks deleting the parent medical record.
  await expectForeignKeyViolation(async (tx) => {
    await tx.medical_records.delete({ where: { id: recordWithPrescriptionId } });
  });
  assert.ok(
    await prisma.medical_records.findUnique({ where: { id: recordWithPrescriptionId } }),
  );

  // Addendum rows are mutable/deletable directly unless referenced; API has no update/delete route.
  await rollbackAfter(async (tx) => {
    const addendum = await tx.medical_record_addenda.create({
      data: {
        medical_record_id: recordId,
        content: "Temporary addendum",
        reason: "Integrity test",
        created_by: fixture.doctor.id,
      },
    });
    await tx.medical_record_addenda.update({
      where: { id: addendum.id },
      data: { content: "Temporary addendum changed" },
    });
    await tx.medical_record_addenda.delete({ where: { id: addendum.id } });
  });
  assert.equal(
    await prisma.medical_record_addenda.count({ where: { medical_record_id: recordId } }),
    0,
  );

  // An addendum blocks deleting its medical record.
  await expectForeignKeyViolation(async (tx) => {
    await tx.medical_record_addenda.create({
      data: {
        medical_record_id: recordId,
        content: "Temporary addendum",
        reason: "Integrity test",
        created_by: fixture.doctor.id,
      },
    });
    await tx.medical_records.delete({ where: { id: recordId } });
  });
  assert.equal(
    await prisma.medical_record_addenda.count({ where: { medical_record_id: recordId } }),
    0,
  );

  // A referenced addendum blocks deleting the parent addendum.
  await expectForeignKeyViolation(async (tx) => {
    const parent = await tx.medical_record_addenda.create({
      data: {
        medical_record_id: recordId,
        content: "Parent addendum",
        reason: "Integrity test",
        created_by: fixture.doctor.id,
      },
    });
    await tx.medical_record_addenda.create({
      data: {
        medical_record_id: recordId,
        content: "Referencing addendum",
        reason: "Integrity test",
        created_by: fixture.doctor.id,
        references_addendum_id: parent.id,
      },
    });
    await tx.medical_record_addenda.delete({ where: { id: parent.id } });
  });
  assert.equal(
    await prisma.medical_record_addenda.count({ where: { medical_record_id: recordId } }),
    0,
  );
});

test("DB: follow-up endpoint updates only follow_up_date and audits the actor", { skip }, async () => {
  const fixture = await loadFixture();
  const originalNotify = notificationService.notify;
  notificationService.notify = async () => {};
  const appointmentIds = [];
  const recordIds = [];

  try {
    const appointment = await createAppointment(fixture);
    appointmentIds.push(appointment.id);
    const created = await medicalRecordService.create(fixture.doctor, {
      appointment_id: appointment.id,
      symptoms: "Sốt",
      diagnosis: "Cúm",
      clinical_examination: "Họng đỏ",
      assessment: "Theo dõi",
      conclusion: "Theo dõi",
      note: "Ghi chú gốc",
    });
    recordIds.push(created.id);
    await medicalRecordService.finalize(fixture.doctor, created.id);

    const before = await prisma.medical_records.findUnique({ where: { id: created.id } });
    const updated = await medicalRecordService.updateFollowUp(
      fixture.doctor,
      created.id,
      "2027-02-01",
    );
    const after = await prisma.medical_records.findUnique({ where: { id: created.id } });

    assert.equal(
      after.follow_up_date.toISOString().slice(0, 10),
      "2027-02-01",
    );
    for (const field of [
      "symptoms",
      "diagnosis",
      "clinical_examination",
      "assessment",
      "conclusion",
      "note",
    ]) {
      assert.equal(after[field], before[field], `${field} must not change`);
    }
    assert.equal(updated.status, "FINALIZED");

    await assert.rejects(
      () =>
        medicalRecordService.updateFollowUp(
          { id: fixture.doctor.id + 1, role: { name: "Doctor" } },
          created.id,
          "2027-03-01",
        ),
      (error) => error.statusCode === 403,
    );
    await assert.rejects(
      () =>
        medicalRecordService.updateFollowUp(
          { id: 999999, role: { name: "Patient" } },
          created.id,
          "2027-03-01",
        ),
      (error) => error.statusCode === 403,
    );

    const audit = await prisma.audit_logs.findFirst({
      where: {
        action: "UPDATE_MEDICAL_RECORD",
        resource: "MEDICAL_RECORD",
        resource_id: String(created.id),
      },
      orderBy: { id: "desc" },
    });
    assert.ok(audit);
    assert.equal(audit.user_id, fixture.doctor.id);
    assert.deepEqual(audit.metadata.changedFields, ["follow_up_date"]);
    assert.deepEqual(Object.keys(audit.old_value), ["follow_up_date"]);
    assert.deepEqual(Object.keys(audit.new_value), ["follow_up_date"]);
  } finally {
    notificationService.notify = originalNotify;
    await cleanup({ appointmentIds, recordIds });
  }
});

test("DB: a patient can only read their own medical record and addenda", { skip }, async () => {
  const records = await prisma.medical_records.findMany({
    include: {
      appointments: {
        include: {
          patient_profiles: { select: { account_id: true } },
        },
      },
    },
    orderBy: { id: "asc" },
  });
  const first = records.find(
    (item) => item.appointments?.patient_profiles?.account_id != null,
  );
  const second = records.find(
    (item) =>
      item.appointments?.patient_profiles?.account_id != null &&
      item.appointments.patient_profiles.account_id !==
        first?.appointments?.patient_profiles?.account_id,
  );
  assert.ok(first);
  assert.ok(second);

  const patientA = {
    id: first.appointments.patient_profiles.account_id,
    role: { name: "Patient" },
  };
  const patientB = {
    id: second.appointments.patient_profiles.account_id,
    role: { name: "Patient" },
  };
  const originalRecordAudit = auditLogService.record;
  auditLogService.record = async () => {};

  try {
    const ownRecord = await medicalRecordService.getById(patientA, first.id);
    assert.equal(ownRecord.id, first.id);

    await assert.rejects(
      () => medicalRecordService.getById(patientB, first.id),
      (error) => error.statusCode === 403,
    );
    await assert.rejects(
      () => medicalRecordService.getByAppointmentId(patientB, first.appointment_id),
      (error) => error.statusCode === 403,
    );
    const addenda = await medicalRecordService.getAddenda(patientA, first.id);
    assert.ok(Array.isArray(addenda));
    await assert.rejects(
      () => medicalRecordService.getAddenda(patientB, first.id),
      (error) => error.statusCode === 403,
    );
    await assert.rejects(
      () => medicalRecordService.getAddendum(patientB, first.id, 1),
      (error) => error.statusCode === 403,
    );
  } finally {
    auditLogService.record = originalRecordAudit;
  }
});

test.after(async () => {
  await prisma.$disconnect();
});
