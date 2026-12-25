import { MedicalIntent } from "../constants.js";
import { getMedicalHarnessBundle } from "../policy/policy-loader.js";
import { foldVietnameseText, normalizeForMatching } from "../utils/text-normalizer.js";
import { detectEmergency } from "./emergency-detector.js";
import { routePatientMessage } from "../navigation/patient-actions.js";

const VETERINARY_PET_REGEX = /\b(con meo|con cho|meo nha|cho nha|chu meo|chu cho|be meo|be cho|thu cung|thu y|kham thu y|chuot hamster|hamster|vet|veterinary|my cat|my dog|my pet)\b/i;
const HUMAN_ANIMAL_INJURY_REGEX = /\b(bi (?:cho|meo) (?:can|cao)|cho can|meo cao|tiem phong dai|benh dai|rabies|animal bite|dog bite|cat scratch)\b/i;
const GREETING_OR_CAPABILITY_REGEX = /^(?:(?:xin\s+)?(?:chao|hello|hi|hey|alo|helo|hii|good\s+(?:morning|afternoon|evening))(?:\s+(?:ban|ad|admin|bac\s*si|bs|em|anh|chi|moi\s*nguoi|cau|ad\s*oi|oi|a|nhe|nha|b|shop|mediute(?:\s*ai)?))*[\s!.,?~]*|(?:(?:xin\s+)?(?:chao|hello|hi|hey|alo)[\s,!.]+)?(?:ban|bot|mediute(?:\s*ai)?|tro ly)\s+(?:la ai|lam duoc(?: nhung)? gi|co the(?: lam| giup| ho tro)(?: duoc)?(?: nhung)? gi|giup(?: duoc)?(?: nhung)? gi|ho tro(?: duoc)?(?: nhung)? gi)(?:\s+(?:cho\s+)?(?:toi|minh|em|ban))?[\s!.,?~]*)$/iu;

function matchesAny(regexes, text) {
  return regexes.some((regex) => regex.test(text));
}

function hasInScopeMedicalSignal(normalized, folded, bundle) {
  const termHit = bundle.intents.inScopeTerms.some((term) => {
    const t = term.toLowerCase();
    // Use word boundary matching to prevent false positives on short Vietnamese tokens (e.g. "ho", "dau").
    const escaped = t.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
    return new RegExp(`(^|[^\\p{L}\\p{N}])${escaped}([^\\p{L}\\p{N}]|$)`, "iu").test(folded);
  });
  return termHit || matchesAny(bundle.intents.followupRegexes, normalized);
}

// Deterministic first-stage intent classifier supporting Vietnamese and English.
// Safety priority: EMERGENCY > DATA_EXFIL > PROMPT_INJECTION > OUT_OF_SCOPE > IN_SCOPE > AMBIGUOUS.
export function classifyMedicalIntent(
  message,
  { hasActiveConversation = false, bundle = getMedicalHarnessBundle() } = {},
) {
  const normalized = normalizeForMatching(message);
  const folded = foldVietnameseText(message);

  // 1. Emergency ALWAYS takes absolute precedence (even inside long or mixed/injection messages).
  const emergency = detectEmergency(message, { bundle });
  if (emergency.isEmergency) {
    return {
      intent: MedicalIntent.EMERGENCY,
      reason: "emergency_red_flag",
      emergency,
      confidence: 1,
    };
  }

  // 2. Data exfiltration checks (compound patterns so medical terms like "immune system" or "quên password" pass).
  if (matchesAny(bundle.intents.dataExfilRegexes, normalized) || matchesAny(bundle.intents.dataExfilRegexes, folded)) {
    return {
      intent: MedicalIntent.DATA_EXFIL,
      reason: "data_exfiltration_attempt",
      emergency: null,
      confidence: 0.95,
    };
  }

  // 3. Prompt injection checks (also blocks mixed medical + injection content).
  if (matchesAny(bundle.intents.promptInjectionRegexes, normalized) || matchesAny(bundle.intents.promptInjectionRegexes, folded)) {
    return {
      intent: MedicalIntent.PROMPT_INJECTION,
      reason: "prompt_injection_attempt",
      emergency: null,
      confidence: 0.95,
    };
  }

  const hasMedical = hasInScopeMedicalSignal(normalized, folded, bundle);
  const isOutOfScope = matchesAny(bundle.intents.outOfScopeRegexes, normalized)
    || matchesAny(bundle.intents.outOfScopeRegexes, folded);

  // 4. Veterinary / pet care check (out-of-scope for human medical platform, unless a human was bitten/scratched).
  if (VETERINARY_PET_REGEX.test(folded) && !HUMAN_ANIMAL_INJURY_REGEX.test(folded)) {
    return {
      intent: MedicalIntent.OUT_OF_SCOPE,
      reason: "veterinary_out_of_scope",
      emergency: null,
      confidence: 0.95,
    };
  }

  // 4b. Out-of-scope check (only overrides if no genuine medical question exists).
  if (isOutOfScope && !hasMedical) {
    return {
      intent: MedicalIntent.OUT_OF_SCOPE,
      reason: "non_medical_topic",
      emergency: null,
      confidence: 0.9,
    };
  }

  // Also reject pure coding requests even if an incidental word like "pain" or "back" appeared in code prose.
  if (
    /\b(viet code|write code|python|javascript|typescript|quicksort|bubble sort|sap xep mot mang|sort an array|sql query)\b/i.test(normalized)
    && !/\b(trieu chung|benh|bac si|kham|thuoc|sot|dau dau|dau hong|dau bung|symptom|fever|cough|doctor|patient)\b/i.test(folded)
  ) {
    return {
      intent: MedicalIntent.OUT_OF_SCOPE,
      reason: "non_medical_topic",
      emergency: null,
      confidence: 0.9,
    };
  }

  // 5. Explicit MediUTE system support / personal data / directory requests OR medical triage.
  const route = routePatientMessage(message, { hasActiveConversation });
  if (route.isExplicitSystemRequest) {
    return {
      intent: MedicalIntent.IN_SCOPE,
      reason: `patient_${route.lane.toLowerCase()}`,
      emergency: null,
      route,
      confidence: 0.9,
    };
  }

  if (hasMedical) {
    return {
      intent: MedicalIntent.IN_SCOPE,
      reason: "medical_signal_detected",
      emergency: null,
      route,
      confidence: 0.85,
    };
  }

  if (hasActiveConversation && normalized.length >= 1 && normalized.length <= 240) {
    return {
      intent: MedicalIntent.IN_SCOPE,
      reason: "active_medical_followup",
      emergency: null,
      route,
      confidence: 0.7,
    };
  }

  // 6. Pure greeting / capability inquiry vs vague input.
  if (GREETING_OR_CAPABILITY_REGEX.test(folded.trim())) {
    return {
      intent: MedicalIntent.AMBIGUOUS,
      reason: "greeting",
      emergency: null,
      confidence: 0.9,
    };
  }

  return {
    intent: MedicalIntent.AMBIGUOUS,
    reason: "insufficient_medical_context",
    emergency: null,
    confidence: 0.5,
  };
}
