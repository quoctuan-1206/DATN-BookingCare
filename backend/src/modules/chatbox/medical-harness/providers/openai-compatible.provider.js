import {
  CircuitBreaker,
  LLMProviderError,
  MedicalLLMProvider,
  computeBackoffMs,
  sleep,
} from "./llm-provider.interface.js";
import { stripModelThinkingArtifacts } from "../utils/text-normalizer.js";

function normalizeBaseUrl(rawUrl) {
  return String(rawUrl || "").trim().replace(/\/+$/, "");
}

function classifyNetworkError(error) {
  const text = [error?.name, error?.code, error?.cause?.code, error?.message]
    .filter(Boolean)
    .join(" ");
  if (error?.name === "AbortError" || error?.name === "TimeoutError" || /timeout|timed out/i.test(text)) {
    return new LLMProviderError("LLM request timed out", {
      code: "LLM_TIMEOUT",
      statusCode: 504,
      retryable: true,
    });
  }
  if (/ECONNREFUSED|ECONNRESET|ENOTFOUND|EAI_AGAIN|fetch failed|network/i.test(text)) {
    return new LLMProviderError("LLM provider connection failed", {
      code: "LLM_CONNECTION_FAILED",
      statusCode: 503,
      retryable: true,
    });
  }
  return new LLMProviderError("LLM provider request failed", {
    code: "LLM_REQUEST_FAILED",
    statusCode: 502,
    retryable: false,
  });
}

function classifyHttpStatus(status) {
  if (status === 401 || status === 403) {
    return new LLMProviderError("LLM provider authentication failed", {
      code: "LLM_AUTH_FAILED",
      statusCode: 503,
      retryable: false,
    });
  }
  if (status === 404) {
    return new LLMProviderError("LLM model or endpoint not found", {
      code: "LLM_MODEL_NOT_FOUND",
      statusCode: 503,
      retryable: false,
    });
  }
  if (status === 429) {
    return new LLMProviderError("LLM provider rate limit reached", {
      code: "LLM_RATE_LIMITED",
      statusCode: 503,
      retryable: true,
    });
  }
  if (status >= 500) {
    return new LLMProviderError("LLM provider unavailable", {
      code: "LLM_UNAVAILABLE",
      statusCode: 503,
      retryable: true,
    });
  }
  return new LLMProviderError("LLM provider rejected request", {
    code: "LLM_BAD_REQUEST",
    statusCode: 502,
    retryable: false,
  });
}

function combineAbortSignals(externalSignal, timeoutMs) {
  const controller = new AbortController();
  const timeoutId = setTimeout(() => {
    controller.abort(new DOMException("Request timed out", "TimeoutError"));
  }, timeoutMs);
  timeoutId.unref?.();

  const onExternalAbort = () => {
    controller.abort(externalSignal.reason || new DOMException("Aborted", "AbortError"));
  };
  if (externalSignal) {
    if (externalSignal.aborted) onExternalAbort();
    else externalSignal.addEventListener("abort", onExternalAbort, { once: true });
  }

  return {
    signal: controller.signal,
    cleanup: () => {
      clearTimeout(timeoutId);
      externalSignal?.removeEventListener?.("abort", onExternalAbort);
    },
  };
}

export class OpenAICompatibleProvider extends MedicalLLMProvider {
  constructor({
    name = "openai_compatible",
    baseUrl,
    apiKey = "",
    model,
    timeoutMs = 60_000,
    maxRetries = 2,
    maxTokens = 1_200,
    temperature = 0.2,
    topP = 0.9,
    fetchImpl = globalThis.fetch,
    circuitBreaker = new CircuitBreaker(),
    sleepImpl = sleep,
    randomImpl = Math.random,
  } = {}) {
    super(name);
    this.baseUrl = normalizeBaseUrl(baseUrl);
    this.apiKey = apiKey;
    this.model = model;
    this.timeoutMs = timeoutMs;
    this.maxRetries = maxRetries;
    this.maxTokens = maxTokens;
    this.temperature = temperature;
    this.topP = topP;
    this.fetchImpl = fetchImpl;
    this.circuitBreaker = circuitBreaker;
    this.sleepImpl = sleepImpl;
    this.randomImpl = randomImpl;
  }

  buildHeaders() {
    const headers = { "Content-Type": "application/json" };
    if (this.apiKey) headers.Authorization = `Bearer ${this.apiKey}`;
    return headers;
  }

