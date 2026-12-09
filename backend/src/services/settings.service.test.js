import test from "node:test";
import assert from "node:assert/strict";
import { SettingsService, SETTINGS_DEFAULTS } from "./settings.service.js";

test("getSettings returns the stored configuration", async () => {
  const updatedAt = new Date("2026-03-01T00:00:00.000Z");
  const service = new SettingsService({
    repository: {
      async get() {
        return {
          id: 1,
          site_name: "MediUTE Test",
          support_email: "help@example.com",
          hotline: "1900 9999",
          address: "Hà Nội",
          updated_at: updatedAt,
        };
      },
    },
  });

  const data = await service.getSettings();

  assert.equal(data.site_name, "MediUTE Test");
  assert.equal(data.support_email, "help@example.com");
  assert.equal(data.hotline, "1900 9999");
  assert.equal(data.address, "Hà Nội");
  assert.equal(data.updated_at, updatedAt);
});

test("getSettings falls back to defaults when the table has no row", async () => {
  const service = new SettingsService({ repository: { async get() { return null; } } });

  const data = await service.getSettings();

  assert.deepEqual(data, { ...SETTINGS_DEFAULTS, updated_at: null });
});

test("updateSettings trims values and stores cleared optional fields as null", async () => {
  let saved = null;
  const service = new SettingsService({
    repository: {
      async get() {
        return null;
      },
      async upsert(data) {
        saved = data;
        return { id: 1, ...data, updated_at: new Date("2026-03-01T00:00:00.000Z") };
      },
    },
  });

  const result = await service.updateSettings({
    site_name: "  MediUTE  ",
    support_email: "   ",
    hotline: " 1900 1234 ",
    address: "  ",
  });

  assert.equal(saved.site_name, "MediUTE");
  assert.equal(saved.support_email, null);
  assert.equal(saved.hotline, "1900 1234");
  assert.equal(saved.address, null);
  assert.equal(result.site_name, "MediUTE");
  assert.equal(result.support_email, null);
});
