import test from "node:test";
import assert from "node:assert/strict";
import axiosClient from "../../../api/axios.js";
import medicalChatService from "./medical-chat.service.js";

test("medical chat service sends only session_id and message and parses structured triage data", async () => {
  const originalPost = axiosClient.post;
  let capturedArgs = null;
  axiosClient.post = async (...args) => {
    capturedArgs = args;
    return {
      data: {
        success: true,
        data: {
          request_id: "req-1",
          conversation_id: "conv-1",
          session_id: "sess-1",
          intent: "IN_SCOPE",
          state: "CLARIFYING",
          risk_level: "INSUFFICIENT_INFORMATION",
          message: "Bạn bị đau đầu từ khi nào?",
          requires_followup: true,
          followup_questions: ["Bạn bị từ khi nào?"],
          disclaimer: "Thông tin chỉ mang tính tham khảo...",
          sources: [],
          recommended_specialty: "Thần kinh",
        },
      },
    };
  };

  try {
    const result = await medicalChatService.sendMessage({
      sessionId: "sess-1",
      message: "Tôi bị đau đầu",
      user_id: 999, // ignored by service contract
      role: "Admin", // ignored by service contract
    });
    assert.equal(capturedArgs[0], "/medical/chat");
    assert.deepEqual(capturedArgs[1], { message: "Tôi bị đau đầu", session_id: "sess-1" });
    assert.equal("user_id" in capturedArgs[1], false);
    assert.equal("role" in capturedArgs[1], false);
    assert.equal(result.conversationId, "conv-1");
    assert.equal(result.riskLevel, "INSUFFICIENT_INFORMATION");
    assert.equal(result.requiresFollowup, true);
    assert.equal(result.recommendedSpecialty, "Thần kinh");
  } finally {
    axiosClient.post = originalPost;
  }
});

test("medical chat service handles emergency responses and rejects malformed payloads", async () => {
  const originalPost = axiosClient.post;
  try {
    axiosClient.post = async () => ({
      data: {
        success: true,
        data: {
          request_id: "req-em",
          conversation_id: "conv-em",
          session_id: "sess-em",
          intent: "EMERGENCY",
          state: "EMERGENCY",
          risk_level: "EMERGENCY",
          message: "Gọi 115 ngay lập tức.",
          requires_followup: false,
          disclaimer: null,
        },
      },
    });
    const emergency = await medicalChatService.sendMessage({ sessionId: "sess-em", message: "Khó thở dữ dội" });
    assert.equal(emergency.intent, "EMERGENCY");
    assert.equal(emergency.riskLevel, "EMERGENCY");

    axiosClient.post = async () => ({ data: { success: true, data: { message: null } } });
    await assert.rejects(
      medicalChatService.sendMessage({ sessionId: "sess-em", message: "test" }),
      /Invalid medical chat response/,
    );
  } finally {
    axiosClient.post = originalPost;
  }
});

test("medical chat service lists, gets, and deletes conversations", async () => {
  const originalGet = axiosClient.get;
  const originalDelete = axiosClient.delete;
  try {
    axiosClient.get = async (url) => {
      if (url === "/medical/conversations") return { data: { success: true, data: [{ id: "c-1" }] } };
      return { data: { success: true, data: { id: "c-1", messages: [] } } };
    };
    axiosClient.delete = async () => ({ data: { success: true, data: { deleted: true, id: "c-1" } } });

    const list = await medicalChatService.listConversations();
    assert.equal(list.length, 1);
    const detail = await medicalChatService.getConversation("c-1");
    assert.equal(detail.id, "c-1");
    const del = await medicalChatService.deleteConversation("c-1");
    assert.equal(del.deleted, true);
  } finally {
    axiosClient.get = originalGet;
    axiosClient.delete = originalDelete;
  }
});
