import test from "node:test";
import assert from "node:assert/strict";
import express from "express";
import { normalizeKnowledgeText, tokenizeKnowledgeText } from "../src/modules/chatbox/ai/knowledge/knowledge.normalizer.js";
import { articleToPlainText, chunkArticle } from "../src/modules/chatbox/ai/knowledge/knowledge.chunker.js";
import { scoreKnowledgeChunk } from "../src/modules/chatbox/ai/knowledge/knowledge.scorer.js";
import { clearEmbeddingCache, cosineSimilarity, getEmbeddingCacheSize } from "../src/modules/chatbox/ai/knowledge/knowledge.embedder.js";
import { retrieveKnowledge, MAX_KNOWLEDGE_CANDIDATES } from "../src/modules/chatbox/ai/knowledge/knowledge.retriever.js";
import { KnowledgeRetrievalError } from "../src/modules/chatbox/ai/knowledge/knowledge.error.js";
import { AiService } from "../src/modules/chatbox/services/ai.service.js";
import aiService from "../src/modules/chatbox/services/ai.service.js";
import aiRoutes from "../src/modules/chatbox/routes/ai.routes.js";

const article = (overrides = {}) => ({
  id: 17,
  title: "Chăm sóc sức khỏe tim mạch",
  slug: "cham-soc-tim-mach",
  description: null,
  content_markdown: "## Dấu hiệu\n\nĐau ngực và khó thở cần được bác sĩ đánh giá.",
  content_html: null,
  article_type: "NEWS",
  is_active: true,
  is_published: true,
  updated_at: new Date("2026-10-01T00:00:00Z"),
  ...overrides,
});

test("knowledge normalization matches Vietnamese with and without accents and keeps negation", () => {
  assert.equal(normalizeKnowledgeText("Bác sĩ Đặng — tim mạch"), "bac si dang tim mach");
  assert.deepEqual(tokenizeKnowledgeText("không nên tự ý dùng thuốc", { removeStopWords: true }), ["khong", "nen", "tu", "y", "dung", "thuoc"]);
});

test("article content is converted to plain text and script/style content is excluded", () => {
  const content = articleToPlainText(article({
    content_html: "<h2>Hướng dẫn</h2><p>Uống thuốc &amp; theo chỉ dẫn.</p><script>secret-token</script><style>hidden</style>",
  }));
  assert.match(content, /Hướng dẫn/);
  assert.match(content, /Uống thuốc & theo chỉ dẫn/);
  assert.doesNotMatch(content, /secret-token|hidden/);
});

test("chunker bounds long article chunks and scoring prefers matching titles", () => {
  const chunks = chunkArticle(article({ content_markdown: `${"Đau ngực cần được đánh giá. ".repeat(80)}` }), { maxChars: 180, overlapChars: 20 });
  assert.ok(chunks.length > 1);
  assert.ok(chunks.every((chunk) => chunk.content.length <= 180));
  assert.ok(chunks.every((chunk) => chunk.id.startsWith("article-17-chunk-")));
  assert.ok(scoreKnowledgeChunk("tim mạch", "Chăm sóc tim mạch", "Bài viết sức khỏe") > scoreKnowledgeChunk("tim mạch", "Tin sức khỏe", "Thông tin tim mạch"));
  assert.equal(scoreKnowledgeChunk("thuốc", "Chăm sóc tim mạch", "Thông tin về tim mạch"), 0);
});

test("knowledge retriever queries only published active NEWS with a bounded projection", async () => {
  let args;
  const result = await retrieveKnowledge({ query: "chăm sóc tim mạch", limit: 5 }, {
    db: { articles: { findMany: async (query) => { args = query; return [article()]; } } },
  });
  assert.equal(args.where.is_active, true);
  assert.equal(args.where.is_published, true);
  assert.equal(args.where.article_type, "NEWS");
  assert.equal(args.take, MAX_KNOWLEDGE_CANDIDATES);
  assert.deepEqual(args.orderBy, [{ updated_at: "desc" }, { id: "desc" }]);
  assert.equal("author_id" in args.select, false);
  assert.equal(result.source, "RAG");
  assert.equal(result.returnedCount, 1);
  assert.equal(result.items[0].sourceType, "ARTICLE");
  assert.equal(result.items[0].url, "/articles/17");
  assert.ok(result.items[0].score > 0);
});

