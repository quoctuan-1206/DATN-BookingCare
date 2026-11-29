import test, { afterEach, beforeEach } from "node:test";
import assert from "node:assert/strict";
import prisma from "../src/config/prisma.js";
import labRepository from "../src/repositories/lab.repository.js";
import { parseDateOnly, parseTimeOnly } from "../src/utils/datetime.js";

let schedules;
let events;
let nextId;

const originalTransaction = prisma.$transaction;
const originalFindFirst = prisma.lab_schedules.findFirst;
const originalFindUnique = prisma.lab_schedules.findUnique;
const originalCreate = prisma.lab_schedules.create;
const originalUpdate = prisma.lab_schedules.update;

function dbSchedule({
  id,
  clinic_id = 1,
  service_type = "LAB",
  work_date = "2030-01-01",
  start = "08:00",
  end = "09:00",
  max_orders = 10,
  booked_orders = 0,
  is_active = true,
}) {
  return {
    id,
    clinic_id,
    service_type,
    work_date: parseDateOnly(work_date),
    start_time: parseTimeOnly(start),
    end_time: parseTimeOnly(end),
    max_orders,
    booked_orders,
    is_active,
    created_at: new Date("2026-01-01T00:00:00.000Z"),
    updated_at: new Date("2026-01-01T00:00:00.000Z"),
  };
}

function setup(existing = []) {
  schedules = existing.map((item) => ({ ...item }));
  events = [];
  nextId = Math.max(0, ...schedules.map((item) => item.id)) + 1;

  const tx = {
    $queryRaw: async (sql) => {
      events.push({ type: "lock", text: sql.text });
      return [{ id: 1 }];
    },
    lab_schedules: {
      findFirst: async ({ where }) => {
        events.push({ type: "overlap-check", where });
        const found = schedules.find((item) => {
          if (item.clinic_id !== where.clinic_id) return false;
          if (item.service_type !== where.service_type) return false;
          if (item.work_date.getTime() !== where.work_date.getTime()) return false;
          if (item.start_time.getTime() >= where.start_time.lt.getTime()) return false;
          if (item.end_time.getTime() <= where.end_time.gt.getTime()) return false;
          if (where.id?.not != null && item.id === where.id.not) return false;
          return true;
        });
        return found || null;
      },
      findUnique: async ({ where }) => {
        events.push({ type: "read-current" });
        return schedules.find((item) => item.id === where.id) || null;
      },
      create: async ({ data }) => {
        events.push({ type: "write-create" });
        const created = {
          ...data,
          id: nextId++,
          booked_orders: 0,
          is_active: true,
          created_at: new Date(),
          updated_at: new Date(),
          clinics: { id: data.clinic_id, name: "Clinic", is_active: true },
          _count: { lab_orders: 0 },
        };
        schedules.push(created);
        return created;
      },
      update: async ({ where, data }) => {
        events.push({ type: "write-update" });
        const index = schedules.findIndex((item) => item.id === where.id);
        schedules[index] = { ...schedules[index], ...data };
        return {
          ...schedules[index],
          clinics: { id: schedules[index].clinic_id, name: "Clinic", is_active: true },
          _count: { lab_orders: 0 },
        };
      },
    },
  };

  prisma.$transaction = async (callback) => callback(tx);
  return tx;
}

function createPayload(overrides = {}) {
  return {
    service_type: "LAB",
    clinic_id: 1,
    work_date: "2030-01-01",
    start_time: "08:00",
    end_time: "09:00",
    max_orders: 10,
    ...overrides,
  };
}

async function expectOverlap(promise) {
  await assert.rejects(
    promise,
    (error) =>
      error.statusCode === 409 &&
      /trùng với lịch khác/i.test(error.message),
  );
}

beforeEach(() => {
  setup();
});

afterEach(() => {
  prisma.$transaction = originalTransaction;
  prisma.lab_schedules.findFirst = originalFindFirst;
  prisma.lab_schedules.findUnique = originalFindUnique;
  prisma.lab_schedules.create = originalCreate;
  prisma.lab_schedules.update = originalUpdate;
});

test("SCH-C01: create schedule without overlap succeeds and locks clinic", async () => {
  const created = await labRepository.createSchedule(createPayload());
  assert.equal(created.id, 1);
  assert.equal(schedules.length, 1);
  assert.ok(events.some((item) => item.type === "lock" && item.text.includes("clinics") && item.text.includes("FOR UPDATE")));
  assert.ok(events.some((item) => item.type === "overlap-check"));
  assert.ok(events.some((item) => item.type === "write-create"));
});

