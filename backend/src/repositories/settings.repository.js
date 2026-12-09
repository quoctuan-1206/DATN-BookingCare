import prisma from "../config/prisma.js";

const SETTINGS_ID = 1;

class SettingsRepository {
  constructor(prismaClient = prisma) {
    this.prisma = prismaClient;
  }

  async get() {
    return this.prisma.system_settings.findUnique({ where: { id: SETTINGS_ID } });
  }

  async upsert(data) {
    return this.prisma.system_settings.upsert({
      where: { id: SETTINGS_ID },
      create: { id: SETTINGS_ID, ...data },
      update: { ...data, updated_at: new Date() },
    });
  }
}

export { SettingsRepository };
export default new SettingsRepository();
