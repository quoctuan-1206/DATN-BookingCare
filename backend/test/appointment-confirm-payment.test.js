import test from "node:test";
import assert from "node:assert/strict";
import appointmentService from "../src/services/appointment.service.js";
import appointmentRepository from "../src/repositories/appointment.repository.js";
import auditLogService from "../src/services/audit-log.service.js";

const doctor = { id: 7, role: { name: "Doctor" } };

function appointment({ status = "PENDING", invoices } = {}) {
  return {
    id: 47,
    status,
    consultation_type: "ONLINE",
    schedule_id: 1,
    booking_code: "BK47",
    schedules: {
      work_date: new Date("2026-12-05T00:00:00.000Z"),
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
    patient_profiles: { account_id: 22, full_name: "Nguyễn Văn A" },
    medical_records: null,
    lab_orders: [],
    consultation_session: null,
    invoices:
      invoices ?? [{ invoice_type: "CLINIC_FEE", payment_status: "UNPAID" }],
  };
}

function withMocks({ record = appointment() } = {}) {
  const originals = {
    findById: appointmentRepository.findById,
    updateStatus: appointmentRepository.updateStatus,
    notifyStatusChange: appointmentService.notifyStatusChange,
    auditRecord: auditLogService.record,
  };

  appointmentRepository.findById = async () => record;
  appointmentRepository.updateStatus = async (_id, status) => ({
    ...record,
    status,
  });
  appointmentService.notifyStatusChange = async () => {};
  auditLogService.record = async () => {};

  return () => {
    appointmentRepository.findById = originals.findById;
    appointmentRepository.updateStatus = originals.updateStatus;
    appointmentService.notifyStatusChange = originals.notifyStatusChange;
    auditLogService.record = originals.auditRecord;
  };
}

test("online appointment cannot be confirmed before the clinic fee is paid", async () => {
  const restore = withMocks();
  try {
    await assert.rejects(
      appointmentService.updateStatus(doctor, 47, "CONFIRMED"),
      (error) => {
        assert.equal(error.statusCode, 409);
        assert.match(error.message, /thanh toán/);
        return true;
      },
    );
  } finally {
    restore();
  }
});

test("online appointment can be confirmed after the clinic fee is paid", async () => {
  const restore = withMocks({
    record: appointment({
      invoices: [{ invoice_type: "CLINIC_FEE", payment_status: "PAID" }],
    }),
  });
  try {
    const result = await appointmentService.updateStatus(
      doctor,
      47,
      "CONFIRMED",
    );
    assert.equal(result.status, "CONFIRMED");
  } finally {
    restore();
  }
});

test("in-person appointment confirmation keeps the existing payment flow", async () => {
  const inPerson = appointment({
    invoices: [{ invoice_type: "CLINIC_FEE", payment_status: "UNPAID" }],
  });
  inPerson.consultation_type = "IN_PERSON";
  const restore = withMocks({ record: inPerson });
  try {
    const result = await appointmentService.updateStatus(
      doctor,
      47,
      "CONFIRMED",
    );
    assert.equal(result.status, "CONFIRMED");
  } finally {
    restore();
  }
});

test("online confirmation notification tells the patient to enter the video room", async () => {
  const sent = [];
  const notificationService = (await import("../src/services/notification.service.js")).default;
  const originalNotify = notificationService.notify;
  notificationService.notify = async (userId, payload) => {
    sent.push({ userId, payload });
  };

  try {
    const online = appointment({ status: "CONFIRMED" });
    await appointmentService.notifyStatusChange(online, "CONFIRMED", "Doctor");

    assert.equal(sent.length, 1);
    assert.match(sent[0].payload.title, /trực tuyến/i);
    assert.match(sent[0].payload.content, /vào phòng/i);
  } finally {
    notificationService.notify = originalNotify;
  }
});
