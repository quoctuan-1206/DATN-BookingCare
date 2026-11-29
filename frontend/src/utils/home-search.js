const DATE_PATTERN = /^\d{4}-\d{2}-\d{2}$/;
const TIME_PATTERN = /^([01]\d|2[0-3]):([0-5]\d)$/;

function isValidDate(value) {
  if (!DATE_PATTERN.test(String(value || ""))) return false;
  const [year, month, day] = value.split("-").map(Number);
  const date = new Date(Date.UTC(year, month - 1, day));
  return (
    date.getUTCFullYear() === year &&
    date.getUTCMonth() === month - 1 &&
    date.getUTCDate() === day
  );
}

function readParam(params, key) {
  if (params && typeof params.get === "function") {
    return params.get(key) || "";
  }
  return params?.[key] || "";
}

function normalizeTime(value) {
  const text = String(value || "").trim();
  return text.slice(0, 5);
}

export function buildDoctorSearchParams({
  search,
  clinicId,
  workDate,
  time,
  minDate,
} = {}) {
  const params = new URLSearchParams();
  const query = String(search || "").trim();
  const clinic = Number(clinicId);
  const preferredTime = String(time || "").trim();

  if (query) params.set("search", query);
  if (Number.isInteger(clinic) && clinic > 0) {
    params.set("clinic_id", String(clinic));
  }
  if (
    isValidDate(workDate) &&
    (!isValidDate(minDate) || workDate >= minDate)
  ) {
    params.set("work_date", workDate);
  }
  if (TIME_PATTERN.test(preferredTime)) {
    params.set("time", preferredTime);
  }

  return params;
}

export function readDoctorSearchParams(params) {
  const search = String(readParam(params, "search")).trim();
  const specialtyId =
    readParam(params, "specialty_id") || readParam(params, "specialty");

  return {
    search,
    specialtyId: String(specialtyId || ""),
    clinicId: String(readParam(params, "clinic_id") || ""),
    workDate: String(readParam(params, "work_date") || ""),
    time: String(readParam(params, "time") || ""),
  };
}

export function getAvailableDoctorIds(schedules, preferredTime = "") {
  if (!Array.isArray(schedules)) return new Set();

  const requestedTime = normalizeTime(preferredTime);
  const doctorIds = new Set();
  schedules.forEach((schedule) => {
    const doctorId = Number(schedule?.doctor_id);
    const startTime = normalizeTime(schedule?.start_time);
    if (
      !Number.isInteger(doctorId) ||
      doctorId <= 0 ||
      schedule?.available !== true ||
      (requestedTime && startTime < requestedTime)
    ) {
      return;
    }
    doctorIds.add(doctorId);
  });

  return doctorIds;
}

export function filterDoctorsBySchedule(doctors, schedules, preferredTime = "") {
  if (!Array.isArray(doctors) || !doctors.length) return [];
  const availableDoctorIds = getAvailableDoctorIds(schedules, preferredTime);
  return doctors.filter((doctor) => availableDoctorIds.has(Number(doctor.id)));
}
