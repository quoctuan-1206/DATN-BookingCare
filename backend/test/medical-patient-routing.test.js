import test from "node:test";
import assert from "node:assert/strict";
import {
  routePatientMessage,
  isSafePatientActionUrl,
  enrichActionsFromTools,
} from "../src/modules/chatbox/medical-harness/navigation/patient-actions.js";
import { createDefaultMedicalToolRegistry } from "../src/modules/chatbox/medical-harness/security/medical-tools.js";
import { getMedicalHarnessBundle } from "../src/modules/chatbox/medical-harness/policy/policy-loader.js";
import { buildIsolatedMessages } from "../src/modules/chatbox/medical-harness/prompt/prompt-isolator.js";
import { classifyMedicalIntent } from "../src/modules/chatbox/medical-harness/guardrails/intent-classifier.js";
import { MedicalIntent } from "../src/modules/chatbox/medical-harness/constants.js";

test("booking request inside active symptom conversation switches to SYSTEM_SUPPORT and /doctors", () => {
  const route = routePatientMessage("tôi muốn đặt lịch khám", { hasActiveConversation: true });
  assert.equal(route.lane, "SYSTEM_SUPPORT");
  assert.equal(route.wantsBooking, true);
  assert.equal(route.wantsClinicalBooking, false);
  assert.ok(route.actions.some((a) => a.url === "/doctors"));

  const classified = classifyMedicalIntent("tôi muốn đặt lịch khám", { hasActiveConversation: true });
  assert.equal(classified.intent, MedicalIntent.IN_SCOPE);
  assert.equal(classified.route.lane, "SYSTEM_SUPPORT");
});

test("clinical booking routes to /clinical-booking and /clinical-services", () => {
  const route = routePatientMessage("tôi muốn đặt lịch xét nghiệm máu");
  assert.equal(route.lane, "SYSTEM_SUPPORT");
  assert.equal(route.wantsClinicalBooking, true);
  assert.ok(route.actions.some((a) => a.url === "/clinical-booking"));
  assert.ok(route.actions.some((a) => a.url === "/clinical-services"));
});

test("personal data requests route to exact scoped tools and patient routes", () => {
  const cases = [
    ["xem lịch hẹn của tôi", "get_my_appointments", "/patient/appointments"],
    ["xem đơn thuốc của tôi", "get_my_prescriptions", "/patient/medical-records"],
    ["xem bệnh án của tôi", "get_my_medical_records", "/patient/medical-records"],
    ["kết quả xét nghiệm của tôi", "get_my_clinical_orders", "/patient/clinical"],
    ["xem sổ sức khỏe và dị ứng của tôi", "get_my_health_summary", "/patient/health-record"],
    ["quản lý hồ sơ người thân", "get_my_patient_profiles", "/patient/profiles"],
    ["xem thông báo của tôi", "get_my_notifications", "/patient/notifications"],
  ];
  for (const [msg, expectedTool, expectedUrl] of cases) {
    const route = routePatientMessage(msg);
    assert.equal(route.lane, "PERSONAL_DATA", `Expected PERSONAL_DATA for: ${msg}`);
    assert.ok(route.personalTools.includes(expectedTool), `Missing ${expectedTool} for: ${msg}`);
    assert.ok(route.actions.some((a) => a.url === expectedUrl), `Missing ${expectedUrl} for: ${msg}`);
  }
});

test("directory requests route to DIRECTORY with proper URLs", () => {
  const doc = routePatientMessage("tìm bác sĩ tim mạch");
  assert.equal(doc.lane, "DIRECTORY");
  assert.equal(doc.directoryIntent, "SEARCH_DOCTOR");
  assert.ok(doc.actions.some((a) => a.url === "/doctors"));

  const clinic = routePatientMessage("danh sách phòng khám");
  assert.equal(clinic.lane, "DIRECTORY");
  assert.equal(clinic.directoryIntent, "SEARCH_CLINIC");
  assert.ok(clinic.actions.some((a) => a.url === "/clinics"));

  const spec = routePatientMessage("có những chuyên khoa nào");
  assert.equal(spec.lane, "DIRECTORY");
  assert.equal(spec.directoryIntent, "SEARCH_SPECIALTY");
  assert.ok(spec.actions.some((a) => a.url === "/specialties"));
});

