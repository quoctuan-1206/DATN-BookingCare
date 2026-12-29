import test, { afterEach, beforeEach } from "node:test";
import assert from "node:assert/strict";
import labService from "../src/services/lab.service.js";
import labRepository from "../src/repositories/lab.repository.js";
import labController from "../src/controllers/lab.controller.js";
import auditLogService from "../src/services/audit-log.service.js";

const patient = { id: 10, role: { name: "Patient" } };
const originalFindOrderById = labRepository.findOrderById;
const originalFindAttachmentById = labRepository.findAttachmentById;
const originalGetAttachmentFile = labService.getAttachmentFile;
const originalAuditRecord = auditLogService.record;

function makeResult(overrides = {}) {
  return {
    id: 101,
    lab_order_id: 1,
    test_id: 201,
    service_name_snapshot: "Glucose",
    result: "4.5",
    unit: "mmol/L",
    reference_range: "3.9 - 5.6",
    findings: null,
    conclusion: "Trong giới hạn",
    measurements: null,
    note: "Đã kiểm tra",
    created_at: "2026-01-01T08:00:00.000Z",
    updated_at: "2026-01-01T09:00:00.000Z",
    lab_tests: { id: 201, name: "Glucose", service_type: "LAB", price: 100000 },
    users: null,
    ...overrides,
  };
}

function makeAttachment(overrides = {}) {
  return {
    id: 9,
    lab_order_id: 1,
    kind: "DOCUMENT",
    original_name: "ket-qua.pdf",
    storage_path: "ket-qua.pdf",
    mime_type: "application/pdf",
    file_size: 1024,
    uploaded_by: 30,
    created_at: "2026-01-01T09:00:00.000Z",
    users: null,
    ...overrides,
  };
}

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
    result_file_name: "ket-qua.pdf",
    result_file_path: "ket-qua.pdf",
    result_file_type: "application/pdf",
    result_file_size: 1024,
    result_uploaded_at: "2026-01-01T09:00:00.000Z",
    patient_profiles: { id: 5, account_id: 10, full_name: "Patient QA", phone: "0900" },
    users: { id: 20, first_name: "Doc", last_name: "Tor" },
    accepted_by_user: null,
    performed_by_user: { id: 30, first_name: "Staff", last_name: "QA" },
    clinics: { id: 1, name: "Clinic" },
    lab_schedules: null,
    appointments: { id: 11, booking_code: "BK-1", status: "COMPLETED", medical_records: null },
    lab_results: [makeResult()],
    clinical_attachments: [makeAttachment()],
    clinical_order_events: [],
    ...overrides,
  };
}

beforeEach(() => {
  auditLogService.record = async () => {};
});

afterEach(() => {
  labRepository.findOrderById = originalFindOrderById;
  labRepository.findAttachmentById = originalFindAttachmentById;
  labService.getAttachmentFile = originalGetAttachmentFile;
  auditLogService.record = originalAuditRecord;
});

test("PD2-01..06: completed patient result includes all result fields", async () => {
  labRepository.findOrderById = async () => makeOrder();
  const order = await labService.getOrderById(1, patient, "LAB");

  assert.equal(order.results.length, 1);
  const result = order.results[0];
  assert.equal(result.result, "4.5");
  assert.equal(result.unit, "mmol/L");
  assert.equal(result.reference_range, "3.9 - 5.6");
  assert.equal(result.conclusion, "Trong giới hạn");
  assert.equal(result.note, "Đã kiểm tra");
  assert.equal(result.test_name, "Glucose");
});

test("PD2-06: multiple results each keep unit/reference", async () => {
  labRepository.findOrderById = async () =>
    makeOrder({
      lab_results: [
        makeResult({ id: 101, test_id: 201 }),
        makeResult({
          id: 102,
          test_id: 202,
          service_name_snapshot: "Creatinine",
          result: "80",
          unit: "µmol/L",
          reference_range: "60 - 110",
          conclusion: null,
        }),
      ],
    });

  const order = await labService.getOrderById(1, patient, "LAB");
  assert.equal(order.results.length, 2);
  assert.equal(order.results[0].unit, "mmol/L");
  assert.equal(order.results[1].unit, "µmol/L");
  assert.equal(order.results[1].reference_range, "60 - 110");
});

test("PD2-07: empty results remain an empty array", async () => {
  labRepository.findOrderById = async () =>
    makeOrder({ lab_results: [], clinical_attachments: [] });
  const order = await labService.getOrderById(1, patient, "LAB");
  assert.deepEqual(order.results, []);
});

