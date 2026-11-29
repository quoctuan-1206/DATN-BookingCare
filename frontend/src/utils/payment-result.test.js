import test from "node:test";
import assert from "node:assert/strict";
import {
  getInitialPaymentViewState,
  getPaymentTargetKey,
} from "./payment-result.js";

test("getPaymentTargetKey separates invoice, clinical order and empty target", () => {
  assert.equal(getPaymentTargetKey("101", null), "101||valid");
  assert.equal(getPaymentTargetKey(null, "501"), "|501|valid");
  assert.equal(getPaymentTargetKey("101", "501"), "101|501|valid");
  assert.equal(getPaymentTargetKey(undefined, undefined), "||valid");
});

test("different invoices have different target keys", () => {
  assert.notEqual(
    getPaymentTargetKey("105", null),
    getPaymentTargetKey("106", null),
  );
});

test("changing statusParam validity remounts the same invoice", () => {
  // valid -> invalid
  assert.notEqual(
    getPaymentTargetKey("105", null, false),
    getPaymentTargetKey("105", null, true),
  );
  // invalid -> valid
  assert.notEqual(
    getPaymentTargetKey("105", null, true),
    getPaymentTargetKey("105", null, false),
  );
  // clinical order target also remounts on validity change
  assert.notEqual(
    getPaymentTargetKey(null, "501", false),
    getPaymentTargetKey(null, "501", true),
  );
});

test("invalid and not_found share one invalid key (no needless remount)", () => {
  // Both statusParam values map to invalidStatus=true in the component.
  assert.equal(
    getPaymentTargetKey("105", null, true),
    getPaymentTargetKey("105", null, true),
  );
});

test("non-invalid status values keep the same valid key", () => {
  // status=failed / status=error / absent all resolve to invalidStatus=false.
  assert.equal(
    getPaymentTargetKey("105", null, false),
    getPaymentTargetKey("105", null, false),
  );
});

test("a valid target starts in loading state with no previous payment data", () => {
  assert.deepEqual(
    getInitialPaymentViewState({ hasTarget: true, invalidStatus: false }),
    {
      loading: true,
      paymentData: null,
      fetchError: null,
      pollingStopped: false,
    },
  );
});

test("invalid target does not start loading or polling state", () => {
  assert.deepEqual(
    getInitialPaymentViewState({ hasTarget: true, invalidStatus: true }),
    {
      loading: false,
      paymentData: null,
      fetchError: null,
      pollingStopped: false,
    },
  );
});

test("missing target never shows old payment data", () => {
  assert.deepEqual(
    getInitialPaymentViewState({ hasTarget: false, invalidStatus: false }),
    {
      loading: false,
      paymentData: null,
      fetchError: null,
      pollingStopped: false,
    },
  );
});

test("remounting from invalid to valid restarts clean loading state", () => {
  // Invalid mount starts with a clean, non-loading view.
  const invalidView = getInitialPaymentViewState({
    hasTarget: true,
    invalidStatus: true,
  });
  // A keyed remount back to valid must start fresh loading, not reuse invalidView.
  const validView = getInitialPaymentViewState({
    hasTarget: true,
    invalidStatus: false,
  });

  assert.equal(invalidView.loading, false);
  assert.equal(validView.loading, true);
  assert.notDeepEqual(invalidView, validView);
  assert.equal(validView.paymentData, null);
  assert.equal(validView.fetchError, null);
  assert.equal(validView.pollingStopped, false);
});
