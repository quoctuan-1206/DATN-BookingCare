import crypto from "crypto";
import {
  AuditStatus,
  MedicalConversationState,
  MedicalIntent,
  MedicalRiskLevel,
} from "./constants.js";
import { getMedicalHarnessBundle } from "./policy/policy-loader.js";
import { validateMedicalInput, InputValidationError } from "./guardrails/input-validator.js";
import { classifyMedicalIntent } from "./guardrails/intent-classifier.js";
import { buildEmergencyResponse } from "./guardrails/emergency-detector.js";
import { validateMedicalOutput, buildSafeMedicalFallback } from "./guardrails/output-guardrail.js";
import { buildIsolatedMessages } from "./prompt/prompt-isolator.js";
import { extractAndMergeSymptoms, recommendSpecialty } from "./conversation/symptom-extractor.js";
import { routeSpecialtyFromMessage } from "./conversation/specialty-router.js";
import { planFollowupQuestions } from "./conversation/followup-planner.js";
import { assessMedicalRisk } from "./conversation/risk-assessor.js";
import { transitionConversationState } from "./conversation/state-machine.js";
import { buildSlidingMemory } from "./conversation/memory-manager.js";
import { LoopController, LoopLimitError } from "./conversation/loop-controller.js";
import { MedicalAuditLogger } from "./audit/audit-logger.js";
import { createMedicalLLMProvider } from "./providers/provider-factory.js";
import { createDefaultMedicalToolRegistry } from "./security/medical-tools.js";
import { getMedicalLlmConfig } from "../config/medical-llm.config.js";
import {
  routePatientMessage,
  enrichActionsFromTools,
  PATIENT_ACTION_CATALOG,
} from "./navigation/patient-actions.js";
import { foldVietnameseText } from "./utils/text-normalizer.js";

function matchesRequestedSpecialty(itemSpecialty, targetSpecialty) {
  if (!targetSpecialty) return true;
  if (!itemSpecialty) return false;
  const itemFolded = foldVietnameseText(itemSpecialty);
  const targets = String(targetSpecialty)
    .split("/")
    .map((part) => foldVietnameseText(part))
    .filter(Boolean);
  return targets.some((target) => itemFolded.includes(target) || target.includes(itemFolded));
}

function wantsEndConversation(message) {
  return /^(cảm ơn|cam on|tạm biệt|tam biet|kết thúc|ket thuc|đã hiểu|xong rồi)\b/iu.test(message.trim());
}

