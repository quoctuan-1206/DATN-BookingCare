import test from "node:test";
import assert from "node:assert/strict";

let homeDisplay = {};
try {
  homeDisplay = await import("./home-display.js");
} catch (error) {
  if (error.code !== "ERR_MODULE_NOT_FOUND") throw error;
}

function requireHelper(name) {
  assert.equal(typeof homeDisplay[name], "function", `${name} must be implemented`);
}

test("getHomeDoctorCardData omits placeholders and unverified fields", () => {
  requireHelper("getHomeDoctorCardData");
  assert.deepEqual(
    homeDisplay.getHomeDoctorCardData({
      id: 31,
      name: "BS. Trần An",
      image: "https://picsum.photos/300/300?doctor",
      specialty: "—",
      clinic: "Bệnh viện Thành phố",
      experience_years: 12,
      rating: 4.8,
      review_count: 24,
      is_verified: true,
      appointment_count: 900,
    }),
    {
      id: 31,
      name: "BS. Trần An",
      clinic: "Bệnh viện Thành phố",
      experienceYears: 12,
      rating: 4.8,
      reviewCount: 24,
    },
  );
});

test("getHomeDoctorCardData returns an empty object for missing records", () => {
  requireHelper("getHomeDoctorCardData");
  assert.deepEqual(homeDisplay.getHomeDoctorCardData(null), {});
  assert.deepEqual(
    homeDisplay.getHomeDoctorCardData({
      id: 4,
      name: "—",
      avatar: "",
      specialty: "",
      clinic: null,
      experience_years: 0,
      rating: 0,
      review_count: 0,
    }),
    { id: 4 },
  );
});

test("getPublicReviewItems retains only actual comments and preserves review fields", () => {
  requireHelper("getPublicReviewItems");
  assert.deepEqual(
    homeDisplay.getPublicReviewItems([
      {
        id: 5,
        patient_name: "Nguyễn An",
        doctor_name: "BS. Trần An",
        rating: 5,
        comment: "  Bác sĩ tư vấn rất tận tình.  ",
        created_at: "2026-10-10T00:00:00.000Z",
      },
      { id: 6, patient_name: "Bình", rating: 4, comment: "  " },
      { id: 7, patient_name: "Chi", rating: 5, comment: null },
    ]),
    [
      {
        id: 5,
        patient_name: "Nguyễn An",
        doctor_name: "BS. Trần An",
        rating: 5,
        comment: "Bác sĩ tư vấn rất tận tình.",
        created_at: "2026-10-10T00:00:00.000Z",
      },
    ],
  );
});

test("getSpecialtyCardLabel translates actual specialties and preserves unknown API names", () => {
  requireHelper("getSpecialtyCardLabel");
  assert.deepEqual(
    [
      "Thần Kinh",
      "Tiêu hóa",
      "Tim mạch",
      "Da liễu",
      "Xương khớp",
      "Tai Mũi Họng",
    ].map((name) => {
      const label = homeDisplay.getSpecialtyCardLabel(name);
      return { english: label.english, vietnamese: label.vietnamese };
    }),
    [
      { english: "Neurologist", vietnamese: "Thần Kinh" },
      { english: "Gastroenterologist", vietnamese: "Tiêu hóa" },
      { english: "Cardiologist", vietnamese: "Tim mạch" },
      { english: "Dermatologist", vietnamese: "Da liễu" },
      { english: "Orthopedist", vietnamese: "Xương khớp" },
      { english: "ENT Specialist", vietnamese: "Tai Mũi Họng" },
    ],
  );
  const unknown = homeDisplay.getSpecialtyCardLabel("Ung bướu");
  assert.equal(unknown.vietnamese, "Ung bướu");
  assert.ok(unknown.icon);
});

test("getGoogleMapsEmbedUrl prefers the API clinic address and rejects missing location data", () => {
  requireHelper("getGoogleMapsEmbedUrl");
  const addressQuery = encodeURIComponent(
    "12 Đường số 3, Thành phố Hồ Chí Minh",
  );
  assert.equal(
    homeDisplay.getGoogleMapsEmbedUrl({
      name: "Phòng khám An Tâm",
      address: "12 Đường số 3, Thành phố Hồ Chí Minh",
    }),
    `https://maps.google.com/maps?q=${addressQuery}&output=embed`,
  );
  assert.equal(
    homeDisplay.getGoogleMapsEmbedUrl({ name: "Phòng khám An Tâm" }),
    `https://maps.google.com/maps?q=${encodeURIComponent("Phòng khám An Tâm")}&output=embed`,
  );
  assert.equal(homeDisplay.getGoogleMapsEmbedUrl(null), null);
  assert.equal(homeDisplay.getGoogleMapsEmbedUrl({ name: "", address: "" }), null);
});
