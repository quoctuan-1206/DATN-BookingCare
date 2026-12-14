import test from "node:test";
import assert from "node:assert/strict";
import { validateBootstrapAdminInput, maskEmail } from "../scripts/create-admin.js";

const GOOD = { BOOTSTRAP_ADMIN_EMAIL: "Admin@Example.com", BOOTSTRAP_ADMIN_PASSWORD: "Strong-pass-2026" };

test("missing environment variables are listed by name only", () => {
  const result = validateBootstrapAdminInput({});
  assert.equal(result.ok, false);
  assert.deepEqual(result.missing, ["BOOTSTRAP_ADMIN_EMAIL", "BOOTSTRAP_ADMIN_PASSWORD"]);
});

test("a valid input is accepted and the email is normalised", () => {
  const result = validateBootstrapAdminInput(GOOD);
  assert.equal(result.ok, true);
  assert.equal(result.email, "admin@example.com");
});

test("an invalid email is rejected", () => {
  const result = validateBootstrapAdminInput({ ...GOOD, BOOTSTRAP_ADMIN_EMAIL: "not-an-email" });
  assert.equal(result.ok, false);
  assert.match(result.errors.join(" "), /email/);
});

test("a short password is rejected without echoing the password", () => {
  const result = validateBootstrapAdminInput({ ...GOOD, BOOTSTRAP_ADMIN_PASSWORD: "abc1" });
  assert.equal(result.ok, false);
  assert.equal(result.errors.join(" ").includes("abc1"), false);
});

test("a password without a digit or letter is rejected", () => {
  assert.equal(validateBootstrapAdminInput({ ...GOOD, BOOTSTRAP_ADMIN_PASSWORD: "onlyletters-here" }).ok, false);
  assert.equal(validateBootstrapAdminInput({ ...GOOD, BOOTSTRAP_ADMIN_PASSWORD: "1234567890123" }).ok, false);
});

test("a password longer than 72 bytes is rejected (bcrypt would truncate it)", () => {
  const long = "A1" + "x".repeat(71);
  assert.equal(Buffer.byteLength(long, "utf8"), 73);
  const result = validateBootstrapAdminInput({ ...GOOD, BOOTSTRAP_ADMIN_PASSWORD: long });
  assert.equal(result.ok, false);
  assert.match(result.errors.join(" "), /72 byte/);
});

test("emails are masked for logs", () => {
  assert.equal(maskEmail("admin@example.com"), "a***@example.com");
});
