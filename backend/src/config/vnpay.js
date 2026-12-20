import dotenv from "dotenv";
import path from "path";
import { fileURLToPath } from "url";

const __dirname = path.dirname(fileURLToPath(import.meta.url));

// Load the backend environment explicitly so payment configuration works
// regardless of the directory or entry point used to start the application.
dotenv.config({
  path: path.resolve(__dirname, "../../.env"),
});

export const SANDBOX_PAYMENT_URL =
  "https://sandbox.vnpayment.vn/paymentv2/vpcpay.html";
export const SANDBOX_API_URL =
  "https://sandbox.vnpayment.vn/merchant_webapi/api/transaction";
export const LIVE_API_URL =
  "https://pay.vnpay.vn/merchant_webapi/api/transaction";

const PRODUCTION_ENV_NAMES = new Set(["production", "prod"]);
const STAGING_ENV_NAMES = new Set(["staging", "stage", "uat", "preprod"]);

const PLACEHOLDER_TMN_CODES = new Set([
  "localmock",
  "changeme",
  "change-me",
  "placeholder",
  "example",
  "default",
  "your_tmn_code",
  "your-tmn-code",
  "vnpay_tmn_code",
  "tmn_code",
  "test",
  "mock",
  "dummy",
  "todo",
  "null",
  "undefined",
  "none",
  "00000000",
  "12345678",
  "xxxxxxxx",
  "replace-with-tmn-code",
  "replace_with_tmn_code",
]);

const PLACEHOLDER_SECRETS = new Set([
  "local-mock-secret",
  "local_mock_secret",
  "localmocksecret",
  "replace-with-sandbox-secret",
  "replace_with_sandbox_secret",
  "replace-with-vnpay-secret",
  "replace_with_vnpay_secret",
  "your-sandbox-hash-secret",
  "your_sandbox_hash_secret",
  "your-vnpay-hash-secret",
  "your_vnpay_hash_secret",
  "your_vnpay_secret",
  "your-vnpay-secret",
  "your_hash_secret",
  "your-hash-secret",
  "your_secure_secret",
  "your-secure-secret",
  "vnpay_hash_secret",
  "vnpay_secure_secret",
  "sandboxsecret",
  "sandbox-secret",
  "sandbox_secret",
  "sandboxtestsecret",
  "secret",
  "secret123",
  "secret12345",
  "password",
  "password123",
  "changeme",
  "change-me",
  "placeholder",
  "example",
  "default",
  "dummy",
  "test",
  "testsecret",
  "mock",
  "mocksecret",
  "mock-secret",
  "123456",
  "12345678",
  "1234567890",
  "1234567890123456",
  "abcdef",
  "null",
  "undefined",
  "none",
]);

const LIVE_VNPAY_HOSTS = new Set([
  "pay.vnpay.vn",
  "vnpayment.vn",
  "www.vnpayment.vn",
  "merchant.vnpay.vn",
]);

const MIN_SANDBOX_SECRET_LENGTH = 16;
const MIN_PRODUCTION_SECRET_LENGTH = 32;

export function resolveRuntimeEnvironment(env = process.env) {
  const nodeEnv = String(env.NODE_ENV ?? "").trim().toLowerCase();
  const appEnv = String(env.APP_ENV ?? "").trim().toLowerCase();

  if (PRODUCTION_ENV_NAMES.has(nodeEnv) || PRODUCTION_ENV_NAMES.has(appEnv)) {
    return "production";
  }
  if (STAGING_ENV_NAMES.has(nodeEnv) || STAGING_ENV_NAMES.has(appEnv)) {
    return "staging";
  }
  if (nodeEnv === "development" && (!appEnv || appEnv === "development")) {
    return "development";
  }
  if (nodeEnv === "test" && (!appEnv || appEnv === "test")) {
    return "test";
  }
  if (!nodeEnv && !appEnv) {
    return "unspecified";
  }
  return appEnv || nodeEnv;
}

function parseHttpUrl(rawUrl, keyName) {
  let parsed;
  try {
    parsed = new URL(rawUrl);
  } catch {
    throw new Error(`Invalid VNPAY URL configuration for ${keyName}`);
  }
  if (parsed.protocol !== "http:" && parsed.protocol !== "https:") {
    throw new Error(`Invalid VNPAY URL protocol for ${keyName}`);
  }
  return parsed;
}

