/**
 * Quy tắc hoàn thành kết quả cận lâm sàng dùng chung cho service và repository.
 *
 * Ma trận đã chốt trong Phase 7D1:
 * - LAB: có `result` (text) hoặc `measurements` (JSON object có ít nhất một giá trị có nghĩa).
 * - XRAY / ULTRASOUND / ENDOSCOPY: có `findings` và `conclusion`.
 * - ECG: có `measurements` và `conclusion`.
 *
 * `measurements` là JSON object (Prisma Json). Object rỗng, object chỉ chứa null/
 * chuỗi rỗng, hoặc mảng không được coi là dữ liệu hợp lệ.
 */

export function hasMeaningfulText(value) {
  return typeof value === "string" && value.trim().length > 0;
}

// Q-L3: không chấp nhận chỉ một ghi chú tùy ý để hoàn thành đơn.
// Các khóa kiểu ghi chú không tự tạo thành "measurements hợp lệ"; vẫn có thể
// dùng làm thông tin bổ sung nếu có ít nhất một giá trị đo/khác có nghĩa.
const NOTE_LIKE_KEYS = new Set([
  "note",
  "notes",
  "comment",
  "comments",
  "description",
  "remark",
  "remarks",
  "ghichu",
  "ghi_chu",
]);

function isNoteLikeKey(key) {
  return NOTE_LIKE_KEYS.has(String(key).toLowerCase());
}

function hasMeaningfulMeasurementValue(value, key) {
  if (isNoteLikeKey(key)) return false;
  if (value === null || value === undefined) return false;
  if (typeof value === "string") return value.trim().length > 0;
  if (typeof value === "number") return Number.isFinite(value);
  if (typeof value === "boolean") return true;
  if (Array.isArray(value)) {
    return value.some((item) => hasMeaningfulMeasurementValue(item, key));
  }
  if (typeof value === "object") {
    return Object.entries(value).some(([childKey, childValue]) =>
      hasMeaningfulMeasurementValue(childValue, childKey),
    );
  }
  return false;
}

export function hasValidMeasurements(value) {
  if (!value || typeof value !== "object" || Array.isArray(value)) return false;
  return Object.entries(value).some(([key, childValue]) =>
    hasMeaningfulMeasurementValue(childValue, key),
  );
}

export function isResultCompleteForServiceType(serviceType, result) {
  if (!result || typeof result !== "object") return false;

  switch (serviceType) {
    case "LAB":
      // Chỉ cần một trong hai nguồn dữ liệu: text hoặc measurements có nghĩa.
      return (
        hasMeaningfulText(result.result) ||
        hasValidMeasurements(result.measurements)
      );
    case "XRAY":
    case "ULTRASOUND":
    case "ENDOSCOPY":
      return (
        hasMeaningfulText(result.findings) &&
        hasMeaningfulText(result.conclusion)
      );
    case "ECG":
      return (
        hasValidMeasurements(result.measurements) &&
        hasMeaningfulText(result.conclusion)
      );
    default:
      // Không tự tạo quy tắc cho service_type lạ; từ chối hoàn thành.
      return false;
  }
}

export function isOrderCompleteForServiceType(serviceType, results) {
  if (!Array.isArray(results) || results.length === 0) return false;
  return results.every((result) =>
    isResultCompleteForServiceType(serviceType, result),
  );
}

/**
 * Trạng thái sau khi lưu kết quả:
 * - PENDING luôn qua IN_PROGRESS (không nhảy trực tiếp COMPLETED).
 * - IN_PROGRESS chỉ tự COMPLETED khi autoComplete và mọi kết quả đã đạt.
 */
export function getNextStatusAfterResultUpdate({
  currentStatus,
  serviceType,
  results,
  autoComplete = false,
}) {
  if (currentStatus === "PENDING") return "IN_PROGRESS";
  if (
    currentStatus === "IN_PROGRESS" &&
    autoComplete &&
    isOrderCompleteForServiceType(serviceType, results)
  ) {
    return "COMPLETED";
  }
  return currentStatus;
}

/**
 * Upload tệp chỉ bắt đầu xử lý, không tự hoàn thành phiếu.
 */
export function getNextStatusAfterResultFile(currentStatus) {
  return currentStatus === "PENDING" ? "IN_PROGRESS" : currentStatus;
}

/**
 * Q-L1: mọi đơn Lab phải PAID trước khi Staff tiếp nhận/xử lý.
 * Không có ngoại lệ cho đơn thiếu payment_amount; dữ liệu legacy chưa thanh toán
 * sẽ bị chặn và cần backfill/xác nhận nghiệp vụ riêng.
 */
export function isPaymentSettled(order) {
  return order?.payment_status === "PAID";
}
