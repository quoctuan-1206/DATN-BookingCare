import paymentService from "../services/payment.service.js";
import {
  assertNoPaymentStateOverride,
  listPaymentsQuerySchema,
} from "../validators/payment.validator.js";

class PaymentController {
  // Tạo link thanh toán VNPAY (POST /api/payments/vnpay/:invoiceId/create)
  async createPaymentUrl(req, res, next) {
    try {
      assertNoPaymentStateOverride(req);
      const clientIp = req.ip || req.connection?.remoteAddress;
      const data = await paymentService.createPaymentUrl(
        req.user,
        req.params.invoiceId,
        clientIp,
      );

      return res.status(200).json({
        success: true,
        message: "Tạo link thanh toán thành công",
        data,
      });
    } catch (error) {
      next(error);
    }
  }

  // Tra cứu trạng thái thanh toán (GET /api/payments/:invoiceId/status)
  async getPaymentStatus(req, res, next) {
    try {
      const data = await paymentService.getPaymentStatus(
        req.user,
        req.params.invoiceId,
      );

      return res.status(200).json({
        success: true,
        message: "Lấy trạng thái thanh toán thành công",
        data,
      });
    } catch (error) {
      next(error);
    }
  }

  async createClinicalPaymentUrl(req, res, next) {
    try {
      assertNoPaymentStateOverride(req);
      const data = await paymentService.createClinicalPaymentUrl(req.user, req.params.orderId, req.ip || req.connection?.remoteAddress);
      return res.status(200).json({ success: true, data });
    } catch (error) { next(error); }
  }

  async getClinicalPaymentStatus(req, res, next) {
    try {
      const data = await paymentService.getClinicalPaymentStatus(req.user, req.params.orderId);
      return res.status(200).json({ success: true, data });
    } catch (error) { next(error); }
  }

  async mockCompleteClinicalPayment(req, res, next) {
    try {
      assertNoPaymentStateOverride(req);
      const data = await paymentService.mockCompleteClinicalPayment(req.user, req.params.orderId);
      return res.status(200).json({ success: true, data });
    } catch (error) { next(error); }
  }

  async mockFailClinicalPayment(req, res, next) {
    try {
      assertNoPaymentStateOverride(req);
      const data = await paymentService.mockFailClinicalPayment(req.user, req.params.orderId);
      return res.status(200).json({ success: true, data });
    } catch (error) { next(error); }
  }

  // Danh sách giao dịch thanh toán cho Admin (GET /api/payments)
  async getTransactions(req, res, next) {
    try {
      const query = listPaymentsQuerySchema.parse(req.query);
      const result = await paymentService.listTransactions(query);

      return res.status(200).json({
        success: true,
        message: "Lấy danh sách giao dịch thanh toán thành công",
        pagination: result.pagination,
        data: result.data,
      });
    } catch (error) {
      next(error);
    }
  }

  // Nhận thông báo giao dịch IPN từ VNPAY (GET /api/payments/vnpay/ipn)
  async handleIpn(req, res) {
    try {
      const response = await paymentService.handleIpn(req.query);
      return res.status(200).json(response);
    } catch (error) {
      console.error("[PaymentController] Lỗi xử lý IPN:", error);
      return res.status(200).json({
        RspCode: "99",
        Message: "Unknown error",
      });
    }
  }

  // Điều hướng người dùng sau khi thanh toán VNPAY (GET /api/payments/vnpay/return)
  async handleReturn(req, res) {
    try {
      const redirectUrl = await paymentService.handleReturn(req.query);
      return res.redirect(redirectUrl);
    } catch (error) {
      console.error("[PaymentController] Lỗi xử lý return URL:", error);
      const frontendUrl = (process.env.FRONTEND_URL || "http://localhost:5173")
        .split(",")[0].trim().replace(/\/$/, "");
      return res.redirect(`${frontendUrl}/payment/result?status=error`);
    }
  }

  // Giả lập hoàn tất thanh toán (POST /api/payments/mock-complete/:invoiceId)
  async mockCompletePayment(req, res, next) {
    try {
      assertNoPaymentStateOverride(req);
      const data = await paymentService.mockCompletePayment(
        req.user,
        req.params.invoiceId,
      );

      return res.status(200).json({
        success: true,
        message: "Xác nhận thanh toán giả lập thành công",
        data,
      });
    } catch (error) {
      next(error);
    }
  }

  async mockFailPayment(req, res, next) {
    try {
      assertNoPaymentStateOverride(req);
      const data = await paymentService.mockFailPayment(
        req.user,
        req.params.invoiceId,
      );
      return res.status(200).json({
        success: true,
        message: "Đã ghi nhận thanh toán thất bại",
        data,
      });
    } catch (error) {
      next(error);
    }
  }
}

export default new PaymentController();
