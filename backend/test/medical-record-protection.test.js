import test from "node:test";
import assert from "node:assert/strict";
import medicalRecordService from "../src/services/medical-record.service.js";
import medicalRecordRepository from "../src/repositories/medical-record.repository.js";
import appointmentRepository from "../src/repositories/appointment.repository.js";
import auditLogService from "../src/services/audit-log.service.js";
import notificationService from "../src/services/notification.service.js";
import prisma from "../src/config/prisma.js";
import { updateFollowUpSchema } from "../src/validators/medical-record.validator.js";

const doctor = { id: 7, role: { name: "Doctor" } };
const otherDoctor = { id: 8, role: { name: "Doctor" } };
const admin = { id: 1, role: { name: "Admin" } };
const patient = { id: 22, role: { name: "Patient" } };
const otherPatient = { id: 23, role: { name: "Patient" } };
const tx = { __transaction: true };

function appointment(overrides = {}) {
  return {
    id: 47,
    status: "IN_PROGRESS",
    consultation_type: "IN_PERSON",
    booking_code: "BK47",
    schedules: {
      work_date: new Date("2026-12-20T00:00:00.000Z"),
      start_time: new Date("1970-01-01T09:00:00.000Z"),
      end_time: new Date("1970-01-01T10:00:00.000Z"),
      doctor_workplaces: {
        doctor_id: 7,
        clinic_id: 1,
        clinics: { id: 1, name: "Phòng khám", address: "12 Lê Lợi" },
        specialties: { id: 3, name: "Tim mạch" },
        doctor_profiles: {
          consultation_fee: 300000,
          users: { id: 7, first_name: "Bình", last_name: "Trần" },
        },
      },
    },
    patient_profiles: {
      id: 2,
      account_id: 22,
      full_name: "Nguyễn Văn A",
      phone: "0900000000",
    },
    lab_orders: [],
    ...overrides,
  };
}

function record(overrides = {}) {
  const appt = appointment();
  return {
    id: 10,
    appointment_id: 47,
    status: "DRAFT",
    symptoms: "Sốt",
    diagnosis: "Cúm",
    conclusion: "Theo dõi",
    note: null,
    created_at: new Date("2026-12-01T00:00:00.000Z"),
    prescriptions: null,
    addenda: [],
    appointments: appt,
    ...overrides,
  };
}

function harness({ recordValue = record(), appointmentValue = appointment() } = {}) {
  const auditCalls = [];
  const createdAddenda = [];
  const originals = {
    transaction: prisma.$transaction,
    findById: medicalRecordRepository.findById,
    findByAppointmentId: medicalRecordRepository.findByAppointmentId,
    create: medicalRecordRepository.create,
    update: medicalRecordRepository.update,
    finalize: medicalRecordRepository.finalize,
    updateFollowUp: medicalRecordRepository.updateFollowUp,
    createAddendum: medicalRecordRepository.createAddendum,
    findAddenda: medicalRecordRepository.findAddenda,
    findAddendum: medicalRecordRepository.findAddendum,
    appointmentFindById: appointmentRepository.findById,
    auditCreate: auditLogService.create,
    notify: notificationService.notify,
  };

  prisma.$transaction = async (callback) => callback(tx);
  appointmentRepository.findById = async () => appointmentValue;
  medicalRecordRepository.findByAppointmentId = async (_id, db) => {
    if (db !== undefined) assert.equal(db, tx);
    return null;
  };
  medicalRecordRepository.findById = async (_id, db) => {
    if (db !== undefined) assert.equal(db, tx);
    return recordValue;
  };
  medicalRecordRepository.create = async (data, db) => {
    assert.equal(db, tx);
    return record({ ...data, id: 10, status: "DRAFT" });
  };
  medicalRecordRepository.update = async (_id, data, db) => {
    assert.equal(db, tx);
    return record({ ...recordValue, ...data });
  };
  medicalRecordRepository.finalize = async (_id, userId, db) => {
    assert.equal(db, tx);
    return record({
      ...recordValue,
      status: "FINALIZED",
      finalized_by: userId,
      finalized_at: new Date("2026-12-12T00:00:00.000Z"),
    });
  };
  medicalRecordRepository.updateFollowUp = async (_id, value, db) => {
    assert.equal(db, tx);
    return record({ ...recordValue, follow_up_date: value });
  };
  medicalRecordRepository.createAddendum = async (data, db) => {
    assert.equal(db, tx);
    const addendum = {
      id: createdAddenda.length + 1,
      ...data,
      created_at: new Date("2026-12-12T00:00:00.000Z"),
      users: { id: data.created_by, first_name: "Bình", last_name: "Trần" },
    };
    createdAddenda.push(addendum);
    return addendum;
  };
  medicalRecordRepository.findAddenda = async (_id, db) => {
    if (db !== undefined) assert.equal(db, tx);
    return createdAddenda;
  };
  medicalRecordRepository.findAddendum = async (_recordId, addendumId, db) => {
    if (db !== undefined) assert.equal(db, tx);
    return createdAddenda.find((item) => item.id === Number(addendumId)) || null;
  };
  auditLogService.create = async (input, options) => {
    assert.equal(options?.db, tx);
    auditCalls.push(input);
    return { id: auditCalls.length, ...input };
  };
  notificationService.notify = async () => {};

  return {
    auditCalls,
    createdAddenda,
    restore() {
      prisma.$transaction = originals.transaction;
      medicalRecordRepository.findById = originals.findById;
      medicalRecordRepository.findByAppointmentId = originals.findByAppointmentId;
      medicalRecordRepository.create = originals.create;
      medicalRecordRepository.update = originals.update;
      medicalRecordRepository.finalize = originals.finalize;
      medicalRecordRepository.updateFollowUp = originals.updateFollowUp;
      medicalRecordRepository.createAddendum = originals.createAddendum;
      medicalRecordRepository.findAddenda = originals.findAddenda;
      medicalRecordRepository.findAddendum = originals.findAddendum;
      appointmentRepository.findById = originals.appointmentFindById;
      auditLogService.create = originals.auditCreate;
      notificationService.notify = originals.notify;
    },
  };
}

