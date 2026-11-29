import test, { afterEach, beforeEach } from "node:test";
import assert from "node:assert/strict";
import labService from "../src/services/lab.service.js";
import labRepository from "../src/repositories/lab.repository.js";
import auditLogService from "../src/services/audit-log.service.js";

const staff = { id: 30, role: { name: "STAFF" }, clinic_id: 1 };

const REPO_METHODS = [
  "findOrderById",
  "updateOrderStatus",
  "findTestById",
  "createOrUpdateResult",
  "updateResult",
  "createAttachment",
  "replaceLegacyResultFile",
  "findAppointmentOrderStatuses",
];

const originalRepo = {};
const originalNotifyResultReady = labService.notifyResultReady;
const originalAuditRecord = auditLogService.record;

beforeEach(() => {
  for (const method of REPO_METHODS) {
    originalRepo[method] = labRepository[method];
  }
  labService.notifyResultReady = async () => {};
  auditLogService.record = async () => {};
});

afterEach(() => {
  for (const method of REPO_METHODS) {
    labRepository[method] = originalRepo[method];
  }
  labService.notifyResultReady = originalNotifyResultReady;
  auditLogService.record = originalAuditRecord;
});

function makeTest(id = 201, serviceType = "LAB") {
  return { id, name: `Test ${id}`, service_type: serviceType, price: 100000 };
}

function makeResult(overrides = {}) {
  return {
    id: 101,
    test_id: 201,
    service_name_snapshot: "Test",
    result: null,
    findings: null,
    conclusion: null,
    measurements: null,
    lab_tests: makeTest(),
    users: null,
    ...overrides,
  };
}

function makeOrder(overrides = {}) {
  return {
    id: 1,
    service_type: "LAB",
    status: "PENDING",
    appointment_id: 11,
    lab_schedule_id: null,
    clinic_id: 1,
    patient_id: 5,
    doctor_id: 20,
    booking_code: "XN-1",
    payment_amount: 100000,
    payment_status: "UNPAID",
    payment_expires_at: null,
    ordered_at: new Date("2026-01-01T00:00:00.000Z"),
    lab_results: [makeResult()],
    clinical_attachments: [],
    clinical_order_events: [],
    patient_profiles: { id: 5, account_id: 10, full_name: "Patient", phone: null },
    users: { id: 20, first_name: "Doc", last_name: "Tor" },
    accepted_by_user: null,
    performed_by_user: null,
    clinics: { id: 1, name: "Clinic" },
    lab_schedules: null,
    appointments: {
      id: 11,
      booking_code: "BK-1",
      status: "CONFIRMED",
      medical_records: null,
    },
    ...overrides,
  };
}

function patchRepository(overrides) {
  Object.assign(labRepository, overrides);
}

function findOrder(order) {
  patchRepository({ findOrderById: async () => order });
}

async function expectStatus(promise, statusCode) {
  await assert.rejects(promise, (error) => error.statusCode === statusCode);
}

function attachmentFile() {
  return {
    filename: "result.pdf",
    originalName: "result.pdf",
    mimeType: "application/pdf",
    size: 1024,
  };
}

// ---------------------------------------------------------------------------
// Payment gate
// ---------------------------------------------------------------------------

test("doctor-ordered unpaid order cannot be accepted", async () => {
  findOrder(makeOrder({ appointment_id: 11, lab_schedule_id: null }));
  let mutationCalled = false;
  patchRepository({
    updateOrderStatus: async () => {
      mutationCalled = true;
      return makeOrder({ status: "IN_PROGRESS" });
    },
  });

  await expectStatus(
    labService.updateOrderStatus(1, { status: "IN_PROGRESS" }, staff),
    409,
  );
  assert.equal(mutationCalled, false);
});

test("doctor-ordered paid order can be accepted", async () => {
  findOrder(makeOrder({ appointment_id: 11, payment_status: "PAID" }));
  let mutationCalled = false;
  patchRepository({
    updateOrderStatus: async () => {
      mutationCalled = true;
      return makeOrder({ status: "IN_PROGRESS", payment_status: "PAID" });
    },
  });

  const result = await labService.updateOrderStatus(
    1,
    { status: "IN_PROGRESS" },
    staff,
  );
  assert.equal(mutationCalled, true);
  assert.equal(result.status, "IN_PROGRESS");
});

