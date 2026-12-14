import test from "node:test";
import assert from "node:assert/strict";
import appointmentService from "../src/services/appointment.service.js";
import appointmentRepository from "../src/repositories/appointment.repository.js";
import auditLogService from "../src/services/audit-log.service.js";

test("DELETE appointment is rejected with 409 without touching the repository", async () => {
  assert.equal(
    appointmentRepository.deleteById,
    undefined,
    "appointment repository must not expose a hard-delete method",
  );

  let findCalls = 0;
  const originalFind = appointmentRepository.findById;
  appointmentRepository.findById = async () => {
    findCalls += 1;
    throw new Error("repository must not be queried for a blocked delete");
  };

  try {
    await assert.rejects(
      () =>
        appointmentService.deleteAppointment(
          { id: 1, role: { name: "Admin" } },
          47,
        ),
      (error) => {
        assert.equal(error.statusCode, 409);
        assert.match(error.message, /Không thể xóa vĩnh viễn lịch hẹn/);
        assert.match(error.message, /hủy lịch/);
        return true;
      },
    );
    assert.equal(findCalls, 0);
  } finally {
    appointmentRepository.findById = originalFind;
  }
});

test("cancellation transitions remain available after disabling hard delete", () => {
  assert.deepEqual(
    appointmentService.getAllowedTransitions("Admin", "PENDING"),
    ["CONFIRMED", "CANCELLED"],
  );
  assert.deepEqual(
    appointmentService.getAllowedTransitions("Doctor", "CONFIRMED"),
    ["CANCELLED"],
  );
  assert.deepEqual(
    appointmentService.getAllowedTransitions("Patient", "PENDING"),
    ["CANCELLED"],
  );
  assert.deepEqual(
    appointmentService.getAllowedTransitions("Patient", "CONFIRMED"),
    ["CANCELLED"],
  );
});

test("a valid cancellation still updates the appointment status", async () => {
  const record = {
    id: 47,
    status: "CONFIRMED",
    schedule_id: 1,
    patient_profile_id: 2,
    booking_code: "BK47",
    consultation_type: "IN_PERSON",
    patient_profiles: { account_id: 22, full_name: "Nguyễn Văn A" },
    schedules: {
      work_date: new Date("2026-12-20T00:00:00.000Z"),
      start_time: new Date("1970-01-01T09:00:00.000Z"),
      end_time: new Date("1970-01-01T10:00:00.000Z"),
      doctor_workplaces: {
        doctor_id: 7,
        clinic_id: 1,
        consultation_fee: 300000,
        specialties: { id: 3, name: "Tim mạch" },
        clinics: { id: 1, name: "Phòng khám", address: "12 Lê Lợi" },
        doctor_profiles: {
          consultation_fee: 300000,
          users: { id: 7, first_name: "Bình", last_name: "Trần" },
        },
      },
    },
    medical_records: null,
    lab_orders: [],
    invoices: [],
  };

  const originalFind = appointmentRepository.findById;
  const originalUpdate = appointmentRepository.updateStatus;
  const originalNotify = appointmentService.notifyStatusChange;
  const originalAudit = auditLogService.record;

  appointmentRepository.findById = async () => record;
  appointmentRepository.updateStatus = async (_id, status) => ({
    ...record,
    status,
  });
  appointmentService.notifyStatusChange = async () => {};
  auditLogService.record = async () => {};

  try {
    const result = await appointmentService.updateStatus(
      { id: 1, role: { name: "Admin" } },
      47,
      "CANCELLED",
    );
    assert.equal(result.status, "CANCELLED");
  } finally {
    appointmentRepository.findById = originalFind;
    appointmentRepository.updateStatus = originalUpdate;
    appointmentService.notifyStatusChange = originalNotify;
    auditLogService.record = originalAudit;
  }
});