test("create stores a DRAFT record and audits it in the same transaction", async () => {
  const h = harness();
  try {
    const result = await medicalRecordService.create(doctor, {
      appointment_id: 47,
      symptoms: "Sốt",
      diagnosis: "Cúm",
    });

    assert.equal(result.status, "DRAFT");
    assert.equal(h.auditCalls.length, 1);
    assert.equal(h.auditCalls[0].action, "CREATE_MEDICAL_RECORD");
    assert.equal(h.auditCalls[0].resource, "MEDICAL_RECORD");
    assert.equal(h.auditCalls[0].newValue.diagnosis, "Cúm");
  } finally {
    h.restore();
  }
});

test("create for a COMPLETED appointment requires a non-empty late entry reason", async () => {
  const h = harness({ appointmentValue: appointment({ status: "COMPLETED" }) });
  try {
    await assert.rejects(
      () =>
        medicalRecordService.create(doctor, {
          appointment_id: 47,
          diagnosis: "Cúm",
          late_entry_reason: "   ",
        }),
      (error) => error.statusCode === 400 && /lý do/i.test(error.message),
    );
    assert.equal(h.auditCalls.length, 0);
  } finally {
    h.restore();
  }
});

test("late entry stores the reason and still creates a DRAFT without touching the appointment", async () => {
  const h = harness({ appointmentValue: appointment({ status: "COMPLETED" }) });
  try {
    const result = await medicalRecordService.create(doctor, {
      appointment_id: 47,
      diagnosis: "Cúm",
      late_entry_reason: "Bệnh nhân bổ sung hồ sơ sau khám",
    });

    assert.equal(result.status, "DRAFT");
    assert.equal(h.auditCalls[0].action, "CREATE_MEDICAL_RECORD");
    assert.equal(h.auditCalls[0].metadata.lateEntryReason, "Bệnh nhân bổ sung hồ sơ sau khám");
    assert.equal(h.auditCalls[0].metadata.lateEntry, true);
  } finally {
    h.restore();
  }
});

test("update allows a DRAFT record and audits old and new values", async () => {
  const h = harness();
  try {
    const result = await medicalRecordService.update(doctor, 10, {
      diagnosis: "Cúm mùa",
    });

    assert.equal(result.diagnosis, "Cúm mùa");
    assert.equal(h.auditCalls[0].action, "UPDATE_MEDICAL_RECORD");
    assert.equal(h.auditCalls[0].oldValue.diagnosis, "Cúm");
    assert.equal(h.auditCalls[0].newValue.diagnosis, "Cúm mùa");
  } finally {
    h.restore();
  }
});

test("update rejects a FINALIZED record, including a null diagnosis", async () => {
  for (const data of [{ diagnosis: "Khác" }, { diagnosis: null }]) {
    const h = harness({ recordValue: record({ status: "FINALIZED" }) });
    try {
      await assert.rejects(
        () => medicalRecordService.update(doctor, 10, data),
        (error) => error.statusCode === 409 && /xác nhận|final/i.test(error.message),
      );
      assert.equal(h.auditCalls.length, 0);
    } finally {
      h.restore();
    }
  }
});

test("Admin cannot update a FINALIZED medical record", async () => {
  const h = harness({ recordValue: record({ status: "FINALIZED" }) });
  try {
    await assert.rejects(
      () => medicalRecordService.update(admin, 10, { diagnosis: "Khác" }),
      (error) => error.statusCode === 409,
    );
  } finally {
    h.restore();
  }
});

