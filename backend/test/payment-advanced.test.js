import test from "node:test";
import assert from "node:assert/strict";
import crypto from "node:crypto";
import {
  buildQueryDrPayload,
  buildRefundPayload,
  sanitizeOrderInfo,
} from "../src/utils/vnpay.js";
import { PaymentService } from "../src/services/payment.service.js";

const testConfig = {
  tmnCode: "MEDIUTE01",
  hashSecret: "TEST_SECRET_KEY_1234567890_ABCDEF",
  paymentUrl: "https://sandbox.vnpayment.vn/paymentv2/vpcpay.html",
  apiUrl: "https://sandbox.vnpayment.vn/merchant_webapi/api/transaction",
  returnUrl: "http://localhost:3000/api/payments/vnpay/return",
  ipnUrl: "http://localhost:3000/api/payments/vnpay/ipn",
  frontendUrl: "http://localhost:5173",
  isMock: false,
  environment: "test",
  gatewayMode: "sandbox",
};

test("sanitizeOrderInfo strips Vietnamese diacritics and special characters", () => {
  assert.equal(
    sanitizeOrderInfo("Thanh toán đơn thuốc #BK-01!"),
    "Thanh toan don thuoc BK-01",
  );
});

test("buildQueryDrPayload produces pipe-delimited HMAC-SHA512 signature", () => {
  const payload = buildQueryDrPayload(testConfig, {
    requestId: "REQ001",
    txnRef: "INV1220261215",
    transactionDate: new Date("2026-12-15T05:00:00Z"),
    createDate: new Date("2026-12-15T05:05:00Z"),
    ipAddress: "127.0.0.1",
    orderInfo: "Truy van giao dich INV1220261215",
  });

  const expectedData = [
    payload.vnp_RequestId,
    payload.vnp_Version,
    payload.vnp_Command,
    payload.vnp_TmnCode,
    payload.vnp_TxnRef,
    payload.vnp_TransactionDate,
    payload.vnp_CreateDate,
    payload.vnp_IpAddr,
    payload.vnp_OrderInfo,
  ].join("|");

  const expectedHash = crypto
    .createHmac("sha512", testConfig.hashSecret)
    .update(Buffer.from(expectedData, "utf-8"))
    .digest("hex");

  assert.equal(payload.vnp_Command, "querydr");
  assert.equal(payload.vnp_SecureHash, expectedHash);
});

test("buildRefundPayload produces pipe-delimited HMAC-SHA512 signature", () => {
  const payload = buildRefundPayload(testConfig, {
    requestId: "REF001",
    txnRef: "INV1220261215",
    amount: 200000,
    transactionType: "02",
    transactionNo: "14556677",
    transactionDate: new Date("2026-12-15T05:00:00Z"),
    createBy: "admin@mediute.vn",
    createDate: new Date("2026-12-15T05:10:00Z"),
    ipAddress: "127.0.0.1",
    orderInfo: "Hoan tien lich kham",
  });

  const expectedData = [
    payload.vnp_RequestId,
    payload.vnp_Version,
    payload.vnp_Command,
    payload.vnp_TmnCode,
    payload.vnp_TransactionType,
    payload.vnp_TxnRef,
    payload.vnp_Amount,
    payload.vnp_TransactionNo,
    payload.vnp_TransactionDate,
    payload.vnp_CreateBy,
    payload.vnp_CreateDate,
    payload.vnp_IpAddr,
    payload.vnp_OrderInfo,
  ].join("|");

  const expectedHash = crypto
    .createHmac("sha512", testConfig.hashSecret)
    .update(Buffer.from(expectedData, "utf-8"))
    .digest("hex");

  assert.equal(payload.vnp_Command, "refund");
  assert.equal(payload.vnp_Amount, "20000000");
  assert.equal(payload.vnp_SecureHash, expectedHash);
});

