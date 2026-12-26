import test from "node:test";
import assert from "node:assert/strict";
import { loadMedicalHarnessBundle } from "../src/modules/chatbox/medical-harness/policy/policy-loader.js";
import { routeSpecialtyFromMessage } from "../src/modules/chatbox/medical-harness/conversation/specialty-router.js";
import { MedicalHarnessOrchestrator } from "../src/modules/chatbox/medical-harness/orchestrator.js";
import { createDefaultMedicalToolRegistry } from "../src/modules/chatbox/medical-harness/security/medical-tools.js";
import { MedicalIntent, MedicalRiskLevel } from "../src/modules/chatbox/medical-harness/constants.js";

const bundle = loadMedicalHarnessBundle();

test("routes concrete symptoms to exact specialty_code", () => {
  const stomach = routeSpecialtyFromMessage("tôi bị đau dạ dày 2 ngày nay", { bundle });
  assert.equal(stomach.matched, true);
  assert.equal(stomach.ambiguous, false);
  assert.equal(stomach.specialtyCode, "GASTROENTEROLOGY");
  assert.equal(stomach.specialtyName, "Tiêu hóa");

  const knee = routeSpecialtyFromMessage("tôi bị đau đầu gối khi leo cầu thang", { bundle });
  assert.equal(knee.matched, true);
  assert.equal(knee.ambiguous, false);
  assert.equal(knee.specialtyCode, "ORTHOPEDICS");
  assert.equal(knee.specialtyName, "Cơ Xương Khớp");
});

test("prioritizes longer phrases over shorter single tokens", () => {
  const eye = routeSpecialtyFromMessage("dạo này tôi bị mờ mắt và đau mắt", { bundle });
  assert.equal(eye.specialtyCode, "OPHTHALMOLOGY");
  assert.equal(eye.specialtyName, "Mắt");

  const belly = routeSpecialtyFromMessage("tôi bị đau bụng dưới", { bundle });
  assert.equal(belly.specialtyCode, "GASTROENTEROLOGY");
  assert.ok(belly.matchedKeyword.includes("dau bung"));
});

test("flags ambiguous back pain with two candidate specialties and resolves when distinguishing clue is present", () => {
  const ambiguous = routeSpecialtyFromMessage("tôi bị đau lưng", { bundle });
  assert.equal(ambiguous.ambiguous, true);
  assert.deepEqual(
    ambiguous.candidateSpecialties.map((s) => s.specialtyCode),
    ["ORTHOPEDICS", "UROLOGY"],
  );
  assert.ok(ambiguous.clarifyQuestionVi.length > 10);

  const resolved = routeSpecialtyFromMessage("tôi bị đau lưng kèm tiểu buốt", { bundle });
  assert.equal(resolved.ambiguous, false);
  assert.equal(resolved.specialtyCode, "UROLOGY");
});

test("falls back to INTERNAL_MEDICINE when no keyword matches and extracts clinic hint", () => {
  const fallback = routeSpecialtyFromMessage("tôi thấy người không khỏe tại cơ sở Quận 1", { bundle });
  assert.equal(fallback.matched, false);
  assert.equal(fallback.fallbackToDefault, true);
  assert.equal(fallback.specialtyCode, "INTERNAL_MEDICINE");
  assert.equal(fallback.specialtyName, "Nội tổng quát");
  assert.ok(fallback.clinicHint?.includes("quan 1"));
});

