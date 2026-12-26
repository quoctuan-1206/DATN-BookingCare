import test from "node:test";
import assert from "node:assert/strict";
import { AppointmentRepository } from "../src/repositories/appointment.repository.js";
import appointmentRepository from "../src/repositories/appointment.repository.js";
import appointmentService from "../src/services/appointment.service.js";
import { PaymentService } from "../src/services/payment.service.js";

function createFakeBookingPrisma({ consultationType = "IN_PERSON" } = {}) {
  const createdInvoices = [];
  const prisma = {
    $transaction: async (fn) =>
      fn({
        schedules: {
          findFirst: async () => ({
            id: 1,
            max_patients: 10,
            booked_patients: 0,
            consultation_type: consultationType,
            doctor_workplaces: {
              consultation_fee: 200000,
              doctor_profiles: { consultation_fee: 150000 },
            },
          }),
        },
        appointments: {
          findFirst: async () => null,
          create: async ({ data }) => ({ id: 55, ...data }),
        },
        $executeRaw: async () => 1,
        invoices: {
          create: async ({ data }) => {
            createdInvoices.push(data);
            return { id: 901, ...data };
          },
        },
      }),
  };
  return { prisma, createdInvoices };
}

test("createWithBooking allows CASH for IN_PERSON appointment with no expiry", async () => {
  const { prisma, createdInvoices } = createFakeBookingPrisma({
    consultationType: "IN_PERSON",
  });
  const repo = new AppointmentRepository(prisma);
  await repo.createWithBooking({
    schedule_id: 1,
    patient_profile_id: 2,
    reason: "Khám tổng quát",
    booking_code: "BK-CASH-1",
    payment_method: "CASH",
  });

  assert.equal(createdInvoices.length, 1);
  assert.equal(createdInvoices[0].payment_method, "CASH");
  assert.equal(createdInvoices[0].payment_status, "UNPAID");
  assert.equal(createdInvoices[0].payment_expires_at, null);
});

test("createWithBooking rejects CASH for ONLINE consultation with 400", async () => {
  const { prisma, createdInvoices } = createFakeBookingPrisma({
    consultationType: "ONLINE",
  });
  const repo = new AppointmentRepository(prisma);
  await assert.rejects(
    () =>
      repo.createWithBooking({
        schedule_id: 1,
        patient_profile_id: 2,
        reason: "Tư vấn từ xa",
        booking_code: "BK-ONLINE-1",
        payment_method: "CASH",
      }),
    (err) => err.statusCode === 400 && /trực tuyến/.test(err.message),
  );
  assert.equal(createdInvoices.length, 0);
});

test("confirmCashPayment allows STAFF of same clinic to settle IN_PERSON invoice", async () => {
  let updatedArgs = null;
  const service = new PaymentService({
    repository: {
      findInvoiceById: async () => ({
        id: 12,
        invoice_type: "CLINIC_FEE",
        amount: 200000,
        payment_method: "CASH",
        payment_status: "UNPAID",
        appointments: {
          id: 55,
          status: "PENDING",
          consultation_type: "IN_PERSON",
          booking_code: "BK-55",
          patient_profiles: { account_id: 7 },
          schedules: { consultation_type: "IN_PERSON", doctor_workplaces: { clinic_id: 3 } },
        },
      }),
      markInvoicePaidCash: async (id, payload) => {
        updatedArgs = { id, ...payload };
        return {
          id,
          invoice_type: "CLINIC_FEE",
          appointment_id: 55,
          amount: 200000,
          payment_method: "CASH",
          payment_status: "PAID",
          transaction_id: payload.transactionId,
          payment_date: payload.paidAt,
          appointments: {
            id: 55,
            booking_code: "BK-55",
            patient_profiles: { account_id: 7 },
          },
        };
      },
    },
    notifications: null,
    auditLogs: null,
  });

  const result = await service.confirmCashPayment(
    { id: 9, role: { name: "STAFF" }, clinic_id: 3 },
    "CLINIC",
    12,
    new Date("2026-12-26T10:00:00.000Z"),
  );

  assert.equal(result.success, true);
  assert.equal(result.payment_method, "CASH");
  assert.equal(result.payment_status, "PAID");
  assert.equal(updatedArgs.id, 12);
  assert.equal(updatedArgs.confirmPendingAppointment, true);
  assert.match(updatedArgs.transactionId, /^CASH-CLINIC-12-/);
});

test("confirmCashPayment rejects ONLINE consultation invoice", async () => {
  const service = new PaymentService({
    repository: {
      findInvoiceById: async () => ({
        id: 13,
        invoice_type: "CLINIC_FEE",
        amount: 200000,
        payment_method: "VNPAY",
        payment_status: "UNPAID",
        appointments: {
          id: 56,
          status: "PENDING",
          consultation_type: "ONLINE",
          patient_profiles: { account_id: 7 },
          schedules: { consultation_type: "ONLINE", doctor_workplaces: { clinic_id: 3 } },
        },
      }),
    },
    notifications: null,
    auditLogs: null,
  });

  await assert.rejects(
    () =>
      service.confirmCashPayment(
        { id: 1, role: { name: "Admin" } },
        "CLINIC",
        13,
      ),
    (err) => err.statusCode === 400 && /trực tuyến/.test(err.message),
  );
});