function isLocalOrExampleHost(hostname) {
  const host = String(hostname ?? "").trim().toLowerCase();
  if (!host) return true;
  if (
    host === "localhost" ||
    host === "127.0.0.1" ||
    host === "0.0.0.0" ||
    host === "::1" ||
    host === "[::1]" ||
    host === "example.com" ||
    host === "example.org" ||
    host === "example.net"
  ) {
    return true;
  }
  return (
    host.endsWith(".localhost") ||
    host.endsWith(".local") ||
    host.endsWith(".example") ||
    host.endsWith(".test") ||
    host.endsWith(".invalid")
  );
}

function isPlaceholderTmnCode(tmnCode) {
  const normalized = tmnCode.trim();
  const lower = normalized.toLowerCase();
  if (PLACEHOLDER_TMN_CODES.has(lower)) return true;
  if (/^__.*__$/.test(normalized) || /^<.*>$/.test(normalized)) return true;
  if (
    /^(replace|change|your|placeholder|example|default|dummy|todo|insert|enter|put|set)[-_]/i.test(
      normalized,
    )
  ) {
    return true;
  }
  if (/(mock|placeholder|changeme)/i.test(normalized)) return true;
  return false;
}

function isPlaceholderOrWeakSecret(secret) {
  const normalized = secret.trim();
  const lower = normalized.toLowerCase();
  if (PLACEHOLDER_SECRETS.has(lower)) return true;
  if (/^__.*__$/.test(normalized) || /^<.*>$/.test(normalized)) return true;
  if (
    /^(replace|change|your|placeholder|example|default|dummy|todo|insert|enter|put|set)[-_]/i.test(
      normalized,
    )
  ) {
    return true;
  }
  if (
    /(local[-_]?mock|mock[-_]?secret|replace[-_]?with|placeholder|changeme)/i.test(
      normalized,
    )
  ) {
    return true;
  }
  if (/^(.)\1+$/.test(normalized)) return true;
  if (/^(0123456789|1234567890|abcdef)+$/i.test(normalized)) return true;
  return false;
}

function resolveHashSecret(env) {
  const hasHashKey = env.VNPAY_HASH_SECRET !== undefined;
  const hasSecureKey = env.VNPAY_SECURE_SECRET !== undefined;
  const hashSecret = String(env.VNPAY_HASH_SECRET ?? "").trim();
  const secureSecret = String(env.VNPAY_SECURE_SECRET ?? "").trim();

  if (hasHashKey && !hashSecret) {
    throw new Error("Missing required VNPAY configuration: VNPAY_HASH_SECRET");
  }
  if (hasSecureKey && !secureSecret) {
    throw new Error("Missing required VNPAY configuration: VNPAY_SECURE_SECRET");
  }
  if (!hashSecret && !secureSecret) {
    throw new Error(
      "Missing required VNPAY configuration: VNPAY_HASH_SECRET (or VNPAY_SECURE_SECRET)",
    );
  }
  if (hashSecret && secureSecret && hashSecret !== secureSecret) {
    throw new Error(
      "Conflicting VNPAY secret configuration: VNPAY_HASH_SECRET and VNPAY_SECURE_SECRET must match",
    );
  }

  return hashSecret || secureSecret;
}

function validateCommonCredentials({ tmnCode, hashSecret }) {
  if (isPlaceholderTmnCode(tmnCode)) {
    throw new Error(
      "Unsafe VNPAY configuration: VNPAY_TMN_CODE uses a placeholder or mock value",
    );
  }
  if (!/^[A-Za-z0-9]{6,20}$/.test(tmnCode)) {
    throw new Error(
      "Invalid VNPAY configuration: VNPAY_TMN_CODE format is invalid",
    );
  }
  if (isPlaceholderOrWeakSecret(hashSecret)) {
    throw new Error(
      "Unsafe VNPAY configuration: VNPAY_HASH_SECRET / VNPAY_SECURE_SECRET uses a placeholder or example credential",
    );
  }
}

