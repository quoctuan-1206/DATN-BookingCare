import defaultPaymentRepository from "../repositories/payment.repository.js";
import { getVnpayConfig } from "../config/vnpay.js";
import {
  buildPaymentUrl,
  verifyVnpaySignature,
  createTxnRef,
  buildQueryDrPayload,
  buildRefundPayload,
  postVnpayTransactionApi,
} from "../utils/vnpay.js";
import defaultNotificationService from "./notification.service.js";
import defaultAuditLogService from "./audit-log.service.js";
import { assertStaffClinicAccess } from "../utils/facility-scope.js";

class PaymentService {
  constructor({
    config = null,
    repository = defaultPaymentRepository,
    notifications,
    auditLogs,
    httpPost = postVnpayTransactionApi,
  } = {}) {
    this.config = config;
    this.repository = repository;
    this.httpPost = httpPost;
    this.notifications =
      notifications === undefined
        ? repository === defaultPaymentRepository
          ? defaultNotificationService
          : null
        : notifications;
    this.auditLogs =
      auditLogs === undefined
        ? repository === defaultPaymentRepository
          ? defaultAuditLogService
          : null
        : auditLogs;
  }

  async recordPaymentAudit({ invoice, action, actorId = null, oldValue, newValue, metadata }) {
    if (!this.auditLogs || !invoice) return;
    await this.auditLogs.record({
      userId:
        actorId ?? invoice.appointments?.patient_profiles?.account_id ?? null,
      action,
      resource: "PAYMENT",
      resourceId: invoice.id,
      oldValue,
      newValue,
      metadata: {
        appointmentId: invoice.appointment_id || invoice.appointments?.id || null,
        invoiceType: invoice.invoice_type,
        amount: Number(invoice.amount || 0),
        ...metadata,
      },
    });
  }

  async notifyPayment(invoice, succeeded) {
    if (!this.notifications || !invoice) return;
    const patientId = invoice.appointments?.patient_profiles?.account_id;
    const appointmentId = invoice.appointment_id || invoice.appointments?.id;
    if (!patientId || !appointmentId) return;

    const isMedicine = invoice.invoice_type === "MEDICINE_FEE";
    const refCode = invoice.appointments?.booking_code || `#${appointmentId}`;

    try {
      await this.notifications.notifyOnce(patientId, {
        title: succeeded
          ? isMedicine
            ? "Thanh toán đơn thuốc thành công"
            : "Thanh toán thành công"
          : isMedicine
            ? "Thanh toán đơn thuốc không thành công"
            : "Thanh toán không thành công",
        content: succeeded
          ? isMedicine
            ? `Thanh toán tiền thuốc cho lịch ${refCode} đã thành công.`
            : `Thanh toán phí khám cho lịch ${refCode} đã thành công.`
          : isMedicine
            ? `Giao dịch tiền thuốc cho lịch ${refCode} chưa thành công. Bạn có thể thử thanh toán lại khi hóa đơn còn hạn.`
            : `Giao dịch cho lịch ${refCode} chưa thành công. Bạn có thể thử thanh toán lại khi hóa đơn còn hạn.`,
        link: `/patient/appointments/${appointmentId}`,
        type: succeeded ? "PAYMENT_SUCCESS" : "PAYMENT_FAILED",
      });
    } catch (error) {
      console.error("[PaymentService] Không thể gửi thông báo thanh toán:", error);
    }
  }

  getConfig() {
    if (this.config) return this.config;
    return getVnpayConfig();
  }

  isSameAccountId(ownerAccountId, actorUserId) {
    const ownerId = Number(ownerAccountId);
    const actorId = Number(actorUserId);
    return (
      Number.isInteger(ownerId) &&
      ownerId > 0 &&
      Number.isInteger(actorId) &&
      actorId > 0 &&
      ownerId === actorId
    );
  }

  isMockIdentifier(value) {
    return typeof value === "string" && /^MOCK[_-]/i.test(value.trim());
  }

  parseId(id) {
    const parsed = Number(id);
    if (!Number.isInteger(parsed) || parsed <= 0) {
      const error = new Error("ID hóa đơn không hợp lệ");
      error.statusCode = 400;
      throw error;
    }
    return parsed;
  }

  cleanIp(ip) {
    if (!ip) return "127.0.0.1";
    const cleaned = String(ip).replace(/^::ffff:/, "").trim();
    return cleaned || "127.0.0.1";
  }

  parseDateBound(value, endOfDay) {
    if (!value) return null;
    const date = value instanceof Date
      ? new Date(value)
      : new Date(`${String(value).trim()}${endOfDay ? "T23:59:59.999Z" : "T00:00:00.000Z"}`);
    if (Number.isNaN(date.getTime())) {
      const error = new Error("Ngày lọc không hợp lệ");
      error.statusCode = 400;
      throw error;
    }
    return date;
  }

  effectivePaymentStatus(paymentStatus, { expiresAt = null, cancelled = false, now = new Date() } = {}) {
    if (paymentStatus === "PAID" || paymentStatus === "REFUNDED") return paymentStatus;
    if (!paymentStatus) return "UNPAID";
    if (cancelled) return "EXPIRED";
    if (expiresAt && new Date(expiresAt).getTime() <= new Date(now).getTime()) return "EXPIRED";
    return paymentStatus;
  }

  mapClinicInvoice(invoice, now) {
    const appointment = invoice.appointments || {};
    const patient = appointment.patient_profiles || {};
    const isMedicine = invoice.invoice_type === "MEDICINE_FEE";
    return {
      id: `${isMedicine ? "medicine" : "clinic"}-${invoice.id}`,
      source: isMedicine ? "MEDICINE" : "CLINIC",
      source_id: invoice.id,
      reference: appointment.booking_code || `${isMedicine ? "MED" : "INV"}-${invoice.id}`,
      patient_name: patient.full_name || null,
      patient_phone: patient.phone || null,
      patient_email: patient.users?.email || null,
      clinic_name: appointment.schedules?.doctor_workplaces?.clinics?.name || null,
      amount: Number(invoice.amount || 0),
      currency: "VND",
      payment_method: invoice.payment_method || null,
      payment_status: this.effectivePaymentStatus(invoice.payment_status, {
        expiresAt: invoice.payment_expires_at,
        cancelled: appointment.status === "CANCELLED",
        now,
      }),
      transaction_id: invoice.transaction_id || null,
      paid_at: invoice.payment_date || null,
      expires_at: invoice.payment_expires_at || null,
      created_at: invoice.created_at || null,
      appointment_id: invoice.appointment_id || appointment.id || null,
      order_id: null,
      service_type: null,
    };
  }

