import { redactPotentialSecrets } from "../utils/text-normalizer.js";

const HISTORICAL_GAP_MS = 24 * 60 * 60 * 1000; // Messages older than 24h are marked historical.

/**
 * Layer 4e — Conversation memory manager:
 * - Sliding window bounded by maxHistoryMessages.
 * - Separates historical (>24h or marked resolved) vs current complaints using timestamps.
 * - Generates a compact safe summary when conversations exceed summaryTriggerMessages.
 */
export function buildSlidingMemory({
  messages = [],
  existingSummary = null,
  maxHistoryMessages = 20,
  summaryTriggerMessages = 12,
  nowMs = Date.now(),
}) {
  const normalized = messages
    .filter((m) => m && typeof m.content === "string" && m.content.trim())
    .map((m) => {
      const createdAt = m.created_at || m.createdAt || null;
      const ts = createdAt ? new Date(createdAt).getTime() : nowMs;
      const isHistorical = Boolean(m.is_historical || m.isHistorical)
        || (Number.isFinite(ts) && nowMs - ts > HISTORICAL_GAP_MS);
      return {
        role: String(m.role || "USER").toLowerCase(),
        content: redactPotentialSecrets(m.content).slice(0, 1_000),
        createdAt: createdAt ? new Date(createdAt).toISOString() : null,
        isHistorical,
      };
    });

  const windowMessages = normalized.slice(-maxHistoryMessages);
  const olderMessages = normalized.length > summaryTriggerMessages
    ? normalized.slice(0, Math.max(0, normalized.length - Math.floor(maxHistoryMessages / 2)))
    : [];

  let summary = existingSummary ? redactPotentialSecrets(existingSummary).slice(0, 1_500) : null;
  if (olderMessages.length > 0) {
    const userSnippets = olderMessages
      .filter((m) => m.role === "user")
      .slice(-6)
      .map((m) => {
        const tag = m.isHistorical ? "[Trước đây]" : "[Gần đây]";
        return `${tag} ${m.content.slice(0, 160)}`;
      });
    if (userSnippets.length > 0) {
      summary = `Tóm tắt các lượt trước (dữ liệu tham khảo): ${userSnippets.join(" | ")}`.slice(0, 1_500);
    }
  }

  return {
    recentHistory: windowMessages,
    summary,
    totalMessages: normalized.length,
    historicalCount: windowMessages.filter((m) => m.isHistorical).length,
  };
}

export function computeExpiryDate(retentionDays, now = new Date()) {
  const days = Math.max(1, Number(retentionDays) || 90);
  return new Date(now.getTime() + days * 24 * 60 * 60 * 1000);
}