test("knowledge retriever indexes published patient guides through the existing RAG scorer", async () => {
  let articleLookups = 0;
  const result = await retrieveKnowledge({ query: "cách đặt lịch khám", sourceTypes: ["SYSTEM_GUIDE"] }, {
    db: { articles: { findMany: async () => { articleLookups += 1; return []; } } },
  });
  assert.equal(articleLookups, 0);
  assert.ok(result.returnedCount > 0);
  assert.equal(result.items[0].sourceType, "SYSTEM_GUIDE");
  assert.equal(result.items[0].documentId, "patient-booking-guide");
  assert.equal(result.items[0].title, "Đặt lịch khám");
  assert.equal(result.items[0].url, "/help/patient-booking-guide");
  assert.equal(result.items[0].category, "Đặt lịch");
  assert.equal(typeof result.items[0].section, "string");
  assert.match(result.items.find((item) => item.section === "Các bước đặt lịch")?.content || "", /Xác nhận đặt lịch/);
});

test("knowledge retriever rejects unpublished or non-NEWS mocked rows and skips unsupported source types", async () => {
  let calls = 0;
  const db = { articles: { findMany: async () => { calls += 1; return [
    article({ id: 1, is_published: false }),
    article({ id: 2, is_active: false }),
    article({ id: 3, article_type: "DOCTOR" }),
  ]; } } };
  const result = await retrieveKnowledge({ query: "tim mạch" }, { db });
  assert.deepEqual(result.items, []);
  assert.deepEqual(await retrieveKnowledge({ query: "tim mạch", sourceTypes: ["FAQ"] }, { db }), {
    source: "RAG", query: "tim mạch", returnedCount: 0, items: [],
  });
  assert.equal(calls, 1);
});

test("knowledge database errors use a sanitized 503 error", async () => {
  await assert.rejects(
    retrieveKnowledge({ query: "tim mạch" }, { db: { articles: { findMany: async () => { throw new Error("SELECT secret from articles"); } } } }),
    (error) => error instanceof KnowledgeRetrievalError && error.statusCode === 503 && !error.message.includes("SELECT"),
  );
});

test("AI service routes RAG and HYBRID through knowledge while preserving the database result", async () => {
  const knowledgeCalls = [];
  const databaseCalls = [];
  let mode = "RAG";
  const service = new AiService({
    analyzeMessage: async () => ({ intent: "MEDICAL_QUESTION", retrievalMode: mode, filters: {
      specialty: null, doctorName: null, clinicName: null, district: null, maxPrice: null,
    } }),
    databaseRetriever: async (analysis) => { databaseCalls.push(analysis); return { source: "NONE", entityType: null, total: 0, items: [] }; },
    knowledgeRetriever: async (input) => { knowledgeCalls.push(input); return { source: "RAG", returnedCount: 0, items: [] }; },
  });
  const rag = await service.retrieve("đau ngực");
  assert.equal(rag.retrieval.source, "NONE");
  assert.equal(rag.knowledge.source, "RAG");
  assert.deepEqual(knowledgeCalls, [{ query: "đau ngực" }]);
  assert.equal(databaseCalls.length, 1);
  mode = "HYBRID";
  await service.retrieve("thông tin huyết áp");
  assert.equal(knowledgeCalls.length, 2);
  assert.equal(databaseCalls.length, 2);
  assert.deepEqual(await service.searchKnowledge({ query: "tìm bài" }), { source: "RAG", returnedCount: 0, items: [] });
});

test("AI chat answers website how-to questions from patient guides without Gemini analysis or generation", async () => {
  const knowledgeCalls = [];
  let databaseCalls = 0;
  const service = new AiService({
    analyzeMessage: async () => { throw new Error("How-to questions should not need Gemini analysis"); },
    databaseRetriever: async () => { databaseCalls += 1; return { source: "NONE", entityType: null, total: 0, items: [] }; },
    knowledgeRetriever: async (input) => {
      knowledgeCalls.push(input);
      return { source: "RAG", returnedCount: 1, items: [{
        documentId: "patient-booking-guide", chunkId: "guide-patient-booking-guide-steps",
        sourceType: "SYSTEM_GUIDE", title: "Đặt lịch khám", content: "Chọn giờ khám rồi xác nhận.",
        score: 0.9, url: "/help/patient-booking-guide",
      }] };
    },
    answerGenerator: async () => { throw new Error("How-to answers should come from the guide source"); },
  });

  const response = await service.chat("Cách đặt lịch khám trên web?");
  assert.deepEqual(knowledgeCalls, [{ query: "Cách đặt lịch khám trên web?", sourceTypes: ["SYSTEM_GUIDE"] }]);
  assert.equal(databaseCalls, 0);
  assert.equal(response.intent, "SYSTEM_GUIDE");
  assert.equal(response.retrievalMode, "RAG");
  assert.equal(response.answerOrigin, "DETERMINISTIC");
  assert.match(response.answer, /Chọn giờ khám rồi xác nhận/);
  assert.equal(response.sources[0].url, "/help/patient-booking-guide");
});

