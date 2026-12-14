import test from "node:test";
import assert from "node:assert/strict";
import prisma from "../src/config/prisma.js";
import prescriptionService from "../src/services/prescription.service.js";
import medicalRecordService from "../src/services/medical-record.service.js";
import healthRecordService from "../src/services/health-record.service.js";

const dbName = (() => {
  const match = (process.env.DATABASE_URL || "").match(/\/([^/?]+)(?:\?|$)/);
  return match?.[1] || "";
})();
const skip = /_test$/i.test(dbName) ? false : "requires a *_test database";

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
          doctor_profiles: { include: { users: true } },
        },
      },
    },
    orderBy: { id: "asc" },
  });
  const profiles = [];
  const seen = new Set();
  for (const profile of await prisma.patient_profiles.findMany({
    select: { id: true, account_id: true },
    orderBy: { id: "asc" },
  })) {
    if (seen.has(profile.account_id)) continue;
    seen.add(profile.account_id);
    profiles.push(profile);
    if (profiles.length === 2) break;
  }
  const medicine = await prisma.medicines.findFirst({
    where: { id: 2 },
    select: { id: true },
  });
  assert.ok(schedule && profiles.length === 2 && medicine);
  return {
    scheduleId: schedule.id,
    doctor: { id: schedule.doctor_workplaces.doctor_profiles.users.id, role: { name: "Doctor" } },
    patientId: profiles[0].id,
    patient: { id: profiles[0].account_id, role: { name: "Patient" } },
    otherPatient: { id: profiles[1].account_id, role: { name: "Patient" } },
    medicineId: medicine.id,
  };
}

async function createRecord(fixture) {
  const appointment = await prisma.appointments.create({
    data: {
      schedule_id: fixture.scheduleId,
      patient_profile_id: fixture.patientId,
      status: "IN_PROGRESS",
      consultation_type: "IN_PERSON",
      booking_code: uniqueCode("C01P5"),
    },
  });
  const record = await prisma.medical_records.create({
    data: {
      appointment_id: appointment.id,
      diagnosis: "Cúm",
      status: "DRAFT",
      created_by: fixture.doctor.id,
    },
  });
  return { appointment, record };
}

async function cleanup({ appointmentId, recordId }) {
  const rows = await prisma.prescriptions.findMany({
    where: { medical_record_id: recordId },
    select: { id: true },
  });
  const ids = rows.map((row) => row.id);
  if (ids.length) {
    await prisma.prescriptions.updateMany({
      where: { id: { in: ids } },
      data: { previous_prescription_id: null },
    });
    await prisma.prescription_details.deleteMany({ where: { prescription_id: { in: ids } } });
    await prisma.audit_logs.deleteMany({
      where: { resource: "PRESCRIPTION", resource_id: { in: ids.map(String) } },
    });
    await prisma.prescriptions.deleteMany({ where: { id: { in: ids } } });
  }
  await prisma.medical_records.deleteMany({ where: { id: recordId } });
  await prisma.appointments.deleteMany({ where: { id: appointmentId } });
}

function line(fixture, quantity = 1) {
  return { medicine_id: fixture.medicineId, quantity, dosage: "1 viên", instruction: "Sau ăn" };
}

async function newIssued(fixture, recordId) {
  const created = await prescriptionService.create(fixture.doctor, {
    medical_record_id: recordId,
    items: [line(fixture)],
  });
  return prescriptionService.issue(fixture.doctor, created.id);
}

// Lấy tất cả góc nhìn Patient về một bệnh án để đối chiếu nhất quán.
async function patientViews(fixture, recordId) {
  const current = await prescriptionService.getByMedicalRecordId(fixture.patient, recordId);
  const detail = await medicalRecordService.getById(fixture.patient, recordId);
  const summary = await healthRecordService.summary(fixture.patientId, fixture.patient);
  const medications = (await healthRecordService.medications(fixture.patientId, fixture.patient))
    .filter((row) => row.medical_record_id === recordId);
  const timeline = (await healthRecordService.timeline(fixture.patientId, fixture.patient, {
    page: 1,
    limit: 100,
    type: "PRESCRIPTION",
  })).data.filter((event) => event.detail_url.endsWith(`/${recordId}`));
  return { current, detail, summary, medications, timeline };
}

test("C01-P5 scenario 1: V1 ISSUED -> V2 DRAFT -> V2 ISSUED keeps patient view on the issued current version", { skip }, async () => {
  const fixture = await loadFixture();
  const { appointment, record } = await createRecord(fixture);
  try {
    const baseline = (await healthRecordService.summary(fixture.patientId, fixture.patient)).prescription_count;
    const v1 = await newIssued(fixture, record.id);
    const v2 = await prescriptionService.createVersion(fixture.doctor, v1.id, { reason: "Điều chỉnh liều" });
    assert.equal(v2.status, "DRAFT");

    let views = await patientViews(fixture, record.id);
    assert.equal(views.current.id, v1.id, "DRAFT V2 must not be visible to patient");
    assert.equal(views.detail.prescription.id, v1.id);
    assert.equal(views.medications.length, 1);
    assert.equal(views.medications[0].id, v1.id);
    await assert.rejects(() => prescriptionService.getById(fixture.patient, v2.id), (e) => e.statusCode === 404);

    await prescriptionService.issue(fixture.doctor, v2.id);
    views = await patientViews(fixture, record.id);
    assert.equal(views.current.id, v2.id);
    assert.equal(views.detail.prescription.id, v2.id);
    assert.deepEqual(views.medications.map((row) => row.id), [v2.id]);
    assert.equal(views.summary.prescription_count - baseline, 1);
    assert.deepEqual(views.timeline.map((event) => event.source_id), [v2.id]);

    const versions = await prescriptionService.getVersions(fixture.patient, v1.id);
    assert.deepEqual(versions.map((row) => [row.id, row.status, row.is_current]), [
      [v1.id, "ISSUED", false],
      [v2.id, "ISSUED", true],
    ]);
  } finally {
    await cleanup({ appointmentId: appointment.id, recordId: record.id });
  }
});

