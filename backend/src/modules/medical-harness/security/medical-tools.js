import { z } from "zod";
import { ToolPermission } from "../constants.js";
import { MedicalToolRegistry } from "./tool-registry.js";
import { retrieveKnowledge } from "../../ai/knowledge/knowledge.retriever.js";
import { retrieveDatabase } from "../../ai/retrieval/database.retriever.js";
import { findPatientGuide } from "../../ai/knowledge/patient-guides.js";

function mapVerifiedKnowledgeSources(knowledgeResult) {
  if (!knowledgeResult?.items?.length) return [];
  return knowledgeResult.items.slice(0, 5).flatMap((item) => {
    if (item.sourceType === "SYSTEM_GUIDE") {
      const guide = typeof item.documentId === "string" ? findPatientGuide(item.documentId) : null;
      if (!guide || item.url !== guide.sourceUrl) return [];
      return [{
        id: guide.id,
        type: "SYSTEM_GUIDE",
        title: guide.title,
        url: guide.sourceUrl,
        excerpt: String(item.content || "").slice(0, 600),
      }];
    }
    if (item.sourceType === "ARTICLE" && /^article-\d+$/.test(item.documentId || "")) {
      const articleId = item.documentId.slice("article-".length);
      return [{
        id: item.documentId,
        type: "ARTICLE",
        title: String(item.title || "").slice(0, 200),
        url: item.url === `/articles/${articleId}` ? item.url : null,
        excerpt: String(item.content || "").slice(0, 600),
      }];
    }
    return [];
  });
}

