/**
 * Pure helpers cho Patient result/attachment display.
 * Không phụ thuộc React để test bằng node:test.
 */

export function hasDisplayValue(value) {
  if (value === null || value === undefined) return false;
  if (typeof value === "string") return value.trim().length > 0;
  if (typeof value === "number") return Number.isFinite(value);
  if (typeof value === "boolean") return true;
  if (Array.isArray(value)) return value.some(hasDisplayValue);
  if (typeof value === "object") {
    return Object.values(value).some(hasDisplayValue);
  }
  return false;
}

function flattenMeasurements(value, prefix, output) {
  if (value === null || value === undefined) return;
  if (Array.isArray(value)) {
    value.forEach((item, index) => {
      flattenMeasurements(item, `${prefix}.${index + 1}`, output);
    });
    return;
  }
  if (typeof value === "object") {
    for (const [key, child] of Object.entries(value)) {
      flattenMeasurements(child, prefix ? `${prefix}.${key}` : key, output);
    }
    return;
  }
  if (!hasDisplayValue(value)) return;
  output.push({
    key: prefix,
    label: prefix.replaceAll(".", " / ").replaceAll("_", " "),
    value: String(value),
  });
}

export function getMeasurementEntries(measurements) {
  if (!measurements || typeof measurements !== "object") return [];
  const output = [];
  if (Array.isArray(measurements)) {
    measurements.forEach((item, index) => {
      flattenMeasurements(item, `Mục ${index + 1}`, output);
    });
  } else {
    for (const [key, value] of Object.entries(measurements)) {
      flattenMeasurements(value, key, output);
    }
  }
  return output;
}

/**
 * Legacy result_file chỉ hiển thị khi chưa có attachment tương ứng.
 * Backend mới trả `attachment_id`; fallback so khớp name + size + type
 * cho response cũ.
 */
export function shouldShowLegacyResultFile(resultFile, attachments = []) {
  if (!resultFile) return false;
  const list = Array.isArray(attachments) ? attachments : [];

  if (resultFile.attachment_id != null) {
    const matched = list.some(
      (attachment) =>
        String(attachment.id) === String(resultFile.attachment_id),
    );
    if (matched) return false;
  }

  const sameNameSizeType = list.some(
    (attachment) =>
      attachment.name === resultFile.name &&
      Number(attachment.size) === Number(resultFile.size) &&
      String(attachment.mime_type || "") === String(resultFile.type || ""),
  );
  return !sameNameSizeType;
}

export function hasResultContent(result) {
  if (!result) return false;
  return (
    hasDisplayValue(result.result) ||
    hasDisplayValue(result.findings) ||
    hasDisplayValue(result.conclusion) ||
    hasDisplayValue(result.measurements)
  );
}