test("queryTransaction syncs UNPAID invoice to PAID when VNPAY querydr returns 00/00", async () => {
  const invoice = {
    id: 10,
    appointment_id: 99,
    invoice_type: "CLINIC_FEE",
    amount: 150000,
    payment_status: "UNPAID",
    payment_method: "VNPAY",
    vnp_txn_ref: "INV1020261215",
    created_at: new Date("2026-12-15T05:00:00Z"),
    appointments: { id: 99, booking_code: "BK-10", patient_profiles: { account_id: 7 } },
  };
  let markedArgs = null;
  const repo = {
    findInvoiceById: async () => ({ ...invoice }),
    markPaidFromIpn: async (args) => {
      markedArgs = args;
      invoice.payment_status = "PAID";
      return { success: true, code: "SUCCESS", kind: "CLINIC", invoice };
    },
  };
  const service = new PaymentService({
    config: testConfig,
    repository: repo,
    notifications: null,
    auditLogs: null,
    httpPost: async () => ({
      vnp_ResponseCode: "00",
      vnp_TransactionStatus: "00",
      vnp_TransactionNo: "99887766",
      vnp_Amount: "15000000",
    }),
  });

  const res = await service.queryTransaction(
    { id: 7, role: { name: "Patient" } },
    "clinic",
    10,
    "127.0.0.1",
  );

  assert.equal(res.synced, true);
  assert.equal(res.payment_status, "PAID");
  assert.equal(markedArgs.transactionNo, "99887766");
  assert.equal(markedArgs.amount, 15000000);
});

test("queryTransaction rejects non-owner patient with 403", async () => {
  const service = new PaymentService({
    config: testConfig,
    repository: {
      findInvoiceById: async () => ({
        id: 10,
        invoice_type: "CLINIC_FEE",
        appointments: { patient_profiles: { account_id: 7 } },
      }),
    },
  });

  await assert.rejects(
    () => service.queryTransaction({ id: 999, role: { name: "Patient" } }, "clinic", 10),
    (err) => err.statusCode === 403,
  );
});

test("refundTransaction calls VNPAY API in AUTO mode and marks PAID invoice REFUNDED", async () => {
  let refundedId = null;
  const service = new PaymentService({
    config: testConfig,
    repository: {
      findInvoiceById: async () => ({
        id: 22,
        appointment_id: 88,
        invoice_type: "CLINIC_FEE",
        amount: 200000,
        payment_status: "PAID",
        payment_method: "VNPAY",
        vnp_txn_ref: "INV2220261215",
        transaction_id: "145566",
        payment_date: new Date("2026-12-15T05:00:00Z"),
        appointments: { id: 88, booking_code: "BK-22", patient_profiles: { account_id: 5 } },
      }),
      markInvoiceRefunded: async (id) => {
        refundedId = id;
        return {
          id: 22,
          appointment_id: 88,
          invoice_type: "CLINIC_FEE",
          amount: 200000,
          payment_status: "REFUNDED",
          appointments: { id: 88, booking_code: "BK-22", patient_profiles: { account_id: 5 } },
        };
      },
    },
    notifications: null,
    auditLogs: null,
    httpPost: async (_url, body) => {
      assert.equal(body.vnp_Command, "refund");
      return { vnp_ResponseCode: "00", vnp_Message: "Success" };
    },
  });

  const res = await service.refundTransaction(
    { id: 1, email: "admin@mediute.vn", role: { name: "Admin" } },
    "clinic",
    22,
    { reason: "Bệnh nhân hủy lịch hợp lệ", mode: "AUTO" },
    "127.0.0.1",
  );

  assert.equal(res.success, true);
  assert.equal(res.mode, "VNPAY_API");
  assert.equal(res.payment_status, "REFUNDED");
  assert.equal(refundedId, 22);
});

