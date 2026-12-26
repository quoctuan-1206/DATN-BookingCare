import { foldVietnameseText } from "../utils/text-normalizer.js";

function escapeRegex(value) {
  return String(value).replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
}

function buildWordBoundaryRegex(keyword) {
  const folded = foldVietnameseText(keyword);
  if (!folded) return null;
  return new RegExp(`(?:^|[^a-z0-9])${escapeRegex(folded)}(?:$|[^a-z0-9])`, "i");
}

function extractClinicHint(foldedMessage) {
  const patterns = [
    /(?:o|tai|gan)\s+(?:co so|phong kham|benh vien|chi nhanh)\s+([^.,;?\n]{2,60})/i,
    /\b(co so|chi nhanh)\s+([a-z0-9\s]{1,40})/i,
  ];
  for (const regex of patterns) {
    const match = foldedMessage.match(regex);
    if (!match) continue;
    const raw = (match[2] ? `${match[1]} ${match[2]}` : match[1]).trim();
    const cleaned = raw.replace(/\b(khong|nhe|nha|vay|giup|duoc|voi|cho)\b.*$/i, "").trim();
    if (cleaned.length >= 2) return cleaned;
  }
  return null;
}

/**
 * Compile specialty routing rules once per loaded bundle.
 * Always sorts keywords by descending length so longer phrases
 * (e.g. "dau mat", "dau bung") match before shorter single tokens.
 */
export function compileSpecialtyRouting(rawRouting) {
  if (!rawRouting || !Array.isArray(rawRouting.specialties)) {
    return null;
  }

  const byCode = new Map();
  const keywordEntries = [];

  for (const spec of rawRouting.specialties) {
    const entry = Object.freeze({
      specialtyCode: spec.specialty_code,
      nameVi: spec.name_vi,
      reasonVi: spec.reason_vi || "",
    });
    byCode.set(spec.specialty_code, entry);

    for (const kw of spec.keywords || []) {
      const folded = foldVietnameseText(kw);
      const regex = buildWordBoundaryRegex(kw);
      if (!folded || !regex) continue;
      keywordEntries.push({
        keyword: folded,
        length: folded.length,
        regex,
        specialty: entry,
      });
    }
  }

  keywordEntries.sort((a, b) => b.length - a.length);

  const ambiguousEntries = [];
  for (const item of rawRouting.ambiguous_symptoms || []) {
    for (const kw of item.keywords || []) {
      const folded = foldVietnameseText(kw);
      const regex = buildWordBoundaryRegex(kw);
      if (!folded || !regex) continue;
      ambiguousEntries.push({
        keyword: folded,
        length: folded.length,
        regex,
        candidateCodes: item.candidate_specialty_codes || [],
        clarifyQuestionVi: item.clarify_question_vi || "",
      });
    }
  }
  ambiguousEntries.sort((a, b) => b.length - a.length);

  const defaultCode = rawRouting.default_specialty_code || "INTERNAL_MEDICINE";
  const defaultSpecialty = byCode.get(defaultCode) || Object.freeze({
    specialtyCode: "INTERNAL_MEDICINE",
    nameVi: "Nội tổng quát",
    reasonVi: "Triệu chứng chưa khu trú rõ cơ quan phù hợp khám ban đầu tại chuyên khoa Nội tổng quát.",
  });

  return Object.freeze({
    version: rawRouting.version || "specialty_routing_v1",
    defaultSpecialty,
    byCode,
    keywordEntries: Object.freeze(keywordEntries),
    ambiguousEntries: Object.freeze(ambiguousEntries),
  });
}

export function routeSpecialtyFromMessage(message, { bundle = null } = {}) {
  const routing = bundle?.specialtyRouting || null;
  const folded = foldVietnameseText(message || "");
  if (!routing || !folded) {
    return null;
  }

  const clinicHint = extractClinicHint(folded);

  // 1. Check specific keyword entries first (sorted longest-phrase first).
  // Collect distinct matched specialties while checking whether an ambiguous rule also triggers.
  const matchedKeyword = routing.keywordEntries.find((entry) => entry.regex.test(folded));
  const matchedAmbiguous = routing.ambiguousEntries.find((entry) => entry.regex.test(folded));

  if (matchedAmbiguous) {
    // If user already supplied a distinguishing symptom from one of the candidate specialties
    // (e.g. "đau lưng kèm tiểu buốt"), resolve directly to that specialty instead of re-asking.
    const candidateSpecialties = matchedAmbiguous.candidateCodes
      .map((code) => routing.byCode.get(code))
      .filter(Boolean);

    if (matchedKeyword && matchedAmbiguous.candidateCodes.includes(matchedKeyword.specialty.specialtyCode)) {
      return {
        matched: true,
        ambiguous: false,
        specialtyCode: matchedKeyword.specialty.specialtyCode,
        specialtyName: matchedKeyword.specialty.nameVi,
        reasonVi: matchedKeyword.specialty.reasonVi,
        matchedKeyword: matchedKeyword.keyword,
        candidateSpecialties,
        clarifyQuestionVi: null,
        clinicHint,
        fallbackToDefault: false,
      };
    }

    return {
      matched: true,
      ambiguous: true,
      specialtyCode: routing.defaultSpecialty.specialtyCode,
      specialtyName: routing.defaultSpecialty.nameVi,
      reasonVi: routing.defaultSpecialty.reasonVi,
      matchedKeyword: matchedAmbiguous.keyword,
      candidateSpecialties,
      clarifyQuestionVi: matchedAmbiguous.clarifyQuestionVi,
      clinicHint,
      fallbackToDefault: true,
    };
  }

  if (matchedKeyword) {
    return {
      matched: true,
      ambiguous: false,
      specialtyCode: matchedKeyword.specialty.specialtyCode,
      specialtyName: matchedKeyword.specialty.nameVi,
      reasonVi: matchedKeyword.specialty.reasonVi,
      matchedKeyword: matchedKeyword.keyword,
      candidateSpecialties: [matchedKeyword.specialty],
      clarifyQuestionVi: null,
      clinicHint,
      fallbackToDefault: false,
    };
  }

  return {
    matched: false,
    ambiguous: false,
    specialtyCode: routing.defaultSpecialty.specialtyCode,
    specialtyName: routing.defaultSpecialty.nameVi,
    reasonVi: routing.defaultSpecialty.reasonVi,
    matchedKeyword: null,
    candidateSpecialties: [routing.defaultSpecialty],
    clarifyQuestionVi: null,
    clinicHint,
    fallbackToDefault: true,
  };
}