test("SCH-C02: exact same interval is rejected", async () => {
  setup([dbSchedule({ id: 1 })]);
  await expectOverlap(labRepository.createSchedule(createPayload()));
  assert.equal(schedules.length, 1);
  assert.equal(events.some((item) => item.type === "write-create"), false);
});

test("SCH-C03: partial overlap is rejected", async () => {
  setup([dbSchedule({ id: 1, start: "08:00", end: "10:00" })]);
  await expectOverlap(
    labRepository.createSchedule(
      createPayload({ start_time: "09:00", end_time: "11:00" }),
    ),
  );
});

test("SCH-C04: new interval inside existing is rejected", async () => {
  setup([dbSchedule({ id: 1, start: "08:00", end: "10:00" })]);
  await expectOverlap(
    labRepository.createSchedule(
      createPayload({ start_time: "08:30", end_time: "09:00" }),
    ),
  );
});

test("SCH-C05: new interval covering existing is rejected", async () => {
  setup([dbSchedule({ id: 1, start: "08:30", end: "09:00" })]);
  await expectOverlap(
    labRepository.createSchedule(
      createPayload({ start_time: "08:00", end_time: "10:00" }),
    ),
  );
});

test("SCH-C06: adjacent intervals are allowed", async () => {
  setup([dbSchedule({ id: 1, start: "08:00", end: "09:00" })]);
  const created = await labRepository.createSchedule(
    createPayload({ start_time: "09:00", end_time: "10:00" }),
  );
  assert.equal(created.id, 2);
});

test("SCH-C07/C08/C09: different clinic/type/date are allowed", async () => {
  setup([dbSchedule({ id: 1, clinic_id: 2 })]);
  assert.ok(await labRepository.createSchedule(createPayload({ clinic_id: 1 })));

  setup([dbSchedule({ id: 1, service_type: "XRAY" })]);
  assert.ok(await labRepository.createSchedule(createPayload({ service_type: "LAB" })));

  setup([dbSchedule({ id: 1, work_date: "2030-01-02" })]);
  assert.ok(await labRepository.createSchedule(createPayload({ work_date: "2030-01-01" })));
});

test("SCH-C10/C13: update excluding itself with same interval succeeds", async () => {
  setup([dbSchedule({ id: 1, start: "08:00", end: "09:00" })]);
  const updated = await labRepository.updateSchedule(1, {
    start_time: "08:00",
    end_time: "09:00",
  });
  assert.equal(updated.id, 1);
  const overlap = events.find((item) => item.type === "overlap-check");
  assert.equal(overlap.where.id.not, 1);
});

test("SCH-C11: update to overlapping interval is rejected", async () => {
  setup([
    dbSchedule({ id: 1, start: "08:00", end: "09:00" }),
    dbSchedule({ id: 2, start: "09:00", end: "10:00" }),
  ]);
  await expectOverlap(
    labRepository.updateSchedule(1, {
      start_time: "09:30",
      end_time: "10:30",
    }),
  );
  assert.equal(events.some((item) => item.type === "write-update"), false);
});

test("SCH-C12: update to non-overlapping interval succeeds", async () => {
  setup([
    dbSchedule({ id: 1, start: "08:00", end: "09:00" }),
    dbSchedule({ id: 2, start: "10:00", end: "11:00" }),
  ]);
  const updated = await labRepository.updateSchedule(1, {
    start_time: "11:00",
    end_time: "12:00",
  });
  assert.equal(updated.id, 1);
});

test("SCH-C20: creating a schedule does not modify existing schedules", async () => {
  setup([dbSchedule({ id: 1, start: "08:00", end: "09:00" })]);
  const before = { ...schedules[0] };
  await labRepository.createSchedule(
    createPayload({ start_time: "09:00", end_time: "10:00" }),
  );
  const unchanged = schedules.find((item) => item.id === 1);
  assert.equal(unchanged.start_time.getTime(), before.start_time.getTime());
  assert.equal(unchanged.end_time.getTime(), before.end_time.getTime());
  assert.equal(unchanged.booked_orders, before.booked_orders);
});

test("update locks schedule and both clinics deterministically when moving clinic", async () => {
  setup([dbSchedule({ id: 1, clinic_id: 2, start: "08:00", end: "09:00" })]);
  await labRepository.updateSchedule(1, { clinic_id: 1 });
  const locks = events.filter((item) => item.type === "lock").map((item) => item.text);
  assert.ok(locks[0].includes("lab_schedules"));
  assert.ok(locks[1].includes("clinics"));
  assert.ok(locks[2].includes("clinics"));
});

test("inactive overlapping schedule still blocks a new schedule", async () => {
  setup([dbSchedule({ id: 1, is_active: false })]);
  await expectOverlap(labRepository.createSchedule(createPayload()));
});