test("PD2-08: patient does not receive results before COMPLETED", async () => {
  labRepository.findOrderById = async () =>
    makeOrder({ status: "IN_PROGRESS" });
  const order = await labService.getOrderById(1, patient, "LAB");

  assert.equal(order.results[0].result, null);
  assert.equal(order.results[0].unit, null);
  assert.equal(order.results[0].reference_range, null);
  assert.equal(order.results[0].findings, null);
  assert.equal(order.results[0].conclusion, null);
  assert.equal(order.results[0].measurements, null);
  assert.deepEqual(order.attachments, []);
  assert.equal(order.result_file, null);
});

test("PD2-11/12: legacy result_file links matching attachment id", async () => {
  labRepository.findOrderById = async () => makeOrder();
  const order = await labService.getOrderById(1, patient, "LAB");

  assert.equal(order.result_file.attachment_id, 9);
  assert.equal(order.attachments.length, 1);
  assert.equal(order.attachments[0].id, 9);
});

test("PD2-11/12: legacy result_file without attachment has null attachment_id", async () => {
  labRepository.findOrderById = async () =>
    makeOrder({ clinical_attachments: [] });
  const order = await labService.getOrderById(1, patient, "LAB");

  assert.equal(order.result_file.attachment_id, null);
  assert.deepEqual(order.attachments, []);
});

test("PD2-14: another patient cannot download legacy result file", async () => {
  labRepository.findOrderById = async () =>
    makeOrder({ patient_profiles: { id: 5, account_id: 99, full_name: "Other" } });

  await assert.rejects(
    () => labService.getResultFile(1, patient),
    (error) => error.statusCode === 403,
  );
});

test("PD2-15: patient cannot download legacy file before COMPLETED", async () => {
  labRepository.findOrderById = async () =>
    makeOrder({ status: "IN_PROGRESS" });

  await assert.rejects(
    () => labService.getResultFile(1, patient),
    (error) => error.statusCode === 403,
  );
});

test("PD2-14: another patient cannot download unified attachment", async () => {
  labRepository.findAttachmentById = async () => ({
    id: 9,
    lab_order_id: 1,
    storage_path: "ket-qua.pdf",
    original_name: "ket-qua.pdf",
    mime_type: "application/pdf",
    lab_orders: makeOrder({
      patient_profiles: { id: 5, account_id: 99, full_name: "Other" },
    }),
  });

  await assert.rejects(
    () => labService.getAttachmentFile(9, patient),
    (error) => error.statusCode === 403,
  );
});

test("PD2-15: patient cannot download unified attachment before COMPLETED", async () => {
  labRepository.findAttachmentById = async () => ({
    id: 9,
    lab_order_id: 1,
    storage_path: "ket-qua.pdf",
    original_name: "ket-qua.pdf",
    mime_type: "application/pdf",
    lab_orders: makeOrder({ status: "IN_PROGRESS" }),
  });

  await assert.rejects(
    () => labService.getAttachmentFile(9, patient),
    (error) => error.statusCode === 403,
  );
});

test("PD2-16: missing physical file returns 404", async () => {
  const prevUrl = process.env.SUPABASE_URL;
  const prevKey = process.env.SUPABASE_SERVICE_ROLE_KEY;
  delete process.env.SUPABASE_URL;
  delete process.env.SUPABASE_SERVICE_ROLE_KEY;
  try {
    labService.getAttachmentFile = async () => ({
      path: "definitely-missing-7d2d2.pdf",
      name: "missing.pdf",
      type: "application/pdf",
    });

    const response = {
      statusCode: 200,
      body: null,
      status(code) {
        this.statusCode = code;
        return this;
      },
      json(payload) {
        this.body = payload;
        return this;
      },
    };
    const next = (error) => {
      throw error;
    };

    await labController.downloadAttachment(
      { params: { id: "9" }, user: patient, query: {} },
      response,
      next,
    );

    assert.equal(response.statusCode, 404);
    assert.match(response.body.message, /không còn tồn tại/i);
  } finally {
    if (prevUrl === undefined) delete process.env.SUPABASE_URL;
    else process.env.SUPABASE_URL = prevUrl;
    if (prevKey === undefined) delete process.env.SUPABASE_SERVICE_ROLE_KEY;
    else process.env.SUPABASE_SERVICE_ROLE_KEY = prevKey;
  }
});
