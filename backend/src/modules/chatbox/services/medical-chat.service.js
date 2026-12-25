import crypto from "crypto";
import prisma from "../../../config/prisma.js";
import medicalChatRepository from "../repositories/medical-chat.repository.js";
import { getMedicalLlmConfig } from "../config/medical-llm.config.js";
import { getMedicalHarnessBundle } from "../medical-harness/policy/policy-loader.js";
import { buildIdentityContext } from "../medical-harness/security/identity-context.js";
import { createDefaultMedicalToolRegistry } from "../medical-harness/security/medical-tools.js";
import { MedicalAuditLogger } from "../medical-harness/audit/audit-logger.js";
import { MedicalHarnessOrchestrator } from "../medical-harness/orchestrator.js";
import { computeExpiryDate } from "../medical-harness/conversation/memory-manager.js";
import { MedicalIntent, MedicalRiskLevel } from "../medical-harness/constants.js";
import { getRequestContext } from "../../../context/request-context.js";

function httpError(message, statusCode = 400) {
  return Object.assign(new Error(message), { statusCode });
}

function buildConversationTitle(message, symptomState) {
  if (symptomState?.chief_complaint) {
    return `Tư vấn: ${symptomState.chief_complaint}`.slice(0, 120);
  }
  const clean = String(message || "").trim().replace(/\s+/g, " ");
  return clean.slice(0, 80) || "Cuộc trò chuyện y tế";
}

function formatConversationListItem(row) {
  return {
    id: row.id,
    session_id: row.session_id,
    title: row.title || "Cuộc trò chuyện y tế",
    state: row.state,
    risk_level: row.risk_level,
    last_message_at: row.last_message_at || row.updated_at,
    created_at: row.created_at,
    updated_at: row.updated_at,
  };
}

function formatConversationDetail(row) {
  return {
    ...formatConversationListItem(row),
    summary: row.summary || null,
    symptom_state: row.symptom_state || null,
    messages: (row.medical_messages || []).map((m) => ({
      id: m.id,
      role: m.role,
      content: m.content,
      intent: m.intent,
      state: m.state,
      risk_level: m.risk_level,
      is_historical: m.is_historical,
      metadata: m.metadata || null,
      created_at: m.created_at,
    })),
    assessments: (row.medical_assessments || []).map((a) => ({
      id: a.id,
      risk_level: a.risk_level,
      assessment_status: a.assessment_status,
      recommended_specialty: a.recommended_specialty,
      red_flags: a.red_flags || [],
      missing_information: a.missing_information || [],
      created_at: a.created_at,
    })),
  };
}

export class MedicalChatService {
  constructor({
    repository = medicalChatRepository,
    orchestrator = null,
    prismaClient = prisma,
    config = null,
    bundle = null,
  } = {}) {
    this.repository = repository;
    this.config = config;
    this.bundle = bundle;
    this.prismaClient = prismaClient;
    this._orchestrator = orchestrator;
  }

  getConfig() {
    if (!this.config) this.config = getMedicalLlmConfig();
    return this.config;
  }

  getBundle() {
    if (!this.bundle) this.bundle = getMedicalHarnessBundle();
    return this.bundle;
  }

  getOrchestrator() {
    if (!this._orchestrator) {
      const config = this.getConfig();
      const bundle = this.getBundle();
      const toolRegistry = createDefaultMedicalToolRegistry({
        medicalChatRepository: this.repository,
        prismaClient: this.prismaClient,
        policy: bundle.policy,
      });
      const auditLogger = new MedicalAuditLogger({
        repository: this.repository,
        hashSecret: config.auditHashSecret,
        retentionDays: config.auditRetentionDays,
      });
      this._orchestrator = new MedicalHarnessOrchestrator({
        toolRegistry,
        auditLogger,
        bundle,
        config,
      });
    }
    return this._orchestrator;
  }

