import test from "node:test";
import assert from "node:assert/strict";
import { createAttemptLimiter } from "./attempt-limiter.js";

function createClock(start = 1_000_000) {
  let current = start;
  return {
    now: () => current,
    advance: (ms) => {
      current += ms;
    },
  };
}

test("limiter locks the key on the 5th failure, not before", () => {
  const clock = createClock();
  const limiter = createAttemptLimiter({ maxAttempts: 5, windowMs: 60_000, lockMs: 60_000, now: clock.now });

  for (let i = 1; i <= 4; i += 1) {
    const state = limiter.recordFailure("a@example.com");
    assert.equal(state.locked, false);
    assert.equal(state.remainingAttempts, 5 - i);
  }

  const fifth = limiter.recordFailure("a@example.com");
  assert.equal(fifth.locked, true);
  assert.equal(fifth.remainingAttempts, 0);
  assert.equal(fifth.retryAfterSeconds, 60);
  assert.equal(limiter.retryAfterSeconds("a@example.com"), 60);
});

test("limiter unlocks after the lock period", () => {
  const clock = createClock();
  const limiter = createAttemptLimiter({ maxAttempts: 5, windowMs: 60_000, lockMs: 60_000, now: clock.now });

  for (let i = 0; i < 5; i += 1) limiter.recordFailure("a@example.com");
  assert.ok(limiter.retryAfterSeconds("a@example.com") > 0);

  clock.advance(60_001);
  assert.equal(limiter.retryAfterSeconds("a@example.com"), 0);
  const next = limiter.recordFailure("a@example.com");
  assert.equal(next.locked, false);
  assert.equal(next.remainingAttempts, 4);
});

test("failures outside the window do not accumulate", () => {
  const clock = createClock();
  const limiter = createAttemptLimiter({ maxAttempts: 5, windowMs: 60_000, lockMs: 60_000, now: clock.now });

  for (let i = 0; i < 4; i += 1) limiter.recordFailure("a@example.com");
  clock.advance(60_001);

  const state = limiter.recordFailure("a@example.com");
  assert.equal(state.locked, false);
  assert.equal(state.remainingAttempts, 4);
});

test("reset clears the failure count and lock", () => {
  const clock = createClock();
  const limiter = createAttemptLimiter({ maxAttempts: 5, windowMs: 60_000, lockMs: 60_000, now: clock.now });

  for (let i = 0; i < 5; i += 1) limiter.recordFailure("a@example.com");
  limiter.reset("a@example.com");

  assert.equal(limiter.retryAfterSeconds("a@example.com"), 0);
  assert.equal(limiter.recordFailure("a@example.com").remainingAttempts, 4);
});

test("keys are tracked independently", () => {
  const limiter = createAttemptLimiter({ maxAttempts: 2 });

  limiter.recordFailure("a@example.com");
  limiter.recordFailure("a@example.com");

  assert.equal(limiter.retryAfterSeconds("a@example.com") > 0, true);
  assert.equal(limiter.retryAfterSeconds("b@example.com"), 0);
});
