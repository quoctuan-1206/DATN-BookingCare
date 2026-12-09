import {
  Activity,
  Bone,
  Brain,
  Ear,
  HeartPulse,
  Stethoscope,
} from "lucide-react";

function hasDisplayValue(value) {
  return (
    value != null &&
    String(value).trim() !== "" &&
    String(value).trim() !== "—"
  );
}

export function getHomeDoctorCardData(doctor) {
  if (!doctor || typeof doctor !== "object") return {};

  const card = {};
  if (doctor.id != null) card.id = doctor.id;
  if (hasDisplayValue(doctor.name)) card.name = String(doctor.name).trim();

  const image = doctor.avatar || doctor.image;
  if (hasDisplayValue(image) && !/picsum\.photos/i.test(String(image))) {
    card.image = image;
  }

  if (hasDisplayValue(doctor.specialty)) {
    card.specialty = String(doctor.specialty).trim();
  }
  if (hasDisplayValue(doctor.clinic)) {
    card.clinic = String(doctor.clinic).trim();
  }

  const experienceYears = Number(doctor.experience_years);
  if (Number.isFinite(experienceYears) && experienceYears > 0) {
    card.experienceYears = experienceYears;
  }

  const rating = Number(doctor.rating);
  const reviewCount = Number(doctor.review_count);
  if (Number.isFinite(rating) && rating > 0 && reviewCount > 0) {
    card.rating = rating;
    card.reviewCount = reviewCount;
  }

  return card;
}

export function getPublicReviewItems(reviews) {
  if (!Array.isArray(reviews)) return [];
  return reviews
    .filter((review) => hasDisplayValue(review?.comment))
    .map((review) => ({
      ...review,
      comment: String(review.comment).trim(),
    }));
}

const SPECIALTY_DISPLAY = new Map([
  ["thần kinh", { english: "Neurologist", icon: Brain }],
  ["tiêu hóa", { english: "Gastroenterologist", icon: Activity }],
  ["tim mạch", { english: "Cardiologist", icon: HeartPulse }],
  ["da liễu", { english: "Dermatologist", icon: Activity }],
  ["xương khớp", { english: "Orthopedist", icon: Bone }],
  ["tai mũi họng", { english: "ENT Specialist", icon: Ear }],
]);

export function getSpecialtyCardLabel(name) {
  const vietnamese = String(name || "").trim();
  const match = SPECIALTY_DISPLAY.get(vietnamese.toLocaleLowerCase("vi-VN"));

  return {
    english: match?.english || "",
    vietnamese,
    icon: match?.icon || Stethoscope,
  };
}

export function getGoogleMapsEmbedUrl(clinic) {
  if (!clinic || typeof clinic !== "object") return null;
  const name = hasDisplayValue(clinic.name) ? String(clinic.name).trim() : "";
  const addressValue = clinic.address_full || clinic.address;
  const address = hasDisplayValue(addressValue)
    ? String(addressValue).trim()
    : "";
  // Address geocodes more reliably than a facility name in Google Maps.
  const query = address || name;

  if (!query) return null;

  return `https://maps.google.com/maps?q=${encodeURIComponent(query)}&output=embed`;
}