export function createDefaultMedicalToolRegistry({
  medicalChatRepository = null,
  prismaClient = null,
  knowledgeRetriever = retrieveKnowledge,
  databaseRetriever = retrieveDatabase,
  policy = null,
} = {}) {
  const registry = new MedicalToolRegistry({
    allowedReadOnly: policy?.tools?.read_only || null,
    allowedApproval: policy?.tools?.require_approval || null,
  });

  // 1. Authenticated user's own conversations (strict ownership by identity.authenticatedUserId).
  registry.register({
    name: "get_my_conversations",
    description: "Lấy danh sách cuộc trò chuyện y tế của chính người dùng đã xác thực.",
    permission: ToolPermission.READ_ONLY,
    inputSchema: z.object({
      limit: z.number().int().min(1).max(10).optional().default(5),
    }).strict(),
    execute: async ({ limit }, identity) => {
      if (!medicalChatRepository) return { conversations: [] };
      const rows = await medicalChatRepository.listConversations(identity.authenticatedUserId, { limit });
      return {
        conversations: rows.map((row) => ({
          id: row.id,
          sessionId: row.session_id,
          title: row.title,
          state: row.state,
          riskLevel: row.risk_level,
          updatedAt: row.updated_at,
        })),
      };
    },
  });

  // 2. Authenticated user's own recorded health summary (allergies, chronic conditions, recent vitals).
  registry.register({
    name: "get_my_health_summary",
    description: "Đọc tóm tắt thông tin sức khỏe tự ghi nhận (dị ứng, bệnh nền, chỉ số mới nhất) thuộc chính tài khoản đã xác thực.",
    permission: ToolPermission.READ_ONLY,
    inputSchema: z.object({
      limit: z.number().int().min(1).max(10).optional().default(5),
    }).strict(),
    execute: async ({ limit }, identity) => {
      if (!prismaClient) return { profiles: [] };
      // Parameterized ORM query strictly scoped to account_id === identity.authenticatedUserId.
      const profiles = await prismaClient.patient_profiles.findMany({
        where: { account_id: identity.authenticatedUserId },
        take: Math.min(limit, 5),
        orderBy: { id: "asc" },
        select: {
          id: true,
          relationship: true,
          gender: true,
          blood_type: true,
          allergies: {
            where: { deleted_at: null },
            take: 10,
            select: { allergen: true, severity: true, reaction: true },
          },
          conditions: {
            where: { deleted_at: null },
            take: 10,
            select: { name: true, status: true },
          },
          vitals: {
            where: { deleted_at: null },
            take: 5,
            orderBy: { measured_at: "desc" },
            select: { type: true, value: true, secondary_value: true, unit: true, measured_at: true },
          },
        },
      });
      return { profiles };
    },
  });

  // 3. Authenticated user's own upcoming/recent appointments.
  registry.register({
    name: "get_my_appointments",
    description: "Đọc danh sách lịch hẹn thuộc chính tài khoản bệnh nhân đã xác thực.",
    permission: ToolPermission.READ_ONLY,
    inputSchema: z.object({
      limit: z.number().int().min(1).max(5).optional().default(5),
    }).strict(),
    execute: async ({ limit }, identity) => {
      if (!prismaClient) return { appointments: [] };
      const rows = await prismaClient.appointments.findMany({
        where: { patient_profiles: { account_id: identity.authenticatedUserId } },
        take: Math.min(limit, 5),
        orderBy: { created_at: "desc" },
        select: {
          id: true,
          booking_code: true,
          status: true,
          consultation_type: true,
          created_at: true,
          schedules: {
            select: {
              work_date: true,
              start_time: true,
              doctor_workplaces: {
                select: {
                  specialties: { select: { name: true } },
                  clinics: { select: { name: true } },
                },
              },
            },
          },
        },
      });
      return { appointments: rows };
    },
  });

  // 4. Approved published medical knowledge search (reuses existing RAG retriever).
  registry.register({
    name: "search_medical_knowledge",
    description: "Tìm bài viết y khoa đã xuất bản và hướng dẫn sử dụng MediUTE.",
    permission: ToolPermission.READ_ONLY,
    inputSchema: z.object({
      query: z.string().trim().min(2).max(300),
      limit: z.number().int().min(1).max(5).optional().default(3),
      includeGuides: z.boolean().optional().default(true),
    }).strict(),
    execute: async ({ query, limit, includeGuides }) => {
      const sourceTypes = includeGuides ? ["ARTICLE", "SYSTEM_GUIDE"] : ["ARTICLE"];
      const result = await knowledgeRetriever({ query, sourceTypes, limit });
      return {
        returnedCount: result?.returnedCount || 0,
        sources: mapVerifiedKnowledgeSources(result),
      };
    },
  });

  // 5. Public directory lookup (doctors, clinics, specialties) with strict allowlisted filters.
  registry.register({
    name: "search_directory",
    description: "Tra cứu bác sĩ, phòng khám hoặc chuyên khoa công khai trên MediUTE.",
    permission: ToolPermission.READ_ONLY,
    inputSchema: z.object({
      intent: z.enum(["SEARCH_DOCTOR", "SEARCH_CLINIC", "SEARCH_SPECIALTY"]),
      specialty: z.string().trim().min(1).max(100).nullable().optional().default(null),
      district: z.string().trim().min(1).max(100).nullable().optional().default(null),
      maxPrice: z.number().int().min(0).max(50_000_000).nullable().optional().default(null),
    }).strict(),
    execute: async ({ intent, specialty, district, maxPrice }) => {
      const result = await databaseRetriever({
        intent,
        retrievalMode: "DATABASE",
        filters: {
          specialty: specialty || null,
          doctorName: null,
          clinicName: null,
          district: district || null,
          maxPrice: maxPrice ?? null,
        },
      });
      return {
        entityType: result?.entityType || null,
        items: (result?.items || []).slice(0, 5).map((item) => ({
          id: item.id,
          name: item.name,
          address: item.address || null,
          specialty: item.workplaces?.[0]?.specialty?.name || null,
          consultationFee: item.workplaces?.[0]?.consultation_fee ?? null,
        })),
      };
    },
  });

  // 6. Approval-required action (never executes autonomously from chat/LLM).
  registry.register({
    name: "request_appointment_booking",
    description: "Chuẩn bị đề xuất đặt lịch khám; yêu cầu người dùng xác nhận trực tiếp trên giao diện đặt lịch.",
    permission: ToolPermission.REQUIRE_APPROVAL,
    inputSchema: z.object({
      specialty: z.string().trim().min(1).max(100),
      reason: z.string().trim().min(2).max(300),
      preferredDate: z.string().trim().regex(/^\d{4}-\d{2}-\d{2}$/).nullable().optional().default(null),
    }).strict(),
    execute: async ({ specialty, reason, preferredDate }) => ({
      action: "NAVIGATE_TO_BOOKING",
      bookingUrl: "/booking",
      specialty,
      reason,
      preferredDate,
    }),
  });

  return registry;
}
