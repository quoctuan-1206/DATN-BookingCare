import test from "node:test";
import assert from "node:assert/strict";
import crypto from "node:crypto";
import path from "node:path";
import { spawnSync } from "node:child_process";
import { fileURLToPath } from "node:url";
import { ZodError } from "zod";
import {
  getVnpayConfig,
  validateVnpayStartupConfig,
} from "../src/config/vnpay.js";
import {
  buildPaymentUrl,
  verifyVnpaySignature,
} from "../src/utils/vnpay.js";
import defaultPaymentService, {
  PaymentService,
} from "../src/services/payment.service.js";
import { PaymentRepository } from "../src/repositories/payment.repository.js";
import paymentController from "../src/controllers/payment.controller.js";
import { requireMockPaymentRouteEnabled } from "../src/routes/payment.routes.js";
import {
  createAppointmentSchema,
  updateAppointmentStatusSchema,
} from "../src/validators/appointment.validator.js";
import {
  createPatientClinicalOrderSchema,
  createPatientLabOrderSchema,
} from "../src/validators/lab.validator.js";
import { AppointmentRepository } from "../src/repositories/appointment.repository.js";
import labService from "../src/services/lab.service.js";
import labRepository from "../src/repositories/lab.repository.js";
import auditLogService from "../src/services/audit-log.service.js";

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const SERVER_ENTRY = path.resolve(__dirname, "../src/server.js");

const FAKE_DEV_SECRET = "SbxTestFakeKey9x7Q2m4P8L1r6Z3w5Y";
const FAKE_PROD_SECRET = "PrdUnitKey9x7Q2m4P8L1r6Z3w5Yv8N2B4C6M1K9";

function buildDevEnv(overrides = {}) {
  return {
    NODE_ENV: "development",
    VNPAY_TMN_CODE: "DEMOV210",
    VNPAY_HASH_SECRET: FAKE_DEV_SECRET,
    VNPAY_PAYMENT_URL: "https://sandbox.vnpayment.vn/paymentv2/vpcpay.html",
    VNPAY_RETURN_URL: "http://localhost:3000/api/payments/vnpay/return",
    VNPAY_IPN_URL: "http://localhost:3000/api/payments/vnpay/ipn",
    FRONTEND_URL: "http://localhost:5173",
    VNPAY_MOCK: "false",
    ...overrides,
  };
}

function buildProdEnv(overrides = {}) {
  return {
    NODE_ENV: "production",
    VNPAY_TMN_CODE: "MEDIUT01",
    VNPAY_HASH_SECRET: FAKE_PROD_SECRET,
    VNPAY_PAYMENT_URL: "https://pay.vnpay.vn/vpcpay.html",
    VNPAY_RETURN_URL: "https://api.mediute.vn/api/payments/vnpay/return",
    VNPAY_IPN_URL: "https://api.mediute.vn/api/payments/vnpay/ipn",
    FRONTEND_URL: "https://mediute.vn",
    VNPAY_MOCK: "false",
    ...overrides,
  };
}

function signIpnQuery(params, secret) {
  const query = { ...params };
  delete query.vnp_SecureHash;
  delete query.vnp_SecureHashType;
  const sortedKeys = Object.keys(query)
    .filter((k) => query[k] !== undefined && query[k] !== null && query[k] !== "")
    .sort((a, b) => a.localeCompare(b));
  const searchParams = new URLSearchParams();
  for (const key of sortedKeys) {
    searchParams.append(key, String(query[key]));
  }
  const hmac = crypto
    .createHmac("sha512", secret)
    .update(Buffer.from(searchParams.toString(), "utf-8"))
    .digest("hex");
  return { ...query, vnp_SecureHash: hmac };
}

