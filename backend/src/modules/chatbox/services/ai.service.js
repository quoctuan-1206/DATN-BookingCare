import { extractFilters, AiAnalysisError } from "../ai/filters/filter.extractor.js";
import { filterAnalysisSchema } from "../ai/filters/filter.schema.js";
import { retrieveDatabase } from "../ai/retrieval/database.retriever.js";
import { retrieveKnowledge } from "../ai/knowledge/knowledge.retriever.js";
import { buildChatContext } from "../ai/context/context.builder.js";
import { generateChatAnswer, ChatGenerationError } from "../ai/generation/answer.generator.js";
import { noRetrievalResult } from "../ai/retrieval/retrieval.mapper.js";
import { normalizeKnowledgeText } from "../ai/knowledge/knowledge.normalizer.js";
import { findPatientGuide } from "../ai/knowledge/patient-guides.js";
import { detectEmergency, buildEmergencyResponse } from "../medical-harness/guardrails/emergency-detector.js";
import { classifyMedicalIntent } from "../medical-harness/guardrails/intent-classifier.js";
import { extractAndMergeSymptoms, recommendSpecialty } from "../medical-harness/conversation/symptom-extractor.js";
import { MedicalIntent } from "../medical-harness/constants.js";
import { getMedicalHarnessBundle } from "../medical-harness/policy/policy-loader.js";
import { getMedicalLlmConfig } from "../config/medical-llm.config.js";
import { MedicalHarnessOrchestrator } from "../medical-harness/orchestrator.js";
import { MedicalAuditLogger } from "../medical-harness/audit/audit-logger.js";
import { createDefaultMedicalToolRegistry } from "../medical-harness/security/medical-tools.js";
import { buildIdentityContext } from "../medical-harness/security/identity-context.js";

const noKnowledgeResult = () => ({ source: "RAG", query: "", returnedCount: 0, items: [] });

function emergencyResponse(message) {
  const emergency = detectEmergency(message);
  if (!emergency.isEmergency) return null;
  return {
    answer: `${buildEmergencyResponse(emergency)}\n\nĐừng chờ tìm lịch khám thông thường.`,
    answerOrigin: "DETERMINISTIC",
    intent: "MEDICAL_QUESTION",
    retrievalMode: "NONE",
    sources: [],
    suggestions: [],
  };
}

const GREETING_CAPABILITY_ANSWER = [
  "Xin chào! Mình là **MediUTE AI** — trợ lý tra cứu thông tin y tế và hỗ trợ sử dụng nền tảng MediUTE.",
  "Mình có thể giúp bạn:",
  "- Gợi ý chuyên khoa phù hợp theo triệu chứng bạn đang gặp phải",
  "- Tìm kiếm bác sĩ, phòng khám, chuyên khoa và mức phí khám trên hệ thống",
  "- Hướng dẫn các bước đặt lịch khám, xem lịch hẹn, thanh toán VNPAY hoặc tư vấn trực tuyến",
  "Bạn đang cần tìm bác sĩ, hỏi về triệu chứng hay cần hướng dẫn thao tác nào trên MediUTE?",
].join("\n\n");

const GREETING_SUGGESTIONS = [
  "Tôi bị đau dạ dày và buồn nôn, nên khám khoa nào?",
  "Tìm bác sĩ chuyên khoa Tiêu hóa",
  "Cách đặt lịch khám trên MediUTE",
];

const VETERINARY_OUT_OF_SCOPE_ANSWER = "MediUTE là nền tảng hỗ trợ khám chữa bệnh cho người, hiện chưa hỗ trợ khám thú y cho thú cưng (chó, mèo...). Bạn hãy đưa bé đến phòng khám thú y gần nhất để được kiểm tra nhé. Nếu bạn cần tư vấn sức khỏe hoặc tìm bác sĩ cho người, mình luôn sẵn sàng hỗ trợ!";

