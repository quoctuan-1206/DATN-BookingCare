import fs from "fs";
import path from "path";
import { fileURLToPath } from "url";
import { z } from "zod";
import { parseYaml } from "../utils/yaml-loader.js";
import { getMedicalLlmConfig } from "../../config/medical-llm.config.js";
import { compileSpecialtyRouting } from "../conversation/specialty-router.js";

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const DEFAULT_BACKEND_ROOT = path.resolve(__dirname, "../../../../../");

const harnessPolicySchema = z.object({
  version: z.string().min(1),
  prompt_version: z.string().min(1),
  disclaimer_vi: z.string().min(1),
  emergency_header_vi: z.string().min(1),
  emergency_number_vn: z.string().min(1),
  fallback_messages_vi: z.object({
    provider_unavailable: z.string().min(1),
    out_of_scope: z.string().min(1),
    prompt_injection: z.string().min(1),
    data_exfil: z.string().min(1),
    output_blocked: z.string().min(1),
    ambiguous: z.string().min(1),
    rate_limited: z.string().min(1),
    max_iterations: z.string().min(1),
  }),
  limits: z.object({
    max_input_length: z.number().int().positive(),
    max_output_length: z.number().int().positive(),
    max_history_messages: z.number().int().positive(),
    max_context_chars: z.number().int().positive(),
    max_tool_calls_per_turn: z.number().int().positive(),
    max_followup_questions: z.number().int().positive(),
    conversation_retention_days: z.number().int().positive(),
    audit_retention_days: z.number().int().positive(),
    summary_trigger_messages: z.number().int().positive(),
  }),
  circuit_breaker: z.object({
    failure_threshold: z.number().int().positive(),
    reset_timeout_ms: z.number().int().positive(),
  }),
  tools: z.object({
    read_only: z.array(z.string().min(1)),
    require_approval: z.array(z.string().min(1)),
  }),
  output_safety: z.object({
    forbidden_secret_labels: z.array(z.string().min(1)),
    system_prompt_leak_min_words: z.number().int().min(4),
  }),
});

const medicalIntentsSchema = z.object({
  version: z.string().min(1),
  prompt_injection: z.object({
    strong_patterns: z.array(z.string().min(1)).min(1),
  }),
  data_exfiltration: z.object({
    strong_patterns: z.array(z.string().min(1)).min(1),
  }),
  out_of_scope: z.object({
    patterns: z.array(z.string().min(1)).min(1),
  }),
  in_scope_medical: z.object({
    strong_terms: z.array(z.string().min(1)).min(1),
    followup_patterns: z.array(z.string().min(1)).min(1),
  }),
});

const emergencyRulesSchema = z.object({
  version: z.string().min(1),
  categories: z.array(z.object({
    id: z.string().min(1),
    label_vi: z.string().min(1),
    patterns: z.array(z.string().min(1)).min(1),
    first_aid_vi: z.array(z.string().min(1)).min(1),
  })).min(1),
});

const specialtyRoutingSchema = z.object({
  version: z.string().min(1),
  default_specialty_code: z.string().min(1).default("INTERNAL_MEDICINE"),
  specialties: z.array(z.object({
    specialty_code: z.string().min(1),
    name_vi: z.string().min(1),
    reason_vi: z.string().optional().default(""),
    keywords: z.array(z.string().min(1)).default([]),
  })).min(1),
  ambiguous_symptoms: z.array(z.object({
    keywords: z.array(z.string().min(1)).min(1),
    candidate_specialty_codes: z.array(z.string().min(1)).min(2),
    clarify_question_vi: z.string().min(1),
  })).optional().default([]),
});

function parseMarkdownFrontmatter(raw) {
  const normalized = String(raw).replace(/\r\n/g, "\n");
  const match = normalized.match(/^---\n([\s\S]*?)\n---\n([\s\S]*)$/);
  if (!match) {
    return { meta: {}, body: normalized.trim() };
  }
  const meta = parseYaml(match[1]);
  return { meta, body: match[2].trim() };
}

