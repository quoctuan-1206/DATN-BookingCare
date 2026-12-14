import test from "node:test";
import assert from "node:assert/strict";
import {
  createPrescriptionSchema,
  updatePrescriptionSchema,
  voidPrescriptionSchema,
  createPrescriptionVersionSchema,
  reissuePrescriptionSchema,
} from "../src/validators/prescription.validator.js";

test("prescription create allows an empty draft item list and update can omit items", () => {
  assert.deepEqual(
    createPrescriptionSchema.parse({ medical_record_id: 1 }),
    { medical_record_id: 1, items: [] },
  );
  assert.deepEqual(updatePrescriptionSchema.parse({}), {});
});

test("void requires a non-empty reason", () => {
  assert.throws(() => voidPrescriptionSchema.parse({ reason: "   " }));
  assert.equal(
    voidPrescriptionSchema.parse({ reason: "Sai liều" }).reason,
    "Sai liều",
  );
});

test("version creation requires a non-empty reason and trims it", () => {
  assert.throws(() => createPrescriptionVersionSchema.parse({}));
  assert.throws(() => createPrescriptionVersionSchema.parse({ reason: "   " }));
  assert.equal(
    createPrescriptionVersionSchema.parse({ reason: "  Đổi liều  " }).reason,
    "Đổi liều",
  );
});

test("reissue requires a non-empty reason", () => {
  assert.throws(() => reissuePrescriptionSchema.parse({ reason: "" }));
  assert.equal(
    reissuePrescriptionSchema.parse({ reason: "Đổi thuốc" }).reason,
    "Đổi thuốc",
  );
});
