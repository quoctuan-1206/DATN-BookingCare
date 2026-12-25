export class LLMProviderError extends Error {
  constructor(message, { code = "LLM_PROVIDER_ERROR", statusCode = 503, retryable = false } = {}) {
    super(message);
    this.name = "LLMProviderError";
    this.code = code;
    this.statusCode = statusCode;
    this.retryable = retryable;
  }
}

export class CircuitBreaker {
  constructor({ failureThreshold = 5, resetTimeoutMs = 30_000, now = () => Date.now() } = {}) {
    this.failureThreshold = failureThreshold;
    this.resetTimeoutMs = resetTimeoutMs;
    this.now = now;
    this.state = "CLOSED";
    this.failureCount = 0;
    this.openedAt = null;
  }

  canExecute() {
    if (this.state === "CLOSED") return true;
    if (this.state === "OPEN") {
      if (this.now() - this.openedAt >= this.resetTimeoutMs) {
        this.state = "HALF_OPEN";
        return true;
      }
      return false;
    }
    return true;
  }

  recordSuccess() {
    this.state = "CLOSED";
    this.failureCount = 0;
    this.openedAt = null;
  }

  recordFailure() {
    this.failureCount += 1;
    if (this.state === "HALF_OPEN" || this.failureCount >= this.failureThreshold) {
      this.state = "OPEN";
      this.openedAt = this.now();
    }
  }

  snapshot() {
    return {
      state: this.state,
      failureCount: this.failureCount,
    };
  }
}

export function computeBackoffMs(attempt, { baseMs = 250, maxMs = 2_000, random = Math.random } = {}) {
  const exponential = Math.min(maxMs, baseMs * (2 ** attempt));
  const jitter = Math.floor(random() * Math.max(50, exponential * 0.3));
  return exponential + jitter;
}

export function sleep(ms, signal) {
  return new Promise((resolve, reject) => {
    if (signal?.aborted) {
      reject(signal.reason || new DOMException("Aborted", "AbortError"));
      return;
    }
    const timer = setTimeout(() => {
      signal?.removeEventListener?.("abort", onAbort);
      resolve();
    }, ms);
    const onAbort = () => {
      clearTimeout(timer);
      reject(signal.reason || new DOMException("Aborted", "AbortError"));
    };
    signal?.addEventListener?.("abort", onAbort, { once: true });
  });
}

/**
 * Abstract base contract matching MedicalLLMProvider:
 * - generate(request: MedicalLLMRequest): Promise<MedicalLLMResponse>
 * - healthCheck(): Promise<ProviderHealth>
 */
export class MedicalLLMProvider {
  constructor(name) {
    this.name = name;
  }

  async generate(_request) {
    throw new Error("MedicalLLMProvider.generate must be implemented");
  }

  async healthCheck() {
    throw new Error("MedicalLLMProvider.healthCheck must be implemented");
  }
}
