import "dotenv/config";
import { pathToFileURL } from "node:url";
import { z } from "zod";
import { hashPassword } from "../src/utils/bcrypt.js";
import { getSystemRole } from "./system-roles.js";

// Tạo đúng một tài khoản Admin bootstrap từ biến môi trường.
// KHÔNG chạy khi server khởi động. KHÔNG in email đầy đủ hay mật khẩu/hash.
export const ADMIN_PASSWORD_MIN_LENGTH = 12;
// bcrypt chỉ dùng 72 byte đầu; mật khẩu dài hơn sẽ bị cắt âm thầm nên bị từ chối.
export const ADMIN_PASSWORD_MAX_BYTES = 72;
const ADMIN_ROLE = getSystemRole("Admin");

const emailSchema = z.string().trim().toLowerCase().email();

export function validateBootstrapAdminInput(env) {
  const errors = [];
  const missing = [];
  const rawEmail = env.BOOTSTRAP_ADMIN_EMAIL;
  const rawPassword = env.BOOTSTRAP_ADMIN_PASSWORD;

  if (!rawEmail) missing.push("BOOTSTRAP_ADMIN_EMAIL");
  if (!rawPassword) missing.push("BOOTSTRAP_ADMIN_PASSWORD");
  if (missing.length) return { ok: false, missing, errors, email: null };

  const emailResult = emailSchema.safeParse(rawEmail);
  if (!emailResult.success) errors.push("BOOTSTRAP_ADMIN_EMAIL không phải email hợp lệ");

  // Không echo mật khẩu vào thông báo lỗi.
  if (rawPassword.length < ADMIN_PASSWORD_MIN_LENGTH) {
    errors.push(`BOOTSTRAP_ADMIN_PASSWORD phải có ít nhất ${ADMIN_PASSWORD_MIN_LENGTH} ký tự`);
  }
  if (Buffer.byteLength(rawPassword, "utf8") > ADMIN_PASSWORD_MAX_BYTES) {
    errors.push(`BOOTSTRAP_ADMIN_PASSWORD không được vượt ${ADMIN_PASSWORD_MAX_BYTES} byte`);
  }
  if (!/[A-Za-z]/.test(rawPassword) || !/[0-9]/.test(rawPassword)) {
    errors.push("BOOTSTRAP_ADMIN_PASSWORD phải có ít nhất một chữ cái và một chữ số");
  }

  return {
    ok: errors.length === 0,
    missing,
    errors,
    email: emailResult.success ? emailResult.data : null,
  };
}

export function maskEmail(email) {
  const [local, domain] = email.split("@");
  return `${local.slice(0, 1)}***@${domain}`;
}

export async function createBootstrapAdmin(prisma, { email, password }) {
  const adminRole = await prisma.roles.findUnique({ where: { id: ADMIN_ROLE.id } });
  if (!adminRole || adminRole.name !== ADMIN_ROLE.name) {
    return { status: "ROLE_MISSING" };
  }

  const passwordHash = await hashPassword(password);

  return prisma.$transaction(async (tx) => {
    const existingAdmins = await tx.users.count({ where: { role_id: ADMIN_ROLE.id } });
    if (existingAdmins > 0) return { status: "ADMIN_EXISTS" };

    const existingEmail = await tx.users.findUnique({ where: { email } });
    if (existingEmail) return { status: "EMAIL_EXISTS" };

    const user = await tx.users.create({
      data: {
        email,
        password: passwordHash,
        first_name: "System",
        last_name: "Admin",
        role_id: ADMIN_ROLE.id,
        is_active: true,
      },
      select: { id: true, email: true, role_id: true },
    });
    return { status: "OK", user };
  });
}

async function main() {
  const check = validateBootstrapAdminInput(process.env);
  if (check.missing.length) {
    console.error(`[create-admin] Thiếu biến môi trường: ${check.missing.join(", ")}`);
    process.exitCode = 1;
    return;
  }
  if (!check.ok) {
    console.error("[create-admin] Dữ liệu không hợp lệ:");
    for (const error of check.errors) console.error(`  - ${error}`);
    process.exitCode = 1;
    return;
  }

  const { PrismaClient } = await import("@prisma/client");
  const prisma = new PrismaClient();
  try {
    const result = await createBootstrapAdmin(prisma, {
      email: check.email,
      password: process.env.BOOTSTRAP_ADMIN_PASSWORD,
    });
    if (result.status === "ROLE_MISSING") {
      console.error("[create-admin] Role Admin (ID 1) chưa tồn tại. Chạy `npm run db:bootstrap:roles` trước.");
      process.exitCode = 1;
    } else if (result.status === "ADMIN_EXISTS") {
      console.error("[create-admin] Đã có tài khoản Admin. Bootstrap chỉ tạo một Admin; không ghi gì.");
      process.exitCode = 1;
    } else if (result.status === "EMAIL_EXISTS") {
      console.error("[create-admin] Email này đã tồn tại. Không ghi gì.");
      process.exitCode = 1;
    } else {
      console.log(
        `[create-admin] Đã tạo tài khoản Admin (id=${result.user.id}, email=${maskEmail(result.user.email)}, role_id=${result.user.role_id}).`,
      );
    }
  } catch (error) {
    console.error("[create-admin] Lỗi:", error?.message || "không rõ");
    process.exitCode = 1;
  } finally {
    await prisma.$disconnect();
  }
}

if (process.argv[1] && pathToFileURL(process.argv[1]).href === import.meta.url) {
  await main();
}
