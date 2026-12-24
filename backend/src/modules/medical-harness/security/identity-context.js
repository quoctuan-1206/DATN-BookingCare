export class IdentityError extends Error {
  constructor(message = "Authentication required", statusCode = 401) {
    super(message);
    this.name = "IdentityError";
    this.statusCode = statusCode;
  }
}

/**
 * Layer 3a — Zero-trust identity model.
 * Identity is built EXCLUSIVELY from verified backend auth context (req.user from JWT middleware).
 * Never accepts user_id, role, or session ownership from request body or LLM output.
 */
export function buildIdentityContext(authenticatedUser, sessionId) {
  if (!authenticatedUser || !Number.isInteger(Number(authenticatedUser.id)) || Number(authenticatedUser.id) <= 0) {
    throw new IdentityError("Bạn cần đăng nhập để sử dụng trợ lý y tế cá nhân.", 401);
  }
  const roleName = String(authenticatedUser.role?.name || "").trim();
  if (!roleName) {
    throw new IdentityError("Tài khoản chưa có vai trò hợp lệ.", 403);
  }
  const normalizedSession = String(sessionId || "").trim();
  if (!normalizedSession || normalizedSession.length > 64) {
    throw new IdentityError("Phiên trò chuyện không hợp lệ.", 400);
  }

  return Object.freeze({
    authenticatedUserId: Number(authenticatedUser.id),
    authenticatedRole: roleName,
    authenticatedClinicId: authenticatedUser.clinic_id ? Number(authenticatedUser.clinic_id) : null,
    authenticatedSessionId: normalizedSession,
  });
}

export function assertIdentityMatch(identity, ownerUserId) {
  if (!identity || Number(identity.authenticatedUserId) !== Number(ownerUserId)) {
    throw new IdentityError("Không tìm thấy dữ liệu hoặc bạn không có quyền truy cập.", 404);
  }
}
