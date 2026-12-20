import crypto from "node:crypto";

/**
 * Format a Date to YYYYMMDDHHmmss in Vietnam time (GMT+7).
 *
 * @param {Date|string|number} [date=new Date()]
 * @returns {string} Formatted timestamp string
 */
export function toVnpayDate(date = new Date()) {
  const d = date instanceof Date ? date : new Date(date);
  if (Number.isNaN(d.getTime())) {
    throw new Error("Invalid date provided to toVnpayDate");
  }
  const vnTime = new Date(d.getTime() + 7 * 60 * 60 * 1000);
  const YYYY = vnTime.getUTCFullYear();
  const MM = String(vnTime.getUTCMonth() + 1).padStart(2, "0");
  const DD = String(vnTime.getUTCDate()).padStart(2, "0");
  const HH = String(vnTime.getUTCHours()).padStart(2, "0");
  const mm = String(vnTime.getUTCMinutes()).padStart(2, "0");
  const ss = String(vnTime.getUTCSeconds()).padStart(2, "0");
  return `${YYYY}${MM}${DD}${HH}${mm}${ss}`;
}

/**
 * Generate a deterministic transaction reference format for VNPAY.
 *
 * @param {number|string} invoiceId
 * @param {Date|string|number} [now=new Date()]
 * @param {Function} [randomBytes=crypto.randomBytes]
 * @returns {string} e.g. INV4220260925093000A1B2C3
 */
export function createTxnRef(invoiceId, now = new Date(), randomBytes = crypto.randomBytes) {
  return `INV${invoiceId}${toVnpayDate(now)}${randomBytes(3).toString("hex").toUpperCase()}`;
}

/**
 * Build a signed VNPAY payment redirect URL.
 *
 * @param {object} config - VNPAY configuration (tmnCode, hashSecret, paymentUrl, returnUrl)
 * @param {object} payload - Payment details (amount, txnRef, bookingCode, ipAddress, createdAt, expiresAt)
 * @returns {string} Complete payment redirect URL with signature
 */
export function sanitizeOrderInfo(value, fallback = "Thanh toan don hang") {
  if (typeof value !== "string" || !value.trim()) return fallback;
  const ascii = value
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .replace(/đ/g, "d")
    .replace(/Đ/g, "D")
    .replace(/[^a-zA-Z0-9\s._-]/g, " ")
    .replace(/\s+/g, " ")
    .trim();
  return ascii || fallback;
}

export function buildPaymentUrl(config, payload) {
  const vnpParams = {
    vnp_Version: "2.1.0",
    vnp_Command: "pay",
    vnp_TmnCode: config.tmnCode,
    vnp_Amount: String(Math.round(Number(payload.amount) * 100)),
    vnp_CurrCode: "VND",
    vnp_TxnRef: payload.txnRef,
    vnp_OrderInfo: sanitizeOrderInfo(
      payload.orderInfo || `Thanh toan phi kham ${payload.bookingCode}`,
    ),
    vnp_OrderType: "other",
    vnp_Locale: "vn",
    vnp_ReturnUrl: config.returnUrl,
    vnp_IpAddr: payload.ipAddress,
    vnp_CreateDate: toVnpayDate(payload.createdAt),
    vnp_ExpireDate: toVnpayDate(payload.expiresAt),
  };

  const sortedKeys = Object.keys(vnpParams)
    .filter((key) => key !== "vnp_SecureHash" && key !== "vnp_SecureHashType")
    .filter(
      (key) =>
        vnpParams[key] !== undefined &&
        vnpParams[key] !== null &&
        vnpParams[key] !== ""
    )
    .sort();

  const searchParams = new URLSearchParams();
  for (const key of sortedKeys) {
    searchParams.append(key, vnpParams[key]);
  }

  const signData = searchParams.toString();
  const hmac = crypto.createHmac("sha512", config.hashSecret);
  const signed = hmac.update(Buffer.from(signData, "utf-8")).digest("hex");

  searchParams.append("vnp_SecureHash", signed);

  return `${config.paymentUrl}?${searchParams.toString()}`;
}

/**
 * Verify HMAC-SHA512 signature of incoming VNPAY query params.
 *
 * @param {object|URLSearchParams} query - Query parameters from returnUrl or IPN
 * @param {string} hashSecret - VNPAY hash secret key
 * @returns {boolean} True if signature is valid
 */
export function verifyVnpaySignature(query, hashSecret) {
  if (!query || !hashSecret) {
    return false;
  }

  const queryObj =
    query instanceof URLSearchParams
      ? Object.fromEntries(query.entries())
      : { ...query };

  const secureHash = queryObj.vnp_SecureHash || queryObj.vnp_secure_hash;
  if (!secureHash || typeof secureHash !== "string") {
    return false;
  }

  const sortedKeys = Object.keys(queryObj)
    .filter(
      (key) =>
        key !== "vnp_SecureHash" &&
        key !== "vnp_SecureHashType" &&
        key !== "vnp_secure_hash" &&
        key !== "vnp_secure_hash_type"
    )
    .filter(
      (key) =>
        queryObj[key] !== undefined &&
        queryObj[key] !== null &&
        queryObj[key] !== ""
    )
    .sort();

  const searchParams = new URLSearchParams();
  for (const key of sortedKeys) {
    searchParams.append(key, queryObj[key]);
  }

  const signData = searchParams.toString();
  const hmac = crypto.createHmac("sha512", hashSecret);
  const expectedHash = hmac.update(Buffer.from(signData, "utf-8")).digest("hex");

  const hashBuffer = Buffer.from(secureHash.toLowerCase(), "utf-8");
  const expectedBuffer = Buffer.from(expectedHash.toLowerCase(), "utf-8");

  if (hashBuffer.length !== expectedBuffer.length) {
    return false;
  }

  return crypto.timingSafeEqual(hashBuffer, expectedBuffer);
}

