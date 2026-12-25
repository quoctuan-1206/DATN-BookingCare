const STOP_WORDS = new Set([
  "va", "la", "cua", "cho", "voi", "cac", "nhung", "mot", "tai",
  "trong", "theo", "ve", "co", "duoc", "gi", "nao", "nay", "do",
  // Additional conversational filler words (intentionally keeping negation like "khong" and "tu").
  "toi", "minh", "ban", "em", "anh", "chi", "bi", "o", "day",
  "a", "nha", "nhe", "vay", "thi", "ma", "sao", "nhu", "the",
  "hoi", "giup", "xin", "hay", "de", "den", "khi", "se", "tren",
  "mediute", "website", "web",
]);

const SYNONYM_GROUPS = [
  ["bao tu", "da day", "thuong vi"],
  ["nhuc dau", "dau dau"],
  ["cam cum", "cum"],
  ["kham rang", "nha khoa", "rang ham mat"],
  ["doi lich", "doi hen", "doi ngay", "doi gio", "chinh sua lich", "reschedule"],
  ["huy lich", "huy hen", "cancel"],
  ["vnpay", "thanh toan", "hoa don"],
  ["tu van truc tuyen", "kham online", "video call", "phong tu van"],
  ["xet nghiem", "can lam sang"],
  ["benh an", "ho so kham"],
];

export function normalizeKnowledgeText(value) {
  return String(value ?? "")
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .replace(/[đĐ]/g, (letter) => letter === "Đ" ? "D" : "d")
    .toLowerCase()
    .replace(/[^\p{L}\p{N}]+/gu, " ")
    .trim()
    .replace(/\s+/g, " ");
}

export function tokenizeKnowledgeText(value, { removeStopWords = false } = {}) {
  const tokens = normalizeKnowledgeText(value).match(/[\p{L}\p{N}]+/gu) || [];
  return removeStopWords ? tokens.filter((token) => !STOP_WORDS.has(token)) : tokens;
}

export function tokenizeRawKnowledgeText(value, { removeStopWords = false } = {}) {
  const rawTokens = String(value ?? "")
    .normalize("NFC")
    .toLowerCase()
    .match(/[\p{L}\p{N}]+/gu) || [];
  if (!removeStopWords) return rawTokens;
  return rawTokens.filter((token) => !STOP_WORDS.has(normalizeKnowledgeText(token)));
}

export function expandSynonymPhrases(query) {
  const normalized = normalizeKnowledgeText(query);
  if (!normalized) return [];
  const expanded = new Set();
  for (const group of SYNONYM_GROUPS) {
    const matched = group.some((phrase) => normalized.includes(phrase));
    if (!matched) continue;
    for (const phrase of group) {
      if (!normalized.includes(phrase)) expanded.add(phrase);
    }
  }
  return [...expanded];
}

export function expandSynonymTerms(query) {
  return expandSynonymPhrases(query);
}
