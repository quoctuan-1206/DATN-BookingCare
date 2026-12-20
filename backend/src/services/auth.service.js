import {
  findUserByEmail,
  createUser,
  createRefreshToken,
  findRefreshToken,
  deleteRefreshToken,
  deleteAllRefreshTokens,
  findUserById,
  createOTP,
  findOTPByEmail,
  markOTPVerified,
  deleteOTPsByEmail,
  updatePassword,
  updateUserProfile,
  changePasswordAndRevokeTokens,
} from "../repositories/auth.repository.js";
import { hashPassword, comparePassword } from "../utils/bcrypt.js";
import {
  generateAccessToken,
  generateRefreshToken,
  verifyRefreshToken,
} from "../utils/jwt.js";
import { generateOTP } from "../utils/otp.js";
import { createAttemptLimiter } from "../utils/attempt-limiter.js";
import prisma from "../config/prisma.js";
import auditLogService from "./audit-log.service.js";
import { sendOtpEmail } from "./email.service.js";

const REFRESH_TOKEN_DAYS = 7;
const OTP_EXPIRE_MINUTES = 5;
const MAX_FAILED_ATTEMPTS = 5;
const LOCK_MINUTES = 15;

const loginAttemptLimiter = createAttemptLimiter({
  maxAttempts: MAX_FAILED_ATTEMPTS,
  windowMs: LOCK_MINUTES * 60_000,
  lockMs: LOCK_MINUTES * 60_000,
});
const otpAttemptLimiter = createAttemptLimiter({
  maxAttempts: MAX_FAILED_ATTEMPTS,
  windowMs: LOCK_MINUTES * 60_000,
  lockMs: LOCK_MINUTES * 60_000,
});

function normalizeEmail(email) {
  return String(email || "").trim().toLowerCase();
}

function tooManyAttemptsError(retryAfterSeconds) {
  const minutes = Math.ceil(retryAfterSeconds / 60);
  return Object.assign(
    new Error(`Bạn đã nhập sai quá ${MAX_FAILED_ATTEMPTS} lần. Vui lòng thử lại sau ${minutes} phút.`),
    { statusCode: 429 },
  );
}

function assertNotLocked(limiter, key) {
  const retryAfter = limiter.retryAfterSeconds(key);
  if (retryAfter > 0) throw tooManyAttemptsError(retryAfter);
}

// Loại bỏ password khỏi object user trước khi trả về client
function sanitizeUser(user) {
  if (!user) return null;
  const { password: _password, ...safeUser } = user;
  return safeUser;
}

const auditUserFields = [
  "email",
  "first_name",
  "last_name",
  "phone",
  "gender",
  "date_of_birth",
  "address",
  "avatar",
  "role_id",
  "is_active",
];

function auditUserSnapshot(user, fields = auditUserFields) {
  if (!user) return null;
  return Object.fromEntries(
    fields
      .filter((field) => Object.prototype.hasOwnProperty.call(user, field))
      .map((field) => [field, user[field]]),
  );
}

// Tạo payload nhúng vào JWT (id, email, role)
function buildTokenPayload(user) {
  return {
    id: user.id,
    email: user.email,
    roleId: user.role_id,
    role: user.role?.name || null,
  };
}

// Tính ngày hết hạn refresh token (mặc định 7 ngày)
function getRefreshExpiryDate() {
  return new Date(Date.now() + REFRESH_TOKEN_DAYS * 24 * 60 * 60 * 1000);
}

// Sinh cặp access + refresh token và lưu refresh token vào DB
async function issueTokens(user) {
  const payload = buildTokenPayload(user);
  const accessToken = generateAccessToken(payload);
  const refreshToken = generateRefreshToken(payload);

  await createRefreshToken({
    user_id: user.id,
    token: refreshToken,
    expires_at: getRefreshExpiryDate(),
  });

  return { accessToken, refreshToken };
}

