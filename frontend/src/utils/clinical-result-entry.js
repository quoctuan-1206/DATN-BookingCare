/**
 * Pure builder cho payload lưu kết quả Staff.
 * Tách khỏi React để test bằng node:test.
 */

function text(value) {
  return String(value ?? "").trim();
}

function nullableText(value) {
  const trimmed = text(value);
  return trimmed ? trimmed : null;
}

export function buildResultPayload({
  serviceType,
  result,
  findings,
  conclusion,
  note,
  unit,
  referenceRange,
  heartRate,
  rhythm,
  measurementsText,
  currentMeasurements = null,
}) {
  const payload = {
    result: nullableText(result),
    findings: nullableText(findings),
    conclusion: nullableText(conclusion),
    note: nullableText(note),
    measurements: currentMeasurements,
  };

  if (serviceType === "LAB") {
    payload.unit = nullableText(unit);
    payload.reference_range = nullableText(referenceRange);

    const rawMeasurements = text(measurementsText);
    if (!rawMeasurements) {
      payload.measurements = null;
    } else {
      try {
        const parsed = JSON.parse(rawMeasurements);
        if (!parsed || typeof parsed !== "object" || Array.isArray(parsed)) {
          return { error: "Chỉ số xét nghiệm phải là JSON object." };
        }
        payload.measurements = parsed;
      } catch {
        return { error: "Chỉ số xét nghiệm không phải JSON hợp lệ." };
      }
    }
  }

  if (serviceType === "ECG") {
    const hasHeartRate = text(heartRate) !== "";
    const hasRhythm = text(rhythm) !== "";
    payload.measurements = hasHeartRate || hasRhythm
      ? {
          heart_rate: hasHeartRate ? Number(heartRate) : null,
          rhythm: hasRhythm ? text(rhythm) : null,
        }
      : currentMeasurements;
  }

  const hasMeasurementContent =
    payload.measurements &&
    typeof payload.measurements === "object" &&
    Object.keys(payload.measurements).length > 0;
  const hasContent =
    payload.result ||
    payload.findings ||
    payload.conclusion ||
    payload.note ||
    hasMeasurementContent;

  if (!hasContent) {
    return { error: "Vui lòng nhập ít nhất một thông tin kết quả." };
  }

  return { payload };
}
