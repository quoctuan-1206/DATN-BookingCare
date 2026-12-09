import { useState } from "react";
import { useNavigate } from "react-router-dom";
import {
  ArrowRight,
  CalendarDays,
  Clock3,
  MapPin,
  ShieldCheck,
} from "lucide-react";
import { getMinBookingDateYMD, minAdvanceNotice } from "../../utils/booking";
import DoctorDatePicker from "./DoctorDatePicker";
import {
  buildBookingRouteState,
  getAvailableSchedules,
} from "../../utils/doctor-detail";

function formatMoney(value) {
  return `${Number(value || 0).toLocaleString("vi-VN")} ₫`;
}

function BookingPanel({
  doctor,
  workplaces = [],
  selectedWorkplaceId,
  onWorkplaceChange,
  dateOptions = [],
  selectedDate,
  onDateChange,
  slots = [],
  selectedSchedule,
  onSelectSlot,
  scheduleLoading,
  scheduleError,
  onRetry,
  hasWorkplace,
}) {
  const navigate = useNavigate();
  const selectedWorkplace = workplaces.find(
    (workplace) => Number(workplace.id) === Number(selectedWorkplaceId),
  );
  const fee = Number(
    selectedWorkplace?.consultation_fee ?? doctor?.consultation_fee ?? 0,
  );
  const hasFee = Number.isFinite(fee) && fee > 0;
  const hasSchedule =
    Boolean(selectedWorkplace) &&
    getAvailableSchedules([selectedSchedule]).length === 1 &&
    Number(selectedSchedule?.doctor_workplace_id) ===
      Number(selectedWorkplaceId) &&
    selectedSchedule?.work_date === selectedDate;
  const initialVisibleSlotCount = 9;
  const [showAllSlots, setShowAllSlots] = useState(false);
  const visibleSlots = showAllSlots
    ? slots
    : slots.slice(0, initialVisibleSlotCount);

  const handleBook = () => {
    if (!hasSchedule) return;

    navigate("/booking", {
      state: buildBookingRouteState(doctor, selectedWorkplace, selectedSchedule),
    });
  };

  return (
    <section className="booking-panel" aria-labelledby="booking-panel-title">
      <h2 id="booking-panel-title">Đặt lịch khám</h2>

      {workplaces.length ? (
        <label className="booking-field">
          <span>Cơ sở khám</span>
          <span className="booking-field__control">
            <MapPin size={17} aria-hidden="true" />
            <select
              value={selectedWorkplaceId ?? ""}
              onChange={(event) => onWorkplaceChange(event.target.value)}
            >
              {workplaces.map((workplace) => (
                <option key={workplace.id} value={workplace.id}>
                  {workplace.clinic_name}
                  {workplace.specialty_name
                    ? ` · ${workplace.specialty_name}`
                    : ""}
                </option>
              ))}
            </select>
          </span>
        </label>
      ) : (
        <p className="booking-empty" role="status">
          Bác sĩ chưa cập nhật cơ sở khám.
        </p>
      )}

      {selectedWorkplace?.clinic_address ? (
        <p className="booking-location">
          <MapPin size={15} aria-hidden="true" />
          {selectedWorkplace.clinic_address}
        </p>
      ) : null}

      <div className="doctor-booking-section">
        <div className="booking-section__heading">
          <CalendarDays size={17} aria-hidden="true" />
          <h3>Chọn ngày khám</h3>
        </div>
        {scheduleLoading ? (
          <p className="booking-status" role="status">Đang tải lịch khám…</p>
        ) : scheduleError ? (
          <div className="booking-error" role="alert">
            <p>{scheduleError}</p>
            <button type="button" onClick={onRetry}>Thử tải lại</button>
          </div>
        ) : hasWorkplace ? (
          dateOptions.length ? (
            <DoctorDatePicker
              key={selectedWorkplaceId}
              dateOptions={dateOptions}
              selectedDate={selectedDate}
              minDate={getMinBookingDateYMD()}
              onChange={onDateChange}
            />
          ) : (
            <p className="booking-empty" role="status">
              Cơ sở này chưa có lịch khám sắp tới.
            </p>
          )
        ) : null}
      </div>

      {hasWorkplace && !scheduleLoading && !scheduleError ? (
        <div className="doctor-booking-section">
          <div className="booking-section__heading">
            <Clock3 size={17} aria-hidden="true" />
            <h3>Chọn khung giờ</h3>
          </div>
          {slots.length ? (
            <>
              <div className="booking-slot-grid">
                {visibleSlots.map((slot) => {
                  const isSelected = selectedSchedule?.id === slot.id;
                  const available = slot.available === true;
                  return (
                    <button
                      key={slot.id}
                      type="button"
                      className={[
                        "booking-slot",
                        !available ? "is-full" : "",
                        isSelected ? "is-selected" : "",
                      ]
                        .filter(Boolean)
                        .join(" ")}
                      disabled={!available}
                      aria-pressed={isSelected}
                      onClick={() => onSelectSlot(slot)}
                    >
                      <span>{slot.start_time}</span>
                      <small
                        className={`booking-slot__type ${
                          slot.consultation_type === "ONLINE"
                            ? "is-online"
                            : "is-offline"
                        }`}
                      >
                        {slot.consultation_type === "ONLINE"
                          ? "Trực tuyến"
                          : "Trực tiếp"}
                      </small>
                      <small className="booking-slot__status">
                        {available ? "Còn trống" : "Đã kín"}
                      </small>
                    </button>
                  );
                })}
              </div>
              {slots.length > initialVisibleSlotCount ? (
                <button
                  type="button"
                  className="booking-show-more"
                  onClick={() => setShowAllSlots((value) => !value)}
                >
                  {showAllSlots ? "Thu gọn" : "Xem thêm khung giờ"}
                </button>
              ) : null}
            </>
          ) : (
            <p className="booking-empty" role="status">
              {selectedDate
                ? "Không có khung giờ cho ngày đã chọn."
                : "Chọn ngày có lịch để xem khung giờ."}
            </p>
          )}
        </div>
      ) : null}

      <div className="booking-cost">
        <div>
          <span>Phí khám</span>
          <strong>{hasFee ? formatMoney(fee) : "Chưa cập nhật"}</strong>
        </div>
        <div className="booking-cost__total">
          <span>Tổng chi phí khám</span>
          <strong>{hasFee ? formatMoney(fee) : "Chưa cập nhật"}</strong>
        </div>
      </div>

      <p className="booking-advance-note">{minAdvanceNotice()}</p>

      <button
        type="button"
        className="btn btn-primary booking-btn"
        disabled={!hasSchedule}
        onClick={handleBook}
      >
        <CalendarDays size={18} aria-hidden="true" />
        Đặt lịch khám
        <ArrowRight size={17} aria-hidden="true" />
      </button>

      <p className="booking-secure">
        <ShieldCheck size={16} aria-hidden="true" />
        Thông tin của bạn được bảo mật
      </p>
    </section>
  );
}

export default BookingPanel;
