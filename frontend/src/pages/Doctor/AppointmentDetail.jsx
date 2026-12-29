import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { Link, useParams, useSearchParams } from "react-router-dom";
import {
  ArrowLeft,
  Building2,
  CalendarDays,
  ClipboardPlus,
  Clock3,
  Stethoscope,
} from "lucide-react";
import toast from "react-hot-toast";
import DoctorLayout from "../../components/doctor-dashboard/layout/DoctorLayout";
import DoctorPatientInfo from "../../components/doctor-dashboard/DoctorPatientInfo";
import MedicalRecordForm from "../../components/doctor-dashboard/MedicalRecordForm";
import MedicalRecordAddenda from "../../components/doctor-dashboard/MedicalRecordAddenda";
import FollowUpCard from "../../components/doctor-dashboard/FollowUpCard";
import PrescriptionForm from "../../components/doctor-dashboard/PrescriptionForm";
import AppointmentClinicalOrders from "../../components/doctor-dashboard/AppointmentClinicalOrders";
import DoctorHealthRecordSummary from "../../components/doctor-dashboard/DoctorHealthRecordSummary";
import DoctorPreviousVisits from "../../components/doctor-dashboard/DoctorPreviousVisits";
import CollapseToggle from "../../components/doctor-dashboard/CollapseToggle";
import StatusBadge from "../../components/ui/StatusBadge";
import appointmentService, { STATUS_LABEL } from "../../services/appointment.service";
import medicalRecordService from "../../services/medical-record.service";
import prescriptionService from "../../services/prescription.service";
import healthRecordService from "../../services/health-record.service";
import { getApiErrorMessage } from "../../api/axios";
import { isExamDay } from "../../utils/booking";
import {
  getConsultationRoomState,
  isConsultationPaymentPending,
} from "../../utils/consultation";
import { mapMedicalRecord } from "../../services/medical-record.service";
import "../../styles/appointment-detail-buttons.css";

function splitAppointmentReason(value, fallbackNote) {
  const rawReason = String(value || "").trim();
  const noteMatch = rawReason.match(/(?:^|\r?\n)\s*Ghi chú:\s*([\s\S]*)$/i);

  if (!noteMatch) {
    return {
      reason: rawReason || "—",
      note: fallbackNote || "—",
    };
  }

  return {
    reason: rawReason.slice(0, noteMatch.index).trim() || "—",
    note: fallbackNote || noteMatch[1].trim() || "—",
  };
}

