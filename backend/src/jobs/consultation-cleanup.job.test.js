import test from "node:test";
import assert from "node:assert/strict";
import { closeStaleConsultationSessions } from "./consultation-cleanup.job.js";

function session({
  id = 1,
  status = "IN_PROGRESS",
  startedAt = new Date("2026-12-04T10:00:00+07:00"),
  date = "2026-12-04",
  end = "1970-01-01T10:00:00.000Z",
  hasSchedule = true,
} = {}) {
  return {
    id,
    status,
    started_at: startedAt,
    appointments: hasSchedule
      ? {
          schedules: {
            work_date: `${date}T00:00:00.000Z`,
            end_time: end,
          },
        }
      : null,
  };
}

function repositoryWith(rows, result = { count: 1 }) {
  const calls = [];
  return {
    calls,
    async findActiveSessions() {
      return rows;
    },
    async closeSession(id, activeStatuses, data) {
      calls.push({ id, activeStatuses, data });
      return result;
    },
  };
}

const now = new Date("2026-12-04T10:31:00+07:00");

test("closes an expired in-progress session as completed with duration", async () => {
  const repository = repositoryWith([session()]);

  const closed = await closeStaleConsultationSessions({ now, repository });

  assert.equal(closed, 1);
  assert.deepEqual(repository.calls[0].activeStatuses, [
    "WAITING",
    "CONNECTING",
    "IN_PROGRESS",
  ]);
  assert.equal(repository.calls[0].data.status, "COMPLETED");
  assert.equal(repository.calls[0].data.ended_at, now);
  assert.equal(repository.calls[0].data.duration_seconds, 31 * 60);
});

test("closes an expired waiting session as cancelled without duration", async () => {
  const repository = repositoryWith([
    session({ status: "WAITING", startedAt: null }),
  ]);

  await closeStaleConsultationSessions({ now, repository });

  assert.equal(repository.calls[0].data.status, "CANCELLED");
  assert.equal(repository.calls[0].data.ended_at, now);
  assert.equal(repository.calls[0].data.duration_seconds, undefined);
});

test("keeps sessions inside the grace period", async () => {
  const repository = repositoryWith([session()]);

  const closed = await closeStaleConsultationSessions({
    now: new Date("2026-12-04T10:29:00+07:00"),
    repository,
  });

  assert.equal(closed, 0);
  assert.equal(repository.calls.length, 0);
});

test("skips sessions without schedule data", async () => {
  const repository = repositoryWith([session({ hasSchedule: false })]);

  const closed = await closeStaleConsultationSessions({ now, repository });

  assert.equal(closed, 0);
  assert.equal(repository.calls.length, 0);
});

test("does not count a session another worker already closed", async () => {
  const repository = repositoryWith([session()], { count: 0 });

  const closed = await closeStaleConsultationSessions({ now, repository });

  assert.equal(closed, 0);
  assert.equal(repository.calls.length, 1);
});
