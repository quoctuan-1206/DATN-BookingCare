import test from "node:test";
import assert from "node:assert/strict";
import {
  getVnpayConfig,
  isVnpayMockAllowedInRuntime,
  validateVnpayStartupConfig,
} from "../src/config/vnpay.js";

const FAKE_SANDBOX_SECRET = "SbxUnitFakeKey9x7Q2m4P8L1r6Z3w5Y";
const FAKE_PROD_SECRET = "PrdUnitKey9x7Q2m4P8L1r6Z3w5Yv8N2B4C6M1K9";

function baseSandboxEnv(overrides = {}) {
  return {
    NODE_ENV: "development",
    VNPAY_TMN_CODE: "DEMOV210",
    VNPAY_HASH_SECRET: FAKE_SANDBOX_SECRET,
    VNPAY_RETURN_URL: "https://backend.example/api/payments/vnpay/return",
    VNPAY_IPN_URL: "https://backend.example/api/payments/vnpay/ipn",
    FRONTEND_URL: "http://localhost:5173",
    ...overrides,
  };
}

function baseProductionEnv(overrides = {}) {
  return {
    NODE_ENV: "production",
    VNPAY_TMN_CODE: "MEDIUT01",
    VNPAY_HASH_SECRET: FAKE_PROD_SECRET,
    VNPAY_PAYMENT_URL: "https://pay.vnpay.vn/vpcpay.html",
    VNPAY_RETURN_URL: "https://api.mediute.vn/api/payments/vnpay/return",
    VNPAY_IPN_URL: "https://api.mediute.vn/api/payments/vnpay/ipn",
    FRONTEND_URL: "https://mediute.vn",
    VNPAY_MOCK: "false",
    ...overrides,
  };
}

test("getVnpayConfig rejects a missing or empty VNPay secret", () => {
  assert.throws(() => getVnpayConfig({ VNPAY_TMN_CODE: "DEMOV210" }), {
    message: /VNPAY_HASH_SECRET/,
  });

  assert.throws(
    () => getVnpayConfig(baseSandboxEnv({ VNPAY_HASH_SECRET: "   " })),
    { message: /VNPAY_HASH_SECRET/ },
  );

  assert.throws(
    () =>
      getVnpayConfig({
        NODE_ENV: "development",
        VNPAY_TMN_CODE: "DEMOV210",
        VNPAY_SECURE_SECRET: "   ",
        VNPAY_RETURN_URL: "https://backend.example/return",
        VNPAY_IPN_URL: "https://backend.example/ipn",
        FRONTEND_URL: "http://localhost:5173",
      }),
    { message: /VNPAY_SECURE_SECRET/ },
  );
});

test("getVnpayConfig accepts VNPAY_SECURE_SECRET alias and rejects conflicting secret keys", () => {
  const config = getVnpayConfig({
    NODE_ENV: "development",
    VNPAY_TMN_CODE: "DEMOV210",
    VNPAY_SECURE_SECRET: FAKE_SANDBOX_SECRET,
    VNPAY_RETURN_URL: "https://backend.example/api/payments/vnpay/return",
    VNPAY_IPN_URL: "https://backend.example/api/payments/vnpay/ipn",
    FRONTEND_URL: "http://localhost:5173",
  });
  assert.equal(config.hashSecret, FAKE_SANDBOX_SECRET);

  assert.throws(
    () =>
      getVnpayConfig(
        baseSandboxEnv({
          VNPAY_SECURE_SECRET: "AnotherDifferentKey9x7Q2m4P8L1r6Z",
        }),
      ),
    { message: /Conflicting VNPAY secret/ },
  );
});

test("getVnpayConfig rejects missing required configuration keys", () => {
  assert.throws(
    () => getVnpayConfig(baseSandboxEnv({ VNPAY_TMN_CODE: "" })),
    { message: /VNPAY_TMN_CODE/ },
  );

  assert.throws(
    () => getVnpayConfig(baseSandboxEnv({ VNPAY_RETURN_URL: "" })),
    { message: /VNPAY_RETURN_URL/ },
  );

  assert.throws(
    () => getVnpayConfig(baseSandboxEnv({ VNPAY_IPN_URL: "" })),
    { message: /VNPAY_IPN_URL/ },
  );

  assert.throws(
    () => getVnpayConfig(baseSandboxEnv({ FRONTEND_URL: "" })),
    { message: /FRONTEND_URL/ },
  );
});

test("getVnpayConfig parses valid config, defaults isMock to false, and trims trailing slash from frontendUrl", () => {
  const config = getVnpayConfig(
    baseSandboxEnv({
      FRONTEND_URL: "http://localhost:5173/",
    }),
  );

  assert.deepEqual(config, {
    tmnCode: "DEMOV210",
    hashSecret: FAKE_SANDBOX_SECRET,
    paymentUrl: "https://sandbox.vnpayment.vn/paymentv2/vpcpay.html",
    apiUrl: "https://sandbox.vnpayment.vn/merchant_webapi/api/transaction",
    returnUrl: "https://backend.example/api/payments/vnpay/return",
    ipnUrl: "https://backend.example/api/payments/vnpay/ipn",
    frontendUrl: "http://localhost:5173",
    isMock: false,
    environment: "development",
    gatewayMode: "sandbox",
  });
});

test("getVnpayConfig uses custom paymentUrl if provided in sandbox", () => {
  const config = getVnpayConfig(
    baseSandboxEnv({
      VNPAY_PAYMENT_URL: "https://custom.vnpay.vn/vpcpay.html",
    }),
  );

  assert.equal(config.paymentUrl, "https://custom.vnpay.vn/vpcpay.html");
  assert.equal(config.gatewayMode, "sandbox");
});

