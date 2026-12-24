import { z } from "zod";
import { getMedicalLlmConfig } from "../config/medical-llm.config.js";

function resolveMaxLength() {
  try {
    return getMedicalLlmConfig().maxInputLength;
  } catch {
    return 4_000;
  }
}

// Strict schema: rejects forged identity fields (user_id, role, account_id, etc.)
// and any unexpected properties in request payloads.
export function createMedicalChatRequestSchema(maxLength = resolveMaxLength()) {
  return z.object({
    session_id: z
      .string()
      .trim()
      .min(1, "session_id không được để trống")
      .max(64, "session_id quá dài")
      .regex(/^[A-Za-z0-9_-]+$/, "session_id chỉ được chứa chữ cái, số, dấu gạch ngang hoặc gạch dưới")
      .optional(),
    message: z
      .string()
      .trim()
      .min(1, "Vui lòng nhập nội dung tin nhắn")
      .max(maxLength, `Tin nhắn tối đa ${maxLength} ký tự`),
  }).strict();
}

export const conversationIdParamSchema = z.object({
  id: z.string().uuid("Mã cuộc trò chuyện không hợp lệ"),
}).strict();

export const listConversationsQuerySchema = z.object({
  limit: z.preprocess(
    (v) => (v === undefined ? 20 : Number(v)),
    z.number().int().min(1).max(50),
  ).optional().default(20),
}).strict();

export const medicalChatRequestSchema = createMedicalChatRequestSchema();