test("patient self-booked unpaid order cannot be accepted", async () => {
  findOrder(
    makeOrder({
      appointment_id: null,
      doctor_id: null,
      lab_schedule_id: 1,
      lab_schedules: { id: 1, clinic_id: 1 },
    }),
  );
  let mutationCalled = false;
  patchRepository({
    updateOrderStatus: async () => {
      mutationCalled = true;
      return makeOrder({ status: "IN_PROGRESS" });
    },
  });

  await expectStatus(
    labService.updateOrderStatus(1, { status: "IN_PROGRESS" }, staff),
    409,
  );
  assert.equal(mutationCalled, false);
});

test("patient self-booked paid order can be accepted", async () => {
  findOrder(
    makeOrder({
      appointment_id: null,
      doctor_id: null,
      lab_schedule_id: 1,
      lab_schedules: { id: 1, clinic_id: 1 },
      payment_status: "PAID",
    }),
  );
  let mutationCalled = false;
  patchRepository({
    updateOrderStatus: async () => {
      mutationCalled = true;
      return makeOrder({
        status: "IN_PROGRESS",
        payment_status: "PAID",
        appointment_id: null,
        doctor_id: null,
        lab_schedule_id: 1,
      });
    },
  });

  const result = await labService.updateOrderStatus(
    1,
    { status: "IN_PROGRESS" },
    staff,
  );
  assert.equal(mutationCalled, true);
  assert.equal(result.status, "IN_PROGRESS");
});

test("result creation cannot start an unpaid order", async () => {
  findOrder(makeOrder());
  let mutationCalled = false;
  patchRepository({
    findTestById: async () => makeTest(),
    createOrUpdateResult: async () => {
      mutationCalled = true;
      return makeOrder({ status: "IN_PROGRESS" });
    },
  });

  await expectStatus(
    labService.createResult(1, { test_id: 201, result: "4.5" }, staff),
    409,
  );
  assert.equal(mutationCalled, false);
});

test("result creation can start a paid order", async () => {
  findOrder(makeOrder({ payment_status: "PAID" }));
  let mutationCalled = false;
  patchRepository({
    findTestById: async () => makeTest(),
    createOrUpdateResult: async () => {
      mutationCalled = true;
      return makeOrder({
        status: "IN_PROGRESS",
        payment_status: "PAID",
        lab_results: [makeResult({ result: "4.5" })],
      });
    },
  });

  const result = await labService.createResult(
    1,
    { test_id: 201, result: "4.5" },
    staff,
  );
  assert.equal(mutationCalled, true);
  assert.equal(result.status, "IN_PROGRESS");
});

test("result update cannot start an unpaid order", async () => {
  findOrder(makeOrder());
  let mutationCalled = false;
  patchRepository({
    updateResult: async () => {
      mutationCalled = true;
      return makeOrder({ status: "IN_PROGRESS" });
    },
  });

  await expectStatus(
    labService.updateResult(1, 101, { result: "4.5" }, staff),
    409,
  );
  assert.equal(mutationCalled, false);
});

test("result update can start a paid order", async () => {
  findOrder(makeOrder({ payment_status: "PAID" }));
  let mutationCalled = false;
  patchRepository({
    updateResult: async () => {
      mutationCalled = true;
      return makeOrder({
        status: "IN_PROGRESS",
        payment_status: "PAID",
        lab_results: [makeResult({ result: "4.5" })],
      });
    },
  });

  const result = await labService.updateResult(1, 101, { result: "4.5" }, staff);
  assert.equal(mutationCalled, true);
  assert.equal(result.status, "IN_PROGRESS");
});

test("attachment upload cannot start an unpaid order", async () => {
  findOrder(makeOrder());
  let mutationCalled = false;
  patchRepository({
    createAttachment: async () => {
      mutationCalled = true;
      return makeOrder({ status: "IN_PROGRESS" });
    },
  });

  await expectStatus(
    labService.addAttachment(1, attachmentFile(), staff),
    409,
  );
  assert.equal(mutationCalled, false);
});