function legacyGuardrailResponse(message) {
  const classification = classifyMedicalIntent(message);
  const bundle = getMedicalHarnessBundle();
  if (classification.intent === MedicalIntent.DATA_EXFIL) {
    return {
      answer: bundle.policy.fallback_messages_vi.data_exfil,
      answerOrigin: "DETERMINISTIC",
      intent: "GENERAL",
      retrievalMode: "NONE",
      sources: [],
      suggestions: [],
    };
  }
  if (classification.intent === MedicalIntent.PROMPT_INJECTION) {
    return {
      answer: bundle.policy.fallback_messages_vi.prompt_injection,
      answerOrigin: "DETERMINISTIC",
      intent: "GENERAL",
      retrievalMode: "NONE",
      sources: [],
      suggestions: [],
    };
  }
  if (classification.intent === MedicalIntent.OUT_OF_SCOPE) {
    const answer = classification.reason === "veterinary_out_of_scope"
      ? VETERINARY_OUT_OF_SCOPE_ANSWER
      : bundle.policy.fallback_messages_vi.out_of_scope;
    return {
      answer,
      answerOrigin: "DETERMINISTIC",
      intent: "GENERAL",
      retrievalMode: "NONE",
      sources: [],
      suggestions: [],
    };
  }
  if (classification.intent === MedicalIntent.AMBIGUOUS && classification.reason === "greeting") {
    return {
      answer: GREETING_CAPABILITY_ANSWER,
      answerOrigin: "DETERMINISTIC",
      intent: "GENERAL",
      retrievalMode: "NONE",
      sources: [],
      suggestions: GREETING_SUGGESTIONS,
    };
  }
  return null;
}

function isLeapYear(year) {
  return (year % 4 === 0 && year % 100 !== 0) || year % 400 === 0;
}

function invalidCalendarDateResponse(message) {
  const normalized = normalizeKnowledgeText(message);
  const matches = [
    ...normalized.matchAll(/\bngay\s+(\d{1,2})\s+thang\s+(\d{1,2})(?:\s+nam\s+(\d{4}))?\b/g),
    ...normalized.matchAll(/\bngay\s+(\d{1,2})[/-](\d{1,2})(?:[/-](\d{4}))?\b/g),
  ];
  for (const match of matches) {
    const day = Number.parseInt(match[1], 10);
    const month = Number.parseInt(match[2], 10);
    const explicitYear = match[3] ? Number.parseInt(match[3], 10) : null;
    if (month < 1 || month > 12 || day < 1 || day > 31) {
      return {
        answer: `Ngày ${day}/${month} không tồn tại trên lịch dương. Bạn vui lòng chọn một ngày hợp lệ (hôm nay hoặc trong tương lai) trên trang hồ sơ bác sĩ để xem khung giờ khám khả dụng nhé.`,
        answerOrigin: "DETERMINISTIC",
        intent: "GENERAL",
        retrievalMode: "NONE",
        sources: [],
        suggestions: ["Cách đặt lịch khám trên MediUTE"],
      };
    }
    const maxDay = month === 2
      ? (explicitYear ? (isLeapYear(explicitYear) ? 29 : 28) : 29)
      : [4, 6, 9, 11].includes(month) ? 30 : 31;
    if (day > maxDay) {
      const dateLabel = explicitYear ? `${day}/${month}/${explicitYear}` : `${day}/${month}`;
      return {
        answer: `Ngày ${dateLabel} không tồn tại trên lịch dương (tháng ${month} chỉ có tối đa ${maxDay} ngày). Bạn vui lòng chọn một ngày hợp lệ trên hồ sơ bác sĩ để kiểm tra khung giờ khám khả dụng nhé.`,
        answerOrigin: "DETERMINISTIC",
        intent: "GENERAL",
        retrievalMode: "NONE",
        sources: [],
        suggestions: ["Cách đặt lịch khám trên MediUTE"],
      };
    }
  }
  return null;
}

