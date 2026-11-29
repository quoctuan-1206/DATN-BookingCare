import test, { afterEach, beforeEach } from "node:test";
import assert from "node:assert/strict";
import labService from "../src/services/lab.service.js";
import labRepository from "../src/repositories/lab.repository.js";
import auditLogService from "../src/services/audit-log.service.js";

const doctor = { id: 20, role: { name: "Doctor" } };
const otherDoctor = { id: 21, role: { name: "Doctor" } };
const originalFindOrderById = labRepository.findOrderById;
const originalAudit = auditLogService.record;

function makeOrder(overrides = {}) {
  return {
    id: 1,
    service_type: "LAB",
    status: "COMPLETED",
    booking_code: "LAB-1",
    clinic_id: 1,
    patient_id: 5,
    doctor_id: 20,
    ordered_at: "2026-01-01T07:00:00.000Z",
    completed_at: "2026-01-01T09:00:00.000Z",
    result_file_name: "legacy.pdf",
    result_file_path: "legacy.pdf",
    result_file_type: "application/pdf",
    result_file_size: 1024,
    result_uploaded_at: "2026-01-01T09:00:00.000Z",
    patient_profiles: { id: 5, account_id: 10, full_name: "Patient QA", phone: "0900" },
    users: { id: 20, first_name: "Doc", last_name: "Tor" },
    accepted_by_user: null,
    performed_by_user: null,
    clinics: { id: 1, name: "Clinic" },
    lab_schedules: null,
    appointments: { id: 11, booking_code: "BK-1", status: "COMPLETED", medical_records: null },
    lab_results: [{
      id: 101,
      lab_order_id: 1,
      test_id: 201,
      service_name_snapshot: "Glucose",
      result: "4.5",
      unit: "mmol/L",
      reference_range: "3.9 - 5.6",
      findings: "Ổn định",
      conclusion: "Bình thường",
      measurements: { value: 4.5 },
      note: "Theo dõi",
      created_at: "2026-01-01T08:00:00.000Z",
      updated_at: "2026-01-01T09:00:00.000Z",
      lab_tests: { id: 201, name: "Glucose", service_type: "LAB", price: 100000 },
      users: null,
    }],
    clinical_attachments: [{
      id: 9,
      lab_order_id: 1,
      kind: "DOCUMENT",
      original_name: "legacy.pdf",
      storage_path: "legacy.pdf",
      mime_type: "application/pdf",
      file_size: 1024,
      uploaded_by: 30,
      created_at: "2026-01-01T09:00:00.000Z",
      users: null,
    }],
    clinical_order_events: [],
    ...overrides,
  };
}

beforeEach(() => {
  auditLogService.record = async () => {};
});

afterEach(() => {
  labRepository.findOrderById = originalFindOrderById;
  auditLogService.record = originalAudit;
});

test("doctor sees full result fields and attachment linkage", async () => {
  labRepository.findOrderById = async () => makeOrder();
  const order = await labService.getOrderById(1, doctor);

  assert.equal(order.results[0].result, "4.5");
  assert.equal(order.results[0].unit, "mmol/L");
  assert.equal(order.results[0].reference_range, "3.9 - 5.6");
  assert.equal(order.results[0].findings, "Ổn định");
  assert.equal(order.results[0].conclusion, "Bình thường");
  assert.deepEqual(order.results[0].measurements, { value: 4.5 });
  assert.equal(order.result_file.attachment_id, 9);
  assert.equal(order.attachments.length, 1);
});

test("another doctor cannot view the order", async () => {
  labRepository.findOrderById = async () => makeOrder();
  await assert.rejects(
    () => labService.getOrderById(1, otherDoctor),
    (error) => error.statusCode === 403,
  );
});
