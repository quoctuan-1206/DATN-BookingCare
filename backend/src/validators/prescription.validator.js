import { z } from "zod";

const prescriptionItemSchema = z.object({
  medicine_id: z.coerce.number().int().positive(),
  quantity: z.coerce.number().int().positive(),
  dosage: z.string().optional().nullable(),
  instruction: z.string().optional().nullable(),
});

const prescriptionItems = z.array(prescriptionItemSchema);

export const createPrescriptionSchema = z.object({
  medical_record_id: z.coerce.number().int().positive(),
  note: z.string().optional().nullable(),
  late_entry_reason: z.string().max(2000).optional().nullable(),
  items: prescriptionItems.default([]),
});

export const updatePrescriptionSchema = z.object({
  note: z.string().optional().nullable(),
  items: prescriptionItems.optional(),
});

export const voidPrescriptionSchema = z.object({
  reason: z.string().trim().min(1, "Vui lòng nhập lý do hủy đơn thuốc").max(1000),
});

export const createPrescriptionVersionSchema = z.object({
  reason: z
    .string()
    .trim()
    .min(1, "Vui lòng nhập lý do tạo phiên bản mới")
    .max(1000),
});

export const reissuePrescriptionSchema = z.object({
  reason: z
    .string()
    .trim()
    .min(1, "Vui lòng nhập lý do hủy và tạo đơn thay thế")
    .max(1000),
});