// Đăng ký tài khoản mới — luôn gán role Patient
export async function register(userData) {
  const {
    email,
    password,
    first_name,
    last_name,
    phone,
    gender,
    date_of_birth,
    address,
  } = userData;

  // 1. Kiểm tra email đã tồn tại
  const existedUser = await findUserByEmail(email);
  if (existedUser) {
    throw Object.assign(new Error("Email already exists"), { statusCode: 400 });
  }

  // 2. Lấy role Patient từ bảng roles
  const patientRole = await prisma.roles.findUnique({
    where: { name: "Patient" },
  });

  if (!patientRole) {
    throw Object.assign(new Error("Patient role not found"), {
      statusCode: 500,
    });
  }

  // 3. Hash mật khẩu rồi tạo user
  const hashedPassword = await hashPassword(password);

  const user = await createUser({
    email,
    password: hashedPassword,
    first_name,
    last_name,
    phone,
    gender,
    date_of_birth: date_of_birth ? new Date(date_of_birth) : null,
    address,
    role_id: patientRole.id,
    is_active: true,
  });

  // 4. Cấp token ngay sau đăng ký
  const tokens = await issueTokens(user);

  await auditLogService.record({
    userId: user.id,
    action: "CREATE",
    resource: "USER",
    resourceId: user.id,
    newValue: auditUserSnapshot(user),
    metadata: { registrationType: "SELF_SERVICE_PATIENT" },
  });

  return {
    user: sanitizeUser(user),
    ...tokens,
  };
}

// Đăng nhập — kiểm tra email/password, trả user + tokens
export async function login(email, password, {
  findUser = findUserByEmail,
  limiter = loginAttemptLimiter,
  audit = auditLogService,
} = {}) {
  const limiterKey = normalizeEmail(email);
  assertNotLocked(limiter, limiterKey);

  const user = await findUser(email);

  // Không phân biệt email sai hay password sai (bảo mật)
  if (!user || !(await comparePassword(password, user.password))) {
    const state = limiter.recordFailure(limiterKey);
    await audit.record({
      userId: user?.id ?? null,
      action: "LOGIN_FAILED",
      resource: "USER",
      resourceId: user?.id ?? null,
      metadata: {
        attemptedEmail: limiterKey,
        reason: state.locked ? "TOO_MANY_ATTEMPTS" : "INVALID_CREDENTIALS",
      },
    });
    if (state.locked) throw tooManyAttemptsError(state.retryAfterSeconds);
    throw Object.assign(new Error("Email or password is incorrect"), {
      statusCode: 401,
    });
  }

  limiter.reset(limiterKey);

  if (!user.is_active) {
    await auditLogService.record({
      userId: user.id,
      action: "LOGIN_FAILED",
      resource: "USER",
      resourceId: user.id,
      metadata: {
        attemptedEmail: user.email,
        reason: "ACCOUNT_DISABLED",
      },
    });
    throw Object.assign(new Error("Account has been disabled"), {
      statusCode: 403,
    });
  }

  const tokens = await issueTokens(user);

  await auditLogService.record({
    userId: user.id,
    action: "LOGIN",
    resource: "USER",
    resourceId: user.id,
    metadata: { role: user.role?.name || null },
  });

  return {
    user: sanitizeUser(user),
    ...tokens,
  };
}

