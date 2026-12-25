import { countChars, normalizeUnicodeInput } from "../utils/text-normalizer.js";

export class InputValidationError extends Error {
  constructor(message, { code = "INVALID_INPUT", statusCode = 400 } = {}) {
    super(message);
    this.name = "InputValidationError";
    this.code = code;
    this.statusCode = statusCode;
  }
}

export function validateMedicalInput(rawMessage, { maxLength = 4_000 } = {}) {
  if (typeof rawMessage !== "string") {
    throw new InputValidationError("Nội dung tin nhắn phải là chuỗi văn bản.", {
      code: "INVALID_TYPE",
    });
  }

  const byteLength = Buffer.byteLength(rawMessage, "utf8");
  const maxBytes = maxLength * 4 + 256;
  if (byteLength > maxBytes) {
    throw new InputValidationError(`Tin nhắn vượt quá giới hạn kích thước cho phép (${maxLength} ký tự).`, {
      code: "INPUT_TOO_LARGE",
    });
  }

  const normalized = normalizeUnicodeInput(rawMessage);
  if (!normalized) {
    throw new InputValidationError("Vui lòng nhập nội dung câu hỏi hoặc mô tả triệu chứng.", {
      code: "EMPTY_INPUT",
    });
  }

  const length = countChars(normalized);
  if (length > maxLength) {
    throw new InputValidationError(`Tin nhắn quá dài. Vui lòng nhập tối đa ${maxLength} ký tự.`, {
      code: "INPUT_TOO_LONG",
    });
  }

  return {
    message: normalized,
    length,
    byteLength,
  };
}