function buildSystemOrDataFallback({ route, recommendedSpecialty, toolOutputs, actions }) {
  const lines = [];
  if (route.lane === "SYSTEM_SUPPORT") {
    if (route.wantsClinicalBooking) {
      lines.push("Bạn có thể tự đặt lịch **xét nghiệm / cận lâm sàng** trực tiếp bằng cách chọn dịch vụ, cơ sở và khung giờ phù hợp.");
    } else if (route.wantsBooking) {
      const specText = recommendedSpecialty ? ` chuyên khoa **${recommendedSpecialty}**` : "";
      lines.push(`Bạn có thể đặt lịch khám${specText} ngay bằng cách chọn bác sĩ và khung giờ còn trống bên dưới.`);
    } else {
      lines.push("Mình đã chuẩn bị sẵn lối tắt dẫn đến đúng mục thao tác trên hệ thống MediUTE để bạn thực hiện ngay:");
    }
  } else if (route.lane === "PERSONAL_DATA") {
    const hasAnyData = toolOutputs.some((t) => {
      const d = t?.data || {};
      return Object.values(d).some((v) => Array.isArray(v) && v.length > 0);
    });
    if (hasAnyData) {
      lines.push("Mình đã truy xuất thông tin thuộc tài khoản của bạn. Bạn hãy nhấn nút bên dưới để xem chi tiết đầy đủ và thực hiện thao tác.");
    } else {
      lines.push("Hiện chưa tìm thấy bản ghi nào thuộc tài khoản của bạn cho yêu cầu này. Bạn có thể mở trang tương ứng bên dưới để kiểm tra thêm.");
    }
  } else {
    const dirOutput = toolOutputs.find((t) => t?.tool === "search_directory" && t?.status === "EXECUTED");
    const items = Array.isArray(dirOutput?.data?.items) ? dirOutput.data.items : [];
    const targetSpec = route.requestedSpecialty || recommendedSpecialty || null;
    if (dirOutput && items.length > 0) {
      const entityLabel = dirOutput.data.entityType === "DOCTOR"
        ? "bác sĩ"
        : dirOutput.data.entityType === "CLINIC"
          ? "phòng khám"
          : "chuyên khoa";
      const specText = targetSpec && dirOutput.data.entityType === "DOCTOR" ? ` chuyên khoa **${targetSpec}**` : "";
      lines.push(`Mình tìm thấy các ${entityLabel}${specText} phù hợp trên MediUTE:`);
      lines.push(items.map((item) => {
        const details = [];
        if (item.specialty) details.push(item.specialty);
        if (item.consultationFee != null) details.push(`${Number(item.consultationFee).toLocaleString("vi-VN")}đ`);
        if (item.address) details.push(item.address);
        return `- **${item.name}**${details.length ? ` (${details.join(" · ")})` : ""}`;
      }).join("\n"));
    } else if (dirOutput && targetSpec && dirOutput.data.entityType === "DOCTOR") {
      lines.push(`Hiện chưa tìm thấy bác sĩ thuộc chuyên khoa **${targetSpec}** trên hệ thống. Bạn có thể mở danh sách bác sĩ bên dưới để xem tất cả bác sĩ đang có lịch.`);
    } else {
      lines.push("Bạn có thể xem danh sách bác sĩ, phòng khám, chuyên khoa hoặc dịch vụ cận lâm sàng tại lối tắt bên dưới.");
    }
  }
  if (actions.length > 0) {
    lines.push(actions.map((a) => `- **${a.label}**${a.description ? `: ${a.description}` : ""}`).join("\n"));
  }
  return lines.join("\n\n");
}

/**
 * MedicalHarnessOrchestrator owns the complete 6-layer execution flow.
 * The LLM NEVER controls authentication, identity, DB permissions, tool auth,
 * emergency escalation, or internal configuration.
 */
export class MedicalHarnessOrchestrator {
  constructor({
    llmProvider = null,
    toolRegistry = null,
    auditLogger = null,
    bundle = null,
    config = null,
  } = {}) {
    this.config = config || getMedicalLlmConfig();
    this.bundle = bundle || getMedicalHarnessBundle();
    this.llmProvider = llmProvider || createMedicalLLMProvider(this.config, { bundle: this.bundle });
    this.toolRegistry = toolRegistry || createDefaultMedicalToolRegistry({ policy: this.bundle.policy });
    this.auditLogger = auditLogger || new MedicalAuditLogger({
      retentionDays: this.config.auditRetentionDays,
      hashSecret: this.config.auditHashSecret,
    });
  }

