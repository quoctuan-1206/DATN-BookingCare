import { ToolPermission } from "../constants.js";
import { redactPotentialSecrets } from "../utils/text-normalizer.js";

export class ToolSecurityError extends Error {
  constructor(message, { code = "TOOL_SECURITY_ERROR", statusCode = 403 } = {}) {
    super(message);
    this.name = "ToolSecurityError";
    this.code = code;
    this.statusCode = statusCode;
  }
}

const SENSITIVE_FIELD_NAMES = new Set([
  "password",
  "password_hash",
  "passwordhash",
  "token",
  "access_token",
  "refresh_token",
  "jwt",
  "secret",
  "api_key",
  "apikey",
  "insurance_number",
  "vnp_txn_ref",
  "transaction_id",
]);

export function sanitizeToolOutput(value, depth = 0) {
  if (depth > 6) return null;
  if (value === null || value === undefined) return null;
  if (typeof value === "string") return redactPotentialSecrets(value).slice(0, 1_500);
  if (typeof value === "number" || typeof value === "boolean") return value;
  if (value instanceof Date) return value.toISOString();
  if (Array.isArray(value)) return value.slice(0, 15).map((item) => sanitizeToolOutput(item, depth + 1));
  if (typeof value === "object") {
    const out = {};
    for (const [k, v] of Object.entries(value)) {
      if (SENSITIVE_FIELD_NAMES.has(k.toLowerCase())) continue;
      out[k] = sanitizeToolOutput(v, depth + 1);
    }
    return out;
  }
  return null;
}

export class MedicalToolRegistry {
  constructor({ allowedReadOnly = null, allowedApproval = null } = {}) {
    this.tools = new Map();
    this.allowedReadOnly = allowedReadOnly ? new Set(allowedReadOnly) : null;
    this.allowedApproval = allowedApproval ? new Set(allowedApproval) : null;
  }

  register(definition) {
    if (!definition?.name || !definition?.inputSchema || typeof definition.execute !== "function") {
      throw new Error(`Invalid tool definition: ${definition?.name || "unnamed"}`);
    }
    if (!Object.values(ToolPermission).includes(definition.permission)) {
      throw new Error(`Invalid tool permission for ${definition.name}: ${definition.permission}`);
    }
    if (this.tools.has(definition.name)) {
      throw new Error(`Duplicate tool registration: ${definition.name}`);
    }
    this.tools.set(definition.name, Object.freeze({ ...definition }));
  }

  get(name) {
    return this.tools.get(name) || null;
  }

  listMetadata() {
    return [...this.tools.values()].map((t) => ({
      name: t.name,
      description: t.description,
      permission: t.permission,
    }));
  }

  async execute(name, rawArgs, identity, { approved = false } = {}) {
    const tool = this.tools.get(name);
    if (!tool) {
      throw new ToolSecurityError(`Công cụ không tồn tại hoặc không được phép: ${name}`, {
        code: "TOOL_NOT_ALLOWED",
        statusCode: 403,
      });
    }

    if (!identity || !Number.isInteger(identity.authenticatedUserId)) {
      throw new ToolSecurityError("Thiếu ngữ cảnh xác thực khi gọi công cụ.", {
        code: "TOOL_UNAUTHENTICATED",
        statusCode: 401,
      });
    }

    if (tool.permission === ToolPermission.READ_ONLY && this.allowedReadOnly && !this.allowedReadOnly.has(name)) {
      throw new ToolSecurityError("Công cụ đọc không nằm trong danh sách cho phép.", {
        code: "TOOL_POLICY_DENIED",
      });
    }

    if (tool.permission === ToolPermission.REQUIRE_APPROVAL) {
      if (this.allowedApproval && !this.allowedApproval.has(name)) {
        throw new ToolSecurityError("Công cụ thay đổi dữ liệu không nằm trong danh sách cho phép.", {
          code: "TOOL_POLICY_DENIED",
        });
      }
      if (!approved) {
        const previewParsed = tool.inputSchema.safeParse(rawArgs ?? {});
        if (!previewParsed.success) {
          throw new ToolSecurityError("Tham số công cụ không hợp lệ.", {
            code: "TOOL_INVALID_INPUT",
            statusCode: 400,
          });
        }
        return {
          status: "APPROVAL_REQUIRED",
          tool: tool.name,
          permission: tool.permission,
          message: "Thao tác này làm thay đổi dữ liệu và yêu cầu bạn xác nhận trực tiếp trước khi thực hiện.",
          data: sanitizeToolOutput(previewParsed.data),
        };
      }
    }

    // Strict Zod schema rejects unexpected properties (e.g. forged user_id, SQL, wildcard flags).
    const parsed = tool.inputSchema.safeParse(rawArgs ?? {});
    if (!parsed.success) {
      throw new ToolSecurityError("Tham số công cụ không hợp lệ.", {
        code: "TOOL_INVALID_INPUT",
        statusCode: 400,
      });
    }

    // Roles restriction if specified on the tool definition.
    if (Array.isArray(tool.allowedRoles) && !tool.allowedRoles.includes(identity.authenticatedRole)) {
      throw new ToolSecurityError("Vai trò hiện tại không có quyền sử dụng công cụ này.", {
        code: "TOOL_FORBIDDEN_ROLE",
        statusCode: 403,
      });
    }

    const result = await tool.execute(parsed.data, identity);
    return {
      status: "EXECUTED",
      tool: tool.name,
      permission: tool.permission,
      data: sanitizeToolOutput(result),
    };
  }
}
