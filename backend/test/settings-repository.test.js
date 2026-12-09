import test from "node:test";
import assert from "node:assert/strict";
import { SettingsRepository } from "../src/repositories/settings.repository.js";

function fakePrisma() {
  const calls = [];
  return {
    calls,
    system_settings: {
      async findUnique(args) {
        calls.push(["findUnique", args]);
        return null;
      },
      async upsert(args) {
        calls.push(["upsert", args]);
        return { id: 1, ...args.create };
      },
    },
  };
}

test("settings repository reads the singleton row", async () => {
  const prisma = fakePrisma();
  const repository = new SettingsRepository(prisma);

  await repository.get();

  assert.deepEqual(prisma.calls, [["findUnique", { where: { id: 1 } }]]);
});

test("settings repository upserts the singleton row", async () => {
  const prisma = fakePrisma();
  const repository = new SettingsRepository(prisma);

  await repository.upsert({
    site_name: "MediUTE",
    support_email: null,
    hotline: "1900 1234",
    address: "TP. HCM",
  });

  const [method, args] = prisma.calls[0];
  assert.equal(method, "upsert");
  assert.deepEqual(args.where, { id: 1 });
  assert.equal(args.create.id, 1);
  assert.equal(args.create.site_name, "MediUTE");
  assert.equal(args.update.site_name, "MediUTE");
  assert.ok(args.update.updated_at instanceof Date);
});
