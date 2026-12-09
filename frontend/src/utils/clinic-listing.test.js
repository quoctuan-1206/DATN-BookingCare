import test from "node:test";
import assert from "node:assert/strict";

import {
  buildClinicRatingMap,
  buildPageNumbers,
  filterClinics,
  getClinicRegion,
  getClinicType,
  normalizeText,
  sortClinics,
} from "./clinic-listing.js";

test("normalizeText removes Vietnamese diacritics", () => {
  assert.equal(normalizeText("  Bệnh viện Đa khoa  "), "benh vien da khoa");
  assert.equal(normalizeText("TP.HCM"), "tp.hcm");
});

test("getClinicRegion normalizes common city aliases", () => {
  assert.equal(
    getClinicRegion("Số 155B Trần Quốc Thảo, Quận 3, TP.HCM."),
    "TP. Hồ Chí Minh",
  );
  assert.equal(
    getClinicRegion("D6/8 Quốc Lộ 1, Huyện Bình Chánh, TP. Hồ Chí Minh"),
    "TP. Hồ Chí Minh",
  );
  assert.equal(getClinicRegion("Quận 1, TP.Hồ Chí Minh"), "TP. Hồ Chí Minh");
  assert.equal(getClinicRegion(""), "Chưa xác định");
});

test("getClinicType infers facility type from the real name", () => {
  assert.equal(getClinicType("Bệnh viện Việt Đức"), "hospital");
  assert.equal(getClinicType("Phòng khám Đa khoa Sài Gòn"), "clinic");
  assert.equal(getClinicType("Nha khoa Minh Anh"), "clinic");
  assert.equal(getClinicType("Việt Đức"), "other");
});

test("buildClinicRatingMap aggregates review-weighted doctor ratings", () => {
  const map = buildClinicRatingMap([
    {
      clinic_id: 9,
      rating: 5,
      review_count: 2,
    },
    {
      clinic_id: 9,
      rating: 4,
      review_count: 1,
    },
    {
      clinic_id: 10,
      rating: 0,
      review_count: 0,
    },
    {
      clinic_id: null,
      rating: 5,
      review_count: 1,
    },
  ]);

  assert.deepEqual(map.get(9), {
    rating: 4.7,
    review_count: 3,
  });
  assert.equal(map.has(10), false);
});

test("filterClinics applies search, region, type and rating together", () => {
  const clinics = [
    {
      id: 1,
      name: "Bệnh viện Việt Đức",
      address: "Quận 1, TP. Hồ Chí Minh",
      phone: "0111111111",
      rating: 4.6,
      review_count: 10,
    },
    {
      id: 2,
      name: "Phòng khám Nam Sài Gòn",
      address: "Huyện Bình Chánh, TP. Hồ Chí Minh",
      phone: "0333333333",
      rating: 4.2,
      review_count: 5,
    },
    {
      id: 3,
      name: "Việt Đức",
      address: "Quận Hoàn Kiếm, Hà Nội",
      phone: "0444444444",
      rating: 0,
      review_count: 0,
    },
  ];

  const result = filterClinics(clinics, {
    search: "sai gon",
    region: "TP. Hồ Chí Minh",
    type: "clinic",
    minRating: "4",
  });

  assert.deepEqual(
    result.map((clinic) => clinic.id),
    [2],
  );
});

test("sortClinics sorts names and keeps unrated facilities last", () => {
  const clinics = [
    { id: 1, name: "Việt Đức", rating: 0, review_count: 0 },
    { id: 2, name: "An Bình", rating: 4.2, review_count: 5 },
    { id: 3, name: "Bình Minh", rating: 4.8, review_count: 8 },
  ];

  assert.deepEqual(
    sortClinics(clinics, "name-asc").map((clinic) => clinic.id),
    [2, 3, 1],
  );
  assert.deepEqual(
    sortClinics(clinics, "rating-desc").map((clinic) => clinic.id),
    [3, 2, 1],
  );
  assert.deepEqual(
    sortClinics(clinics, "rating-asc").map((clinic) => clinic.id),
    [2, 3, 1],
  );
});

test("buildPageNumbers keeps a compact range around the current page", () => {
  assert.deepEqual(buildPageNumbers(1, 3), [1, 2, 3]);
  assert.deepEqual(buildPageNumbers(6, 12), [1, 5, 6, 7, 12]);
  assert.deepEqual(buildPageNumbers(12, 12), [1, 11, 12]);
});
