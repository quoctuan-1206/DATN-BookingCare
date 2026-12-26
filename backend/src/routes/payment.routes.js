import { Router } from "express";
import paymentController from "../controllers/payment.controller.js";
import { verifyAccessTokenMiddleware } from "../middlewares/auth.middleware.js";
import { authorize } from "../middlewares/role.middleware.js";

const router = Router();

// 1. Các endpoint public tiếp nhận callback từ cổng thanh toán VNPAY
router.get("/vnpay/ipn", paymentController.handleIpn);
router.get("/vnpay/return", paymentController.handleReturn);

// 2. Danh sách & xuất CSV đối soát giao dịch thanh toán (Admin)
router.get(
  "/",
  verifyAccessTokenMiddleware,
  authorize("Admin"),
  paymentController.getTransactions,
);

router.get(
  "/export",
  verifyAccessTokenMiddleware,
  authorize("Admin"),
  paymentController.exportTransactionsCsv,
);

// 3. Các endpoint yêu cầu xác thực người dùng
// POST /api/payments/vnpay/:invoiceId/create - Bệnh nhân tạo link thanh toán
router.post(
  "/vnpay/:invoiceId/create",
  verifyAccessTokenMiddleware,
  authorize("Patient"),
  paymentController.createPaymentUrl,
);

router.post(
  "/clinical/:orderId/create",
  verifyAccessTokenMiddleware,
  authorize("Patient"),
  paymentController.createClinicalPaymentUrl,
);

router.get(
  "/clinical/:orderId/status",
  verifyAccessTokenMiddleware,
  authorize("Patient", "Admin"),
  paymentController.getClinicalPaymentStatus,
);

router.post(
  "/medicine/:prescriptionId/create",
  verifyAccessTokenMiddleware,
  authorize("Patient"),
  paymentController.createMedicinePaymentUrl,
);

router.post(
  "/medicine/:prescriptionId/cash",
  verifyAccessTokenMiddleware,
  authorize("Patient"),
  paymentController.selectMedicineCashPayment,
);

router.get(
  "/medicine/:prescriptionId/status",
  verifyAccessTokenMiddleware,
  authorize("Patient", "Admin"),
  paymentController.getMedicinePaymentStatus,
);

router.post(
  "/query/:source/:id",
  verifyAccessTokenMiddleware,
  authorize("Patient", "Admin"),
  paymentController.queryTransaction,
);

router.post(
  "/cash/:source/:id/confirm",
  verifyAccessTokenMiddleware,
  authorize("STAFF", "Admin"),
  paymentController.confirmCashPayment,
);

router.post(
  "/refund/:source/:id",
  verifyAccessTokenMiddleware,
  authorize("Admin"),
  paymentController.refundTransaction,
);

// GET /api/payments/:invoiceId/status - Kiểm tra trạng thái thanh toán hóa đơn
router.get(
  "/:invoiceId/status",
  verifyAccessTokenMiddleware,
  authorize("Patient", "Admin"),
  paymentController.getPaymentStatus,
);

export default router;
