import medicalChatService from "../services/medical-chat.service.js";
import {
  conversationIdParamSchema,
  createMedicalChatRequestSchema,
  listConversationsQuerySchema,
} from "../validators/medical.validator.js";
import { ZodError } from "zod";

function formatValidationError(res, error) {
  return res.status(400).json({
    success: false,
    message: "Dữ liệu yêu cầu không hợp lệ.",
    errors: error.issues.map((issue) => ({
      field: issue.path.join(".") || "body",
      code: issue.code,
      message: issue.code === "unrecognized_keys"
        ? "Không chấp nhận trường dữ liệu ngoài schema (bao gồm user_id hoặc role)."
        : issue.message,
    })),
  });
}

export class MedicalController {
  constructor(service = medicalChatService) {
    this.service = service;
  }

  chat = async (req, res, next) => {
    try {
      const schema = createMedicalChatRequestSchema();
      const parsed = schema.safeParse(req.body);
      if (!parsed.success) {
        return formatValidationError(res, parsed.error);
      }

      const data = await this.service.chat({
        authenticatedUser: req.user,
        sessionId: parsed.data.session_id,
        message: parsed.data.message,
      });

      return res.json({
        success: true,
        data,
      });
    } catch (error) {
      if (error instanceof ZodError) return formatValidationError(res, error);
      return next(error);
    }
  };

  listConversations = async (req, res, next) => {
    try {
      const parsed = listConversationsQuerySchema.safeParse(req.query);
      if (!parsed.success) return formatValidationError(res, parsed.error);
      const data = await this.service.listConversations(req.user, parsed.data);
      return res.json({ success: true, data });
    } catch (error) {
      return next(error);
    }
  };

  getConversation = async (req, res, next) => {
    try {
      const parsed = conversationIdParamSchema.safeParse(req.params);
      if (!parsed.success) return formatValidationError(res, parsed.error);
      const data = await this.service.getConversation(req.user, parsed.data.id);
      return res.json({ success: true, data });
    } catch (error) {
      return next(error);
    }
  };

  deleteConversation = async (req, res, next) => {
    try {
      const parsed = conversationIdParamSchema.safeParse(req.params);
      if (!parsed.success) return formatValidationError(res, parsed.error);
      const data = await this.service.deleteConversation(req.user, parsed.data.id);
      return res.json({ success: true, data });
    } catch (error) {
      return next(error);
    }
  };

  health = async (_req, res) => {
    try {
      const data = await this.service.health();
      return res.status(data.status === "ok" ? 200 : 503).json({
        success: data.status === "ok",
        data,
      });
    } catch {
      return res.status(503).json({
        success: false,
        data: { status: "degraded" },
      });
    }
  };
}

export default new MedicalController();