// Làm mới token — xác thực refresh token cũ, cấp cặp token mới (rotation)
export async function refreshToken(oldRefreshToken) {
  if (!oldRefreshToken) {
    throw Object.assign(new Error("Refresh token is required"), {
      statusCode: 400,
    });
  }

  // 1. Kiểm tra refresh token còn trong DB và chưa hết hạn
  const storedToken = await findRefreshToken(oldRefreshToken);
  if (!storedToken) {
    throw Object.assign(new Error("Invalid refresh token"), {
      statusCode: 401,
    });
  }

  // 2. Verify chữ ký JWT
  let decoded;
  try {
    decoded = verifyRefreshToken(oldRefreshToken);
  } catch (_error) {
    await deleteRefreshToken(oldRefreshToken);
    throw Object.assign(new Error("Refresh token expired"), {
      statusCode: 401,
    });
  }

  // 3. Kiểm tra user còn tồn tại và đang active
  const user = await findUserById(decoded.id);
  if (!user) {
    throw Object.assign(new Error("User not found"), { statusCode: 401 });
  }

  if (!user.is_active) {
    throw Object.assign(new Error("Account has been disabled"), {
      statusCode: 403,
    });
  }

  // 4. Xóa token cũ, cấp token mới
  await deleteRefreshToken(oldRefreshToken);
  return issueTokens(user);
}

// Đăng xuất 1 thiết bị — xóa 1 refresh token
export async function logout(refreshTokenValue) {
  if (!refreshTokenValue) {
    throw Object.assign(new Error("Refresh token is required"), {
      statusCode: 400,
    });
  }

  const storedToken = await findRefreshToken(refreshTokenValue);
  await deleteRefreshToken(refreshTokenValue);

  await auditLogService.record({
    userId: storedToken?.user_id ?? null,
    action: "LOGOUT",
    resource: "USER",
    resourceId: storedToken?.user_id ?? null,
    metadata: { allDevices: false },
  });

  return { message: "Logout successfully" };
}

// Đăng xuất mọi thiết bị — xóa toàn bộ refresh token của user
export async function logoutAll(userId) {
  await deleteAllRefreshTokens(userId);
  await auditLogService.record({
    userId,
    action: "LOGOUT",
    resource: "USER",
    resourceId: userId,
    metadata: { allDevices: true },
  });
  return { message: "Logout all devices successfully" };
}

// Quên mật khẩu — tạo OTP và gửi qua email
export async function forgotPassword(email, {
  findUser = findUserByEmail,
  saveOtp = createOTP,
  sendOtp = sendOtpEmail,
  expiresMinutes = OTP_EXPIRE_MINUTES,
  logger = console,
} = {}) {
  const user = await findUser(email);

  // Không lộ việc email có tồn tại hay không
  if (!user) {
    return { message: "If the email exists, an OTP has been sent" };
  }

  const otp = generateOTP();

  await saveOtp({
    email,
    otp,
    expires_at: new Date(Date.now() + expiresMinutes * 60 * 1000),
  });

  let delivery;
  let deliveryError = null;
  try {
    delivery = await sendOtp(email, otp, { expiresMinutes });
  } catch (error) {
    delivery = "FAILED";
    deliveryError = error.message;
  }

  if (delivery === "FAILED") {
    logger.error?.(
      `[OTP] Không gửi được OTP tới ${email}${deliveryError ? `: ${deliveryError}` : ""}`,
    );
  } else if (delivery === "DISABLED") {
    logger.warn?.("[OTP] SMTP chưa cấu hình — không gửi được OTP qua email");
    // Chỉ hiển thị OTP ở môi trường phát triển để tránh lộ mã trong production.
    if (process.env.NODE_ENV !== "production") {
      logger.log?.(`[OTP] ${email}: ${otp}`);
    }
  }

  return { message: "If the email exists, an OTP has been sent" };
}

// Xác thực OTP quên mật khẩu — đánh dấu verified nếu hợp lệ
export async function verifyOTP(email, otp, {
  findOTP = findOTPByEmail,
  markVerified = markOTPVerified,
  deleteOtps = deleteOTPsByEmail,
  limiter = otpAttemptLimiter,
} = {}) {
  const limiterKey = normalizeEmail(email);
  assertNotLocked(limiter, limiterKey);

  const record = await findOTP(email);

  if (!record) {
    throw Object.assign(new Error("OTP not found"), { statusCode: 400 });
  }

  if (record.verified) {
    throw Object.assign(new Error("OTP already used"), { statusCode: 400 });
  }

  if (record.otp !== otp) {
    const state = limiter.recordFailure(limiterKey);
    if (state.locked) {
      await deleteOtps(email);
      throw tooManyAttemptsError(state.retryAfterSeconds);
    }
    throw Object.assign(new Error("OTP is incorrect"), { statusCode: 400 });
  }

  if (record.expires_at < new Date()) {
    throw Object.assign(new Error("OTP expired"), { statusCode: 400 });
  }

  limiter.reset(limiterKey);
  await markVerified(record.id);

  return { message: "OTP verified" };
}