  buildRequestBody(request) {
    const body = {
      model: request.model || this.model,
      messages: request.messages,
      temperature: request.temperature ?? this.temperature,
      top_p: request.topP ?? this.topP,
      max_tokens: request.maxTokens ?? this.maxTokens,
      stream: false,
    };
    if (request.responseFormat) {
      body.response_format = request.responseFormat;
    }
    return body;
  }

  async generate(request) {
    if (!this.circuitBreaker.canExecute()) {
      throw new LLMProviderError("LLM circuit breaker is open", {
        code: "LLM_CIRCUIT_OPEN",
        statusCode: 503,
        retryable: false,
      });
    }

    const endpoint = `${this.baseUrl}/chat/completions`;
    const body = JSON.stringify(this.buildRequestBody(request));
    const startedAt = Date.now();
    const maxAttempts = 1 + Math.max(0, this.maxRetries);
    let lastError = null;

    for (let attempt = 0; attempt < maxAttempts; attempt += 1) {
      if (attempt > 0) {
        const delayMs = computeBackoffMs(attempt - 1, { random: this.randomImpl });
        await this.sleepImpl(delayMs, request.signal);
      }

      const { signal, cleanup } = combineAbortSignals(
        request.signal,
        request.timeoutMs || this.timeoutMs,
      );
      try {
        const response = await this.fetchImpl(endpoint, {
          method: "POST",
          headers: this.buildHeaders(),
          body,
          signal,
        });

        if (!response.ok) {
          throw classifyHttpStatus(response.status);
        }

        let payload;
        try {
          payload = await response.json();
        } catch {
          throw new LLMProviderError("LLM returned invalid JSON payload", {
            code: "LLM_INVALID_JSON",
            statusCode: 502,
            retryable: false,
          });
        }

        const rawContent = payload?.choices?.[0]?.message?.content;
        const content = typeof rawContent === "string"
          ? stripModelThinkingArtifacts(rawContent)
          : "";
        if (!content) {
          throw new LLMProviderError("LLM returned empty content", {
            code: "LLM_EMPTY_RESPONSE",
            statusCode: 502,
            retryable: false,
          });
        }

        this.circuitBreaker.recordSuccess();
        return {
          text: content,
          model: payload?.model || request.model || this.model,
          provider: this.name,
          finishReason: payload?.choices?.[0]?.finish_reason || null,
          usage: {
            promptTokens: Number(payload?.usage?.prompt_tokens) || 0,
            completionTokens: Number(payload?.usage?.completion_tokens) || 0,
            totalTokens: Number(payload?.usage?.total_tokens) || 0,
          },
          latencyMs: Date.now() - startedAt,
          attempts: attempt + 1,
        };
      } catch (error) {
        const providerError = error instanceof LLMProviderError
          ? error
          : classifyNetworkError(error);
        lastError = providerError;

        if (!providerError.retryable || request.signal?.aborted || attempt === maxAttempts - 1) {
          this.circuitBreaker.recordFailure();
          throw providerError;
        }
      } finally {
        cleanup();
      }
    }

    this.circuitBreaker.recordFailure();
    throw lastError || new LLMProviderError("LLM request failed", { code: "LLM_REQUEST_FAILED" });
  }

  async healthCheck() {
    const startedAt = Date.now();
    const { signal, cleanup } = combineAbortSignals(null, Math.min(this.timeoutMs, 5_000));
    try {
      const response = await this.fetchImpl(`${this.baseUrl}/models`, {
        method: "GET",
        headers: this.buildHeaders(),
        signal,
      });
      if (!response.ok) {
        return {
          healthy: false,
          provider: this.name,
          model: this.model,
          status: `http_${response.status}`,
          latencyMs: Date.now() - startedAt,
          circuitState: this.circuitBreaker.snapshot().state,
        };
      }
      const data = await response.json().catch(() => null);
      const models = Array.isArray(data?.data) ? data.data.map((m) => m?.id).filter(Boolean) : [];
      return {
        healthy: true,
        provider: this.name,
        model: this.model,
        modelAvailable: models.length === 0 ? null : models.includes(this.model),
        status: "ok",
        latencyMs: Date.now() - startedAt,
        circuitState: this.circuitBreaker.snapshot().state,
      };
    } catch {
      return {
        healthy: false,
        provider: this.name,
        model: this.model,
        status: "unreachable",
        latencyMs: Date.now() - startedAt,
        circuitState: this.circuitBreaker.snapshot().state,
      };
    } finally {
      cleanup();
    }
  }
}