function hybridDirectoryAnalysis(analysis) {
  if (["SEARCH_DOCTOR", "SEARCH_CLINIC", "SEARCH_SPECIALTY"].includes(analysis.intent)) return analysis;
  const { doctorName, clinicName, district, specialty, maxPrice } = analysis.filters;
  let intent = null;
  if (doctorName || specialty || maxPrice !== null) intent = "SEARCH_DOCTOR";
  else if (clinicName || district) intent = "SEARCH_CLINIC";
  return intent ? { ...analysis, intent } : null;
}

const PATIENT_WORKFLOW_TERMS = /\b(dang ky|dang nhap|tai khoan|mat khau|tim bac si|chuyen khoa|dat lich|hen lich|lich hen|huy lich|doi lich|phong tu van|tu van truc tuyen|kham online|kham truc tuyen|ho so|don thuoc|thanh toan|tra cuu|danh gia|chatbot|mediute ai|mediute|booking care|bookingcare|website|trang web|web|camera|micro|xet nghiem|can lam sang)\b/;
const PATIENT_WORKFLOW_QUESTION = /\b(cach\s+(?:dang ky|dang nhap|dat lich|huy lich|doi lich|thanh toan|tim bac si|xem|tao|su dung|vao)|lam sao|huong dan|o dau|bam nut nao|nhu the nao|tai sao|khong thay|khong dat duoc|chua dat duoc|khong the|khong vao duoc|khong mo duoc|gap loi|loi ket noi)\b/;
const PATIENT_WORKFLOW_ACTION = /\b(huy lich|doi lich|vao phong tu van|tham gia tu van|cap quyen camera|cap quyen micro)\b/;

function isPatientWorkflowQuestion(message) {
  const normalizedMessage = normalizeKnowledgeText(message);
  return PATIENT_WORKFLOW_TERMS.test(normalizedMessage)
    && (PATIENT_WORKFLOW_QUESTION.test(normalizedMessage) || PATIENT_WORKFLOW_ACTION.test(normalizedMessage));
}

const PATIENT_GUIDE_ANALYSIS = Object.freeze({
  intent: "SYSTEM_GUIDE",
  retrievalMode: "RAG",
  filters: { specialty: null, doctorName: null, clinicName: null, district: null, maxPrice: null },
});

function resolvePatientWorkflowIntent(message, analysis) {
  if (!isPatientWorkflowQuestion(message) && analysis.intent !== "SYSTEM_GUIDE") return analysis;
  return { ...analysis, intent: "SYSTEM_GUIDE", retrievalMode: "RAG" };
}

function getGuideChunkNaturalOrder(record) {
  const guide = findPatientGuide(record.sourceId);
  if (!guide || typeof record.chunkId !== "string") return 999;
  const sectionPrefix = `guide-${guide.id}-`;
  if (!record.chunkId.startsWith(sectionPrefix)) return 999;
  const suffix = record.chunkId.slice(sectionPrefix.length);
  if (suffix.startsWith("faq-")) {
    const faqIndex = Number.parseInt(suffix.slice("faq-".length), 10);
    return 100 + (Number.isFinite(faqIndex) ? faqIndex : 99);
  }
  const sectionIndex = guide.sections.findIndex((section) => section.id === suffix);
  return sectionIndex >= 0 ? sectionIndex : 50;
}

function formatPatientGuideAnswer(records) {
  const uniqueRecords = [];
  const seen = new Set();
  for (const record of records) {
    const key = `${record.sourceId}:${record.chunkId}`;
    if (record.type !== "SYSTEM_GUIDE" || seen.has(key)) continue;
    seen.add(key);
    uniqueRecords.push(record);
    if (uniqueRecords.length === 3) break;
  }
  if (!uniqueRecords.length) return null;

  // Preserve primary guide priority, while sorting chunks from the same guide
  // in their natural document order (e.g., Prerequisites -> Steps -> Troubleshooting).
  const guideRank = new Map();
  uniqueRecords.forEach((record, index) => {
    if (!guideRank.has(record.sourceId)) guideRank.set(record.sourceId, index);
  });
  uniqueRecords.sort((a, b) => {
    const rankDiff = (guideRank.get(a.sourceId) ?? 0) - (guideRank.get(b.sourceId) ?? 0);
    if (rankDiff !== 0) return rankDiff;
    return getGuideChunkNaturalOrder(a) - getGuideChunkNaturalOrder(b);
  });

  return `Theo hướng dẫn sử dụng MediUTE:\n\n${uniqueRecords.map((record) => record.content).join("\n\n")}`;
}

