const DATE_PATTERN = /^\d{4}-\d{2}-\d{2}$/;
const CALENDAR_CELL_COUNT = 42;

function isValidDate(value) {
  if (!DATE_PATTERN.test(String(value || ""))) return false;
  const [year, month, day] = value.split("-").map(Number);
  const date = new Date(Date.UTC(year, month - 1, day));

  return (
    date.getUTCFullYear() === year &&
    date.getUTCMonth() === month - 1 &&
    date.getUTCDate() === day
  );
}

function hasText(value) {
  return value != null && String(value).trim().length > 0;
}

export function getBookableWorkplaces(workplaces) {
  if (!Array.isArray(workplaces)) return [];

  return workplaces.filter(
    (workplace) =>
      workplace &&
      workplace.id != null &&
      workplace.is_active !== false &&
      hasText(workplace.clinic_name),
  );
}

export function getScheduleDateOptions(schedules, minDate) {
  if (!Array.isArray(schedules)) return [];

  const optionsByDate = new Map();
  schedules.forEach((schedule) => {
    const value = schedule?.work_date;
    if (
      !isValidDate(value) ||
      (isValidDate(minDate) && value < minDate) ||
      optionsByDate.has(value)
    ) {
      return;
    }

    optionsByDate.set(value, {
      value,
      label: hasText(schedule.date_display) ? schedule.date_display : value,
    });
  });

  return [...optionsByDate.values()].sort((a, b) =>
    a.value.localeCompare(b.value),
  );
}

export function getMonthCalendarDays(year, monthIndex, dateOptions, minDate) {
  const firstDay = new Date(Date.UTC(year, monthIndex, 1));
  const mondayOffset = (firstDay.getUTCDay() + 6) % 7;
  const calendarStart = new Date(
    Date.UTC(year, monthIndex, 1 - mondayOffset),
  );
  const scheduledDates = new Set(
    (Array.isArray(dateOptions) ? dateOptions : [])
      .map((option) => (typeof option === "string" ? option : option?.value))
      .filter(isValidDate),
  );

  return Array.from({ length: CALENDAR_CELL_COUNT }, (_, index) => {
    const date = new Date(calendarStart);
    date.setUTCDate(calendarStart.getUTCDate() + index);
    const value = [
      date.getUTCFullYear(),
      String(date.getUTCMonth() + 1).padStart(2, "0"),
      String(date.getUTCDate()).padStart(2, "0"),
    ].join("-");

    return {
      value,
      inMonth: date.getUTCMonth() === monthIndex,
      available:
        scheduledDates.has(value) &&
        (!isValidDate(minDate) || value >= minDate),
    };
  });
}

export function getAvailableSchedules(schedules) {
  if (!Array.isArray(schedules)) return [];
  return schedules.filter((schedule) => schedule?.available === true);
}

export function getSchedulesForWorkplace(schedules, workplaceId) {
  const selectedId = Number(workplaceId);
  if (!Number.isInteger(selectedId) || selectedId <= 0 || !Array.isArray(schedules)) {
    return [];
  }

  return schedules.filter(
    (schedule) => Number(schedule?.doctor_workplace_id) === selectedId,
  );
}

export function getVisibleOverviewFields(doctor) {
  const fields = { workplaces: [] };
  if (!doctor || typeof doctor !== "object") return fields;

  const experience = Number(doctor.experience_years);
  if (Number.isFinite(experience) && experience > 0) {
    fields.experience = experience;
  }

  const specialty = [
    doctor.specialty,
    doctor.position,
  ].filter(hasText).map((value) => String(value).trim());
  if (specialty.length) fields.specialty = [...new Set(specialty)];

  if (hasText(doctor.biography)) {
    fields.biography = String(doctor.biography).trim();
  }
  if (hasText(doctor.degree)) {
    fields.education = String(doctor.degree).trim();
  }

  fields.workplaces = (Array.isArray(doctor.workplaces) ? doctor.workplaces : [])
    .filter(
      (workplace) =>
        workplace &&
        [workplace.clinic_name, workplace.specialty_name, workplace.clinic_address]
          .some(hasText),
    );

  return fields;
}

export function getWorkplaceSelection(workplaceId) {
  return {
    selectedWorkplaceId: workplaceId,
    selectedDate: "",
    selectedSchedule: null,
    dateOptions: [],
    schedulesByDate: {},
  };
}

export function buildBookingRouteState(doctor, workplace, schedule) {
  const selectedWorkplace = workplace || {};
  const selectedSchedule = schedule || {};
  const start = selectedSchedule.start_time || "";
  const end = selectedSchedule.end_time || "";

  return {
    doctor: {
      id: doctor.id,
      name: doctor.name,
      avatar: doctor.image || doctor.avatar,
      specialty: selectedWorkplace.specialty_name || doctor.specialty,
      specialty_id: selectedWorkplace.specialty_id ?? doctor.specialty_id,
      clinic: selectedWorkplace.clinic_name || doctor.clinic,
      clinic_id: selectedWorkplace.clinic_id ?? doctor.clinic_id,
      workplace_id: selectedWorkplace.id ?? doctor.workplace_id,
      consultationFee: Number(
        selectedWorkplace.consultation_fee ?? doctor.consultation_fee ?? 0,
      ),
    },
    schedule: {
      id: selectedSchedule.id,
      date: selectedSchedule.date_display || selectedSchedule.work_date,
      work_date: selectedSchedule.work_date,
      start,
      end,
      consultation_type: selectedSchedule.consultation_type || "IN_PERSON",
      time: `${start} - ${end}`,
    },
  };
}

export function mergeBookingDoctorDetails(selectedDoctor, freshDoctor) {
  if (!selectedDoctor) return freshDoctor || null;
  if (
    !freshDoctor ||
    Number(freshDoctor.id) !== Number(selectedDoctor.id)
  ) {
    return selectedDoctor;
  }

  const selectedWorkplace = Array.isArray(freshDoctor.workplaces)
    ? freshDoctor.workplaces.find(
        (workplace) =>
          Number(workplace.id) === Number(selectedDoctor.workplace_id),
      )
    : null;

  return {
    ...freshDoctor,
    ...selectedDoctor,
    specialty:
      selectedWorkplace?.specialty_name ||
      selectedDoctor.specialty ||
      freshDoctor.specialty,
    specialty_id:
      selectedWorkplace?.specialty_id ??
      selectedDoctor.specialty_id ??
      freshDoctor.specialty_id,
    clinic:
      selectedWorkplace?.clinic_name ||
      selectedDoctor.clinic ||
      freshDoctor.clinic,
    clinic_id:
      selectedWorkplace?.clinic_id ??
      selectedDoctor.clinic_id ??
      freshDoctor.clinic_id,
    consultationFee: Number(
      selectedWorkplace?.consultation_fee ??
        selectedDoctor.consultationFee ??
        freshDoctor.consultation_fee ??
        freshDoctor.consultationFee ??
        0,
    ),
  };
}