export function createVnpayRequestId(now = new Date(), randomBytes = crypto.randomBytes) {
  return `${toVnpayDate(now)}${randomBytes(3).toString("hex").toUpperCase()}`;
}

export function buildQueryDrPayload(config, payload) {
  const requestId = payload.requestId || createVnpayRequestId(payload.createDate);
  const vnp_Version = "2.1.0";
  const vnp_Command = "querydr";
  const vnp_TmnCode = config.tmnCode;
  const vnp_TxnRef = payload.txnRef;
  const vnp_TransactionDate =
    typeof payload.transactionDate === "string" && /^\d{14}$/.test(payload.transactionDate)
      ? payload.transactionDate
      : toVnpayDate(payload.transactionDate);
  const vnp_CreateDate = toVnpayDate(payload.createDate || new Date());
  const vnp_IpAddr = payload.ipAddress || "127.0.0.1";
  const vnp_OrderInfo = sanitizeOrderInfo(
    payload.orderInfo || `Truy van giao dich ${vnp_TxnRef}`,
  );

  const signData = [
    requestId,
    vnp_Version,
    vnp_Command,
    vnp_TmnCode,
    vnp_TxnRef,
    vnp_TransactionDate,
    vnp_CreateDate,
    vnp_IpAddr,
    vnp_OrderInfo,
  ].join("|");

  const vnp_SecureHash = crypto
    .createHmac("sha512", config.hashSecret)
    .update(Buffer.from(signData, "utf-8"))
    .digest("hex");

  return {
    vnp_RequestId: requestId,
    vnp_Version,
    vnp_Command,
    vnp_TmnCode,
    vnp_TxnRef,
    vnp_OrderInfo,
    vnp_TransactionDate,
    vnp_CreateDate,
    vnp_IpAddr,
    vnp_SecureHash,
  };
}

export function buildRefundPayload(config, payload) {
  const requestId = payload.requestId || createVnpayRequestId(payload.createDate);
  const vnp_Version = "2.1.0";
  const vnp_Command = "refund";
  const vnp_TmnCode = config.tmnCode;
  const vnp_TransactionType = payload.transactionType || "02";
  const vnp_TxnRef = payload.txnRef;
  const vnp_Amount = String(Math.round(Number(payload.amount) * 100));
  const vnp_TransactionNo =
    payload.transactionNo != null ? String(payload.transactionNo) : "";
  const vnp_TransactionDate = toVnpayDate(payload.transactionDate);
  const vnp_CreateBy = sanitizeOrderInfo(payload.createBy || "admin", "admin");
  const vnp_CreateDate = toVnpayDate(payload.createDate || new Date());
  const vnp_IpAddr = payload.ipAddress || "127.0.0.1";
  const vnp_OrderInfo = sanitizeOrderInfo(
    payload.orderInfo || `Hoan tien giao dich ${vnp_TxnRef}`,
  );

  const signData = [
    requestId,
    vnp_Version,
    vnp_Command,
    vnp_TmnCode,
    vnp_TransactionType,
    vnp_TxnRef,
    vnp_Amount,
    vnp_TransactionNo,
    vnp_TransactionDate,
    vnp_CreateBy,
    vnp_CreateDate,
    vnp_IpAddr,
    vnp_OrderInfo,
  ].join("|");

  const vnp_SecureHash = crypto
    .createHmac("sha512", config.hashSecret)
    .update(Buffer.from(signData, "utf-8"))
    .digest("hex");

  return {
    vnp_RequestId: requestId,
    vnp_Version,
    vnp_Command,
    vnp_TmnCode,
    vnp_TransactionType,
    vnp_TxnRef,
    vnp_Amount,
    vnp_OrderInfo,
    vnp_TransactionNo,
    vnp_TransactionDate,
    vnp_CreateBy,
    vnp_CreateDate,
    vnp_IpAddr,
    vnp_SecureHash,
  };
}

export async function postVnpayTransactionApi(apiUrl, payload, fetchImpl = fetch) {
  const controller = new AbortController();
  const timeoutId = setTimeout(() => controller.abort(), 15000);
  try {
    const response = await fetchImpl(apiUrl, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(payload),
      signal: controller.signal,
    });
    const text = await response.text();
    let parsed = null;
    try {
      parsed = text ? JSON.parse(text) : {};
    } catch {
      parsed = { raw: text };
    }
    if (!response.ok) {
      const error = new Error(
        parsed?.vnp_Message || parsed?.message || `VNPAY API error (${response.status})`,
      );
      error.statusCode = 502;
      error.vnpayResponse = parsed;
      throw error;
    }
    return parsed;
  } catch (error) {
    if (error.name === "AbortError") {
      const timeoutError = new Error("Kết nối tới cổng VNPAY quá thời gian (timeout)");
      timeoutError.statusCode = 504;
      throw timeoutError;
    }
    throw error;
  } finally {
    clearTimeout(timeoutId);
  }
}
