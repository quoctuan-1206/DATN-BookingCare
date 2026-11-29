import test from "node:test";
import assert from "node:assert/strict";

let doctorDetail = {};
try {
  doctorDetail = await import("./doctor-detail.js");
} catch (error) {
  if (error.code !== "ERR_MODULE_NOT_FOUND") throw error;
}

function requireHelper(name) {
  assert.equal(typeof doctorDetail[name], "function", `${name} must be implemented`);
}

test("getBookableWorkplaces omits inactive and incomplete workplace records", () => {
  requireHelper("getBookableWorkplaces");
  assert.deepEqual(
    doctorDetail.getBookableWorkplaces([
      { id: 2, clinic_name: "Phòng khám An Tâm", is_active: true },
      { id: 3, clinic_name: "Phòng khám cũ", is_active: false },
      { id: 4, clinic_name: "  " },
      null,
    ]),
    [{ id: 2, clinic_name: "Phòng khám An Tâm", is_active: true }],
  );
});

test("getScheduleDateOptions returns sorted unique dates on or after minimum date", () => {
  requireHelper("getScheduleDateOptions");
  assert.deepEqual(
    doctorDetail.getScheduleDateOptions(
      [
        { work_date: "2025-06-12", date_display: "12/06/2025" },
        { work_date: "2025-06-10", date_display: "10/06/2025" },
        { work_date: "2025-06-10", date_display: "10/06/2025" },
        { work_date: "2025-06-09", date_display: "09/06/2025" },
        { work_date: "invalid-date" },
      ],
      "2025-06-10",
    ),
    [
      { value: "2025-06-10", label: "10/06/2025" },
      { value: "2025-06-12", label: "12/06/2025" },
    ],
  );
});

test("getMonthCalendarDays disables dates outside the schedule set and before the minimum date", () => {
  requireHelper("getMonthCalendarDays");
  const days = doctorDetail.getMonthCalendarDays(
    2025,
    2,
    [{ value: "2025-03-01" }, { value: "2025-03-03" }],
    "2025-03-02",
  );

  assert.equal(days.length, 42);
  assert.equal(days[0].value, "2025-02-24");
  assert.equal(days[0].inMonth, false);
  assert.deepEqual(days.find((day) => day.value === "2025-03-01"), {
    value: "2025-03-01",
    inMonth: true,
    available: false,
  });
  assert.deepEqual(days.find((day) => day.value === "2025-03-03"), {
    value: "2025-03-03",
    inMonth: true,
    available: true,
  });
  assert.equal(days.find((day) => day.value === "2025-03-04").available, false);
  assert.equal(days.at(-1).value, "2025-04-06");
});

test("getAvailableSchedules excludes full and unknown-capacity slots", () => {
  requireHelper("getAvailableSchedules");
  assert.deepEqual(
    doctorDetail.getAvailableSchedules([
      { id: 1, available: true },
      { id: 2, available: false },
      { id: 3 },
    ]),
    [{ id: 1, available: true }],
  );
});

test("getSchedulesForWorkplace excludes schedules from other workplaces", () => {
  requireHelper("getSchedulesForWorkplace");
  assert.deepEqual(
    doctorDetail.getSchedulesForWorkplace(
      [
        { id: 1, doctor_workplace_id: 12 },
        { id: 2, doctor_workplace_id: 13 },
        { id: 3, doctor_workplace_id: 12 },
        { id: 4 },
      ],
      12,
    ),
    [
      { id: 1, doctor_workplace_id: 12 },
      { id: 3, doctor_workplace_id: 12 },
    ],
  );
});

test("getScheduleDateOptions keeps scheduled dates even when every slot is full", () => {
  requireHelper("getScheduleDateOptions");
  assert.deepEqual(
    doctorDetail.getScheduleDateOptions(
      [
        { work_date: "2025-06-10", date_display: "10/06/2025", available: false },
        { work_date: "2025-06-10", date_display: "10/06/2025", available: false },
      ],
      "2025-06-10",
    ),
    [{ value: "2025-06-10", label: "10/06/2025" }],
  );
  assert.deepEqual(doctorDetail.getScheduleDateOptions([], "2025-06-10"), []);
});