  mapClinicalOrder(order, now) {
    const patient = order.patient_profiles || {};
    return {
      id: `clinical-${order.id}`,
      source: "CLINICAL",
      source_id: order.id,
      reference: order.booking_code || `CL-${order.id}`,
      patient_name: patient.full_name || null,
      patient_phone: patient.phone || null,
      patient_email: patient.users?.email || null,
      clinic_name: order.clinics?.name || null,
      amount: Number(order.payment_amount || 0),
      currency: "VND",
      payment_method: order.payment_method || null,
      payment_status: this.effectivePaymentStatus(order.payment_status, {
        expiresAt: order.payment_expires_at,
        cancelled: order.status === "CANCELLED",
        now,
      }),
      transaction_id: order.transaction_id || null,
      paid_at: order.payment_date || null,
      expires_at: order.payment_expires_at || null,
      created_at: order.ordered_at || null,
      appointment_id: order.appointment_id || null,
      order_id: order.id,
      service_type: order.service_type || null,
    };
  }

  // Danh sách giao dịch thanh toán hợp nhất cho Admin (ưu tiên phân trang cấp Database)
  async listTransactions(query = {}, now = new Date()) {
    const page = Math.max(1, Number.parseInt(query.page, 10) || 1);
    const limit = Math.min(100, Math.max(1, Number.parseInt(query.limit, 10) || 20));
    const dateFrom = this.parseDateBound(query.dateFrom, false);
    const dateTo = this.parseDateBound(query.dateTo, true);

    if (dateFrom && dateTo && dateFrom.getTime() > dateTo.getTime()) {
      const error = new Error("Khoảng ngày không hợp lệ: ngày bắt đầu phải trước ngày kết thúc");
      error.statusCode = 400;
      throw error;
    }

    const search = typeof query.search === "string" ? query.search.trim() : "";

    if (
      typeof this.repository.supportsDbPagination === "function" &&
      this.repository.supportsDbPagination() &&
      typeof this.repository.listTransactionsPaginated === "function"
    ) {
      const result = await this.repository.listTransactionsPaginated({
        type: query.type || "ALL",
        status: query.status || "ALL",
        search,
        dateFrom,
        dateTo,
        now,
        page,
        limit,
      });

      return {
        data: result.rows,
        pagination: {
          total: result.total,
          page: result.page,
          limit: result.limit,
          total_pages: result.total_pages,
        },
      };
    }

    const { invoices = [], clinicalOrders = [] } = await this.repository.listPaymentSources({
      type: query.type || "ALL",
      status: query.status || "ALL",
      search,
      dateFrom,
      dateTo,
      now,
      page,
      limit,
    });

    const rows = [
      ...invoices.map((invoice) => this.mapClinicInvoice(invoice, now)),
      ...clinicalOrders.map((order) => this.mapClinicalOrder(order, now)),
    ].sort((a, b) => {
      const left = a.created_at ? new Date(a.created_at).getTime() : 0;
      const right = b.created_at ? new Date(b.created_at).getTime() : 0;
      return right - left || String(b.id).localeCompare(String(a.id));
    });

    const total = rows.length;
    const start = (page - 1) * limit;

    return {
      data: rows.slice(start, start + limit),
      pagination: {
        total,
        page,
        limit,
        total_pages: Math.ceil(total / limit),
      },
    };
  }

