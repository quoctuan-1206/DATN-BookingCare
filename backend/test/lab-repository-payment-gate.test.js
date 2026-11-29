import test, { afterEach, beforeEach } from "node:test";
import assert from "node:assert/strict";
import prisma from "../src/config/prisma.js";
import labRepository from "../src/repositories/lab.repository.js";

const originalTransaction = prisma.$transaction;

let tx;
let events;
let writes;
let orderState;
let resultsState;
let attachmentsState;

function makeOrder(overrides = {}) {
  return {
    id: 1,
    service_type: "LAB",
    status: "PENDING",
    clinic_id: 1,
    lab_schedule_id: null,
    payment_amount: 100000,
    payment_status: "UNPAID",
    result_file_path: null,
    accepted_by: null,
    started_at: null,
    performed_by: null,
    performed_at: null,
    completed_at: null,
    ...overrides,
  };
}

function makeResult(overrides = {}) {
  return {
    id: 101,
    lab_order_id: 1,
    test_id: 201,
    result: null,
    findings: null,
    conclusion: null,
    measurements: null,
    ...overrides,
  };
}

function makeTest() {
  return { id: 201, name: "CBC", service_type: "LAB", price: 100000 };
}

function makeFile() {
  return {
    filename: "result.pdf",
    originalName: "result.pdf",
    mimeType: "application/pdf",
    size: 1024,
    kind: "DOCUMENT",
  };
}

function createFakeTx(order, results = [], attachments = []) {
  events = [];
  writes = [];
  orderState = { ...order };
  resultsState = results.map((item) => ({ ...item }));
  attachmentsState = attachments.map((item) => ({ ...item }));

  const orderProxy = new Proxy(orderState, {
    get(target, property, receiver) {
      if (typeof property === "string") {
        events.push({ type: "read", property });
      }
      return Reflect.get(target, property, receiver);
    },
  });

  return {
    $queryRaw: async (sql) => {
      events.push({ type: "lock", sql });
      return [{ id: orderState.id }];
    },
    lab_orders: {
      findUnique: async () => {
        events.push({ type: "read-order" });
        return orderProxy;
      },
      update: async ({ data }) => {
        writes.push({ type: "order:update", data });
        events.push({ type: "write-order" });
        Object.assign(orderState, data);
        return orderState;
      },
    },
    lab_results: {
      findFirst: async ({ where } = {}) => {
        events.push({ type: "read-result" });
        const found = resultsState.find((item) => {
          if (where?.id != null && item.id !== where.id) return false;
          if (where?.lab_order_id != null && item.lab_order_id !== where.lab_order_id) {
            return false;
          }
          if (where?.test_id != null && item.test_id !== where.test_id) return false;
          return true;
        });
        return found || null;
      },
      findMany: async () => {
        events.push({ type: "read-results" });
        return resultsState;
      },
      update: async ({ where, data }) => {
        writes.push({ type: "result:update", data });
        events.push({ type: "write-result" });
        const target = resultsState.find((item) => item.id === where.id);
        Object.assign(target, data);
        return target;
      },
      create: async ({ data }) => {
        writes.push({ type: "result:create", data });
        events.push({ type: "write-result" });
        const created = { id: 900 + resultsState.length, ...data };
        resultsState.push(created);
        return created;
      },
      count: async () => resultsState.length,
    },
    clinical_attachments: {
      aggregate: async () => {
        events.push({ type: "read-quota" });
        return {
          _count: { _all: attachmentsState.length },
          _sum: {
            file_size: attachmentsState.reduce(
              (total, item) => total + Number(item.file_size || 0),
              0,
            ),
          },
        };
      },
      deleteMany: async ({ where }) => {
        writes.push({ type: "attachment:delete", where });
        events.push({ type: "write-attachment" });
        if (where?.storage_path) {
          attachmentsState = attachmentsState.filter(
            (item) => item.storage_path !== where.storage_path,
          );
        }
        return { count: 1 };
      },
      create: async ({ data }) => {
        writes.push({ type: "attachment:create", data });
        events.push({ type: "write-attachment" });
        const created = { id: 700 + attachmentsState.length, ...data };
        attachmentsState.push(created);
        return created;
      },
    },
    clinical_order_events: {
      create: async ({ data }) => {
        writes.push({ type: "event:create", data });
        events.push({ type: "write-event" });
        return data;
      },
    },
  };
}

function install(order, results = [], attachments = []) {
  tx = createFakeTx(order, results, attachments);
}

function paymentReadIndex() {
  return events.findIndex(
    (event) => event.type === "read" && event.property === "payment_status",
  );
}

function firstWriteIndex() {
  return events.findIndex((event) => event.type.startsWith("write-"));
}

function lockEvent() {
  return events.find((event) => event.type === "lock");
}

