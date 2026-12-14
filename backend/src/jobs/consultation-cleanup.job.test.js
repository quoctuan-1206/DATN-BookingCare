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

test("marks the appointment NO_SHOW, audits and notifies when a session never started", async () => {
  const repository = {
    ...repositoryWith([
      {
        ...session({ status: "WAITING", startedAt: null }),
        appointments: {
          id: 42,
          booking_code: "BK1",
          patient_profiles: { account_id: 7 },
          schedules: { work_date: "2026-12-04T00:00:00.000Z", end_time: "1970-01-01T10:00:00.000Z" },
        },
      },
    ]),
    noShowCalls: [],
    async markAppointmentNoShow(appointmentId, when) {
      this.noShowCalls.push({ appointmentId, when });
      return 1;
    },
  };
  const notified = [];
  const audited = [];

  await closeStaleConsultationSessions({
    now,
    repository,
    notifications: { notify: async (accountId, payload) => notified.push({ accountId, payload }) },
    audit: { record: async (entry) => audited.push(entry) },
  });

  assert.deepEqual(repository.noShowCalls, [{ appointmentId: 42, when: now }]);
  assert.equal(notified[0].accountId, 7);
  assert.equal(audited[0].newValue.status, "NO_SHOW");
});

test("does not mark NO_SHOW when a started session is completed", async () => {
  const repository = {
    ...repositoryWith([
      {
        ...session(),
        appointments: {
          id: 43,
          patient_profiles: { account_id: 7 },
          schedules: { work_date: "2026-12-04T00:00:00.000Z", end_time: "1970-01-01T10:00:00.000Z" },
        },
      },
    ]),
    noShowCalls: [],
    async markAppointmentNoShow(appointmentId) {
      this.noShowCalls.push(appointmentId);
      return 1;
    },
  };

  await closeStaleConsultationSessions({
    now,
    repository,
    notifications: { notify: async () => {} },
    audit: { record: async () => null },
  });

  assert.deepEqual(repository.noShowCalls, []);
});

test("does not notify or audit when the appointment is no longer CONFIRMED", async () => {
  const repository = {
    ...repositoryWith([
      {
        ...session({ status: "WAITING", startedAt: null }),
        appointments: {
          id: 44,
          patient_profiles: { account_id: 7 },
          schedules: { work_date: "2026-12-04T00:00:00.000Z", end_time: "1970-01-01T10:00:00.000Z" },
        },
      },
    ]),
    async markAppointmentNoShow() {
      return 0;
    },
  };
  const notified = [];
  const audited = [];

  await closeStaleConsultationSessions({
    now,
    repository,
    notifications: { notify: async (...args) => notified.push(args) },
    audit: { record: async (entry) => audited.push(entry) },
  });

  assert.equal(notified.length, 0);
  assert.equal(audited.length, 0);
});
