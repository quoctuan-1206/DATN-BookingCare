import test from "node:test";
import assert from "node:assert/strict";
import {
  getNextStatusAfterResultFile,
  getNextStatusAfterResultUpdate,
  hasMeaningfulText,
  hasValidMeasurements,
  isOrderCompleteForServiceType,
  isPaymentSettled,
  isResultCompleteForServiceType,
} from "../src/utils/lab-result-policy.js";

test("hasMeaningfulText rejects empty and whitespace-only strings", () => {
  assert.equal(hasMeaningfulText(""), false);
  assert.equal(hasMeaningfulText("   "), false);
  assert.equal(hasMeaningfulText("\n\t"), false);
  assert.equal(hasMeaningfulText("ok"), true);
  assert.equal(hasMeaningfulText(null), false);
  assert.equal(hasMeaningfulText(0), false);
});

test("hasValidMeasurements handles numeric, boolean and text measurements", () => {
  assert.equal(hasValidMeasurements(null), false);
  assert.equal(hasValidMeasurements(undefined), false);
  assert.equal(hasValidMeasurements([]), false);
  assert.equal(hasValidMeasurements({}), false);
  assert.equal(hasValidMeasurements({ value: 5.2 }), true);
  assert.equal(hasValidMeasurements({ value: 0 }), true);
  assert.equal(hasValidMeasurements({ value: false }), true);
  assert.equal(hasValidMeasurements({ value: null }), false);
  assert.equal(hasValidMeasurements({ value: "   " }), false);
  assert.equal(hasValidMeasurements({ value: "4.5" }), true);
  assert.equal(hasValidMeasurements({ nested: { value: 4.5 } }), true);
  assert.equal(hasValidMeasurements({ nested: { value: null } }), false);
  assert.equal(hasValidMeasurements({ nested: [] }), false);
  assert.equal(hasValidMeasurements({ values: [0] }), true);
  assert.equal(hasValidMeasurements({ values: [null, ""] }), false);
});

test("hasValidMeasurements ignores note-only objects", () => {
  assert.equal(hasValidMeasurements({ note: "đã kiểm tra" }), false);
  assert.equal(hasValidMeasurements({ note: "   " }), false);
  assert.equal(hasValidMeasurements({ notes: "đã kiểm tra" }), false);
  assert.equal(hasValidMeasurements({ description: "đã kiểm tra" }), false);
  assert.equal(
    hasValidMeasurements({ note: "đã kiểm tra", value: 5.2 }),
    true,
  );
});

test("LAB measurements with only a note do not satisfy completion", () => {
  assert.equal(
    isResultCompleteForServiceType("LAB", {
      result: null,
      measurements: { note: "đã kiểm tra" },
    }),
    false,
  );
  assert.equal(
    isResultCompleteForServiceType("LAB", {
      result: null,
      measurements: { value: 5.2 },
    }),
    true,
  );
});

test("LAB is complete with result text or valid measurements", () => {
  assert.equal(
    isResultCompleteForServiceType("LAB", { result: "4.5", measurements: null }),
    true,
  );
  assert.equal(
    isResultCompleteForServiceType("LAB", { result: null, measurements: { value: 4.5 } }),
    true,
  );
  assert.equal(
    isResultCompleteForServiceType("LAB", { result: "   ", measurements: {} }),
    false,
  );
  assert.equal(
    isResultCompleteForServiceType("LAB", { result: null, measurements: null }),
    false,
  );
});

test("XRAY, ULTRASOUND and ENDOSCOPY require findings and conclusion", () => {
  for (const serviceType of ["XRAY", "ULTRASOUND", "ENDOSCOPY"]) {
    assert.equal(
      isResultCompleteForServiceType(serviceType, {
        findings: "Mô tả",
        conclusion: "Kết luận",
      }),
      true,
    );
    assert.equal(
      isResultCompleteForServiceType(serviceType, {
        findings: "Mô tả",
        conclusion: "   ",
      }),
      false,
    );
    assert.equal(
      isResultCompleteForServiceType(serviceType, {
        findings: null,
        conclusion: "Kết luận",
      }),
      false,
    );
  }
});

