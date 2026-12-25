import { getMedicalLlmConfig } from "../config/medical-llm.config.js";

const MAX_KEYS = 20_000;

export function createMedicalRateLimiter({
  maxRequests = null,
  maxSessionRequests = null,
  windowMs = null,
  now = () => Date.now(),
} = {}) {
  const userWindows = new Map();
  const sessionWindows = new Map();

  const resolveLimits = () => {
    let config;
    try {
      config = getMedicalLlmConfig();
    } catch {
      config = { rateLimit: 20, sessionRateLimit: 12, rateWindowSeconds: 60 };
    }
    return {
      userMax: maxRequests ?? config.rateLimit,
      sessionMax: maxSessionRequests ?? config.sessionRateLimit,
      winMs: windowMs ?? config.rateWindowSeconds * 1000,
    };
  };

  const cleanup = (map, currentTime) => {
    if (map.size < MAX_KEYS) return;
    for (const [k, entry] of map) {
      if (entry.resetAt <= currentTime) map.delete(k);
    }
  };

  const peekBucket = (map, key, limit, winMs, currentTime) => {
    cleanup(map, currentTime);
    let entry = map.get(key);
    if (!entry || entry.resetAt <= currentTime) {
      entry = { count: 0, resetAt: currentTime + winMs };
      map.set(key, entry);
    }
    if (entry.count >= limit) {
      return {
        allowed: false,
        entry,
        retryAfter: Math.max(1, Math.ceil((entry.resetAt - currentTime) / 1000)),
      };
    }
    return { allowed: true, entry, retryAfter: 0 };
  };

  return function medicalRateLimit(req, res, next) {
    const { userMax, sessionMax, winMs } = resolveLimits();
    const currentTime = now();
    const userKey = req.user?.id ? `user:${req.user.id}` : `ip:${req.ip || "unknown"}`;

    const userCheck = peekBucket(userWindows, userKey, userMax, winMs, currentTime);
    if (!userCheck.allowed) {
      res.setHeader("Retry-After", String(userCheck.retryAfter));
      return res.status(429).json({
        success: false,
        message: "Bạn đã gửi quá nhiều yêu cầu trong thời gian ngắn. Vui lòng thử lại sau. Nếu đang khẩn cấp, hãy gọi 115.",
      });
    }

    const sessionId = typeof req.body?.session_id === "string" ? req.body.session_id.trim() : null;
    let sessionCheck = null;
    if (sessionId) {
      const sessionKey = `${userKey}:session:${sessionId.slice(0, 64)}`;
      sessionCheck = peekBucket(sessionWindows, sessionKey, sessionMax, winMs, currentTime);
      if (!sessionCheck.allowed) {
        res.setHeader("Retry-After", String(sessionCheck.retryAfter));
        return res.status(429).json({
          success: false,
          message: "Phiên trò chuyện đang nhận quá nhiều tin nhắn liên tiếp. Vui lòng chờ một chút. Nếu khẩn cấp, hãy gọi 115.",
        });
      }
    }

    // Commit increments atomically only when both user and session quotas allow.
    userCheck.entry.count += 1;
    if (sessionCheck) sessionCheck.entry.count += 1;
    return next();
  };
}

export const medicalRateLimit = createMedicalRateLimiter();
