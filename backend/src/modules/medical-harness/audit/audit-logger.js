import crypto from "crypto";
import { getMedicalLlmConfig } from "../../../config/medical-llm.config.js";
import { computeExpiryDate } from "../conversation/memory-manager.js";

function hmacPseudonym(value, secret) {
  return crypto
    .createHmac("sha256", String(secret || "mediute-audit"))
    .update(String(value ?? "anonymous"))
    .digest("hex");
}

function safeToolNames(tools) {
  if (!Array.isArray(tools)) return [];
  return [...new Set(tools.map((t) => String(t).slice(0, 80)))].slice(0, 20);
}

/**
 * Layer 6 — Structured pseudonymous medical audit logger.
 * NEVER records raw sensitive medical text, passwords, JWTs, API keys, or full medical records.
 */
export class MedicalAuditLogger {
  constructor({
    repository = null,
    logger = console.info,
    hashSecret = null,
    retentionDays = 180,
  } = {}) {
    this.repository = repository;
    this.logger = logger;
    this.hashSecret = hashSecret;
    this.retentionDays = retentionDays;
  }

  resolveSecret() {
    if (this.hashSecret) return this.hashSecret;
    try {
      return getMedicalLlmConfig().auditHashSecret;
    } catch {
      return "mediute-local-audit-salt";
    }
  }

  async logEvent({
    requestId,
    userId,
    sessionId,
    intent,
    blockedReason = null,
    toolCalled = [],
    modelProvider = null,
    modelName = null,
    promptVersion = null,
    riskLevel = null,
    latencyMs = 0,
    status = "SUCCESS",
  }) {
    const secret = this.resolveSecret();
    const userHash = hmacPseudonym(`user:${userId ?? "none"}`, secret);
    const sessionHash = hmacPseudonym(`session:${sessionId ?? "none"}`, secret);
    const createdAt = new Date().toISOString();

    const event = Object.freeze({
      request_id: String(requestId || crypto.randomUUID()),
      user_hash: userHash,
      session_hash: sessionHash,
      intent: String(intent || "AMBIGUOUS"),
      blocked_reason: blockedReason ? String(blockedReason).slice(0, 100) : null,
      tool_called: safeToolNames(toolCalled),
      model_provider: modelProvider ? String(modelProvider).slice(0, 40) : null,
      model_name: modelName ? String(modelName).slice(0, 120) : null,
      prompt_version: promptVersion ? String(promptVersion).slice(0, 64) : null,
      risk_level: riskLevel || null,
      latency_ms: Math.max(0, Math.round(Number(latencyMs) || 0)),
      status: String(status || "SUCCESS"),
      created_at: createdAt,
    });

    try {
      this.logger(JSON.stringify({ scope: "medical-harness-audit", ...event }));
    } catch {
      // Logging must never break the clinical response flow.
    }

    if (this.repository?.createAuditEvent) {
      try {
        await this.repository.createAuditEvent({
          id: crypto.randomUUID(),
          request_id: event.request_id,
          user_hash: event.user_hash,
          user_id: Number.isInteger(Number(userId)) && Number(userId) > 0 ? Number(userId) : null,
          session_hash: event.session_hash,
          intent: event.intent,
          blocked_reason: event.blocked_reason,
          tool_called: event.tool_called,
          model_provider: event.model_provider,
          model_name: event.model_name,
          prompt_version: event.prompt_version,
          risk_level: event.risk_level,
          latency_ms: event.latency_ms,
          status: event.status,
          expires_at: computeExpiryDate(this.retentionDays),
        });
      } catch {
        // Persistence errors must never leak internals or break user escalation.
      }
    }

    return event;
  }
}
