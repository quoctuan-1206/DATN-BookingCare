import prisma from "../../../../config/prisma.js";
import { expandSynonymTerms, tokenizeKnowledgeText, tokenizeRawKnowledgeText } from "./knowledge.normalizer.js";
import { KnowledgeRetrievalError } from "./knowledge.error.js";
import { MAX_KNOWLEDGE_CANDIDATES } from "./knowledge.constants.js";

const SEARCH_FIELDS = ["title", "description", "slug", "content_markdown", "content_html"];
const RECENT_FALLBACK_TAKE = 30;
const ARTICLE_SELECT = {
  id: true,
  title: true,
  slug: true,
  description: true,
  content_markdown: true,
  content_html: true,
  article_type: true,
  is_active: true,
  is_published: true,
  updated_at: true,
};

function buildCandidateWhere(query) {
  const rawTerms = tokenizeRawKnowledgeText(query, { removeStopWords: true });
  const foldedTerms = tokenizeKnowledgeText(query, { removeStopWords: true });
  const synonymTerms = expandSynonymTerms(query);
  // Keep both accented Vietnamese tokens (for title/content ILIKE) and unaccented/synonym tokens (for slug/ASCII).
  const terms = [...new Set([...rawTerms, ...foldedTerms, ...synonymTerms])].slice(0, 12);
  const where = { is_active: true, is_published: true, article_type: "NEWS" };
  if (terms.length) {
    where.OR = terms.flatMap((term) => SEARCH_FIELDS.map((field) => ({ [field]: { contains: term, mode: "insensitive" } })));
  }
  return where;
}

export async function findPublishedKnowledgeArticles(
  query,
  { db = prisma, take = MAX_KNOWLEDGE_CANDIDATES, allowRecentFallback = false } = {},
) {
  const boundedTake = Math.min(Math.max(take, 1), MAX_KNOWLEDGE_CANDIDATES);
  try {
    const matched = await db.articles.findMany({
      where: buildCandidateWhere(query),
      select: ARTICLE_SELECT,
      orderBy: [{ updated_at: "desc" }, { id: "desc" }],
      take: boundedTake,
    });
    if (matched.length > 0 || !allowRecentFallback) return matched;

    // Semantic fallback: fetch recent published articles so vector similarity can still find conceptual matches.
    return await db.articles.findMany({
      where: { is_active: true, is_published: true, article_type: "NEWS" },
      select: ARTICLE_SELECT,
      orderBy: [{ updated_at: "desc" }, { id: "desc" }],
      take: Math.min(boundedTake, RECENT_FALLBACK_TAKE),
    });
  } catch {
    // Do not forward driver errors, query text, or connection details.
    throw new KnowledgeRetrievalError();
  }
}
