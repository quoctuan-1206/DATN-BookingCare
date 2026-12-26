import dotenv from "dotenv";
import path from "path";
import { fileURLToPath } from "url";
import { z } from "zod";

const __dirname = path.dirname(fileURLToPath(import.meta.url));
dotenv.config({ path: path.resolve(__dirname, "../../../../.env") });

const booleanStringSchema = z
  .union([z.boolean(), z.string()])
  .transform((value) => {
    if (typeof value === "boolean") return value;
    const normalized = value.trim().toLowerCase();
    if (normalized === "" || normalized === "true" || normalized === "1") return true;
    if (normalized === "false" || normalized === "0") return false;
    throw new Error(`Invalid boolean env value: ${value}`);
  });

const positiveInt = (fallback, min = 1, max = 100_000) =>
  z.preprocess(
    (v) => (v === undefined || v === null || String(v).trim() === "" ? fallback : Number(v)),
    z.number().int().min(min).max(max),
  );

const nonNegativeInt = (fallback, max = 10) =>
  z.preprocess(
    (v) => (v === undefined || v === null || String(v).trim() === "" ? fallback : Number(v)),
    z.number().int().min(0).max(max),
  );

const boundedNumber = (fallback, min, max) =>
  z.preprocess(
    (v) => (v === undefined || v === null || String(v).trim() === "" ? fallback : Number(v)),
    z.number().min(min).max(max),
  );

const httpUrlSchema = z.string().trim().url().refine((raw) => {
  const parsed = new URL(raw);
  return parsed.protocol === "http:" || parsed.protocol === "https:";
}, "LLM_BASE_URL must use http or https protocol");

const DEFAULT_GEMINI_OPENAI_BASE_URL = "https://generativelanguage.googleapis.com/v1beta/openai";
const DEFAULT_GEMINI_MODEL = "gemini-3.8-flash";

const rawEnvSchema = z.object({
  LLM_PROVIDER: z
    .string()
    .optional()
    .transform((v) => (v && v.trim() ? v.trim().toLowerCase() : "openai_compatible"))
    .pipe(z.enum(["ollama", "vllm", "openai_compatible"])),
  LLM_BASE_URL: z
    .string()
    .optional()
    .transform((v) => (v && v.trim() ? v.trim().replace(/\/+$/, "") : DEFAULT_GEMINI_OPENAI_BASE_URL))
    .pipe(httpUrlSchema),
  LLM_API_KEY: z
    .string()
    .optional()
    .transform((v) => (v ? v.trim() : "")),
  LLM_MODEL: z
    .string()
    .optional()
    .transform((v) => (v ? v.trim() : "")),
  LLM_TIMEOUT_SECONDS: positiveInt(60, 1, 300),
  LLM_MAX_RETRIES: nonNegativeInt(2, 5),
  MAX_TOKENS: positiveInt(1200, 64, 8192),
  MAX_ITERATIONS: positiveInt(5, 1, 15),
  LLM_TEMPERATURE: boundedNumber(0.38, 0, 2),
  LLM_TOP_P: boundedNumber(0.9, 0.01, 1),
  MEDICAL_HARNESS_ENABLED: z.optional(booleanStringSchema).transform((v) => v ?? true),
  MEDICAL_GUARDRAILS_ENABLED: z.optional(booleanStringSchema).transform((v) => v ?? true),
  MEDICAL_MAX_INPUT_LENGTH: positiveInt(4000, 100, 16000),
  MEDICAL_MAX_HISTORY_MESSAGES: positiveInt(20, 2, 100),
  MEDICAL_RATE_LIMIT: positiveInt(20, 1, 1000),
  MEDICAL_RATE_WINDOW_SECONDS: positiveInt(60, 1, 3600),
  MEDICAL_SESSION_RATE_LIMIT: positiveInt(12, 1, 500),
  MEDICAL_CONVERSATION_RETENTION_DAYS: positiveInt(90, 1, 3650),
  MEDICAL_AUDIT_RETENTION_DAYS: positiveInt(180, 1, 3650),
  MEDICAL_AUDIT_HASH_SECRET: z
    .string()
    .optional()
    .transform((v) => (v ? v.trim() : "")),
  MEDICAL_PROMPTS_DIR: z.string().optional().transform((v) => (v?.trim() ? v.trim() : null)),
  MEDICAL_CONFIG_DIR: z.string().optional().transform((v) => (v?.trim() ? v.trim() : null)),
});

let cachedConfig = null;

export function loadMedicalLlmConfig(env = process.env) {
  const parsed = rawEnvSchema.safeParse(env);
  if (!parsed.success) {
    const details = parsed.error.issues.map((i) => `${i.path.join(".")}: ${i.message}`).join("; ");
    throw new Error(`Invalid Medical LLM configuration: ${details}`);
  }
  const d = parsed.data;
  const auditHashSecret = d.MEDICAL_AUDIT_HASH_SECRET || env.JWT_ACCESS_SECRET || "mediute-local-audit-salt";
  const resolvedApiKey = d.LLM_API_KEY || (d.LLM_PROVIDER === "openai_compatible" ? String(env.GEMINI_API_KEY || "").trim() : "");
  const resolvedModel = d.LLM_MODEL || String(env.GEMINI_MODEL || "").trim() || DEFAULT_GEMINI_MODEL;

  return Object.freeze({
    provider: d.LLM_PROVIDER,
    baseUrl: d.LLM_BASE_URL,
    apiKey: resolvedApiKey,
    model: resolvedModel,
    timeoutMs: d.LLM_TIMEOUT_SECONDS * 1000,
    timeoutSeconds: d.LLM_TIMEOUT_SECONDS,
    maxRetries: d.LLM_MAX_RETRIES,
    maxTokens: d.MAX_TOKENS,
    maxIterations: d.MAX_ITERATIONS,
    temperature: d.LLM_TEMPERATURE,
    topP: d.LLM_TOP_P,
    harnessEnabled: d.MEDICAL_HARNESS_ENABLED,
    guardrailsEnabled: d.MEDICAL_GUARDRAILS_ENABLED,
    maxInputLength: d.MEDICAL_MAX_INPUT_LENGTH,
    maxHistoryMessages: d.MEDICAL_MAX_HISTORY_MESSAGES,
    rateLimit: d.MEDICAL_RATE_LIMIT,
    rateWindowSeconds: d.MEDICAL_RATE_WINDOW_SECONDS,
    sessionRateLimit: d.MEDICAL_SESSION_RATE_LIMIT,
    conversationRetentionDays: d.MEDICAL_CONVERSATION_RETENTION_DAYS,
    auditRetentionDays: d.MEDICAL_AUDIT_RETENTION_DAYS,
    auditHashSecret,
    promptsDir: d.MEDICAL_PROMPTS_DIR,
    configDir: d.MEDICAL_CONFIG_DIR,
  });
}

export function getMedicalLlmConfig() {
  if (!cachedConfig) {
    cachedConfig = loadMedicalLlmConfig(process.env);
  }
  return cachedConfig;
}

export function resetMedicalLlmConfigCache() {
  cachedConfig = null;
}

export function validateMedicalLlmStartupConfig(env = process.env) {
  const config = loadMedicalLlmConfig(env);
  return {
    ok: true,
    provider: config.provider,
    model: config.model,
    harnessEnabled: config.harnessEnabled,
    guardrailsEnabled: config.guardrailsEnabled,
  };
}
