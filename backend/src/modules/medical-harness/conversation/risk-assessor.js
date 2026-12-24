import { MedicalRiskLevel } from "../constants.js";

/**
 * Layer 4d — Deterministic conservative medical triage engine.
 * Never relies solely on LLM-generated risk labels or a single numeric score to rule out risk.
 */
export function assessMedicalRisk({
  isEmergency = false,
  symptomState = null,
  followupNeeded = false,
}) {
  // 1. Absolute deterministic emergency override.
  if (isEmergency) {
    return {
      riskLevel: MedicalRiskLevel.EMERGENCY,
      rationaleVi: "Phát hiện dấu hiệu cảnh báo đe dọa tính mạng — cần gọi 115 ngay lập tức.",
      requiresImmediateAction: true,
    };
  }

  const redFlags = symptomState?.red_flags || [];
  const severity = symptomState?.severity;
  const riskFactors = symptomState?.risk_factors || [];
  const symptoms = symptomState?.symptoms || [];

  // 2. Urgent triggers (same-day clinical evaluation recommended).
  if (
    redFlags.length > 0
    || (typeof severity === "number" && severity >= 8)
    || (riskFactors.some((f) => f.includes("mang thai") || f.includes("dưới 2 tuổi") || f.includes("cao tuổi"))
      && symptoms.some((s) => s.includes("sốt") || s.includes("đau bụng") || s.includes("đau đầu")))
  ) {
    return {
      riskLevel: MedicalRiskLevel.URGENT,
      rationaleVi: "Có dấu hiệu cảnh báo hoặc yếu tố nguy cơ cần được bác sĩ đánh giá sớm trong ngày.",
      requiresImmediateAction: false,
    };
  }

  // 3. Insufficient information when chief complaint or critical context is still missing.
  const hasOnset = Boolean(symptomState?.onset?.time || symptomState?.duration);
  const hasSeverity = severity !== null && severity !== undefined;
  if (!symptomState?.chief_complaint || (!hasOnset && !hasSeverity) || (followupNeeded && symptoms.length <= 2 && !hasSeverity)) {
    return {
      riskLevel: MedicalRiskLevel.INSUFFICIENT_INFORMATION,
      rationaleVi: "Chưa đủ thông tin để đánh giá đầy đủ mức độ nguy cơ; cần hỏi thêm vài chi tiết làm rõ.",
      requiresImmediateAction: false,
    };
  }

  // 4. Non-urgent scheduled evaluation for moderate or persistent symptoms.
  if (
    (typeof severity === "number" && severity >= 4)
    || symptoms.some((s) => ["đau nửa đầu", "chóng mặt", "tiểu buốt", "đau lưng", "đau khớp", "đau mắt", "ù tai"].includes(s))
  ) {
    return {
      riskLevel: MedicalRiskLevel.NON_URGENT,
      rationaleVi: "Chưa ghi nhận dấu hiệu cấp cứu từ thông tin hiện có, nhưng nên đặt lịch khám chuyên khoa để bác sĩ thăm khám.",
      requiresImmediateAction: false,
    };
  }

  // 5. Low-risk self-care information when symptoms are clearly mild and no red flags exist.
  return {
    riskLevel: MedicalRiskLevel.SELF_CARE_INFORMATION,
    rationaleVi: "Triệu chứng mô tả hiện ở mức nhẹ, chưa thấy dấu hiệu cảnh báo đỏ; có thể theo dõi tại nhà và đi khám nếu nặng hơn.",
    requiresImmediateAction: false,
  };
}

export function escalateRiskLevel(deterministicLevel, candidateLevel) {
  const rank = {
    [MedicalRiskLevel.EMERGENCY]: 5,
    [MedicalRiskLevel.URGENT]: 4,
    [MedicalRiskLevel.INSUFFICIENT_INFORMATION]: 3,
    [MedicalRiskLevel.NON_URGENT]: 2,
    [MedicalRiskLevel.SELF_CARE_INFORMATION]: 1,
  };
  if (!candidateLevel || !rank[candidateLevel]) return deterministicLevel;
  // LLM or secondary logic may ONLY escalate risk, NEVER downgrade deterministic safety level.
  return rank[candidateLevel] > rank[deterministicLevel] ? candidateLevel : deterministicLevel;
}