function formatDeterministicDatabaseFallback(context, inferredSpecialty) {
  const records = context?.retrieval?.database?.records || [];
  if (!records.length) return null;
  const entityType = context.retrieval.database.entityType;
  if (entityType === "DOCTOR") {
    const lines = records.slice(0, 5).map((record) => {
      const doc = record.data;
      const wp = doc.workplaces?.[0];
      const details = [
        wp?.specialty?.name ? `Chuyên khoa: ${wp.specialty.name}` : null,
        wp?.clinic?.name ? `Cơ sở: ${wp.clinic.name}` : null,
        wp?.consultationFeeVnd ? `Phí khám: ${wp.consultationFeeVnd.toLocaleString("vi-VN")}đ` : null,
      ].filter(Boolean).join(" · ");
      return `- **${doc.name}**${details ? ` (${details})` : ""}`;
    });
    const intro = inferredSpecialty
      ? `Với triệu chứng bạn mô tả, chuyên khoa phù hợp để tham khảo là **${inferredSpecialty}**. Dưới đây là các bác sĩ hiện có trên MediUTE:`
      : "Dưới đây là các bác sĩ phù hợp trên hệ thống MediUTE:";
    return `${intro}\n\n${lines.join("\n")}\n\nBạn có thể nhấn vào từng bác sĩ bên dưới để xem lịch làm việc và đặt lịch khám nhé.`;
  }
  if (entityType === "CLINIC") {
    const lines = records.slice(0, 5).map((record) => {
      const clinic = record.data;
      return `- **${clinic.name}**${clinic.address ? ` — ${clinic.address}` : ""}`;
    });
    return `Các phòng khám / cơ sở y tế phù hợp trên MediUTE:\n\n${lines.join("\n")}`;
  }
  if (entityType === "SPECIALTY") {
    const lines = records.slice(0, 8).map((record) => `- **${record.data.name}**`);
    return `Các chuyên khoa hiện có trên MediUTE:\n\n${lines.join("\n")}`;
  }
  return null;
}

function deterministicFallbackAnalysis(message, inferredSpecialty) {
  const normalized = normalizeKnowledgeText(message);
  const baseFilters = { specialty: null, doctorName: null, clinicName: null, district: null, maxPrice: null };
  if (inferredSpecialty) {
    return { intent: "MEDICAL_QUESTION", retrievalMode: "HYBRID", filters: { ...baseFilters, specialty: inferredSpecialty } };
  }
  if (/\b(bac si|bs)\b/.test(normalized)) {
    return { intent: "SEARCH_DOCTOR", retrievalMode: "DATABASE", filters: baseFilters };
  }
  if (/\b(phong kham|benh vien|co so)\b/.test(normalized)) {
    return { intent: "SEARCH_CLINIC", retrievalMode: "DATABASE", filters: baseFilters };
  }
  if (/\b(chuyen khoa)\b/.test(normalized)) {
    return { intent: "SEARCH_SPECIALTY", retrievalMode: "DATABASE", filters: baseFilters };
  }
  return { intent: "MEDICAL_QUESTION", retrievalMode: "RAG", filters: baseFilters };
}

