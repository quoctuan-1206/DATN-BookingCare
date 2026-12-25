import crypto from "crypto";
import prisma from "../../../config/prisma.js";

/**
 * Persistence repository for the Medical Harness Agent.
 * Every conversation read/update/delete enforces strict `user_id` ownership.
 */
export class MedicalChatRepository {
  constructor(prismaClient = prisma) {
    this.db = prismaClient;
  }

  async findConversationBySession(userId, sessionId) {
    return this.db.medical_conversations.findFirst({
      where: {
        user_id: Number(userId),
        session_id: String(sessionId),
        deleted_at: null,
      },
      include: {
        medical_messages: {
          orderBy: { created_at: "asc" },
          take: 100,
        },
      },
    });
  }

  async findConversationById(userId, conversationId) {
    return this.db.medical_conversations.findFirst({
      where: {
        id: String(conversationId),
        user_id: Number(userId),
        deleted_at: null,
      },
      include: {
        medical_messages: {
          orderBy: { created_at: "asc" },
          take: 200,
        },
        medical_assessments: {
          orderBy: { created_at: "desc" },
          take: 10,
        },
      },
    });
  }

  async listConversations(userId, { limit = 20 } = {}) {
    return this.db.medical_conversations.findMany({
      where: {
        user_id: Number(userId),
        deleted_at: null,
      },
      orderBy: { updated_at: "desc" },
      take: Math.min(Math.max(1, Number(limit) || 20), 50),
      select: {
        id: true,
        session_id: true,
        title: true,
        state: true,
        risk_level: true,
        last_message_at: true,
        created_at: true,
        updated_at: true,
      },
    });
  }

  async createConversation({ userId, sessionId, title = null, expiresAt = null }) {
    return this.db.medical_conversations.create({
      data: {
        id: crypto.randomUUID(),
        user_id: Number(userId),
        session_id: String(sessionId),
        title: title ? String(title).slice(0, 160) : null,
        expires_at: expiresAt,
      },
    });
  }

  async updateConversationState(userId, conversationId, data) {
    const result = await this.db.medical_conversations.updateMany({
      where: {
        id: String(conversationId),
        user_id: Number(userId),
        deleted_at: null,
      },
      data: {
        ...(data.title !== undefined ? { title: data.title ? String(data.title).slice(0, 160) : null } : {}),
        ...(data.state !== undefined ? { state: data.state } : {}),
        ...(data.riskLevel !== undefined ? { risk_level: data.riskLevel } : {}),
        ...(data.summary !== undefined ? { summary: data.summary } : {}),
        ...(data.symptomState !== undefined ? { symptom_state: data.symptomState } : {}),
        ...(data.askedTopics !== undefined ? { asked_topics: data.askedTopics } : {}),
        ...(data.lastMessageAt !== undefined ? { last_message_at: data.lastMessageAt } : {}),
        ...(data.expiresAt !== undefined ? { expires_at: data.expiresAt } : {}),
        updated_at: new Date(),
      },
    });
    return result.count > 0;
  }

  async addMessage({
    conversationId,
    role,
    content,
    intent = null,
    state = null,
    riskLevel = null,
    isHistorical = false,
    promptVersion = null,
    metadata = null,
  }) {
    return this.db.medical_messages.create({
      data: {
        id: crypto.randomUUID(),
        conversation_id: String(conversationId),
        role,
        content: String(content),
        intent,
        state,
        risk_level: riskLevel,
        is_historical: Boolean(isHistorical),
        prompt_version: promptVersion,
        metadata: metadata ?? undefined,
      },
    });
  }

  async addAssessment({
    conversationId,
    symptomData,
    riskLevel,
    assessmentStatus = "IN_PROGRESS",
    redFlags = null,
    missingInformation = null,
    recommendedSpecialty = null,
    source = "DETERMINISTIC_AND_LLM",
  }) {
    return this.db.medical_assessments.create({
      data: {
        id: crypto.randomUUID(),
        conversation_id: String(conversationId),
        symptom_data: symptomData,
        risk_level: riskLevel,
        assessment_status: assessmentStatus,
        red_flags: redFlags ?? undefined,
        missing_information: missingInformation ?? undefined,
        recommended_specialty: recommendedSpecialty,
        source,
      },
    });
  }

  async deleteConversation(userId, conversationId) {
    const result = await this.db.medical_conversations.deleteMany({
      where: {
        id: String(conversationId),
        user_id: Number(userId),
      },
    });
    return result.count > 0;
  }

  async createAuditEvent(data) {
    return this.db.medical_audit_events.create({ data });
  }

  async purgeExpiredRecords(now = new Date()) {
    const [conversations, audits] = await Promise.all([
      this.db.medical_conversations.deleteMany({
        where: { expires_at: { lte: now } },
      }),
      this.db.medical_audit_events.deleteMany({
        where: { expires_at: { lte: now } },
      }),
    ]);
    return {
      deletedConversations: conversations.count,
      deletedAudits: audits.count,
    };
  }
}

export default new MedicalChatRepository();
