import { z } from "zod";

const dateField = z
  .string()
  .trim()
  .regex(/^\d{4}-\d{2}-\d{2}$/, "Ngày phải có định dạng YYYY-MM-DD");

export const listPaymentsQuerySchema = z.object({
  page: z.coerce.number().int().min(1).default(1),
  limit: z.coerce.number().int().min(1).max(100).default(20),
  type: z.enum(["ALL", "CLINIC", "CLINICAL", "MEDICINE"]).default("ALL"),
  status: z.enum(["ALL", "UNPAID", "PAID", "REFUNDED", "EXPIRED"]).default("ALL"),
  search: z.string().trim().max(100).optional(),
  dateFrom: dateField.optional(),
  dateTo: dateField.optional(),
});

export const refundPaymentBodySchema = z.object({
  reason: z
    .string()
    .trim()
    .min(3, "Vui lòng nhập lý do hoàn tiền (tối thiểu 3 ký tự)")
    .max(500, "Lý do hoàn tiền không được vượt quá 500 ký tự"),
  mode: z.enum(["AUTO", "MANUAL"]).default("AUTO"),
});

const FORBIDDEN_PAYMENT_OVERRIDE_KEYS = new Set([
  "payment_status",
  "paymentStatus",
  "status",
  "paid",
  "is_paid",
  "isPaid",
  "amount",
  "payment_amount",
  "paymentAmount",
  "payment_method",
  "paymentMethod",
  "transaction_id",
  "transactionId",
  "payment_date",
  "paymentDate",
  "vnp_txn_ref",
  "txn_ref",
  "txnRef",
  "isMock",
  "is_mock",
  "mock",
  "vnp_ResponseCode",
  "vnp_TransactionStatus",
  "vnp_SecureHash",
]);

export const emptyPaymentMutationBodySchema = z.object({}).strict();

export function assertNoPaymentStateOverride(req) {
  if (req?.body !== undefined && req?.body !== null) {
    emptyPaymentMutationBodySchema.parse(req.body);
  }
  if (req?.query && typeof req.query === "object") {
    for (const key of Object.keys(req.query)) {
      if (FORBIDDEN_PAYMENT_OVERRIDE_KEYS.has(key)) {
        const error = new Error(
          "Không được phép truyền hoặc ghi đè trạng thái thanh toán qua request",
        );
        error.statusCode = 400;
        throw error;
      }
    }
  }
}
