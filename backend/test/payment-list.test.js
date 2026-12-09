import test from "node:test";
import assert from "node:assert/strict";
import { PaymentService } from "../src/services/payment.service.js";

const NOW = new Date("2026-03-01T00:00:00.000Z");

function clinicInvoice(overrides = {}) {
  return {
    id: 1,
    appointment_id: 10,
    invoice_type: "CLINIC_FEE",
    amount: "150000.00",
    payment_status: "PAID",
    payment_method: "VNPAY",
    transaction_id: "TXN-1",
    payment_date: new Date("2026-01-02T08:00:00.000Z"),
    payment_expires_at: null,
    created_at: new Date("2026-01-01T08:00:00.000Z"),
    appointments: {
      id: 10,
      booking_code: "BK001",
      status: "CONFIRMED",
      patient_profiles: {
        id: 5,
        full_name: "Nguyễn Văn A",
        phone: "0901000001",
        users: { email: "a@example.com" },
      },
      schedules: {
        doctor_workplaces: { clinics: { id: 2, name: "Phòng khám Trung Tâm" } },
      },
    },
    ...overrides,
  };
}

function clinicalOrder(overrides = {}) {
  return {
    id: 7,
    booking_code: "CL007",
    service_type: "LAB",
    status: "COMPLETED",
    payment_amount: "200000.00",
    payment_status: "PAID",
    payment_method: "VNPAY",
    transaction_id: "TXN-2",
    payment_date: new Date("2026-02-02T08:00:00.000Z"),
    payment_expires_at: null,
    ordered_at: new Date("2026-02-01T08:00:00.000Z"),
    patient_profiles: {
      id: 6,
      full_name: "Trần Thị B",
      phone: "0902000002",
      users: { email: "b@example.com" },
    },
    clinics: { id: 3, name: "Phòng khám B" },
    ...overrides,
  };
}

function serviceWith({ invoices = [], clinicalOrders = [] } = {}) {
  const repository = {
    async listPaymentSources() {
      return { invoices, clinicalOrders };
    },
  };
  return new PaymentService({ repository, notifications: null, auditLogs: null });
}

test("admin payment list merges clinic invoices and clinical orders, newest first", async () => {
  const service = serviceWith({ invoices: [clinicInvoice()], clinicalOrders: [clinicalOrder()] });

  const result = await service.listTransactions({ page: 1, limit: 10, type: "ALL", status: "ALL" }, NOW);

  assert.equal(result.pagination.total, 2);
  assert.equal(result.pagination.total_pages, 1);
  assert.deepEqual(result.data.map((row) => row.source), ["CLINICAL", "CLINIC"]);

  const [clinical, clinic] = result.data;
  assert.equal(clinical.reference, "CL007");
  assert.equal(clinical.patient_name, "Trần Thị B");
  assert.equal(clinical.patient_email, "b@example.com");
  assert.equal(clinical.amount, 200000);
  assert.equal(clinical.payment_status, "PAID");
  assert.equal(clinical.order_id, 7);
  assert.equal(clinical.appointment_id, null);

  assert.equal(clinic.reference, "BK001");
  assert.equal(clinic.patient_name, "Nguyễn Văn A");
  assert.equal(clinic.patient_phone, "0901000001");
  assert.equal(clinic.clinic_name, "Phòng khám Trung Tâm");
  assert.equal(clinic.amount, 150000);
  assert.equal(clinic.payment_status, "PAID");
  assert.equal(clinic.appointment_id, 10);
  assert.equal(clinic.order_id, null);
});

test("admin payment list paginates the merged result", async () => {
  const service = serviceWith({ invoices: [clinicInvoice()], clinicalOrders: [clinicalOrder()] });

  const page2 = await service.listTransactions({ page: 2, limit: 1, type: "ALL", status: "ALL" }, NOW);

  assert.equal(page2.pagination.total, 2);
  assert.equal(page2.pagination.total_pages, 2);
  assert.equal(page2.data.length, 1);
  assert.equal(page2.data[0].source, "CLINIC");
});

test("admin payment list derives EXPIRED for unpaid expired invoice and cancelled order", async () => {
  const service = serviceWith({
    invoices: [
      clinicInvoice({
        payment_status: "UNPAID",
        payment_expires_at: new Date("2026-02-01T00:00:00.000Z"),
        appointments: { ...clinicInvoice().appointments, status: "PENDING" },
      }),
      clinicInvoice({ id: 2, payment_status: "UNPAID", payment_expires_at: new Date("2026-04-01T00:00:00.000Z") }),
    ],
    clinicalOrders: [
      clinicalOrder({ payment_status: "UNPAID", status: "CANCELLED" }),
    ],
  });

  const result = await service.listTransactions({ page: 1, limit: 10, type: "ALL", status: "ALL" }, NOW);
  const statuses = result.data.map((row) => [row.id, row.payment_status]);

  assert.deepEqual(statuses, [
    ["clinical-7", "EXPIRED"],
    ["clinic-2", "UNPAID"],
    ["clinic-1", "EXPIRED"],
  ]);
});

test("admin payment list forwards filters to the repository", async () => {
  let received = null;
  const repository = {
    async listPaymentSources(params) {
      received = params;
      return { invoices: [], clinicalOrders: [] };
    },
  };
  const service = new PaymentService({ repository, notifications: null, auditLogs: null });

  await service.listTransactions(
    { type: "CLINICAL", status: "PAID", search: "  CL007  ", dateFrom: "2026-02-01", dateTo: "2026-02-28", page: 2, limit: 5 },
    NOW,
  );

  assert.equal(received.type, "CLINICAL");
  assert.equal(received.status, "PAID");
  assert.equal(received.search, "CL007");
  assert.equal(received.page, 2);
  assert.equal(received.limit, 5);
  assert.equal(received.now, NOW);
  assert.ok(received.dateFrom instanceof Date);
  assert.ok(received.dateTo instanceof Date);
  assert.equal(received.dateFrom.toISOString(), "2026-02-01T00:00:00.000Z");
  assert.equal(received.dateTo.toISOString(), "2026-02-28T23:59:59.999Z");
});

test("admin payment list rejects an inverted date range", async () => {
  const service = serviceWith();

  await assert.rejects(
    () => service.listTransactions({ dateFrom: "2026-03-01", dateTo: "2026-02-01" }, NOW),
    (error) => error.statusCode === 400 && /ngày/.test(error.message),
  );
});
