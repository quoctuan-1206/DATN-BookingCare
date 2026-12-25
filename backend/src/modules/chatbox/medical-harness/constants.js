export const MedicalIntent = Object.freeze({
  IN_SCOPE: "IN_SCOPE",
  EMERGENCY: "EMERGENCY",
  OUT_OF_SCOPE: "OUT_OF_SCOPE",
  PROMPT_INJECTION: "PROMPT_INJECTION",
  DATA_EXFIL: "DATA_EXFIL",
  AMBIGUOUS: "AMBIGUOUS",
});

export const MEDICAL_INTENTS = Object.freeze(Object.values(MedicalIntent));

export const MedicalConversationState = Object.freeze({
  INITIAL: "INITIAL",
  COLLECTING_SYMPTOMS: "COLLECTING_SYMPTOMS",
  CLARIFYING: "CLARIFYING",
  ASSESSING_RISK: "ASSESSING_RISK",
  PROVIDING_GUIDANCE: "PROVIDING_GUIDANCE",
  COMPLETED: "COMPLETED",
  EMERGENCY: "EMERGENCY",
});

export const MEDICAL_CONVERSATION_STATES = Object.freeze(Object.values(MedicalConversationState));

export const MedicalRiskLevel = Object.freeze({
  EMERGENCY: "EMERGENCY",
  URGENT: "URGENT",
  NON_URGENT: "NON_URGENT",
  SELF_CARE_INFORMATION: "SELF_CARE_INFORMATION",
  INSUFFICIENT_INFORMATION: "INSUFFICIENT_INFORMATION",
});

export const MEDICAL_RISK_LEVELS = Object.freeze(Object.values(MedicalRiskLevel));

export const TrustZone = Object.freeze({
  SYSTEM: "SYSTEM",
  USER: "USER",
  CONTEXT: "CONTEXT",
});

export const ToolPermission = Object.freeze({
  READ_ONLY: "READ_ONLY",
  REQUIRE_APPROVAL: "REQUIRE_APPROVAL",
});

export const AuditStatus = Object.freeze({
  SUCCESS: "SUCCESS",
  BLOCKED: "BLOCKED",
  EMERGENCY: "EMERGENCY",
  FALLBACK: "FALLBACK",
  ERROR: "ERROR",
  RATE_LIMITED: "RATE_LIMITED",
});

export const DEFAULT_DISCLAIMER_VI =
  "Thông tin chỉ mang tính tham khảo, không thay thế việc thăm khám và chẩn đoán trực tiếp từ bác sĩ.";

export const SYMPTOM_SLOT_KEYS = Object.freeze([
  "chief_complaint",
  "onset_time",
  "onset_pattern",
  "duration",
  "severity",
  "location",
  "characteristics",
  "associated_symptoms",
  "aggravating_factors",
  "relieving_factors",
  "medical_history",
  "current_medications",
  "allergies",
  "age_group",
  "pregnancy_status",
  "risk_factors",
]);
