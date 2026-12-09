import test from "node:test";
import assert from "node:assert/strict";
import { AppointmentRepository } from "../src/repositories/appointment.repository.js";

function createPrisma({ appointmentType = "ONLINE", targetType = "IN_PERSON" } = {}) {
  const existing = {
    id: 47,
    status: "CONFIRMED",
    schedule_id: 1,
    patient_profile_id: 5,
    consultation_type: appointmentType,
  };
  const oldSchedule = {
    id: 1,
    booked_patients: 2,
    consultation_type: appointmentType,
    doctor_workplaces: { doctor_id: 7 },
  };
  const targetSchedule = {
    id: 2,
    work_date: new Date("2099-01-01T00:00:00.000Z"),
    start_time: new Date("1970-01-01T10:00:00.000Z"),
    end_time: new Date("1970-01-01T11:00:00.000Z"),
    max_patients: 10,
    booked_patients: 0,
    consultation_type: targetType,
    doctor_workplaces: { doctor_id: 7 },
  };
  const state = {
    updateData: null,
    reserved: 0,
    released: 0,
    sessionsCancelled: 0,
  };

  const tx = {
    appointments: {
      async findFirst({ where }) {
        if (typeof where.id === "number") return existing;
        return null;
      },
      async updateMany({ data }) {
        state.updateData = data;
        return { count: 1 };
      },
      async findUnique() {
        return { ...existing, ...state.updateData, schedules: targetSchedule };
      },
    },
    schedules: {
      async findFirst({ where }) {
        if (where.id === 1) return oldSchedule;
        if (where.id === 2) return targetSchedule;
        return null;
      },
      async updateMany() {
        state.released += 1;
        return { count: 1 };
      },
    },
    consultation_sessions: {
      async updateMany() {
        state.sessionsCancelled += 1;
        return { count: 0 };
      },
    },
    async $executeRaw() {
      state.reserved += 1;
      return 1;
    },
  };

  return {
    prisma: {
      async $transaction(callback) {
        return callback(tx);
      },
    },
    state,
  };
}

test("reschedule rejects changing an online appointment to an in-person slot", async () => {
  const { prisma, state } = createPrisma({
    appointmentType: "ONLINE",
    targetType: "IN_PERSON",
  });
  const repository = new AppointmentRepository(prisma);

  await assert.rejects(
    repository.reschedule(47, 2, "CONFIRMED", "PENDING"),
    (error) => {
      assert.equal(error.statusCode, 400);
      assert.match(error.message, /cùng hình thức/);
      return true;
    },
  );
  assert.equal(state.updateData, null);
  assert.equal(state.reserved, 0);
});

test("reschedule rejects changing an in-person appointment to an online slot", async () => {
  const { prisma, state } = createPrisma({
    appointmentType: "IN_PERSON",
    targetType: "ONLINE",
  });
  const repository = new AppointmentRepository(prisma);

  await assert.rejects(
    repository.reschedule(47, 2, "CONFIRMED", "PENDING"),
    { statusCode: 400 },
  );
  assert.equal(state.updateData, null);
});

test("reschedule keeps the consultation type for a matching slot", async () => {
  const { prisma, state } = createPrisma({
    appointmentType: "ONLINE",
    targetType: "ONLINE",
  });
  const repository = new AppointmentRepository(prisma);

  await repository.reschedule(47, 2, "CONFIRMED", "PENDING");

  assert.equal(state.updateData.consultation_type, "ONLINE");
  assert.equal(state.reserved, 1);
  assert.equal(state.released, 1);
  assert.equal(state.sessionsCancelled, 1);
});