  escapeCsvCell(value) {
    if (value == null) return "";
    let str = String(value);
    if (/^[=+\-@\t\r]/.test(str) && !/^-\d+(\.\d+)?$/.test(str)) {
      str = `'${str}`;
    }
    if (/[",\n\r]/.test(str)) {
      return `"${str.replace(/"/g, '""')}"`;
    }
    return str;
  }

  async exportTransactionsCsv(query = {}, now = new Date()) {
    const dateFrom = this.parseDateBound(query.dateFrom, false);
    const dateTo = this.parseDateBound(query.dateTo, true);

    if (dateFrom && dateTo && dateFrom.getTime() > dateTo.getTime()) {
      const error = new Error("Khoảng ngày không hợp lệ: ngày bắt đầu phải trước ngày kết thúc");
      error.statusCode = 400;
      throw error;
    }

    const search = typeof query.search === "string" ? query.search.trim() : "";
    let rows;

    if (
      typeof this.repository.supportsDbPagination === "function" &&
      this.repository.supportsDbPagination() &&
      typeof this.repository.listTransactionsPaginated === "function"
    ) {
      const result = await this.repository.listTransactionsPaginated({
        type: query.type || "ALL",
        status: query.status || "ALL",
        search,
        dateFrom,
        dateTo,
        now,
        exportAll: true,
      });
      rows = result.rows;
    } else {
      const { invoices = [], clinicalOrders = [] } = await this.repository.listPaymentSources({
        type: query.type || "ALL",
        status: query.status || "ALL",
        search,
        dateFrom,
        dateTo,
        now,
      });
      rows = [
        ...invoices.map((invoice) => this.mapClinicInvoice(invoice, now)),
        ...clinicalOrders.map((order) => this.mapClinicalOrder(order, now)),
      ];
    }

    const header = [
      "Mã tham chiếu",
      "Loại giao dịch",
      "Bệnh nhân",
      "Số điện thoại",
      "Email",
      "Cơ sở",
      "Số tiền (VND)",
      "Phương thức",
      "Trạng thái",
      "Mã giao dịch",
      "Ngày thanh toán",
      "Ngày tạo",
    ];

    const sourceLabel = {
      CLINIC: "Phí khám",
      CLINICAL: "Cận lâm sàng",
      MEDICINE: "Tiền thuốc",
    };

    const lines = [
      header.map((col) => this.escapeCsvCell(col)).join(","),
      ...rows.map((row) =>
        [
          row.reference,
          sourceLabel[row.source] || row.source,
          row.patient_name || "",
          row.patient_phone || "",
          row.patient_email || "",
          row.clinic_name || "",
          row.amount ?? 0,
          row.payment_method || "",
          row.payment_status || "",
          row.transaction_id || "",
          row.paid_at ? new Date(row.paid_at).toISOString() : "",
          row.created_at ? new Date(row.created_at).toISOString() : "",
        ]
          .map((col) => this.escapeCsvCell(col))
          .join(","),
      ),
    ];

    return `\uFEFF${lines.join("\r\n")}`;
  }

  // Tạo URL thanh toán VNPAY cho bệnh nhân
  async createPaymentUrl(user, invoiceId, clientIp, now = new Date()) {
    const id = this.parseId(invoiceId);
    const invoice = await this.repository.findClinicInvoiceById(id);

    if (!invoice || invoice.invoice_type !== "CLINIC_FEE") {
      const error = new Error("Không tìm thấy hóa đơn phí khám");
      error.statusCode = 404;
      throw error;
    }

    const patientAccountId =
      invoice.appointments?.patient_profiles?.account_id;

    if (
      user?.role?.name !== "Patient" ||
      !this.isSameAccountId(patientAccountId, user?.id)
    ) {
      const error = new Error("Bạn không có quyền thanh toán hóa đơn này");
      error.statusCode = 403;
      throw error;
    }

    const appointment = invoice.appointments;
    const onlineConfirmed =
      appointment?.consultation_type === "ONLINE" &&
      appointment?.status === "CONFIRMED";

    if (
      invoice.payment_status !== "UNPAID" ||
      (appointment?.status !== "PENDING" && !onlineConfirmed)
    ) {
      const error = new Error("Lịch hẹn không ở trạng thái chờ thanh toán");
      error.statusCode = 400;
      throw error;
    }

    let expiresAt = invoice.payment_expires_at;
    if (onlineConfirmed && (!expiresAt || expiresAt <= now)) {
      expiresAt = new Date(now.getTime() + 10 * 60 * 1000);
      if (typeof this.repository.setInvoicePaymentExpiry === "function") {
        await this.repository.setInvoicePaymentExpiry(invoice.id, expiresAt);
      }
      invoice.payment_expires_at = expiresAt;
    }

    if (expiresAt && expiresAt <= now) {
      const error = new Error("Hóa đơn đã hết hạn thanh toán");
      error.statusCode = 400;
      throw error;
    }

    const config = this.getConfig();
    let txnRef = invoice.vnp_txn_ref;
    if (!txnRef || this.isMockIdentifier(txnRef)) {
      txnRef = createTxnRef(invoice.id, now);
      await this.repository.setInvoiceTxnRef(invoice.id, txnRef);
    }

    const ipAddress = this.cleanIp(clientIp);
    const paymentUrl = buildPaymentUrl(config, {
      amount: invoice.amount,
      txnRef,
      bookingCode: invoice.appointments?.booking_code || "",
      ipAddress,
      createdAt: now,
      expiresAt,
    });

    return {
      payment_url: paymentUrl,
      txn_ref: txnRef,
      expires_at: expiresAt,
    };
  }

  async createClinicalPaymentUrl(user, orderId, clientIp, now = new Date()) {
    const id = this.parseId(orderId);
    const order = await this.repository.findClinicalOrderPaymentById(id);
    if (!order || order.payment_amount == null) {
      const error = new Error("Không tìm thấy khoản phí cận lâm sàng"); error.statusCode = 404; throw error;
    }
    if (user?.role?.name !== "Patient" || !this.isSameAccountId(order.patient_profiles?.account_id, user?.id)) {
      const error = new Error("Bạn không có quyền thanh toán phiếu này"); error.statusCode = 403; throw error;
    }
    if (order.payment_status !== "UNPAID" || order.status !== "PENDING") {
      const error = new Error("Phiếu cận lâm sàng không ở trạng thái chờ thanh toán"); error.statusCode = 400; throw error;
    }
    if (order.payment_expires_at && order.payment_expires_at <= now) {
      const error = new Error("Phiếu đã hết hạn thanh toán"); error.statusCode = 400; throw error;
    }
    const config = this.getConfig();
    let txnRef = order.vnp_txn_ref;
    if (!txnRef || this.isMockIdentifier(txnRef)) {
      txnRef = `CLS${createTxnRef(order.id, now).slice(3)}`;
      await this.repository.setClinicalOrderTxnRef(order.id, txnRef);
    }
    const ipAddress = this.cleanIp(clientIp);
    const paymentExpiresAt = order.payment_expires_at || new Date(now.getTime() + 10 * 60 * 1000);
    const paymentUrl = buildPaymentUrl(config, {
      amount: order.payment_amount,
      txnRef,
      bookingCode: `CLS ${order.booking_code || order.id}`,
      orderInfo: `Thanh toan can lam sang ${order.booking_code || order.id}`,
      ipAddress,
      createdAt: now,
      expiresAt: paymentExpiresAt,
    });
    return { payment_url: paymentUrl, txn_ref: txnRef, expires_at: order.payment_expires_at };
  }

  async getClinicalPaymentStatus(user, orderId, now = new Date()) {
    const id = this.parseId(orderId);
    const order = await this.repository.findClinicalOrderPaymentById(id);
    if (!order || order.payment_amount == null) { const error = new Error("Không tìm thấy khoản phí cận lâm sàng"); error.statusCode = 404; throw error; }
    const owner = this.isSameAccountId(order.patient_profiles?.account_id, user?.id);
    if (user?.role?.name !== "Admin" && !(user?.role?.name === "Patient" && owner)) { const error = new Error("Bạn không có quyền xem thanh toán này"); error.statusCode = 403; throw error; }
    return {
      clinical_order_id: order.id,
      payment_status: order.payment_status,
      payment_expires_at: order.payment_expires_at,
      amount: Number(order.payment_amount),
      can_retry: order.payment_status === "UNPAID" && order.status === "PENDING" && (!order.payment_expires_at || order.payment_expires_at > now),
    };
  }

  // Tra cứu trạng thái thanh toán hóa đơn (phí khám hoặc tiền thuốc)
  async getPaymentStatus(user, invoiceId, now = new Date()) {
    const id = this.parseId(invoiceId);
    const invoice =
      typeof this.repository.findInvoiceById === "function"
        ? await this.repository.findInvoiceById(id)
        : await this.repository.findClinicInvoiceById(id);

    if (
      !invoice ||
      !["CLINIC_FEE", "MEDICINE_FEE"].includes(invoice.invoice_type)
    ) {
      const error = new Error("Không tìm thấy hóa đơn");
      error.statusCode = 404;
      throw error;
    }

    const roleName = user?.role?.name;
    const patientAccountId =
      invoice.appointments?.patient_profiles?.account_id;
    const isOwner = this.isSameAccountId(patientAccountId, user?.id);

    if (roleName !== "Admin" && !(roleName === "Patient" && isOwner)) {
      const error = new Error("Bạn không có quyền xem thông tin thanh toán này");
      error.statusCode = 403;
      throw error;
    }

    const isLive =
      !invoice.payment_expires_at || invoice.payment_expires_at > now;
    const onlineConfirmed =
      invoice.invoice_type === "CLINIC_FEE" &&
      invoice.appointments?.consultation_type === "ONLINE" &&
      invoice.appointments?.status === "CONFIRMED";
    const canRetry =
      invoice.payment_status === "UNPAID" &&
      invoice.appointments?.status !== "CANCELLED" &&
      (invoice.invoice_type === "MEDICINE_FEE"
        ? isLive
        : (invoice.appointments?.status === "PENDING" || onlineConfirmed) &&
          (isLive || onlineConfirmed));

    return {
      invoice_id: invoice.id,
      invoice_type: invoice.invoice_type,
      appointment_id: invoice.appointment_id,
      payment_status: invoice.payment_status,
      payment_expires_at: invoice.payment_expires_at,
      amount: Number(invoice.amount),
      can_retry: canRetry,
    };
  }

  // Tạo URL thanh toán VNPAY cho đơn thuốc đã phát hành
  async createMedicinePaymentUrl(user, prescriptionId, clientIp, now = new Date()) {
    const id = this.parseId(prescriptionId);
    const prescription = await this.repository.findIssuedPrescriptionForPayment(id);

    if (!prescription || prescription.status !== "ISSUED") {
      const error = new Error("Không tìm thấy đơn thuốc đã phát hành");
      error.statusCode = 404;
      throw error;
    }

    const appointment = prescription.medical_records?.appointments;
    const patientAccountId = appointment?.patient_profiles?.account_id;

    if (
      user?.role?.name !== "Patient" ||
      !this.isSameAccountId(patientAccountId, user?.id)
    ) {
      const error = new Error("Bạn không có quyền thanh toán đơn thuốc này");
      error.statusCode = 403;
      throw error;
    }

    if (!appointment || appointment.status === "CANCELLED") {
      const error = new Error("Lịch hẹn liên quan đã bị hủy");
      error.statusCode = 400;
      throw error;
    }

    const totalAmount = (prescription.prescription_details || []).reduce(
      (sum, item) => sum + Number(item.price_at_sale || 0) * Number(item.quantity || 0),
      0,
    );

    if (totalAmount <= 0) {
      const error = new Error("Đơn thuốc không có chi phí cần thanh toán");
      error.statusCode = 400;
      throw error;
    }

    const existing = await this.repository.findMedicineInvoiceByAppointmentId(appointment.id);
    if (existing?.payment_status === "PAID") {
      const error = new Error("Đơn thuốc này đã được thanh toán");
      error.statusCode = 400;
      throw error;
    }

    const config = this.getConfig();
    const expiresAt = new Date(now.getTime() + 10 * 60 * 1000);
    const txnRef = `MED${createTxnRef(prescription.id, now).slice(3)}`;

    const invoice = await this.repository.upsertMedicineInvoice({
      appointmentId: appointment.id,
      amount: totalAmount,
      expiresAt,
      txnRef,
    });

    const ipAddress = this.cleanIp(clientIp);
    const paymentUrl = buildPaymentUrl(config, {
      amount: invoice.amount,
      txnRef,
      bookingCode: appointment.booking_code || String(prescription.id),
      orderInfo: `Thanh toan don thuoc ${appointment.booking_code || prescription.id}`,
      ipAddress,
      createdAt: now,
      expiresAt,
    });

    return {
      invoice_id: invoice.id,
      prescription_id: prescription.id,
      payment_url: paymentUrl,
      txn_ref: txnRef,
      expires_at: expiresAt,
    };
  }

  // Chọn thanh toán tiền thuốc tại quầy (CASH) cho đơn thuốc đã phát hành
  async selectMedicineCashPayment(user, prescriptionId, now = new Date()) {
    const id = this.parseId(prescriptionId);
    const prescription = await this.repository.findIssuedPrescriptionForPayment(id);

    if (!prescription || prescription.status !== "ISSUED") {
      const error = new Error("Không tìm thấy đơn thuốc đã phát hành");
      error.statusCode = 404;
      throw error;
    }

    const appointment = prescription.medical_records?.appointments;
    const patientAccountId = appointment?.patient_profiles?.account_id;

    if (
      user?.role?.name !== "Patient" ||
      !this.isSameAccountId(patientAccountId, user?.id)
    ) {
      const error = new Error("Bạn không có quyền thanh toán đơn thuốc này");
      error.statusCode = 403;
      throw error;
    }

    if (!appointment || appointment.status === "CANCELLED") {
      const error = new Error("Lịch hẹn liên quan đã bị hủy");
      error.statusCode = 400;
      throw error;
    }

    const totalAmount = (prescription.prescription_details || []).reduce(
      (sum, item) => sum + Number(item.price_at_sale || 0) * Number(item.quantity || 0),
      0,
    );

    if (totalAmount <= 0) {
      const error = new Error("Đơn thuốc không có chi phí cần thanh toán");
      error.statusCode = 400;
      throw error;
    }

    const existing = await this.repository.findMedicineInvoiceByAppointmentId(appointment.id);
    if (existing?.payment_status === "PAID") {
      const error = new Error("Đơn thuốc này đã được thanh toán");
      error.statusCode = 400;
      throw error;
    }

    const invoice = await this.repository.upsertMedicineCashInvoice({
      appointmentId: appointment.id,
      amount: totalAmount,
      now,
    });

    await this.recordPaymentAudit({
      invoice,
      action: "UPDATE",
      actorId: user.id,
      oldValue: existing
        ? { payment_method: existing.payment_method, payment_status: existing.payment_status }
        : null,
      newValue: { payment_method: "CASH", payment_status: invoice.payment_status },
      metadata: {
        prescriptionId: prescription.id,
        source: "MEDICINE_COUNTER_SELECTED",
      },
    });

    return {
      invoice_id: invoice.id,
      prescription_id: prescription.id,
      appointment_id: appointment.id,
      payment_method: "CASH",
      payment_status: invoice.payment_status,
      amount: Number(invoice.amount),
      can_pay: true,
    };
  }

  // Tra cứu trạng thái thanh toán tiền thuốc theo prescriptionId
  async getMedicinePaymentStatus(user, prescriptionId, _now = new Date()) {
    const id = this.parseId(prescriptionId);
    const prescription = await this.repository.findIssuedPrescriptionForPayment(id);

    if (!prescription || prescription.status !== "ISSUED") {
      const error = new Error("Không tìm thấy đơn thuốc đã phát hành");
      error.statusCode = 404;
      throw error;
    }

    const appointment = prescription.medical_records?.appointments;
    const patientAccountId = appointment?.patient_profiles?.account_id;
    const isOwner = this.isSameAccountId(patientAccountId, user?.id);

    if (user?.role?.name !== "Admin" && !(user?.role?.name === "Patient" && isOwner)) {
      const error = new Error("Bạn không có quyền xem thanh toán đơn thuốc này");
      error.statusCode = 403;
      throw error;
    }

    const totalAmount = (prescription.prescription_details || []).reduce(
      (sum, item) => sum + Number(item.price_at_sale || 0) * Number(item.quantity || 0),
      0,
    );
    const invoice = await this.repository.findMedicineInvoiceByAppointmentId(appointment.id);

    return {
      prescription_id: prescription.id,
      appointment_id: appointment.id,
      invoice_id: invoice?.id || null,
      payment_method: invoice?.payment_method || null,
      payment_status: invoice?.payment_status || "UNPAID",
      payment_expires_at: invoice?.payment_expires_at || null,
      amount: invoice ? Number(invoice.amount) : totalAmount,
      can_pay:
        totalAmount > 0 &&
        appointment?.status !== "CANCELLED" &&
        (!invoice || invoice.payment_status === "UNPAID"),
      paid_at: invoice?.payment_date || null,
      transaction_id: invoice?.transaction_id || null,
    };
  }

  // Xử lý webhook IPN từ VNPAY
  async handleIpn(query, now = new Date()) {
    const config = this.getConfig();
    const isValid = verifyVnpaySignature(query, config.hashSecret);

    if (!isValid) {
      return { RspCode: "97", Message: "Invalid Checksum" };
    }

    const txnRef = typeof query?.vnp_TxnRef === "string" ? query.vnp_TxnRef.trim() : "";
    if (
      !txnRef ||
      this.isMockIdentifier(txnRef) ||
      this.isMockIdentifier(query?.vnp_TransactionNo)
    ) {
      return { RspCode: "01", Message: "Order not found" };
    }

    if (
      query.vnp_ResponseCode !== "00" ||
      query.vnp_TransactionStatus !== "00"
    ) {
      return { RspCode: "00", Message: "Confirm Success" };
    }

    const result = await this.repository.markPaidFromIpn({
      txnRef,
      amount: query.vnp_Amount,
      transactionNo: query.vnp_TransactionNo,
      paidAt: now,
      now,
    });

    if (result.code === "NOT_FOUND") {
      return { RspCode: "01", Message: "Order not found" };
    }
    if (result.code === "ALREADY_PAID") {
      return { RspCode: "02", Message: "Order already confirmed" };
    }
    if (result.code === "INVALID_AMOUNT") {
      return { RspCode: "04", Message: "Invalid amount" };
    }
    if (result.code === "EXPIRED") {
      return { RspCode: "04", Message: "Order expired or cancelled" };
    }

    if (result.code === "SUCCESS") {
      if (result.kind === "CLINICAL") {
        const order = await this.repository.findClinicalOrderPaymentById(result.order.id);
        await this.notifyClinicalPayment(order, true);
        await this.recordClinicalPaymentAudit(order, "PAYMENT_SUCCESS", {
          provider: "VNPAY", source: "IPN", providerTransactionNo: query.vnp_TransactionNo || null,
        });
        return { RspCode: "00", Message: "Confirm Success" };
      }
      const invoice =
        typeof this.repository.findInvoiceById === "function"
          ? await this.repository.findInvoiceById(result.invoice.id)
          : await this.repository.findClinicInvoiceById(result.invoice.id);
      await this.notifyPayment(invoice, true);
      await this.recordPaymentAudit({
        invoice,
        action: "PAYMENT_SUCCESS",
        oldValue: { payment_status: "UNPAID" },
        newValue: {
          payment_status: invoice.payment_status,
          transaction_id: invoice.transaction_id,
          payment_date: invoice.payment_date,
        },
        metadata: {
          provider: "VNPAY",
          providerTransactionNo: query.vnp_TransactionNo || null,
          source: "IPN",
        },
      });
    }

    return { RspCode: "00", Message: "Confirm Success" };
  }

  extractTransactionDateFromTxnRef(txnRef, fallbackDate) {
    if (typeof txnRef === "string") {
      // createTxnRef format: <PREFIX><ID><YYYYMMDDHHmmss><6HEX>
      const match = txnRef.trim().match(/(\d{14})[0-9A-F]{6}$/i);
      if (match) {
        return match[1];
      }
    }
    return fallbackDate;
  }

  // Xử lý chuyển hướng người dùng trở lại hệ thống từ VNPAY
  async handleReturn(query, clientIp = "127.0.0.1", now = new Date()) {
    const config = this.getConfig();
    const isValid = verifyVnpaySignature(query, config.hashSecret);

    if (!isValid) {
      return `${config.frontendUrl}/payment/result?status=invalid`;
    }

    const txnRef = typeof query?.vnp_TxnRef === "string" ? query.vnp_TxnRef.trim() : "";
    if (
      !txnRef ||
      this.isMockIdentifier(txnRef) ||
      this.isMockIdentifier(query?.vnp_TransactionNo)
    ) {
      return `${config.frontendUrl}/payment/result?status=invalid`;
    }

    const invoice = await this.repository.findClinicInvoiceByTxnRef(txnRef);

    if (!invoice) {
      const order = await this.repository.findClinicalOrderPaymentByTxnRef(txnRef);
      if (!order) return `${config.frontendUrl}/payment/result?status=not_found`;
      if (query.vnp_ResponseCode !== "00") {
        await this.notifyClinicalPayment(order, false);
        return `${config.frontendUrl}/payment/result?status=failed&clinicalOrderId=${order.id}`;
      }
      await this.trySyncPaidOnReturn({
        kind: "CLINICAL",
        record: order,
        txnRef,
        query,
        clientIp,
        now,
      });
      return `${config.frontendUrl}/payment/result?clinicalOrderId=${order.id}`;
    }

    if (query.vnp_ResponseCode !== "00") {
      await this.notifyPayment(invoice, false);
      await this.recordPaymentAudit({
        invoice,
        action: "PAYMENT_FAILED",
        oldValue: { payment_status: invoice.payment_status },
        newValue: { payment_status: invoice.payment_status },
        metadata: {
          provider: "VNPAY",
          responseCode: query.vnp_ResponseCode,
          source: "RETURN",
        },
      });
      return `${config.frontendUrl}/payment/result?status=failed&invoiceId=${invoice.id}`;
    }

    await this.trySyncPaidOnReturn({
      kind: invoice.invoice_type === "MEDICINE_FEE" ? "MEDICINE" : "CLINIC",
      record: invoice,
      txnRef,
      query,
      clientIp,
      now,
    });

    return `${config.frontendUrl}/payment/result?invoiceId=${invoice.id}`;
  }

  // Tự động xác minh qua querydr (hoặc chữ ký HMAC hợp lệ từ Return trong dev/sandbox khi querydr chưa kịp ghi sổ)
  async trySyncPaidOnReturn({ kind, record, txnRef, query, clientIp, now = new Date() }) {
    if (!record || record.payment_status === "PAID" || record.payment_status === "REFUNDED") {
      return;
    }

    const config = this.getConfig();
    let confirmedAmount = null;
    let confirmedTransactionNo = null;
    let confirmSource = null;

    // 1. Ưu tiên gọi trực tiếp VNPAY querydr (Server-to-Server)
    try {
      const fallbackDate =
        kind === "CLINICAL"
          ? record.ordered_at || record.updated_at || now
          : record.created_at || record.updated_at || now;
      const transactionDate =
        (typeof query?.vnp_PayDate === "string" && /^\d{14}$/.test(query.vnp_PayDate)
          ? query.vnp_PayDate
          : null) || this.extractTransactionDateFromTxnRef(txnRef, fallbackDate);

      const payload = buildQueryDrPayload(config, {
        txnRef,
        transactionDate,
        ipAddress: this.cleanIp(clientIp),
        createDate: now,
        orderInfo: `Truy van giao dich ${txnRef}`,
      });
      const vnpayRes = await this.httpPost(config.apiUrl, payload);
      if (
        vnpayRes?.vnp_ResponseCode === "00" &&
        vnpayRes?.vnp_TransactionStatus === "00"
      ) {
        confirmedAmount =
          vnpayRes?.vnp_Amount != null
            ? Number(vnpayRes.vnp_Amount)
            : Math.round(
                Number(kind === "CLINICAL" ? record.payment_amount : record.amount) * 100,
              );
        confirmedTransactionNo =
          vnpayRes?.vnp_TransactionNo || query?.vnp_TransactionNo || null;
        confirmSource = "RETURN_QUERYDR";
      }
    } catch {
      // Bỏ qua lỗi mạng tạm thời của querydr để xét bước dự phòng hoặc polling tiếp theo
    }

    // 2. Trong môi trường Sandbox/Development (không có public IPN và Sandbox querydr đôi khi trễ vài giây):
    // nếu Return URL đã vượt qua verifyVnpaySignature (HMAC-SHA512), khớp cả vnp_ResponseCode=00,
    // vnp_TransactionStatus=00 và vnp_Amount, cho phép chốt PAID tức thì. Production vẫn bắt buộc IPN hoặc querydr.
    if (
      !confirmSource &&
      config.gatewayMode === "sandbox" &&
      config.environment !== "production" &&
      query?.vnp_ResponseCode === "00" &&
      query?.vnp_TransactionStatus === "00" &&
      query?.vnp_Amount != null
    ) {
      confirmedAmount = Number(query.vnp_Amount);
      confirmedTransactionNo = query.vnp_TransactionNo || null;
      confirmSource = "SANDBOX_SIGNED_RETURN";
    }

    if (!confirmSource || !Number.isFinite(confirmedAmount)) {
      return;
    }

    const syncResult = await this.repository.markPaidFromIpn({
      txnRef,
      amount: confirmedAmount,
      transactionNo: confirmedTransactionNo,
      paidAt: now,
      now,
    });

    if (syncResult.code !== "SUCCESS") {
      return;
    }

    if (kind === "CLINICAL") {
      const updatedOrder = await this.repository.findClinicalOrderPaymentById(record.id);
      await this.notifyClinicalPayment(updatedOrder, true);
      await this.recordClinicalPaymentAudit(updatedOrder, "PAYMENT_SUCCESS", {
        provider: "VNPAY",
        source: confirmSource,
        providerTransactionNo: confirmedTransactionNo,
      });
    } else {
      const updatedInvoice =
        typeof this.repository.findInvoiceById === "function"
          ? await this.repository.findInvoiceById(record.id)
          : await this.repository.findClinicInvoiceById(record.id);
      await this.notifyPayment(updatedInvoice, true);
      await this.recordPaymentAudit({
        invoice: updatedInvoice,
        action: "PAYMENT_SUCCESS",
        oldValue: { payment_status: "UNPAID" },
        newValue: {
          payment_status: updatedInvoice.payment_status,
          transaction_id: updatedInvoice.transaction_id,
          payment_date: updatedInvoice.payment_date,
        },
        metadata: {
          provider: "VNPAY",
          source: confirmSource,
          providerTransactionNo: confirmedTransactionNo,
        },
      });
    }
  }

  async notifyClinicalPayment(order, succeeded) {
    const patientId = order?.patient_profiles?.account_id;
    if (!patientId || !this.notifications) return;
    try {
      await this.notifications.notifyOnce(patientId, {
        title: succeeded ? "Thanh toán cận lâm sàng thành công" : "Thanh toán cận lâm sàng chưa thành công",
        content: `Phiếu ${order.booking_code || `#${order.id}`} ${succeeded ? "đã được thanh toán" : "chưa thanh toán thành công"}.`,
        link: "/patient/clinical",
        type: succeeded ? "PAYMENT_SUCCESS" : "PAYMENT_FAILED",
      });
    } catch (error) {
      console.error("[PaymentService] Could not notify clinical payment:", error);
    }
  }

  async recordClinicalPaymentAudit(order, action, metadata = {}, actorId = null) {
    if (!this.auditLogs || !order) return;
    await this.auditLogs.record({
      userId: actorId ?? order.patient_profiles?.account_id ?? null,
      action,
      resource: "PAYMENT",
      resourceId: order.id,
      oldValue: { payment_status: "UNPAID" },
      newValue: {
        payment_status: order.payment_status,
        transaction_id: order.transaction_id,
        payment_date: order.payment_date,
      },
      metadata: { clinicalOrderId: order.id, amount: Number(order.payment_amount || 0), ...metadata },
    });
  }

  normalizeSource(source) {
    const value = String(source || "").trim().toUpperCase();
    if (value === "CLINIC" || value === "MEDICINE" || value === "INVOICE") {
      return value;
    }
    if (value === "CLINICAL") return "CLINICAL";
    const error = new Error("Loại giao dịch không hợp lệ");
    error.statusCode = 400;
    throw error;
  }

  async loadTargetBySource(source, targetId) {
    const id = this.parseId(targetId);
    const normalized = this.normalizeSource(source);
    if (normalized === "CLINICAL") {
      const order = await this.repository.findClinicalOrderPaymentById(id);
      if (!order || order.payment_amount == null) {
        const error = new Error("Không tìm thấy giao dịch cận lâm sàng");
        error.statusCode = 404;
        throw error;
      }
      return { kind: "CLINICAL", record: order };
    }
    const invoice =
      typeof this.repository.findInvoiceById === "function"
        ? await this.repository.findInvoiceById(id)
        : await this.repository.findClinicInvoiceById(id);
    if (!invoice) {
      const error = new Error("Không tìm thấy hóa đơn");
      error.statusCode = 404;
      throw error;
    }
    return {
      kind: invoice.invoice_type === "MEDICINE_FEE" ? "MEDICINE" : "CLINIC",
      record: invoice,
    };
  }

  // Chủ động truy vấn trạng thái giao dịch từ VNPAY (querydr) khi IPN chậm hoặc bị rớt
  async queryTransaction(user, source, targetId, clientIp, now = new Date()) {
    const { kind, record } = await this.loadTargetBySource(source, targetId);
    const ownerAccountId =
      kind === "CLINICAL"
        ? record.patient_profiles?.account_id
        : record.appointments?.patient_profiles?.account_id;
    const isOwner = this.isSameAccountId(ownerAccountId, user?.id);

    if (user?.role?.name !== "Admin" && !(user?.role?.name === "Patient" && isOwner)) {
      const error = new Error("Bạn không có quyền truy vấn giao dịch này");
      error.statusCode = 403;
      throw error;
    }

    if (record.payment_status === "PAID" || record.payment_status === "REFUNDED") {
      return {
        synced: false,
        payment_status: record.payment_status,
        txn_ref: record.vnp_txn_ref || null,
        message: "Giao dịch đã ở trạng thái cuối",
      };
    }

    const txnRef = record.vnp_txn_ref;
    if (!txnRef || this.isMockIdentifier(txnRef)) {
      return {
        synced: false,
        is_mock: Boolean(txnRef && this.isMockIdentifier(txnRef)),
        payment_status: record.payment_status || "UNPAID",
        txn_ref: txnRef || null,
        message: txnRef
          ? "Giao dịch giả lập không hỗ trợ truy vấn VNPAY thật"
          : "Giao dịch chưa khởi tạo mã tham chiếu VNPAY",
      };
    }

    const config = this.getConfig();
    const fallbackDate =
      kind === "CLINICAL"
        ? record.ordered_at || record.updated_at || now
        : record.created_at || record.updated_at || now;
    const transactionDate = this.extractTransactionDateFromTxnRef(txnRef, fallbackDate);
    const payload = buildQueryDrPayload(config, {
      txnRef,
      transactionDate,
      ipAddress: this.cleanIp(clientIp),
      createDate: now,
      orderInfo: `Truy van giao dich ${txnRef}`,
    });

    const vnpayRes = await this.httpPost(config.apiUrl, payload);
    const isSuccess =
      vnpayRes?.vnp_ResponseCode === "00" &&
      vnpayRes?.vnp_TransactionStatus === "00";

    if (!isSuccess) {
      return {
        synced: false,
        payment_status: record.payment_status || "UNPAID",
        txn_ref: txnRef,
        vnpay: vnpayRes,
        message: vnpayRes?.vnp_Message || "Giao dịch chưa được VNPAY xác nhận thanh toán",
      };
    }

    const amount =
      vnpayRes?.vnp_Amount != null
        ? Number(vnpayRes.vnp_Amount)
        : Math.round(
            Number(kind === "CLINICAL" ? record.payment_amount : record.amount) * 100,
          );
    const syncResult = await this.repository.markPaidFromIpn({
      txnRef,
      amount,
      transactionNo: vnpayRes?.vnp_TransactionNo || null,
      paidAt: now,
      now,
    });

    if (syncResult.code === "SUCCESS") {
      if (kind === "CLINICAL") {
        const updatedOrder = await this.repository.findClinicalOrderPaymentById(record.id);
        await this.notifyClinicalPayment(updatedOrder, true);
        await this.recordClinicalPaymentAudit(
          updatedOrder,
          "PAYMENT_SUCCESS",
          {
            provider: "VNPAY",
            source: "QUERYDR",
            providerTransactionNo: vnpayRes?.vnp_TransactionNo || null,
          },
          user?.id,
        );
      } else {
        const updatedInvoice =
          typeof this.repository.findInvoiceById === "function"
            ? await this.repository.findInvoiceById(record.id)
            : await this.repository.findClinicInvoiceById(record.id);
        await this.notifyPayment(updatedInvoice, true);
        await this.recordPaymentAudit({
          invoice: updatedInvoice,
          action: "PAYMENT_SUCCESS",
          actorId: user?.id,
          oldValue: { payment_status: record.payment_status },
          newValue: {
            payment_status: updatedInvoice.payment_status,
            transaction_id: updatedInvoice.transaction_id,
            payment_date: updatedInvoice.payment_date,
          },
          metadata: {
            provider: "VNPAY",
            source: "QUERYDR",
            providerTransactionNo: vnpayRes?.vnp_TransactionNo || null,
          },
        });
      }
    }

    return {
      synced: syncResult.code === "SUCCESS" || syncResult.code === "ALREADY_PAID",
      payment_status:
        syncResult.code === "SUCCESS" || syncResult.code === "ALREADY_PAID"
          ? "PAID"
          : record.payment_status,
      txn_ref: txnRef,
      vnpay: vnpayRes,
      message:
        syncResult.code === "SUCCESS" || syncResult.code === "ALREADY_PAID"
          ? "Đã đồng bộ thanh toán thành công từ VNPAY"
          : syncResult.message || "Không thể đồng bộ giao dịch",
    };
  }

  // Xác nhận đã thu tiền mặt tại quầy (STAFF/Admin) - không áp dụng cho khám trực tuyến
  async confirmCashPayment(actorUser, source, targetId, now = new Date()) {
    const roleName = actorUser?.role?.name;
    if (roleName !== "Admin" && roleName !== "STAFF") {
      const error = new Error("Chỉ nhân viên tại quầy hoặc Admin mới được xác nhận thu tiền mặt");
      error.statusCode = 403;
      throw error;
    }

    const { kind, record } = await this.loadTargetBySource(source, targetId);

    if (kind === "CLINICAL") {
      if (roleName === "STAFF") {
        assertStaffClinicAccess(actorUser, record.clinic_id);
      }
      if (record.status === "CANCELLED") {
        const error = new Error("Không thể xác nhận thanh toán cho phiếu đã bị hủy");
        error.statusCode = 400;
        throw error;
      }
      if (record.payment_status === "PAID") {
        const error = new Error("Phiếu cận lâm sàng này đã được thanh toán");
        error.statusCode = 409;
        throw error;
      }
      if (record.payment_status === "REFUNDED") {
        const error = new Error("Phiếu cận lâm sàng này đã hoàn tiền");
        error.statusCode = 400;
        throw error;
      }

      const transactionId = `CASH-CLS-${record.id}-${now.getTime()}`;
      const updated = await this.repository.markClinicalOrderPaidCash(record.id, {
        transactionId,
        paidAt: now,
      });
      await this.notifyClinicalPayment(updated, true);
      await this.recordClinicalPaymentAudit(
        updated,
        "PAYMENT_SUCCESS",
        { provider: "CASH", source: "COUNTER", transactionId },
        actorUser.id,
      );
      return {
        success: true,
        source: "CLINICAL",
        id: updated.id,
        payment_method: "CASH",
        payment_status: "PAID",
        transaction_id: transactionId,
        payment_date: updated.payment_date,
      };
    }

    const appointment = record.appointments;
    if (roleName === "STAFF") {
      const clinicId = appointment?.schedules?.doctor_workplaces?.clinic_id;
      assertStaffClinicAccess(actorUser, clinicId);
    }

    if (
      kind === "CLINIC" &&
      (appointment?.consultation_type || appointment?.schedules?.consultation_type) === "ONLINE"
    ) {
      const error = new Error(
        "Lịch tư vấn trực tuyến không hỗ trợ thanh toán tại quầy",
      );
      error.statusCode = 400;
      throw error;
    }

    if (appointment?.status === "CANCELLED") {
      const error = new Error("Không thể xác nhận thanh toán cho lịch hẹn đã bị hủy");
      error.statusCode = 400;
      throw error;
    }
    if (record.payment_status === "PAID") {
      const error = new Error("Hóa đơn này đã được thanh toán");
      error.statusCode = 409;
      throw error;
    }
    if (record.payment_status === "REFUNDED") {
      const error = new Error("Hóa đơn này đã được hoàn tiền");
      error.statusCode = 400;
      throw error;
    }

    const transactionId = `CASH-${kind}-${record.id}-${now.getTime()}`;
    const updated = await this.repository.markInvoicePaidCash(record.id, {
      transactionId,
      paidAt: now,
      confirmPendingAppointment: kind === "CLINIC",
    });
    await this.notifyPayment(updated, true);
    await this.recordPaymentAudit({
      invoice: updated,
      action: "PAYMENT_SUCCESS",
      actorId: actorUser.id,
      oldValue: {
        payment_status: record.payment_status,
        payment_method: record.payment_method,
      },
      newValue: {
        payment_status: updated.payment_status,
        payment_method: updated.payment_method,
        transaction_id: updated.transaction_id,
        payment_date: updated.payment_date,
      },
      metadata: {
        provider: "CASH",
        source: "COUNTER",
        transactionId,
      },
    });
    return {
      success: true,
      source: kind,
      id: updated.id,
      payment_method: "CASH",
      payment_status: "PAID",
      transaction_id: transactionId,
      payment_date: updated.payment_date,
    };
  }

  // Hoàn tiền giao dịch (qua VNPAY Refund API hoặc Admin xác nhận hoàn tiền thủ công)
  async refundTransaction(
    adminUser,
    source,
    targetId,
    { reason, mode = "AUTO" } = {},
    clientIp,
    now = new Date(),
  ) {
    if (adminUser?.role?.name !== "Admin") {
      const error = new Error("Chỉ Admin mới có quyền thực hiện hoàn tiền");
      error.statusCode = 403;
      throw error;
    }

    const { kind, record } = await this.loadTargetBySource(source, targetId);
    if (record.payment_status !== "PAID") {
      const error = new Error("Chỉ có thể hoàn tiền cho giao dịch đã thanh toán (PAID)");
      error.statusCode = 400;
      throw error;
    }

    const amount = Number(
      kind === "CLINICAL" ? record.payment_amount : record.amount,
    );
    const isMockTx =
      this.isMockIdentifier(record.vnp_txn_ref) ||
      this.isMockIdentifier(record.transaction_id);
    const shouldCallVnpay =
      mode === "AUTO" &&
      record.payment_method === "VNPAY" &&
      !isMockTx &&
      Boolean(record.vnp_txn_ref);

    let vnpayRes = null;
    if (shouldCallVnpay) {
      const config = this.getConfig();
      const createBy =
        adminUser.email ||
        [adminUser.last_name, adminUser.first_name].filter(Boolean).join(" ") ||
        `admin_${adminUser.id}`;
      const payload = buildRefundPayload(config, {
        txnRef: record.vnp_txn_ref,
        amount,
        transactionType: "02",
        transactionDate: record.payment_date || record.created_at || now,
        transactionNo: record.transaction_id || "",
        createBy,
        ipAddress: this.cleanIp(clientIp),
        createDate: now,
        orderInfo: `Hoan tien ${record.vnp_txn_ref}: ${reason}`,
      });
      vnpayRes = await this.httpPost(config.apiUrl, payload);
      if (vnpayRes?.vnp_ResponseCode !== "00") {
        const error = new Error(
          `VNPAY từ chối hoàn tiền (mã ${vnpayRes?.vnp_ResponseCode || "N/A"}): ${vnpayRes?.vnp_Message || "Không thành công"}. Nếu dùng Sandbox chưa mở quyền Refund, vui lòng chọn xác nhận hoàn tiền thủ công.`,
        );
        error.statusCode = 502;
        error.vnpayResponse = vnpayRes;
        throw error;
      }
    }

    const updated =
      kind === "CLINICAL"
        ? await this.repository.markClinicalOrderRefunded(record.id, now)
        : await this.repository.markInvoiceRefunded(record.id, now);

    const patientAccountId =
      kind === "CLINICAL"
        ? updated.patient_profiles?.account_id
        : updated.appointments?.patient_profiles?.account_id;
    const refCode =
      kind === "CLINICAL"
        ? updated.booking_code || `#${updated.id}`
        : updated.appointments?.booking_code || `#${updated.id}`;

    if (patientAccountId && this.notifications) {
      try {
        await this.notifications.notifyOnce(patientAccountId, {
          title: "Giao dịch đã được hoàn tiền",
          content: `Khoản thanh toán ${amount.toLocaleString("vi-VN")} đ cho mã ${refCode} đã được hoàn tiền. Lý do: ${reason}`,
          link:
            kind === "CLINICAL"
              ? "/patient/clinical"
              : `/patient/appointments/${updated.appointment_id}`,
          type: "PAYMENT_REFUNDED",
        });
      } catch (err) {
        console.error("[PaymentService] Không thể gửi thông báo hoàn tiền:", err);
      }
    }

    if (kind === "CLINICAL") {
      await this.recordClinicalPaymentAudit(
        updated,
        "REFUND",
        {
          reason,
          mode: shouldCallVnpay ? "VNPAY_API" : "MANUAL",
          vnpayResponseCode: vnpayRes?.vnp_ResponseCode || null,
        },
        adminUser.id,
      );
    } else {
      await this.recordPaymentAudit({
        invoice: updated,
        action: "REFUND",
        actorId: adminUser.id,
        oldValue: { payment_status: "PAID" },
        newValue: { payment_status: updated.payment_status },
        metadata: {
          reason,
          mode: shouldCallVnpay ? "VNPAY_API" : "MANUAL",
          vnpayResponseCode: vnpayRes?.vnp_ResponseCode || null,
        },
      });
    }

    return {
      success: true,
      mode: shouldCallVnpay ? "VNPAY_API" : "MANUAL",
      payment_status: "REFUNDED",
      vnpay: vnpayRes,
    };
  }
}

export { PaymentService };
export default new PaymentService();
