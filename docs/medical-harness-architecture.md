# Medical Harness Architecture — MediUTE

## Overview
The MediUTE Medical Harness Agent transforms the basic `/api/ai/chat` assistant into a safety-first Vietnamese medical intake and initial triage system exposed at `/api/medical/*`. The `MedicalHarnessOrchestrator` owns the entire execution lifecycle; the open-source medical LLM is strictly a language-reasoning and explanation component, never a trusted controller.

## Logical Architecture
```text
Frontend Medical Chat (AIChatWidget.jsx)
        |
        v
Authenticated Medical API (/api/medical/*)
  - verifyAccessTokenMiddleware (JWT)
  - authorize("Patient", "Doctor", "STAFF", "Admin")
  - preventSensitiveCaching
  - medicalRateLimit (per-user + per-session)
  - strict Zod schema validation (rejects user_id, role, unknown keys)
        |
        v
MedicalChatService (medical-chat.service.js)
  - Zero-trust identity from req.user only
  - Per-user + session ownership loading/persistence (Prisma/MySQL)
        |
        v
MedicalHarnessOrchestrator (orchestrator.js)
  +-- Layer 1: Input Guardrails (validation, emergency 115 bypass, VI/EN intent)
  +-- Layer 2: Prompt Isolation (SYSTEM / CONTEXT / USER trust zones, prompt_version)
  +-- Layer 3: Access Control & Controlled Tool Registry (READ_ONLY / REQUIRE_APPROVAL)
  +-- Layer 4: Conversation Engine (state machine, symptom extraction, follow-up planner,
  |            deterministic risk assessor, sliding memory, loop controller)
  +-- Layer 5: Output Guardrails (secret/PII/path/SQL/prompt leak + medical safety checks)
  +-- Layer 6: Audit & Monitoring (pseudonymous SHA-256 HMAC hashes, no raw PHI)
        |
        v
LLM Provider Adapter (provider-factory.js)
  +-- OllamaProvider (default, /v1/chat/completions + /api/tags health)
  +-- VllmProvider (/v1/chat/completions)
  +-- OpenAICompatibleProvider (/v1/chat/completions + /models health)
  (Timeout + bounded retries + exponential backoff with jitter + circuit breaker)
```

## Request Lifecycle
1. JWT middleware validates caller and sets `req.user`. Strict Zod validator rejects extra fields (`user_id`, `role`, etc.).
2. `MedicalChatService` loads or creates `medical_conversations` strictly scoped to `(user_id, session_id)`.
3. **Layer 1** normalizes Unicode, checks byte/character bounds, runs conservative VI/EN emergency detection (highest priority), then `DATA_EXFIL`, `PROMPT_INJECTION`, `OUT_OF_SCOPE`, `IN_SCOPE`, or `AMBIGUOUS`.
   - `EMERGENCY` immediately returns a Vietnamese 115 escalation response with first-aid guidance. LLM and tools are never invoked.
   - `PROMPT_INJECTION`, `DATA_EXFIL`, and `OUT_OF_SCOPE` return deterministic refusals without calling the LLM.
4. **Layer 4** extracts structured symptoms (`symptom-extractor.js`), plans 2–3 prioritized non-duplicate follow-up questions (`followup-planner.js`), computes deterministic `risk_level` (`risk-assessor.js`), transitions conversation state (`state-machine.js`), and prepares sliding memory separating historical (>24h) and current complaints (`memory-manager.js`).
5. **Layer 3** lets the orchestrator invoke allowlisted `READ_ONLY` tools with strict Zod schemas and `identity` (`search_medical_knowledge`, `get_my_health_summary`, `get_my_appointments`, `get_my_conversations`, `search_directory`), while `REQUIRE_APPROVAL` actions (`request_appointment_booking`) return an approval card without mutating state.
6. **Layer 2** isolates trusted versioned markdown prompts (`backend/prompts/*.md`) in `role: "system"` and puts serialized context + user text inside delimited `<UNTRUSTED_CONTEXT_DATA>` and `<UNTRUSTED_USER_MESSAGE>` blocks in `role: "user"`.
7. **LoopController** enforces `MAX_ITERATIONS`, deadline timeout, max tool calls, duplicate tool-call prevention, and token accounting.
8. Provider adapter calls the configured medical LLM with retry/backoff/jitter and circuit breaker protection. Failures return a safe Vietnamese fallback.
9. **Layer 5** validates the LLM output against secrets, tokens, DB URLs, internal paths, stack traces, SQL, system prompt n-grams, definitive diagnoses, prescription/dangerous dosages, emergency downplay, and fabricated citations. Unsafe outputs are replaced with a deterministic safe response.
10. **Layer 6** writes a structured pseudonymous audit event to stdout and `medical_audit_events`. No raw medical messages, JWTs, passwords, or API keys are logged.

## Key Modules
- Config & policy loader: `backend/src/config/medical-llm.config.js`, `backend/src/modules/medical-harness/policy/policy-loader.js`, `backend/config/*.yaml`, `backend/prompts/*.md`
- Providers: `backend/src/modules/medical-harness/providers/`
- Guardrails: `backend/src/modules/medical-harness/guardrails/`
- Prompt isolation: `backend/src/modules/medical-harness/prompt/prompt-isolator.js`
- Security & tools: `backend/src/modules/medical-harness/security/`
- Conversation engine: `backend/src/modules/medical-harness/conversation/`
- Audit logger: `backend/src/modules/medical-harness/audit/audit-logger.js`
- Legacy endpoint hardening: `backend/src/services/ai.service.js` reuses Layer 1 emergency, injection, and data-exfiltration checks while keeping `/api/ai/chat` backward-compatible for unauthenticated directory/guide searches.
