import test from "node:test";
import assert from "node:assert/strict";
import appointmentService from "../src/services/appointment.service.js";
import appointmentRepository from "../src/repositories/appointment.repository.js";
import auditLogService from "../src/services/audit-log.service.js";

const doctor = { id: 7, role: { name: "Doctor" } };
const today = new Intl.DateTimeFormat("en-CA", {
  timeZone: "Asia/Ho_Chi_Minh",
  year: "numeric",
  month: "2-digit",
  day: "2-digit",
}).format(new Date());

function appointment({ sessionStatus }) {
  return {
    id: 47,
    status: "IN_PROGRESS",
    consultation_type: "ONLINE",
    schedule_id: 1,
    booking_code: "BK47",
    schedules: {
      work_date: new Date(`${today}T00:00:00.000Z`),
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
    medical_records: { id: 1, diagnosis: "Đau đầu" },
    lab_orders: [],
    invoices: [{ invoice_type: "CLINIC_FEE", payment_status: "PAID" }],
    consultation_session: { status: sessionStatus },
  };
}

function withMocks(record) {
  const originals = {
    findById: appointmentRepository.findById,
    transitionStatus: appointmentRepository.transitionStatus,
    notifyStatusChange: appointmentService.notifyStatusChange,
    auditRecord: auditLogService.record,
  };

  appointmentRepository.findById = async () => record;
  appointmentRepository.transitionStatus = async (_id, _from, to) => ({
    ...record,
    status: to,
  });
  appointmentService.notifyStatusChange = async () => {};
  auditLogService.record = async () => {};

  return () => {
    appointmentRepository.findById = originals.findById;
    appointmentRepository.transitionStatus = originals.transitionStatus;
    appointmentService.notifyStatusChange = originals.notifyStatusChange;
    auditLogService.record = originals.auditRecord;
  };
}

test("online appointment cannot complete before the consultation session ends", async () => {
  const restore = withMocks(appointment({ sessionStatus: "IN_PROGRESS" }));
  try {
    await assert.rejects(
      appointmentService.performWorkflowAction(doctor, 47, "complete"),
      (error) => {
        assert.equal(error.statusCode, 409);
        assert.match(error.message, /kết thúc phiên tư vấn/i);
        return true;
      },
    );
  } finally {
    restore();
  }
});

test("online appointment completes after the consultation session ends", async () => {
  const restore = withMocks(appointment({ sessionStatus: "COMPLETED" }));
  try {
    const result = await appointmentService.performWorkflowAction(
      doctor,
      47,
      "complete",
    );
    assert.equal(result.status, "COMPLETED");
  } finally {
    restore();
  }
});

test("online appointment still requires a medical record after the session ends", async () => {
  const record = appointment({ sessionStatus: "COMPLETED" });
  record.medical_records = null;
  const restore = withMocks(record);
  try {
    await assert.rejects(
      appointmentService.performWorkflowAction(doctor, 47, "complete"),
      (error) => {
        assert.equal(error.statusCode, 400);
        assert.match(error.message, /hồ sơ bệnh án/i);
        return true;
      },
    );
  } finally {
    restore();
  }
});

test("online appointment still requires a final diagnosis after the session ends", async () => {
  const record = appointment({ sessionStatus: "COMPLETED" });
  record.medical_records = { id: 1, diagnosis: "   " };
  const restore = withMocks(record);
  try {
    await assert.rejects(
      appointmentService.performWorkflowAction(doctor, 47, "complete"),
      (error) => {
        assert.equal(error.statusCode, 400);
        assert.match(error.message, /chẩn đoán/i);
        return true;
      },
    );
  } finally {
    restore();
  }
});