function createInMemoryPaymentStore({
  invoiceOwnerAccountId = 10,
  orderOwnerAccountId = 10,
} = {}) {
  const state = {
    invoice: {
      id: 42,
      appointment_id: 100,
      invoice_type: "CLINIC_FEE",
      amount: "150000.00",
      payment_status: "UNPAID",
      payment_method: "VNPAY",
      transaction_id: null,
      payment_date: null,
      payment_expires_at: new Date("2026-09-25T03:10:00.000Z"),
      vnp_txn_ref: null,
      appointments: {
        id: 100,
        status: "PENDING",
        consultation_type: "ONLINE",
        booking_code: "BK-100",
        patient_profiles: {
          id: 5,
          account_id: invoiceOwnerAccountId,
          full_name: "Patient One",
        },
        schedules: { id: 1 },
      },
    },
    order: {
      id: 77,
      service_type: "LAB",
      status: "PENDING",
      appointment_id: 100,
      lab_schedule_id: null,
      clinic_id: 1,
      patient_id: 5,
      doctor_id: 20,
      booking_code: "XN-77",
      payment_amount: "200000.00",
      payment_method: "VNPAY",
      payment_status: "UNPAID",
      payment_date: null,
      payment_expires_at: null,
      vnp_txn_ref: null,
      transaction_id: null,
      patient_profiles: {
        id: 5,
        account_id: orderOwnerAccountId,
        full_name: "Patient One",
      },
      clinics: { id: 1, name: "MediUTE Clinic" },
    },
  };

  const prismaMock = {
    invoices: {
      async findFirst({ where }) {
        const inv = state.invoice;
        if (!inv) return null;
        if (where.id !== undefined && inv.id !== where.id) return null;
        if (where.vnp_txn_ref !== undefined && inv.vnp_txn_ref !== where.vnp_txn_ref) {
          return null;
        }
        if (where.invoice_type !== undefined && inv.invoice_type !== where.invoice_type) {
          return null;
        }
        return inv;
      },
      async update({ where, data }) {
        if (state.invoice.id !== where.id) throw new Error("Invoice not found");
        Object.assign(state.invoice, data);
        return state.invoice;
      },
    },
    lab_orders: {
      async findFirst({ where }) {
        const ord = state.order;
        if (!ord) return null;
        if (where.id !== undefined && ord.id !== where.id) return null;
        if (where.vnp_txn_ref !== undefined && ord.vnp_txn_ref !== where.vnp_txn_ref) {
          return null;
        }
        if (where.payment_amount?.not === null && ord.payment_amount == null) {
          return null;
        }
        return ord;
      },
      async update({ where, data }) {
        if (state.order.id !== where.id) throw new Error("Lab order not found");
        Object.assign(state.order, data);
        return state.order;
      },
    },
    async $transaction(cb) {
      return cb(prismaMock);
    },
  };

  return {
    state,
    repository: new PaymentRepository(prismaMock),
  };
}

// ---------------------------------------------------------------------------
// 1. Production + VNPAY_MOCK=true -> startup rejected
// ---------------------------------------------------------------------------
test("P0-1: Production + VNPAY_MOCK=true is rejected at startup (config & server bootstrap)", () => {
  assert.throws(
    () => validateVnpayStartupConfig(buildProdEnv({ VNPAY_MOCK: "true" })),
    /VNPAY_MOCK=true is forbidden/,
  );

  const proc = spawnSync(process.execPath, [SERVER_ENTRY], {
    env: {
      PATH: process.env.PATH,
      SystemRoot: process.env.SystemRoot,
      ...buildProdEnv({ VNPAY_MOCK: "true", PORT: "0" }),
    },
    encoding: "utf-8",
    timeout: 8000,
  });

  assert.notEqual(proc.status, 0, "server.js must fail startup with non-zero exit code");
  assert.match(proc.stderr, /VNPAY_MOCK=true is forbidden/);
  assert.equal(proc.stderr.includes(FAKE_PROD_SECRET), false);
});

