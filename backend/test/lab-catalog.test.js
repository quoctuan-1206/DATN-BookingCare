import test, { afterEach, beforeEach } from "node:test";
import assert from "node:assert/strict";
import labService from "../src/services/lab.service.js";
import labRepository from "../src/repositories/lab.repository.js";
import labController from "../src/controllers/lab.controller.js";
import prisma from "../src/config/prisma.js";

const REPO_METHODS = [
  "findServices",
  "findTests",
  "findTestById",
  "createTest",
  "updateTest",
  "countResultUsesByTestId",
];
const originalRepo = {};
const originalGetServices = labService.getServices;
const originalTransaction = prisma.$transaction;
const originalCount = prisma.lab_tests.count;
const originalFindMany = prisma.lab_tests.findMany;

beforeEach(() => {
  for (const method of REPO_METHODS) originalRepo[method] = labRepository[method];
});

afterEach(() => {
  for (const method of REPO_METHODS) labRepository[method] = originalRepo[method];
  labService.getServices = originalGetServices;
  prisma.$transaction = originalTransaction;
  prisma.lab_tests.count = originalCount;
  prisma.lab_tests.findMany = originalFindMany;
});

function makeService(overrides = {}) {
  return {
    id: 1,
    service_type: "LAB",
    booking_mode: "SELF_BOOKING",
    name: "CBC",
    price: 100000,
    is_active: true,
    estimated_duration_minutes: 15,
    ...overrides,
  };
}

function captureRepository() {
  const captured = {};
  labRepository.findServices = async (where, query) => {
    captured.where = where;
    captured.query = query;
    return {
      total: 12,
      services: [makeService()],
      page: query.page,
      limit: query.limit,
    };
  };
  return captured;
}

// ---------------------------------------------------------------------------
// Admin list / filters / pagination
// ---------------------------------------------------------------------------

test("CAT-B01/B02/B03/B04/B05: getServices passes filters and pagination", async () => {
  const captured = captureRepository();

  const result = await labService.getServices({
    page: 2,
    limit: 5,
    service_type: "LAB",
    booking_mode: "SELF_BOOKING",
    is_active: true,
    search: "abc",
    sort: "price_asc",
  });

  assert.deepEqual(captured.where, {
    name: { contains: "abc", mode: "insensitive" },
    is_active: true,
    booking_mode: "SELF_BOOKING",
    service_type: "LAB",
  });
  assert.equal(captured.query.page, 2);
  assert.equal(captured.query.limit, 5);
  assert.equal(captured.query.sort, "price_asc");
  assert.equal(result.total, 12);
  assert.equal(result.total_pages, 3);
  assert.equal(result.data.length, 1);
  assert.equal(result.data[0].booking_mode_label, "Bệnh nhân được tự đặt");
});

test("getServices omits undefined filters", async () => {
  const captured = captureRepository();
  await labService.getServices({ page: 1, limit: 20 });
  assert.deepEqual(captured.where, {});
});

test("CAT-B02: repository findServices applies page/limit/sort", async () => {
  let capturedWhere = null;
  let capturedArgs = null;
  prisma.$transaction = async (operations) => Promise.all(operations);
  prisma.lab_tests.count = async ({ where }) => {
    capturedWhere = where;
    return 12;
  };
  prisma.lab_tests.findMany = async (args) => {
    capturedArgs = args;
    return [makeService()];
  };

  const result = await labRepository.findServices(
    { service_type: "LAB" },
    { page: 2, limit: 5, sort: "price_desc" },
  );

  assert.deepEqual(capturedWhere, { service_type: "LAB" });
  assert.equal(capturedArgs.skip, 5);
  assert.equal(capturedArgs.take, 5);
  assert.deepEqual(capturedArgs.orderBy, [{ price: "desc" }, { name: "asc" }]);
  assert.equal(result.total, 12);
  assert.equal(result.page, 2);
  assert.equal(result.limit, 5);
  assert.equal(result.services.length, 1);
});

// ---------------------------------------------------------------------------
// Public catalog enforcement
// ---------------------------------------------------------------------------

test("CAT-B06/B07: public catalog forces active + SELF_BOOKING at backend", async () => {
  let capturedQuery = null;
  labService.getServices = async (query) => {
    capturedQuery = query;
    return {
      total: 1,
      page: 1,
      limit: 9,
      total_pages: 1,
      data: [makeService()],
    };
  };

  const response = {
    payload: null,
    json(payload) {
      this.payload = payload;
      return this;
    },
  };
  const next = (error) => {
    throw error;
  };

  await labController.getPublicServices(
    {
      query: {
        page: "1",
        limit: "9",
        is_active: "false",
        booking_mode: "DOCTOR_ORDER",
        service_type: "LAB",
      },
    },
    response,
    next,
  );

  assert.equal(capturedQuery.is_active, true);
  assert.equal(capturedQuery.booking_mode, "SELF_BOOKING");
  assert.equal(capturedQuery.service_type, "LAB");
  assert.equal(capturedQuery.page, 1);
  assert.equal(capturedQuery.limit, 9);
  assert.equal(response.payload.pagination.total, 1);
  assert.equal(response.payload.data.length, 1);
});

