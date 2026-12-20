import test from "node:test";
import assert from "node:assert/strict";
import http from "node:http";
import app, { globalErrorHandler } from "../src/app.js";
import {
  applySecurityHeaders,
  hardenStaticUploads,
} from "../src/middlewares/security.middleware.js";

function createMockRes() {
  const headers = {};
  return {
    statusCode: 200,
    body: null,
    headers,
    setHeader(name, value) {
      headers[name.toLowerCase()] = value;
    },
    status(code) {
      this.statusCode = code;
      return this;
    },
    json(payload) {
      this.body = payload;
      return this;
    },
  };
}

test("applySecurityHeaders sets baseline security headers and conditional HSTS", () => {
  const resHttp = createMockRes();
  let nextCalled = false;
  applySecurityHeaders({ secure: false, headers: {} }, resHttp, () => {
    nextCalled = true;
  });

  assert.equal(nextCalled, true);
  assert.equal(resHttp.headers["x-content-type-options"], "nosniff");
  assert.equal(resHttp.headers["x-frame-options"], "SAMEORIGIN");
  assert.equal(resHttp.headers["referrer-policy"], "strict-origin-when-cross-origin");
  assert.equal(resHttp.headers["x-dns-prefetch-control"], "off");
  assert.equal(resHttp.headers["x-download-options"], "noopen");
  assert.equal(resHttp.headers["x-permitted-cross-domain-policies"], "none");
  assert.equal(resHttp.headers["cross-origin-opener-policy"], "same-origin");
  assert.equal(resHttp.headers["strict-transport-security"], undefined);

  const resHttps = createMockRes();
  applySecurityHeaders(
    { secure: false, headers: { "x-forwarded-proto": "https" } },
    resHttps,
    () => {},
  );
  assert.match(resHttps.headers["strict-transport-security"], /^max-age=\d+/);
});

test("hardenStaticUploads sets restrictive CSP and nosniff", () => {
  const res = createMockRes();
  let nextCalled = false;
  hardenStaticUploads({}, res, () => {
    nextCalled = true;
  });

  assert.equal(nextCalled, true);
  assert.equal(res.headers["content-security-policy"], "default-src 'none'; style-src 'unsafe-inline'");
  assert.equal(res.headers["x-content-type-options"], "nosniff");
});

test("globalErrorHandler masks internal 500 error messages and preserves 4xx messages", () => {
  const originalError = console.error;
  console.error = () => {};
  try {
    const res500 = createMockRes();
    globalErrorHandler(
      new Error("PrismaClientKnownRequestError: Table `users` leak"),
      {},
      res500,
      () => {},
    );
    assert.equal(res500.statusCode, 500);
    assert.deepEqual(res500.body, {
      success: false,
      message: "Lỗi máy chủ",
    });

    const err400 = new Error("Thiếu tham số bắt buộc");
    err400.statusCode = 400;
    const res400 = createMockRes();
    globalErrorHandler(err400, {}, res400, () => {});
    assert.equal(res400.statusCode, 400);
    assert.deepEqual(res400.body, {
      success: false,
      message: "Thiếu tham số bắt buộc",
    });
  } finally {
    console.error = originalError;
  }
});

test("Express app disables X-Powered-By and attaches security headers on responses", async () => {
  const server = http.createServer(app);
  await new Promise((resolve) => server.listen(0, "127.0.0.1", resolve));
  const { port } = server.address();

  try {
    const res = await fetch(`http://127.0.0.1:${port}/`);
    assert.equal(res.status, 200);
    assert.equal(res.headers.get("x-powered-by"), null);
    assert.equal(res.headers.get("x-content-type-options"), "nosniff");
    assert.equal(res.headers.get("x-frame-options"), "SAMEORIGIN");

    const uploadRes = await fetch(`http://127.0.0.1:${port}/uploads/nonexistent-check.png`);
    assert.ok(uploadRes.headers.get("content-security-policy")?.includes("default-src 'none'"));
    assert.equal(uploadRes.headers.get("x-content-type-options"), "nosniff");
  } finally {
    await new Promise((resolve) => server.close(resolve));
  }
});
