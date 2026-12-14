import prescriptionService from "../services/prescription.service.js";
import {
  createPrescriptionSchema,
  updatePrescriptionSchema,
  voidPrescriptionSchema,
  createPrescriptionVersionSchema,
  reissuePrescriptionSchema,
} from "../validators/prescription.validator.js";

class PrescriptionController {
  async getById(req, res, next) {
    try {
      const data = await prescriptionService.getById(req.user, req.params.id);
      return res.status(200).json({
        success: true,
        message: "Lấy chi tiết đơn thuốc thành công",
        data,
      });
    } catch (error) {
      next(error);
    }
  }

  async getByMedicalRecordId(req, res, next) {
    try {
      const data = await prescriptionService.getByMedicalRecordId(
        req.user,
        req.params.medicalRecordId,
      );
      return res.status(200).json({
        success: true,
        message: "Lấy đơn thuốc theo bệnh án thành công",
        data,
      });
    } catch (error) {
      next(error);
    }
  }

  async create(req, res, next) {
    try {
      const validated = createPrescriptionSchema.parse(req.body);
      const data = await prescriptionService.create(req.user, validated);
      return res.status(201).json({
        success: true,
        message: "Kê đơn thuốc thành công",
        data,
      });
    } catch (error) {
      next(error);
    }
  }

  async update(req, res, next) {
    try {
      const validated = updatePrescriptionSchema.parse(req.body);
      const data = await prescriptionService.update(
        req.user,
        req.params.id,
        validated,
      );
      return res.status(200).json({
        success: true,
        message: "Cập nhật đơn thuốc thành công",
        data,
      });
    } catch (error) {
      next(error);
    }
  }

  async issue(req, res, next) {
    try {
      const data = await prescriptionService.issue(
        req.user,
        req.params.id,
      );
      return res.status(200).json({
        success: true,
        message: "Phát hành đơn thuốc thành công",
        data,
      });
    } catch (error) {
      next(error);
    }
  }

  async voidPrescription(req, res, next) {
    try {
      const validated = voidPrescriptionSchema.parse(req.body);
      const data = await prescriptionService.voidPrescription(
        req.user,
        req.params.id,
        validated.reason,
      );
      return res.status(200).json({
        success: true,
        message: "Hủy đơn thuốc thành công",
        data,
      });
    } catch (error) {
      next(error);
    }
  }

  async createVersion(req, res, next) {
    try {
      const validated = createPrescriptionVersionSchema.parse(req.body);
      const data = await prescriptionService.createVersion(
        req.user,
        req.params.id,
        validated,
      );
      return res.status(201).json({
        success: true,
        message: "Tạo phiên bản mới của đơn thuốc thành công",
        data,
      });
    } catch (error) {
      next(error);
    }
  }

  async reissue(req, res, next) {
    try {
      const validated = reissuePrescriptionSchema.parse(req.body);
      const data = await prescriptionService.reissue(
        req.user,
        req.params.id,
        validated.reason,
      );
      return res.status(201).json({
        success: true,
        message: "Hủy và tạo đơn thuốc thay thế thành công",
        data,
      });
    } catch (error) {
      next(error);
    }
  }

  async getVersions(req, res, next) {
    try {
      const data = await prescriptionService.getVersions(
        req.user,
        req.params.id,
      );
      return res.status(200).json({
        success: true,
        message: "Lấy lịch sử phiên bản đơn thuốc thành công",
        data,
      });
    } catch (error) {
      next(error);
    }
  }
}

export default new PrescriptionController();
