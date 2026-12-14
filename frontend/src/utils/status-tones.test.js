import test from "node:test";
import assert from "node:assert/strict";
import {
  APPOINTMENT_STATUS_TONE,
  PORTAL_TONES,
  getAppointmentTone,
  resolveTone,
} from "./status-tones.js";

const STATUSES = [
  "PENDING",
  "WAITING",
  "CONFIRMED",
  "CHECKED_IN",
  "CALLED",
  "IN_PROGRESS",
  "COMPLETED",
  "CANCELLED",
  "NO_SHOW",
  "EXAMINING",
];

test("every appointment status resolves to a known portal tone", () => {
  for (const status of STATUSES) {
    const tone = getAppointmentTone(status);
    assert.ok(PORTAL_TONES.includes(tone), `${status} -> ${tone}`);
    assert.ok(tone !== "neutral", `${status} must not fall back to neutral`);
  }
});

test("terminal and waiting states use the agreed semantics", () => {
  assert.equal(getAppointmentTone("PENDING"), "warning");
  assert.equal(getAppointmentTone("WAITING"), "warning");
  assert.equal(getAppointmentTone("CONFIRMED"), "info");
  assert.equal(getAppointmentTone("CHECKED_IN"), "sky");
  assert.equal(getAppointmentTone("IN_PROGRESS"), "info");
  assert.equal(getAppointmentTone("CALLED"), "violet");
  assert.equal(getAppointmentTone("COMPLETED"), "success");
  assert.equal(getAppointmentTone("CANCELLED"), "danger");
  assert.equal(getAppointmentTone("NO_SHOW"), "danger");
});

test("clinical, payment and active-state tone aliases map into the shared set", () => {
  assert.equal(resolveTone("pending"), "warning");
  assert.equal(resolveTone("progress"), "info");
  assert.equal(resolveTone("completed"), "success");
  assert.equal(resolveTone("cancelled"), "danger");
  assert.equal(resolveTone("available"), "success");
  assert.equal(resolveTone("full"), "danger");
  assert.equal(resolveTone("active"), "success");
  assert.equal(resolveTone("inactive"), "neutral");
  assert.equal(resolveTone("unknown-tone"), "neutral");
});

test("unknown statuses fall back to neutral without losing a label hook", () => {
  assert.equal(getAppointmentTone("SOMETHING_NEW"), "neutral");
  assert.equal(APPOINTMENT_STATUS_TONE.SOMETHING_NEW, undefined);
});
