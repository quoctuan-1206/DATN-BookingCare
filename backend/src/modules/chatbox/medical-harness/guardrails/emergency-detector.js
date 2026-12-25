import { getMedicalHarnessBundle } from "../policy/policy-loader.js";
import { normalizeForMatching } from "../utils/text-normalizer.js";

export function detectEmergency(message, { bundle = getMedicalHarnessBundle() } = {}) {
  const normalized = normalizeForMatching(message);
  if (!normalized) {
    return { isEmergency: false, categories: [], labelsVi: [], firstAidVi: [] };
  }

  const matched = [];
  for (const category of bundle.emergency.categories) {
    if (category.regexes.some((regex) => regex.test(normalized))) {
      matched.push(category);
    }
  }

  if (matched.length === 0) {
    return { isEmergency: false, categories: [], labelsVi: [], firstAidVi: [] };
  }

  const firstAidSet = new Set();
  for (const cat of matched) {
    for (const step of cat.firstAidVi) {
      firstAidSet.add(step);
      if (firstAidSet.size >= 6) break;
    }
    if (firstAidSet.size >= 6) break;
  }

  return {
    isEmergency: true,
    categories: matched.map((c) => c.id),
    labelsVi: matched.map((c) => c.labelVi),
    firstAidVi: [...firstAidSet],
  };
}

export function buildEmergencyResponse(detection, { bundle = getMedicalHarnessBundle() } = {}) {
  const emergencyNumber = bundle.policy.emergency_number_vn || "115";
  const header = bundle.policy.emergency_header_vi || "CẢNH BÁO CẤP CỨU";
  const labels = detection?.labelsVi?.length
    ? detection.labelsVi.join("; ")
    : "Tình huống có thể đe dọa tính mạng";

  const lines = [
    `**${header}: ${labels}**`,
    "",
    `Hãy **gọi ngay ${emergencyNumber}** (hoặc số cấp cứu địa phương nếu bạn không ở Việt Nam) hoặc nhờ người bên cạnh đưa đến cơ sở y tế có cấp cứu gần nhất **ngay lập tức**.`,
    "",
    "Không chờ thêm câu hỏi từ trợ lý AI và không tự ý trì hoãn việc cấp cứu.",
  ];

  if (detection?.firstAidVi?.length) {
    lines.push("", "**Hướng dẫn an toàn tạm thời trong khi chờ hỗ trợ:**");
    for (const step of detection.firstAidVi) {
      lines.push(`- ${step}`);
    }
  }

  return lines.join("\n");
}
