import test from "node:test";
import assert from "node:assert/strict";
import { loadMedicalLlmConfig } from "../src/modules/chatbox/config/medical-llm.config.js";
import { createMedicalLLMProvider } from "../src/modules/chatbox/medical-harness/providers/provider-factory.js";
import { MedicalHarnessOrchestrator } from "../src/modules/chatbox/medical-harness/orchestrator.js";
import { MedicalAuditLogger } from "../src/modules/chatbox/medical-harness/audit/audit-logger.js";
import { buildIdentityContext } from "../src/modules/chatbox/medical-harness/security/identity-context.js";
import { MedicalIntent } from "../src/modules/chatbox/medical-harness/constants.js";

const enabled = process.env.RUN_OLLAMA_INTEGRATION_TEST === "true";

test(
  "Optional real local Ollama integration test",
  { skip: !enabled ? "Set RUN_OLLAMA_INTEGRATION_TEST=true with Ollama running locally" : false },
  async () => {
    const config = loadMedicalLlmConfig(process.env);
    const provider = createMedicalLLMProvider(config);
    const health = await provider.healthCheck();
    assert.equal(health.healthy, true, `Ollama health check failed: ${JSON.stringify(health)}`);
    assert.notEqual(health.modelAvailable, false, `Model ${config.model} is not pulled in Ollama`);

    const orchestrator = new MedicalHarnessOrchestrator({
      llmProvider: provider,
      auditLogger: new MedicalAuditLogger({ logger: () => {} }),
      config,
    });
    const identity = buildIdentityContext({ id: 1, role: { name: "Patient" } }, "ollama-it-session");
    const response = await orchestrator.handleMessage({
      identity,
      message: "Tôi bị đau họng và sốt nhẹ từ hôm qua.",
    });
    assert.equal(response.intent, MedicalIntent.IN_SCOPE);
    assert.ok(response.message.length > 20);
    assert.match(response.disclaimer || "", /tham khảo/i);
  },
);
