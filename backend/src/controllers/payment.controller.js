import paymentService from "../services/payment.service.js";
import {
  assertNoPaymentStateOverride,
  listPaymentsQuerySchema,
  refundPaymentBodySchema,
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

  // Xuất file CSV đối soát thanh toán cho Admin (GET /api/payments/export)
  async exportTransactionsCsv(req, res, next) {
    try {
      const query = listPaymentsQuerySchema.parse(req.query);
      const csv = await paymentService.exportTransactionsCsv(query);
      const filename = `payments-reconciliation-${new Date().toISOString().slice(0, 10)}.csv`;
      res.setHeader("Content-Type", "text/csv; charset=utf-8");
      res.setHeader("Content-Disposition", `attachment; filename="${filename}"`);
      return res.status(200).send(csv);
    } catch (error) {
      next(error);
    }
  }

  // Tạo link thanh toán đơn thuốc VNPAY (POST /api/payments/medicine/:prescriptionId/create)
  async createMedicinePaymentUrl(req, res, next) {
    try {
      assertNoPaymentStateOverride(req);
      const data = await paymentService.createMedicinePaymentUrl(
        req.user,
        req.params.prescriptionId,
        req.ip || req.connection?.remoteAddress,
      );
      return res.status(200).json({
        success: true,
        message: "Tạo link thanh toán đơn thuốc thành công",
        data,
      });
    } catch (error) {
      next(error);
    }
  }

  // Chọn thanh toán tiền thuốc tại quầy (POST /api/payments/medicine/:prescriptionId/cash)
  async selectMedicineCashPayment(req, res, next) {
    try {
      const data = await paymentService.selectMedicineCashPayment(
        req.user,
        req.params.prescriptionId,
      );
      return res.status(200).json({
        success: true,
        message: "Đã chọn thanh toán đơn thuốc tại quầy",
        data,
      });
    } catch (error) {
      next(error);
    }
  }

  // Tra cứu trạng thái thanh toán đơn thuốc (GET /api/payments/medicine/:prescriptionId/status)
  async getMedicinePaymentStatus(req, res, next) {
    try {
      const data = await paymentService.getMedicinePaymentStatus(
        req.user,
        req.params.prescriptionId,
      );
      return res.status(200).json({
        success: true,
        data,
      });
    } catch (error) {
      next(error);
    }
  }

  // Truy vấn trạng thái giao dịch chủ động qua VNPAY querydr (POST /api/payments/query/:source/:id)
  async queryTransaction(req, res, next) {
    try {
      assertNoPaymentStateOverride(req);
      const data = await paymentService.queryTransaction(
        req.user,
        req.params.source,
        req.params.id,
        req.ip || req.connection?.remoteAddress,
      );
      return res.status(200).json({
        success: true,
        message: data.message,
        data,
      });
    } catch (error) {
      next(error);
    }
  }

  // Xác nhận thu tiền mặt tại quầy (POST /api/payments/cash/:source/:id/confirm)
  async confirmCashPayment(req, res, next) {
    try {
      const data = await paymentService.confirmCashPayment(
        req.user,
        req.params.source,
        req.params.id,
      );
      return res.status(200).json({
        success: true,
        message: "Đã xác nhận thanh toán tại quầy thành công",
        data,
      });
    } catch (error) {
      next(error);
    }
  }

  // Hoàn tiền giao dịch (POST /api/payments/refund/:source/:id)
  async refundTransaction(req, res, next) {
    try {
      const body = refundPaymentBodySchema.parse(req.body || {});
      const data = await paymentService.refundTransaction(
        req.user,
        req.params.source,
        req.params.id,
        body,
        req.ip || req.connection?.remoteAddress,
      );
      return res.status(200).json({
        success: true,
        message:
          data.mode === "VNPAY_API"
            ? "Đã hoàn tiền qua cổng VNPAY thành công"
            : "Đã xác nhận hoàn tiền thành công",
        data,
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
      const clientIp = req.ip || req.connection?.remoteAddress;
      const redirectUrl = await paymentService.handleReturn(req.query, clientIp);
      return res.redirect(redirectUrl);
    } catch (error) {
      console.error("[PaymentController] Lỗi xử lý return URL:", error);
      const frontendUrl = (process.env.FRONTEND_URL || "http://localhost:5173")
        .split(",")[0].trim().replace(/\/$/, "");
      return res.redirect(`${frontendUrl}/payment/result?status=error`);
    }
  }
}

export default new PaymentController();