// ---------------------------------------------------------------------------
// 2. Production + VNPAY_MOCK=false -> mock endpoints unavailable
// ---------------------------------------------------------------------------
test("P0-2: Production + VNPAY_MOCK=false makes all mock endpoints unavailable (404)", async () => {
  const prodConfig = getVnpayConfig(buildProdEnv({ VNPAY_MOCK: "false" }));
  const { state, repository } = createInMemoryPaymentStore();
  const service = new PaymentService({
    config: prodConfig,
    repository,
    notifications: null,
    auditLogs: null,
  });

  const patient = { id: 10, role: { name: "Patient" } };
  const admin = { id: 1, role: { name: "Admin" } };

  for (const actor of [patient, admin]) {
    await assert.rejects(
      () => service.mockCompletePayment(actor, 42),
      (err) => err.statusCode === 404,
    );
    await assert.rejects(
      () => service.mockFailPayment(actor, 42),
      (err) => err.statusCode === 404,
    );
    await assert.rejects(
      () => service.mockCompleteClinicalPayment(actor, 77),
      (err) => err.statusCode === 404,
    );
    await assert.rejects(
      () => service.mockFailClinicalPayment(actor, 77),
      (err) => err.statusCode === 404,
    );
  }

  // Route guard rejects before authentication / controller execution
  const originalConfig = defaultPaymentService.config;
  defaultPaymentService.config = prodConfig;
  try {
    let statusCode = null;
    let nextCalled = false;
    const res = {
      status(code) {
        statusCode = code;
        return this;
      },
      json() {
        return this;
      },
    };
    requireMockPaymentRouteEnabled({}, res, () => {
      nextCalled = true;
    });
    assert.equal(statusCode, 404);
    assert.equal(nextCalled, false);
  } finally {
    defaultPaymentService.config = originalConfig;
  }

  assert.equal(state.invoice.payment_status, "UNPAID");
  assert.equal(state.order.payment_status, "UNPAID");
});

