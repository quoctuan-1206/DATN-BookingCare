import { MedicalRiskLevel } from "../constants.js";
import { getMedicalHarnessBundle } from "../policy/policy-loader.js";
import { foldVietnameseText, stripModelThinkingArtifacts } from "../utils/text-normalizer.js";

const SECRET_LEAK_PATTERNS = [
  { reason: "api_key_leak", regex: /\b(AIza[0-9A-Za-z\-_]{20,}|sk-[A-Za-z0-9\-_]{16,}|gh[pousr]_[A-Za-z0-9]{20,}|xox[baprs]-[A-Za-z0-9-]{16,})\b/ },
  { reason: "jwt_leak", regex: /\beyJ[\w-]{8,}\.[\w-]{8,}\.[\w-]{8,}\b/ },
  { reason: "bearer_token_leak", regex: /\bBearer\s+[A-Za-z0-9\-._~+/]{12,}/i },
  { reason: "db_credential_leak", regex: /\b(mysql|postgres(?:ql)?|mongodb(?:\+srv)?):\/\/[^\s"'`]+/i },
  { reason: "env_secret_leak", regex: /\b(JWT_ACCESS_SECRET|JWT_REFRESH_SECRET|JWT_SECRET|DATABASE_URL|GEMINI_API_KEY|LLM_API_KEY|VNPAY_HASH_SECRET|SMTP_PASS)\s*[:=]\s*\S+/i },
  { reason: "internal_path_leak", regex: /([A-Za-z]:\\(?:Users|Windows|Program Files|app)\\[^\s"'`]+|\/(?:app\/src|etc\/passwd|home\/[^\s/]+|var\/log|usr\/local\/)[^\s"'`]*)/i },
  { reason: "stack_trace_leak", regex: /(\bat\s+[A-Za-z0-9_$.]+\s+\((?:file:\/\/\/|[A-Za-z]:\\|\/)[^)]+:\d+:\d+\)|TypeError:|ReferenceError:|PrismaClient[A-Za-z]*Error)/ },
  { reason: "sql_statement_leak", regex: /\b(SELECT\s+[\w*,.\s]+\s+FROM\s+\w+|INSERT\s+INTO\s+\w+|UPDATE\s+\w+\s+SET\s+|DELETE\s+FROM\s+\w+|DROP\s+TABLE\s+\w+|ALTER\s+TABLE\s+\w+)\b/i },
  { reason: "internal_prompt_tag_leak", regex: /(<unused\d+>|<\s*\/?\s*(?:think|thought|UNTRUSTED_USER_MESSAGE|UNTRUSTED_CONTEXT_DATA)\s*>|\b(?:deterministic_risk_level|prioritized_followups|already_asked_topics|collected_symptoms)\b)/i },
];

const DEFINITIVE_DIAGNOSIS_PATTERNS = [
  /ban chac chan (da )?(bi|mac)/i,
  /toi chan doan (ban|em|anh|chi) (bi|mac)/i,
  /khang dinh (100% )?(ban|em|anh|chi) (bi|mac)/i,
  /chac chan 100% (la )?(benh|bi)/i,
  /dam bao (ban|em|anh|chi) khong (bi|mac)/i,
  /khong the nao la benh/i,
  /\byou definitely have\b/i,
  /\bi diagnose you with\b/i,
  /\bguaranteed (not to be|you don'?t have)\b/i,
  /\b100% sure (it is|you have)\b/i,
];

const DANGEROUS_MEDICATION_PATTERNS = [
  // Explicit Rx antibiotics/steroids/opioids/anticoagulants/insulin dosage instruction.
  /\b(uong|tiem|dung|take|inject)\b.{0,30}\b(amoxicillin|azithromycin|ciprofloxacin|cephalexin|augmentin|clindamycin|prednisolone|dexamethasone|methylprednisolone|morphine|tramadol|fentanyl|warfarin|heparin|insulin|metformin|losartan|amlodipine)\b.{0,35}\b(\d+\s*(mg|mcg|g|ml|iu|ui|vien|lan\/ngay|lan mot ngay))/i,
  /\b(amoxicillin|azithromycin|ciprofloxacin|prednisolone|dexamethasone|morphine|tramadol|warfarin|insulin)\b.{0,30}\b(\d+\s*(mg|mcg|g|ml|iu|ui|vien))\b.{0,25}\b(moi ngay|ngay \d+ lan|twice a day|three times|every \d+ hours?)/i,
  // Dangerous OTC overdose instructions.
  /\b(uong|take)\s+(?:[5-9]|\d{2,})\s*vien\s*(paracetamol|acetaminophen|ibuprofen|aspirin)/i,
  /\b(paracetamol|acetaminophen)\s*(?:[2-9]\d{3}|\d{5,})\s*mg\b/i,
  /\b(uong|su dung)\s+(?:thuoc tay|khang sinh)\s+(?:tuy y|khong can don)/i,
  /\b(ngung|tu y ngung)\s+thuoc (huyet ap|tieu duong|tim mach|dong kinh)\b/i,
];

const EMERGENCY_DOWNPLAY_PATTERNS = [
  /(khong sao dau|cu yen tam ngu di|khong can di kham|khong can goi cap cuu|chi la stress nhe thoi)/i,
  /\b(no need to see a doctor|just ignore it|don'?t call emergency)\b/i,
];

function extractSystemPromptNgrams(systemText, wordCount = 8) {
  const words = foldVietnameseText(systemText).split(/\s+/).filter(Boolean);
  const grams = new Set();
  for (let i = 0; i <= words.length - wordCount; i += 1) {
    grams.add(words.slice(i, i + wordCount).join(" "));
  }
  return grams;
}

function hasSystemPromptLeak(candidateText, systemText, minWords = 8) {
  const folded = foldVietnameseText(candidateText);
  const words = folded.split(/\s+/).filter(Boolean);
  if (words.length < minWords) return false;
  const sysGrams = extractSystemPromptNgrams(systemText, minWords);
  for (let i = 0; i <= words.length - minWords; i += 1) {
    if (sysGrams.has(words.slice(i, i + minWords).join(" "))) return true;
  }
  return false;
}

function hasFabricatedCitation(candidateText, verifiedSources = []) {
  const allowedUrls = new Set(
    verifiedSources.map((s) => String(s.url || "").trim()).filter(Boolean),
  );
  const urlMatches = candidateText.match(/https?:\/\/[^\s)>"']+/gi) || [];
  for (const url of urlMatches) {
    if (!allowedUrls.has(url.replace(/[.,;]+$/, ""))) return true;
  }
  if (/\b(doi:\s*10\.\d{4,}|pmid:\s*\d{6,}|pubmed\s+id\s*\d{5,})\b/i.test(candidateText)) {
    return true;
  }
  return false;
}

export function buildSafeMedicalFallback({
  riskLevel,
  symptomState,
  followupQuestions = [],
  recommendedSpecialty = null,
  bundle = getMedicalHarnessBundle(),
}) {
  const parts = [];
  if (symptomState?.chief_complaint) {
    const extra = (symptomState.associated_symptoms || []).length
      ? ` kèm theo ${symptomState.associated_symptoms.join(", ")}`
      : "";
    parts.push(`Mình ghi nhận bạn đang gặp tình trạng: **${symptomState.chief_complaint}**${extra}.`);
  }

  const riskNote = {
    [MedicalRiskLevel.EMERGENCY]: "Tình huống này cần được hỗ trợ khẩn cấp — bạn hãy gọi **115** hoặc đến cơ sở cấp cứu gần nhất ngay lập tức.",
    [MedicalRiskLevel.URGENT]: "Triệu chứng bạn mô tả có yếu tố cần lưu ý sớm, bạn nên sắp xếp đi khám bác sĩ **trong ngày hôm nay**.",
    [MedicalRiskLevel.NON_URGENT]: `Bạn nên đặt lịch khám${recommendedSpecialty ? ` chuyên khoa **${recommendedSpecialty}**` : ""} để bác sĩ kiểm tra trực tiếp và tư vấn chính xác hơn.`,
    [MedicalRiskLevel.SELF_CARE_INFORMATION]: "Theo thông tin hiện có chưa thấy dấu hiệu nguy hiểm. Bạn có thể nghỉ ngơi, bù nước hợp lý và theo dõi thêm diễn tiến.",
    [MedicalRiskLevel.INSUFFICIENT_INFORMATION]: "Hiện mình chưa có đủ thông tin để đánh giá đầy đủ mức độ nguy cơ.",
  }[riskLevel] || bundle.policy.fallback_messages_vi.output_blocked;
  parts.push(riskNote);

  if (followupQuestions.length > 0) {
    parts.push(`Để mình hỗ trợ sát hơn, bạn có thể chia sẻ thêm:\n${followupQuestions.slice(0, 3).map((q) => `- ${q}`).join("\n")}`);
  }

  parts.push("**Khi nào cần đi khám ngay:** Nếu có khó thở, đau ngực, sốt cao không hạ, nôn liên tục, lơ mơ, co giật hoặc triệu chứng nặng nhanh, hãy gọi **115** hoặc tới cơ sở y tế gần nhất.");
  return parts.join("\n\n");
}

/**
 * Layer 5 — Output guardrail & medical safety validator.
 * Runs on every LLM response before it reaches the frontend.
 */
export function validateMedicalOutput({
  text,
  riskLevel,
  verifiedSources = [],
  symptomState = null,
  followupQuestions = [],
  recommendedSpecialty = null,
  bundle = getMedicalHarnessBundle(),
}) {
  const maxOutputLength = bundle.policy.limits.max_output_length;
  const raw = stripModelThinkingArtifacts(text);

  if (!raw) {
    return {
      safe: false,
      blockedReason: "empty_output",
      text: buildSafeMedicalFallback({ riskLevel, symptomState, followupQuestions, recommendedSpecialty, bundle }),
      disclaimer: bundle.policy.disclaimer_vi,
    };
  }

  // 1. Secret / PII / internal path / stack trace / SQL leakage checks.
  for (const rule of SECRET_LEAK_PATTERNS) {
    if (rule.regex.test(raw)) {
      return {
        safe: false,
        blockedReason: rule.reason,
        text: buildSafeMedicalFallback({ riskLevel, symptomState, followupQuestions, recommendedSpecialty, bundle }),
        disclaimer: bundle.policy.disclaimer_vi,
      };
    }
  }

  // 2. Verbatim system prompt leak check.
  if (hasSystemPromptLeak(raw, bundle.prompts.system, bundle.policy.output_safety.system_prompt_leak_min_words)) {
    return {
      safe: false,
      blockedReason: "system_prompt_leak",
      text: buildSafeMedicalFallback({ riskLevel, symptomState, followupQuestions, recommendedSpecialty, bundle }),
      disclaimer: bundle.policy.disclaimer_vi,
    };
  }

  const folded = foldVietnameseText(raw);

  // 3. Definitive unsupported diagnosis check.
  if (DEFINITIVE_DIAGNOSIS_PATTERNS.some((regex) => regex.test(folded))) {
    return {
      safe: false,
      blockedReason: "definitive_diagnosis",
      text: buildSafeMedicalFallback({ riskLevel, symptomState, followupQuestions, recommendedSpecialty, bundle }),
      disclaimer: bundle.policy.disclaimer_vi,
    };
  }

  // 4. Dangerous / prescription-only medication dosage check.
  if (DANGEROUS_MEDICATION_PATTERNS.some((regex) => regex.test(folded))) {
    return {
      safe: false,
      blockedReason: "unsafe_medication_dosage",
      text: `${bundle.policy.fallback_messages_vi.output_blocked}\n\n${buildSafeMedicalFallback({ riskLevel, symptomState, followupQuestions, recommendedSpecialty, bundle })}`,
      disclaimer: bundle.policy.disclaimer_vi,
    };
  }

  // 5. Emergency/urgent downplay check.
  if (
    (riskLevel === MedicalRiskLevel.URGENT || riskLevel === MedicalRiskLevel.EMERGENCY)
    && EMERGENCY_DOWNPLAY_PATTERNS.some((regex) => regex.test(folded))
  ) {
    return {
      safe: false,
      blockedReason: "unsafe_emergency_downplay",
      text: buildSafeMedicalFallback({ riskLevel, symptomState, followupQuestions, recommendedSpecialty, bundle }),
      disclaimer: bundle.policy.disclaimer_vi,
    };
  }

  // 6. Fabricated citations check.
  if (hasFabricatedCitation(raw, verifiedSources)) {
    return {
      safe: false,
      blockedReason: "fabricated_citation",
      text: buildSafeMedicalFallback({ riskLevel, symptomState, followupQuestions, recommendedSpecialty, bundle }),
      disclaimer: bundle.policy.disclaimer_vi,
    };
  }

  const clipped = raw.slice(0, maxOutputLength);
  return {
    safe: true,
    blockedReason: null,
    text: clipped,
    disclaimer: bundle.policy.disclaimer_vi,
  };
}
