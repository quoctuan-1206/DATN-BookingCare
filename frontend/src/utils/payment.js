/**
 * Tính số giây còn lại trước khi hết hạn thanh toán
 * @param {string|Date} expiresAt Thời điểm hết hạn
 * @param {number} [now=Date.now()] Thời điểm hiện tại (ms)
 * @returns {number} Số giây còn lại (tối thiểu 0)
 */
export function computeRemainingSeconds(expiresAt, now = Date.now()) {
  if (!expiresAt) return 0;
  const targetTime = new Date(expiresAt).getTime();
  if (Number.isNaN(targetTime)) return 0;
  return Math.max(0, Math.floor((targetTime - now) / 1000));
}

/**
 * Định dạng số giây còn lại thành chuỗi mm:ss
 * @param {number} seconds
 * @returns {string}
 */
export function formatCountdown(seconds) {
  const safeSec = Math.max(0, Math.floor(seconds || 0));
  const mins = Math.floor(safeSec / 60);
  const secs = safeSec % 60;
  return `${String(mins).padStart(2, "0")}:${String(secs).padStart(2, "0")}`;
}

/**
 * Kiểm tra xem lịch hẹn và hóa đơn có được phép thanh toán lại hay không
 * @param {object} invoice Hóa đơn
 * @param {string} appointmentStatus Trạng thái lịch hẹn
 * @param {number} [now=Date.now()]
 * @param {string|null} [consultationType=null] Hình thức khám
 * @returns {boolean}
 */
export function canRetryPayment(
  invoice,
  appointmentStatus,
  now = Date.now(),
  consultationType = null,
) {
  if (!invoice) return false;
  if (invoice.payment_status !== "UNPAID") return false;
  const onlineConfirmed =
    consultationType === "ONLINE" && appointmentStatus === "CONFIRMED";
  if (appointmentStatus !== "PENDING" && !onlineConfirmed) return false;
  if (onlineConfirmed) return true;
  return computeRemainingSeconds(invoice.payment_expires_at, now) > 0;
}

/**
 * Kiểm tra một mốc thanh toán đã hết hạn hay chưa.
 * Chỉ kết luận "hết hạn" khi biết cả hạn và mốc hiện tại, để không chặn nhầm
 * khách hàng khi dữ liệu thời gian thiếu hoặc không hợp lệ.
 * @param {string|Date|null|undefined} expiresAt Thời điểm hết hạn
 * @param {number} now Mốc hiện tại (ms). Phải do nơi gọi chốt sẵn, không gọi Date.now() trong render.
 * @returns {boolean}
 */
export function isPaymentExpired(expiresAt, now) {
  if (!expiresAt) return false;
  if (!now || Number.isNaN(Number(now))) return false;
  const targetTime = new Date(expiresAt).getTime();
  if (Number.isNaN(targetTime)) return false;
  return targetTime <= now;
}

/**
 * Quyết định có dừng vòng polling trạng thái thanh toán hay không.
 * @param {{ payment_status?: string, can_retry?: boolean } | null | undefined} paymentData
 * @returns {boolean}
 */
export function shouldStopPolling(paymentData) {
  if (!paymentData) return false;
  return paymentData.payment_status === "PAID" || !paymentData.can_retry;
}

/**
 * Lấy nhãn và lớp CSS hiển thị trạng thái thanh toán
 * @param {object} invoice
 * @param {string} appointmentStatus
 * @param {number} [now=Date.now()]
 * @param {string|null} [consultationType=null]
 * @returns {{ label: string, className: string, type: "success"|"warning"|"danger" } | null}
 */
export function getPaymentBadge(
  invoice,
  appointmentStatus,
  now = Date.now(),
  consultationType = null,
) {
  if (!invoice) return null;

  if (invoice.payment_status === "PAID") {
    return {
      label: "Đã thanh toán",
      className: "paid",
      type: "success",
    };
  }

  if (canRetryPayment(invoice, appointmentStatus, now, consultationType)) {
    return {
      label: "Chưa thanh toán",
      className: "unpaid",
      type: "warning",
    };
  }

  return {
    label: "Hết hạn thanh toán",
    className: "expired",
    type: "danger",
  };
}
