import test from "node:test";
import assert from "node:assert/strict";
import { PaymentRepository } from "../src/repositories/payment.repository.js";

function fakePrisma() {
  const calls = [];
  return {
    calls,
    invoices: {
      async findMany(args) {
        calls.push(["invoices", args]);
        return [];
      },
    },
    lab_orders: {
      async findMany(args) {
        calls.push(["lab_orders", args]);
        return [];
      },
    },
  };
}

const NOW = new Date("2026-03-01T00:00:00.000Z");

test("payment list queries only clinic invoices with status, date and search filters", async () => {
  const prisma = fakePrisma();
  const repository = new PaymentRepository(prisma);

  await repository.listPaymentSources({
    type: "CLINIC",
    status: "EXPIRED",
    search: "BK001",
    dateFrom: new Date("2026-01-01T00:00:00.000Z"),
    dateTo: new Date("2026-01-31T23:59:59.999Z"),
    now: NOW,
  });

  assert.equal(prisma.calls.length, 1);
  const [model, args] = prisma.calls[0];
  assert.equal(model, "invoices");
  assert.equal(args.where.invoice_type, "CLINIC_FEE");
  assert.deepEqual(args.where.created_at, {
    gte: new Date("2026-01-01T00:00:00.000Z"),
    lte: new Date("2026-01-31T23:59:59.999Z"),
  });
  assert.equal(args.where.AND.length, 2);
  assert.deepEqual(args.where.AND[0].OR, [
    { payment_status: "UNPAID", payment_expires_at: { lte: NOW } },
    { payment_status: "UNPAID", appointments: { status: "CANCELLED" } },
  ]);
  assert.equal(args.where.AND[1].OR.length, 4);
});

test("payment list EXPIRED includes cancelled unpaid clinical orders", async () => {
  const prisma = fakePrisma();
  const repository = new PaymentRepository(prisma);

  await repository.listPaymentSources({ type: "CLINICAL", status: "EXPIRED", now: NOW });

  const [, args] = prisma.calls[0];
  assert.deepEqual(args.where.OR, [
    { payment_status: "UNPAID", payment_expires_at: { lte: NOW } },
    { payment_status: "UNPAID", status: "CANCELLED" },
  ]);
});

test("payment list queries only paid clinical orders when type is CLINICAL", async () => {
  const prisma = fakePrisma();
  const repository = new PaymentRepository(prisma);

  await repository.listPaymentSources({ type: "CLINICAL", status: "PAID", now: NOW });

  assert.equal(prisma.calls.length, 1);
  const [model, args] = prisma.calls[0];
  assert.equal(model, "lab_orders");
  assert.equal(args.where.payment_amount.not, null);
  assert.equal(args.where.payment_status, "PAID");
  assert.deepEqual(args.where.ordered_at, undefined);
});

test("payment list queries both sources when type is ALL", async () => {
  const prisma = fakePrisma();
  const repository = new PaymentRepository(prisma);

  await repository.listPaymentSources({ type: "ALL", status: "ALL", now: NOW });

  assert.deepEqual(prisma.calls.map(([model]) => model), ["invoices", "lab_orders"]);
  for (const [, args] of prisma.calls) {
    assert.equal(args.where.payment_status, undefined);
  }
});
