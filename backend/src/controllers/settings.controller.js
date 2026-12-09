import settingsService from "../services/settings.service.js";
import { updateSettingsSchema } from "../validators/settings.validator.js";

class SettingsController {
  async get(req, res, next) {
    try {
      const data = await settingsService.getSettings();
      return res.status(200).json({
        success: true,
        message: "Lấy cài đặt hệ thống thành công",
        data,
      });
    } catch (error) {
      next(error);
    }
  }

  async update(req, res, next) {
    try {
      const payload = updateSettingsSchema.parse(req.body);
      const data = await settingsService.updateSettings(payload);
      return res.status(200).json({
        success: true,
        message: "Cập nhật cài đặt hệ thống thành công",
        data,
      });
    } catch (error) {
      next(error);
    }
  }
}

export default new SettingsController();