test("knowledge retriever removes duplicate chunks, applies the result cap, and returns no weak matches", async () => {
  const duplicateContent = "Thông tin tim mạch hữu ích và đã được kiểm duyệt.";
  const articles = [
    article({ id: 1, content_markdown: duplicateContent }),
    article({ id: 2, content_markdown: duplicateContent }),
    ...Array.from({ length: 12 }, (_, index) => article({
      id: index + 3,
      title: `Tim mạch bài ${index}`,
      content_markdown: `Tim mạch ${index} có nội dung chi tiết khác nhau.`,
    })),
  ];
  const result = await retrieveKnowledge({ query: "tim mạch", limit: 10 }, {
    db: { articles: { findMany: async () => articles } },
  });
  assert.equal(result.items.length, 10);
  assert.equal(result.items.filter((item) => item.content === duplicateContent).length, 1);
  const weak = await retrieveKnowledge({ query: "khám da liễu" }, {
    db: { articles: { findMany: async () => [article({ content_markdown: "Tư vấn dịch vụ và thông tin sức khỏe." })] } },
  });
  assert.equal(weak.returnedCount, 0);
});

test("knowledge retriever validates direct calls with Zod", async () => {
  await assert.rejects(retrieveKnowledge({ query: " " }, { db: { articles: { findMany: async () => [] } } }));
  await assert.rejects(retrieveKnowledge({ query: "tim mạch", limit: 11 }, { db: { articles: { findMany: async () => [] } } }));
});

test("POST /knowledge/search validates input and bypasses Gemini analysis", async () => {
  const original = aiService.searchKnowledge;
  aiService.searchKnowledge = async ({ query, sourceTypes, limit }) => ({ source: "RAG", query, sourceTypes, limit, returnedCount: 0, items: [] });

  const app = express();
  app.use(express.json());
  app.use("/api/ai", aiRoutes);
  const server = app.listen(0, "127.0.0.1");
  try {
    await new Promise((resolve, reject) => {
      server.once("listening", resolve);
      server.once("error", reject);
    });
    const url = `http://127.0.0.1:${server.address().port}/api/ai/knowledge/search`;
    const response = await fetch(url, {
      method: "POST",
      headers: { "content-type": "application/json" },
      body: JSON.stringify({ query: "tăng huyết áp", sourceTypes: ["ARTICLE"], limit: 4 }),
    });
    assert.equal(response.status, 200);
    assert.deepEqual((await response.json()).data, {
      source: "RAG", query: "tăng huyết áp", sourceTypes: ["ARTICLE"], limit: 4, returnedCount: 0, items: [],
    });

    const invalid = await fetch(url, {
      method: "POST",
      headers: { "content-type": "application/json" },
      body: JSON.stringify({ query: " ", prismaQuery: { deleteMany: {} } }),
    });
    assert.equal(invalid.status, 400);
  } finally {
    aiService.searchKnowledge = original;
    server.closeAllConnections?.();
    await new Promise((resolve) => server.close(resolve));
  }
});

test("knowledge repository queries both accented and unaccented Vietnamese tokens", async () => {
  let capturedWhere;
  await retrieveKnowledge({ query: "đau dạ dày", limit: 5 }, {
    semanticEnabled: false,
    db: {
      articles: {
        findMany: async (args) => {
          capturedWhere = args.where;
          return [article({ id: 30, title: "Viêm loét dạ dày", content_markdown: "Triệu chứng đau dạ dày thường gặp." })];
        },
      },
    },
  });
  const containsTerms = capturedWhere.OR.map((clause) => Object.values(clause)[0].contains);
  assert.ok(containsTerms.includes("dạ"), "Expected accented Vietnamese token in DB query");
  assert.ok(containsTerms.includes("da"), "Expected unaccented ASCII token in DB query");
});