test("CAT-B01: admin catalog controller returns pagination and parsed filters", async () => {
  let capturedQuery = null;
  labService.getServices = async (query) => {
    capturedQuery = query;
    return {
      total: 12,
      page: 2,
      limit: 5,
      total_pages: 3,
      data: [makeService()],
    };
  };

  const response = {
    payload: null,
    json(payload) {
      this.payload = payload;
      return this;
    },
  };
  const next = (error) => {
    throw error;
  };

  await labController.getServices(
    {
      query: {
        page: "2",
        limit: "5",
        service_type: "LAB",
        booking_mode: "SELF_BOOKING",
        is_active: "true",
        search: "abc",
      },
    },
    response,
    next,
  );

  assert.equal(capturedQuery.page, 2);
  assert.equal(capturedQuery.limit, 5);
  assert.equal(capturedQuery.service_type, "LAB");
  assert.equal(capturedQuery.booking_mode, "SELF_BOOKING");
  assert.equal(capturedQuery.is_active, true);
  assert.equal(capturedQuery.search, "abc");
  assert.deepEqual(response.payload.pagination, {
    total: 12,
    page: 2,
    limit: 5,
    total_pages: 3,
  });
  assert.equal(response.payload.data.length, 1);
});

test("CAT-B08: public detail rejects inactive service", async () => {
  labRepository.findTestById = async () => makeService({ is_active: false });
  await assert.rejects(
    () => labService.getTestById(1, true),
    (error) => error.statusCode === 404,
  );
});

test("CAT-B08: public detail returns active service", async () => {
  labRepository.findTestById = async () => makeService();
  const result = await labService.getTestById(1, true);
  assert.equal(result.id, 1);
  assert.equal(result.is_active, true);
});

// ---------------------------------------------------------------------------
// Booking mode defaults
// ---------------------------------------------------------------------------

test("CAT-B09: LAB without booking_mode defaults to SELF_BOOKING", async () => {
  let captured = null;
  labRepository.createTest = async (data) => {
    captured = data;
    return makeService({ ...data, id: 10 });
  };

  const created = await labService.createService({
    service_type: "LAB",
    name: "CBC",
    price: 100000,
  });

  assert.equal(captured.booking_mode, "SELF_BOOKING");
  assert.equal(created.booking_mode, "SELF_BOOKING");
});

test("CAT-B10: XRAY without booking_mode defaults to DOCTOR_ORDER", async () => {
  let captured = null;
  labRepository.createTest = async (data) => {
    captured = data;
    return makeService({ ...data, id: 11, booking_mode: "DOCTOR_ORDER" });
  };

  const created = await labService.createService({
    service_type: "XRAY",
    name: "X-ray",
    price: 200000,
  });

  assert.equal(captured.booking_mode, "DOCTOR_ORDER");
  assert.equal(created.booking_mode, "DOCTOR_ORDER");
});

test("CAT-B11: explicit booking_mode is preserved", async () => {
  let captured = null;
  labRepository.createTest = async (data) => {
    captured = data;
    return makeService({ ...data, id: 12 });
  };

  await labService.createService({
    service_type: "LAB",
    booking_mode: "DOCTOR_ORDER",
    name: "Doctor-ordered lab",
    price: 100000,
  });

  assert.equal(captured.booking_mode, "DOCTOR_ORDER");
});

// ---------------------------------------------------------------------------
// Update guard
// ---------------------------------------------------------------------------

test("CAT-B12: cannot change service_type when service is already used", async () => {
  labRepository.findTestById = async () => makeService({ service_type: "LAB" });
  labRepository.countResultUsesByTestId = async () => 2;
  labRepository.updateTest = async () => {
    throw new Error("should not update");
  };

  await assert.rejects(
    () =>
      labService.updateService(1, {
        service_type: "XRAY",
      }),
    (error) => error.statusCode === 409,
  );
});

test("CAT-B12: can change service_type when service is unused", async () => {
  let updatedData = null;
  labRepository.findTestById = async () => makeService({ service_type: "LAB" });
  labRepository.countResultUsesByTestId = async () => 0;
  labRepository.updateTest = async (_id, data) => {
    updatedData = data;
    return makeService({ ...data, service_type: "XRAY", booking_mode: "DOCTOR_ORDER" });
  };

  const updated = await labService.updateService(1, { service_type: "XRAY" });
  assert.equal(updatedData.service_type, "XRAY");
  assert.equal(updated.service_type, "XRAY");
});
