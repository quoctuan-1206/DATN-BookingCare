import test, { afterEach, beforeEach } from "node:test";
import assert from "node:assert/strict";
import labService from "../src/services/lab.service.js";
import labRepository from "../src/repositories/lab.repository.js";
import { parseDateOnly, parseTimeOnly } from "../src/utils/datetime.js";

const staff = { id: 30, role: { name: "STAFF" }, clinic_id: 1 };
const admin = { id: 1, role: { name: "Admin" } };

const METHODS = [
  "findClinic",
  "createSchedule",
  "findScheduleById",
  "updateSchedule",
  "deleteSchedule",
  "findSchedules",
];
const original = {};

function makeSchedule(overrides = {}) {
  return {
    id: 1,
    service_type: "LAB",
    clinic_id: 1,
    work_date: parseDateOnly("2030-01-01"),
    start_time: parseTimeOnly("08:00"),
    end_time: parseTimeOnly("09:00"),
    max_orders: 10,
    booked_orders: 3,
    is_active: true,
    created_at: new Date("2026-01-01T00:00:00.000Z"),
    updated_at: new Date("2026-01-01T00:00:00.000Z"),
    clinics: { id: 1, name: "Clinic", address: "A", phone: "1", is_active: true },
    _count: { lab_orders: 3 },
    ...overrides,
  };
}

function payload(overrides = {}) {
  return {
    clinic_id: 1,
    service_type: "LAB",
    work_date: "2030-01-01",
    start_time: "08:00",
    end_time: "09:00",
    max_orders: 10,
    ...overrides,
  };
}

async function expectStatus(promise, statusCode) {
  await assert.rejects(promise, (error) => error.statusCode === statusCode);
}

beforeEach(() => {
  for (const method of METHODS) original[method] = labRepository[method];
});

afterEach(() => {
  for (const method of METHODS) labRepository[method] = original[method];
});

test("SCH-C14: Staff creates schedule in assigned clinic", async () => {
  let captured = null;
  labRepository.findClinic = async (id) => ({ id, name: "Clinic", is_active: true });
  labRepository.createSchedule = async (data) => {
    captured = data;
    return makeSchedule({ service_type: data.service_type, clinic_id: data.clinic_id });
  };

  const created = await labService.createSchedule(payload(), "LAB", staff);

  assert.equal(captured.clinic_id, 1);
  assert.equal(captured.service_type, "LAB");
  assert.equal(created.clinic_id, 1);
});

test("SCH-C15: Staff cannot create schedule for another clinic", async () => {
  let createCalled = false;
  labRepository.findClinic = async (id) => ({ id, name: "Clinic", is_active: true });
  labRepository.createSchedule = async () => {
    createCalled = true;
    return makeSchedule();
  };

  await expectStatus(
    labService.createSchedule(payload({ clinic_id: 2 }), "LAB", staff),
    403,
  );
  assert.equal(createCalled, false);
});

test("SCH-C16: Staff list is filtered to assigned clinic", async () => {
  let captured = null;
  labRepository.findSchedules = async (query) => {
    captured = query;
    return { total: 0, schedules: [], page: query.page, limit: query.limit };
  };

  await labService.getSchedules({ page: 1, limit: 100 }, false, null, staff);
  assert.equal(captured.clinic_id, 1);
});

test("SCH-C16: Staff cannot update schedule outside assigned clinic", async () => {
  let updateCalled = false;
  labRepository.findScheduleById = async () => makeSchedule({ clinic_id: 2 });
  labRepository.updateSchedule = async () => {
    updateCalled = true;
    return makeSchedule();
  };

  await expectStatus(
    labService.updateSchedule(1, { max_orders: 5 }, null, staff),
    404,
  );
  assert.equal(updateCalled, false);
});

test("SCH-C17: Admin creates and updates across clinics", async () => {
  let created = null;
  let updated = null;
  labRepository.findClinic = async (id) => ({ id, name: "Clinic", is_active: true });
  labRepository.createSchedule = async (data) => {
    created = data;
    return makeSchedule({ clinic_id: data.clinic_id });
  };
  labRepository.findScheduleById = async () => makeSchedule({ clinic_id: 2 });
  labRepository.updateSchedule = async (_id, data) => {
    updated = data;
    return makeSchedule({ clinic_id: 2, ...data });
  };

  await labService.createSchedule(payload({ clinic_id: 2 }), null, admin);
  await labService.updateSchedule(1, { max_orders: 5 }, null, admin);

  assert.equal(created.clinic_id, 2);
  assert.equal(updated.max_orders, 5);
});

test("SCH-C17: Admin list is not clinic-filtered", async () => {
  let captured = null;
  labRepository.findSchedules = async (query) => {
    captured = query;
    return { total: 0, schedules: [], page: query.page, limit: query.limit };
  };

  await labService.getSchedules({ page: 1, limit: 100 }, false, null, admin);
  assert.equal(captured.clinic_id, undefined);
});

test("SCH-C18: delete schedule with history is rejected", async () => {
  let deleteCalled = false;
  labRepository.findScheduleById = async () =>
    makeSchedule({ booked_orders: 2, _count: { lab_orders: 2 } });
  labRepository.deleteSchedule = async () => {
    deleteCalled = true;
    return {};
  };

  await expectStatus(labService.deleteSchedule(1, null, staff), 400);
  assert.equal(deleteCalled, false);
});

test("SCH-C18: delete schedule without history succeeds", async () => {
  let deleteCalled = false;
  labRepository.findScheduleById = async () =>
    makeSchedule({ booked_orders: 0, _count: { lab_orders: 0 } });
  labRepository.deleteSchedule = async (id) => {
    deleteCalled = true;
    return { id };
  };

  const result = await labService.deleteSchedule(1, null, staff);
  assert.equal(deleteCalled, true);
  assert.equal(result.id, 1);
});

test("SCH-C19: deactivate does not modify capacity fields", async () => {
  let captured = null;
  labRepository.findScheduleById = async () => makeSchedule({ booked_orders: 3 });
  labRepository.updateSchedule = async (_id, data) => {
    captured = data;
    return makeSchedule({ is_active: false, booked_orders: 3 });
  };

  const result = await labService.updateSchedule(1, { is_active: false }, null, admin);

  assert.deepEqual(captured, { is_active: false });
  assert.equal(result.booked_orders, 3);
  assert.equal(result.is_active, false);
});
