import test from "node:test";
import assert from "node:assert/strict";
import { hasPaidClinicFee } from "../src/utils/consultation-payment.js";

test("hasPaidClinicFee accepts a paid clinic fee invoice", () => {
  assert.equal(
    hasPaidClinicFee({
      invoices: [
        { invoice_type: "CLINIC_FEE", payment_status: "PAID" },
        { invoice_type: "MEDICINE_FEE", payment_status: "UNPAID" },
      ],
    }),
    true,
  );
});

test("hasPaidClinicFee rejects an unpaid clinic fee invoice", () => {
  assert.equal(
    hasPaidClinicFee({
      invoices: [{ invoice_type: "CLINIC_FEE", payment_status: "UNPAID" }],
    }),
    false,
  );
});

test("hasPaidClinicFee ignores paid invoices of other types", () => {
  assert.equal(
    hasPaidClinicFee({
      invoices: [{ invoice_type: "MEDICINE_FEE", payment_status: "PAID" }],
    }),
    false,
  );
});

test("hasPaidClinicFee rejects an appointment without invoices", () => {
  assert.equal(hasPaidClinicFee({ invoices: [] }), false);
  assert.equal(hasPaidClinicFee(null), false);
});