function AppointmentDetail() {
  const { id } = useParams();
  const [searchParams] = useSearchParams();
  const autoStartExam = searchParams.get("exam") === "1";
  const autoPrescribe = searchParams.get("prescribe") === "1";
  const clinicalResultsReady = searchParams.get("clinicalResultsReady");
  const highlightOrderIds = clinicalResultsReady
    ? clinicalResultsReady
        .split(",")
        .map((value) => Number(value))
        .filter((value) => Number.isInteger(value) && value > 0)
    : [];

  const [appointment, setAppointment] = useState(null);
  const [medicalRecord, setMedicalRecord] = useState(null);
  const [prescription, setPrescription] = useState(null);
  const [loadedKey, setLoadedKey] = useState(null);
  const [reloadToken, setReloadToken] = useState(0);
  const [updating, setUpdating] = useState(false);
  const [examStarted, setExamStarted] = useState(false);
  const [prescriptionStep, setPrescriptionStep] = useState(false);
  const [prescriptionSkipped, setPrescriptionSkipped] = useState(false);
  const [clinicalOrderSummary, setClinicalOrderSummary] = useState(null);
  const [healthRecord, setHealthRecord] = useState({ allergies: [], history: [], conditions: [], vitals: [] });
  const [healthRecordLoading, setHealthRecordLoading] = useState(true);
  const [healthRecordError, setHealthRecordError] = useState("");
  const [previousVisits, setPreviousVisits] = useState([]);
  const [previousVisitsLoading, setPreviousVisitsLoading] = useState(true);
  const [previousVisitsError, setPreviousVisitsError] = useState("");
  const [examInfoExpanded, setExamInfoExpanded] = useState(true);

  const requestKey = `${id}|${reloadToken}`;
  const loading = loadedKey !== requestKey;

  const canStartExam = useMemo(() => {
    if (!appointment) return false;
    return (
      appointment.status === "CALLED" && isExamDay(appointment.work_date)
    );
  }, [appointment]);

  const showMedicalForm = useMemo(() => {
    if (!appointment) return false;
    if (medicalRecord) return true;
    return (
      (examStarted && appointment.status === "IN_PROGRESS") ||
      appointment.status === "COMPLETED" ||
      (appointment.consultation_type === "ONLINE" &&
        appointment.consultation_completed)
    );
  }, [appointment, medicalRecord, examStarted]);

  const showPrescriptionForm = useMemo(() => {
    if (!medicalRecord || prescriptionSkipped) return false;
    if (prescription) return true;
    return prescriptionStep || (autoPrescribe && !prescription);
  }, [autoPrescribe, medicalRecord, prescription, prescriptionStep, prescriptionSkipped]);

  const autoStartRef = useRef(null);
  const startingRef = useRef(false);

  useEffect(() => {
    let cancelled = false;

    appointmentService.getAppointmentById(id).then(
      (data) => {
        if (cancelled) return undefined;

        setAppointment(data);

        setHealthRecordLoading(true);
        setHealthRecordError("");
        setHealthRecord({ allergies: [], history: [], conditions: [], vitals: [] });
        setPreviousVisitsLoading(true);
        setPreviousVisitsError("");
        setPreviousVisits([]);

        healthRecordService
          .visits(data.patient_profile_id, { excludeAppointmentId: id })
          .then((visits) => {
            if (!cancelled) setPreviousVisits(Array.isArray(visits) ? visits : []);
          })
          .catch((error) => {
            if (!cancelled) {
              setPreviousVisitsError(
                getApiErrorMessage(error, "Không tải được lịch sử các lần khám trước"),
              );
            }
          })
          .finally(() => {
            if (!cancelled) setPreviousVisitsLoading(false);
          });

        return Promise.all([
          healthRecordService.list(data.patient_profile_id, "allergies"),
          healthRecordService.list(data.patient_profile_id, "history"),
          healthRecordService.list(data.patient_profile_id, "conditions"),
          healthRecordService.list(data.patient_profile_id, "vitals"),
        ])
          .then(([allergies, history, conditions, vitals]) => {
            if (!cancelled) {
              setHealthRecord({ allergies, history, conditions, vitals });
            }
          })
          .catch((error) => {
            if (!cancelled) {
              setHealthRecordError(
                getApiErrorMessage(error, "Không tải được hồ sơ sức khỏe"),
              );
            }
          })
          .finally(() => {
            if (!cancelled) setHealthRecordLoading(false);
          })
          .then(() => {
            if (cancelled) return undefined;
            return medicalRecordService.getByAppointmentId(id);
          })
          .then(
            (record) => {
              if (cancelled) return undefined;
              setMedicalRecord(record);
              setExamStarted(true);
              return prescriptionService
                .getByMedicalRecordId(record.id)
                .then((rx) => {
                  if (!cancelled) setPrescription(rx);
                })
                .catch((error) => {
                  if (cancelled) return;
                  if (error?.response?.status !== 404) {
                    toast.error(
                      getApiErrorMessage(error, "Không tải được đơn thuốc"),
                    );
                  }
                  setPrescription(null);
                });
            },
            (error) => {
              if (cancelled) return;
              if (error?.response?.status !== 404) {
                toast.error(getApiErrorMessage(error, "Không tải được bệnh án"));
              }
              setMedicalRecord(null);
              setPrescription(null);
              if (data?.exam_started_at && data.status === "IN_PROGRESS") {
                setExamStarted(true);
              }
            },
          )
          .finally(() => {
            // Giữ nguyên thời điểm kết thúc page-loading như HEAD: chỉ sau khi
            // hồ sơ sức khỏe, bệnh án và đơn thuốc đã hoàn tất (thành công hoặc lỗi).
            if (!cancelled) setLoadedKey(requestKey);
          });
      },
      (error) => {
        if (cancelled) return;
        setAppointment(null);
        toast.error(getApiErrorMessage(error, "Không tải được lịch hẹn"));
        setLoadedKey(requestKey);
      },
    );

    return () => {
      cancelled = true;
    };
  }, [id, requestKey]);

  const handleStartExam = async () => {
    if (!appointment?.id || updating || startingRef.current) return;

    startingRef.current = true;
    setUpdating(true);
    try {
      const updated = await appointmentService.startExam(appointment.id);
      setAppointment(updated);
      setExamStarted(true);
      toast.success("Đã bắt đầu khám");
    } catch (error) {
      toast.error(getApiErrorMessage(error, "Không bắt đầu được khám"));
    } finally {
      startingRef.current = false;
      setUpdating(false);
    }
  };

  useEffect(() => {
    if (!autoStartExam || !appointment || loading) return;
    if (!canStartExam || medicalRecord || appointment.exam_started_at) return;
    if (autoStartRef.current === appointment.id) return;

    // Chỉ tự động bắt đầu khám một lần cho mỗi lịch hẹn, tránh gọi lặp hành động lâm sàng
    autoStartRef.current = appointment.id;

    (async () => {
      if (startingRef.current) return;
      startingRef.current = true;
      try {
        const updated = await appointmentService.startExam(appointment.id);
        setAppointment(updated);
        setExamStarted(true);
        toast.success("Đã bắt đầu khám");
      } catch (error) {
        toast.error(getApiErrorMessage(error, "Không bắt đầu được khám"));
      } finally {
        startingRef.current = false;
      }
    })();
  }, [appointment, autoStartExam, canStartExam, loading, medicalRecord]);

  const handleStatus = async (nextStatus) => {
    const label = STATUS_LABEL[nextStatus] || nextStatus;
    const ok = window.confirm(
      `Chuyển lịch ${appointment.booking_code} sang "${label}"?`,
    );
    if (!ok) return;

    setUpdating(true);
    try {
      if (nextStatus === "COMPLETED") {
        await appointmentService.performAction(appointment.id, "complete");
      } else {
        await appointmentService.updateStatus(appointment.id, nextStatus);
      }
      toast.success("Đã cập nhật trạng thái");
      setReloadToken((token) => token + 1);
    } catch (error) {
      toast.error(getApiErrorMessage(error, "Không cập nhật được"));
    } finally {
      setUpdating(false);
    }
  };

  const handleRecordSaved = async (record) => {
    if (record) {
      setMedicalRecord(mapMedicalRecord(record));
    }
    setReloadToken((token) => token + 1);
  };

  const handlePrescriptionSaved = async () => {
    setReloadToken((token) => token + 1);
  };

  const handleFollowUpSaved = (record) => {
    if (record) setMedicalRecord(mapMedicalRecord(record));
  };

  const handleSkipPrescription = () => {
    setPrescriptionSkipped(true);
    setPrescriptionStep(false);
    toast.success("Đã bỏ qua kê thuốc cho lần khám này");
  };

  const handleClinicalOrdersChange = useCallback(({ appointmentId, orders }) => {
    const incomplete = orders.filter((order) =>
      ["PENDING", "IN_PROGRESS"].includes(order.status),
    ).length;
    setClinicalOrderSummary({
      appointmentId: Number(appointmentId),
      total: orders.length,
      incomplete,
    });
    if (incomplete > 0) setPrescriptionStep(false);
  }, []);

  if (loading) {
    return (
      <DoctorLayout title="Chi tiết lịch hẹn">
        <div className="doctor-page">
          <p>Đang tải...</p>
        </div>
      </DoctorLayout>
    );
  }

  if (!appointment) {
    return (
      <DoctorLayout title="Chi tiết lịch hẹn">
        <div className="doctor-page">
          <div className="doctor-card">
            <h2>Không tìm thấy lịch hẹn</h2>
            <Link to="/doctor/appointments" className="admin-btn admin-btn-secondary">
              Quay lại danh sách
            </Link>
          </div>
        </div>
      </DoctorLayout>
    );
  }

  const examInformation = splitAppointmentReason(
    appointment.reason,
    appointment.note,
  );
  const consultationRoom = getConsultationRoomState(appointment);
  const consultationPaymentPending =
    isConsultationPaymentPending(appointment);
  const currentClinicalSummary =
    clinicalOrderSummary?.appointmentId === Number(appointment.id)
      ? clinicalOrderSummary
      : null;
  const incompleteClinicalOrderCount = currentClinicalSummary
    ? currentClinicalSummary.incomplete
    : Number(appointment.incomplete_clinical_order_count || 0);

  return (
    <DoctorLayout title="Chi tiết lịch hẹn">
      <div className="doctor-page doctor-appointment-detail-page">
        <div className="doctor-appointment-detail-heading">
          <div>
            <div className="doctor-appointment-title-line">
              <h2>Chi tiết lịch hẹn #{appointment.booking_code}</h2>
              <StatusBadge status={appointment.status} />
            </div>
          </div>
          <Link
            to="/doctor/appointments"
            className="admin-btn admin-btn-secondary doctor-appointment-back"
          >
            <ArrowLeft size={16} />
            Quay lại danh sách
          </Link>
        </div>

        <section
          className="doctor-appointment-summary"
          aria-label="Thông tin lịch khám"
        >
          <div className="doctor-appointment-summary-item">
            <span className="doctor-appointment-summary-icon" aria-hidden="true"><Stethoscope size={19} /></span>
            <div><span>Hình thức khám</span><strong>{appointment.consultation_type === "ONLINE" ? "Tư vấn trực tuyến" : "Trực tiếp"}</strong></div>
          </div>
          <div className="doctor-appointment-summary-item">
            <span className="doctor-appointment-summary-icon" aria-hidden="true">
              <CalendarDays size={19} />
            </span>
            <div>
              <span>Ngày khám</span>
              <strong>{appointment.date_display || "—"}</strong>
            </div>
          </div>
          <div className="doctor-appointment-summary-item">
            <span className="doctor-appointment-summary-icon" aria-hidden="true">
              <Clock3 size={19} />
            </span>
            <div>
              <span>Khung giờ</span>
              <strong>{appointment.time || "—"}</strong>
            </div>
          </div>
          <div className="doctor-appointment-summary-item">
            <span className="doctor-appointment-summary-icon" aria-hidden="true">
              <Building2 size={19} />
            </span>
            <div>
              <span>Phòng khám</span>
              <strong>{appointment.clinic || "—"}</strong>
            </div>
          </div>
          <div className="doctor-appointment-summary-item">
            <span className="doctor-appointment-summary-icon" aria-hidden="true">
              <Stethoscope size={19} />
            </span>
            <div>
              <span>Chuyên khoa</span>
              <strong>{appointment.specialty || "—"}</strong>
            </div>
          </div>
        </section>

        <div className="doctor-appointment-content-grid">
          <DoctorPatientInfo data={appointment} />

          <section className="doctor-appointment-panel doctor-exam-info-card">
            <div className="doctor-appointment-panel-title">
              <span className="doctor-appointment-panel-icon" aria-hidden="true">
                <ClipboardPlus size={18} />
              </span>
              <h4>Thông tin khám</h4>
              <CollapseToggle
                expanded={examInfoExpanded}
                label="thông tin khám"
                onToggle={() => setExamInfoExpanded((value) => !value)}
              />
            </div>

            <div
              className="doctor-exam-info-content"
              hidden={!examInfoExpanded}
            >
              <div className="doctor-compact-info-list doctor-exam-info-list">
                <div className="doctor-compact-info-row doctor-compact-info-row--stacked">
                  <span>Lý do khám</span>
                  <strong>{examInformation.reason}</strong>
                </div>
                <div className="doctor-compact-info-row">
                  <span>Phí khám</span>
                  <strong className="doctor-appointment-fee">
                    {Number(appointment.consultation_fee || 0).toLocaleString(
                      "vi-VN",
                    )}{" "}
                    đ
                  </strong>
                </div>
                <div className="doctor-compact-info-row doctor-compact-info-row--stacked">
                  <span>Ghi chú</span>
                  <strong>{examInformation.note}</strong>
                </div>
              </div>

              <div className="doctor-appointment-actions">
              {appointment.status === "PENDING" && (
                <>
                  <button
                    type="button"
                    className="admin-btn admin-btn-primary"
                    disabled={updating}
                    onClick={() => handleStatus("CONFIRMED")}
                  >
                    Xác nhận khám
                  </button>
                  <button
                    type="button"
                    className="admin-btn admin-btn-danger"
                    disabled={updating}
                    onClick={() => handleStatus("CANCELLED")}
                  >
                    Hủy
                  </button>
                </>
              )}

              {consultationRoom.canJoin && (
                <>
                  <p className="doctor-appointment-action-note">
                    {consultationPaymentPending
                      ? "Lịch tư vấn trực tuyến chưa được thanh toán. Bệnh nhân cần hoàn tất phí khám trước khi vào phòng."
                      : appointment.status === "IN_PROGRESS"
                        ? "Buổi tư vấn trực tuyến đang diễn ra. Bác sĩ có thể vào lại phòng nếu đã rời."
                        : "Lịch tư vấn trực tuyến đã xác nhận. Bác sĩ và bệnh nhân có thể vào phòng trước giờ hẹn 15 phút."}
                  </p>
                  {!consultationPaymentPending && (
                    <Link className="admin-btn admin-btn-primary" to={`/consultations/${appointment.id}`}>
                      Vào phòng tư vấn
                    </Link>
                  )}
                </>
              )}

              {consultationRoom.completed && (
                <Link className="admin-btn admin-btn-secondary" to={`/consultations/${appointment.id}/ended`}>
                  Xem kết quả buổi tư vấn
                </Link>
              )}

              {appointment.status === "CONFIRMED" &&
                !medicalRecord &&
                !examStarted && (
                  <>
                    {!consultationRoom.isOnline && (
                      <p className="doctor-appointment-action-note">
                        Chờ nhân viên check-in và đưa bệnh nhân vào hàng đợi.
                      </p>
                    )}
                    <button
                      type="button"
                      className="admin-btn admin-btn-danger"
                      disabled={updating}
                      onClick={() => handleStatus("CANCELLED")}
                    >
                      Hủy
                    </button>
                  </>
                )}

              {appointment.status === "WAITING" && (
                <button
                  type="button"
                  className="admin-btn admin-btn-primary"
                  disabled={updating}
                  onClick={async () => {
                    setUpdating(true);
                    try {
                      await appointmentService.performAction(appointment.id, "call");
                      setReloadToken((token) => token + 1);
                    } catch (error) {
                      toast.error(getApiErrorMessage(error, "Không gọi được bệnh nhân"));
                    } finally {
                      setUpdating(false);
                    }
                  }}
                >
                  Gọi bệnh nhân #{appointment.queue_number}
                </button>
              )}

              {appointment.status === "CALLED" && canStartExam && (
                <button
                  type="button"
                  className="admin-btn admin-btn-primary"
                  disabled={updating}
                  onClick={handleStartExam}
                >
                  {updating ? "Đang lưu..." : "Bắt đầu khám"}
                </button>
              )}

              {appointment.status === "IN_PROGRESS" &&
                examStarted &&
                !medicalRecord && (
                  <button
                    type="button"
                    className="admin-btn admin-btn-secondary"
                    onClick={() => setExamStarted(false)}
                  >
                    Đóng form
                  </button>
                )}

              {medicalRecord &&
                !prescription &&
                !prescriptionStep &&
                !prescriptionSkipped && (
                  <button
                    type="button"
                    className="admin-btn admin-btn-primary"
                    disabled={incompleteClinicalOrderCount > 0}
                    onClick={() => setPrescriptionStep(true)}
                  >
                    Kê đơn thuốc
                  </button>
                )}

              {medicalRecord && (
                (appointment.status === "IN_PROGRESS" ||
                  (appointment.consultation_type === "ONLINE" &&
                    appointment.consultation_completed &&
                    appointment.status === "CONFIRMED")) && (
                <>
                  <button
                    type="button"
                    className="admin-btn admin-btn-primary doctor-complete-exam-btn"
                    disabled={
                      updating ||
                      incompleteClinicalOrderCount > 0 ||
                      !medicalRecord.diagnosis?.trim()
                    }
                    onClick={() => handleStatus("COMPLETED")}
                  >
                    {updating ? "Đang lưu..." : "Hoàn thành khám"}
                  </button>
                  {incompleteClinicalOrderCount > 0 && (
                    <p className="doctor-appointment-action-note">
                      Đang chờ kết quả cận lâm sàng ({incompleteClinicalOrderCount} phiếu chưa hoàn tất). Bác sĩ có thể tiếp tục chẩn đoán và kê đơn sau khi nhân viên cập nhật kết quả.
                    </p>
                  )}
                  {incompleteClinicalOrderCount === 0 &&
                    !medicalRecord.diagnosis?.trim() && (
                      <p className="doctor-appointment-action-note">
                        Bổ sung chẩn đoán cuối cùng trong hồ sơ bệnh án để hoàn tất lượt khám.
                      </p>
                    )}
                </>
              ))}
              </div>
            </div>
          </section>
        </div>

        <DoctorHealthRecordSummary
          data={healthRecord}
          loading={healthRecordLoading}
          error={healthRecordError}
        />

        <DoctorPreviousVisits
          visits={previousVisits}
          loading={previousVisitsLoading}
          error={previousVisitsError}
        />

        {showMedicalForm && (
          <>
            <div className="doctor-card" style={{ marginTop: 20 }}>
              <MedicalRecordForm
                key={medicalRecord?.id || "new"}
                appointmentId={appointment.id}
                appointmentStatus={appointment.status}
                initialRecord={medicalRecord}
                onSaved={handleRecordSaved}
                readOnly={appointment.status === "CANCELLED" || medicalRecord?.status === "FINALIZED"}
              />
            </div>

            {medicalRecord?.status === "FINALIZED" ? (
              <div className="doctor-card" style={{ marginTop: 20 }}>
                <MedicalRecordAddenda
                  medicalRecordId={medicalRecord.id}
                  addenda={medicalRecord.addenda || []}
                />
              </div>
            ) : null}

            <div style={{ marginTop: 20 }}>
              <AppointmentClinicalOrders
                appointment={appointment}
                onOrdersChange={handleClinicalOrdersChange}
                highlightOrderIds={highlightOrderIds}
              />
            </div>
          </>
        )}

        {showPrescriptionForm && (
          <div className="doctor-card doctor-prescription-card-shell">
            <PrescriptionForm
              key={prescription?.id || "new"}
              medicalRecordId={medicalRecord.id}
              initialPrescription={prescription}
              onSaved={handlePrescriptionSaved}
              onSkip={handleSkipPrescription}
              readOnly={appointment.status === "CANCELLED"}
            />
          </div>
        )}

        {medicalRecord && (
          <FollowUpCard
            key={`${medicalRecord.id}-${medicalRecord.follow_up_date || "none"}`}
            medicalRecord={medicalRecord}
            onSaved={handleFollowUpSaved}
            readOnly={appointment.status === "CANCELLED"}
          />
        )}
      </div>
    </DoctorLayout>
  );
}

export default AppointmentDetail;
