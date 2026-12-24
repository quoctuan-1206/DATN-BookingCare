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
import { planFollowupQuestions } from "./conversation/followup-planner.js";
import { assessMedicalRisk } from "./conversation/risk-assessor.js";
import { transitionConversationState } from "./conversation/state-machine.js";
import { buildSlidingMemory } from "./conversation/memory-manager.js";
import { LoopController, LoopLimitError } from "./conversation/loop-controller.js";
import { MedicalAuditLogger } from "./audit/audit-logger.js";
import { createMedicalLLMProvider } from "./providers/provider-factory.js";
import { createDefaultMedicalToolRegistry } from "./security/medical-tools.js";
import { getMedicalLlmConfig } from "../../config/medical-llm.config.js";

function wantsPersonalHealthLookup(message) {
  return /(lịch sử|hồ sơ sức khỏe|dị ứng|bệnh nền|chỉ số sức khỏe|my health|my allergies|health summary)/iu.test(message);
}

function wantsOwnAppointmentsLookup(message) {
  return /(lịch hẹn của tôi|xem lịch hẹn|lịch khám của tôi|my appointments)/iu.test(message);
}

function wantsOwnConversationsLookup(message) {
  return /(cuộc trò chuyện của tôi|lịch sử chat của tôi|my conversations)/iu.test(message);
}

function wantsDirectoryLookup(message) {
  return /(tìm bác sĩ|bác sĩ nào|chuyên khoa nào|phòng khám nào|khám ở đâu|find a doctor)/iu.test(message);
}

function wantsBookingAction(message) {
  return /(đặt lịch khám|đặt hẹn|book an appointment|schedule an appointment)/iu.test(message);
}

function wantsEndConversation(message) {
  return /^(cảm ơn|cam on|tạm biệt|tam biet|kết thúc|ket thuc|đã hiểu|xong rồi)\b/iu.test(message.trim());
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
      state,
      riskLevel,
      text,
      requiresFollowup = false,
      followupQuestions = [],
      disclaimer = null,
      sources = [],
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
        state,
        risk_level: riskLevel,
        message: text,
        requires_followup: requiresFollowup,
        followup_questions: followupQuestions,
        disclaimer,
        sources,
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
      const symptomState = extractAndMergeSymptoms({
        message,
        existingState: conversation?.symptom_state || null,
        lastAskedTopics: priorAskedTopics.slice(-3),
      });

      const recommendedSpecialty = recommendSpecialty(symptomState);
      const followupPlan = planFollowupQuestions({
        symptomState,
        askedTopics: priorAskedTopics,
        maxQuestions: this.bundle.policy.limits.max_followup_questions,
      });

      const riskAssessment = assessMedicalRisk({
        isEmergency: false,
        symptomState,
        followupNeeded: followupPlan.questions.length > 0,
      });

      const nextState = transitionConversationState({
        currentState: conversation?.state || MedicalConversationState.INITIAL,
        isEmergency: false,
        symptomData: symptomState,
        riskLevel: riskAssessment.riskLevel,
        followupCount: followupPlan.questions.length,
        userRequestsEnd: wantsEndConversation(message),
      });

      const updatedAskedTopics = [...new Set([...priorAskedTopics, ...followupPlan.topicKeys])];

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
          return result;
        } catch {
          return null;
        }
      };

      // Grounding: search approved medical knowledge (graceful if DB unavailable).
      await tryTool("search_medical_knowledge", { query: message.slice(0, 200), limit: 3, includeGuides: false });

      if (wantsPersonalHealthLookup(message)) {
        await tryTool("get_my_health_summary", { limit: 3 });
      }
      if (wantsOwnAppointmentsLookup(message)) {
        await tryTool("get_my_appointments", { limit: 5 });
      }
      if (wantsOwnConversationsLookup(message)) {
        await tryTool("get_my_conversations", { limit: 5 });
      }
      if (wantsDirectoryLookup(message)) {
        await tryTool("search_directory", {
          intent: "SEARCH_DOCTOR",
          specialty: recommendedSpecialty,
        });
      }
      if (wantsBookingAction(message) && recommendedSpecialty) {
        await tryTool("request_appointment_booking", {
          specialty: recommendedSpecialty,
          reason: symptomState.chief_complaint || message.slice(0, 120),
          preferredDate: null,
        }, { approved: false });
      }

      // Conversation memory sliding window + historical separation.
      const memory = buildSlidingMemory({
        messages: historyMessages,
        existingSummary: conversation?.summary || null,
        maxHistoryMessages: this.config.maxHistoryMessages,
        summaryTriggerMessages: this.bundle.policy.limits.summary_trigger_messages,
      });

      // LAYER 2 — Strict 3-zone prompt isolation.
      const isolated = buildIsolatedMessages({
        userMessage: message,
        state: nextState,
        contextData: {
          conversationState: nextState,
          riskLevel: riskAssessment.riskLevel,
          symptomData: symptomState,
          askedTopics: priorAskedTopics,
          followupQuestions: followupPlan.questions,
          summary: memory.summary,
          recentHistory: memory.recentHistory,
          verifiedSources,
          toolOutputs,
        },
        bundle: this.bundle,
      });

      // Invoke configured open-source medical LLM provider with loop/timeout control.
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
        const fallbackBody = buildSafeMedicalFallback({
          riskLevel: riskAssessment.riskLevel,
          symptomState,
          followupQuestions: followupPlan.questions,
          recommendedSpecialty,
          bundle: this.bundle,
        });
        const prefix = isLoopLimit
          ? this.bundle.policy.fallback_messages_vi.max_iterations
          : this.bundle.policy.fallback_messages_vi.provider_unavailable;

        return finish({
          intent: MedicalIntent.IN_SCOPE,
          state: nextState,
          riskLevel: riskAssessment.riskLevel,
          text: `${prefix}\n\n${fallbackBody}`,
          requiresFollowup: followupPlan.questions.length > 0,
          followupQuestions: followupPlan.questions,
          disclaimer: this.bundle.policy.disclaimer_vi,
          sources: verifiedSources,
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
            riskLevel: riskAssessment.riskLevel,
            verifiedSources,
            symptomState,
            followupQuestions: followupPlan.questions,
            recommendedSpecialty,
            bundle: this.bundle,
          })
        : {
            safe: true,
            blockedReason: null,
            text: String(llmResponse?.text || "").trim(),
            disclaimer: this.bundle.policy.disclaimer_vi,
          };

      return finish({
        intent: MedicalIntent.IN_SCOPE,
        state: nextState,
        riskLevel: riskAssessment.riskLevel,
        text: outputCheck.text,
        requiresFollowup: followupPlan.questions.length > 0,
        followupQuestions: followupPlan.questions,
        disclaimer: outputCheck.disclaimer,
        sources: verifiedSources,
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
