import test from "node:test";
import assert from "node:assert/strict";
import { ConsultationService } from "./consultation.service.js";

function createPrisma(session, { count = 1 } = {}) {
  const updates = [];
  return {
    updates,
    consultation_sessions: {
      async findUnique() {
        return session;
      },
      async updateMany(args) {
        updates.push(args);
        return { count };
      },
    },
  };
}

test("cancelActiveSession cancels a session that has not started", async () => {
  const prisma = createPrisma({
    id: 5,
    appointment_id: 9,
    room_id: "room-abc",
    status: "WAITING",
    started_at: null,
  });
  const service = new ConsultationService(prisma);

  const cancelled = await service.cancelActiveSession(9, new Date("2026-12-04T10:00:00Z"));

  assert.equal(cancelled.room_id, "room-abc");
  assert.equal(cancelled.status, "CANCELLED");
  assert.equal(prisma.updates[0].where.id, 5);
  assert.deepEqual(prisma.updates[0].where.status.in, ["WAITING", "CONNECTING", "IN_PROGRESS"]);
  assert.equal(prisma.updates[0].data.status, "CANCELLED");
  assert.equal(prisma.updates[0].data.duration_seconds, null);
});

test("cancelActiveSession keeps the elapsed duration of a started session", async () => {
  const prisma = createPrisma({
    id: 6,
    appointment_id: 10,
    room_id: "room-def",
    status: "IN_PROGRESS",
    started_at: new Date("2026-12-04T10:00:00Z"),
  });
  const service = new ConsultationService(prisma);

  await service.cancelActiveSession(10, new Date("2026-12-04T10:02:30Z"));

  assert.equal(prisma.updates[0].data.duration_seconds, 150);
});

test("cancelActiveSession does nothing for a completed session", async () => {
  const prisma = createPrisma({
    id: 7,
    appointment_id: 11,
    room_id: "room-ghi",
    status: "COMPLETED",
  });
  const service = new ConsultationService(prisma);

  assert.equal(await service.cancelActiveSession(11), null);
  assert.equal(prisma.updates.length, 0);
});

test("cancelActiveSession returns null when another worker already changed the session", async () => {
  const prisma = createPrisma(
    { id: 8, appointment_id: 12, room_id: "room-jkl", status: "WAITING", started_at: null },
    { count: 0 },
  );
  const service = new ConsultationService(prisma);

  assert.equal(await service.cancelActiveSession(12), null);
});

test("findActiveSession returns null when there is no session", async () => {
  const service = new ConsultationService(createPrisma(null));
  assert.equal(await service.findActiveSession(1), null);
});
