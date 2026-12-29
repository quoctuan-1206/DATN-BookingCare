import test from "node:test";
import assert from "node:assert/strict";
import { HealthRecordService } from "../src/services/health-record.service.js";

function createMockService({ appointments = [], hasAccess = true, auditCalls = [] } = {}) {
  const db = {
    patient_profiles: {
      findUnique: async ({ where }) => (where.id === 10 ? { id: 10, account_id: 99, full_name: "Nguyen Van A" } : null),
    },
    appointments: {
      findFirst: async () => (hasAccess ? { id: 1 } : null),
      findMany: async ({ where }) => {
        const excludeId = where?.id?.not;
        return appointments.filter((item) => item.id !== excludeId);
      },
    },
    lab_orders: {
      findFirst: async () => null,
    },
  };
  const audit = {
    record: async (payload) => {
      auditCalls.push(payload);
    },
  };
  return new HealthRecordService({ database: db, audit });
}

const doctorUser = { id: 2, role: { name: "Doctor" } };
const staffUser = { id: 5, clinic_id: 1, role: { name: "STAFF" } };

test("visits blocks STAFF with 403", async () => {
  const service = createMockService();
  await assert.rejects(
    () => service.visits(10, staffUser),
    (err) => err.statusCode === 403,
  );
});

test("visits blocks unrelated doctor with 404", async () => {
  const service = createMockService({ hasAccess: false });
  await assert.rejects(
    () => service.visits(10, doctorUser),
    (err) => err.statusCode === 404,
  );
});

test("visits returns previous visits across doctors, hides other doctor DRAFTs, and excludes current appointment", async () => {
  const auditCalls = [];
  const sampleAppointments = [
    {
      id: 100,
      booking_code: "BK100",
      status: "IN_PROGRESS",
      consultation_type: "IN_PERSON",
      reason: "Hiện tại",
      completed_at: null,
      schedules: {
        work_date: new Date("2026-12-28"),
        start_time: new Date("1970-01-01T08:00:00Z"),
        end_time: new Date("1970-01-01T08:30:00Z"),
        doctor_workplaces: {
          doctor_id: 2,
          clinics: { name: "Cơ sở 1" },
          specialties: { name: "Nội tổng quát" },
          doctor_profiles: { users: { id: 2, last_name: "Trần", first_name: "B" } },
        },
      },
      medical_records: null,
      lab_orders: [],
    },
    {
      id: 90,
      booking_code: "BK090",
      status: "COMPLETED",
      consultation_type: "IN_PERSON",
      reason: "Ho kéo dài",
      completed_at: new Date("2026-12-01"),
      schedules: {
        work_date: new Date("2026-12-01"),
        start_time: new Date("1970-01-01T09:00:00Z"),
        end_time: new Date("1970-01-01T09:30:00Z"),
        doctor_workplaces: {
          doctor_id: 7,
          clinics: { name: "Cơ sở 2" },
          specialties: { name: "Hô hấp" },
          doctor_profiles: { users: { id: 7, last_name: "Lê", first_name: "C" } },
        },
      },
      medical_records: {
        id: 50,
        status: "FINALIZED",
        symptoms: "Ho khan 2 tuần",
        blood_pressure: "120/80",
        heart_rate: 76,
        temperature: 36.8,
        diagnosis: "Viêm phế quản cấp",
        icd10_code: "J20",
        conclusion: "Theo dõi thêm",
        note: "Uống nhiều nước",
        created_at: new Date("2026-12-01"),
        medical_record_addenda: [],
        prescriptions: [
          {
            id: 202,
            status: "DRAFT",
            version_number: 2,
            prescription_details: [],
          },
          {
            id: 201,
            status: "ISSUED",
            version_number: 1,
            note: "Uống sau ăn",
            issued_at: new Date("2026-12-01"),
            created_at: new Date("2026-12-01"),
            prescription_details: [
              {
                id: 1,
                medicine_id: 11,
                quantity: 10,
                dosage: "2 viên/ngày",
                instruction: "Sáng/Tối",
                medicines: { id: 11, name: "Paracetamol 500mg", unit: "Viên" },
              },
            ],
          },
        ],
      },
      lab_orders: [
        {
          id: 301,
          service_type: "LAB",
          status: "PENDING",
          indication: "Công thức máu",
          lab_results: [{ id: 1, service_name_snapshot: "WBC", result: "12.5", unit: "G/L" }],
          clinical_attachments: [{ id: 1, kind: "REPORT", original_name: "report.pdf", mime_type: "application/pdf" }],
        },
      ],
    },
    {
      id: 80,
      booking_code: "BK080",
      status: "IN_PROGRESS",
      consultation_type: "IN_PERSON",
      reason: "Khám nháp bác sĩ khác",
      completed_at: null,
      schedules: {
        work_date: new Date("2026-11-15"),
        start_time: new Date("1970-01-01T10:00:00Z"),
        end_time: new Date("1970-01-01T10:30:00Z"),
        doctor_workplaces: {
          doctor_id: 8,
          clinics: { name: "Cơ sở 1" },
          specialties: { name: "Tim mạch" },
          doctor_profiles: { users: { id: 8, last_name: "Phạm", first_name: "D" } },
        },
      },
      medical_records: {
        id: 51,
        status: "DRAFT",
        diagnosis: "Bản nháp chưa công bố",
        prescriptions: [],
        medical_record_addenda: [],
      },
      lab_orders: [],
    },
  ];

  const service = createMockService({ appointments: sampleAppointments, auditCalls });
  const result = await service.visits(10, doctorUser, { excludeAppointmentId: 100 });

  assert.equal(result.length, 2);
  assert.equal(result[0].appointment_id, 90);
  assert.equal(result[0].is_current_doctor, false);
  assert.equal(result[0].medical_record.diagnosis, "Viêm phế quản cấp");
  assert.equal(result[0].prescription.id, 201);
  assert.equal(result[0].prescription.status, "ISSUED");
  assert.equal(result[0].prescription.items[0].name, "Paracetamol 500mg");
  assert.equal(result[0].clinical_orders[0].results[0].result, null);
  assert.equal(result[0].clinical_orders[0].attachments.length, 0);

  // DRAFT record of another doctor must be hidden
  assert.equal(result[1].appointment_id, 80);
  assert.equal(result[1].medical_record, null);
  assert.equal(result[1].prescription, null);

  // Audit log recorded
  assert.equal(auditCalls.length, 1);
  assert.equal(auditCalls[0].action, "VIEW");
  assert.equal(auditCalls[0].resource, "PATIENT");
  assert.equal(auditCalls[0].resourceId, 10);
  assert.equal(auditCalls[0].metadata.category, "PREVIOUS_VISITS");
  assert.equal(auditCalls[0].metadata.excludeAppointmentId, 100);
});