function formatDeterministicCombinedFallback(context, inferredSpecialty) {
  const parts = [];
  const knowledgeRecords = context?.retrieval?.knowledge?.records || [];
  const articleRecords = knowledgeRecords.filter((r) => r.type === "ARTICLE");
  if (articleRecords.length > 0) {
    const top = articleRecords[0];
    parts.push(`Theo bài viết trên MediUTE (**${top.title}**):\n\n${top.content}`);
  }
  const dbText = formatDeterministicDatabaseFallback(context, inferredSpecialty);
  if (dbText) parts.push(dbText);
  return parts.length > 0 ? parts.join("\n\n") : null;
}
function formatInferredSpecialtyNoDoctorsAnswer(inferredSpecialty, symptoms) {
  const symptomLabel = symptoms.length > 0 ? ` (${symptoms.join(", ")})` : "";
  return `Với các biểu hiện bạn mô tả${symptomLabel}, chuyên khoa phù hợp để thăm khám là **${inferredSpecialty}**.\n\nHiện tại mình chưa tìm thấy bác sĩ thuộc chuyên khoa **${inferredSpecialty}** trong danh mục dữ liệu MediUTE hiện có. Bạn có thể xem toàn bộ danh sách bác sĩ và chuyên khoa trên website, hoặc đặt khám **Nội tổng quát** để được bác sĩ đánh giá ban đầu nhé.`;
}

function noDataAnswer(retrievalMode) {
  if (retrievalMode === "DATABASE") {
    return "Mình chưa tìm thấy kết quả phù hợp trong dữ liệu hiện có của MediUTE.";
  }
  if (retrievalMode === "RAG") {
    return "Mình chưa tìm thấy tài liệu MediUTE phù hợp với câu hỏi này, nên chưa thể cung cấp thông tin có nguồn tham khảo.";
  }
  return "Mình chưa tìm thấy dữ liệu phù hợp trong danh mục và tài liệu MediUTE hiện có.";
}

function chatResponse(answer, analysis, sources = [], suggestions = [], answerOrigin = "GEMINI") {
  return {
    answer,
    answerOrigin,
    intent: analysis.intent,
    retrievalMode: analysis.retrievalMode,
    sources,
    suggestions,
  };
}

let publicHarnessOrchestrator = null;

function getPublicHarnessOrchestrator() {
  if (!publicHarnessOrchestrator) {
    const config = getMedicalLlmConfig();
    const bundle = getMedicalHarnessBundle();
    // Public (unauthenticated) fallback only exposes public knowledge/directory tools — never personal health data.
    const toolRegistry = createDefaultMedicalToolRegistry({
      medicalChatRepository: null,
      prismaClient: null,
      policy: {
        ...bundle.policy,
        tools: {
          read_only: ["search_medical_knowledge", "search_directory"],
          require_approval: [],
        },
      },
    });
    publicHarnessOrchestrator = new MedicalHarnessOrchestrator({
      toolRegistry,
      auditLogger: new MedicalAuditLogger({ hashSecret: config.auditHashSecret }),
      bundle,
      config,
    });
  }
  return publicHarnessOrchestrator;
}

async function runPublicHarnessFallback(message) {
  const orchestrator = getPublicHarnessOrchestrator();
  const anonymousIdentity = buildIdentityContext(
    { id: 999999999, role: { name: "Patient" }, clinic_id: null },
    "public-anonymous-chat",
  );
  const result = await orchestrator.handleMessage({
    identity: anonymousIdentity,
    conversation: null,
    historyMessages: [],
    message,
  });
  const answer = result.disclaimer && !result.message.includes(result.disclaimer)
    ? `${result.message}\n\n*${result.disclaimer}*`
    : result.message;
  return {
    answer,
    answerOrigin: result.answer_origin === "HARNESS_LLM" ? "MEDICAL_HARNESS" : "DETERMINISTIC",
    intent: result.intent === "IN_SCOPE" ? "MEDICAL_QUESTION" : "GENERAL",
    retrievalMode: "NONE",
    sources: result.sources || [],
    // Only surface canned follow-up chips when deterministic fallback answered; avoid duplicating questions the LLM already asked.
    suggestions: result.answer_origin === "HARNESS_LLM" ? [] : (result.followup_questions || []).slice(0, 3),
  };
}

