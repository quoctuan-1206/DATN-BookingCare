import test from "node:test";
import assert from "node:assert/strict";
import {
  getMeasurementEntries,
  hasDisplayValue,
  hasResultContent,
  shouldShowLegacyResultFile,
} from "./clinical-result.js";

test("hasDisplayValue ignores empty/null values", () => {
  assert.equal(hasDisplayValue(null), false);
  assert.equal(hasDisplayValue(undefined), false);
  assert.equal(hasDisplayValue(""), false);
  assert.equal(hasDisplayValue("   "), false);
  assert.equal(hasDisplayValue(0), true);
  assert.equal(hasDisplayValue(false), true);
  assert.equal(hasDisplayValue("4.5"), true);
  assert.equal(hasDisplayValue([]), false);
  assert.equal(hasDisplayValue([null, ""]), false);
  assert.equal(hasDisplayValue({ value: null }), false);
  assert.equal(hasDisplayValue({ value: 4.5 }), true);
});

test("getMeasurementEntries handles object measurements", () => {
  assert.deepEqual(getMeasurementEntries({ value: 5.2, unit: "mmol/L" }), [
    { key: "value", label: "value", value: "5.2" },
    { key: "unit", label: "unit", value: "mmol/L" },
  ]);
  assert.deepEqual(getMeasurementEntries({ value: null, note: "  " }), []);
});

test("getMeasurementEntries handles array and nested measurements", () => {
  assert.deepEqual(getMeasurementEntries([1, 2]), [
    { key: "Mục 1", label: "Mục 1", value: "1" },
    { key: "Mục 2", label: "Mục 2", value: "2" },
  ]);
  assert.deepEqual(
    getMeasurementEntries({ heart_rate: { value: 72, unit: "bpm" } }),
    [
      { key: "heart_rate.value", label: "heart rate / value", value: "72" },
      { key: "heart_rate.unit", label: "heart rate / unit", value: "bpm" },
    ],
  );
});

test("getMeasurementEntries returns empty for invalid inputs", () => {
  assert.deepEqual(getMeasurementEntries(null), []);
  assert.deepEqual(getMeasurementEntries(undefined), []);
  assert.deepEqual(getMeasurementEntries("text"), []);
  assert.deepEqual(getMeasurementEntries({}), []);
  assert.deepEqual(getMeasurementEntries([]), []);
});

test("hasResultContent ignores unit/reference-only results", () => {
  assert.equal(
    hasResultContent({ unit: "mmol/L", reference_range: "3.9 - 5.6" }),
    false,
  );
  assert.equal(hasResultContent({ result: "4.5" }), true);
  assert.equal(hasResultContent({ findings: "Mô tả" }), true);
  assert.equal(hasResultContent({ conclusion: "Kết luận" }), true);
  assert.equal(hasResultContent({ measurements: { value: 1 } }), true);
  assert.equal(hasResultContent({ measurements: {} }), false);
});

test("legacy result file is hidden when matching attachment_id exists", () => {
  const resultFile = {
    name: "ket-qua.pdf",
    type: "application/pdf",
    size: 1024,
    attachment_id: 9,
  };
  assert.equal(
    shouldShowLegacyResultFile(resultFile, [{ id: 9, name: "other.pdf" }]),
    false,
  );
});

test("legacy result file fallback dedupes by name/size/type", () => {
  const resultFile = {
    name: "ket-qua.pdf",
    type: "application/pdf",
    size: 1024,
    attachment_id: null,
  };
  assert.equal(
    shouldShowLegacyResultFile(resultFile, [
      { id: 9, name: "ket-qua.pdf", mime_type: "application/pdf", size: 1024 },
    ]),
    false,
  );
  assert.equal(
    shouldShowLegacyResultFile(resultFile, [
      { id: 9, name: "ket-qua.pdf", mime_type: "image/png", size: 1024 },
    ]),
    true,
  );
  assert.equal(
    shouldShowLegacyResultFile(resultFile, [
      { id: 9, name: "other.pdf", mime_type: "application/pdf", size: 1024 },
    ]),
    true,
  );
});

test("no legacy result file means nothing to show", () => {
  assert.equal(shouldShowLegacyResultFile(null, []), false);
  assert.equal(
    shouldShowLegacyResultFile(undefined, [{ id: 1 }]),
    false,
  );
});