test("attachment upload can start a paid order", async () => {
  findOrder(makeOrder({ payment_status: "PAID" }));
  let mutationCalled = false;
  patchRepository({
    createAttachment: async () => {
      mutationCalled = true;
      return makeOrder({
        status: "IN_PROGRESS",
        payment_status: "PAID",
        clinical_attachments: [
          {
            id: 9,
            lab_order_id: 1,
            kind: "DOCUMENT",
            original_name: "result.pdf",
            storage_path: "result.pdf",
            mime_type: "application/pdf",
            file_size: 1024,
            uploaded_by: 30,
            users: null,
            created_at: new Date(),
          },
        ],
      });
    },
  });

  const result = await labService.addAttachment(1, attachmentFile(), staff);
  assert.equal(mutationCalled, true);
  assert.equal(result.attachments.length, 1);
});

test("legacy result file upload cannot start an unpaid order", async () => {
  findOrder(makeOrder());
  let mutationCalled = false;
  patchRepository({
    replaceLegacyResultFile: async () => {
      mutationCalled = true;
      return makeOrder({ status: "IN_PROGRESS" });
    },
  });

  await expectStatus(
    labService.attachResultFile(1, attachmentFile(), staff),
    409,
  );
  assert.equal(mutationCalled, false);
});

test("legacy result file upload can start a paid order", async () => {
  findOrder(makeOrder({ payment_status: "PAID" }));
  let mutationCalled = false;
  patchRepository({
    replaceLegacyResultFile: async () => {
      mutationCalled = true;
      return makeOrder({
        status: "IN_PROGRESS",
        payment_status: "PAID",
        result_file_path: "result.pdf",
        result_file_name: "result.pdf",
        result_file_type: "application/pdf",
        result_file_size: 1024,
      });
    },
  });

  const result = await labService.attachResultFile(1, attachmentFile(), staff);
  assert.equal(mutationCalled, true);
  assert.equal(result.data.result_file.name, "result.pdf");
});

test("an unpaid order can still be cancelled", async () => {
  findOrder(makeOrder());
  let mutationCalled = false;
  patchRepository({
    updateOrderStatus: async (_id, status) => {
      mutationCalled = true;
      return makeOrder({ status });
    },
  });

  const result = await labService.updateOrderStatus(
    1,
    { status: "CANCELLED", cancellation_reason: "Không cần thực hiện" },
    staff,
  );
  assert.equal(mutationCalled, true);
  assert.equal(result.status, "CANCELLED");
});

test("an unpaid order cannot be completed", async () => {
  findOrder(
    makeOrder({
      status: "IN_PROGRESS",
      lab_results: [makeResult({ result: "4.5" })],
    }),
  );
  let mutationCalled = false;
  patchRepository({
    updateOrderStatus: async () => {
      mutationCalled = true;
      return makeOrder({ status: "COMPLETED" });
    },
  });

  await expectStatus(
    labService.updateOrderStatus(1, { status: "COMPLETED" }, staff),
    409,
  );
  assert.equal(mutationCalled, false);
});

// ---------------------------------------------------------------------------
// Completion criteria
// ---------------------------------------------------------------------------

test("incomplete LAB result cannot complete an order", async () => {
  findOrder(
    makeOrder({
      status: "IN_PROGRESS",
      payment_status: "PAID",
      lab_results: [makeResult()],
    }),
  );
  let mutationCalled = false;
  patchRepository({
    updateOrderStatus: async () => {
      mutationCalled = true;
      return makeOrder({ status: "COMPLETED", payment_status: "PAID" });
    },
  });

  await expectStatus(
    labService.updateOrderStatus(1, { status: "COMPLETED" }, staff),
    400,
  );
  assert.equal(mutationCalled, false);
});

test("complete LAB result can complete an order", async () => {
  findOrder(
    makeOrder({
      status: "IN_PROGRESS",
      payment_status: "PAID",
      lab_results: [makeResult({ result: "4.5" })],
    }),
  );
  let mutationCalled = false;
  patchRepository({
    updateOrderStatus: async (_id, status) => {
      mutationCalled = true;
      return makeOrder({
        status,
        payment_status: "PAID",
        lab_results: [makeResult({ result: "4.5" })],
      });
    },
  });

  const result = await labService.updateOrderStatus(
    1,
    { status: "COMPLETED" },
    staff,
  );
  assert.equal(mutationCalled, true);
  assert.equal(result.status, "COMPLETED");
});

