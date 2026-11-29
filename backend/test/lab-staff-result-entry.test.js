import test, { afterEach, beforeEach } from "node:test";
import assert from "node:assert/strict";
import labService from "../src/services/lab.service.js";
import labRepository from "../src/repositories/lab.repository.js";
import auditLogService from "../src/services/audit-log.service.js";

const staff = { id: 30, clinic_id: 1, role: { name: "STAFF" } };
const otherStaff = { id: 31, clinic_id: 2, role: { name: "STAFF" } };
const originalFindOrderById = labRepository.findOrderById;
const originalUpdateResult = labRepository.updateResult;
const originalAudit = auditLogService.record;

function makeOrder(overrides = {}) {
  return {
    id: 1,
    service_type: "LAB",
    status: "IN_PROGRESS",
    payment_status: "PAID",
    booking_code: "LAB-1",
    clinic_id: 1,
    patient_id: 5,
    doctor_id: 20,
    ordered_at: "2026-01-01T07:00:00.000Z",
    completed_at: null,
    patient_profiles: { id: 5, account_id: 10, full_name: "Patient QA", phone: "0900" },
    users: { id: 20, first_name: "Doc", last_name: "Tor" },
    accepted_by_user: null,
    performed_by_user: null,
    clinics: { id: 1, name: "Clinic" },
    lab_schedules: null,
    appointments: { id: 11, booking_code: "BK-1", status: "IN_PROGRESS", medical_records: null },
    lab_results: [{
      id: 101,
      lab_order_id: 1,
      test_id: 201,
      service_name_snapshot: "Glucose",
      result: null,
      unit: null,
      reference_range: null,
      findings: null,
      conclusion: null,
      measurements: null,
      note: null,
      created_at: "2026-01-01T08:00:00.000Z",
      updated_at: "2026-01-01T08:00:00.000Z",
      lab_tests: { id: 201, name: "Glucose", service_type: "LAB", price: 100000 },
      users: null,
    }],
    clinical_attachments: [],
    clinical_order_events: [],
    ...overrides,
  };
}

beforeEach(() => {
  auditLogService.record = async () => {};
});

afterEach(() => {
  labRepository.findOrderById = originalFindOrderById;
  labRepository.updateResult = originalUpdateResult;
  auditLogService.record = originalAudit;
});

test("STAFF saves LAB unit, reference range and measurements", async () => {
  const order = makeOrder();
  labRepository.findOrderById = async () => order;

  let capturedArgs = null;
  labRepository.updateResult = async (orderId, resultId, data, userId, options) => {
    capturedArgs = { orderId, resultId, data, userId, options };
    return makeOrder({
      lab_results: [{ ...order.lab_results[0], ...data, updated_at: "2026-01-01T09:00:00.000Z" }],
    });
  };

  const payload = {
    result: "4.5",
    unit: "mmol/L",
    reference_range: "3.9 - 5.6",
    measurements: { glucose: 4.5 },
  };
  const response = await labService.updateResult(1, 101, payload, staff);

  assert.equal(capturedArgs.orderId, 1);
  assert.equal(capturedArgs.resultId, 101);
  assert.equal(capturedArgs.userId, 30);
  assert.deepEqual(capturedArgs.data, payload);
  assert.equal(response.results[0].unit, "mmol/L");
  assert.equal(response.results[0].reference_range, "3.9 - 5.6");
  assert.deepEqual(response.results[0].measurements, { glucose: 4.5 });
});

test("UNPAID order cannot save a result", async () => {
  labRepository.findOrderById = async () => makeOrder({ payment_status: "UNPAID" });
  let wrote = false;
  labRepository.updateResult = async () => {
    wrote = true;
    return makeOrder();
  };

  await assert.rejects(
    () => labService.updateResult(1, 101, { result: "4.5" }, staff),
    (error) => error.statusCode === 403 || error.statusCode === 409,
  );
  assert.equal(wrote, false);
});

test("STAFF cannot save a result outside the assigned clinic", async () => {
  labRepository.findOrderById = async () => makeOrder();
  labRepository.updateResult = async () => makeOrder();

  await assert.rejects(
    () => labService.updateResult(1, 101, { result: "4.5" }, otherStaff),
    (error) => error.statusCode === 404,
  );
});

test("COMPLETED order cannot be edited", async () => {
  labRepository.findOrderById = async () => makeOrder({ status: "COMPLETED" });
  labRepository.updateResult = async () => makeOrder();

  await assert.rejects(
    () => labService.updateResult(1, 101, { result: "4.5" }, staff),
    (error) => error.statusCode === 409,
  );
});
