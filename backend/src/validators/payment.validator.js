import { z } from "zod";

const dateField = z
  .string()
  .trim()
  .regex(/^\d{4}-\d{2}-\d{2}$/, "Ngày phải có định dạng YYYY-MM-DD");

export const listPaymentsQuerySchema = z.object({
  page: z.coerce.number().int().min(1).default(1),
  limit: z.coerce.number().int().min(1).max(100).default(20),
  type: z.enum(["ALL", "CLINIC", "CLINICAL"]).default("ALL"),
  status: z.enum(["ALL", "UNPAID", "PAID", "REFUNDED", "EXPIRED"]).default("ALL"),
  search: z.string().trim().max(100).optional(),
  dateFrom: dateField.optional(),
  dateTo: dateField.optional(),
});