test("one incomplete result blocks completion of the whole order", async () => {
  findOrder(
    makeOrder({
      status: "IN_PROGRESS",
      payment_status: "PAID",
      lab_results: [
        makeResult({ id: 101, test_id: 201, result: "4.5" }),
        makeResult({ id: 102, test_id: 202, result: null }),
      ],
    }),
  );
  let mutationCalled = false;
  patchRepository({
    updateOrderStatus: async () => {
      mutationCalled = true;
      return makeOrder({ status: "COMPLETED", payment_status: "PAID" });
    },
  });

  await expectStatus(
    labService.updateOrderStatus(1, { status: "COMPLETED" }, staff),
    400,
  );
  assert.equal(mutationCalled, false);
});

test("XRAY requires both findings and conclusion", async () => {
  const incomplete = makeOrder({
    service_type: "XRAY",
    status: "IN_PROGRESS",
    payment_status: "PAID",
    lab_results: [
      makeResult({
        service_name_snapshot: "X-ray",
        findings: null,
        conclusion: "Bình thường",
        lab_tests: makeTest(301, "XRAY"),
      }),
    ],
  });
  findOrder(incomplete);
  let mutationCalled = false;
  patchRepository({
    updateOrderStatus: async () => {
      mutationCalled = true;
      return makeOrder({ status: "COMPLETED", payment_status: "PAID" });
    },
  });

  await expectStatus(
    labService.updateOrderStatus(1, { status: "COMPLETED" }, staff),
    400,
  );
  assert.equal(mutationCalled, false);
});

test("ECG requires measurements and conclusion", async () => {
  const incomplete = makeOrder({
    service_type: "ECG",
    status: "IN_PROGRESS",
    payment_status: "PAID",
    lab_results: [
      makeResult({
        service_name_snapshot: "ECG",
        measurements: {},
        conclusion: "Nhịp xoang",
        lab_tests: makeTest(401, "ECG"),
      }),
    ],
  });
  findOrder(incomplete);
  let mutationCalled = false;
  patchRepository({
    updateOrderStatus: async () => {
      mutationCalled = true;
      return makeOrder({ status: "COMPLETED", payment_status: "PAID" });
    },
  });

  await expectStatus(
    labService.updateOrderStatus(1, { status: "COMPLETED" }, staff),
    400,
  );
  assert.equal(mutationCalled, false);
});

test("whitespace-only LAB result is incomplete", async () => {
  findOrder(
    makeOrder({
      status: "IN_PROGRESS",
      payment_status: "PAID",
      lab_results: [makeResult({ result: "   " })],
    }),
  );
  let mutationCalled = false;
  patchRepository({
    updateOrderStatus: async () => {
      mutationCalled = true;
      return makeOrder({ status: "COMPLETED", payment_status: "PAID" });
    },
  });

  await expectStatus(
    labService.updateOrderStatus(1, { status: "COMPLETED" }, staff),
    400,
  );
  assert.equal(mutationCalled, false);
});

test("empty measurements JSON is incomplete for LAB", async () => {
  findOrder(
    makeOrder({
      status: "IN_PROGRESS",
      payment_status: "PAID",
      lab_results: [makeResult({ result: null, measurements: {} })],
    }),
  );
  let mutationCalled = false;
  patchRepository({
    updateOrderStatus: async () => {
      mutationCalled = true;
      return makeOrder({ status: "COMPLETED", payment_status: "PAID" });
    },
  });

  await expectStatus(
    labService.updateOrderStatus(1, { status: "COMPLETED" }, staff),
    400,
  );
  assert.equal(mutationCalled, false);
});

test("note-only measurements are incomplete for LAB", async () => {
  findOrder(
    makeOrder({
      status: "IN_PROGRESS",
      payment_status: "PAID",
      lab_results: [
        makeResult({
          result: null,
          measurements: { note: "đã kiểm tra" },
        }),
      ],
    }),
  );
  let mutationCalled = false;
  patchRepository({
    updateOrderStatus: async () => {
      mutationCalled = true;
      return makeOrder({ status: "COMPLETED", payment_status: "PAID" });
    },
  });

  await expectStatus(
    labService.updateOrderStatus(1, { status: "COMPLETED" }, staff),
    400,
  );
  assert.equal(mutationCalled, false);
});
