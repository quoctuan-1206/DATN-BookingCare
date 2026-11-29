import test from "node:test";
import assert from "node:assert/strict";
import { buildResultPayload } from "./clinical-result-entry.js";

test("LAB payload includes unit, reference range and parsed measurements", () => {
  const { payload, error } = buildResultPayload({
    serviceType: "LAB",
    result: " 4.5 ",
    conclusion: " Bình thường ",
    note: "  ",
    unit: " mmol/L ",
    referenceRange: " 3.9 - 5.6 ",
    measurementsText: '{"glucose": 4.5}',
  });

  assert.equal(error, undefined);
  assert.equal(payload.result, "4.5");
  assert.equal(payload.conclusion, "Bình thường");
  assert.equal(payload.note, null);
  assert.equal(payload.unit, "mmol/L");
  assert.equal(payload.reference_range, "3.9 - 5.6");
  assert.deepEqual(payload.measurements, { glucose: 4.5 });
});

test("LAB empty result is rejected instead of saving an empty payload", () => {
  const result = buildResultPayload({
    serviceType: "LAB",
    result: "",
    measurementsText: "   ",
  });
  assert.match(result.error, /ít nhất một thông tin kết quả/i);
});

test("LAB rejects invalid JSON measurements", () => {
  assert.match(
    buildResultPayload({
      serviceType: "LAB",
      measurementsText: "{bad",
    }).error,
    /JSON/i,
  );
  assert.match(
    buildResultPayload({
      serviceType: "LAB",
      measurementsText: "[1,2]",
    }).error,
    /JSON object/i,
  );
});

test("ECG payload builds measurements and preserves zero", () => {
  const { payload } = buildResultPayload({
    serviceType: "ECG",
    heartRate: "0",
    rhythm: " Nhịp xoang ",
    conclusion: " Bình thường ",
  });
  assert.deepEqual(payload.measurements, {
    heart_rate: 0,
    rhythm: "Nhịp xoang",
  });
  assert.equal(payload.conclusion, "Bình thường");
});

test("non-LAB payload preserves findings/conclusion and current measurements", () => {
  const current = { value: 1 };
  const { payload } = buildResultPayload({
    serviceType: "XRAY",
    findings: " Mô tả ",
    conclusion: " Kết luận ",
    currentMeasurements: current,
  });
  assert.equal(payload.findings, "Mô tả");
  assert.equal(payload.conclusion, "Kết luận");
  assert.deepEqual(payload.measurements, current);
  assert.equal(payload.unit, undefined);
});
