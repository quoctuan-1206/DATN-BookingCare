export const APPOINTMENT_STATUS_TONE = Object.freeze({
  PENDING: "warning",
  WAITING: "warning",
  CONFIRMED: "info",
  CHECKED_IN: "sky",
  CALLED: "violet",
  IN_PROGRESS: "info",
  COMPLETED: "success",
  CANCELLED: "danger",
  NO_SHOW: "danger",
  EXAMINING: "info",
});

export const PORTAL_TONES = Object.freeze([
  "warning",
  "info",
  "sky",
  "violet",
  "success",
  "danger",
  "neutral",
]);

const TONE_ALIASES = Object.freeze({
  pending: "warning",
  progress: "info",
  in_progress: "info",
  completed: "success",
  cancelled: "danger",
  canceled: "danger",
  paused: "warning",
  available: "success",
  full: "danger",
  active: "success",
  inactive: "neutral",
});

export function getAppointmentTone(status) {
  return APPOINTMENT_STATUS_TONE[status] || "neutral";
}

export function resolveTone(tone) {
  if (!tone) return "neutral";
  if (PORTAL_TONES.includes(tone)) return tone;
  return TONE_ALIASES[String(tone).toLowerCase()] || "neutral";
}
