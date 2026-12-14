import test from "node:test";
import assert from "node:assert/strict";
import {
  buildIceServers,
  getBookingSuccessMessage,
  getConsultationRoomState,
  isConsultationCompleted,
  isConsultationPaymentPending,
  matchesConsultationType,
  shouldRedirectToConsultationEnd,
} from "./consultation.js";

test("buildIceServers falls back to a default STUN server when none is configured", () => {
  assert.deepEqual(buildIceServers({}), [{ urls: ["stun:stun.l.google.com:19302"] }]);
});

test("buildIceServers uses configured STUN and TURN with credentials", () => {
  const servers = buildIceServers({
    VITE_WEBRTC_STUN_URLS: " stun:a.example:3478 , stun:b.example:3478 ",
    VITE_WEBRTC_TURN_URLS: "turn:t.example:3478?transport=udp",
    VITE_WEBRTC_TURN_USERNAME: "user",
    VITE_WEBRTC_TURN_CREDENTIAL: "secret",
  });

  assert.deepEqual(servers, [
    { urls: ["stun:a.example:3478", "stun:b.example:3478"] },
    {
      urls: ["turn:t.example:3478?transport=udp"],
      username: "user",
      credential: "secret",
    },
  ]);
});

test("buildIceServers keeps the default STUN when only TURN is configured", () => {
  const servers = buildIceServers({ VITE_WEBRTC_TURN_URLS: "turn:t.example:3478" });
  assert.deepEqual(servers[0], { urls: ["stun:stun.l.google.com:19302"] });
  assert.equal(servers[1].urls[0], "turn:t.example:3478");
});

test("online appointment confirmed exposes the room entry", () => {
  assert.deepEqual(
    getConsultationRoomState({
      consultation_type: "ONLINE",
      status: "CONFIRMED",
      consultation_completed: false,
    }),
    { isOnline: true, completed: false, canJoin: true },
  );
});

test("online appointment in progress keeps the room entry available", () => {
  assert.deepEqual(
    getConsultationRoomState({
      consultation_type: "ONLINE",
      status: "IN_PROGRESS",
      consultation_completed: false,
    }),
    { isOnline: true, completed: false, canJoin: true },
  );
});

test("online appointment hides the room entry after the session completed", () => {
  assert.deepEqual(
    getConsultationRoomState({
      consultation_type: "ONLINE",
      status: "CONFIRMED",
      consultation_completed: true,
    }),
    { isOnline: true, completed: true, canJoin: false },
  );
});

test("cancelled online appointment cannot join the room", () => {
  assert.deepEqual(
    getConsultationRoomState({
      consultation_type: "ONLINE",
      status: "CANCELLED",
      consultation_completed: false,
    }),
    { isOnline: true, completed: false, canJoin: false },
  );
});

test("in-person appointment never exposes the online room entry", () => {
  assert.deepEqual(
    getConsultationRoomState({
      consultation_type: "IN_PERSON",
      status: "CONFIRMED",
      consultation_completed: false,
    }),
    { isOnline: false, completed: false, canJoin: false },
  );
});

test("missing appointment data is handled safely", () => {
  assert.deepEqual(getConsultationRoomState(null), {
    isOnline: false,
    completed: false,
    canJoin: false,
  });
});

test("isConsultationCompleted only matches a completed session", () => {
  assert.equal(isConsultationCompleted({ status: "COMPLETED" }), true);
  assert.equal(isConsultationCompleted({ status: "IN_PROGRESS" }), false);
  assert.equal(isConsultationCompleted(null), false);
});

test("booking success copy for an online visit mentions the video room", () => {
  const message = getBookingSuccessMessage({
    consultationType: "ONLINE",
    hasInvoice: false,
  });
  assert.match(message, /tư vấn trực tuyến/i);
  assert.match(message, /vào phòng/i);
});

test("booking success copy for an unpaid online visit prioritizes payment", () => {
  const message = getBookingSuccessMessage({
    consultationType: "ONLINE",
    hasInvoice: true,
  });
  assert.match(message, /tư vấn trực tuyến/i);
  assert.match(message, /thanh toán/i);
});

test("booking success copy for an in-person visit keeps the arrival guidance", () => {
  const message = getBookingSuccessMessage({
    consultationType: "IN_PERSON",
    hasInvoice: false,
  });
  assert.match(message, /đến đúng giờ/i);
  assert.doesNotMatch(message, /vào phòng/i);
});

test("a completed join failure redirects to the ended page", () => {
  assert.equal(
    shouldRedirectToConsultationEnd({
      ok: false,
      code: "CONSULTATION_ENDED",
      status: "COMPLETED",
    }),
    true,
  );
});

test("other join failures stay in the room", () => {
  assert.equal(
    shouldRedirectToConsultationEnd({
      ok: false,
      code: "CONSULTATION_ENDED",
      status: "CANCELLED",
    }),
    false,
  );
  assert.equal(
    shouldRedirectToConsultationEnd({ ok: false, message: "Lỗi mạng" }),
    false,
  );
  assert.equal(shouldRedirectToConsultationEnd(null), false);
});

test("reschedule options keep the original consultation type", () => {
  assert.equal(
    matchesConsultationType(
      { consultation_type: "ONLINE" },
      { consultation_type: "ONLINE" },
    ),
    true,
  );
  assert.equal(
    matchesConsultationType(
      { consultation_type: "ONLINE" },
      { consultation_type: "IN_PERSON" },
    ),
    false,
  );
  assert.equal(
    matchesConsultationType({}, { consultation_type: "IN_PERSON" }),
    true,
  );
  assert.equal(matchesConsultationType(null, null), true);
});

test("an unpaid online appointment is flagged before entering the room", () => {
  assert.equal(
    isConsultationPaymentPending({
      consultation_type: "ONLINE",
      clinic_fee_invoice: { payment_status: "UNPAID" },
    }),
    true,
  );
  assert.equal(
    isConsultationPaymentPending({
      consultation_type: "ONLINE",
      clinic_fee_invoice: { payment_status: "PAID" },
    }),
    false,
  );
  assert.equal(
    isConsultationPaymentPending({
      consultation_type: "IN_PERSON",
      clinic_fee_invoice: { payment_status: "UNPAID" },
    }),
    false,
  );
  assert.equal(
    isConsultationPaymentPending({
      consultation_type: "ONLINE",
      clinic_fee_invoice: null,
    }),
    true,
  );
});