function assertLockBeforeReadsAndWrites() {
  const lockIndex = events.findIndex((event) => event.type === "lock");
  const orderReadIndex = events.findIndex((event) => event.type === "read-order");
  const firstWrite = firstWriteIndex();

  assert.notEqual(lockIndex, -1, "phải có SELECT ... FOR UPDATE");
  assert.ok(lockEvent().sql.text.includes("FOR UPDATE"));
  assert.ok(lockIndex < orderReadIndex, "lock phải trước khi đọc order");
  if (firstWrite !== -1) {
    assert.ok(lockIndex < firstWrite, "lock phải trước mọi write");
  }
}

function assertPaymentGateBeforeWrites() {
  const paymentIndex = paymentReadIndex();
  const firstWrite = firstWriteIndex();
  assert.notEqual(paymentIndex, -1, "phải đọc payment_status để gate");
  if (firstWrite !== -1) {
    assert.ok(
      paymentIndex < firstWrite,
      "payment gate phải hoàn tất trước mọi write",
    );
  }
}

async function expectStatus(promise, statusCode) {
  await assert.rejects(promise, (error) => error.statusCode === statusCode);
}

beforeEach(() => {
  prisma.$transaction = async (callback) => callback(tx);
});

afterEach(() => {
  prisma.$transaction = originalTransaction;
});

// ---------------------------------------------------------------------------
// Payment gate: UNPAID phải chặn trước mọi write
// ---------------------------------------------------------------------------

test("repository updateOrderStatus gates UNPAID inside transaction before writes", async () => {
  install(makeOrder({ status: "PENDING", payment_status: "UNPAID" }));

  await expectStatus(
    labRepository.updateOrderStatus(1, "IN_PROGRESS", 30),
    409,
  );

  assert.equal(writes.length, 0, "không được ghi khi UNPAID");
  assertPaymentGateBeforeWrites();
  assertLockBeforeReadsAndWrites();
});

test("repository createOrUpdateResult gates UNPAID before writes", async () => {
  install(
    makeOrder({ status: "PENDING", payment_status: "UNPAID" }),
    [makeResult()],
  );

  await expectStatus(
    labRepository.createOrUpdateResult(1, makeTest(), { result: "4.5" }, 30),
    409,
  );

  assert.equal(writes.length, 0);
  assertPaymentGateBeforeWrites();
  assertLockBeforeReadsAndWrites();
});

test("repository updateResult gates UNPAID before writes", async () => {
  install(
    makeOrder({ status: "IN_PROGRESS", payment_status: "UNPAID" }),
    [makeResult()],
  );

  await expectStatus(
    labRepository.updateResult(1, 101, { result: "4.5" }, 30),
    409,
  );

  assert.equal(writes.length, 0);
  assertPaymentGateBeforeWrites();
  assertLockBeforeReadsAndWrites();
});

test("repository createAttachment gates UNPAID before writes", async () => {
  install(
    makeOrder({ status: "PENDING", payment_status: "UNPAID" }),
    [makeResult()],
  );

  await expectStatus(labRepository.createAttachment(1, makeFile(), 30), 409);

  assert.equal(writes.length, 0);
  assertPaymentGateBeforeWrites();
  assertLockBeforeReadsAndWrites();
});

test("repository replaceLegacyResultFile gates UNPAID before writes", async () => {
  install(
    makeOrder({ status: "PENDING", payment_status: "UNPAID" }),
    [makeResult()],
  );

  await expectStatus(
    labRepository.replaceLegacyResultFile(1, makeFile(), 30),
    409,
  );

  assert.equal(writes.length, 0);
  assertPaymentGateBeforeWrites();
  assertLockBeforeReadsAndWrites();
});

// ---------------------------------------------------------------------------
// Paid paths: writes happen, gate evaluated before first write
// ---------------------------------------------------------------------------

test("repository updateOrderStatus allows PAID and writes after gate", async () => {
  install(makeOrder({ status: "PENDING", payment_status: "PAID" }));

  const updated = await labRepository.updateOrderStatus(
    1,
    "IN_PROGRESS",
    30,
  );

  assert.equal(updated.status, "IN_PROGRESS");
  assert.ok(writes.length > 0);
  assertPaymentGateBeforeWrites();
  assertLockBeforeReadsAndWrites();
});

test("repository createOrUpdateResult allows PAID and writes after gate", async () => {
  install(
    makeOrder({ status: "PENDING", payment_status: "PAID" }),
    [makeResult()],
  );

  const updated = await labRepository.createOrUpdateResult(
    1,
    makeTest(),
    { result: "4.5" },
    30,
  );

  assert.equal(updated.status, "IN_PROGRESS");
  assert.ok(writes.some((item) => item.type === "result:update"));
  assert.ok(writes.some((item) => item.type === "order:update"));
  assertPaymentGateBeforeWrites();
  assertLockBeforeReadsAndWrites();
});