test("C01-P5 scenario 2 (reachable variant): V1 ISSUED -> V2 ISSUED -> V2 VOIDED -> V3 DRAFT never shows V1 or V3 as active", { skip }, async () => {
  const fixture = await loadFixture();
  const { appointment, record } = await createRecord(fixture);
  try {
    const baseline = (await healthRecordService.summary(fixture.patientId, fixture.patient)).prescription_count;
    const v1 = await newIssued(fixture, record.id);
    const v2draft = await prescriptionService.createVersion(fixture.doctor, v1.id, { reason: "Bản 2" });
    await prescriptionService.issue(fixture.doctor, v2draft.id);
    await prescriptionService.voidPrescription(fixture.doctor, v2draft.id, "Sai chỉ định");
    const v3 = await prescriptionService.createVersion(fixture.doctor, v2draft.id, { reason: "Bản 3" });
    assert.equal(v3.status, "DRAFT");

    const views = await patientViews(fixture, record.id);
    assert.notEqual(views.current.id, v1.id, "superseded ISSUED V1 must not be current");
    assert.notEqual(views.current.id, v3.id, "DRAFT V3 must not be visible");
    assert.equal(views.current.id, v2draft.id);
    assert.equal(views.current.status, "VOIDED", "voided version must keep VOIDED status");
    assert.equal(views.detail.prescription.status, "VOIDED");
    assert.equal(views.summary.prescription_count - baseline, 0, "no active prescription while latest is VOIDED");
    assert.equal(views.medications.length, 0);
    assert.deepEqual(views.timeline.map((event) => [event.source_id, event.status]), [[v2draft.id, "VOIDED"]]);

    const history = await prescriptionService.getVersions(fixture.doctor, v1.id);
    assert.deepEqual(history.map((row) => [row.version_number, row.status, row.is_current]), [
      [1, "ISSUED", false],
      [2, "VOIDED", false],
      [3, "DRAFT", true],
    ]);
    assert.equal(history[1].void_reason, "Sai chỉ định");
  } finally {
    await cleanup({ appointmentId: appointment.id, recordId: record.id });
  }
});

test("C01-P5 scenario 3 (reachable variant): V1 ISSUED -> V2 ISSUED -> V2 VOIDED -> V3 ISSUED shows only V3", { skip }, async () => {
  const fixture = await loadFixture();
  const { appointment, record } = await createRecord(fixture);
  try {
    const baseline = (await healthRecordService.summary(fixture.patientId, fixture.patient)).prescription_count;
    const v1 = await newIssued(fixture, record.id);
    const v2 = await prescriptionService.createVersion(fixture.doctor, v1.id, { reason: "Bản 2" });
    await prescriptionService.issue(fixture.doctor, v2.id);
    await prescriptionService.voidPrescription(fixture.doctor, v2.id, "Sai liều");
    const v3 = await prescriptionService.createVersion(fixture.doctor, v2.id, { reason: "Bản 3" });
    await prescriptionService.issue(fixture.doctor, v3.id);

    const views = await patientViews(fixture, record.id);
    assert.equal(views.current.id, v3.id);
    assert.equal(views.detail.prescription.id, v3.id);
    assert.equal(views.summary.prescription_count - baseline, 1);
    assert.deepEqual(views.medications.map((row) => row.id), [v3.id]);
    assert.deepEqual(views.timeline.map((event) => event.source_id), [v3.id]);

    const history = await prescriptionService.getVersions(fixture.doctor, v1.id);
    assert.deepEqual(history.map((row) => [row.version_number, row.status, row.is_current]), [
      [1, "ISSUED", false],
      [2, "VOIDED", false],
      [3, "ISSUED", true],
    ]);
  } finally {
    await cleanup({ appointmentId: appointment.id, recordId: record.id });
  }
});

test("C01-P5 authorization: non-owner doctor, patient, admin and STAFF cannot mutate a prescription", { skip }, async () => {
  const fixture = await loadFixture();
  const { appointment, record } = await createRecord(fixture);
  try {
    const issued = await newIssued(fixture, record.id);
    const actors = [
      fixture.patient,
      fixture.otherPatient,
      { id: fixture.doctor.id + 1, role: { name: "Doctor" } },
      { id: 1, role: { name: "Admin" } },
      { id: 2, role: { name: "STAFF" } },
    ];
    for (const actor of actors) {
      await assert.rejects(() => prescriptionService.issue(actor, issued.id), (e) => [403].includes(e.statusCode));
      await assert.rejects(() => prescriptionService.voidPrescription(actor, issued.id, "x"), (e) => [403].includes(e.statusCode));
      await assert.rejects(() => prescriptionService.createVersion(actor, issued.id, { reason: "x" }), (e) => [403].includes(e.statusCode));
      await assert.rejects(() => prescriptionService.reissue(actor, issued.id, "x"), (e) => [403].includes(e.statusCode));
      await assert.rejects(() => prescriptionService.update(actor, issued.id, { note: "x" }), (e) => [403].includes(e.statusCode));
    }
    const after = await prisma.prescriptions.findUnique({ where: { id: issued.id } });
    assert.equal(after.status, "ISSUED");
    assert.equal(after.void_reason, null);
  } finally {
    await cleanup({ appointmentId: appointment.id, recordId: record.id });
  }
});

test.after(async () => {
  await prisma.$disconnect();
});