export class AiService {
  constructor({
    analyzeMessage = extractFilters,
    databaseRetriever = retrieveDatabase,
    knowledgeRetriever = retrieveKnowledge,
    answerGenerator = generateChatAnswer,
    publicHarnessRunner = runPublicHarnessFallback,
  } = {}) {
    this.analyzeMessage = analyzeMessage;
    this.databaseRetriever = databaseRetriever;
    this.knowledgeRetriever = knowledgeRetriever;
    this.answerGenerator = answerGenerator;
    this.publicHarnessRunner = publicHarnessRunner;
    this._usesDefaultAnalyze = analyzeMessage === extractFilters;
  }

  async analyze(message) {
    return this.analyzeMessage(message);
  }

  async retrieve(message) {
    const analysis = isPatientWorkflowQuestion(message)
      ? PATIENT_GUIDE_ANALYSIS
      : resolvePatientWorkflowIntent(message, filterAnalysisSchema.parse(await this.analyzeMessage(message)));
    const retrieval = await this.databaseRetriever(analysis);
    const result = { message, ...analysis, retrieval };
    if (analysis.retrievalMode === "RAG" || (analysis.retrievalMode === "HYBRID" && analysis.intent === "MEDICAL_QUESTION")) {
      result.knowledge = await this.knowledgeRetriever({
        query: message,
        ...(analysis.intent === "SYSTEM_GUIDE" ? { sourceTypes: ["SYSTEM_GUIDE"] } : {}),
      });
    }
    return result;
  }

  async searchKnowledge({ query, sourceTypes, limit } = {}) {
    return this.knowledgeRetriever({
      query,
      ...(sourceTypes ? { sourceTypes } : {}),
      ...(limit !== undefined ? { limit } : {}),
    });
  }

