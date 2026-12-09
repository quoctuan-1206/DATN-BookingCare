import test from "node:test";
import assert from "node:assert/strict";
import { forgotPassword } from "./auth.service.js";

const GENERIC_MESSAGE = "If the email exists, an OTP has been sent";
const silentLogger = { log() {}, warn() {}, error() {} };

test("forgotPassword creates a 5-minute OTP and sends it by email", async () => {
  let saved;
  let sent;
  const before = Date.now();

  const result = await forgotPassword("user@example.com", {
    findUser: async () => ({ id: 1, email: "user@example.com" }),
    saveOtp: async (data) => {
      saved = data;
    },
    sendOtp: async (...args) => {
      sent = args;
      return "SENT";
    },
    logger: silentLogger,
  });

  assert.equal(saved.email, "user@example.com");
  assert.match(saved.otp, /^\d{6}$/);
  const ttl = saved.expires_at.getTime() - before;
  assert.ok(ttl >= 4.9 * 60_000 && ttl <= 5.1 * 60_000, `TTL lệch: ${ttl}ms`);

  assert.equal(sent[0], "user@example.com");
  assert.equal(sent[1], saved.otp);
  assert.equal(sent[2].expiresMinutes, 5);
  assert.equal(result.message, GENERIC_MESSAGE);
});

test("forgotPassword does not reveal an unknown email and does not send", async () => {
  let saved = false;
  let sent = false;

  const result = await forgotPassword("missing@example.com", {
    findUser: async () => null,
    saveOtp: async () => {
      saved = true;
    },
    sendOtp: async () => {
      sent = true;
      return "SENT";
    },
    logger: silentLogger,
  });

  assert.equal(saved, false);
  assert.equal(sent, false);
  assert.equal(result.message, GENERIC_MESSAGE);
});

test("forgotPassword logs one failure when the sender throws", async () => {
  const errors = [];

  const result = await forgotPassword("user@example.com", {
    findUser: async () => ({ id: 1 }),
    saveOtp: async () => {},
    sendOtp: async () => {
      throw new Error("SMTP down");
    },
    logger: { log() {}, warn() {}, error: (...args) => errors.push(args.join(" ")) },
  });

  assert.equal(result.message, GENERIC_MESSAGE);
  assert.equal(errors.length, 1);
  assert.ok(errors[0].includes("SMTP down"));
});

test("forgotPassword keeps the generic response when email delivery fails", async () => {
  const errors = [];

  const result = await forgotPassword("user@example.com", {
    findUser: async () => ({ id: 1 }),
    saveOtp: async () => {},
    sendOtp: async () => "FAILED",
    logger: { log() {}, warn() {}, error: (...args) => errors.push(args.join(" ")) },
  });

  assert.equal(result.message, GENERIC_MESSAGE);
  assert.equal(errors.length, 1);
});
