import test from "node:test";
import assert from "node:assert/strict";
import {
  buildCatalogQuery,
  getBookingModeAfterServiceTypeChange,
  getDefaultBookingMode,
  mapCatalogSort,
  normalizeCatalogPagination,
} from "./clinical-catalog.js";

test("default booking mode follows service type", () => {
  assert.equal(getDefaultBookingMode("LAB"), "SELF_BOOKING");
  for (const serviceType of ["XRAY", "ULTRASOUND", "ENDOSCOPY", "ECG"]) {
    assert.equal(getDefaultBookingMode(serviceType), "DOCTOR_ORDER");
  }
});

test("create form updates default booking mode unless admin touched it", () => {
  assert.equal(
    getBookingModeAfterServiceTypeChange({
      serviceType: "LAB",
      currentBookingMode: "DOCTOR_ORDER",
      isEditing: false,
      bookingModeTouched: false,
    }),
    "SELF_BOOKING",
  );
  assert.equal(
    getBookingModeAfterServiceTypeChange({
      serviceType: "XRAY",
      currentBookingMode: "SELF_BOOKING",
      isEditing: false,
      bookingModeTouched: false,
    }),
    "DOCTOR_ORDER",
  );
});

test("touched or editing booking mode is never overwritten", () => {
  assert.equal(
    getBookingModeAfterServiceTypeChange({
      serviceType: "LAB",
      currentBookingMode: "DOCTOR_ORDER",
      isEditing: false,
      bookingModeTouched: true,
    }),
    "DOCTOR_ORDER",
  );
  assert.equal(
    getBookingModeAfterServiceTypeChange({
      serviceType: "XRAY",
      currentBookingMode: "SELF_BOOKING",
      isEditing: true,
      bookingModeTouched: false,
    }),
    "SELF_BOOKING",
  );
});

test("mapCatalogSort maps UI values to API values", () => {
  assert.equal(mapCatalogSort("price-asc"), "price_asc");
  assert.equal(mapCatalogSort("price-desc"), "price_desc");
  assert.equal(mapCatalogSort("name"), "name");
  assert.equal(mapCatalogSort("default"), undefined);
  assert.equal(mapCatalogSort(""), undefined);
});

test("buildCatalogQuery omits ALL filters and trims search", () => {
  assert.deepEqual(
    buildCatalogQuery({
      page: 2,
      limit: 9,
      serviceType: "ALL",
      bookingMode: "ALL",
      isActive: "ALL",
      search: "   ",
      sort: "default",
    }),
    { page: 2, limit: 9 },
  );
});

test("buildCatalogQuery maps filters for admin", () => {
  assert.deepEqual(
    buildCatalogQuery({
      page: 1,
      limit: 10,
      serviceType: "LAB",
      bookingMode: "SELF_BOOKING",
      isActive: "ACTIVE",
      search: "  máu  ",
      sort: "price-asc",
    }),
    {
      page: 1,
      limit: 10,
      service_type: "LAB",
      booking_mode: "SELF_BOOKING",
      is_active: "true",
      search: "máu",
      sort: "price_asc",
    },
  );
});

test("buildCatalogQuery maps inactive and public self-booking", () => {
  assert.deepEqual(
    buildCatalogQuery({
      page: 1,
      limit: 9,
      serviceType: "XRAY",
      bookingMode: "SELF_BOOKING",
      isActive: "INACTIVE",
    }),
    {
      page: 1,
      limit: 9,
      service_type: "XRAY",
      booking_mode: "SELF_BOOKING",
      is_active: "false",
    },
  );
});

test("normalizeCatalogPagination handles totals and fallbacks", () => {
  assert.deepEqual(
    normalizeCatalogPagination(
      { total: 21, page: 2, limit: 10, total_pages: 3 },
      { page: 1, limit: 10 },
    ),
    { total: 21, page: 2, limit: 10, totalPages: 3 },
  );
  assert.deepEqual(
    normalizeCatalogPagination(
      { total: 0 },
      { page: 4, limit: 9 },
    ),
    { total: 0, page: 4, limit: 9, totalPages: 1 },
  );
  assert.deepEqual(
    normalizeCatalogPagination(null, { page: 2, limit: 5 }),
    { total: 0, page: 2, limit: 5, totalPages: 1 },
  );
});