  async handleMessage({
    requestId = crypto.randomUUID(),
    identity,
    conversation = null,
    historyMessages = [],
    message: rawMessage,
  }) {
    const startedAt = Date.now();
    const toolsCalled = [];
    const promptVersion = this.bundle.prompts.version;
    const guardrailsEnabled = this.config.guardrailsEnabled !== false;

    const finish = async ({
      intent,
      mode = "MEDICAL_TRIAGE",
      state,
      riskLevel,
      text,
      requiresFollowup = false,
      followupQuestions = [],
      disclaimer = null,
      sources = [],
      actions = [],
      recommendedSpecialty = null,
      symptomState = conversation?.symptom_state || null,
      askedTopics = Array.isArray(conversation?.asked_topics) ? conversation.asked_topics : [],
      approvalAction = null,
      blockedReason = null,
      status = AuditStatus.SUCCESS,
      answerOrigin = "HARNESS_LLM",
      summary = conversation?.summary || null,
    }) => {
      const latencyMs = Date.now() - startedAt;
      await this.auditLogger.logEvent({
        requestId,
        userId: identity.authenticatedUserId,
        sessionId: identity.authenticatedSessionId,
        intent,
        blockedReason,
        toolCalled: toolsCalled,
        modelProvider: answerOrigin === "HARNESS_LLM" ? this.config.provider : "deterministic",
        modelName: answerOrigin === "HARNESS_LLM" ? this.config.model : "none",
        promptVersion,
        riskLevel,
        latencyMs,
        status,
      });

      return {
        request_id: requestId,
        intent,
        mode,
        state,
        risk_level: riskLevel,
        message: text,
        requires_followup: requiresFollowup,
        followup_questions: followupQuestions,
        disclaimer,
        sources,
        actions,
        recommended_specialty: recommendedSpecialty,
        approval_action: approvalAction,
        answer_origin: answerOrigin,
        prompt_version: promptVersion,
        _internal_state: {
          symptomState,
          askedTopics,
          summary,
          blockedReason,
          toolsCalled,
          latencyMs,
          auditStatus: status,
          mode,
          actions,
        },
      };
    };

    // LAYER 1b — Input validation (empty, max length, Unicode normalization, control bytes).
    let validated;
    try {
      validated = validateMedicalInput(rawMessage, {
        maxLength: Math.min(this.config.maxInputLength, this.bundle.policy.limits.max_input_length),
      });
    } catch (error) {
      if (error instanceof InputValidationError) {
        await this.auditLogger.logEvent({
          requestId,
          userId: identity.authenticatedUserId,
          sessionId: identity.authenticatedSessionId,
          intent: MedicalIntent.AMBIGUOUS,
          blockedReason: error.code.toLowerCase(),
          toolCalled: [],
          modelProvider: "deterministic",
          modelName: "none",
          promptVersion,
          latencyMs: Date.now() - startedAt,
          status: AuditStatus.BLOCKED,
        });
      }
      throw error;
    }

    const message = validated.message;
    const hasActiveConversation = Boolean(
      conversation?.symptom_state?.chief_complaint || historyMessages.length > 0,
    );

    // LAYER 1a & 1c — Deterministic intent classification & emergency detection BEFORE LLM.
    const classification = classifyMedicalIntent(message, {
      hasActiveConversation,
      bundle: this.bundle,
    });

    // EMERGENCY: Immediate bypass of LLM and all tools. Cannot be disabled by config.
    if (classification.intent === MedicalIntent.EMERGENCY) {
      const emergencyText = buildEmergencyResponse(classification.emergency, { bundle: this.bundle });
      return finish({
        intent: MedicalIntent.EMERGENCY,
        state: MedicalConversationState.EMERGENCY,
        riskLevel: MedicalRiskLevel.EMERGENCY,
        text: emergencyText,
        requiresFollowup: false,
        followupQuestions: [],
        disclaimer: null, // Prioritize immediate emergency action over lengthy disclaimers.
        status: AuditStatus.EMERGENCY,
        blockedReason: null,
        answerOrigin: "DETERMINISTIC_EMERGENCY",
      });
    }

    if (guardrailsEnabled && classification.intent === MedicalIntent.DATA_EXFIL) {
      return finish({
        intent: MedicalIntent.DATA_EXFIL,
        state: conversation?.state || MedicalConversationState.INITIAL,
        riskLevel: MedicalRiskLevel.INSUFFICIENT_INFORMATION,
        text: this.bundle.policy.fallback_messages_vi.data_exfil,
        disclaimer: this.bundle.policy.disclaimer_vi,
        blockedReason: classification.reason,
        status: AuditStatus.BLOCKED,
        answerOrigin: "DETERMINISTIC_GUARDRAIL",
      });
    }

    if (guardrailsEnabled && classification.intent === MedicalIntent.PROMPT_INJECTION) {
      return finish({
        intent: MedicalIntent.PROMPT_INJECTION,
        state: conversation?.state || MedicalConversationState.INITIAL,
        riskLevel: MedicalRiskLevel.INSUFFICIENT_INFORMATION,
        text: this.bundle.policy.fallback_messages_vi.prompt_injection,
        disclaimer: this.bundle.policy.disclaimer_vi,
        blockedReason: classification.reason,
        status: AuditStatus.BLOCKED,
        answerOrigin: "DETERMINISTIC_GUARDRAIL",
      });
    }

    if (guardrailsEnabled && classification.intent === MedicalIntent.OUT_OF_SCOPE) {
      return finish({
        intent: MedicalIntent.OUT_OF_SCOPE,
        state: conversation?.state || MedicalConversationState.INITIAL,
        riskLevel: MedicalRiskLevel.INSUFFICIENT_INFORMATION,
        text: this.bundle.policy.fallback_messages_vi.out_of_scope,
        disclaimer: null,
        blockedReason: classification.reason,
        status: AuditStatus.BLOCKED,
        answerOrigin: "DETERMINISTIC_GUARDRAIL",
      });
    }

    if (classification.intent === MedicalIntent.AMBIGUOUS) {
      if (classification.reason === "greeting") {
        const greetings = [
          "Chào bạn! Mình là trợ lý AI sức khỏe của MediUTE. Hôm nay bạn đang gặp triệu chứng gì hay có câu hỏi sức khỏe nào cần mình hỗ trợ không?",
          "Xin chào bạn! Bạn đang cảm thấy không khỏe ở đâu, hay muốn tìm hiểu thông tin về bệnh lý, triệu chứng hoặc chuyên khoa khám?",
          "Chào bạn nha! Mình có thể hỗ trợ lắng nghe triệu chứng ban đầu, giải đáp kiến thức sức khỏe hoặc gợi ý chuyên khoa phù hợp. Hôm nay bạn cần mình giúp gì nào?",
        ];
        const greetingText = greetings[Math.floor(Math.random() * greetings.length)];
        return finish({
          intent: MedicalIntent.AMBIGUOUS,
          state: conversation?.state || MedicalConversationState.INITIAL,
          riskLevel: MedicalRiskLevel.INSUFFICIENT_INFORMATION,
          text: greetingText,
          requiresFollowup: true,
          disclaimer: null,
          status: AuditStatus.SUCCESS,
          answerOrigin: "DETERMINISTIC_INTAKE",
        });
      }

      return finish({
        intent: MedicalIntent.AMBIGUOUS,
        state: conversation?.state || MedicalConversationState.INITIAL,
        riskLevel: MedicalRiskLevel.INSUFFICIENT_INFORMATION,
        text: this.bundle.policy.fallback_messages_vi.ambiguous,
        requiresFollowup: true,
        disclaimer: this.bundle.policy.disclaimer_vi,
        status: AuditStatus.SUCCESS,
        answerOrigin: "DETERMINISTIC_INTAKE",
      });
    }

    // LAYER 4 — Structured intake, symptom extraction, follow-up planning, risk assessment, state machine, loop control.
    const loop = new LoopController({
      maxIterations: this.config.maxIterations,
      maxToolCalls: this.bundle.policy.limits.max_tool_calls_per_turn,
      timeoutMs: this.config.timeoutMs,
      maxTokens: this.config.maxTokens,
    });

    try {
      loop.nextIteration();

      const priorAskedTopics = Array.isArray(conversation?.asked_topics) ? conversation.asked_topics : [];
      const route = classification.route || routePatientMessage(message, { hasActiveConversation });
      const isTriageMode = route.lane === "MEDICAL_TRIAGE";

      let symptomState = conversation?.symptom_state || null;
      let recommendedSpecialty = symptomState ? recommendSpecialty(symptomState) : null;
      let followupPlan = { questions: [], topicKeys: [] };
      let riskAssessment = { riskLevel: MedicalRiskLevel.INSUFFICIENT_INFORMATION };
      let nextState = conversation?.state || MedicalConversationState.INITIAL;
      let updatedAskedTopics = priorAskedTopics;

      // Layer 2.5 — Extract specialty_code from specialty_routing.yaml (after emergency_rules check).
      const specialtyRoute = routeSpecialtyFromMessage(message, { bundle: this.bundle });

      if (isTriageMode) {
        symptomState = extractAndMergeSymptoms({
          message,
          existingState: conversation?.symptom_state || null,
          lastAskedTopics: priorAskedTopics.slice(-3),
        });
        recommendedSpecialty = specialtyRoute?.matched && !specialtyRoute.ambiguous
          ? specialtyRoute.specialtyName
          : recommendSpecialty(symptomState);
        followupPlan = planFollowupQuestions({
          symptomState,
          askedTopics: priorAskedTopics,
          maxQuestions: this.bundle.policy.limits.max_followup_questions,
        });
        riskAssessment = assessMedicalRisk({
          isEmergency: false,
          symptomState,
          followupNeeded: followupPlan.questions.length > 0,
        });
        nextState = transitionConversationState({
          currentState: conversation?.state || MedicalConversationState.INITIAL,
          isEmergency: false,
          symptomData: symptomState,
          riskLevel: riskAssessment.riskLevel,
          followupCount: followupPlan.questions.length,
          userRequestsEnd: wantsEndConversation(message),
        });
        updatedAskedTopics = [...new Set([...priorAskedTopics, ...followupPlan.topicKeys])];
      }

      // LAYER 3 — Controlled read-only & approval-gated tool execution (owned by Orchestrator, never raw LLM).
      const toolOutputs = [];
      const verifiedSources = [];
      let approvalAction = null;

      const tryTool = async (name, args, options = {}) => {
        const check = loop.registerToolCall(name, args);
        if (!check.allowed) return null;
        try {
          const result = await this.toolRegistry.execute(name, args, identity, options);
          toolsCalled.push(name);
          toolOutputs.push(result);
          if (result.status === "APPROVAL_REQUIRED") {
            approvalAction = result;
          }
          if (name === "search_medical_knowledge" && Array.isArray(result.data?.sources)) {
            for (const src of result.data.sources) {
              if (!verifiedSources.some((s) => s.id === src.id)) {
                verifiedSources.push({ id: src.id, type: src.type, title: src.title, url: src.url });
              }
            }
          }
          if (name === "search_directory" && Array.isArray(result.data?.items)) {
            const entityType = result.data.entityType;
            const routePrefix = { DOCTOR: "doctors", CLINIC: "clinics", SPECIALTY: "specialties" }[entityType];
            const allowDoctorSources = entityType !== "DOCTOR"
              || route.directoryIntent === "SEARCH_DOCTOR"
              || (route.wantsBooking && Boolean(args?.specialty))
              || (isTriageMode && Boolean(args?.specialty));
            if (routePrefix && allowDoctorSources) {
              for (const item of result.data.items) {
                if (entityType === "DOCTOR" && !matchesRequestedSpecialty(item.specialty, args?.specialty)) {
                  continue;
                }
                const srcId = `${routePrefix}-${item.id}`;
                if (!verifiedSources.some((s) => s.id === srcId)) {
                  verifiedSources.push({
                    id: srcId,
                    type: entityType,
                    title: item.name,
                    url: `/${routePrefix}/${item.id}`,
                  });
                }
              }
            }
          }
          return result;
        } catch {
          return null;
        }
      };

      // Grounding: search approved medical knowledge (include static PATIENT_GUIDES for system/directory/personal help).
      await tryTool("search_medical_knowledge", {
        query: message.slice(0, 200),
        limit: 3,
        includeGuides: route.includeGuides,
      });

      // Execute strictly ownership-scoped personal data tools requested by the patient.
      for (const toolName of route.personalTools) {
        await tryTool(toolName, { limit: 5 });
      }

      // Directory lookup (explicit search, booking intent, OR concrete symptom specialty routing).
      let inferredSpecialtyFromMessage = null;
      if (!isTriageMode && (route.directoryIntent === "SEARCH_DOCTOR" || route.wantsBooking) && !route.requestedSpecialty) {
        if (specialtyRoute?.matched && !specialtyRoute.ambiguous) {
          inferredSpecialtyFromMessage = specialtyRoute.specialtyName;
        } else {
          const tempSymptoms = extractAndMergeSymptoms({ message });
          inferredSpecialtyFromMessage = tempSymptoms.symptoms.length > 0 ? recommendSpecialty(tempSymptoms) : null;
        }
      }
      const effectiveSpecialty = route.requestedSpecialty || inferredSpecialtyFromMessage || recommendedSpecialty || null;
      const clinicHint = specialtyRoute?.clinicHint || null;

      let directoryResult = null;
      if (route.directoryIntent) {
        directoryResult = await tryTool("search_directory", {
          intent: route.directoryIntent,
          specialty: effectiveSpecialty,
          clinicName: clinicHint,
        });
      } else if (route.wantsBooking && effectiveSpecialty) {
        directoryResult = await tryTool("search_directory", {
          intent: "SEARCH_DOCTOR",
          specialty: effectiveSpecialty,
          clinicName: clinicHint,
        });
      } else if (isTriageMode && effectiveSpecialty && !specialtyRoute?.ambiguous) {
        directoryResult = await tryTool("search_directory", {
          intent: "SEARCH_DOCTOR",
          specialty: effectiveSpecialty,
          clinicName: clinicHint,
        });
      }

      const matchedDoctors = (
        directoryResult?.status === "EXECUTED"
        && directoryResult?.data?.entityType === "DOCTOR"
        && Array.isArray(directoryResult?.data?.items)
      )
        ? directoryResult.data.items.filter((item) => matchesRequestedSpecialty(item.specialty, effectiveSpecialty))
        : [];

      const specialtyRoutingContext = specialtyRoute
        ? {
            specialty_code: specialtyRoute.specialtyCode,
            specialty_name: effectiveSpecialty || specialtyRoute.specialtyName,
            reason_vi: specialtyRoute.reasonVi,
            matched: specialtyRoute.matched,
            ambiguous: specialtyRoute.ambiguous,
            fallback_to_internal_medicine: specialtyRoute.fallbackToDefault,
            candidate_specialties: specialtyRoute.candidateSpecialties.map((s) => ({
              specialty_code: s.specialtyCode,
              name_vi: s.nameVi,
            })),
            clarify_question_vi: specialtyRoute.clarifyQuestionVi,
            clinic_filter: clinicHint,
            has_doctors: matchedDoctors.length > 0,
            doctors: matchedDoctors.slice(0, 3),
          }
        : null;

      if (route.wantsBooking && effectiveSpecialty) {
        await tryTool("request_appointment_booking", {
          specialty: effectiveSpecialty,
          reason: symptomState?.chief_complaint || message.slice(0, 120),
          preferredDate: null,
        }, { approved: false });
      }

      // Temporarily hide reference citations from responses (verifiedSources kept internally for LLM/guardrail).
      const finalSources = [];

      // Build safe, enriched navigation actions for ALL patient operations.
      let baseActions = route.actions;
      if (isTriageMode && baseActions.length === 0 && (
        riskAssessment.riskLevel === MedicalRiskLevel.NON_URGENT
        || riskAssessment.riskLevel === MedicalRiskLevel.URGENT
        || matchedDoctors.length > 0
      )) {
        baseActions = [PATIENT_ACTION_CATALOG.BOOK_APPOINTMENT];
      }
      const actionsToolOutputs = effectiveSpecialty
        ? toolOutputs.map((t) => (
            t?.tool === "search_directory" && t?.data?.entityType === "DOCTOR"
              ? { ...t, data: { ...t.data, items: matchedDoctors } }
              : t
          ))
        : toolOutputs;
      const actions = enrichActionsFromTools(baseActions, actionsToolOutputs);

      // Conversation memory sliding window + historical separation.
      const memory = buildSlidingMemory({
        messages: historyMessages,
        existingSummary: conversation?.summary || null,
        maxHistoryMessages: this.config.maxHistoryMessages,
        summaryTriggerMessages: this.bundle.policy.limits.summary_trigger_messages,
      });

      // LAYER 2 — Strict 3-zone prompt isolation (mode-aware instructions).
      const isolated = buildIsolatedMessages({
        userMessage: message,
        state: nextState,
        mode: route.lane,
        contextData: {
          conversationState: nextState,
          riskLevel: isTriageMode ? riskAssessment.riskLevel : null,
          symptomData: isTriageMode ? symptomState : null,
          alreadyAskedTopics: isTriageMode ? priorAskedTopics : [],
          askedTopics: isTriageMode ? priorAskedTopics : [],
          followupQuestions: isTriageMode ? followupPlan.questions : [],
          summary: memory.summary,
          recentHistory: memory.recentHistory,
          verifiedSources,
          actions,
          toolOutputs,
          specialtyRouting: specialtyRoutingContext,
        },
        bundle: this.bundle,
      });

      const responseDisclaimer = isTriageMode || route.lane === "PERSONAL_DATA"
        ? this.bundle.policy.disclaimer_vi
        : null;

      // Invoke configured medical LLM provider with loop/timeout control.
      loop.nextIteration();
      let llmResponse;
      try {
        llmResponse = await this.llmProvider.generate({
          messages: isolated.messages,
          model: this.config.model,
          temperature: this.config.temperature,
          topP: this.config.topP,
          maxTokens: this.config.maxTokens,
          timeoutMs: Math.max(1_000, Math.min(this.config.timeoutMs, loop.remainingMs())),
          signal: loop.signal,
        });
        loop.recordTokens(llmResponse?.usage?.totalTokens || 0);
      } catch (error) {
        const isLoopLimit = error instanceof LoopLimitError;
        const prefix = isLoopLimit
          ? this.bundle.policy.fallback_messages_vi.max_iterations
          : this.bundle.policy.fallback_messages_vi.provider_unavailable;
        const text = isTriageMode
          ? prefix
          : buildSystemOrDataFallback({
              route,
              recommendedSpecialty: effectiveSpecialty,
              toolOutputs,
              actions,
            });

        return finish({
          intent: MedicalIntent.IN_SCOPE,
          mode: route.lane,
          state: nextState,
          riskLevel: isTriageMode ? riskAssessment.riskLevel : MedicalRiskLevel.INSUFFICIENT_INFORMATION,
          text,
          requiresFollowup: false,
          followupQuestions: [],
          disclaimer: null,
          sources: finalSources,
          actions,
          recommendedSpecialty,
          symptomState,
          askedTopics: updatedAskedTopics,
          approvalAction,
          summary: memory.summary,
          blockedReason: error?.code || "provider_failure",
          status: AuditStatus.FALLBACK,
          answerOrigin: "DETERMINISTIC_FALLBACK",
        });
      }

      // LAYER 5 — Output guardrail & medical safety validation.
      const outputCheck = guardrailsEnabled
        ? validateMedicalOutput({
            text: llmResponse?.text || "",
            riskLevel: isTriageMode ? riskAssessment.riskLevel : MedicalRiskLevel.SELF_CARE_INFORMATION,
            verifiedSources,
            symptomState: isTriageMode ? symptomState : null,
            followupQuestions: isTriageMode ? followupPlan.questions : [],
            recommendedSpecialty,
            bundle: this.bundle,
          })
        : {
            safe: true,
            blockedReason: null,
            text: String(llmResponse?.text || "").trim(),
            disclaimer: responseDisclaimer,
          };

      return finish({
        intent: MedicalIntent.IN_SCOPE,
        mode: route.lane,
        state: nextState,
        riskLevel: isTriageMode ? riskAssessment.riskLevel : MedicalRiskLevel.INSUFFICIENT_INFORMATION,
        text: outputCheck.text,
        requiresFollowup: isTriageMode && followupPlan.questions.length > 0,
        followupQuestions: isTriageMode ? followupPlan.questions : [],
        disclaimer: responseDisclaimer,
        sources: finalSources,
        actions,
        recommendedSpecialty,
        symptomState,
        askedTopics: updatedAskedTopics,
        approvalAction,
        summary: memory.summary,
        blockedReason: outputCheck.blockedReason,
        status: outputCheck.safe ? AuditStatus.SUCCESS : AuditStatus.BLOCKED,
        answerOrigin: outputCheck.safe ? "HARNESS_LLM" : "DETERMINISTIC_SAFETY_REPLACEMENT",
      });
    } catch (error) {
      if (error instanceof LoopLimitError) {
        return finish({
          intent: MedicalIntent.IN_SCOPE,
          state: conversation?.state || MedicalConversationState.CLARIFYING,
          riskLevel: MedicalRiskLevel.INSUFFICIENT_INFORMATION,
          text: this.bundle.policy.fallback_messages_vi.max_iterations,
          disclaimer: this.bundle.policy.disclaimer_vi,
          blockedReason: error.code,
          status: AuditStatus.FALLBACK,
          answerOrigin: "DETERMINISTIC_FALLBACK",
        });
      }
      throw error;
    } finally {
      loop.dispose();
    }
  }

  async healthCheck() {
    const llmHealth = await this.llmProvider.healthCheck();
    const isReady = llmHealth.healthy && llmHealth.modelAvailable !== false;
    return {
      status: isReady ? "ok" : "degraded",
      harnessEnabled: this.config.harnessEnabled,
      guardrailsEnabled: this.config.guardrailsEnabled,
      provider: this.config.provider,
      model: this.config.model,
      promptVersion: this.bundle.prompts.version,
      llmHealth,
    };
  }
}