test("safe action URL allowlist blocks non-patient and external URLs", () => {
  assert.equal(isSafePatientActionUrl("/doctors/12"), true);
  assert.equal(isSafePatientActionUrl("/patient/appointments/5"), true);
  assert.equal(isSafePatientActionUrl("/patient/medical-records/9"), true);
  assert.equal(isSafePatientActionUrl("/clinical-booking"), true);
  assert.equal(isSafePatientActionUrl("/admin"), false);
  assert.equal(isSafePatientActionUrl("/doctor/appointments"), false);
  assert.equal(isSafePatientActionUrl("/staff/inventory"), false);
  assert.equal(isSafePatientActionUrl("//evil.example"), false);
  assert.equal(isSafePatientActionUrl("https://evil.example"), false);
  assert.equal(isSafePatientActionUrl("javascript:alert(1)"), false);
});

test("enrichActionsFromTools upgrades booking link to matched doctor detail page", () => {
  const base = [{ id: "book-appointment", type: "BOOKING", label: "Chọn bác sĩ", url: "/doctors" }];
  const enriched = enrichActionsFromTools(base, [{
    status: "EXECUTED",
    tool: "search_directory",
    data: { entityType: "DOCTOR", items: [{ id: 42, name: "BS. Nguyễn Văn A" }] },
  }]);
  assert.equal(enriched[0].url, "/doctors/42");
  assert.match(enriched[0].label, /BS\. Nguyễn Văn A/);
});

test("enrichActionsFromTools outputs direct links for multiple matched doctors", () => {
  const base = [{ id: "doctors", type: "DOCTORS", label: "Danh sách bác sĩ", url: "/doctors" }];
  const enriched = enrichActionsFromTools(base, [{
    status: "EXECUTED",
    tool: "search_directory",
    data: {
      entityType: "DOCTOR",
      items: [
        { id: 10, name: "BS. Trần Thị B", specialty: "Cơ Xương Khớp" },
        { id: 11, name: "BS. Lê Văn C", specialty: "Cơ Xương Khớp" },
      ],
    },
  }]);
  assert.equal(enriched[0].label, "BS. Trần Thị B");
  assert.equal(enriched[0].url, "/doctors/10");
  assert.equal(enriched[1].label, "BS. Lê Văn C");
  assert.equal(enriched[1].url, "/doctors/11");
  assert.equal(enriched[2].url, "/doctors");
});

test("prompt isolator omits triage followup instructions in SYSTEM_SUPPORT mode", () => {
  const isolated = buildIsolatedMessages({
    userMessage: "tôi muốn đặt lịch khám",
    state: "CLARIFYING",
    mode: "SYSTEM_SUPPORT",
    contextData: { actions: [{ label: "Chọn bác sĩ để đặt lịch", url: "/doctors" }] },
  });
  const userContent = isolated.messages[1].content;
  assert.match(userContent, /KHÔNG hỏi lại câu hỏi sàng lọc triệu chứng/i);
});

test("new patient data tools enforce strict authenticated user scoping and FINALIZED/ISSUED filters", async () => {
  const captured = {};
  const fakePrisma = {
    medical_records: {
      findMany: async (args) => {
        captured.medicalRecordsWhere = args.where;
        return [];
      },
    },
    prescriptions: {
      findMany: async (args) => {
        captured.prescriptionsWhere = args.where;
        return [];
      },
    },
    lab_orders: {
      findMany: async (args) => {
        captured.labOrdersWhere = args.where;
        return [];
      },
    },
    patient_profiles: {
      findMany: async (args) => {
        captured.profilesWhere = args.where;
        return [];
      },
    },
    notifications: {
      findMany: async (args) => {
        captured.notificationsWhere = args.where;
        return [];
      },
    },
  };

  const bundle = getMedicalHarnessBundle();
  const registry = createDefaultMedicalToolRegistry({ prismaClient: fakePrisma, policy: bundle.policy });
  const identity = { authenticatedUserId: 99, authenticatedRole: "Patient", authenticatedSessionId: "s-1" };

  await registry.execute("get_my_medical_records", { limit: 3 }, identity);
  await registry.execute("get_my_prescriptions", { limit: 3 }, identity);
  await registry.execute("get_my_clinical_orders", { limit: 3 }, identity);
  await registry.execute("get_my_patient_profiles", { limit: 3 }, identity);
  await registry.execute("get_my_notifications", { limit: 3 }, identity);

  assert.equal(captured.medicalRecordsWhere.status, "FINALIZED");
  assert.equal(captured.medicalRecordsWhere.appointments.patient_profiles.account_id, 99);
  assert.equal(captured.prescriptionsWhere.status, "ISSUED");
  assert.equal(captured.prescriptionsWhere.medical_records.status, "FINALIZED");
  assert.equal(captured.prescriptionsWhere.medical_records.appointments.patient_profiles.account_id, 99);
  assert.equal(captured.labOrdersWhere.patient_profiles.account_id, 99);
  assert.equal(captured.profilesWhere.account_id, 99);
  assert.equal(captured.notificationsWhere.user_id, 99);
});
