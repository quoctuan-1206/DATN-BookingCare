import { Router } from "express";
import medicalController from "../controllers/medical.controller.js";
import { verifyAccessTokenMiddleware } from "../../../middlewares/auth.middleware.js";
import { authorize } from "../../../middlewares/role.middleware.js";
import { preventSensitiveCaching } from "../../../middlewares/security.middleware.js";
import { createMedicalRateLimiter } from "../middlewares/medical-rate-limit.middleware.js";

export function createMedicalRouter({
  controller = medicalController,
  authMiddleware = verifyAccessTokenMiddleware,
  rateLimiter = createMedicalRateLimiter(),
} = {}) {
  const router = Router();

  // Public health probe (exposes no secrets, URLs, or internal stack traces).
  router.get("/health", preventSensitiveCaching, controller.health);

  // All conversational and history endpoints require verified authentication.
  router.use(
    authMiddleware,
    authorize("Patient", "Doctor", "STAFF", "Admin"),
    preventSensitiveCaching,
  );

  router.post("/chat", rateLimiter, controller.chat);
  router.get("/conversations", controller.listConversations);
  router.get("/conversations/:id", controller.getConversation);
  router.delete("/conversations/:id", controller.deleteConversation);

  return router;
}

export default createMedicalRouter();