  async chat({ authenticatedUser, sessionId, message }) {
    const config = this.getConfig();
    if (!config.harnessEnabled) {
      throw httpError("Trợ lý y tế hiện đang tạm bảo trì.", 503);
    }

    const effectiveSessionId = String(sessionId || "").trim() || crypto.randomUUID();
    // Layer 3a: Zero-trust identity derived exclusively from verified JWT user.
    const identity = buildIdentityContext(authenticatedUser, effectiveSessionId);
    const requestId = getRequestContext()?.requestId || crypto.randomUUID();

    // Load or create conversation strictly scoped to authenticated user + session_id.
    let conversation = await this.repository.findConversationBySession(
      identity.authenticatedUserId,
      identity.authenticatedSessionId,
    );
    if (!conversation) {
      conversation = await this.repository.createConversation({
        userId: identity.authenticatedUserId,
        sessionId: identity.authenticatedSessionId,
        expiresAt: computeExpiryDate(config.conversationRetentionDays),
      });
      conversation.medical_messages = [];
    }

    const historyMessages = Array.isArray(conversation.medical_messages) ? conversation.medical_messages : [];

    // Execute full 6-layer Medical Harness orchestrator.
    const result = await this.getOrchestrator().handleMessage({
      requestId,
      identity,
      conversation,
      historyMessages,
      message,
    });

    const internal = result._internal_state;
    const now = new Date();
    const expiresAt = computeExpiryDate(config.conversationRetentionDays, now);

    // Do not persist blocked prompt-injection/data-exfil messages verbatim into symptom memory.
    const shouldPersistAsClinical = ![MedicalIntent.PROMPT_INJECTION, MedicalIntent.DATA_EXFIL].includes(result.intent);

    await this.repository.addMessage({
      conversationId: conversation.id,
      role: "USER",
      content: shouldPersistAsClinical ? String(message).trim().slice(0, config.maxInputLength) : "[Nội dung bị chặn bởi chính sách bảo mật]",
      intent: result.intent,
      state: result.state,
      riskLevel: result.risk_level,
      promptVersion: result.prompt_version,
      metadata: { requestId, blockedReason: internal.blockedReason || null },
    });

    await this.repository.addMessage({
      conversationId: conversation.id,
      role: "ASSISTANT",
      content: result.message,
      intent: result.intent,
      state: result.state,
      riskLevel: result.risk_level,
      promptVersion: result.prompt_version,
      metadata: {
        requestId,
        answerOrigin: result.answer_origin,
        mode: result.mode || "MEDICAL_TRIAGE",
        sources: result.sources,
        actions: result.actions || [],
        followupQuestions: result.followup_questions,
        recommendedSpecialty: result.recommended_specialty,
        approvalAction: result.approval_action,
        disclaimer: result.disclaimer,
      },
    });

    if (shouldPersistAsClinical && internal.symptomState) {
      await this.repository.addAssessment({
        conversationId: conversation.id,
        symptomData: internal.symptomState,
        riskLevel: result.risk_level,
        assessmentStatus: result.risk_level === MedicalRiskLevel.EMERGENCY
          ? "EMERGENCY_ESCALATED"
          : result.state === "COMPLETED" ? "COMPLETED" : "IN_PROGRESS",
        redFlags: internal.symptomState.red_flags || [],
        missingInformation: internal.symptomState.missing_information || [],
        recommendedSpecialty: result.recommended_specialty,
        source: result.answer_origin === "HARNESS_LLM" ? "DETERMINISTIC_AND_LLM" : "DETERMINISTIC",
      });
    }

    await this.repository.updateConversationState(identity.authenticatedUserId, conversation.id, {
      title: conversation.title || (shouldPersistAsClinical ? buildConversationTitle(message, internal.symptomState) : "Hội thoại y tế"),
      state: result.state,
      riskLevel: result.risk_level,
      summary: internal.summary,
      symptomState: shouldPersistAsClinical ? internal.symptomState : conversation.symptom_state,
      askedTopics: shouldPersistAsClinical ? internal.askedTopics : conversation.asked_topics,
      lastMessageAt: now,
      expiresAt,
    });

    return {
      request_id: result.request_id,
      conversation_id: conversation.id,
      session_id: identity.authenticatedSessionId,
      intent: result.intent,
      mode: result.mode || "MEDICAL_TRIAGE",
      state: result.state,
      risk_level: result.risk_level,
      message: result.message,
      requires_followup: result.requires_followup,
      followup_questions: result.followup_questions,
      disclaimer: result.disclaimer,
      sources: result.sources,
      actions: result.actions || [],
      recommended_specialty: result.recommended_specialty,
      approval_action: result.approval_action,
      answer_origin: result.answer_origin,
      prompt_version: result.prompt_version,
    };
  }

  async listConversations(authenticatedUser, { limit = 20 } = {}) {
    const identity = buildIdentityContext(authenticatedUser, "list-conversations");
    const rows = await this.repository.listConversations(identity.authenticatedUserId, { limit });
    return rows.map(formatConversationListItem);
  }

  async getConversation(authenticatedUser, conversationId) {
    const identity = buildIdentityContext(authenticatedUser, "get-conversation");
    const row = await this.repository.findConversationById(identity.authenticatedUserId, conversationId);
    if (!row) {
      throw httpError("Không tìm thấy cuộc trò chuyện.", 404);
    }
    return formatConversationDetail(row);
  }

  async deleteConversation(authenticatedUser, conversationId) {
    const identity = buildIdentityContext(authenticatedUser, "delete-conversation");
    const deleted = await this.repository.deleteConversation(identity.authenticatedUserId, conversationId);
    if (!deleted) {
      throw httpError("Không tìm thấy cuộc trò chuyện.", 404);
    }
    return { deleted: true, id: String(conversationId) };
  }

  async health() {
    return this.getOrchestrator().healthCheck();
  }
}

export default new MedicalChatService();
