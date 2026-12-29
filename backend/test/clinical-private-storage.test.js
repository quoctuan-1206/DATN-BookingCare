import assert from "node:assert/strict";
import { afterEach, beforeEach, test } from "node:test";
import {
  deletePrivateFile,
  downloadPrivateFile,
  uploadPrivateFile,
} from "../src/services/storage.service.js";

const ORIGINAL_ENV = {
  SUPABASE_URL: process.env.SUPABASE_URL,
  SUPABASE_SERVICE_ROLE_KEY: process.env.SUPABASE_SERVICE_ROLE_KEY,
  SUPABASE_PRIVATE_BUCKET: process.env.SUPABASE_PRIVATE_BUCKET,
};
const ORIGINAL_FETCH = globalThis.fetch;

beforeEach(() => {
  process.env.SUPABASE_URL = "https://example.supabase.co";
  process.env.SUPABASE_SERVICE_ROLE_KEY = "sb_secret_test_key";
  process.env.SUPABASE_PRIVATE_BUCKET = "clinical-private-test";
});

afterEach(() => {
  globalThis.fetch = ORIGINAL_FETCH;
  for (const [key, value] of Object.entries(ORIGINAL_ENV)) {
    if (value === undefined) delete process.env[key];
    else process.env[key] = value;
  }
});

test("uploadPrivateFile creates a private bucket once and uploads object", async () => {
  const calls = [];
  globalThis.fetch = async (url, options = {}) => {
    calls.push({ url: String(url), method: options.method, body: options.body });
    if (String(url).endsWith("/storage/v1/bucket")) {
      return new Response(JSON.stringify({ name: "clinical-private-test" }), {
        status: 200,
      });
    }
    return new Response(JSON.stringify({ Key: "ok" }), { status: 200 });
  };

  const first = await uploadPrivateFile({
    filename: "sample-1.pdf",
    buffer: Buffer.from("%PDF-1.4"),
    contentType: "application/pdf",
  });
  assert.deepEqual(first, {
    bucket: "clinical-private-test",
    path: "sample-1.pdf",
  });
  assert.equal(calls.length, 2);
  assert.equal(calls[0].method, "POST");
  assert.deepEqual(JSON.parse(calls[0].body), {
    id: "clinical-private-test",
    name: "clinical-private-test",
    public: false,
  });
  assert.equal(
    calls[1].url,
    "https://example.supabase.co/storage/v1/object/clinical-private-test/sample-1.pdf",
  );

  // Second upload should reuse the cached bucket readiness.
  await uploadPrivateFile({
    filename: "sample-2.pdf",
    buffer: Buffer.from("%PDF-1.4"),
    contentType: "application/pdf",
  });
  assert.equal(calls.length, 3);
});

test("downloadPrivateFile returns buffer on 200 and null on 404/400", async () => {
  globalThis.fetch = async () =>
    new Response(Buffer.from("binary-data"), {
      status: 200,
      headers: { "content-type": "application/pdf" },
    });

  const downloaded = await downloadPrivateFile("sample-1.pdf");
  assert.equal(downloaded.contentType, "application/pdf");
  assert.equal(downloaded.buffer.toString(), "binary-data");

  globalThis.fetch = async () => new Response("not found", { status: 404 });
  assert.equal(await downloadPrivateFile("missing.pdf"), null);

  globalThis.fetch = async () => new Response("bad request", { status: 400 });
  assert.equal(await downloadPrivateFile("missing-400.pdf"), null);
});

test("deletePrivateFile deletes object and treats 404 as success", async () => {
  const methods = [];
  globalThis.fetch = async (url, options = {}) => {
    methods.push({ url: String(url), method: options.method });
    return new Response(null, { status: methods.length === 1 ? 200 : 404 });
  };

  assert.equal(await deletePrivateFile("sample-1.pdf"), true);
  assert.equal(await deletePrivateFile("already-gone.pdf"), true);
  assert.equal(methods[0].method, "DELETE");
  assert.equal(
    methods[0].url,
    "https://example.supabase.co/storage/v1/object/clinical-private-test/sample-1.pdf",
  );
});
