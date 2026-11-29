import { useMemo, useState } from "react";
import { ChevronLeft, ChevronRight } from "lucide-react";
import { getMonthCalendarDays } from "../../utils/doctor-detail";

const WEEKDAYS = ["T2", "T3", "T4", "T5", "T6", "T7", "CN"];

function monthStart(value) {
  const [year, month] = String(value || "").split("-").map(Number);
  if (!year || !month) return new Date();
  return new Date(Date.UTC(year, month - 1, 1));
}

function monthKey(value) {
  return String(value || "").slice(0, 7);
}

function formatMonth(date) {
  return date.toLocaleDateString("vi-VN", {
    month: "long",
    year: "numeric",
    timeZone: "UTC",
  });
}

function DoctorDatePicker({
  dateOptions = [],
  selectedDate = "",
  minDate,
  onChange,
}) {
  const firstDate = dateOptions[0]?.value || minDate;
  const [visibleMonth, setVisibleMonth] = useState(() =>
    monthStart(selectedDate || firstDate),
  );

  const days = useMemo(
    () =>
      getMonthCalendarDays(
        visibleMonth.getUTCFullYear(),
        visibleMonth.getUTCMonth(),
        dateOptions,
        minDate,
      ),
    [dateOptions, minDate, visibleMonth],
  );
  const currentMonth = [
    visibleMonth.getUTCFullYear(),
    String(visibleMonth.getUTCMonth() + 1).padStart(2, "0"),
  ].join("-");
  const minMonth = monthKey(minDate);
  const hasLaterMonth = dateOptions.some(
    (option) => monthKey(option.value) > currentMonth,
  );
  const canGoPrevious = !minMonth || currentMonth > minMonth;

  const changeMonth = (offset) => {
    setVisibleMonth(
      (current) =>
        new Date(
          Date.UTC(
            current.getUTCFullYear(),
            current.getUTCMonth() + offset,
            1,
          ),
        ),
    );
  };

  return (
    <section className="doctor-date-picker" aria-label="Chọn ngày khám">
      <div className="doctor-date-picker__header">
        <button
          type="button"
          className="doctor-date-picker__nav"
          aria-label="Tháng trước"
          disabled={!canGoPrevious}
          onClick={() => changeMonth(-1)}
        >
          <ChevronLeft size={18} aria-hidden="true" />
        </button>
        <h3 aria-live="polite">{formatMonth(visibleMonth)}</h3>
        <button
          type="button"
          className="doctor-date-picker__nav"
          aria-label="Tháng sau"
          disabled={!hasLaterMonth}
          onClick={() => changeMonth(1)}
        >
          <ChevronRight size={18} aria-hidden="true" />
        </button>
      </div>

      <div className="doctor-date-picker__weekdays" aria-hidden="true">
        {WEEKDAYS.map((weekday) => (
          <span key={weekday}>{weekday}</span>
        ))}
      </div>

      <div className="doctor-date-picker__grid" role="group">
        {days.map((day) => {
          const enabled = day.inMonth && day.available;
          const dayNumber = Number(day.value.slice(-2));
          const dateLabel = new Date(`${day.value}T00:00:00Z`).toLocaleDateString(
            "vi-VN",
            { day: "numeric", month: "long", year: "numeric", timeZone: "UTC" },
          );

          return (
            <button
              key={day.value}
              type="button"
              className={[
                "doctor-date-picker__day",
                !day.inMonth ? "is-outside" : "",
                selectedDate === day.value ? "is-selected" : "",
              ]
                .filter(Boolean)
                .join(" ")}
              aria-label={dateLabel}
              aria-pressed={selectedDate === day.value}
              disabled={!enabled}
              onClick={() => {
                if (enabled) onChange(day.value);
              }}
            >
              {dayNumber}
            </button>
          );
        })}
      </div>
    </section>
  );
}

export default DoctorDatePicker;
