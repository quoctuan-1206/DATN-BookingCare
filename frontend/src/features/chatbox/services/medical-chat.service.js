import axiosClient from "../../../api/axios.js";

export const MEDICAL_CHAT_MAX_MESSAGE_LENGTH = 4000;
const MEDICAL_CHAT_TIMEOUT_MS = 65000;

export function createMedicalSessionId() {
  if (typeof globalThis.crypto?.randomUUID === "function") {
    return globalThis.crypto.randomUUID();
  }
  return `med-${Date.now()}-${Math.random().toString(36).slice(2, 10)}`;
}

const medicalChatService = {
  async sendMessage({ sessionId, message }) {
    // Never include user_id or role in payload — backend derives identity from JWT only.
    const payload = { message };
    if (sessionId) payload.session_id = sessionId;

    const response = await axiosClient.post("/medical/chat", payload, {
      timeout: MEDICAL_CHAT_TIMEOUT_MS,
    });
    const data = response.data?.data;
    if (!response.data?.success || typeof data?.message !== "string") {
      throw new Error("Invalid medical chat response");
    }
    return {
      requestId: data.request_id || null,
      conversationId: data.conversation_id || null,
      sessionId: data.session_id || sessionId || null,
      intent: data.intent || "AMBIGUOUS",
      mode: data.mode || "MEDICAL_TRIAGE",
      state: data.state || "INITIAL",
      riskLevel: data.risk_level || "INSUFFICIENT_INFORMATION",
      message: data.message,
      requiresFollowup: Boolean(data.requires_followup),
      followupQuestions: Array.isArray(data.followup_questions) ? data.followup_questions : [],
      disclaimer: typeof data.disclaimer === "string" ? data.disclaimer : null,
      sources: Array.isArray(data.sources) ? data.sources : [],
      actions: Array.isArray(data.actions) ? data.actions : [],
      recommendedSpecialty: data.recommended_specialty || null,
      approvalAction: data.approval_action || null,
      answerOrigin: data.answer_origin || null,
      promptVersion: data.prompt_version || null,
    };
  },

  async listConversations(limit = 20) {
    const response = await axiosClient.get("/medical/conversations", { params: { limit } });
    if (!response.data?.success || !Array.isArray(response.data?.data)) {
      throw new Error("Invalid conversations response");
    }
    return response.data.data;
  },

  async getConversation(conversationId) {
    const response = await axiosClient.get(`/medical/conversations/${encodeURIComponent(conversationId)}`);
    if (!response.data?.success || !response.data?.data?.id) {
      throw new Error("Invalid conversation detail response");
    }
    return response.data.data;
  },

  async deleteConversation(conversationId) {
    const response = await axiosClient.delete(`/medical/conversations/${encodeURIComponent(conversationId)}`);
    if (!response.data?.success) {
      throw new Error("Failed to delete conversation");
    }
    return response.data.data;
  },

  async getHealth() {
    const response = await axiosClient.get("/medical/health", { timeout: 6000 });
    return response.data?.data || null;
  },
};

export default medicalChatService;