test("ECG requires valid measurements and conclusion", () => {
  assert.equal(
    isResultCompleteForServiceType("ECG", {
      measurements: { heart_rate: 72 },
      conclusion: "Nhịp xoang",
    }),
    true,
  );
  assert.equal(
    isResultCompleteForServiceType("ECG", {
      measurements: {},
      conclusion: "Nhịp xoang",
    }),
    false,
  );
  assert.equal(
    isResultCompleteForServiceType("ECG", {
      measurements: { heart_rate: 72 },
      conclusion: "",
    }),
    false,
  );
});

test("unknown service type never passes completion", () => {
  assert.equal(
    isResultCompleteForServiceType("UNKNOWN", {
      result: "ok",
      findings: "ok",
      conclusion: "ok",
      measurements: { value: 1 },
    }),
    false,
  );
});

test("an order is complete only when every result is complete", () => {
  const completeLab = { result: "4.5", measurements: null };
  const incompleteLab = { result: null, measurements: {} };

  assert.equal(isOrderCompleteForServiceType("LAB", []), false);
  assert.equal(isOrderCompleteForServiceType("LAB", [completeLab]), true);
  assert.equal(
    isOrderCompleteForServiceType("LAB", [completeLab, incompleteLab]),
    false,
  );
  assert.equal(
    isOrderCompleteForServiceType("LAB", [completeLab, completeLab]),
    true,
  );
});

test("result update never jumps directly from PENDING to COMPLETED", () => {
  const complete = [{ result: "4.5", measurements: null }];

  assert.equal(
    getNextStatusAfterResultUpdate({
      currentStatus: "PENDING",
      serviceType: "LAB",
      results: complete,
      autoComplete: true,
    }),
    "IN_PROGRESS",
  );
});

test("result update auto-completes only IN_PROGRESS plus complete results", () => {
  assert.equal(
    getNextStatusAfterResultUpdate({
      currentStatus: "IN_PROGRESS",
      serviceType: "LAB",
      results: [{ result: "4.5", measurements: null }],
      autoComplete: true,
    }),
    "COMPLETED",
  );
  assert.equal(
    getNextStatusAfterResultUpdate({
      currentStatus: "IN_PROGRESS",
      serviceType: "LAB",
      results: [{ result: null, measurements: {} }],
      autoComplete: true,
    }),
    "IN_PROGRESS",
  );
  assert.equal(
    getNextStatusAfterResultUpdate({
      currentStatus: "IN_PROGRESS",
      serviceType: "LAB",
      results: [{ result: "4.5", measurements: null }],
      autoComplete: false,
    }),
    "IN_PROGRESS",
  );
  assert.equal(
    getNextStatusAfterResultUpdate({
      currentStatus: "COMPLETED",
      serviceType: "LAB",
      results: [{ result: "4.5", measurements: null }],
      autoComplete: true,
    }),
    "COMPLETED",
  );
});

test("result file upload never completes an order by itself", () => {
  assert.equal(getNextStatusAfterResultFile("PENDING"), "IN_PROGRESS");
  assert.equal(getNextStatusAfterResultFile("IN_PROGRESS"), "IN_PROGRESS");
  assert.equal(getNextStatusAfterResultFile("COMPLETED"), "COMPLETED");
  assert.equal(getNextStatusAfterResultFile("CANCELLED"), "CANCELLED");
});

test("payment is settled only when status is PAID", () => {
  assert.equal(
    isPaymentSettled({ payment_amount: null, payment_status: null }),
    false,
  );
  assert.equal(
    isPaymentSettled({ payment_amount: undefined, payment_status: undefined }),
    false,
  );
  assert.equal(
    isPaymentSettled({ payment_amount: 0, payment_status: "PAID" }),
    true,
  );
  assert.equal(
    isPaymentSettled({ payment_amount: 100000, payment_status: "PAID" }),
    true,
  );
  assert.equal(
    isPaymentSettled({ payment_amount: 100000, payment_status: "UNPAID" }),
    false,
  );
  assert.equal(
    isPaymentSettled({ payment_amount: 100000, payment_status: null }),
    false,
  );
});
