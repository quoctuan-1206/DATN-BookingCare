import { useEffect, useState } from "react";
import { Link, useLocation, useParams } from "react-router-dom";
import {
  ArrowLeft,
  Building2,
  CalendarDays,
  Clock,
  CreditCard,
  FileText,
  FlaskConical,
  MapPin,
  Stethoscope,
  Star,
  UserRound,
  Video,
} from "lucide-react";
import toast from "react-hot-toast";
import PatientLayout from "../../components/patient/PatientLayout";
import PatientPrescriptionView from "../../components/patient/PatientPrescriptionView";
import medicalRecordService from "../../services/medical-record.service";
import appointmentService, {
  STATUS_CLASS,
  STATUS_LABEL,
} from "../../services/appointment.service";
import reviewService from "../../services/review.service";
import paymentService from "../../services/payment.service";
import scheduleService from "../../services/schedule.service";
import clinicalService from "../../services/clinical.service";
import {
  CLINICAL_TYPE_LABEL,
  formatClinicalPrice,
} from "../../components/clinical/clinical.constants";
import {
  computeRemainingSeconds,
  formatCountdown,
  canRetryPayment,
  getPaymentBadge,
} from "../../utils/payment";
import {
  getConsultationRoomState,
  isConsultationPaymentPending,
  matchesConsultationType,
} from "../../utils/consultation";
import { getApiErrorMessage } from "../../api/axios";

function StarRating({ value, onChange, disabled }) {
  const [hover, setHover] = useState(0);

  return (
    <div className="star-rating-input">
      {[1, 2, 3, 4, 5].map((star) => (
        <button
          key={star}
          type="button"
          disabled={disabled}
          className={`star-btn ${star <= (hover || value) ? "active" : ""}`}
          onMouseEnter={() => !disabled && setHover(star)}
          onMouseLeave={() => setHover(0)}
          onClick={() => onChange(star)}
        >
          <Star
            size={28}
            fill={star <= (hover || value) ? "#f5a623" : "none"}
            color={star <= (hover || value) ? "#f5a623" : "#cbd5e1"}
          />
        </button>
      ))}
    </div>
  );
}

function DetailRow({ label, value }) {
  return (
    <div className="apd-row">
      <span className="apd-row-label">{label}</span>
      <span className="apd-row-value">{value}</span>
    </div>
  );
}

function InfoTile({ icon, label, value, fullWidth = false }) {
  return (
    <div className={`apd-info-tile${fullWidth ? " is-full" : ""}`}>
      <span className="apd-info-tile-icon" aria-hidden="true">
        {icon}
      </span>
      <div className="apd-info-tile-body">
        <span className="apd-info-tile-label">{label}</span>
        <strong className="apd-info-tile-value">{value}</strong>
      </div>
    </div>
  );
}