function validateSandboxVnpayConfig({ tmnCode, hashSecret }) {
  validateCommonCredentials({ tmnCode, hashSecret });
  if (hashSecret.length < MIN_SANDBOX_SECRET_LENGTH) {
    throw new Error(
      `Unsafe VNPAY sandbox configuration: VNPAY_HASH_SECRET must be at least ${MIN_SANDBOX_SECRET_LENGTH} characters`,
    );
  }
}

function validateProductionVnpayConfig({
  tmnCode,
  hashSecret,
  rawPaymentUrl,
  paymentUrlObj,
  returnUrlObj,
  ipnUrlObj,
  frontendUrlObjs,
  isMock,
  rawMode,
}) {
  if (isMock) {
    throw new Error(
      "Unsafe VNPAY production configuration: VNPAY_MOCK=true is forbidden in production",
    );
  }
  if (rawMode === "sandbox") {
    throw new Error(
      "Unsafe VNPAY production configuration: VNPAY_ENV=sandbox is not permitted in production",
    );
  }
  if (!rawPaymentUrl) {
    throw new Error(
      "Unsafe VNPAY production configuration: VNPAY_PAYMENT_URL must be explicitly configured in production",
    );
  }

  validateCommonCredentials({ tmnCode, hashSecret });

  if (/^(demo|sandbox|test|mock|local)/i.test(tmnCode)) {
    throw new Error(
      "Unsafe VNPAY production configuration: VNPAY_TMN_CODE cannot use demo, sandbox, or test credentials in production",
    );
  }
  if (hashSecret.length < MIN_PRODUCTION_SECRET_LENGTH) {
    throw new Error(
      `Unsafe VNPAY production configuration: VNPAY_HASH_SECRET must be at least ${MIN_PRODUCTION_SECRET_LENGTH} characters in production`,
    );
  }
  if (
    /(sandbox|demo|test|mock|local|example|sample|placeholder|dummy|fake)/i.test(
      hashSecret,
    )
  ) {
    throw new Error(
      "Unsafe VNPAY production configuration: VNPAY_HASH_SECRET contains non-production or test credential markers",
    );
  }

  const paymentHost = paymentUrlObj.hostname.toLowerCase();
  if (
    paymentUrlObj.protocol !== "https:" ||
    paymentHost === "sandbox.vnpayment.vn" ||
    paymentHost.includes("sandbox") ||
    isLocalOrExampleHost(paymentHost)
  ) {
    throw new Error(
      "Unsafe VNPAY production configuration: VNPAY_PAYMENT_URL must be a live HTTPS VNPay endpoint",
    );
  }

  for (const [keyName, urlObj] of [
    ["VNPAY_RETURN_URL", returnUrlObj],
    ["VNPAY_IPN_URL", ipnUrlObj],
    ...frontendUrlObjs.map((obj) => ["FRONTEND_URL", obj]),
  ]) {
    if (urlObj.protocol !== "https:" || isLocalOrExampleHost(urlObj.hostname)) {
      throw new Error(
        `Unsafe VNPAY production configuration: ${keyName} must use a public HTTPS origin`,
      );
    }
  }
}

export function isVnpayMockAllowedInRuntime(env = process.env) {
  const environment = resolveRuntimeEnvironment(env);
  if (environment !== "development") return false;

  const rawMock = String(env.VNPAY_MOCK ?? "").trim();
  if (rawMock !== "true") return false;

  const rawMode = String(env.VNPAY_ENV ?? env.VNPAY_MODE ?? "")
    .trim()
    .toLowerCase();
  if (rawMode === "production" || rawMode === "live") return false;

  const rawPaymentUrl = String(env.VNPAY_PAYMENT_URL ?? "").trim();
  if (rawPaymentUrl) {
    try {
      const host = new URL(rawPaymentUrl).hostname.toLowerCase();
      if (LIVE_VNPAY_HOSTS.has(host)) return false;
    } catch {
      return false;
    }
  }

  return false;
}

