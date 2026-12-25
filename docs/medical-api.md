# Medical Harness API Reference

All endpoints except `/api/medical/health` require a valid Bearer JWT (`Authorization: Bearer <accessToken>`) and apply `Cache-Control: private, no-store, max-age=0`.

## Endpoints

### `POST /api/medical/chat`
Process one turn through the 6-layer Medical Harness Agent.

- **Request body** (strict schema — rejects `user_id`, `role`, `account_id`, or any unknown property with `400`):
```json
{
  "session_id": "550e8400-e29b-41d4-a716-446655440000",
  "message": "Tôi bị đau đầu từ sáng nay."
}
```
- **Response (`200 OK`)**:
```json
{
  "success": true,
  "data": {
    "request_id": "uuid",
    "conversation_id": "uuid",
    "session_id": "uuid",
    "intent": "IN_SCOPE",
    "state": "CLARIFYING",
    "risk_level": "INSUFFICIENT_INFORMATION",
    "message": "...",
    "requires_followup": true,
    "followup_questions": ["..."],
    "disclaimer": "Thông tin chỉ mang tính tham khảo, không thay thế việc thăm khám và chẩn đoán trực tiếp từ bác sĩ.",
    "sources": [],
    "recommended_specialty": "Thần kinh",
    "approval_action": null,
    "answer_origin": "HARNESS_LLM",
    "prompt_version": "medical_vi_v1"
  }
}
```
- **Emergency response**: `intent: "EMERGENCY"`, `state: "EMERGENCY"`, `risk_level: "EMERGENCY"`, `answer_origin: "DETERMINISTIC_EMERGENCY"`, `disclaimer: null`, immediate 115 guidance + first-aid steps.
- **Errors**: `400` validation / forged fields / oversized input; `401` unauthenticated; `403` unauthorized role; `429` rate limit (`Retry-After` header); `503` harness disabled. LLM outages return `200` with a safe Vietnamese deterministic fallback (`answer_origin: "DETERMINISTIC_FALLBACK"`).

### `GET /api/medical/conversations?limit=20`
List the authenticated user's own conversations (`limit`: 1–50).

### `GET /api/medical/conversations/:id`
Return conversation detail, messages, and assessments strictly owned by the authenticated user. Returns `404` for missing or cross-user IDs.

### `DELETE /api/medical/conversations/:id`
Delete a conversation (and cascading messages/assessments) strictly owned by the authenticated user. Returns `404` for missing or cross-user IDs.

### `GET /api/medical/health`
Public health endpoint returning harness status, provider name, model name, prompt version, and LLM reachability/circuit-breaker state. Never exposes API keys, base URLs, or internal stack traces.

## Backward-Compatible Legacy Endpoints (`/api/ai/*`)
Existing `/api/ai/chat`, `/api/ai/analyze`, `/api/ai/retrieve`, `/api/ai/knowledge/search`, and `/api/ai/knowledge/guides` endpoints remain operational for unauthenticated homepage directory/guide searches. `/api/ai/chat` now applies the shared Layer 1 emergency (115), prompt-injection, and data-exfiltration guardrails and `preventSensitiveCaching`.