test("hybrid semantic RAG fuses lexical and vector rankings via RRF and caches embeddings by chunk version", async () => {
  clearEmbeddingCache();
  const docCalls = [];
  const logs = [];
  const embedFn = async ({ texts, taskType }) => {
    if (taskType === "RETRIEVAL_QUERY") return [[1, 0, 0]];
    docCalls.push(texts);
    return texts.map((text) => (text.includes("Viêm dạ dày") ? [0.98, 0.1, 0] : [0.05, 0.99, 0]));
  };

  const gastroArticle = article({
    id: 41,
    title: "Viêm dạ dày cấp",
    content_markdown: "Người bệnh có thể cảm thấy nóng rát vùng bụng trên và buồn nôn.",
    updated_at: new Date("2026-11-01T00:00:00Z"),
  });
  const skinArticle = article({
    id: 42,
    title: "Chăm sóc da mùa hè",
    content_markdown: "Dùng kem chống nắng mỗi ngày khi đi ngoài trời.",
    updated_at: new Date("2026-11-01T00:00:00Z"),
  });

  const db = { articles: { findMany: async () => [gastroArticle, skinArticle] } };

  const first = await retrieveKnowledge({ query: "đau bao tử", limit: 5 }, {
    db,
    embedFn,
    logger: (line) => logs.push(line),
  });
  assert.equal(first.returnedCount, 1);
  assert.equal(first.items[0].documentId, "article-41");
  assert.equal(docCalls.length, 1);
  assert.equal(getEmbeddingCacheSize(), 2);
  assert.match(logs[0], /"strategy":"HYBRID_RRF"/);
  assert.equal(logs[0].includes("đau bao tử"), false);

  // Second query with unchanged updated_at hits RAM cache (no extra document embedding call).
  const second = await retrieveKnowledge({ query: "đau bao tử", limit: 5 }, { db, embedFn });
  assert.equal(second.items[0].documentId, "article-41");
  assert.equal(docCalls.length, 1);

  // Updating article updated_at invalidates its cache entry and re-embeds only the changed chunk.
  const updatedGastro = { ...gastroArticle, updated_at: new Date("2026-12-01T00:00:00Z") };
  await retrieveKnowledge({ query: "đau bao tử", limit: 5 }, {
    db: { articles: { findMany: async () => [updatedGastro, skinArticle] } },
    embedFn,
  });
  assert.equal(docCalls.length, 2);
  assert.equal(docCalls[1].length, 1);
  assert.equal(cosineSimilarity([1, 0], [1, 0]), 1);
  assert.equal(cosineSimilarity([1, 0], [0, 1]), 0);
});

test("hybrid RAG falls back gracefully to lexical search when embedding API fails with 429", async () => {
  clearEmbeddingCache();
  const logs = [];
  const result = await retrieveKnowledge({ query: "chăm sóc tim mạch", limit: 5 }, {
    db: { articles: { findMany: async () => [article()] } },
    embedFn: async () => {
      throw Object.assign(new Error("RESOURCE_EXHAUSTED quota"), { status: 429 });
    },
    logger: (line) => logs.push(line),
  });
  assert.equal(result.returnedCount, 1);
  assert.equal(result.items[0].documentId, "article-17");
  assert.ok(logs.some((line) => line.includes('"event":"embedding_fallback"') && line.includes('"category":"quota"')));
  assert.ok(logs.some((line) => line.includes('"strategy":"LEXICAL_FALLBACK"')));
});

test("AI service HYBRID mode still returns database doctors if knowledge retrieval fails transiently", async () => {
  const service = new AiService({
    analyzeMessage: async () => ({
      intent: "MEDICAL_QUESTION",
      retrievalMode: "HYBRID",
      filters: { specialty: "Tiêu hóa", doctorName: null, clinicName: null, district: null, maxPrice: null },
    }),
    databaseRetriever: async () => ({
      source: "DATABASE",
      entityType: "DOCTOR",
      total: 1,
      items: [{
        id: "21", name: "Nguyen B", degree: "BS", position: "Bác sĩ", experience_years: 6,
        workplaces: [{
          id: "41", clinic: { id: "9", name: "Việt Đức", address: "TP.HCM" },
          specialty: { id: "5", name: "Tiêu hóa" }, consultation_fee: 300000, room: "P201",
        }],
      }],
    }),
    knowledgeRetriever: async () => { throw new KnowledgeRetrievalError(); },
    answerGenerator: async () => ({ answer: "Bạn có thể khám bác sĩ Nguyen B.", sourceIds: ["doctor-21"], suggestions: [] }),
  });

  const response = await service.chat("Tôi bị đau dạ dày, có bác sĩ nào khám không?");
  assert.match(response.answer, /Nguyen B/);
  assert.deepEqual(response.sources, [{ id: "doctor-21", type: "DOCTOR", title: "Nguyen B", url: null }]);
});
