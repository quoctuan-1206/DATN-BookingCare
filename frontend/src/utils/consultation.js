export function getConsultationRoomState(appointment) {
  const isOnline = appointment?.consultation_type === "ONLINE";
  if (!isOnline) {
    return { isOnline: false, completed: false, canJoin: false };
  }

  const completed = appointment.consultation_completed === true;
  const canJoin =
    !completed &&
    (appointment.status === "CONFIRMED" || appointment.status === "IN_PROGRESS");

  return { isOnline: true, completed, canJoin };
}

export function isConsultationCompleted(session) {
  return session?.status === "COMPLETED";
}

export function shouldRedirectToConsultationEnd(result) {
  return (
    result?.code === "CONSULTATION_ENDED" && result?.status === "COMPLETED"
  );
}

export function matchesConsultationType(appointment, slot) {
  const appointmentType = appointment?.consultation_type || "IN_PERSON";
  const slotType = slot?.consultation_type || "IN_PERSON";
  return appointmentType === slotType;
}

export function isConsultationPaymentPending(appointment) {
  return (
    appointment?.consultation_type === "ONLINE" &&
    appointment?.clinic_fee_invoice?.payment_status !== "PAID"
  );
}

export function getBookingSuccessMessage({ consultationType, hasInvoice } = {}) {
  const isOnline = consultationType === "ONLINE";
  if (hasInvoice) {
    return isOnline
      ? "Buổi tư vấn trực tuyến đã được tạo nhưng chưa hoàn tất thanh toán. Vui lòng thanh toán trong vòng 10 phút để giữ chỗ."
      : "Lịch khám đã được tạo thành công nhưng chưa hoàn tất thanh toán. Vui lòng thanh toán phí khám trong vòng 10 phút để giữ chỗ.";
  }
  return isOnline
    ? "Buổi tư vấn trực tuyến đã được tạo thành công. Vui lòng chờ bác sĩ xác nhận; bạn có thể vào phòng trước giờ hẹn 15 phút."
    : "Lịch khám đã được tạo thành công. Vui lòng đến đúng giờ hoặc theo dõi trạng thái lịch hẹn trong tài khoản.";
}
