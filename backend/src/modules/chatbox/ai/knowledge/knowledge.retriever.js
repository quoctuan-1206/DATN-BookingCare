import { chunkArticle } from "./knowledge.chunker.js";
import { normalizeKnowledgeText, tokenizeKnowledgeText } from "./knowledge.normalizer.js";
import { fuseHybridRanks, scoreKnowledgeChunk } from "./knowledge.scorer.js";
import { computeSemanticScores } from "./knowledge.embedder.js";
import { knowledgeSearchSchema } from "./knowledge.schema.js";
import { findPublishedKnowledgeArticles } from "./knowledge.repository.js";
import { PATIENT_GUIDES } from "./patient-guides.js";
import { KNOWLEDGE_SOURCE_TYPES, MAX_KNOWLEDGE_RESULTS, MAX_KNOWLEDGE_CANDIDATES, MIN_KNOWLEDGE_SCORE } from "./knowledge.constants.js";

export { KNOWLEDGE_SOURCE_TYPES, MAX_KNOWLEDGE_RESULTS, MAX_KNOWLEDGE_CANDIDATES };

function isRequestedSource(sourceTypes, type) {
  return !sourceTypes || sourceTypes.includes(type);
}

function safeLogRetrieval(logger, details) {
  if (typeof logger !== "function") return;
  try {
    logger(JSON.stringify({ scope: "mediute-rag", event: "retrieve_complete", ...details }));
  } catch {
    // Logging must not alter retrieval output.
  }
}

export async function retrieveKnowledge({ query, sourceTypes, limit = MAX_KNOWLEDGE_RESULTS }, dependencies = {}) {
  const validated = knowledgeSearchSchema.parse({ query, sourceTypes, limit });
  query = validated.query;
  sourceTypes = validated.sourceTypes;
  limit = validated.limit ?? MAX_KNOWLEDGE_RESULTS;
  const normalizedQuery = normalizeKnowledgeText(query);
  const requestedTypes = sourceTypes?.length ? sourceTypes : KNOWLEDGE_SOURCE_TYPES;
  const resultLimit = Math.min(Math.max(Number(limit) || MAX_KNOWLEDGE_RESULTS, 1), MAX_KNOWLEDGE_RESULTS);
  const empty = { source: "RAG", query, returnedCount: 0, items: [] };
  if (!normalizedQuery || !tokenizeKnowledgeText(query, { removeStopWords: true }).length) return empty;

  const semanticEnabled = dependencies.semanticEnabled !== undefined
    ? Boolean(dependencies.semanticEnabled)
    : typeof dependencies.embedFn === "function" || Boolean(process.env.GEMINI_API_KEY?.trim());

  const articles = isRequestedSource(requestedTypes, "ARTICLE")
    ? await (dependencies.findArticles || findPublishedKnowledgeArticles)(query, {
      db: dependencies.db,
      take: MAX_KNOWLEDGE_CANDIDATES,
      allowRecentFallback: semanticEnabled,
    })
    : [];

  const articleChunks = articles.flatMap((article) => {
    if (article.article_type !== "NEWS" || article.is_active !== true || article.is_published !== true) return [];
    const chunks = chunkArticle(article);
    return chunks.map((chunk) => ({
      documentId: `article-${article.id}`,
      chunkId: chunk.id,
      sourceType: "ARTICLE",
      title: article.title,
      content: chunk.content,
      score: scoreKnowledgeChunk(query, article.title, chunk.content),
      url: `/articles/${article.id}`,
      updatedAt: article.updated_at ?? null,
    }));
  });

  const guideChunks = sourceTypes?.includes("SYSTEM_GUIDE")
    ? PATIENT_GUIDES.flatMap((guide) => [
      ...guide.sections.map((section) => ({
        documentId: guide.id,
        chunkId: `guide-${guide.id}-${section.id}`,
        sourceType: "SYSTEM_GUIDE",
        title: guide.title,
        category: guide.category,
        section: section.title,
        content: `${section.title}\n${section.content}`,
        score: scoreKnowledgeChunk(query, guide.title, `${section.title}\n${section.content}`),
        url: guide.sourceUrl,
        updatedAt: guide.updatedAt,
      })),
      ...guide.faqs.map((faq, index) => ({
        documentId: guide.id,
        chunkId: `guide-${guide.id}-faq-${index + 1}`,
        sourceType: "SYSTEM_GUIDE",
        title: guide.title,
        category: guide.category,
        section: faq.question,
        content: `Câu hỏi: ${faq.question}\nTrả lời: ${faq.answer}`,
        score: scoreKnowledgeChunk(query, guide.title, `Câu hỏi: ${faq.question}\nTrả lời: ${faq.answer}`),
        url: guide.sourceUrl,
        updatedAt: guide.updatedAt,
      })),
    ])
    : [];

  const allCandidates = [...articleChunks, ...guideChunks]
    .sort((a, b) => b.score - a.score || a.title.localeCompare(b.title) || a.chunkId.localeCompare(b.chunkId));

  let rankedCandidates;
  let strategy = "LEXICAL_FALLBACK";

  const semantic = semanticEnabled && allCandidates.length > 0
    ? await computeSemanticScores(query, allCandidates, {
      embedFn: dependencies.embedFn,
      enabled: semanticEnabled,
      logger: dependencies.logger,
    })
    : { available: false, scores: null };

  if (semantic.available) {
    strategy = "HYBRID_RRF";
    rankedCandidates = fuseHybridRanks(allCandidates, { semanticScores: semantic.scores });
  } else {
    rankedCandidates = allCandidates.filter((item) => item.score >= MIN_KNOWLEDGE_SCORE);
  }

  const seenChunks = new Set();
  const uniqueRanked = rankedCandidates
    .filter((item) => {
      const key = normalizeKnowledgeText(item.content);
      if (seenChunks.has(key)) return false;
      seenChunks.add(key);
      return true;
    })
    .slice(0, resultLimit);

  safeLogRetrieval(dependencies.logger, {
    strategy,
    candidateCount: allCandidates.length,
    returnedCount: uniqueRanked.length,
  });

  return { source: "RAG", query, returnedCount: uniqueRanked.length, items: uniqueRanked };
}