test("getVisibleOverviewFields omits empty information and zero years", () => {
  requireHelper("getVisibleOverviewFields");
  assert.deepEqual(
    doctorDetail.getVisibleOverviewFields({
      experience_years: 0,
      degree: " ",
      position: null,
      specialty: "",
      biography: " \n ",
      workplaces: [{ id: 1, clinic_name: " " }],
    }),
    { workplaces: [] },
  );
});

test("getWorkplaceSelection clears date, schedule, and options for the new workplace", () => {
  requireHelper("getWorkplaceSelection");
  assert.deepEqual(doctorDetail.getWorkplaceSelection(12), {
    selectedWorkplaceId: 12,
    selectedDate: "",
    selectedSchedule: null,
    dateOptions: [],
    schedulesByDate: {},
  });
});

test("buildBookingRouteState uses the chosen workplace and actual schedule ID", () => {
  requireHelper("buildBookingRouteState");
  assert.deepEqual(
    doctorDetail.buildBookingRouteState(
      {
        id: 17,
        name: "Bác sĩ An",
        image: "/media/an.png",
        avatar: "/media/other.png",
        specialty: "Nội khoa",
        specialty_id: 5,
      },
      {
        id: 14,
        clinic_id: 9,
        clinic_name: "Phòng khám An Tâm",
        specialty_id: 8,
        specialty_name: "Tim mạch",
        consultation_fee: 450000,
      },
      {
        id: 81,
        work_date: "2025-06-12",
        date_display: "12/06/2025",
        start_time: "09:00",
        end_time: "09:30",
        consultation_type: "IN_PERSON",
      },
    ),
    {
      doctor: {
        id: 17,
        name: "Bác sĩ An",
        avatar: "/media/an.png",
        specialty: "Tim mạch",
        specialty_id: 8,
        clinic: "Phòng khám An Tâm",
        clinic_id: 9,
        workplace_id: 14,
        consultationFee: 450000,
      },
      schedule: {
        id: 81,
        date: "12/06/2025",
        work_date: "2025-06-12",
        start: "09:00",
        end: "09:30",
        consultation_type: "IN_PERSON",
        time: "09:00 - 09:30",
      },
    },
  );
});

test("mergeBookingDoctorDetails refreshes the selected workplace instead of using the default one", () => {
  requireHelper("mergeBookingDoctorDetails");
  const merged = doctorDetail.mergeBookingDoctorDetails(
    {
      id: 17,
      workplace_id: 14,
      clinic: "Phòng khám An Tâm",
      clinic_id: 9,
      specialty: "Tim mạch",
      specialty_id: 8,
      consultationFee: 450000,
    },
    {
      id: 17,
      clinic: "Cơ sở mặc định",
      clinic_id: 2,
      specialty: "Nội khoa",
      specialty_id: 3,
      consultation_fee: 300000,
      workplaces: [
        {
          id: 12,
          clinic_name: "Cơ sở mặc định",
          clinic_id: 2,
          specialty_name: "Nội khoa",
          specialty_id: 3,
          consultation_fee: 300000,
        },
        {
          id: 14,
          clinic_name: "Phòng khám An Tâm",
          clinic_id: 9,
          specialty_name: "Tim mạch",
          specialty_id: 8,
          consultation_fee: 470000,
        },
      ],
    },
  );

  assert.equal(merged.clinic, "Phòng khám An Tâm");
  assert.equal(merged.clinic_id, 9);
  assert.equal(merged.specialty, "Tim mạch");
  assert.equal(merged.specialty_id, 8);
  assert.equal(merged.consultationFee, 470000);
});

test("mergeBookingDoctorDetails keeps the selected route values when its workplace is missing", () => {
  requireHelper("mergeBookingDoctorDetails");
  const merged = doctorDetail.mergeBookingDoctorDetails(
    {
      id: 17,
      workplace_id: 14,
      clinic: "Phòng khám An Tâm",
      specialty: "Tim mạch",
      consultationFee: 450000,
    },
    {
      id: 17,
      clinic: "Cơ sở mặc định",
      specialty: "Nội khoa",
      consultation_fee: 300000,
      workplaces: [],
    },
  );

  assert.equal(merged.clinic, "Phòng khám An Tâm");
  assert.equal(merged.specialty, "Tim mạch");
  assert.equal(merged.consultationFee, 450000);
});
