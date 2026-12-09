import defaultSettingsRepository from "../repositories/settings.repository.js";

export const SETTINGS_DEFAULTS = Object.freeze({
  site_name: "MediUTE",
  support_email: "support@mediute.vn",
  hotline: "1900 1234",
  address: "TP. Hồ Chí Minh, Việt Nam",
});

function normalizeOptional(value) {
  if (typeof value !== "string") return null;
  const trimmed = value.trim();
  return trimmed || null;
}

function mapSettings(row) {
  if (!row) return { ...SETTINGS_DEFAULTS, updated_at: null };
  return {
    site_name: row.site_name,
    support_email: row.support_email ?? null,
    hotline: row.hotline ?? null,
    address: row.address ?? null,
    updated_at: row.updated_at ?? null,
  };
}

export class SettingsService {
  constructor({ repository = defaultSettingsRepository } = {}) {
    this.repository = repository;
  }

  async getSettings() {
    const row = await this.repository.get();
    return mapSettings(row);
  }

  async updateSettings(payload = {}) {
    const data = {
      site_name: String(payload.site_name || "").trim(),
      support_email: normalizeOptional(payload.support_email),
      hotline: normalizeOptional(payload.hotline),
      address: normalizeOptional(payload.address),
    };

    if (!data.site_name) {
      const error = new Error("Tên hệ thống không được để trống");
      error.statusCode = 400;
      throw error;
    }

    const row = await this.repository.upsert(data);
    return mapSettings(row);
  }
}

export default new SettingsService();
