import { z } from "zod";

export const updateSettingsSchema = z.object({
  site_name: z
    .string()
    .trim()
    .min(1, "Tên hệ thống không được để trống")
    .max(150, "Tên hệ thống tối đa 150 ký tự"),
  support_email: z.preprocess(
    (value) => (typeof value === "string" ? value.trim() : value),
    z
      .union([
        z.literal(""),
        z.string().email("Email hỗ trợ không hợp lệ").max(150, "Email tối đa 150 ký tự"),
      ])
      .optional(),
  ),
  hotline: z.string().trim().max(50, "Hotline tối đa 50 ký tự").optional(),
  address: z.string().trim().max(500, "Địa chỉ tối đa 500 ký tự").optional(),
});
