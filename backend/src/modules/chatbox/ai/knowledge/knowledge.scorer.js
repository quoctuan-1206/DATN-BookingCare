import { expandSynonymPhrases, normalizeKnowledgeText, tokenizeKnowledgeText } from "./knowledge.normalizer.js";

export const RRF_K = 60;
export const MIN_HYBRID_LEXICAL_SCORE = 0.15;
export const MIN_HYBRID_SEMANTIC_SCORE = 0.55;

export function scoreKnowledgeChunk(query, title, content) {
  // Heuristic lexical relevance in [0, 1], not a probability/confidence score:
  // 0.65 keyword coverage + 0.25 title overlap + 0.10 heading overlap + exact phrase boost + synonym phrase assist.
  const queryTerms = [...new Set(tokenizeKnowledgeText(query, { removeStopWords: true }))];
  if (queryTerms.length === 0) return 0;

  const titleTerms = new Set(tokenizeKnowledgeText(title, { removeStopWords: true }));
  const contentTerms = new Set(tokenizeKnowledgeText(content, { removeStopWords: true }));
  const heading = String(content).split(/[\n.!?]/, 1)[0].trim();
  const headingTerms = heading.length <= 100 ? new Set(tokenizeKnowledgeText(heading, { removeStopWords: true })) : new Set();
  const matched = queryTerms.filter((term) => titleTerms.has(term) || contentTerms.has(term));

  const normalizedDoc = normalizeKnowledgeText(`${title} ${content}`);
  const synonymPhrases = expandSynonymPhrases(query);
  const synonymMatched = synonymPhrases.filter((phrase) => normalizedDoc.includes(phrase));

  if (matched.length === 0 && synonymMatched.length === 0) return 0;

  const titleMatches = matched.filter((term) => titleTerms.has(term)).length;
  const headingMatches = matched.filter((term) => headingTerms.has(term)).length;
  const coverage = matched.length / queryTerms.length;
  const titleBoost = (titleMatches / queryTerms.length) * 0.25;
  const headingBoost = (headingMatches / queryTerms.length) * 0.1;
  const phraseBoost = normalizedDoc.includes(normalizeKnowledgeText(query)) ? 0.1 : 0;
  const synonymBoost = synonymMatched.length > 0 ? Math.min(0.45, synonymMatched.length * 0.35) : 0;
  return Math.min(1, Number((coverage * 0.65 + titleBoost + headingBoost + phraseBoost + synonymBoost).toFixed(4)));
}

export function fuseHybridRanks(
  chunks,
  {
    semanticScores,
    k = RRF_K,
    minLexicalScore = MIN_HYBRID_LEXICAL_SCORE,
    minSemanticScore = MIN_HYBRID_SEMANTIC_SCORE,
  } = {},
) {
  if (!Array.isArray(chunks) || chunks.length === 0) return [];

  const lexicalRanked = chunks
    .filter((item) => item.score >= minLexicalScore)
    .sort((a, b) => b.score - a.score || a.title.localeCompare(b.title) || a.chunkId.localeCompare(b.chunkId));

  const semanticRanked = chunks
    .filter((item) => (semanticScores?.get(item.chunkId) ?? 0) >= minSemanticScore)
    .sort((a, b) => (semanticScores.get(b.chunkId) ?? 0) - (semanticScores.get(a.chunkId) ?? 0) || a.chunkId.localeCompare(b.chunkId));

  const lexicalRankMap = new Map(lexicalRanked.map((item, idx) => [item.chunkId, idx + 1]));
  const semanticRankMap = new Map(semanticRanked.map((item, idx) => [item.chunkId, idx + 1]));
  const maxPossibleRrf = 2 / (k + 1);

  const fused = [];
  for (const item of chunks) {
    const lexRank = lexicalRankMap.get(item.chunkId);
    const semRank = semanticRankMap.get(item.chunkId);
    if (!lexRank && !semRank) continue;
    const rawRrf = (lexRank ? 1 / (k + lexRank) : 0) + (semRank ? 1 / (k + semRank) : 0);
    const normalizedScore = Math.min(1, Number((rawRrf / maxPossibleRrf).toFixed(4)));
    fused.push({ ...item, score: normalizedScore });
  }

  return fused.sort((a, b) => b.score - a.score || a.title.localeCompare(b.title) || a.chunkId.localeCompare(b.chunkId));
}
