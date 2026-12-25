import fs from "node:fs/promises";
import {
  isSupabaseStorageEnabled,
  uploadPublicImage,
} from "../services/storage.service.js";

class UploadController {
  // Tải ảnh lên máy chủ (POST /api/upload)
  async uploadImage(req, res, next) {
    try {
      if (!req.file) {
        return res.status(400).json({
          success: false,
          message: "Vui lòng chọn ảnh để tải lên",
        });
      }

      if (isSupabaseStorageEnabled()) {
        const buffer = await fs.readFile(req.file.path);
        const publicUrl = await uploadPublicImage({
          buffer,
          filename: req.file.filename,
          contentType: req.file.mimetype,
        });
        await fs.unlink(req.file.path).catch(() => {});

        return res.status(201).json({
          success: true,
          message: "Tải ảnh thành công",
          data: {
            url: publicUrl,
            filename: req.file.filename,
            storage: "supabase",
          },
        });
      }

      return res.status(201).json({
        success: true,
        message: "Tải ảnh thành công",
        data: {
          url: `/uploads/${req.file.filename}`,
          filename: req.file.filename,
          storage: "local",
        },
      });
    } catch (error) {
      if (req.file?.path) {
        await fs.unlink(req.file.path).catch(() => {});
      }
      next(error);
    }
  }
}

export default new UploadController();