// Đặt lại mật khẩu — yêu cầu OTP đã verified, rồi xóa OTP + logout all
export async function resetPassword(email, newPassword) {
  const record = await findOTPByEmail(email);

  if (!record) {
    throw Object.assign(new Error("OTP not found"), { statusCode: 400 });
  }

  if (!record.verified) {
    throw Object.assign(new Error("OTP has not been verified"), {
      statusCode: 400,
    });
  }

  if (record.expires_at < new Date()) {
    throw Object.assign(new Error("OTP expired"), { statusCode: 400 });
  }

  const user = await findUserByEmail(email);
  if (!user) {
    throw Object.assign(new Error("User not found"), { statusCode: 404 });
  }

  const hashedPassword = await hashPassword(newPassword);
  await updatePassword(user.id, hashedPassword);

  // OTP dùng 1 lần + buộc đăng nhập lại mọi thiết bị
  await deleteOTPsByEmail(email);
  await deleteAllRefreshTokens(user.id);

  await auditLogService.record({
    userId: user.id,
    action: "RESET_PASSWORD",
    resource: "USER",
    resourceId: user.id,
    newValue: { credentialsUpdated: true, sessionsRevoked: true },
  });

  return { message: "Password reset successfully" };
}

// Cập nhật thông tin cá nhân của chính tài khoản đang đăng nhập
export async function updateProfile(userId, data) {
  const user = await findUserById(Number(userId));
  if (!user) {
    throw Object.assign(new Error("Không tìm thấy người dùng"), {
      statusCode: 404,
    });
  }

  const profileData = { ...data };
  if (profileData.date_of_birth !== undefined) {
    profileData.date_of_birth = profileData.date_of_birth
      ? new Date(profileData.date_of_birth)
      : null;
  }

  const updatedUser = await updateUserProfile(user.id, profileData);
  const changedFields = Object.keys(profileData);
  await auditLogService.record({
    userId: user.id,
    action: "UPDATE",
    resource: "USER",
    resourceId: user.id,
    oldValue: auditUserSnapshot(user, changedFields),
    newValue: auditUserSnapshot(updatedUser, changedFields),
    metadata: { changedFields, selfService: true },
  });
  return sanitizeUser(updatedUser);
}

// Đổi mật khẩu, yêu cầu xác nhận đúng mật khẩu hiện tại
export async function changePassword(userId, currentPassword, newPassword) {
  const user = await findUserById(Number(userId));
  if (!user) {
    throw Object.assign(new Error("Không tìm thấy người dùng"), {
      statusCode: 404,
    });
  }

  if (!(await comparePassword(currentPassword, user.password))) {
    throw Object.assign(new Error("Mật khẩu hiện tại không đúng"), {
      statusCode: 400,
    });
  }

  if (await comparePassword(newPassword, user.password)) {
    throw Object.assign(new Error("Mật khẩu mới phải khác mật khẩu hiện tại"), {
      statusCode: 400,
    });
  }

  const hashedPassword = await hashPassword(newPassword);
  await changePasswordAndRevokeTokens(user.id, hashedPassword);

  await auditLogService.record({
    userId: user.id,
    action: "CHANGE_PASSWORD",
    resource: "USER",
    resourceId: user.id,
    newValue: { credentialsUpdated: true, sessionsRevoked: true },
  });

  return { message: "Đổi mật khẩu thành công. Vui lòng đăng nhập lại" };
}