test("getVnpayConfig rejects known placeholder and example secrets without exposing secret values", () => {
  const badSecrets = [
    "local-mock-secret",
    "replace-with-sandbox-secret",
    "__REPLACE_WITH_VNPAY_HASH_SECRET__",
    "<your-sandbox-hash-secret>",
    "your_vnpay_secret",
    "sandboxsecret",
    "secret123",
    "changeme",
    "AAAAAAAAAAAAAAAAAAAA",
    "shortkey123",
  ];

  for (const badSecret of badSecrets) {
    assert.throws(
      () => getVnpayConfig(baseSandboxEnv({ VNPAY_HASH_SECRET: badSecret })),
      (err) => {
        assert.match(err.message, /Unsafe VNPAY/);
        assert.equal(
          err.message.includes(badSecret),
          false,
          "error message must never leak the secret value",
        );
        return true;
      },
    );
  }

  for (const badTmn of ["LOCALMOCK", "__REPLACE_WITH_VNPAY_TMN_CODE__", "<your-tmn>"]) {
    assert.throws(
      () => getVnpayConfig(baseSandboxEnv({ VNPAY_TMN_CODE: badTmn })),
      { message: /VNPAY_TMN_CODE/ },
    );
  }
});

test("getVnpayConfig rejects VNPAY_MOCK=true in all environments including development", () => {
  assert.equal(isVnpayMockAllowedInRuntime(baseSandboxEnv({ VNPAY_MOCK: "true" })), false);
  assert.throws(
    () => getVnpayConfig(baseSandboxEnv({ VNPAY_MOCK: "true" })),
    { message: /VNPAY_MOCK/ },
  );

  // Production + VNPAY_MOCK=true -> startup rejected
  assert.throws(
    () => validateVnpayStartupConfig(baseProductionEnv({ VNPAY_MOCK: "true" })),
    { message: /VNPAY_MOCK=true is forbidden/ },
  );

  // Staging + VNPAY_MOCK=true -> startup rejected
  assert.throws(
    () =>
      validateVnpayStartupConfig(
        baseSandboxEnv({ NODE_ENV: "staging", VNPAY_MOCK: "true" }),
      ),
    { message: /VNPAY_MOCK=true is forbidden/ },
  );

  // APP_ENV=production overriding NODE_ENV=development -> startup rejected
  assert.throws(
    () =>
      validateVnpayStartupConfig(
        baseSandboxEnv({ APP_ENV: "production", VNPAY_MOCK: "true" }),
      ),
    { message: /VNPAY_MOCK=true is forbidden/ },
  );

  // Unspecified NODE_ENV (e.g. npm start without NODE_ENV) + VNPAY_MOCK=true -> startup rejected
  assert.throws(
    () =>
      validateVnpayStartupConfig(
        baseSandboxEnv({ NODE_ENV: undefined, VNPAY_MOCK: "true" }),
      ),
    { message: /VNPAY_MOCK=true is forbidden/ },
  );

  // Live VNPay URL + VNPAY_MOCK=true even in NODE_ENV=development -> rejected
  assert.throws(
    () =>
      validateVnpayStartupConfig(
        baseSandboxEnv({
          VNPAY_PAYMENT_URL: "https://pay.vnpay.vn/vpcpay.html",
          VNPAY_MOCK: "true",
        }),
      ),
    { message: /VNPAY_MOCK=true/ },
  );
});

test("getVnpayConfig validates Production independently from Sandbox", () => {
  const prodConfig = getVnpayConfig(baseProductionEnv());
  assert.equal(prodConfig.environment, "production");
  assert.equal(prodConfig.gatewayMode, "production");
  assert.equal(prodConfig.isMock, false);

  // Demo TMN code rejected in production
  assert.throws(
    () => getVnpayConfig(baseProductionEnv({ VNPAY_TMN_CODE: "DEMOV210" })),
    { message: /VNPAY_TMN_CODE/ },
  );

  // Short (<32 chars) or sandbox-marked secret rejected in production
  assert.throws(
    () =>
      getVnpayConfig(
        baseProductionEnv({ VNPAY_HASH_SECRET: "ShortProdKey9x7Q2m4P8L1r" }),
      ),
    { message: /at least 32 characters/ },
  );

  assert.throws(
    () =>
      getVnpayConfig(
        baseProductionEnv({
          VNPAY_HASH_SECRET: "SandboxMarkedKey9x7Q2m4P8L1r6Z3w5Yv8",
        }),
      ),
    { message: /non-production or test credential markers/ },
  );

  // Missing explicit VNPAY_PAYMENT_URL or pointing to sandbox URL rejected in production
  assert.throws(
    () => getVnpayConfig(baseProductionEnv({ VNPAY_PAYMENT_URL: undefined })),
    { message: /VNPAY_PAYMENT_URL must be explicitly configured/ },
  );

  assert.throws(
    () =>
      getVnpayConfig(
        baseProductionEnv({
          VNPAY_PAYMENT_URL: "https://sandbox.vnpayment.vn/paymentv2/vpcpay.html",
        }),
      ),
    { message: /VNPAY_PAYMENT_URL must be a live HTTPS/ },
  );

  // Non-HTTPS, localhost, or .example callback/frontend URLs rejected in production
  assert.throws(
    () =>
      getVnpayConfig(
        baseProductionEnv({
          VNPAY_IPN_URL: "http://api.mediute.vn/api/payments/vnpay/ipn",
        }),
      ),
    { message: /VNPAY_IPN_URL must use a public HTTPS origin/ },
  );

  assert.throws(
    () =>
      getVnpayConfig(
        baseProductionEnv({
          FRONTEND_URL: "http://localhost:5173",
        }),
      ),
    { message: /FRONTEND_URL must use a public HTTPS origin/ },
  );
});