test("orchestrator injects specialty_routing and real doctors into UNTRUSTED_CONTEXT_DATA", async () => {
  let capturedMessages = null;
  let capturedFilters = null;

  const toolRegistry = createDefaultMedicalToolRegistry({
    policy: bundle.policy,
    knowledgeRetriever: async () => ({ returnedCount: 0, items: [] }),
    databaseRetriever: async ({ filters }) => {
      capturedFilters = filters;
      return {
        source: "DATABASE",
        entityType: "DOCTOR",
        total: 1,
        items: [{
          id: "12",
          name: "ThS.BS Nguyễn Văn A",
          degree: "ThS.BS",
          position: "Trưởng khoa Tiêu hóa",
          workplaces: [{
            clinic: { id: "1", name: "MediUTE Quận 1", address: "123 Lê Lợi, Q1" },
            specialty: { id: "3", name: "Tiêu hóa" },
            consultation_fee: 300000,
            next_available_slot: { date: "2026-12-27", start_time: "08:00", end_time: "08:30", consultation_type: "OFFLINE" },
          }],
        }],
      };
    },
  });

  const orchestrator = new MedicalHarnessOrchestrator({
    bundle,
    toolRegistry,
    auditLogger: { logEvent: async () => {} },
    llmProvider: {
      generate: async ({ messages }) => {
        capturedMessages = messages;
        return { text: "Bạn nên khám chuyên khoa Tiêu hóa. Có ThS.BS Nguyễn Văn A (MediUTE Quận 1) phù hợp." };
      },
      healthCheck: async () => ({ healthy: true }),
    },
    config: {
      provider: "mock",
      model: "mock-1",
      guardrailsEnabled: true,
      maxInputLength: 4000,
      maxIterations: 5,
      timeoutMs: 5000,
      maxTokens: 1000,
      maxHistoryMessages: 10,
      temperature: 0.2,
      topP: 0.9,
      auditRetentionDays: 90,
      auditHashSecret: "test-secret",
    },
  });

  const result = await orchestrator.handleMessage({
    identity: { authenticatedUserId: 99, authenticatedSessionId: "sess-1" },
    message: "tôi bị đau dạ dày tại cơ sở Quận 1",
  });

  assert.equal(result.intent, MedicalIntent.IN_SCOPE);
  assert.equal(capturedFilters.specialty, "Tiêu hóa");
  assert.ok(capturedFilters.clinicName?.includes("quan 1"));

  const userContent = capturedMessages.find((m) => m.role === "user").content;
  const match = userContent.match(/<UNTRUSTED_CONTEXT_DATA>([\s\S]*?)<\/UNTRUSTED_CONTEXT_DATA>/);
  assert.ok(match);
  const parsed = JSON.parse(match[1]);
  assert.equal(parsed.specialty_routing.specialty_code, "GASTROENTEROLOGY");
  assert.equal(parsed.specialty_routing.has_doctors, true);
  assert.equal(parsed.specialty_routing.doctors[0].name, "ThS.BS Nguyễn Văn A");
  assert.equal(parsed.specialty_routing.doctors[0].position, "Trưởng khoa Tiêu hóa");
  assert.equal(parsed.specialty_routing.doctors[0].nextAvailableSlot.date, "2026-12-27");
});

test("orchestrator sets has_doctors false when directory returns no matching doctors and skips directory on emergency", async () => {
  let directoryCalled = false;
  let capturedUserContent = "";

  const toolRegistry = createDefaultMedicalToolRegistry({
    policy: bundle.policy,
    knowledgeRetriever: async () => ({ returnedCount: 0, items: [] }),
    databaseRetriever: async () => {
      directoryCalled = true;
      return { source: "DATABASE", entityType: "DOCTOR", total: 0, items: [] };
    },
  });

  const orchestrator = new MedicalHarnessOrchestrator({
    bundle,
    toolRegistry,
    auditLogger: { logEvent: async () => {} },
    llmProvider: {
      generate: async ({ messages }) => {
        capturedUserContent = messages.find((m) => m.role === "user").content;
        return { text: "Hiện chưa có bác sĩ trống lịch ở chuyên khoa Mắt, bạn có thể chọn Nội tổng quát." };
      },
      healthCheck: async () => ({ healthy: true }),
    },
    config: {
      provider: "mock",
      model: "mock-1",
      guardrailsEnabled: true,
      maxInputLength: 4000,
      maxIterations: 5,
      timeoutMs: 5000,
      maxTokens: 1000,
      maxHistoryMessages: 10,
      temperature: 0.2,
      topP: 0.9,
      auditRetentionDays: 90,
      auditHashSecret: "test-secret",
    },
  });

  const normalRes = await orchestrator.handleMessage({
    identity: { authenticatedUserId: 99, authenticatedSessionId: "sess-2" },
    message: "tôi bị đau mắt đỏ",
  });
  assert.equal(normalRes.intent, MedicalIntent.IN_SCOPE);
  assert.equal(directoryCalled, true);
  const ctx = JSON.parse(capturedUserContent.match(/<UNTRUSTED_CONTEXT_DATA>([\s\S]*?)<\/UNTRUSTED_CONTEXT_DATA>/)[1]);
  assert.equal(ctx.specialty_routing.specialty_code, "OPHTHALMOLOGY");
  assert.equal(ctx.specialty_routing.has_doctors, false);

  directoryCalled = false;
  const emergencyRes = await orchestrator.handleMessage({
    identity: { authenticatedUserId: 99, authenticatedSessionId: "sess-3" },
    message: "tôi bị đau ngực dữ dội và khó thở nặng",
  });
  assert.equal(emergencyRes.intent, MedicalIntent.EMERGENCY);
  assert.equal(emergencyRes.risk_level, MedicalRiskLevel.EMERGENCY);
  assert.equal(directoryCalled, false);
});
