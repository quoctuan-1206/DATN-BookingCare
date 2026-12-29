import fs from "fs/promises";

const DEFAULT_PUBLIC_BUCKET = "public-uploads";
const DEFAULT_PRIVATE_BUCKET = "clinical-private";
const ensuredPrivateBuckets = new Set();

export function getSupabaseStorageConfig() {
  const url = String(process.env.SUPABASE_URL || "")
    .trim()
    .replace(/\/+$/, "");
  const serviceRoleKey = String(
    process.env.SUPABASE_SERVICE_ROLE_KEY || "",
  ).trim();
  const publicBucket = String(
    process.env.SUPABASE_PUBLIC_BUCKET || DEFAULT_PUBLIC_BUCKET,
  ).trim();
  const privateBucket = String(
    process.env.SUPABASE_PRIVATE_BUCKET || DEFAULT_PRIVATE_BUCKET,
  ).trim();

  return { url, serviceRoleKey, publicBucket, privateBucket };
}

export function isSupabaseStorageEnabled() {
  const { url, serviceRoleKey } = getSupabaseStorageConfig();
  return Boolean(url && serviceRoleKey);
}

function authHeaders(serviceRoleKey, extra = {}) {
  const headers = {
    apikey: serviceRoleKey,
    ...extra,
  };
  // Legacy service_role JWT keys (eyJ...) use Authorization: Bearer;
  // new Supabase opaque secret keys (sb_secret_...) must only use apikey.
  if (serviceRoleKey.startsWith("eyJ")) {
    headers.Authorization = `Bearer ${serviceRoleKey}`;
  }
  return headers;
}

export function getPublicObjectUrl(objectPath, bucket) {
  const { url, publicBucket } = getSupabaseStorageConfig();
  const targetBucket = bucket || publicBucket;
  const cleanPath = String(objectPath || "").replace(/^\/+/, "");
  return `${url}/storage/v1/object/public/${encodeURIComponent(targetBucket)}/${cleanPath
    .split("/")
    .map(encodeURIComponent)
    .join("/")}`;
}

export async function ensureBucketExists(bucket, { isPublic = true } = {}) {
  const { url, serviceRoleKey } = getSupabaseStorageConfig();
  if (!url || !serviceRoleKey) {
    throw new Error("Thiếu SUPABASE_URL hoặc SUPABASE_SERVICE_ROLE_KEY");
  }

  const res = await fetch(`${url}/storage/v1/bucket`, {
    method: "POST",
    headers: authHeaders(serviceRoleKey, {
      "Content-Type": "application/json",
    }),
    body: JSON.stringify({
      id: bucket,
      name: bucket,
      public: Boolean(isPublic),
    }),
  });

  if (res.ok || res.status === 409) {
    return { bucket, created: res.ok };
  }

  const text = await res.text().catch(() => "");
  if (text.toLowerCase().includes("already exists")) {
    return { bucket, created: false };
  }
  throw new Error(
    `Không thể tạo bucket "${bucket}" (${res.status}): ${text || res.statusText}`,
  );
}

export async function uploadObjectToSupabase({
  bucket,
  objectPath,
  buffer,
  contentType = "application/octet-stream",
  upsert = true,
}) {
  const { url, serviceRoleKey } = getSupabaseStorageConfig();
  if (!url || !serviceRoleKey) {
    throw new Error("Thiếu SUPABASE_URL hoặc SUPABASE_SERVICE_ROLE_KEY");
  }

  const cleanPath = String(objectPath || "").replace(/^\/+/, "");
  const encodedPath = cleanPath.split("/").map(encodeURIComponent).join("/");

  const res = await fetch(
    `${url}/storage/v1/object/${encodeURIComponent(bucket)}/${encodedPath}`,
    {
      method: "POST",
      headers: authHeaders(serviceRoleKey, {
        "Content-Type": contentType,
        "x-upsert": upsert ? "true" : "false",
      }),
      body: buffer,
    },
  );

  if (!res.ok) {
    const text = await res.text().catch(() => "");
    throw new Error(
      `Upload lên Supabase Storage thất bại (${res.status}): ${text || res.statusText}`,
    );
  }

  return {
    bucket,
    path: cleanPath,
    publicUrl: getPublicObjectUrl(cleanPath, bucket),
  };
}

export async function uploadPublicImage({ buffer, filename, contentType }) {
  const { publicBucket } = getSupabaseStorageConfig();
  const result = await uploadObjectToSupabase({
    bucket: publicBucket,
    objectPath: filename,
    buffer,
    contentType: contentType || "image/jpeg",
    upsert: true,
  });
  return result.publicUrl;
}

export async function ensurePrivateBucketReady() {
  const { privateBucket } = getSupabaseStorageConfig();
  if (ensuredPrivateBuckets.has(privateBucket)) return privateBucket;
  await ensureBucketExists(privateBucket, { isPublic: false });
  ensuredPrivateBuckets.add(privateBucket);
  return privateBucket;
}

export async function uploadPrivateFile({
  filePath,
  buffer,
  filename,
  contentType = "application/octet-stream",
}) {
  const privateBucket = await ensurePrivateBucketReady();
  const data = buffer ?? (await fs.readFile(filePath));
  const result = await uploadObjectToSupabase({
    bucket: privateBucket,
    objectPath: filename,
    buffer: data,
    contentType,
    upsert: true,
  });
  return {
    bucket: result.bucket,
    path: result.path,
  };
}

export async function downloadPrivateFile(objectPath) {
  const { url, serviceRoleKey, privateBucket } = getSupabaseStorageConfig();
  if (!url || !serviceRoleKey) {
    throw new Error("Thiếu SUPABASE_URL hoặc SUPABASE_SERVICE_ROLE_KEY");
  }

  const cleanPath = String(objectPath || "").replace(/^\/+/, "");
  const encodedPath = cleanPath.split("/").map(encodeURIComponent).join("/");

  const res = await fetch(
    `${url}/storage/v1/object/${encodeURIComponent(privateBucket)}/${encodedPath}`,
    {
      method: "GET",
      headers: authHeaders(serviceRoleKey),
    },
  );

  if (res.status === 404 || res.status === 400) {
    return null;
  }

  if (!res.ok) {
    const text = await res.text().catch(() => "");
    throw new Error(
      `Tải tệp từ Supabase Storage thất bại (${res.status}): ${text || res.statusText}`,
    );
  }

  const arrayBuffer = await res.arrayBuffer();
  return {
    buffer: Buffer.from(arrayBuffer),
    contentType: res.headers.get("content-type") || "application/octet-stream",
  };
}

export async function deletePrivateFile(objectPath) {
  const { url, serviceRoleKey, privateBucket } = getSupabaseStorageConfig();
  if (!url || !serviceRoleKey || !objectPath) return false;

  const cleanPath = String(objectPath || "").replace(/^\/+/, "");
  const encodedPath = cleanPath.split("/").map(encodeURIComponent).join("/");

  const res = await fetch(
    `${url}/storage/v1/object/${encodeURIComponent(privateBucket)}/${encodedPath}`,
    {
      method: "DELETE",
      headers: authHeaders(serviceRoleKey),
    },
  );

  if (res.ok || res.status === 404) {
    return true;
  }

  const text = await res.text().catch(() => "");
  throw new Error(
    `Xóa tệp trên Supabase Storage thất bại (${res.status}): ${text || res.statusText}`,
  );
}