export function getVnpayConfig(env = process.env) {
  const environment = resolveRuntimeEnvironment(env);

  const rawMock = env.VNPAY_MOCK === undefined ? "" : String(env.VNPAY_MOCK).trim();
  const normalizedMock = rawMock.toLowerCase();
  if (
    normalizedMock !== "" &&
    normalizedMock !== "true" &&
    normalizedMock !== "false"
  ) {
    throw new Error(
      'Invalid VNPAY_MOCK configuration: expected "true" or "false"',
    );
  }
  const wantsMock = rawMock === "true" || normalizedMock === "true";

  if (wantsMock) {
    throw new Error(
      "Unsafe VNPAY configuration: VNPAY_MOCK has been removed and VNPAY_MOCK=true is forbidden in all environments",
    );
  }

  const tmnCode = String(env.VNPAY_TMN_CODE ?? "").trim();
  if (!tmnCode) {
    throw new Error("Missing required VNPAY configuration: VNPAY_TMN_CODE");
  }

  const hashSecret = resolveHashSecret(env);

  const returnUrl = String(env.VNPAY_RETURN_URL ?? "").trim();
  if (!returnUrl) {
    throw new Error("Missing required VNPAY configuration: VNPAY_RETURN_URL");
  }

  const ipnUrl = String(env.VNPAY_IPN_URL ?? "").trim();
  if (!ipnUrl) {
    throw new Error("Missing required VNPAY configuration: VNPAY_IPN_URL");
  }

  const rawFrontendUrl = String(env.FRONTEND_URL ?? "").trim();
  const frontendEntries = rawFrontendUrl
    ? rawFrontendUrl
        .split(",")
        .map((entry) => entry.trim().replace(/\/$/, ""))
        .filter(Boolean)
    : [];
  if (frontendEntries.length === 0) {
    throw new Error("Missing required VNPAY configuration: FRONTEND_URL");
  }
  const frontendUrl = frontendEntries[0];

  const rawMode = String(env.VNPAY_ENV ?? env.VNPAY_MODE ?? "")
    .trim()
    .toLowerCase();
  if (rawMode && !["sandbox", "production", "live"].includes(rawMode)) {
    throw new Error(
      'Invalid VNPAY_ENV configuration: expected "sandbox" or "production"',
    );
  }

  const rawPaymentUrl = String(env.VNPAY_PAYMENT_URL ?? "").trim();
  const paymentUrl = rawPaymentUrl || SANDBOX_PAYMENT_URL;

  const paymentUrlObj = parseHttpUrl(paymentUrl, "VNPAY_PAYMENT_URL");
  const returnUrlObj = parseHttpUrl(returnUrl, "VNPAY_RETURN_URL");
  const ipnUrlObj = parseHttpUrl(ipnUrl, "VNPAY_IPN_URL");
  const frontendUrlObjs = frontendEntries.map((entry) =>
    parseHttpUrl(entry, "FRONTEND_URL"),
  );

  const isLiveHost = LIVE_VNPAY_HOSTS.has(paymentUrlObj.hostname.toLowerCase());
  const gatewayMode =
    environment === "production" ||
    rawMode === "production" ||
    rawMode === "live" ||
    isLiveHost
      ? "production"
      : "sandbox";

  if (wantsMock && gatewayMode === "production") {
    throw new Error(
      "Unsafe VNPAY configuration: VNPAY_MOCK=true cannot be combined with a production VNPay endpoint or mode",
    );
  }

  const isMock = false;

  if (gatewayMode === "production") {
    validateProductionVnpayConfig({
      tmnCode,
      hashSecret,
      rawPaymentUrl,
      paymentUrlObj,
      returnUrlObj,
      ipnUrlObj,
      frontendUrlObjs,
      isMock: wantsMock,
      rawMode,
    });
  } else {
    validateSandboxVnpayConfig({
      tmnCode,
      hashSecret,
    });
  }

  const rawApiUrl = String(env.VNPAY_API_URL ?? "").trim();
  const apiUrl =
    rawApiUrl ||
    (gatewayMode === "production" ? LIVE_API_URL : SANDBOX_API_URL);
  parseHttpUrl(apiUrl, "VNPAY_API_URL");

  return {
    tmnCode,
    hashSecret,
    paymentUrl,
    apiUrl,
    returnUrl,
    ipnUrl,
    frontendUrl,
    isMock,
    environment,
    gatewayMode,
  };
}

export function validateVnpayStartupConfig(env = process.env) {
  const config = getVnpayConfig(env);
  return {
    ok: true,
    environment: config.environment,
    gatewayMode: config.gatewayMode,
    isMock: config.isMock,
  };
}

