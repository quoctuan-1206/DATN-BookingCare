import express from "express";
import cors from "cors";
import cookieParser from "cookie-parser";
import path from "path";
import { fileURLToPath } from "url";
import { ZodError } from "zod";
import doctorRoutes from "./routes/doctor.routes.js";
import authRoutes from "./routes/auth.routes.js";
import clinicRoutes from "./routes/clinic.routes.js";
import specialtyRoutes from "./routes/specialty.routes.js";
import userRoutes from "./routes/user.routes.js";
import articleRoutes from "./routes/article.routes.js";
import scheduleRoutes from "./routes/schedule.routes.js";
import patientProfileRoutes from "./routes/patient-profile.routes.js";
import appointmentRoutes from "./routes/appointment.routes.js";
import medicalRecordRoutes from "./routes/medical-record.routes.js";
import notificationRoutes from "./routes/notification.routes.js";
import settingsRoutes from "./routes/settings.routes.js";
import uploadRoutes from "./routes/upload.routes.js";
import reviewRoutes from "./routes/review.routes.js";
import medicineRoutes from "./routes/medicine.routes.js";
import prescriptionRoutes from "./routes/prescription.routes.js";
import labRoutes from "./routes/lab.routes.js";
import clinicalRoutes from "./routes/clinical.routes.js";
import healthRecordRoutes from "./routes/health-record.routes.js";
import paymentRoutes from "./routes/payment.routes.js";
import auditLogRoutes from "./routes/audit-log.routes.js";
import inventoryRoutes from "./routes/inventory.routes.js";
import consultationRoutes from "./routes/consultation.routes.js";
import aiRoutes from "./routes/ai.routes.js";
import medicalRoutes from "./routes/medical.routes.js";
import { requestContextMiddleware } from "./context/request-context.js";
import { applySecurityHeaders, hardenStaticUploads } from "./middlewares/security.middleware.js";

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const app = express();

app.disable("x-powered-by");
app.use(applySecurityHeaders);

// Chỉ tin số proxy hop do operator cấu hình; không đọc X-Forwarded-For trực tiếp.
const trustProxyHops = Number(process.env.TRUST_PROXY_HOPS || 0);
if (Number.isInteger(trustProxyHops) && trustProxyHops > 0) {
  app.set("trust proxy", trustProxyHops);
}

app.use(requestContextMiddleware);
const allowedOrigins = (process.env.FRONTEND_URL || "http://localhost:5173")
  .split(",")
  .map((origin) => origin.trim())
  .filter(Boolean);
app.use(cors({
  origin: (origin, callback) => callback(null, !origin || allowedOrigins.includes(origin)),
  credentials: true,
}));
app.use(express.json({ limit: "1mb" }));
app.use(cookieParser());

// Ảnh đã tải lên
app.use("/uploads", hardenStaticUploads, express.static(path.resolve(__dirname, "../uploads")));

// Route kiểm tra hệ thống
app.get("/", (req, res) => {
  res.json({
    success: true,
    message: "Hệ thống MediUTE API đang hoạt động",
  });
});

// Auth
app.use("/api/auth", authRoutes);
app.use("/api/ai", aiRoutes);
app.use("/api/medical", medicalRoutes);

// Đăng ký router quản lý Bác sĩ
app.use("/api/doctors", doctorRoutes);

// Đăng ký router quản lý Phòng khám
app.use("/api/clinics", clinicRoutes);

// Đăng ký router quản lý Chuyên khoa
app.use("/api/specialties", specialtyRoutes);

// Đăng ký router quản lý Người dùng (Admin)
app.use("/api/users", userRoutes);

// Đăng ký router quản lý Bài viết
app.use("/api/articles", articleRoutes);

// Đăng ký router quản lý Lịch khám
app.use("/api/schedules", scheduleRoutes);

// Hồ sơ bệnh nhân (Patient)
app.use("/api/patient-profiles", patientProfileRoutes);

// Lịch hẹn (Appointment)
app.use("/api/appointments", appointmentRoutes);
app.use("/api/consultations", consultationRoutes);

// Bệnh án (Medical records)
app.use("/api/medical-records", medicalRecordRoutes);

// Thông báo
app.use("/api/notifications", notificationRoutes);

// Cấu hình hệ thống
app.use("/api/settings", settingsRoutes);

// Tải ảnh
app.use("/api/upload", uploadRoutes);

// Đánh giá
app.use("/api/reviews", reviewRoutes);

// Thuốc & đơn thuốc
app.use("/api/medicines", medicineRoutes);
app.use("/api/inventory", inventoryRoutes);
app.use("/api/prescriptions", prescriptionRoutes);

// Xét nghiệm (Doctor chỉ định/xem; STAFF thực hiện/nhập kết quả)
app.use("/api/labs", labRoutes);

// Cận lâm sàng dùng chung lõi dữ liệu với Xét nghiệm.
app.use("/api/clinical", clinicalRoutes);
app.use("/api/health-records", healthRecordRoutes);

// Thanh toán VNPAY (Khám bệnh)
app.use("/api/payments", paymentRoutes);
app.use("/api/admin/audit-logs", auditLogRoutes);

// Middleware bắt lỗi chung toàn hệ thống
export function globalErrorHandler(err, req, res, _next) {
  console.error("Lỗi API:", err);

  if (err?.name === "MulterError") {
    const message =
      err.code === "LIMIT_FILE_SIZE"
        ? err.field === "result_file"
          ? "File kết quả tối đa 10MB"
          : err.field === "attachment"
            ? "File cận lâm sàng tối đa 25MB"
            : "Ảnh tối đa 5MB"
        : err.message || "Không tải được ảnh";
    return res.status(400).json({
      success: false,
      message,
    });
  }

  if (err instanceof ZodError) {
    return res.status(400).json({
      success: false,
      message: "Dữ liệu không hợp lệ",
      errors: err.issues.map((e) => ({
        field: e.path.join("."),
        message: e.message,
      })),
    });
  }

  const statusCode = Number.isInteger(err?.statusCode) && err.statusCode >= 400 && err.statusCode < 600
    ? err.statusCode
    : 500;
  const message = statusCode >= 500 ? "Lỗi máy chủ" : err?.message || "Yêu cầu không hợp lệ";
  return res.status(statusCode).json({
    success: false,
    message,
  });
}

app.use(globalErrorHandler);

export default app;
