import { Router } from "express";
import settingsController from "../controllers/settings.controller.js";
import { verifyAccessTokenMiddleware } from "../middlewares/auth.middleware.js";
import { authorize } from "../middlewares/role.middleware.js";

const router = Router();

// GET /api/settings - thông tin chung công khai cho các trang người dùng
router.get("/", settingsController.get);

// PUT /api/settings - chỉ Admin được cập nhật cấu hình
router.put(
  "/",
  verifyAccessTokenMiddleware,
  authorize("Admin"),
  settingsController.update,
);

export default router;
