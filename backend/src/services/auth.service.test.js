import test from "node:test";
import assert from "node:assert/strict";
import { forgotPassword, login, verifyOTP } from "./auth.service.js";
import { createAttemptLimiter } from "../utils/attempt-limiter.js";

const GENERIC_MESSAGE = "If the email exists, an OTP has been sent";
const silentLogger = { log() {}, warn() {}, error() {} };
const silentAudit = { record: async () => null };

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

test("login locks the email after 5 failed attempts without checking the account again", async () => {
  const limiter = createAttemptLimiter({ maxAttempts: 5, windowMs: 60_000, lockMs: 60_000 });
  let lookups = 0;
  const findUser = async () => {
    lookups += 1;
    return null;
  };

  for (let i = 1; i <= 4; i += 1) {
    await assert.rejects(login("User@Example.com", "wrong", { findUser, limiter, audit: silentAudit }), {
      statusCode: 401,
      message: "Email or password is incorrect",
    });
  }

  await assert.rejects(login("user@example.com", "wrong", { findUser, limiter, audit: silentAudit }), {
    statusCode: 429,
  });
  assert.equal(lookups, 5);

  await assert.rejects(login("user@example.com", "wrong", { findUser, limiter, audit: silentAudit }), {
    statusCode: 429,
  });
  assert.equal(lookups, 5, "locked login must not look up the account");
});

test("verifyOTP locks after 5 wrong codes and invalidates the OTP", async () => {
  const limiter = createAttemptLimiter({ maxAttempts: 5, windowMs: 60_000, lockMs: 60_000 });
  const record = { id: 7, otp: "123456", expires_at: new Date(Date.now() + 60_000), verified: false };
  let deleted = null;
  let verified = false;
  const deps = {
    findOTP: async () => record,
    markVerified: async () => {
      verified = true;
    },
    deleteOtps: async (email) => {
      deleted = email;
    },
    limiter,
  };

  for (let i = 1; i <= 4; i += 1) {
    await assert.rejects(verifyOTP("user@example.com", "000000", deps), {
      statusCode: 400,
      message: "OTP is incorrect",
    });
  }
  assert.equal(deleted, null);

  await assert.rejects(verifyOTP("user@example.com", "000000", deps), { statusCode: 429 });
  assert.equal(deleted, "user@example.com");

  await assert.rejects(verifyOTP("user@example.com", "123456", deps), { statusCode: 429 });
  assert.equal(verified, false);
});

test("verifyOTP accepts the correct code before the 5th wrong attempt", async () => {
  const limiter = createAttemptLimiter({ maxAttempts: 5, windowMs: 60_000, lockMs: 60_000 });
  const record = { id: 8, otp: "654321", expires_at: new Date(Date.now() + 60_000), verified: false };
  let verifiedId = null;

  for (let i = 0; i < 4; i += 1) {
    await assert.rejects(
      verifyOTP("user@example.com", "000000", {
        findOTP: async () => record,
        markVerified: async () => {},
        deleteOtps: async () => {},
        limiter,
      }),
      { statusCode: 400 },
    );
  }

  const result = await verifyOTP("user@example.com", "654321", {
    findOTP: async () => record,
    markVerified: async (id) => {
      verifiedId = id;
    },
    deleteOtps: async () => {},
    limiter,
  });

  assert.equal(result.message, "OTP verified");
  assert.equal(verifiedId, 8);
});
