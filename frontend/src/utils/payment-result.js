/**
 * Pure helpers for PaymentResult target isolation.
 * Each invoice/clinical order target gets its own mounted view state.
 */

export function getPaymentTargetKey(
  invoiceId,
  clinicalOrderId,
  invalidStatus = false,
) {
  // Trạng thái hợp lệ là một phần của key: khi statusParam đổi giữa hợp lệ và
  // invalid/not_found (giữ nguyên invoice), component phải remount để state
  // loading/paymentData/fetchError/pollingStopped không mang từ trạng thái cũ.
  return `${invoiceId ?? ""}|${clinicalOrderId ?? ""}|${
    invalidStatus ? "invalid" : "valid"
  }`;
}

export function getInitialPaymentViewState({ hasTarget, invalidStatus }) {
  const shouldLoad = Boolean(hasTarget && !invalidStatus);

  return {
    loading: shouldLoad,
    paymentData: null,
    fetchError: null,
    pollingStopped: false,
  };
}
