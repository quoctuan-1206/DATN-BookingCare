import test from "node:test";
import assert from "node:assert/strict";

let homeSearch = {};
try {
  homeSearch = await import("./home-search.js");
} catch (error) {
  if (error.code !== "ERR_MODULE_NOT_FOUND") throw error;
}

function requireHelper(name) {
  assert.equal(typeof homeSearch[name], "function", `${name} must be implemented`);
}

test("buildDoctorSearchParams trims text and maps real clinic/date/time filters", () => {
  requireHelper("buildDoctorSearchParams");
  const params = homeSearch.buildDoctorSearchParams({
    search: "  tim mạch  ",
    clinicId: "14",
    workDate: "2026-12-03",
    time: "09:30",
    minDate: "2026-11-27",
  });

  assert.deepEqual(Object.fromEntries(params), {
    search: "tim mạch",
    clinic_id: "14",
    work_date: "2026-12-03",
    time: "09:30",
  });
});

test("buildDoctorSearchParams omits blank values and dates before minDate", () => {
  requireHelper("buildDoctorSearchParams");
  const params = homeSearch.buildDoctorSearchParams({
    search: "   ",
    clinicId: "",
    workDate: "2026-11-26",
    time: "",
    minDate: "2026-11-27",
  });

  assert.deepEqual(Object.fromEntries(params), {});
});

test("readDoctorSearchParams supports current and legacy specialty query names", () => {
  requireHelper("readDoctorSearchParams");
  assert.deepEqual(
    homeSearch.readDoctorSearchParams(
      new URLSearchParams(
        "search=%20tim%20mach%20&specialty_id=13&clinic_id=4&work_date=2026-12-03&time=09%3A30",
      ),
    ),
    {
      search: "tim mach",
      specialtyId: "13",
      clinicId: "4",
      workDate: "2026-12-03",
      time: "09:30",
    },
  );
  assert.equal(
    homeSearch.readDoctorSearchParams(
      new URLSearchParams("specialty=12"),
    ).specialtyId,
    "12",
  );
  assert.deepEqual(
    homeSearch.readDoctorSearchParams(new URLSearchParams()),
    { search: "", specialtyId: "", clinicId: "", workDate: "", time: "" },
  );
});

test("getAvailableDoctorIds keeps available slots at or after requested time", () => {
  requireHelper("getAvailableDoctorIds");
  assert.deepEqual(
    [...homeSearch.getAvailableDoctorIds(
      [
        { doctor_id: 11, available: true, start_time: "09:00" },
        { doctor_id: 12, available: true, start_time: "09:30" },
        { doctor_id: 13, available: false, start_time: "10:00" },
        { doctor_id: 14, start_time: "10:30" },
        { available: true, start_time: "11:00" },
      ],
      "09:30",
    )],
    [12],
  );
});

test("filterDoctorsBySchedule preserves doctor order and returns no unrelated doctors", () => {
  requireHelper("filterDoctorsBySchedule");
  const doctors = [
    { id: 7, name: "Bác sĩ B" },
    { id: 3, name: "Bác sĩ A" },
    { id: 9, name: "Bác sĩ C" },
  ];
  const schedules = [
    { doctor_id: 9, available: true, start_time: "10:00" },
    { doctor_id: 7, available: true, start_time: "08:30" },
    { doctor_id: 3, available: false, start_time: "11:00" },
  ];

  assert.deepEqual(
    homeSearch.filterDoctorsBySchedule(doctors, schedules, "09:00"),
    [{ id: 9, name: "Bác sĩ C" }],
  );
  assert.deepEqual(
    homeSearch.filterDoctorsBySchedule(doctors, [], "09:00"),
    [],
  );
});
