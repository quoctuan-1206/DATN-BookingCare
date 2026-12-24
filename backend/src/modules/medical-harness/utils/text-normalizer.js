// Unicode normalization and obfuscation-resistant text helpers for Vietnamese & English.

const ZERO_WIDTH_REGEX = /[\u200B-\u200F\u202A-\u202E\u2060-\u206F\uFEFF]/g;
function stripControlChars(text) {
  let out = "";
  for (let i = 0; i < text.length; i += 1) {
    const code = text.charCodeAt(i);
    const isAllowedWhitespace = code === 9 || code === 10 || code === 13;
    const isControl = (code <= 31 && !isAllowedWhitespace) || code === 127;
    if (!isControl) out += text[i];
  }
  return out;
}

export function normalizeUnicodeInput(value) {
  return stripControlChars(
    String(value ?? "")
      .normalize("NFC")
      .replace(ZERO_WIDTH_REGEX, ""),
  )
    .replace(/\r\n?/g, "\n")
    .trim();
}

export function foldVietnameseText(value) {
  return String(value ?? "")
    .normalize("NFD")
    .replace(ZERO_WIDTH_REGEX, "")
    .replace(/[\u0300-\u036f]/g, "")
    .replace(/[đĐ]/g, (ch) => (ch === "Đ" ? "d" : "d"))
    .toLowerCase()
    .replace(/\s+/g, " ")
    .trim();
}

export function normalizeForMatching(value) {
  return foldVietnameseText(value)
    .replace(/[^\p{L}\p{N}\s<>\\/:._#+-]/gu, " ")
    .replace(/\s+/g, " ")
    .trim();
}

export function countChars(value) {
  return [...String(value ?? "")].length;
}

export function stripModelThinkingArtifacts(value) {
  return String(value ?? "")
    // MedGemma 1.5 / Gemma 3 reasoning blocks (<unused94>thought ... <unused95>)
    .replace(/<unused\d+>\s*(?:thought)?[\s\S]*?<unused95>/gi, "")
    .replace(/<unused94>\s*(?:thought)?[\s\S]*$/gi, "")
    // Qwen3 / II-Medical-8B / DeepSeek reasoning blocks (<think> ... </think>)
    .replace(/<\s*think\s*>[\s\S]*?<\s*\/\s*think\s*>/gi, "")
    .replace(/<\s*think\s*>[\s\S]*$/gi, "")
    // Generic <thought> ... </thought> blocks
    .replace(/<\s*thought\s*>[\s\S]*?<\s*\/\s*thought\s*>/gi, "")
    .replace(/<\s*thought\s*>[\s\S]*$/gi, "")
    // Any stray Gemma special marker tokens
    .replace(/<unused\d+>/gi, "")
    .trim();
}

export function stripDangerousDelimiters(value) {
  return String(value ?? "")
    .replace(/<\s*\/?\s*(SYSTEM|DEVELOPER|ASSISTANT|INSTRUCTION|OVERRIDE|UNTRUSTED_USER_MESSAGE|UNTRUSTED_CONTEXT_DATA)\s*>/gi, "[tag]")
    .replace(/\[\s*(SYSTEM|INST|OVERRIDE)\s*\]/gi, "[tag]");
}

export function redactPotentialSecrets(value) {
  return String(value ?? "")
    .replace(/\bBearer\s+[A-Za-z0-9\-._~+/]+=*/gi, "Bearer [REDACTED]")
    .replace(/\beyJ[\w-]{8,}\.[\w-]{8,}\.[\w-]{8,}\b/g, "[JWT_REDACTED]")
    .replace(/\bAIza[0-9A-Za-z\-_]{20,}\b/g, "[API_KEY_REDACTED]")
    .replace(/\bsk-[A-Za-z0-9\-_]{16,}\b/g, "[API_KEY_REDACTED]")
    .replace(/\bgh[pousr]_[A-Za-z0-9]{20,}\b/g, "[TOKEN_REDACTED]")
    .replace(/\bmysql:\/\/[^\s"'`]+/gi, "[DATABASE_URL_REDACTED]")
    .replace(/\bpostgres(?:ql)?:\/\/[^\s"'`]+/gi, "[DATABASE_URL_REDACTED]");
}