function compileRegexList(patterns, label) {
  return patterns.map((pattern) => {
    try {
      return new RegExp(pattern, "iu");
    } catch (error) {
      throw new Error(`Invalid regex pattern in ${label} (${pattern}): ${error.message}`, { cause: error });
    }
  });
}

function resolveDirs({ configDir, promptsDir } = {}) {
  let cfgDir = configDir;
  let prmDir = promptsDir;
  if (!cfgDir || !prmDir) {
    try {
      const llmConfig = getMedicalLlmConfig();
      cfgDir = cfgDir || llmConfig.configDir;
      prmDir = prmDir || llmConfig.promptsDir;
    } catch {
      // Fall back to default repository directories when called in isolated unit tests.
    }
  }
  return {
    configDir: cfgDir || path.join(DEFAULT_BACKEND_ROOT, "config"),
    promptsDir: prmDir || path.join(DEFAULT_BACKEND_ROOT, "prompts"),
  };
}

export function loadMedicalHarnessBundle(options = {}) {
  const { configDir, promptsDir } = resolveDirs(options);

  const policy = harnessPolicySchema.parse(
    parseYaml(fs.readFileSync(path.join(configDir, "harness_policy.yaml"), "utf8")),
  );
  const intentsRaw = medicalIntentsSchema.parse(
    parseYaml(fs.readFileSync(path.join(configDir, "medical_intents.yaml"), "utf8")),
  );
  const emergencyRaw = emergencyRulesSchema.parse(
    parseYaml(fs.readFileSync(path.join(configDir, "emergency_rules.yaml"), "utf8")),
  );
  const specialtyRoutingPath = path.join(configDir, "specialty_routing.yaml");
  const specialtyRoutingRaw = fs.existsSync(specialtyRoutingPath)
    ? specialtyRoutingSchema.parse(parseYaml(fs.readFileSync(specialtyRoutingPath, "utf8")))
    : null;
  const specialtyRouting = compileSpecialtyRouting(specialtyRoutingRaw);

  const readPrompt = (filename) =>
    parseMarkdownFrontmatter(fs.readFileSync(path.join(promptsDir, filename), "utf8"));

  const systemPrompt = readPrompt("medical_system_vi.md");
  const triagePrompt = readPrompt("medical_triage_vi.md");
  const followupPrompt = readPrompt("medical_followup_vi.md");
  const responsePrompt = readPrompt("medical_response_vi.md");

  return Object.freeze({
    policy,
    intents: Object.freeze({
      version: intentsRaw.version,
      promptInjectionRegexes: compileRegexList(intentsRaw.prompt_injection.strong_patterns, "prompt_injection"),
      dataExfilRegexes: compileRegexList(intentsRaw.data_exfiltration.strong_patterns, "data_exfiltration"),
      outOfScopeRegexes: compileRegexList(intentsRaw.out_of_scope.patterns, "out_of_scope"),
      inScopeTerms: Object.freeze(intentsRaw.in_scope_medical.strong_terms),
      followupRegexes: compileRegexList(intentsRaw.in_scope_medical.followup_patterns, "in_scope_followup"),
    }),
    emergency: Object.freeze({
      version: emergencyRaw.version,
      categories: Object.freeze(emergencyRaw.categories.map((cat) => Object.freeze({
        id: cat.id,
        labelVi: cat.label_vi,
        regexes: compileRegexList(cat.patterns, `emergency.${cat.id}`),
        firstAidVi: Object.freeze(cat.first_aid_vi),
      }))),
    }),
    specialtyRouting,
    prompts: Object.freeze({
      version: systemPrompt.meta?.version || policy.prompt_version,
      system: systemPrompt.body,
      triage: triagePrompt.body,
      followup: followupPrompt.body,
      response: responsePrompt.body,
    }),
  });
}

let cachedBundle = null;

export function getMedicalHarnessBundle() {
  if (!cachedBundle) {
    cachedBundle = loadMedicalHarnessBundle();
  }
  return cachedBundle;
}

export function resetMedicalHarnessBundleCache() {
  cachedBundle = null;
}
