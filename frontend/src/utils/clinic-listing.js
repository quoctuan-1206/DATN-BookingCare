/**
 * Pure helpers for the public clinic directory.
 *
 * The clinic API does not expose a facility type, city or rating field. These
 * helpers derive display/filter values from real API data only:
 * - region: the last address segment (province/city), with common aliases
 * - type: a label inferred from the facility name
 * - rating: weighted average of the facility's primary doctors' reviews
 */

const PROVINCE_ALIASES = [
  {
    label: "TP. Hồ Chí Minh",
    patterns: ["ho chi minh", "hcm", "tphcm", "tp hcm", "sai gon"],
  },
  { label: "Hà Nội", patterns: ["ha noi"] },
  { label: "Đà Nẵng", patterns: ["da nang"] },
  { label: "Cần Thơ", patterns: ["can tho"] },
  { label: "Hải Phòng", patterns: ["hai phong"] },
  { label: "Bình Dương", patterns: ["binh duong"] },
  { label: "Đồng Nai", patterns: ["dong nai"] },
  { label: "Khánh Hòa", patterns: ["khanh hoa"] },
  { label: "Thừa Thiên Huế", patterns: ["thua thien hue"] },
];

export const CLINIC_TYPES = {
  hospital: "Bệnh viện",
  clinic: "Phòng khám",
  other: "Cơ sở khác",
};

export const CLINIC_TYPE_OPTIONS = [
  { value: "", label: "Tất cả loại cơ sở" },
  { value: "hospital", label: CLINIC_TYPES.hospital },
  { value: "clinic", label: CLINIC_TYPES.clinic },
  { value: "other", label: CLINIC_TYPES.other },
];

export const CLINIC_RATING_OPTIONS = [
  { value: "", label: "Tất cả đánh giá" },
  { value: "3", label: "Từ 3 sao trở lên" },
  { value: "4", label: "Từ 4 sao trở lên" },
  { value: "4.5", label: "Từ 4.5 sao trở lên" },
];

export const CLINIC_SORT_OPTIONS = [
  { value: "default", label: "Mặc định" },
  { value: "name-asc", label: "Tên A–Z" },
  { value: "rating-desc", label: "Đánh giá cao nhất" },
  { value: "rating-asc", label: "Đánh giá thấp nhất" },
];

/** Lowercase and strip Vietnamese diacritics for forgiving comparisons. */
export function normalizeText(value = "") {
  return String(value)
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .replace(/đ/g, "d")
    .replace(/Đ/g, "D")
    .toLowerCase()
    .replace(/\s+/g, " ")
    .trim();
}

/** Derive a province/city label from the last address segment. */
export function getClinicRegion(address = "") {
  const source = String(address || "").trim();
  if (!source) return "Chưa xác định";

  const segments = source
    .split(",")
    .map((part) => part.trim())
    .filter(Boolean);
  const last = segments[segments.length - 1] || source;
  const clean = last.replace(/[.\s]+$/g, "").trim();
  const normalized = normalizeText(clean);

  const alias = PROVINCE_ALIASES.find((province) =>
    province.patterns.some((pattern) => normalized.includes(pattern)),
  );
  if (alias) return alias.label;

  const stripped = clean.replace(
    /^(tỉnh|thành phố|tp\.?|t\.?p\.?)\s*/i,
    "",
  );
  return stripped || "Chưa xác định";
}

/** Infer a facility type from its name without inventing new data. */
export function getClinicType(name = "") {
  const normalized = normalizeText(name);

  if (
    normalized.includes("benh vien") ||
    normalized.includes("hospital") ||
    /(^|\s)bv(\s|$)/.test(normalized)
  ) {
    return "hospital";
  }

  if (
    normalized.includes("phong kham") ||
    normalized.includes("phong mach") ||
    normalized.includes("nha khoa") ||
    normalized.includes("tham my") ||
    normalized.includes("clinic")
  ) {
    return "clinic";
  }

  return "other";
}

/**
 * Aggregate real doctor ratings per primary clinic.
 * Reviews belong to doctors, so a facility score is the review-weighted
 * average of the doctors whose primary workplace is that facility.
 */
export function buildClinicRatingMap(doctors = []) {
  const totals = new Map();

  for (const doctor of doctors) {
    const reviewCount = Number(doctor?.review_count) || 0;
    const rating = Number(doctor?.rating) || 0;
    const clinicId = Number(doctor?.clinic_id);

    if (!reviewCount || rating <= 0 || !clinicId) continue;

    const current = totals.get(clinicId) || {
      ratingTotal: 0,
      reviewTotal: 0,
    };
    current.ratingTotal += rating * reviewCount;
    current.reviewTotal += reviewCount;
    totals.set(clinicId, current);
  }

  const result = new Map();
  for (const [clinicId, value] of totals) {
    result.set(clinicId, {
      rating: Math.round((value.ratingTotal / value.reviewTotal) * 10) / 10,
      review_count: value.reviewTotal,
    });
  }
  return result;
}

/** Apply search, region, type and minimum-rating filters together. */
export function filterClinics(clinics = [], filters = {}) {
  const keyword = normalizeText(filters.search);
  const minRating = Number(filters.minRating) || 0;

  return clinics.filter((clinic) => {
    if (keyword) {
      const haystack = normalizeText(
        [clinic.name, clinic.address, clinic.phone, clinic.email]
          .filter(Boolean)
          .join(" "),
      );
      if (!haystack.includes(keyword)) return false;
    }

    if (
      filters.region &&
      getClinicRegion(clinic.address) !== filters.region
    ) {
      return false;
    }

    if (filters.type && getClinicType(clinic.name) !== filters.type) {
      return false;
    }

    if (minRating) {
      const hasRating =
        Number(clinic.review_count) > 0 && Number(clinic.rating) >= minRating;
      if (!hasRating) return false;
    }

    return true;
  });
}

/** Sort a copy of the list. Unrated facilities always come last. */
export function sortClinics(clinics = [], sort = "default") {
  const list = [...clinics];

  if (sort === "name-asc") {
    return list.sort((a, b) =>
      String(a.name || "").localeCompare(String(b.name || ""), "vi", {
        sensitivity: "base",
      }),
    );
  }

  if (sort === "rating-desc" || sort === "rating-asc") {
    return list.sort((a, b) => {
      const aRated = Number(a.review_count) > 0 ? Number(a.rating) : null;
      const bRated = Number(b.review_count) > 0 ? Number(b.rating) : null;

      if (aRated === null && bRated === null) return 0;
      if (aRated === null) return 1;
      if (bRated === null) return -1;

      return sort === "rating-desc" ? bRated - aRated : aRated - bRated;
    });
  }

  return list;
}

/** Build a compact, accessible page-number sequence. */
export function buildPageNumbers(currentPage, totalPages) {
  if (totalPages <= 7) {
    return Array.from({ length: totalPages }, (_, index) => index + 1);
  }

  const pages = new Set([
    1,
    totalPages,
    currentPage,
    currentPage - 1,
    currentPage + 1,
  ]);

  return [...pages]
    .filter((page) => page >= 1 && page <= totalPages)
    .sort((a, b) => a - b);
}
