/**
 * Pure helpers cho Clinical Service Catalog.
 * Không phụ thuộc React để có thể test bằng node:test.
 */

export function getDefaultBookingMode(serviceType) {
  return serviceType === "LAB" ? "SELF_BOOKING" : "DOCTOR_ORDER";
}

/**
 * Khi Admin đổi service_type trong form tạo mới, đồng bộ default booking_mode.
 * - Update (isEditing) hoặc Admin đã chủ động chọn (touched) → giữ nguyên.
 * - Create + chưa chọn → theo default của service_type.
 */
export function getBookingModeAfterServiceTypeChange({
  serviceType,
  currentBookingMode,
  isEditing = false,
  bookingModeTouched = false,
}) {
  if (isEditing || bookingModeTouched) return currentBookingMode;
  return getDefaultBookingMode(serviceType);
}

export function mapCatalogSort(sortBy) {
  if (sortBy === "price-asc") return "price_asc";
  if (sortBy === "price-desc") return "price_desc";
  if (sortBy === "name") return "name";
  return undefined;
}

export function buildCatalogQuery({
  page = 1,
  limit = 20,
  serviceType = "",
  bookingMode = "",
  isActive = "",
  search = "",
  sort = "",
} = {}) {
  const query = { page, limit };

  if (serviceType && serviceType !== "ALL") {
    query.service_type = serviceType;
  }
  if (bookingMode && bookingMode !== "ALL") {
    query.booking_mode = bookingMode;
  }
  if (isActive === "ACTIVE") {
    query.is_active = "true";
  } else if (isActive === "INACTIVE") {
    query.is_active = "false";
  } else if (typeof isActive === "boolean") {
    query.is_active = String(isActive);
  }

  const trimmedSearch = String(search || "").trim();
  if (trimmedSearch) query.search = trimmedSearch;

  const mappedSort = mapCatalogSort(sort);
  if (mappedSort) query.sort = mappedSort;

  return query;
}

export function normalizeCatalogPagination(
  pagination,
  { page = 1, limit = 20 } = {},
) {
  const total = Math.max(0, Number(pagination?.total || 0));
  const currentPage = Math.max(1, Number(pagination?.page || page));
  const pageSize = Math.max(1, Number(pagination?.limit || limit));
  const totalPages = Math.max(
    1,
    Number(
      pagination?.total_pages ??
        (total === 0 ? 1 : Math.ceil(total / pageSize)),
    ),
  );

  return {
    total,
    page: currentPage,
    limit: pageSize,
    totalPages,
  };
}