function AppointmentDetail() {
  const { id } = useParams();
  const location = useLocation();
  const [appointment, setAppointment] = useState(null);
  const [recordInfo, setRecordInfo] = useState(null);
  const [loading, setLoading] = useState(true);
  const [cancelling, setCancelling] = useState(false);
  const [queueInfo, setQueueInfo] = useState(null);
  const [showReschedule, setShowReschedule] = useState(false);
  const [scheduleOptions, setScheduleOptions] = useState([]);
  const [selectedScheduleId, setSelectedScheduleId] = useState("");
  const [loadingSchedules, setLoadingSchedules] = useState(false);
  const [rescheduling, setRescheduling] = useState(false);

  const [review, setReview] = useState(null);
  const [reviewLoading, setReviewLoading] = useState(false);
  const [rating, setRating] = useState(0);
  const [comment, setComment] = useState("");
  const [submitting, setSubmitting] = useState(false);
  const [editing, setEditing] = useState(false);
  const [clinicalOrders, setClinicalOrders] = useState([]);
  const [payingOrderId, setPayingOrderId] = useState(null);

  // Chỉ dùng dữ liệu phụ của đúng lịch hẹn hiện tại, tránh hiển thị dữ liệu của lịch trước
  const medicalRecord =
    recordInfo && recordInfo.appointmentId === appointment?.id
      ? recordInfo.record
      : null;
  const queuePosition =
    queueInfo && queueInfo.appointmentId === appointment?.id
      ? queueInfo.data
      : null;

  useEffect(() => {
    let cancelled = false;

    async function load() {
      setLoading(true);
      try {
        const data = await appointmentService.getAppointmentById(id);
        if (!cancelled) setAppointment(data);
      } catch (error) {
        if (!cancelled) {
          setAppointment(null);
          toast.error(getApiErrorMessage(error, "Không tải được lịch hẹn"));
        }
      } finally {
        if (!cancelled) setLoading(false);
      }
    }

    load();
    return () => {
      cancelled = true;
    };
  }, [id]);

  useEffect(() => {
    if (!appointment?.id) return undefined;
    let cancelled = false;

    clinicalService
      .getOrders({ appointment_id: appointment.id, page: 1, limit: 100 })
      .then((result) => {
        if (!cancelled) setClinicalOrders(result.data || []);
      })
      .catch(() => {
        if (!cancelled) setClinicalOrders([]);
      });

    return () => {
      cancelled = true;
    };
  }, [appointment?.id, appointment?.status]);

  useEffect(() => {
    if (!appointment?.queue_number) return undefined;

    const appointmentId = appointment.id;
    let cancelled = false;

    appointmentService
      .getQueuePosition(appointmentId)
      .then((data) => !cancelled && setQueueInfo({ appointmentId, data }))
      .catch(() => !cancelled && setQueueInfo({ appointmentId, data: null }));

    return () => {
      cancelled = true;
    };
  }, [appointment?.id, appointment?.status, appointment?.queue_number]);

  useEffect(() => {
    if (!appointment || appointment.status !== "COMPLETED") return undefined;

    const appointmentId = appointment.id;
    let cancelled = false;

    async function loadRecord() {
      try {
        const record = await medicalRecordService.getByAppointmentId(appointmentId);
        if (!cancelled) setRecordInfo({ appointmentId, record });
      } catch {
        if (!cancelled) setRecordInfo({ appointmentId, record: null });
      }
    }

    loadRecord();
    return () => {
      cancelled = true;
    };
  }, [appointment]);

  useEffect(() => {
    if (!appointment || appointment.status !== "COMPLETED") return;
    let cancelled = false;

    async function loadReview() {
      setReviewLoading(true);
      try {
        const data = await reviewService.getByAppointment(appointment.id);
        if (!cancelled && data) {
          setReview(data);
          setRating(data.rating);
          setComment(data.comment || "");
        }
      } catch {
        // no review yet
      } finally {
        if (!cancelled) setReviewLoading(false);
      }
    }

    loadReview();
    return () => {
      cancelled = true;
    };
  }, [appointment]);

  useEffect(() => {
    if (loading || appointment?.status !== "COMPLETED" || location.hash !== "#review-section") {
      return;
    }
    const element = document.getElementById("review-section");
    if (element) {
      element.scrollIntoView({ behavior: "smooth", block: "start" });
    }
  }, [loading, appointment?.status, location.hash]);

  const handleCancel = async () => {
    const ok = window.confirm("Bạn có chắc muốn hủy lịch hẹn này?");
    if (!ok) return;

    setCancelling(true);
    try {
      await appointmentService.updateStatus(id, "CANCELLED");
      toast.success("Đã hủy lịch hẹn");
      const refreshed = await appointmentService.getAppointmentById(id);
      setAppointment(refreshed);
    } catch (error) {
      toast.error(getApiErrorMessage(error, "Không hủy được lịch hẹn"));
    } finally {
      setCancelling(false);
    }
  };

  const handleOpenReschedule = async () => {
    if (showReschedule) {
      setShowReschedule(false);
      return;
    }
    setLoadingSchedules(true);
    try {
      const now = new Date();
      const today = `${now.getFullYear()}-${String(now.getMonth() + 1).padStart(2, "0")}-${String(now.getDate()).padStart(2, "0")}`;
      const result = await scheduleService.getSchedules({
        doctor_id: appointment.doctor_id,
        from_date: today,
        available_only: true,
        page: 1,
        limit: 200,
      });
      const options = result.data.filter(
        (slot) =>
          Number(slot.id) !== Number(appointment.schedule_id) &&
          matchesConsultationType(appointment, slot),
      );
      setScheduleOptions(options);
      setSelectedScheduleId(options[0]?.id ? String(options[0].id) : "");
      setShowReschedule(true);
    } catch (error) {
      toast.error(getApiErrorMessage(error, "Không tải được khung giờ còn trống"));
    } finally {
      setLoadingSchedules(false);
    }
  };

  const handleReschedule = async (event) => {
    event.preventDefault();
    if (!selectedScheduleId) return;
    const wasConfirmed = appointment.status === "CONFIRMED";
    setRescheduling(true);
    try {
      const updated = await appointmentService.reschedule(id, Number(selectedScheduleId));
      setAppointment(updated);
      setShowReschedule(false);
      toast.success(
        wasConfirmed
          ? "Đã gửi yêu cầu đổi lịch. Vui lòng chờ bác sĩ xác nhận lại."
          : "Đã đổi lịch thành công.",
      );
    } catch (error) {
      toast.error(getApiErrorMessage(error, "Không đổi được lịch hẹn"));
    } finally {
      setRescheduling(false);
    }
  };

  const clinicInvoice = appointment?.clinic_fee_invoice;
  const expiresAt = clinicInvoice?.payment_expires_at ?? null;
  const [retryingPayment, setRetryingPayment] = useState(false);

  const payable =
    Boolean(clinicInvoice) &&
    clinicInvoice.payment_status === "UNPAID" &&
    appointment?.status === "PENDING";
  const countdownKey = payable
    ? `${clinicInvoice.id ?? ""}|${expiresAt ?? ""}`
    : null;

  const [countdown, setCountdown] = useState({ key: null, seconds: 0 });

  if (countdown.key !== countdownKey) {
    setCountdown({
      key: countdownKey,
      seconds: payable ? computeRemainingSeconds(expiresAt) : 0,
    });
  }

  useEffect(() => {
    if (!payable) return undefined;

    const interval = setInterval(() => {
      const seconds = computeRemainingSeconds(expiresAt);
      setCountdown((current) =>
        current.key === countdownKey ? { key: countdownKey, seconds } : current,
      );
      if (seconds <= 0) {
        clearInterval(interval);
      }
    }, 1000);

    return () => clearInterval(interval);
  }, [countdownKey, expiresAt, payable]);

  const remainingSeconds = payable ? countdown.seconds : 0;

  const handleRetryPayment = async () => {
    if (!clinicInvoice?.id) return;
    setRetryingPayment(true);
    try {
      const res = await paymentService.createPaymentUrl(clinicInvoice.id);
      if (res?.payment_url) {
        window.location.assign(res.payment_url);
      } else {
        toast.error("Không nhận được link thanh toán");
      }
    } catch (error) {
      toast.error(
        getApiErrorMessage(error, "Không thể tạo lại link thanh toán"),
      );
    } finally {
      setRetryingPayment(false);
    }
  };

  const handlePayClinicalOrder = async (orderId) => {
    setPayingOrderId(orderId);
    try {
      const res = await paymentService.createClinicalPaymentUrl(orderId);
      if (res?.payment_url) {
        window.location.assign(res.payment_url);
      } else {
        toast.error("Không nhận được link thanh toán cận lâm sàng");
      }
    } catch (error) {
      toast.error(
        getApiErrorMessage(error, "Không thể tạo link thanh toán dịch vụ"),
      );
    } finally {
      setPayingOrderId(null);
    }
  };

  const handleSubmitReview = async () => {
    if (rating === 0) {
      toast.error("Vui lòng chọn số sao");
      return;
    }

    setSubmitting(true);
    try {
      if (review && editing) {
        const updated = await reviewService.updateReview(review.id, {
          rating,
          comment: comment.trim() || undefined,
        });
        setReview(updated);
        setEditing(false);
        toast.success("Đã cập nhật đánh giá");
      } else {
        const created = await reviewService.createReview({
          appointment_id: appointment.id,
          rating,
          comment: comment.trim() || undefined,
        });
        setReview(created);
        toast.success("Đánh giá thành công");
      }
    } catch (error) {
      toast.error(getApiErrorMessage(error, "Không gửi được đánh giá"));
    } finally {
      setSubmitting(false);
    }
  };

  if (loading) {
    return (
      <PatientLayout>
        <div className="patient-appointment-detail-page apd-state-card">
          <div className="patient-appointments-spinner" aria-hidden="true" />
          <p>Đang tải chi tiết lịch hẹn...</p>
        </div>
      </PatientLayout>
    );
  }

  if (!appointment) {
    return (
      <PatientLayout>
        <div className="patient-appointment-detail-page apd-state-card apd-state-card--empty">
          <CalendarDays size={40} aria-hidden="true" />
          <h2>Không tìm thấy lịch hẹn</h2>
          <p>Lịch hẹn này có thể đã bị xóa hoặc bạn không có quyền truy cập.</p>
          <Link to="/patient/appointments" className="apd-btn apd-btn--secondary">
            <ArrowLeft size={16} aria-hidden="true" />
            Quay lại danh sách lịch hẹn
          </Link>
        </div>
      </PatientLayout>
    );
  }

  const canCancel =
    appointment.status === "PENDING" || appointment.status === "CONFIRMED";
  const isCompleted = appointment.status === "COMPLETED";
  const consultationRoom = getConsultationRoomState(appointment);
  const consultationPaymentPending = isConsultationPaymentPending(appointment);
  const statusClass = STATUS_CLASS[appointment.status] || "pending";
  const canRetryBase = canRetryPayment(clinicInvoice, appointment.status);
  const onlinePaymentRetry =
    isConsultationPaymentPending(appointment) &&
    clinicInvoice?.payment_status === "UNPAID";
  const canRetry = canRetryBase || onlinePaymentRetry;
  const paymentBadge = onlinePaymentRetry
    ? { label: "Chưa thanh toán", className: "unpaid", type: "warning" }
    : getPaymentBadge(clinicInvoice, appointment.status);
  const activeClinicalOrders = clinicalOrders.filter((order) => order.status !== "CANCELLED");
  const getClinicalOrderAmount = (order) =>
    order.payment?.amount != null
      ? Number(order.payment.amount)
      : (order.results || []).reduce((sum, item) => sum + Number(item.price || 0), 0);
  const clinicalTotal = activeClinicalOrders.reduce(
    (sum, order) => sum + getClinicalOrderAmount(order),
    0,
  );
  const consultationFee = Number(appointment.consultation_fee || 0);
  const totalAmount = consultationFee + clinicalTotal;
  const clinicUnpaid =
    clinicInvoice?.payment_status === "UNPAID"
      ? Number(clinicInvoice.amount || consultationFee)
      : 0;
  const clinicalUnpaid = activeClinicalOrders
    .filter((order) => ["UNPAID", "EXPIRED"].includes(order.payment?.status))
    .reduce((sum, order) => sum + getClinicalOrderAmount(order), 0);
  const totalUnpaid = clinicUnpaid + clinicalUnpaid;
  const statusMessage = {
    CONFIRMED:
      appointment.consultation_type === "ONLINE"
        ? "Lịch tư vấn trực tuyến đã được xác nhận. Bạn có thể vào phòng tư vấn trước giờ hẹn 15 phút."
        : "Lịch khám đã được xác nhận. Vui lòng đến đúng giờ để nhân viên check-in.",
    CHECKED_IN: "Bạn đã check-in và đang chờ được cấp số.",
    WAITING: "Bạn đang chờ khám.",
    CALLED: `Đến lượt bạn. Vui lòng đến ${appointment.room ? `phòng ${appointment.room}` : "phòng khám"}.`,
    IN_PROGRESS: "Bác sĩ đang thực hiện lượt khám của bạn.",
    COMPLETED: "Lượt khám đã hoàn thành.",
    NO_SHOW: "Lịch khám được ghi nhận là không đến.",
  }[appointment.status];

  const isOnline = appointment.consultation_type === "ONLINE";

  return (
    <PatientLayout>
      <div className="patient-appointment-detail-page">
        <header className="apd-header">
          <div className="apd-header-main">
            <Link to="/patient/appointments" className="apd-back-link">
              <ArrowLeft size={16} aria-hidden="true" />
              Quay lại danh sách lịch hẹn
            </Link>
            <p className="apd-eyebrow">CHI TIẾT LỊCH HẸN</p>
            <div className="apd-title-row">
              <h1 className="apd-title">
                Lịch khám #{appointment.booking_code}
              </h1>
              <span className={`appointment-status apd-status ${statusClass}`}>
                {STATUS_LABEL[appointment.status]}
              </span>
            </div>
            <p className="apd-subtitle">
              {appointment.date_display} · {appointment.time} ·{" "}
              {isOnline ? "Tư vấn trực tuyến" : "Khám trực tiếp tại phòng khám"}
            </p>
          </div>
        </header>

        <div className="apd-grid">
          <div className="apd-main">
            {/* Thông tin lịch khám */}
            <section className="apd-card" aria-label="Thông tin lịch khám">
              <div className="apd-card-head">
                <CalendarDays size={18} aria-hidden="true" />
                <h2>Thông tin lịch khám</h2>
              </div>
              <div className="apd-info-grid">
                <InfoTile
                  icon={<Stethoscope size={17} />}
                  label="Bác sĩ phụ trách"
                  value={appointment.doctor_name}
                />
                <InfoTile
                  icon={isOnline ? <Video size={17} /> : <Building2 size={17} />}
                  label="Hình thức khám"
                  value={isOnline ? "Tư vấn trực tuyến" : "Trực tiếp tại phòng khám"}
                />
                <InfoTile
                  icon={<FileText size={17} />}
                  label="Chuyên khoa"
                  value={appointment.specialty}
                />
                <InfoTile
                  icon={<MapPin size={17} />}
                  label="Cơ sở / Phòng khám"
                  value={appointment.clinic}
                />
                <InfoTile
                  icon={<Clock size={17} />}
                  label="Thời gian hẹn"
                  value={`${appointment.date_display} · ${appointment.time}`}
                />
                <InfoTile
                  icon={<UserRound size={17} />}
                  label="Bệnh nhân"
                  value={appointment.patient_name}
                />
                <InfoTile
                  icon={<FileText size={17} />}
                  label="Lý do khám"
                  value={appointment.reason || "Không có ghi chú"}
                  fullWidth
                />
              </div>
            </section>

            {/* Buổi tư vấn trực tuyến */}
            {consultationRoom.isOnline && (consultationRoom.canJoin || consultationRoom.completed) && (
              <section className="apd-card apd-card--highlight" aria-label="Buổi tư vấn trực tuyến">
                <div className="apd-card-head">
                  <Video size={18} aria-hidden="true" />
                  <h2>Buổi tư vấn trực tuyến</h2>
                </div>
                {consultationRoom.completed ? (
                  <>
                    <p className="apd-text">
                      Buổi tư vấn đã kết thúc. Bạn có thể xem lại thời lượng và thông tin phiên tư vấn.
                    </p>
                    <div className="apd-inline-actions">
                      <Link
                        className="apd-btn apd-btn--secondary"
                        to={`/consultations/${appointment.id}/ended`}
                      >
                        Xem kết quả buổi tư vấn
                      </Link>
                    </div>
                  </>
                ) : consultationPaymentPending ? (
                  <>
                    <p className="apd-text">
                      Lịch tư vấn trực tuyến cần được thanh toán trước khi vào phòng. Vui lòng thanh toán phí khám để mở phòng tư vấn.
                    </p>
                    {clinicInvoice?.payment_status === "UNPAID" && (
                      <div className="apd-inline-actions">
                        <button
                          type="button"
                          className="apd-btn apd-btn--primary"
                          disabled={retryingPayment}
                          onClick={handleRetryPayment}
                        >
                          {retryingPayment ? "Đang chuyển tiếp..." : "Thanh toán ngay"}
                        </button>
                      </div>
                    )}
                  </>
                ) : (
                  <>
                    <p className="apd-text">
                      {appointment.status === "IN_PROGRESS"
                        ? "Buổi tư vấn đang diễn ra. Bạn có thể vào lại phòng nếu đã rời."
                        : "Phòng tư vấn mở 15 phút trước giờ hẹn. Hãy cho phép trình duyệt sử dụng camera và microphone."}
                    </p>
                    <div className="apd-inline-actions">
                      <Link
                        className="apd-btn apd-btn--primary"
                        to={`/consultations/${appointment.id}`}
                      >
                        <Video size={16} aria-hidden="true" />
                        Vào phòng tư vấn
                      </Link>
                    </div>
                  </>
                )}
              </section>
            )}

            {/* Tiến trình khám & hàng đợi */}
            {statusMessage && (
              <section className="apd-card" aria-live="polite">
                <div className="apd-card-head">
                  <Clock size={18} aria-hidden="true" />
                  <h2>Tiến trình khám</h2>
                </div>
                <p className="apd-text apd-status-note">{statusMessage}</p>
                {!isOnline && queuePosition?.queue_number && (
                  <div className="apd-queue-grid">
                    <div className="apd-queue-item is-mine">
                      <span>STT của bạn</span>
                      <strong>#{String(queuePosition.queue_number).padStart(2, "0")}</strong>
                    </div>
                    <div className="apd-queue-item">
                      <span>Đang khám / đã gọi</span>
                      <strong>
                        {queuePosition.current_queue_number
                          ? `#${String(queuePosition.current_queue_number).padStart(2, "0")}`
                          : "Chưa có"}
                      </strong>
                    </div>
                    <div className="apd-queue-item">
                      <span>Còn trước bạn</span>
                      <strong>{queuePosition.people_ahead} người</strong>
                    </div>
                  </div>
                )}
              </section>
            )}

            {/* Form đổi lịch */}
            {showReschedule && (
              <form
                className="apd-card apd-card--reschedule"
                onSubmit={handleReschedule}
              >
                <div className="apd-card-head">
                  <CalendarDays size={18} aria-hidden="true" />
                  <div>
                    <h2>Đổi lịch khám</h2>
                    <p className="apd-card-sub">Chọn một khung giờ còn trống của bác sĩ này.</p>
                  </div>
                </div>

                {appointment.status === "CONFIRMED" && (
                  <div className="appointment-reschedule-notice" role="status">
                    Bác sĩ cần xác nhận lại khung giờ mới. Sau khi gửi yêu cầu, lịch sẽ ở trạng thái chờ xác nhận.
                  </div>
                )}

                {scheduleOptions.length ? (
                  <>
                    <label className="appointment-reschedule-label" htmlFor="reschedule-slot">
                      Khung giờ mới
                    </label>
                    <select
                      id="reschedule-slot"
                      className="appointment-reschedule-select"
                      value={selectedScheduleId}
                      onChange={(event) => setSelectedScheduleId(event.target.value)}
                      required
                    >
                      {scheduleOptions.map((slot) => (
                        <option key={slot.id} value={slot.id}>
                          {slot.date_display} · {slot.time} ·{" "}
                          {slot.consultation_type === "ONLINE"
                            ? "Trực tuyến"
                            : "Trực tiếp"}{" "}
                          · Còn {slot.remaining} chỗ
                        </option>
                      ))}
                    </select>
                    <div className="apd-inline-actions apd-inline-actions--end">
                      <button
                        type="button"
                        className="apd-btn apd-btn--secondary"
                        onClick={() => setShowReschedule(false)}
                        disabled={rescheduling}
                      >
                        Đóng
                      </button>
                      <button
                        type="submit"
                        className="apd-btn apd-btn--primary"
                        disabled={rescheduling || !selectedScheduleId}
                      >
                        {rescheduling ? "Đang cập nhật..." : "Xác nhận đổi lịch"}
                      </button>
                    </div>
                  </>
                ) : (
                  <div className="appointment-reschedule-empty">
                    <p>Hiện chưa có khung giờ trống khác cho bác sĩ này.</p>
                    <button
                      type="button"
                      className="apd-btn apd-btn--secondary"
                      onClick={() => setShowReschedule(false)}
                    >
                      Đóng
                    </button>
                  </div>
                )}
              </form>
            )}

            {/* Cận lâm sàng được chỉ định */}
            {activeClinicalOrders.length > 0 && (
              <section className="apd-card" aria-label="Dịch vụ cận lâm sàng được chỉ định">
                <div className="apd-card-head">
                  <FlaskConical size={18} aria-hidden="true" />
                  <h2>Dịch vụ cận lâm sàng được chỉ định</h2>
                  <span className="apd-count-pill">{activeClinicalOrders.length} phiếu</span>
                </div>
                <div className="apd-clinical-list">
                  {activeClinicalOrders.map((order) => {
                    const amount = getClinicalOrderAmount(order);
                    const payStatus = order.payment?.status || "UNPAID";
                    const isPaid = payStatus === "PAID";
                    const canPay =
                      ["UNPAID", "EXPIRED", "FAILED"].includes(payStatus) && amount > 0;
                    const serviceNames = (order.results || [])
                      .map((item) => item.test_name || item.service_name)
                      .filter(Boolean)
                      .join(", ");
                    return (
                      <div key={order.id} className="apd-clinical-item">
                        <div className="apd-clinical-item-head">
                          <div>
                            <span className="apd-clinical-type">
                              {CLINICAL_TYPE_LABEL[order.service_type] || order.service_type}
                            </span>
                            <strong>{serviceNames || `Phiếu #${order.id}`}</strong>
                          </div>
                          <span
                            className={`payment-status-badge payment-status-badge--${isPaid ? "paid" : "unpaid"}`}
                          >
                            {isPaid
                              ? "Đã thanh toán"
                              : payStatus === "REFUNDED"
                                ? "Đã hoàn tiền"
                                : "Chưa thanh toán"}
                          </span>
                        </div>
                        <div className="apd-clinical-item-foot">
                          <span className="apd-clinical-price">
                            Chi phí: <strong>{formatClinicalPrice(amount)}</strong>
                          </span>
                          {canPay && (
                            <button
                              type="button"
                              className="apd-btn apd-btn--primary apd-btn--sm"
                              disabled={payingOrderId === order.id}
                              onClick={() => handlePayClinicalOrder(order.id)}
                            >
                              {payingOrderId === order.id
                                ? "Đang chuyển tiếp..."
                                : "Thanh toán dịch vụ"}
                            </button>
                          )}
                        </div>
                      </div>
                    );
                  })}
                </div>
              </section>
            )}

            {/* Đánh giá bác sĩ */}
            {isCompleted && (
              <section id="review-section" className="apd-card apd-review-card">
                <div className="apd-card-head">
                  <Star size={18} aria-hidden="true" />
                  <h2>Đánh giá bác sĩ</h2>
                </div>

                {reviewLoading ? (
                  <p className="apd-text">Đang tải đánh giá...</p>
                ) : review && !editing ? (
                  <div className="review-display">
                    <div className="review-stars-display">
                      {[1, 2, 3, 4, 5].map((star) => (
                        <Star
                          key={star}
                          size={22}
                          fill={star <= review.rating ? "#f5a623" : "none"}
                          color={star <= review.rating ? "#f5a623" : "#cbd5e1"}
                        />
                      ))}
                      <span className="review-rating-text">
                        {review.rating}/5
                      </span>
                    </div>
                    {review.comment && (
                      <p className="review-comment">{review.comment}</p>
                    )}
                    <p className="review-date">
                      Đánh giá lúc:{" "}
                      {new Date(review.created_at).toLocaleDateString("vi-VN")}
                    </p>
                    <button
                      type="button"
                      className="apd-btn apd-btn--secondary"
                      onClick={() => setEditing(true)}
                    >
                      Sửa đánh giá
                    </button>
                  </div>
                ) : (
                  <div className="review-form">
                    <label>Chọn số sao:</label>
                    <StarRating
                      value={rating}
                      onChange={setRating}
                      disabled={submitting}
                    />

                    <label htmlFor="review-comment">
                      Nhận xét (không bắt buộc):
                    </label>
                    <textarea
                      id="review-comment"
                      className="review-textarea"
                      rows={3}
                      maxLength={2000}
                      value={comment}
                      onChange={(e) => setComment(e.target.value)}
                      placeholder="Chia sẻ trải nghiệm của bạn..."
                      disabled={submitting}
                    />

                    <div className="review-form-actions">
                      <button
                        type="button"
                        className="apd-btn apd-btn--primary"
                        disabled={submitting || rating === 0}
                        onClick={handleSubmitReview}
                      >
                        {submitting
                          ? "Đang gửi..."
                          : editing
                            ? "Cập nhật"
                            : "Gửi đánh giá"}
                      </button>
                      {editing && (
                        <button
                          type="button"
                          className="apd-btn apd-btn--secondary"
                          onClick={() => {
                            setEditing(false);
                            setRating(review.rating);
                            setComment(review.comment || "");
                          }}
                        >
                          Hủy
                        </button>
                      )}
                    </div>
                  </div>
                )}
              </section>
            )}

            {/* Bệnh án & đơn thuốc */}
            {isCompleted && medicalRecord && (
              <>
                <section className="apd-card" aria-label="Bệnh án">
                  <div className="apd-card-head">
                    <FileText size={18} aria-hidden="true" />
                    <h2>Bệnh án</h2>
                  </div>
                  <DetailRow label="Chẩn đoán" value={medicalRecord.diagnosis} />
                  <DetailRow label="Kết luận" value={medicalRecord.conclusion} />
                  <div className="apd-inline-actions">
                    <Link
                      to={`/patient/medical-records/${medicalRecord.id}`}
                      className="apd-btn apd-btn--soft"
                    >
                      Xem chi tiết bệnh án
                    </Link>
                  </div>
                </section>

                <PatientPrescriptionView
                  key={medicalRecord.id}
                  medicalRecordId={medicalRecord.id}
                  hasPrescription={medicalRecord.has_prescription}
                />
              </>
            )}
          </div>

          {/* Cột tóm tắt thanh toán & hành động */}
          <aside className="apd-aside">
            <section className="apd-card apd-summary-card" aria-label="Chi phí và thanh toán">
              <div className="apd-card-head">
                <CreditCard size={18} aria-hidden="true" />
                <h2>Chi phí & thanh toán</h2>
              </div>

              <div className="apd-summary-rows">
                <DetailRow
                  label="Phí khám ban đầu"
                  value={formatClinicalPrice(consultationFee)}
                />
                {activeClinicalOrders.length > 0 && (
                  <DetailRow
                    label={`Cận lâm sàng (${activeClinicalOrders.length})`}
                    value={formatClinicalPrice(clinicalTotal)}
                  />
                )}
                <div className="apd-summary-total">
                  <span>Tổng cộng</span>
                  <strong>{formatClinicalPrice(totalAmount)}</strong>
                </div>
                {totalUnpaid > 0 && (
                  <div className="apd-summary-unpaid">
                    <span>Còn cần thanh toán</span>
                    <strong>{formatClinicalPrice(totalUnpaid)}</strong>
                  </div>
                )}
              </div>

              {clinicInvoice && (
                <div className="apd-invoice-box">
                  <div className="apd-invoice-row">
                    <span>Trạng thái phí khám</span>
                    {paymentBadge && (
                      <span
                        className={`payment-status-badge payment-status-badge--${paymentBadge.className}`}
                      >
                        {paymentBadge.label}
                      </span>
                    )}
                  </div>
                  {canRetry && appointment.status === "PENDING" && (
                    <div className="apd-invoice-row">
                      <span>Thời gian còn lại</span>
                      <span className="payment-countdown-text">
                        {formatCountdown(remainingSeconds)}
                      </span>
                    </div>
                  )}
                  {canRetry && (
                    <button
                      type="button"
                      className="apd-btn apd-btn--primary apd-btn--block"
                      disabled={retryingPayment}
                      onClick={handleRetryPayment}
                    >
                      {retryingPayment ? "Đang chuyển tiếp..." : "Thanh toán lại"}
                    </button>
                  )}
                </div>
              )}
            </section>

            {canCancel && (
              <section className="apd-card apd-actions-card" aria-label="Thao tác lịch hẹn">
                <h2>Thao tác</h2>
                <button
                  type="button"
                  className="apd-btn apd-btn--soft apd-btn--block"
                  disabled={loadingSchedules || rescheduling}
                  onClick={handleOpenReschedule}
                >
                  <CalendarDays size={16} aria-hidden="true" />
                  {loadingSchedules ? "Đang tải khung giờ..." : "Đổi lịch khám"}
                </button>
                <button
                  type="button"
                  className="apd-btn apd-btn--danger apd-btn--block"
                  disabled={cancelling}
                  onClick={handleCancel}
                >
                  {cancelling ? "Đang hủy..." : "Hủy lịch hẹn"}
                </button>
              </section>
            )}
          </aside>
        </div>
      </div>
    </PatientLayout>
  );
}

export default AppointmentDetail;