test("refundTransaction throws 502 when VNPAY declines refund and supports MANUAL fallback", async () => {
  const repo = {
    findInvoiceById: async () => ({
      id: 23,
      appointment_id: 89,
      invoice_type: "CLINIC_FEE",
      amount: 100000,
      payment_status: "PAID",
      payment_method: "VNPAY",
      vnp_txn_ref: "INV2320261215",
      transaction_id: "145567",
      payment_date: new Date("2026-12-15T05:00:00Z"),
      appointments: { id: 89, booking_code: "BK-23", patient_profiles: { account_id: 5 } },
    }),
    markInvoiceRefunded: async () => ({
      id: 23,
      appointment_id: 89,
      payment_status: "REFUNDED",
      appointments: { id: 89, booking_code: "BK-23", patient_profiles: { account_id: 5 } },
    }),
  };

  const service = new PaymentService({
    config: testConfig,
    repository: repo,
    notifications: null,
    auditLogs: null,
    httpPost: async () => ({ vnp_ResponseCode: "99", vnp_Message: "Sandbox disabled" }),
  });

  await assert.rejects(
    () =>
      service.refundTransaction(
        { id: 1, role: { name: "Admin" } },
        "clinic",
        23,
        { reason: "Test fail", mode: "AUTO" },
        "127.0.0.1",
      ),
    (err) => err.statusCode === 502,
  );

  const manualRes = await service.refundTransaction(
    { id: 1, role: { name: "Admin" } },
    "clinic",
    23,
    { reason: "Xác nhận chuyển khoản thủ công", mode: "MANUAL" },
    "127.0.0.1",
  );
  assert.equal(manualRes.mode, "MANUAL");
  assert.equal(manualRes.payment_status, "REFUNDED");
});

test("createMedicinePaymentUrl creates MEDICINE_FEE invoice and returns signed VNPAY URL", async () => {
  let upserted = null;
  const service = new PaymentService({
    config: testConfig,
    repository: {
      findIssuedPrescriptionForPayment: async () => ({
        id: 55,
        status: "ISSUED",
        prescription_details: [
          { medicine_id: 1, quantity: 2, price_at_sale: 25000 },
          { medicine_id: 2, quantity: 1, price_at_sale: 50000 },
        ],
        medical_records: {
          appointments: {
            id: 77,
            booking_code: "BK-77",
            status: "COMPLETED",
            patient_profiles: { account_id: 12, full_name: "Nguyen Van A" },
          },
        },
      }),
      findMedicineInvoiceByAppointmentId: async () => null,
      upsertMedicineInvoice: async (data) => {
        upserted = data;
        return { id: 301, ...data, invoice_type: "MEDICINE_FEE" };
      },
    },
  });

  const res = await service.createMedicinePaymentUrl(
    { id: 12, role: { name: "Patient" } },
    55,
    "127.0.0.1",
  );

  assert.equal(upserted.amount, 100000);
  assert.ok(upserted.txnRef.startsWith("MED"));
  assert.equal(res.invoice_id, 301);
  assert.ok(res.payment_url.includes("vnp_SecureHash="));
});

test("listTransactions uses DB pagination when supported and exportTransactionsCsv escapes formula injection", async () => {
  let dbArgs = null;
  const service = new PaymentService({
    config: testConfig,
    repository: {
      supportsDbPagination: () => true,
      listTransactionsPaginated: async (args) => {
        dbArgs = args;
        return {
          rows: [
            {
              id: "medicine-301",
              source: "MEDICINE",
              source_id: 301,
              reference: "BK-77",
              patient_name: "=CMD()",
              patient_phone: "0901234567",
              patient_email: "a@test.com",
              clinic_name: "Cơ sở 1",
              amount: 100000,
              payment_method: "VNPAY",
              payment_status: "PAID",
              transaction_id: "145599",
              paid_at: "2026-12-15T05:00:00Z",
              created_at: "2026-12-15T04:55:00Z",
            },
          ],
          total: 1,
          page: 1,
          limit: 20,
          total_pages: 1,
        };
      },
    },
  });

  const list = await service.listTransactions({ page: 2, limit: 20, type: "MEDICINE" });
  assert.equal(dbArgs.page, 2);
  assert.equal(dbArgs.type, "MEDICINE");
  assert.equal(list.data[0].source, "MEDICINE");

  const csv = await service.exportTransactionsCsv({ type: "ALL" });
  assert.ok(csv.startsWith("\uFEFF"));
  assert.ok(csv.includes("'=CMD()"));
  assert.ok(csv.includes("Tiền thuốc"));
});