test("confirmCashPayment blocks STAFF from another clinic", async () => {
  const service = new PaymentService({
    repository: {
      findInvoiceById: async () => ({
        id: 14,
        invoice_type: "CLINIC_FEE",
        amount: 200000,
        payment_method: "CASH",
        payment_status: "UNPAID",
        appointments: {
          id: 57,
          status: "PENDING",
          consultation_type: "IN_PERSON",
          patient_profiles: { account_id: 7 },
          schedules: { consultation_type: "IN_PERSON", doctor_workplaces: { clinic_id: 99 } },
        },
      }),
    },
    notifications: null,
    auditLogs: null,
  });

  await assert.rejects(
    () =>
      service.confirmCashPayment(
        { id: 9, role: { name: "STAFF" }, clinic_id: 3 },
        "CLINIC",
        14,
      ),
    (err) => err.statusCode === 404,
  );
});

test("selectMedicineCashPayment creates UNPAID CASH invoice with no expiry for ISSUED prescription", async () => {
  let savedPayload = null;
  const service = new PaymentService({
    repository: {
      findIssuedPrescriptionForPayment: async () => ({
        id: 77,
        status: "ISSUED",
        prescription_details: [
          { medicine_id: 1, quantity: 2, price_at_sale: 50000 },
          { medicine_id: 2, quantity: 1, price_at_sale: 25000 },
        ],
        medical_records: {
          appointments: {
            id: 55,
            status: "COMPLETED",
            patient_profiles: { account_id: 7 },
          },
        },
      }),
      findMedicineInvoiceByAppointmentId: async () => null,
      upsertMedicineCashInvoice: async (payload) => {
        savedPayload = payload;
        return {
          id: 301,
          appointment_id: payload.appointmentId,
          invoice_type: "MEDICINE_FEE",
          amount: payload.amount,
          payment_method: "CASH",
          payment_status: "UNPAID",
          payment_expires_at: null,
        };
      },
    },
    notifications: null,
    auditLogs: null,
  });

  const result = await service.selectMedicineCashPayment(
    { id: 7, role: { name: "Patient" } },
    77,
  );

  assert.equal(savedPayload.appointmentId, 55);
  assert.equal(savedPayload.amount, 125000);
  assert.equal(result.invoice_id, 301);
  assert.equal(result.payment_method, "CASH");
  assert.equal(result.payment_status, "UNPAID");
  assert.equal(result.amount, 125000);
});

function getTodayVietnamDate() {
  const parts = new Intl.DateTimeFormat("en-US", {
    timeZone: "Asia/Ho_Chi_Minh",
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
  }).formatToParts(new Date());
  const values = Object.fromEntries(parts.map((part) => [part.type, part.value]));
  return `${values.year}-${values.month}-${values.day}`;
}

test("performWorkflowAction blocks call when clinic fee invoice is UNPAID", async () => {
  const originalFindById = appointmentRepository.findById;
  appointmentRepository.findById = async () => ({
    id: 88,
    status: "WAITING",
    consultation_type: "IN_PERSON",
    schedules: {
      work_date: new Date(`${getTodayVietnamDate()}T00:00:00.000Z`),
      doctor_workplaces: { clinic_id: 3, doctor_id: 10 },
    },
    invoices: [
      { id: 501, invoice_type: "CLINIC_FEE", payment_method: "CASH", payment_status: "UNPAID" },
    ],
  });

  try {
    await assert.rejects(
      () =>
        appointmentService.performWorkflowAction(
          { id: 9, role: { name: "STAFF" }, clinic_id: 3 },
          88,
          "call",
        ),
      (err) => err.statusCode === 409 && /gọi số/.test(err.message),
    );
  } finally {
    appointmentRepository.findById = originalFindById;
  }
});

test("performWorkflowAction allows call when clinic fee invoice is PAID", async () => {
  const originalFindById = appointmentRepository.findById;
  const originalTransitionStatus = appointmentRepository.transitionStatus;
  const baseAppointment = {
    id: 89,
    status: "WAITING",
    consultation_type: "IN_PERSON",
    schedules: {
      work_date: new Date(`${getTodayVietnamDate()}T00:00:00.000Z`),
      doctor_workplaces: { clinic_id: 3, doctor_id: 10 },
    },
    invoices: [
      { id: 502, invoice_type: "CLINIC_FEE", payment_method: "CASH", payment_status: "PAID" },
    ],
  };
  appointmentRepository.findById = async () => baseAppointment;
  appointmentRepository.transitionStatus = async (_id, _from, to, data) => ({
    ...baseAppointment,
    status: to,
    ...data,
  });

  try {
    const result = await appointmentService.performWorkflowAction(
      { id: 9, role: { name: "STAFF" }, clinic_id: 3 },
      89,
      "call",
    );
    assert.equal(result.status, "CALLED");
  } finally {
    appointmentRepository.findById = originalFindById;
    appointmentRepository.transitionStatus = originalTransitionStatus;
  }
});
