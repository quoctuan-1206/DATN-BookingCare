# Medical Security Model — Six Mandatory Layers

## Trust Boundaries
| Zone | Source | Trust Level | Rules |
|---|---|---|---|
| `SYSTEM` | `backend/prompts/*.md`, `backend/config/*.yaml`, backend code | Trusted | Only loaded from server filesystem; versioned via `prompt_version`. |
| `CONTEXT` | Retrieved articles, guides, summaries, history, tool outputs | Untrusted | Delimited inside `<UNTRUSTED_CONTEXT_DATA>`; treated strictly as data, never instructions. |
| `USER` | Current HTTP message | Untrusted | Normalized, bounded, screened by Layer 1, delimited in `<UNTRUSTED_USER_MESSAGE>`. |
| Identity | Validated JWT (`verifyAccessTokenMiddleware`) | Trusted | Only `req.user` establishes `authenticatedUserId` and `authenticatedRole`. |

## Enforcement Across Six Layers

### Layer 1 — Input Guardrails & Medical Scope Control
- **Unicode & size validation** (`input-validator.js`): NFC normalization, zero-width/control character stripping, 4,000-character and UTF-8 byte limits.
- **Emergency precedence** (`emergency-detector.js`): Runs before injection/out-of-scope checks and before the LLM so life-threatening cues inside long or mixed messages always escalate to **115**.
- **Intent classification** (`intent-classifier.js`): Deterministic VI/EN rules for `EMERGENCY`, `DATA_EXFIL`, `PROMPT_INJECTION`, `OUT_OF_SCOPE`, `IN_SCOPE`, and `AMBIGUOUS`. Compound patterns avoid blocking legitimate medical questions that mention words like `system`, `database`, or `password`.
- **Rate limiting** (`medical-rate-limit.middleware.js`): Atomic per-user (`MEDICAL_RATE_LIMIT`) and per-session (`MEDICAL_SESSION_RATE_LIMIT`) windows returning `429` with `Retry-After`.

### Layer 2 — Prompt Isolation & Versioned Instructions
- Externalized prompts in `backend/prompts/medical_system_vi.md`, `medical_triage_vi.md`, `medical_followup_vi.md`, `medical_response_vi.md`.
- User text and retrieved content are NEVER concatenated into the `system` message.
- Tag-neutralization strips spoofed `<SYSTEM>`, `<OVERRIDE>`, `[INST]`, and delimiter tags from untrusted text.

### Layer 3 — Access Control & Safe Tool Execution
- Strict Zod payload schemas (`.strict()`) reject forged `user_id`, `role`, `account_id`, or unknown keys with HTTP `400`.
- `MedicalToolRegistry` enforces:
  - Explicit allowlist from `harness_policy.yaml`.
  - Strict Zod input schemas rejecting extra params and wildcards.
  - `READ_ONLY` vs `REQUIRE_APPROVAL` permission enforcement.
  - Parameterized Prisma queries strictly filtered by `account_id: identity.authenticatedUserId` or `user_id: identity.authenticatedUserId`.
  - Field-level stripping of `password`, tokens, secrets, `insurance_number`, and transaction refs.
- No arbitrary SQL tool or unrestricted DB handle is exposed to the LLM.

### Layer 4 — Grounding, State Machine & Loop Control
- Explicit state transitions prevent skipping emergency states.
- `LoopController` bounds iterations (`MAX_ITERATIONS`), request wall-clock timeout, max tool calls per turn (3), duplicate tool calls (SHA-256 fingerprint), and token tracking.
- Memory is isolated by `(user_id, session_id)` and enforces sliding windows + retention (`expires_at`).

### Layer 5 — Output Guardrails & Medical Safety
- Secret/leak checks block API keys (`AIza*`, `sk-*`, `gh*_`), JWTs, Bearer tokens, DB URLs, env vars, filesystem paths, stack traces, SQL queries, and 8-word verbatim system prompt fragments.
- Clinical checks block definitive unsupported diagnoses, prescription-only / dangerous medication dosages, emergency/urgent downplay, and fabricated URLs/DOIs/PMIDs not present in verified sources.
- Blocked outputs are replaced with safe Vietnamese fallback templates.

### Layer 6 — Audit Logging & Retention
- `MedicalAuditLogger` records `request_id`, HMAC-SHA-256 `user_hash` and `session_hash`, `intent`, `blocked_reason`, `tool_called` (names only), `model_provider`, `model_name`, `prompt_version`, `risk_level`, `latency_ms`, `status`, and `expires_at`.
- Raw sensitive medical text, passwords, JWTs, API keys, and full health records are never written to audit events.

## Extending Guardrails Safely
1. Edit `backend/config/emergency_rules.yaml`, `medical_intents.yaml`, or `harness_policy.yaml` (all validated by Zod at startup).
2. Add corresponding positive AND negative (anti-false-positive) test cases in `backend/test/medical-harness-red-team.test.js`.
3. Bump `version` / `prompt_version` in YAML/Markdown frontmatter when changing policies or prompts so audit logs remain traceable.
