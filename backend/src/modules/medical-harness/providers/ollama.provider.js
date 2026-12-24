import { OpenAICompatibleProvider } from "./openai-compatible.provider.js";

function deriveOllamaOrigin(baseUrl) {
  return String(baseUrl || "http://localhost:11434/v1")
    .trim()
    .replace(/\/+$/, "")
    .replace(/\/v1$/i, "");
}

export class OllamaProvider extends OpenAICompatibleProvider {
  constructor(options = {}) {
    const baseUrl = options.baseUrl || "http://localhost:11434/v1";
    super({
      ...options,
      name: "ollama",
      baseUrl: baseUrl.endsWith("/v1") ? baseUrl : `${baseUrl.replace(/\/+$/, "")}/v1`,
    });
    this.ollamaOrigin = deriveOllamaOrigin(this.baseUrl);
  }

  async healthCheck() {
    const startedAt = Date.now();
    const controller = new AbortController();
    const timer = setTimeout(() => controller.abort(), Math.min(this.timeoutMs, 5_000));
    timer.unref?.();
    try {
      const response = await this.fetchImpl(`${this.ollamaOrigin}/api/tags`, {
        method: "GET",
        signal: controller.signal,
      });
      if (response.ok) {
        const data = await response.json().catch(() => null);
        const tags = Array.isArray(data?.models) ? data.models.map((m) => m?.name).filter(Boolean) : [];
        const modelAvailable = tags.some((name) => name === this.model || name === `${this.model}:latest`);
        return {
          healthy: true,
          provider: this.name,
          model: this.model,
          modelAvailable,
          status: modelAvailable ? "ok" : "model_not_pulled",
          latencyMs: Date.now() - startedAt,
          circuitState: this.circuitBreaker.snapshot().state,
        };
      }
      // Fall back to OpenAI-compatible /v1/models check if reverse proxy exposes /v1 only.
      return super.healthCheck();
    } catch {
      return {
        healthy: false,
        provider: this.name,
        model: this.model,
        modelAvailable: false,
        status: "unreachable",
        latencyMs: Date.now() - startedAt,
        circuitState: this.circuitBreaker.snapshot().state,
      };
    } finally {
      clearTimeout(timer);
    }
  }
}
