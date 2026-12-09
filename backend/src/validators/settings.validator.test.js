import test from "node:test";
import assert from "node:assert/strict";
import { updateSettingsSchema } from "./settings.validator.js";

test("accepts whitespace-only optional contact fields as empty strings", () => {
  const parsed = updateSettingsSchema.parse({
    site_name: "  MediUTE  ",
    support_email: "   ",
    hotline: "   ",
    address: "   ",
  });

  assert.equal(parsed.site_name, "MediUTE");
  assert.equal(parsed.support_email, "");
  assert.equal(parsed.hotline, "");
  assert.equal(parsed.address, "");
});

test("rejects an invalid support email", () => {
  assert.throws(
    () => updateSettingsSchema.parse({ site_name: "MediUTE", support_email: "not-an-email" }),
    /Email hỗ trợ không hợp lệ/,
  );
});
