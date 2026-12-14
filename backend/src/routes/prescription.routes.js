import { Router } from "express";
import prescriptionController from "../controllers/prescription.controller.js";
import { verifyAccessTokenMiddleware } from "../middlewares/auth.middleware.js";
import { authorize } from "../middlewares/role.middleware.js";
import { preventSensitiveCaching } from "../middlewares/security.middleware.js";

const router = Router();

router.use(
  verifyAccessTokenMiddleware,
  authorize("Patient", "Doctor", "Admin"),
  preventSensitiveCaching,
);

router.get("/by-medical-record/:medicalRecordId", prescriptionController.getByMedicalRecordId);

router.get("/:id/versions", prescriptionController.getVersions);

router.get("/:id", prescriptionController.getById);

router.post("/", authorize("Doctor"), prescriptionController.create);

router.put("/:id", authorize("Doctor"), prescriptionController.update);

router.post("/:id/issue", authorize("Doctor"), prescriptionController.issue);

router.post(
  "/:id/void",
  authorize("Doctor"),
  prescriptionController.voidPrescription,
);

router.post(
  "/:id/versions",
  authorize("Doctor"),
  prescriptionController.createVersion,
);

router.post(
  "/:id/reissue",
  authorize("Doctor"),
  prescriptionController.reissue,
);

export default router;
