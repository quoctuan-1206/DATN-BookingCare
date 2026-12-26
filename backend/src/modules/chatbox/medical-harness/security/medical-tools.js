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

  // 3b. Authenticated user's own FINALIZED medical records (never exposes DRAFT).
  registry.register({
    name: "get_my_medical_records",
    description: "Đọc danh sách bệnh án đã hoàn tất (FINALIZED) thuộc chính tài khoản bệnh nhân đã xác thực.",
    permission: ToolPermission.READ_ONLY,
    inputSchema: z.object({
      limit: z.number().int().min(1).max(5).optional().default(5),
    }).strict(),
    execute: async ({ limit }, identity) => {
      if (!prismaClient) return { records: [] };
      const rows = await prismaClient.medical_records.findMany({
        where: {
          status: "FINALIZED",
          appointments: { patient_profiles: { account_id: identity.authenticatedUserId } },
        },
        take: Math.min(limit, 5),
        orderBy: { created_at: "desc" },
        select: {
          id: true,
          diagnosis: true,
          conclusion: true,
          follow_up_date: true,
          finalized_at: true,
          created_at: true,
          appointments: {
            select: {
              id: true,
              booking_code: true,
              schedules: {
                select: {
                  work_date: true,
                  doctor_workplaces: {
                    select: {
                      specialties: { select: { name: true } },
                      clinics: { select: { name: true } },
                    },
                  },
                },
              },
            },
          },
          prescriptions: {
            where: { status: "ISSUED" },
            select: { id: true, version_number: true },
          },
        },
      });
      return {
        records: rows.map((row) => ({
          id: row.id,
          bookingCode: row.appointments?.booking_code || null,
          visitDate: row.appointments?.schedules?.work_date || row.created_at,
          specialty: row.appointments?.schedules?.doctor_workplaces?.specialties?.name || null,
          clinic: row.appointments?.schedules?.doctor_workplaces?.clinics?.name || null,
          diagnosis: row.diagnosis || null,
          conclusion: row.conclusion || null,
          followUpDate: row.follow_up_date || null,
          issuedPrescriptionCount: row.prescriptions?.length || 0,
        })),
      };
    },
  });

  // 3c. Authenticated user's own ISSUED prescriptions (never exposes DRAFT/VOIDED).
  registry.register({
    name: "get_my_prescriptions",
    description: "Đọc danh sách đơn thuốc đã phát hành (ISSUED) thuộc chính tài khoản bệnh nhân đã xác thực.",
    permission: ToolPermission.READ_ONLY,
    inputSchema: z.object({
      limit: z.number().int().min(1).max(5).optional().default(5),
    }).strict(),
    execute: async ({ limit }, identity) => {
      if (!prismaClient) return { prescriptions: [] };
      const rows = await prismaClient.prescriptions.findMany({
        where: {
          status: "ISSUED",
          medical_records: {
            status: "FINALIZED",
            appointments: { patient_profiles: { account_id: identity.authenticatedUserId } },
          },
        },
        take: Math.min(limit, 5),
        orderBy: { issued_at: "desc" },
        select: {
          id: true,
          medical_record_id: true,
          version_number: true,
          note: true,
          follow_up_days: true,
          issued_at: true,
          prescription_details: {
            take: 15,
            select: {
              quantity: true,
              dosage: true,
              instruction: true,
              medicines: { select: { name: true, unit: true } },
            },
          },
          medical_records: {
            select: {
              diagnosis: true,
              appointments: {
                select: {
                  booking_code: true,
                  schedules: {
                    select: {
                      work_date: true,
                      doctor_workplaces: {
                        select: { specialties: { select: { name: true } } },
                      },
                    },
                  },
                },
              },
            },
          },
        },
      });
      return {
        prescriptions: rows.map((row) => ({
          id: row.id,
          medicalRecordId: row.medical_record_id,
          bookingCode: row.medical_records?.appointments?.booking_code || null,
          visitDate: row.medical_records?.appointments?.schedules?.work_date || row.issued_at,
          specialty: row.medical_records?.appointments?.schedules?.doctor_workplaces?.specialties?.name || null,
          diagnosis: row.medical_records?.diagnosis || null,
          note: row.note || null,
          followUpDays: row.follow_up_days || null,
          items: (row.prescription_details || []).map((d) => ({
            medicine: d.medicines?.name || null,
            unit: d.medicines?.unit || null,
            quantity: d.quantity,
            dosage: d.dosage || null,
            instruction: d.instruction || null,
          })),
        })),
      };
    },
  });

  // 3d. Authenticated user's own clinical/lab orders.
  registry.register({
    name: "get_my_clinical_orders",
    description: "Đọc danh sách phiếu xét nghiệm và cận lâm sàng thuộc chính tài khoản bệnh nhân đã xác thực.",
    permission: ToolPermission.READ_ONLY,
    inputSchema: z.object({
      limit: z.number().int().min(1).max(5).optional().default(5),
    }).strict(),
    execute: async ({ limit }, identity) => {
      if (!prismaClient) return { orders: [] };
      const rows = await prismaClient.lab_orders.findMany({
        where: { patient_profiles: { account_id: identity.authenticatedUserId } },
        take: Math.min(limit, 5),
        orderBy: { ordered_at: "desc" },
        select: {
          id: true,
          booking_code: true,
          service_type: true,
          status: true,
          payment_status: true,
          payment_amount: true,
          ordered_at: true,
          completed_at: true,
          clinics: { select: { name: true } },
          lab_results: {
            take: 5,
            select: {
              service_name_snapshot: true,
              conclusion: true,
              result: true,
              unit: true,
              reference_range: true,
            },
          },
        },
      });
      return {
        orders: rows.map((row) => ({
          id: row.id,
          bookingCode: row.booking_code || null,
          serviceType: row.service_type,
          status: row.status,
          paymentStatus: row.payment_status || null,
          paymentAmount: row.payment_amount != null ? Number(row.payment_amount) : null,
          clinic: row.clinics?.name || null,
          orderedAt: row.ordered_at,
          completedAt: row.completed_at,
          results: row.status === "COMPLETED"
            ? (row.lab_results || []).map((r) => ({
                serviceName: r.service_name_snapshot || null,
                result: r.result || null,
                unit: r.unit || null,
                referenceRange: r.reference_range || null,
                conclusion: r.conclusion || null,
              }))
            : [],
        })),
      };
    },
  });

  // 3e. Authenticated user's own patient profiles (self & relatives, excluding sensitive IDs).
  registry.register({
    name: "get_my_patient_profiles",
    description: "Đọc danh sách hồ sơ người đi khám (bản thân và người thân) thuộc chính tài khoản đã xác thực.",
    permission: ToolPermission.READ_ONLY,
    inputSchema: z.object({
      limit: z.number().int().min(1).max(10).optional().default(5),
    }).strict(),
    execute: async ({ limit }, identity) => {
      if (!prismaClient) return { profiles: [] };
      const rows = await prismaClient.patient_profiles.findMany({
        where: { account_id: identity.authenticatedUserId },
        take: Math.min(limit, 10),
        orderBy: { id: "asc" },
        select: {
          id: true,
          full_name: true,
          relationship: true,
          gender: true,
          date_of_birth: true,
          blood_type: true,
        },
      });
      return { profiles: rows };
    },
  });

  // 3f. Authenticated user's own notifications.
  registry.register({
    name: "get_my_notifications",
    description: "Đọc danh sách thông báo gần đây thuộc chính tài khoản đã xác thực.",
    permission: ToolPermission.READ_ONLY,
    inputSchema: z.object({
      limit: z.number().int().min(1).max(10).optional().default(5),
    }).strict(),
    execute: async ({ limit }, identity) => {
      if (!prismaClient) return { notifications: [] };
      const rows = await prismaClient.notifications.findMany({
        where: { user_id: identity.authenticatedUserId },
        take: Math.min(limit, 10),
        orderBy: { created_at: "desc" },
        select: {
          id: true,
          title: true,
          content: true,
          type: true,
          is_read: true,
          created_at: true,
        },
      });
      return { notifications: rows };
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
      clinicName: z.string().trim().min(1).max(100).nullable().optional().default(null),
      district: z.string().trim().min(1).max(100).nullable().optional().default(null),
      maxPrice: z.number().int().min(0).max(50_000_000).nullable().optional().default(null),
    }).strict(),
    execute: async ({ intent, specialty, clinicName, district, maxPrice }) => {
      const result = await databaseRetriever({
        intent,
        retrievalMode: "DATABASE",
        filters: {
          specialty: specialty || null,
          doctorName: null,
          clinicName: clinicName || null,
          district: district || null,
          maxPrice: maxPrice ?? null,
        },
      });
      return {
        entityType: result?.entityType || null,
        items: (result?.items || []).slice(0, 5).map((item) => {
          const wp = item.workplaces?.[0] || null;
          return {
            id: item.id,
            name: item.name,
            degree: item.degree || null,
            position: item.position || null,
            clinicName: wp?.clinic?.name || null,
            address: item.address || wp?.clinic?.address || null,
            specialty: wp?.specialty?.name || null,
            consultationFee: wp?.consultation_fee ?? null,
            nextAvailableSlot: wp?.next_available_slot || null,
          };
        }),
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
      bookingUrl: "/doctors",
      specialty,
      reason,
      preferredDate,
    }),
  });

  return registry;
}