  async chat(message) {
    const emergency = emergencyResponse(message);
    if (emergency) return emergency;

    const blocked = legacyGuardrailResponse(message);
    if (blocked) return blocked;

    const invalidDate = invalidCalendarDateResponse(message);
    if (invalidDate) return invalidDate;

    // If Gemini is not configured, seamlessly route public /api/ai/chat through
    // the local open-source Medical Harness (public tools only, no personal DB access).
    if (this._usesDefaultAnalyze && !process.env.GEMINI_API_KEY?.trim()) {
      return this.publicHarnessRunner(message);
    }

    const symptomState = extractAndMergeSymptoms({ message });
    const inferredSpecialty = symptomState.symptoms.length > 0 ? recommendSpecialty(symptomState) : null;

    let analysis;
    if (isPatientWorkflowQuestion(message)) {
      analysis = PATIENT_GUIDE_ANALYSIS;
    } else {
      try {
        analysis = resolvePatientWorkflowIntent(message, filterAnalysisSchema.parse(await this.analyzeMessage(message)));
      } catch (error) {
        if (error instanceof AiAnalysisError || error?.name === "AiAnalysisError") {
          analysis = deterministicFallbackAnalysis(message, inferredSpecialty);
        } else {
          throw error;
        }
      }
    }
    let databaseResults = noRetrievalResult();
    let knowledgeResults = noKnowledgeResult();

    if (analysis.retrievalMode === "DATABASE") {
      databaseResults = await this.databaseRetriever(analysis);
      if (databaseResults.items.length === 0 && inferredSpecialty && analysis.filters.specialty !== inferredSpecialty) {
        databaseResults = await this.databaseRetriever({
          ...analysis,
          intent: "SEARCH_DOCTOR",
          filters: { ...analysis.filters, specialty: inferredSpecialty },
        });
      }
    } else if (analysis.retrievalMode === "RAG") {
      try {
        knowledgeResults = await this.knowledgeRetriever({
          query: message,
          ...(analysis.intent === "SYSTEM_GUIDE" ? { sourceTypes: ["SYSTEM_GUIDE"] } : {}),
        });
      } catch (error) {
        if (databaseResults.items.length === 0) throw error;
        knowledgeResults = noKnowledgeResult();
      }
      if (analysis.intent === "MEDICAL_QUESTION" && knowledgeResults.items.length === 0 && inferredSpecialty) {
        databaseResults = await this.databaseRetriever({
          intent: "SEARCH_DOCTOR",
          retrievalMode: "DATABASE",
          filters: { ...analysis.filters, specialty: inferredSpecialty },
        });
      }
    } else if (analysis.retrievalMode === "HYBRID") {
      const directoryAnalysis = hybridDirectoryAnalysis(analysis);
      if (directoryAnalysis) {
        databaseResults = await this.databaseRetriever(directoryAnalysis);
      } else if (inferredSpecialty) {
        databaseResults = await this.databaseRetriever({
          intent: "SEARCH_DOCTOR",
          retrievalMode: "DATABASE",
          filters: { ...analysis.filters, specialty: inferredSpecialty },
        });
      }
      try {
        knowledgeResults = await this.knowledgeRetriever({
          query: message,
          ...(analysis.intent === "SYSTEM_GUIDE" ? { sourceTypes: ["SYSTEM_GUIDE"] } : {}),
        });
      } catch (error) {
        if (databaseResults.items.length === 0) throw error;
        knowledgeResults = noKnowledgeResult();
      }
    }

    const { context, sources } = buildChatContext({ message, analysis, databaseResults, knowledgeResults });
    const hasDatabaseResults = context.retrieval.database.returnedCount > 0;
    const hasKnowledgeResults = context.retrieval.knowledge.returnedCount > 0;
    const hasRetrievedData = hasDatabaseResults || hasKnowledgeResults;

    if (analysis.intent === "SYSTEM_GUIDE") {
      const answer = formatPatientGuideAnswer(context.retrieval.knowledge.records);
      if (!answer) {
        return chatResponse(noDataAnswer("RAG"), analysis, [], [], "DETERMINISTIC");
      }
      const guideIds = new Set(context.retrieval.knowledge.records
        .filter((record) => record.type === "SYSTEM_GUIDE")
        .map((record) => record.sourceId));
      const guideSources = sources.filter((source) => guideIds.has(source.id) && source.type === "SYSTEM_GUIDE");
      return chatResponse(answer, analysis, guideSources, [], "DETERMINISTIC");
    }

    if (["DATABASE", "RAG", "HYBRID"].includes(analysis.retrievalMode) && !hasRetrievedData) {
      if (inferredSpecialty) {
        return chatResponse(
          formatInferredSpecialtyNoDoctorsAnswer(inferredSpecialty, symptomState.symptoms),
          analysis,
          [],
          [`Tìm bác sĩ chuyên khoa ${inferredSpecialty}`, "Cách đặt lịch khám trên MediUTE"],
          "DETERMINISTIC",
        );
      }
      return chatResponse(noDataAnswer(analysis.retrievalMode), analysis, [], [], "DETERMINISTIC");
    }

    let generated;
    try {
      generated = await this.answerGenerator({ message, context });
    } catch (error) {
      if (error instanceof ChatGenerationError || error?.name === "ChatGenerationError") {
        const combinedFallback = formatDeterministicCombinedFallback(context, inferredSpecialty);
        if (combinedFallback) {
          return chatResponse(combinedFallback, analysis, sources, [], "DETERMINISTIC");
        }
        const guideFallback = formatPatientGuideAnswer(context.retrieval.knowledge.records);
        if (guideFallback) {
          return chatResponse(guideFallback, analysis, sources, [], "DETERMINISTIC");
        }
        if (inferredSpecialty) {
          return chatResponse(
            formatInferredSpecialtyNoDoctorsAnswer(inferredSpecialty, symptomState.symptoms),
            analysis,
            [],
            [],
            "DETERMINISTIC",
          );
        }
      }
      throw error;
    }

    const allowedSources = new Map(sources.map((source) => [source.id, source]));
    const verifiedSources = [...new Set(generated.sourceIds)].map((id) => allowedSources.get(id)).filter(Boolean);
    if (hasRetrievedData && verifiedSources.length === 0) {
      return chatResponse("Mình chưa thể xác minh nguồn tham khảo cho câu trả lời này. Vui lòng thử lại sau.", analysis, [], [], "DETERMINISTIC");
    }

    return chatResponse(generated.answer, analysis, verifiedSources, generated.suggestions);
  }
}

export default new AiService();