test("finalize changes a DRAFT to FINALIZED and writes audit", async () => {
  const h = harness();
  try {
    const result = await medicalRecordService.finalize(doctor, 10);

    assert.equal(result.status, "FINALIZED");
    assert.equal(result.finalized_by, doctor.id);
    assert.equal(h.auditCalls[0].action, "FINALIZE_MEDICAL_RECORD");
    assert.equal(h.auditCalls[0].oldValue.status, "DRAFT");
    assert.equal(h.auditCalls[0].newValue.status, "FINALIZED");
  } finally {
    h.restore();
  }
});

test("finalize rejects an already FINALIZED record", async () => {
  const h = harness({ recordValue: record({ status: "FINALIZED" }) });
  try {
    await assert.rejects(
      () => medicalRecordService.finalize(doctor, 10),
      (error) => error.statusCode === 409,
    );
  } finally {
    h.restore();
  }
});

test("finalize is limited to the owning doctor", async () => {
  for (const actor of [admin, otherDoctor]) {
    const h = harness();
    try {
      await assert.rejects(
        () => medicalRecordService.finalize(actor, 10),
        (error) => error.statusCode === 403,
      );
    } finally {
      h.restore();
    }
  }
});

test("addendum is allowed for FINALIZED records and audits the addendum", async () => {
  const h = harness({ recordValue: record({ status: "FINALIZED" }) });
  try {
    const result = await medicalRecordService.createAddendum(doctor, 10, {
      content: "Bổ sung kết quả xét nghiệm",
      reason: "Có kết quả muộn",
    });

    assert.equal(result.content, "Bổ sung kết quả xét nghiệm");
    assert.equal(h.auditCalls[0].action, "CREATE_MEDICAL_RECORD_ADDENDUM");
    assert.equal(h.auditCalls[0].resource, "MEDICAL_RECORD");
    assert.equal(h.auditCalls[0].metadata.addendumId, result.id);
  } finally {
    h.restore();
  }
});

test("addendum is rejected for DRAFT records", async () => {
  const h = harness();
  try {
    await assert.rejects(
      () =>
        medicalRecordService.createAddendum(doctor, 10, {
          content: "Bổ sung",
          reason: "Lý do",
        }),
      (error) => error.statusCode === 409,
    );
  } finally {
    h.restore();
  }
});

test("addendum rejects empty content or reason", async () => {
  for (const data of [
    { content: "   ", reason: "Lý do" },
    { content: "Nội dung", reason: "   " },
  ]) {
    const h = harness({ recordValue: record({ status: "FINALIZED" }) });
    try {
      await assert.rejects(
        () => medicalRecordService.createAddendum(doctor, 10, data),
        (error) => error.statusCode === 400,
      );
    } finally {
      h.restore();
    }
  }
});

test("addendum is limited to the owning doctor", async () => {
  for (const actor of [admin, otherDoctor, patient]) {
    const h = harness({ recordValue: record({ status: "FINALIZED" }) });
    try {
      await assert.rejects(
        () =>
          medicalRecordService.createAddendum(actor, 10, {
            content: "Nội dung",
            reason: "Lý do",
          }),
        (error) => error.statusCode === 403,
      );
    } finally {
      h.restore();
    }
  }
});

test("getAddenda respects medical record view permissions", async () => {
  const h = harness({ recordValue: record({ status: "FINALIZED" }) });
  try {
    const own = await medicalRecordService.getAddenda(patient, 10);
    assert.deepEqual(own, []);

    await assert.rejects(
      () => medicalRecordService.getAddenda(otherPatient, 10),
      (error) => error.statusCode === 403,
    );
  } finally {
    h.restore();
  }
});

test("follow-up update remains available after finalization and is audited", async () => {
  const h = harness({ recordValue: record({ status: "FINALIZED" }) });
  try {
    const result = await medicalRecordService.updateFollowUp(
      doctor,
      10,
      "2027-01-10",
    );

    assert.equal(result.follow_up_date, "2027-01-10");
    assert.equal(h.auditCalls[0].action, "UPDATE_MEDICAL_RECORD");
    assert.deepEqual(h.auditCalls[0].metadata.changedFields, ["follow_up_date"]);
  } finally {
    h.restore();
  }
});

test("follow-up schema strips clinical fields and requires the date field", () => {
  const parsed = updateFollowUpSchema.parse({
    follow_up_date: "2027-01-10",
    diagnosis: "Không được phép",
    conclusion: "Không được phép",
    note: "Không được phép",
  });

  assert.deepEqual(parsed, { follow_up_date: "2027-01-10" });
  assert.throws(() => updateFollowUpSchema.parse({}), /invalid|required/i);
});

test("audit failure aborts the business operation", async () => {
  const h = harness();
  auditLogService.create = async () => {
    throw new Error("audit unavailable");
  };

  try {
    await assert.rejects(
      () => medicalRecordService.finalize(doctor, 10),
      /audit unavailable/,
    );
  } finally {
    h.restore();
  }
});
