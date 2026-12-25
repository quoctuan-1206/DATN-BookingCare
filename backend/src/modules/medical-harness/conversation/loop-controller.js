import crypto from "crypto";

export class LoopLimitError extends Error {
  constructor(message, code = "LOOP_LIMIT_EXCEEDED") {
    super(message);
    this.name = "LoopLimitError";
    this.code = code;
    this.statusCode = 429;
  }
}

/**
 * Layer 4f — Loop & resource controller:
 * Enforces hard MAX_ITERATIONS, request deadline timeout, max tool calls,
 * duplicate tool-call prevention, and token budget accounting.
 */
export class LoopController {
  constructor({
    maxIterations = 5,
    maxToolCalls = 3,
    timeoutMs = 60_000,
    maxTokens = 1_200,
  } = {}) {
    this.maxIterations = Math.max(1, Number(maxIterations) || 5);
    this.maxToolCalls = Math.max(0, Number(maxToolCalls) || 3);
    this.timeoutMs = Math.max(1_000, Number(timeoutMs) || 60_000);
    this.maxTokens = Math.max(64, Number(maxTokens) || 1_200);
    this.startedAt = Date.now();
    this.iterations = 0;
    this.toolCalls = 0;
    this.tokensUsed = 0;
    this.seenToolCalls = new Set();
    this.abortController = new AbortController();
    this.timer = setTimeout(() => {
      this.abortController.abort(new DOMException("Harness deadline exceeded", "TimeoutError"));
    }, this.timeoutMs);
    this.timer.unref?.();
  }

  get signal() {
    return this.abortController.signal;
  }

  remainingMs() {
    return Math.max(0, this.timeoutMs - (Date.now() - this.startedAt));
  }

  nextIteration() {
    this.checkDeadline();
    if (this.iterations >= this.maxIterations) {
      throw new LoopLimitError("Đã đạt giới hạn số vòng xử lý tối đa.", "MAX_ITERATIONS_EXCEEDED");
    }
    this.iterations += 1;
    return this.iterations;
  }

  checkDeadline() {
    if (this.abortController.signal.aborted || this.remainingMs() <= 0) {
      throw new LoopLimitError("Yêu cầu vượt quá thời gian xử lý cho phép.", "REQUEST_TIMEOUT");
    }
  }

  registerToolCall(toolName, args) {
    this.checkDeadline();
    if (this.toolCalls >= this.maxToolCalls) {
      throw new LoopLimitError("Đã đạt giới hạn số lần gọi công cụ.", "MAX_TOOL_CALLS_EXCEEDED");
    }
    const fingerprint = crypto
      .createHash("sha256")
      .update(`${toolName}:${JSON.stringify(args ?? {})}`)
      .digest("hex");
    if (this.seenToolCalls.has(fingerprint)) {
      return { allowed: false, reason: "duplicate_tool_call" };
    }
    this.seenToolCalls.add(fingerprint);
    this.toolCalls += 1;
    return { allowed: true, reason: null };
  }

  recordTokens(count) {
    const n = Number(count) || 0;
    if (n > 0) this.tokensUsed += n;
  }

  dispose() {
    clearTimeout(this.timer);
  }
}
