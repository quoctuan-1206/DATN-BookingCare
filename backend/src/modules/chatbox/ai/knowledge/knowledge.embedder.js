import { generateGeminiEmbeddings } from "../gemini.client.js";

export const MAX_EMBEDDING_CACHE_ENTRIES = 1_000;
export const MAX_EMBED_CHUNKS_PER_QUERY = 40;
export const EMBED_TIMEOUT_MS = 8_000;

const embeddingCache = new Map();

export function clearEmbeddingCache() {
  embeddingCache.clear();
}

export function getEmbeddingCacheSize() {
  return embeddingCache.size;
}

export function makeEmbeddingCacheKey(chunk) {
  const version = chunk?.updatedAt instanceof Date
    ? chunk.updatedAt.toISOString()
    : String(chunk?.updatedAt ?? "static");
  return `${chunk?.chunkId || "unknown"}:${version}`;
}

function getCachedVector(key) {
  if (!embeddingCache.has(key)) return null;
  const vector = embeddingCache.get(key);
  // Refresh LRU order.
  embeddingCache.delete(key);
  embeddingCache.set(key, vector);
  return vector;
}

function setCachedVector(key, vector) {
  if (!Array.isArray(vector) || vector.length === 0) return;
  if (embeddingCache.has(key)) {
    embeddingCache.delete(key);
  } else if (embeddingCache.size >= MAX_EMBEDDING_CACHE_ENTRIES) {
    const oldestKey = embeddingCache.keys().next().value;
    if (oldestKey !== undefined) embeddingCache.delete(oldestKey);
  }
  embeddingCache.set(key, vector);
}

export function cosineSimilarity(vecA, vecB) {
  if (!Array.isArray(vecA) || !Array.isArray(vecB) || vecA.length === 0 || vecA.length !== vecB.length) {
    return 0;
  }
  let dot = 0;
  let normA = 0;
  let normB = 0;
  for (let i = 0; i < vecA.length; i += 1) {
    const a = Number(vecA[i]);
    const b = Number(vecB[i]);
    if (!Number.isFinite(a) || !Number.isFinite(b)) return 0;
    dot += a * b;
    normA += a * a;
    normB += b * b;
  }
  if (normA <= 0 || normB <= 0) return 0;
  const raw = dot / (Math.sqrt(normA) * Math.sqrt(normB));
  return Math.max(0, Math.min(1, Number(raw.toFixed(4))));
}

function withTimeout(promise, ms) {
  let timer;
  const timeoutPromise = new Promise((_, reject) => {
    timer = setTimeout(() => {
      const error = new Error("Embedding request timed out");
      error.name = "TimeoutError";
      reject(error);
    }, ms);
  });
  return Promise.race([promise, timeoutPromise]).finally(() => clearTimeout(timer));
}

function classifyEmbeddingError(error) {
  const status = Number(error?.status || error?.statusCode) || null;
  const message = [error?.code, error?.message].filter(Boolean).join(" ");
  if (error?.code === "GEMINI_NOT_CONFIGURED") return "missing_configuration";
  if (error?.name === "TimeoutError" || /timeout|timed out/i.test(message)) return "timeout";
  if (status === 429 || /RESOURCE_EXHAUSTED|quota|rate.?limit/i.test(message)) return "quota";
  if (status === 401 || /API_KEY_INVALID|invalid api key/i.test(message)) return "invalid_api_key";
  return "request_failed";
}

function safeLog(logger, event, details = {}) {
  if (typeof logger !== "function") return;
  try {
    logger(JSON.stringify({ scope: "mediute-rag", event, ...details }));
  } catch {
    // Logging must never affect retrieval behavior.
  }
}

export async function computeSemanticScores(
  query,
  chunks,
  {
    embedFn = null,
    enabled = undefined,
    timeoutMs = EMBED_TIMEOUT_MS,
    logger = null,
  } = {},
) {
  if (!Array.isArray(chunks) || chunks.length === 0) {
    return { available: false, scores: null, reason: "empty_chunks" };
  }

  const useCustomEmbed = typeof embedFn === "function";
  const isEnabled = enabled !== undefined
    ? Boolean(enabled)
    : useCustomEmbed || Boolean(process.env.GEMINI_API_KEY?.trim());

  if (!isEnabled) {
    return { available: false, scores: null, reason: "disabled" };
  }

  const activeEmbed = useCustomEmbed ? embedFn : generateGeminiEmbeddings;
  const targetChunks = chunks.slice(0, MAX_EMBED_CHUNKS_PER_QUERY);

  const missingChunks = [];
  const chunkVectors = new Map();
  for (const chunk of targetChunks) {
    const key = makeEmbeddingCacheKey(chunk);
    const cached = getCachedVector(key);
    if (cached) {
      chunkVectors.set(chunk.chunkId, cached);
    } else {
      missingChunks.push({ chunk, key });
    }
  }

  try {
    const queryPromise = withTimeout(
      activeEmbed({ texts: [query], taskType: "RETRIEVAL_QUERY" }),
      timeoutMs,
    );
    const docPromise = missingChunks.length > 0
      ? withTimeout(
        activeEmbed({
          texts: missingChunks.map(({ chunk }) => `${chunk.title}\n${chunk.content}`),
          taskType: "RETRIEVAL_DOCUMENT",
        }),
        timeoutMs,
      )
      : Promise.resolve([]);

    const [queryVectors, docVectors] = await Promise.all([queryPromise, docPromise]);
    const queryVector = Array.isArray(queryVectors) ? queryVectors[0] : null;
    if (!Array.isArray(queryVector) || queryVector.length === 0) {
      return { available: false, scores: null, reason: "empty_query_vector" };
    }

    if (missingChunks.length > 0) {
      if (!Array.isArray(docVectors) || docVectors.length !== missingChunks.length) {
        return { available: false, scores: null, reason: "mismatched_doc_vectors" };
      }
      missingChunks.forEach(({ chunk, key }, index) => {
        const vector = docVectors[index];
        if (Array.isArray(vector) && vector.length > 0) {
          setCachedVector(key, vector);
          chunkVectors.set(chunk.chunkId, vector);
        }
      });
    }

    const scores = new Map();
    for (const chunk of targetChunks) {
      const vec = chunkVectors.get(chunk.chunkId);
      scores.set(chunk.chunkId, vec ? cosineSimilarity(queryVector, vec) : 0);
    }
    return { available: true, scores, reason: "ok" };
  } catch (error) {
    const category = classifyEmbeddingError(error);
    safeLog(logger, "embedding_fallback", { category });
    return { available: false, scores: null, reason: category };
  }
}