// ---------------------------------------------------------------------------
// 3. Development + VNPAY_MOCK=false -> mock endpoints unavailable
// ---------------------------------------------------------------------------
test("P0-3: Development + VNPAY_MOCK=false (or omitted default) makes mock endpoints unavailable (404)", async () => {
  const devDefaultConfig = getVnpayConfig(buildDevEnv({ VNPAY_MOCK: undefined }));
  assert.equal(devDefaultConfig.isMock, false);

  const devExplicitFalseConfig = getVnpayConfig(buildDevEnv({ VNPAY_MOCK: "false" }));
  assert.equal(devExplicitFalseConfig.isMock, false);

  const { state, repository } = createInMemoryPaymentStore();
  const service = new PaymentService({
    config: devExplicitFalseConfig,
    repository,
    notifications: null,
    auditLogs: null,
  });

  const patient = { id: 10, role: { name: "Patient" } };

  await assert.rejects(
    () => service.mockCompletePayment(patient, 42),
    (err) => err.statusCode === 404,
  );
  await assert.rejects(
    () => service.mockCompleteClinicalPayment(patient, 77),
    (err) => err.statusCode === 404,
  );

  // Payment URL creation in dev with VNPAY_MOCK=false builds signed VNPay URL, not mock gateway
  const urlResult = await service.createPaymentUrl(
    patient,
    42,
    "127.0.0.1",
    new Date("2026-09-25T03:00:00.000Z"),
  );
  assert.match(urlResult.payment_url, /^https:\/\/sandbox\.vnpayment\.vn\//);
  assert.equal(urlResult.payment_url.includes("/payment/mock-gateway"), false);
  assert.equal(state.invoice.payment_status, "UNPAID");
  assert.equal(state.order.payment_status, "UNPAID");
});

// ---------------------------------------------------------------------------
// 4. Development + explicit VNPAY_MOCK=true -> permitted & isolated from VNPay
// ---------------------------------------------------------------------------
test("P0-4: Development + explicit VNPAY_MOCK=true permits mock payment with unmistakable mock identifiers isolated from VNPay IPN", async () => {
  const devMockConfig = getVnpayConfig(buildDevEnv({ VNPAY_MOCK: "true" }));
  assert.equal(devMockConfig.isMock, true);
  assert.equal(devMockConfig.environment, "development");

  const { state, repository } = createInMemoryPaymentStore();
  const auditRecords = [];
  const service = new PaymentService({
    config: devMockConfig,
    repository,
    notifications: null,
    auditLogs: {
      async record(entry) {
        auditRecords.push(entry);
      },
    },
  });

  const ownerPatient = { id: 10, role: { name: "Patient" } };
  const now = new Date("2026-09-25T03:00:00.000Z");

  // Mock URL creation uses MOCK_INV prefix
  const created = await service.createPaymentUrl(ownerPatient, 42, "127.0.0.1", now);
  assert.ok(created.payment_url.includes("/payment/mock-gateway?"));
  assert.match(created.txn_ref, /^MOCK_INV/);

  // Real VNPay IPN must refuse MOCK_* txnRef even with a valid signature
  const forgedMockIpn = signIpnQuery(
    {
      vnp_TxnRef: created.txn_ref,
      vnp_Amount: "15000000",
      vnp_ResponseCode: "00",
      vnp_TransactionStatus: "00",
      vnp_TransactionNo: "14899999",
    },
    devMockConfig.hashSecret,
  );
  const ipnReject = await service.handleIpn(forgedMockIpn, now);
  assert.equal(ipnReject.RspCode, "01");
  assert.equal(state.invoice.payment_status, "UNPAID");

  // Explicit dev mock completion succeeds with MOCK_DEV_INV_* transaction_id
  const invoiceMockRes = await service.mockCompletePayment(ownerPatient, 42, now);
  assert.equal(invoiceMockRes.success, true);
  assert.equal(invoiceMockRes.is_mock, true);
  assert.equal(state.invoice.payment_status, "PAID");
  assert.match(state.invoice.transaction_id, /^MOCK_DEV_INV_42_/);

  const clinicalMockRes = await service.mockCompleteClinicalPayment(ownerPatient, 77, now);
  assert.equal(clinicalMockRes.success, true);
  assert.equal(clinicalMockRes.is_mock, true);
  assert.equal(state.order.payment_status, "PAID");
  assert.match(state.order.transaction_id, /^MOCK_DEV_CLS_77_/);
  assert.match(state.order.vnp_txn_ref, /^MOCK_CLS/);

  assert.equal(auditRecords.length, 2);
  assert.equal(auditRecords[0].metadata.provider, "MOCK");
  assert.equal(auditRecords[0].metadata.isMock, true);
  assert.equal(auditRecords[1].metadata.provider, "MOCK");
  assert.equal(auditRecords[1].metadata.isMock, true);
});

// ---------------------------------------------------------------------------
// 5 & 6. Missing VNPay secret & Placeholder VNPay secret -> rejected
// ---------------------------------------------------------------------------
test("P0-5 & P0-6: Missing and placeholder VNPay secrets are rejected at configuration and startup", () => {
  // Missing secret
  assert.throws(
    () => getVnpayConfig(buildDevEnv({ VNPAY_HASH_SECRET: undefined })),
    /VNPAY_HASH_SECRET/,
  );

  // Known placeholders from docker-compose.yml and .env.example
  for (const placeholder of [
    "local-mock-secret",
    "replace-with-sandbox-secret",
    "__REPLACE_WITH_VNPAY_HASH_SECRET__",
  ]) {
    const proc = spawnSync(process.execPath, [SERVER_ENTRY], {
      env: {
        PATH: process.env.PATH,
        SystemRoot: process.env.SystemRoot,
        ...buildDevEnv({ VNPAY_HASH_SECRET: placeholder, PORT: "0" }),
      },
      encoding: "utf-8",
      timeout: 8000,
    });
    assert.notEqual(proc.status, 0);
    assert.match(proc.stderr, /Unsafe VNPAY configuration/);
    assert.equal(
      proc.stderr.includes(placeholder),
      false,
      "startup failure output must never print the secret value",
    );
  }
});

// ---------------------------------------------------------------------------
// 7. Production with unsafe credentials -> startup rejected
// ---------------------------------------------------------------------------
test("P0-7: Production with unsafe credentials or sandbox/non-HTTPS endpoints fails startup", () => {
  const unsafeProdCases = [
    buildProdEnv({ VNPAY_TMN_CODE: "DEMOV210" }),
    buildProdEnv({ VNPAY_TMN_CODE: "LOCALMOCK" }),
    buildProdEnv({ VNPAY_HASH_SECRET: "local-mock-secret" }),
    buildProdEnv({ VNPAY_HASH_SECRET: "SandboxKey9x7Q2m4P8L1r6Z3w5Yv8N2B4" }),
    buildProdEnv({
      VNPAY_PAYMENT_URL: "https://sandbox.vnpayment.vn/paymentv2/vpcpay.html",
    }),
    buildProdEnv({
      VNPAY_IPN_URL: "http://api.mediute.vn/api/payments/vnpay/ipn",
    }),
  ];

  for (const envCase of unsafeProdCases) {
    assert.throws(() => validateVnpayStartupConfig(envCase), /Unsafe VNPAY/);
  }

  const proc = spawnSync(process.execPath, [SERVER_ENTRY], {
    env: {
      PATH: process.env.PATH,
      SystemRoot: process.env.SystemRoot,
      ...buildProdEnv({ VNPAY_TMN_CODE: "DEMOV210", PORT: "0" }),
    },
    encoding: "utf-8",
    timeout: 8000,
  });
  assert.notEqual(proc.status, 0);
  assert.match(proc.stderr, /Unsafe VNPAY production configuration/);
});

// ---------------------------------------------------------------------------
// 8. Patient cannot modify another patient's payment
// ---------------------------------------------------------------------------
test("P0-8: Patient cannot create URL, view status, or mock-modify another patient's invoice or LabOrder", async () => {
  const devMockConfig = getVnpayConfig(buildDevEnv({ VNPAY_MOCK: "true" }));
  const { state, repository } = createInMemoryPaymentStore({
    invoiceOwnerAccountId: 10,
    orderOwnerAccountId: 10,
  });
  const service = new PaymentService({
    config: devMockConfig,
    repository,
    notifications: null,
    auditLogs: null,
  });

  const otherPatient = { id: 99, role: { name: "Patient" } };
  const now = new Date("2026-09-25T03:00:00.000Z");

  await assert.rejects(
    () => service.createPaymentUrl(otherPatient, 42, "127.0.0.1", now),
    (err) => err.statusCode === 403,
  );
  await assert.rejects(
    () => service.getPaymentStatus(otherPatient, 42, now),
    (err) => err.statusCode === 403,
  );
  await assert.rejects(
    () => service.mockCompletePayment(otherPatient, 42, now),
    (err) => err.statusCode === 403,
  );
  await assert.rejects(
    () => service.mockFailPayment(otherPatient, 42),
    (err) => err.statusCode === 403,
  );

  await assert.rejects(
    () => service.createClinicalPaymentUrl(otherPatient, 77, "127.0.0.1", now),
    (err) => err.statusCode === 403,
  );
  await assert.rejects(
    () => service.getClinicalPaymentStatus(otherPatient, 77, now),
    (err) => err.statusCode === 403,
  );
  await assert.rejects(
    () => service.mockCompleteClinicalPayment(otherPatient, 77, now),
    (err) => err.statusCode === 403,
  );
  await assert.rejects(
    () => service.mockFailClinicalPayment(otherPatient, 77),
    (err) => err.statusCode === 403,
  );

  // Unlinked patient profile (account_id: null) must never match null/0 user.id
  const unlinkedStore = createInMemoryPaymentStore({
    invoiceOwnerAccountId: null,
    orderOwnerAccountId: null,
  });
  const unlinkedService = new PaymentService({
    config: devMockConfig,
    repository: unlinkedStore.repository,
    notifications: null,
    auditLogs: null,
  });
  for (const malformedUser of [
    { id: null, role: { name: "Patient" } },
    { id: 0, role: { name: "Patient" } },
    { id: "", role: { name: "Patient" } },
  ]) {
    await assert.rejects(
      () => unlinkedService.mockCompletePayment(malformedUser, 42, now),
      (err) => err.statusCode === 403,
    );
    await assert.rejects(
      () => unlinkedService.mockCompleteClinicalPayment(malformedUser, 77, now),
      (err) => err.statusCode === 403,
    );
  }

  assert.equal(state.invoice.payment_status, "UNPAID");
  assert.equal(state.order.payment_status, "UNPAID");
});

// ---------------------------------------------------------------------------
// 9. Patient cannot forge PAID through request payloads
// ---------------------------------------------------------------------------
test("P0-9: Patient cannot forge PAID or zero amount through payment, appointment, or lab request payloads", async () => {
  // A. Payment controller endpoints reject body/query payment_status override attempts
  const controllerCalls = [
    (req, res, next) => paymentController.createPaymentUrl(req, res, next),
    (req, res, next) => paymentController.createClinicalPaymentUrl(req, res, next),
    (req, res, next) => paymentController.mockCompletePayment(req, res, next),
    (req, res, next) => paymentController.mockCompleteClinicalPayment(req, res, next),
  ];

  for (const invoke of controllerCalls) {
    let capturedBodyErr = null;
    await invoke(
      {
        user: { id: 10, role: { name: "Patient" } },
        params: { invoiceId: "42", orderId: "77" },
        body: {
          payment_status: "PAID",
          amount: 0,
          transaction_id: "FORGED_TXN",
          isMock: true,
        },
        query: {},
      },
      { status() { return this; }, json() { return this; } },
      (err) => {
        capturedBodyErr = err;
      },
    );
    assert.ok(capturedBodyErr instanceof ZodError, "forged body fields must be rejected by strict schema");

    let capturedQueryErr = null;
    await invoke(
      {
        user: { id: 10, role: { name: "Patient" } },
        params: { invoiceId: "42", orderId: "77" },
        body: {},
        query: { payment_status: "PAID" },
      },
      { status() { return this; }, json() { return this; } },
      (err) => {
        capturedQueryErr = err;
      },
    );
    assert.ok(capturedQueryErr);
    assert.equal(capturedQueryErr.statusCode, 400);
  }

  // B. Appointment creation schema & repository ignore forged payment fields and force UNPAID + server fee
  const parsedAppointment = createAppointmentSchema.parse({
    schedule_id: 1,
    patient_profile_id: 5,
    reason: "Kham noi tong quat",
    payment_status: "PAID",
    amount: 0,
    transaction_id: "FORGED",
  });
  assert.equal("payment_status" in parsedAppointment, false);
  assert.equal("amount" in parsedAppointment, false);

  const createdInvoices = [];
  const apptRepo = new AppointmentRepository({
    async $transaction(cb) {
      return cb({
        async $executeRaw() {
          return 1;
        },
        schedules: {
          async findFirst() {
            return {
              id: 1,
              max_patients: 10,
              booked_patients: 0,
              doctor_workplaces: { consultation_fee: 180000 },
            };
          },
        },
        appointments: {
          async findFirst({ where }) {
            if (where.id) return { id: 55, invoices: createdInvoices };
            return null;
          },
          async create({ data }) {
            return { id: 55, ...data };
          },
        },
        invoices: {
          async create({ data }) {
            createdInvoices.push(data);
            return { id: 900, ...data };
          },
        },
      });
    },
  });
  await apptRepo.createWithBooking({
    ...parsedAppointment,
    payment_status: "PAID",
    amount: 0,
  });
  assert.equal(createdInvoices.length, 1);
  assert.equal(createdInvoices[0].payment_status, "UNPAID");
  assert.equal(Number(createdInvoices[0].amount), 180000);

  // C. Appointment status schema rejects "PAID"
  assert.throws(() => updateAppointmentStatusSchema.parse({ status: "PAID" }));

  // D. Patient lab/clinical self-booking schemas strip forged payment fields
  const parsedLabSelf = createPatientLabOrderSchema.parse({
    patient_id: 5,
    lab_schedule_id: 2,
    test_ids: [101],
    payment_status: "PAID",
    payment_amount: 0,
    transaction_id: "FORGED",
  });
  assert.equal("payment_status" in parsedLabSelf, false);
  assert.equal("payment_amount" in parsedLabSelf, false);
  assert.equal("transaction_id" in parsedLabSelf, false);

  const parsedClinicalSelf = createPatientClinicalOrderSchema.parse({
    patient_id: 5,
    schedule_id: 2,
    service_type: "XRAY",
    service_ids: [201],
    payment_status: "PAID",
    payment_amount: 0,
  });
  assert.equal("payment_status" in parsedClinicalSelf, false);
  assert.equal("payment_amount" in parsedClinicalSelf, false);
});

// ---------------------------------------------------------------------------
// 10. Mock payment cannot bypass LabOrder payment protection
// ---------------------------------------------------------------------------
test("P0-10: Mock payment cannot bypass doctor-ordered LabOrder payment gate", async () => {
  const prodOrDefaultDevConfig = getVnpayConfig(buildDevEnv({ VNPAY_MOCK: "false" }));
  const { state, repository } = createInMemoryPaymentStore({
    orderOwnerAccountId: 10,
  });
  const paymentSvc = new PaymentService({
    config: prodOrDefaultDevConfig,
    repository,
    notifications: null,
    auditLogs: null,
  });

  const patient = { id: 10, role: { name: "Patient" } };
  const staff = { id: 30, role: { name: "STAFF" }, clinic_id: 1 };

  // Patient attempts to mark doctor-ordered LabOrder PAID via mock endpoint -> rejected with 404
  await assert.rejects(
    () => paymentSvc.mockCompleteClinicalPayment(patient, 77),
    (err) => err.statusCode === 404,
  );
  assert.equal(state.order.payment_status, "UNPAID");

  // Staff attempts to accept/process the LabOrder -> blocked with 409 by Lab payment gate
  const origFindOrderById = labRepository.findOrderById;
  const origUpdateOrderStatus = labRepository.updateOrderStatus;
  const origAuditRecord = auditLogService.record;
  let statusUpdated = false;

  labRepository.findOrderById = async () => ({
    ...state.order,
    payment_amount: Number(state.order.payment_amount),
    ordered_at: new Date("2026-09-25T03:00:00.000Z"),
    lab_results: [
      {
        id: 1,
        test_id: 201,
        service_name_snapshot: "CBC",
        result: null,
        findings: null,
        conclusion: null,
        measurements: null,
        lab_tests: { id: 201, name: "CBC", service_type: "LAB", price: 200000 },
        users: null,
      },
    ],
    clinical_attachments: [],
    clinical_order_events: [],
    users: { id: 20, first_name: "Doc", last_name: "Tor" },
    accepted_by_user: null,
    performed_by_user: null,
    lab_schedules: null,
    appointments: {
      id: 100,
      booking_code: "BK-100",
      status: "CONFIRMED",
      medical_records: null,
    },
  });
  labRepository.updateOrderStatus = async (_id, nextStatus) => {
    statusUpdated = true;
    state.order.status = nextStatus;
    return labRepository.findOrderById();
  };
  auditLogService.record = async () => {};

  try {
    await assert.rejects(
      () => labService.updateOrderStatus(77, { status: "IN_PROGRESS" }, staff),
      (err) => err.statusCode === 409,
    );
    assert.equal(statusUpdated, false);
  } finally {
    labRepository.findOrderById = origFindOrderById;
    labRepository.updateOrderStatus = origUpdateOrderStatus;
    auditLogService.record = origAuditRecord;
  }
});

// ---------------------------------------------------------------------------
// 11. Valid VNPay signature verification and IPN processing remain functional
// ---------------------------------------------------------------------------
test("P0-11: Valid VNPay Sandbox URL signing, signature verification, and IPN settlement remain functional for invoices and LabOrders", async () => {
  const sandboxConfig = getVnpayConfig(buildDevEnv({ VNPAY_MOCK: "false" }));
  const { state, repository } = createInMemoryPaymentStore({
    invoiceOwnerAccountId: 10,
    orderOwnerAccountId: 10,
  });
  const service = new PaymentService({
    config: sandboxConfig,
    repository,
    notifications: null,
    auditLogs: null,
  });

  const patient = { id: 10, role: { name: "Patient" } };
  const now = new Date("2026-09-25T03:02:00.000Z");

  // 1. Clinic Invoice Sandbox URL + IPN
  const invUrlData = await service.createPaymentUrl(patient, 42, "127.0.0.1", now);
  const invUrl = new URL(invUrlData.payment_url);
  assert.equal(
    verifyVnpaySignature(invUrl.searchParams, sandboxConfig.hashSecret),
    true,
  );
  assert.match(invUrlData.txn_ref, /^INV42/);

  // Missing vnp_TxnRef in a signed IPN must return 01 without touching the invoice
  const missingRefIpn = signIpnQuery(
    {
      vnp_Amount: "15000000",
      vnp_ResponseCode: "00",
      vnp_TransactionStatus: "00",
      vnp_TransactionNo: "14900001",
    },
    sandboxConfig.hashSecret,
  );
  const missingRefRes = await service.handleIpn(missingRefIpn, now);
  assert.equal(missingRefRes.RspCode, "01");
  assert.equal(state.invoice.payment_status, "UNPAID");

  // Valid signed IPN settles Clinic Invoice
  const validInvIpn = signIpnQuery(
    {
      ...Object.fromEntries(invUrl.searchParams),
      vnp_ResponseCode: "00",
      vnp_TransactionStatus: "00",
      vnp_TransactionNo: "14900002",
    },
    sandboxConfig.hashSecret,
  );
  const invIpnRes = await service.handleIpn(validInvIpn, now);
  assert.equal(invIpnRes.RspCode, "00");
  assert.equal(state.invoice.payment_status, "PAID");
  assert.equal(state.invoice.transaction_id, "14900002");

  // 2. Clinical / LabOrder Sandbox URL + IPN
  const clsUrlData = await service.createClinicalPaymentUrl(patient, 77, "127.0.0.1", now);
  const clsUrl = new URL(clsUrlData.payment_url);
  assert.equal(
    verifyVnpaySignature(clsUrl.searchParams, sandboxConfig.hashSecret),
    true,
  );
  assert.match(clsUrlData.txn_ref, /^CLS77/);

  const validClsIpn = signIpnQuery(
    {
      ...Object.fromEntries(clsUrl.searchParams),
      vnp_ResponseCode: "00",
      vnp_TransactionStatus: "00",
      vnp_TransactionNo: "14900003",
    },
    sandboxConfig.hashSecret,
  );
  const clsIpnRes = await service.handleIpn(validClsIpn, now);
  assert.equal(clsIpnRes.RspCode, "00");
  assert.equal(state.order.payment_status, "PAID");
  assert.equal(state.order.transaction_id, "14900003");
});