test("repository updateResult allows PAID IN_PROGRESS without auto-complete", async () => {
  install(
    makeOrder({ status: "IN_PROGRESS", payment_status: "PAID" }),
    [makeResult({ result: "4.5" })],
  );

  const updated = await labRepository.updateResult(
    1,
    101,
    { result: "5.0" },
    30,
  );

  assert.equal(updated.status, "IN_PROGRESS");
  assert.ok(writes.some((item) => item.type === "result:update"));
  assert.equal(
    writes.some((item) => item.type === "order:update"),
    false,
  );
  assertPaymentGateBeforeWrites();
  assertLockBeforeReadsAndWrites();
});

test("repository createAttachment allows PAID and writes after gate", async () => {
  install(
    makeOrder({ status: "PENDING", payment_status: "PAID" }),
    [makeResult()],
  );

  const updated = await labRepository.createAttachment(1, makeFile(), 30);

  assert.equal(updated.status, "IN_PROGRESS");
  assert.ok(writes.some((item) => item.type === "attachment:create"));
  assert.ok(writes.some((item) => item.type === "order:update"));
  assertPaymentGateBeforeWrites();
  assertLockBeforeReadsAndWrites();
});

test("repository replaceLegacyResultFile starts but never completes an order", async () => {
  install(
    makeOrder({ status: "PENDING", payment_status: "PAID" }),
    [makeResult({ result: "4.5" })],
  );

  const updated = await labRepository.replaceLegacyResultFile(
    1,
    makeFile(),
    30,
  );

  assert.equal(updated.status, "IN_PROGRESS");
  const orderUpdate = writes.find((item) => item.type === "order:update");
  assert.equal(orderUpdate.data.status, "IN_PROGRESS");
  assert.equal(orderUpdate.data.completed_at, undefined);
  assert.ok(writes.some((item) => item.type === "attachment:create"));
  assertPaymentGateBeforeWrites();
  assertLockBeforeReadsAndWrites();
});

test("repository replaceLegacyResultFile on IN_PROGRESS stays IN_PROGRESS", async () => {
  install(
    makeOrder({ status: "IN_PROGRESS", payment_status: "PAID" }),
    [makeResult({ result: "4.5" })],
  );

  const updated = await labRepository.replaceLegacyResultFile(
    1,
    makeFile(),
    30,
  );

  assert.equal(updated.status, "IN_PROGRESS");
  const statusEvents = writes.filter(
    (item) =>
      item.type === "event:create" && item.data.event_type === "STATUS_CHANGED",
  );
  assert.equal(statusEvents.length, 0);
});

test("repository updateResult does not jump PENDING to COMPLETED", async () => {
  install(
    makeOrder({ status: "PENDING", payment_status: "PAID" }),
    [makeResult({ result: "4.5" })],
  );

  const updated = await labRepository.updateResult(
    1,
    101,
    { result: "4.5" },
    30,
    { autoComplete: true },
  );

  assert.equal(updated.status, "IN_PROGRESS");
  const orderUpdate = writes.find((item) => item.type === "order:update");
  assert.equal(orderUpdate.data.status, "IN_PROGRESS");
});

test("repository updateResult auto-completes IN_PROGRESS only with complete results", async () => {
  install(
    makeOrder({ status: "IN_PROGRESS", payment_status: "PAID" }),
    [makeResult({ result: "4.5" })],
  );

  const updated = await labRepository.updateResult(
    1,
    101,
    { result: "4.5" },
    30,
    { autoComplete: true },
  );

  assert.equal(updated.status, "COMPLETED");
  const orderUpdate = writes.find((item) => item.type === "order:update");
  assert.equal(orderUpdate.data.status, "COMPLETED");
});

test("repository updateOrderStatus rejects incomplete COMPLETED without writes", async () => {
  install(
    makeOrder({ status: "IN_PROGRESS", payment_status: "PAID" }),
    [makeResult({ result: null, measurements: {} })],
  );

  await expectStatus(
    labRepository.updateOrderStatus(1, "COMPLETED", 30),
    400,
  );

  assert.equal(writes.length, 0);
  assertPaymentGateBeforeWrites();
});

test("repository updateOrderStatus completes PAID order with complete results", async () => {
  install(
    makeOrder({ status: "IN_PROGRESS", payment_status: "PAID" }),
    [makeResult({ result: "4.5" })],
  );

  const updated = await labRepository.updateOrderStatus(
    1,
    "COMPLETED",
    30,
  );

  assert.equal(updated.status, "COMPLETED");
  assert.ok(writes.some((item) => item.type === "order:update"));
  assertPaymentGateBeforeWrites();
  assertLockBeforeReadsAndWrites();
});

test("repository updateOrderStatus allows cancelling an UNPAID order", async () => {
  install(makeOrder({ status: "PENDING", payment_status: "UNPAID" }));

  const updated = await labRepository.updateOrderStatus(
    1,
    "CANCELLED",
    30,
    "Không cần thực hiện",
  );

  assert.equal(updated.status, "CANCELLED");
  assert.ok(writes.some((item) => item.type === "order:update"));
  assertLockBeforeReadsAndWrites();
});
