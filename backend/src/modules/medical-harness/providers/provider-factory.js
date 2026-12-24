import { getMedicalLlmConfig } from "../../../config/medical-llm.config.js";
import { getMedicalHarnessBundle } from "../policy/policy-loader.js";
import { CircuitBreaker } from "./llm-provider.interface.js";
import { OllamaProvider } from "./ollama.provider.js";
import { VllmProvider } from "./vllm.provider.js";
import { OpenAICompatibleProvider } from "./openai-compatible.provider.js";

export function createMedicalLLMProvider(configOverride = null, options = {}) {
  const config = configOverride || getMedicalLlmConfig();
  const bundle = options.bundle || getMedicalHarnessBundle();
  const circuitBreaker = options.circuitBreaker || new CircuitBreaker({
    failureThreshold: bundle.policy.circuit_breaker.failure_threshold,
    resetTimeoutMs: bundle.policy.circuit_breaker.reset_timeout_ms,
  });

  const providerOptions = {
    baseUrl: config.baseUrl,
    apiKey: config.apiKey,
    model: config.model,
    timeoutMs: config.timeoutMs,
    maxRetries: config.maxRetries,
    maxTokens: config.maxTokens,
    temperature: config.temperature,
    topP: config.topP,
    circuitBreaker,
    fetchImpl: options.fetchImpl,
    sleepImpl: options.sleepImpl,
    randomImpl: options.randomImpl,
  };

  switch (config.provider) {
    case "ollama":
      return new OllamaProvider(providerOptions);
    case "vllm":
      return new VllmProvider(providerOptions);
    case "openai_compatible":
      return new OpenAICompatibleProvider(providerOptions);
    default:
      throw new Error(`Unsupported LLM_PROVIDER: ${config.provider}`);
  }
}
