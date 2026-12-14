import "dotenv/config";
import { pathToFileURL } from "node:url";
import { SYSTEM_ROLES } from "./system-roles.js";

// Nguồn duy nhất tạo 5 system roles. Idempotent: chạy lặp không tạo trùng,
// không sửa role đã đúng ID + tên, không tự đổi ID, không xóa role lạ.
export function planRoleBootstrap(existingRoles) {
  const byId = new Map(existingRoles.map((role) => [role.id, role]));
  const byLowerName = new Map(
    existingRoles.map((role) => [role.name.toLowerCase(), role]),
  );
  const conflicts = [];
  const toCreate = [];
  const unchanged = [];

  for (const expected of SYSTEM_ROLES) {
    const byIdHit = byId.get(expected.id);
    // Tên so sánh không phân biệt hoa/thường vì collation utf8mb4_unicode_ci của DB.
    const byNameHit = byLowerName.get(expected.name.toLowerCase());

    if (byIdHit && byIdHit.name !== expected.name) {
      conflicts.push(
        `ID ${expected.id} đang thuộc role "${byIdHit.name}", không phải "${expected.name}"`,
      );
      continue;
    }
    if (byNameHit && byNameHit.id !== expected.id) {
      conflicts.push(
        `Tên "${byNameHit.name}" đang gắn với ID ${byNameHit.id}, cần là ${expected.id}`,
      );
      continue;
    }
    if (byNameHit && byNameHit.name !== expected.name) {
      conflicts.push(
        `Role ID ${expected.id} tồn tại với tên "${byNameHit.name}" khác chữ hoa/thường với "${expected.name}"`,
      );
      continue;
    }
    if (byIdHit && byNameHit) {
      unchanged.push(expected);
    } else if (!byIdHit && !byNameHit) {
      toCreate.push(expected);
    }
  }

  const systemIds = new Set(SYSTEM_ROLES.map((role) => role.id));
  const systemNames = new Set(SYSTEM_ROLES.map((role) => role.name.toLowerCase()));
  const extraRoles = existingRoles
    .filter((role) => !systemIds.has(role.id) && !systemNames.has(role.name.toLowerCase()))
    .map((role) => role.name);

  return { conflicts, toCreate, unchanged, extraRoles };
}

async function readRoles(db) {
  return db.roles.findMany({
    select: { id: true, name: true, description: true },
    orderBy: { id: "asc" },
  });
}

export async function bootstrapRoles(prisma) {
  const before = await readRoles(prisma);
  const preview = planRoleBootstrap(before);
  if (preview.conflicts.length > 0) {
    return { status: "CONFLICT", conflicts: preview.conflicts, created: [], unchanged: [] };
  }

  const result = await prisma.$transaction(async (tx) => {
    // Kiểm tra lại trong transaction để tránh race giữa đọc và ghi.
    const current = await readRoles(tx);
    const plan = planRoleBootstrap(current);
    if (plan.conflicts.length > 0) {
      return { status: "CONFLICT", conflicts: plan.conflicts, created: [], unchanged: [] };
    }
    for (const role of plan.toCreate) {
      await tx.roles.create({
        data: { id: role.id, name: role.name, description: role.description },
      });
    }
    return {
      status: "OK",
      conflicts: [],
      created: plan.toCreate.map((role) => role.name),
      unchanged: plan.unchanged.map((role) => role.name),
      extraRoles: plan.extraRoles,
    };
  });

  if (result.status !== "OK") return result;

  // Xác minh sau ghi: đủ 5 role, đúng ID và tên.
  const after = await readRoles(prisma);
  const verify = planRoleBootstrap(after);
  if (verify.conflicts.length > 0 || verify.toCreate.length > 0) {
    return {
      status: "VERIFY_FAILED",
      conflicts: [...verify.conflicts, ...verify.toCreate.map((r) => `Thiếu ${r.name} (ID ${r.id})`)],
      created: result.created,
      unchanged: result.unchanged,
    };
  }
  return result;
}

async function main() {
  const { PrismaClient } = await import("@prisma/client");
  const prisma = new PrismaClient();
  try {
    const result = await bootstrapRoles(prisma);
    if (result.status !== "OK") {
      console.error(`[bootstrap-roles] DỪNG (${result.status}). Chưa ghi dữ liệu nào.`);
      for (const conflict of result.conflicts) console.error(`  - ${conflict}`);
      console.error("Script không tự sửa, xóa hoặc đổi ID. Xử lý xung đột thủ công rồi chạy lại.");
      process.exitCode = 1;
      return;
    }
    console.log(
      `[bootstrap-roles] Đã tạo: ${result.created.length ? result.created.join(", ") : "không có"}`,
    );
    console.log(
      `[bootstrap-roles] Giữ nguyên: ${result.unchanged.length ? result.unchanged.join(", ") : "không có"}`,
    );
    if (result.extraRoles?.length) {
      console.log(
        `[bootstrap-roles] Role ngoài danh sách hệ thống (không thay đổi): ${result.extraRoles.join(", ")}`,
      );
    }
    console.log("[bootstrap-roles] Hoàn tất: 5 system roles đúng ID và tên.");
  } catch (error) {
    console.error("[bootstrap-roles] Lỗi:", error?.message || "không rõ");
    process.exitCode = 1;
  } finally {
    await prisma.$disconnect();
  }
}

if (process.argv[1] && pathToFileURL(process.argv[1]).href === import.meta.url) {
  await main();
}
