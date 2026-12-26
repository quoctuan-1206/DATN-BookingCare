import { foldVietnameseText } from "../utils/text-normalizer.js";

const SAFE_INTERNAL_ROUTE_PATTERNS = [
  /^\/$/,
  /^\/doctors(?:\/\d+)?(?:\?[^\s#]*)?$/,
  /^\/clinics(?:\/\d+)?$/,
  /^\/specialties(?:\/\d+)?$/,
  /^\/articles(?:\/\d+)?$/,
  /^\/help(?:\/patient-[a-z0-9-]+-guide)?$/,
  /^\/clinical-services(?:\/\d+)?$/,
  /^\/clinical-booking$/,
  /^\/patient$/,
  /^\/patient\/appointments(?:\/\d+)?$/,
  /^\/patient\/profiles$/,
  /^\/patient\/health-record$/,
  /^\/patient\/medical-records(?:\/\d+)?$/,
  /^\/patient\/clinical$/,
  /^\/patient\/notifications$/,
  /^\/patient\/profile$/,
  /^\/login$/,
  /^\/register$/,
  /^\/forgot-password$/,
];

export function isSafePatientActionUrl(url) {
  if (typeof url !== "string") return false;
  const trimmed = url.trim();
  if (!trimmed.startsWith("/") || trimmed.startsWith("//")) return false;
  return SAFE_INTERNAL_ROUTE_PATTERNS.some((pattern) => pattern.test(trimmed));
}

export function normalizeAction(action) {
  if (!action || !isSafePatientActionUrl(action.url)) return null;
  return {
    id: String(action.id || "action"),
    type: String(action.type || "NAVIGATE"),
    label: String(action.label || "Mở trang").slice(0, 80),
    description: action.description ? String(action.description).slice(0, 140) : null,
    url: action.url.trim(),
  };
}

export const PATIENT_ACTION_CATALOG = Object.freeze({
  BOOK_APPOINTMENT: {
    id: "book-appointment",
    type: "BOOKING",
    label: "Chọn bác sĩ để đặt lịch",
    description: "Xem danh sách bác sĩ và chọn khung giờ khám phù hợp",
    url: "/doctors",
  },
  CLINICAL_BOOKING: {
    id: "clinical-booking",
    type: "CLINICAL_BOOKING",
    label: "Đặt lịch xét nghiệm / cận lâm sàng",
    description: "Tự chọn dịch vụ, cơ sở và khung giờ thực hiện",
    url: "/clinical-booking",
  },
  CLINICAL_SERVICES: {
    id: "clinical-services",
    type: "CLINICAL_SERVICES",
    label: "Danh mục dịch vụ cận lâm sàng",
    description: "Tra cứu xét nghiệm, siêu âm, X-quang, nội soi và chi phí",
    url: "/clinical-services",
  },
  MY_APPOINTMENTS: {
    id: "my-appointments",
    type: "APPOINTMENTS",
    label: "Lịch hẹn của tôi",
    description: "Xem, đổi lịch, hủy lịch, thanh toán VNPAY hoặc đánh giá bác sĩ",
    url: "/patient/appointments",
  },
  MY_MEDICAL_RECORDS: {
    id: "my-medical-records",
    type: "MEDICAL_RECORDS",
    label: "Hồ sơ bệnh án & đơn thuốc",
    description: "Xem lịch sử khám đã hoàn tất và đơn thuốc đã phát hành",
    url: "/patient/medical-records",
  },
  MY_CLINICAL_ORDERS: {
    id: "my-clinical-orders",
    type: "CLINICAL_ORDERS",
    label: "Phiếu xét nghiệm & cận lâm sàng",
    description: "Theo dõi trạng thái, thanh toán và xem kết quả cận lâm sàng",
    url: "/patient/clinical",
  },
  MY_HEALTH_RECORD: {
    id: "my-health-record",
    type: "HEALTH_RECORD",
    label: "Sổ sức khỏe",
    description: "Xem và cập nhật tiền sử, dị ứng, bệnh nền và chỉ số sinh hiệu",
    url: "/patient/health-record",
  },
  MY_PROFILES: {
    id: "my-profiles",
    type: "PROFILES",
    label: "Hồ sơ người bệnh",
    description: "Quản lý hồ sơ cho bản thân và người thân khi đặt lịch",
    url: "/patient/profiles",
  },
  MY_NOTIFICATIONS: {
    id: "my-notifications",
    type: "NOTIFICATIONS",
    label: "Thông báo của tôi",
    description: "Xem nhắc lịch khám, cập nhật thanh toán và kết quả mới",
    url: "/patient/notifications",
  },
  MY_ACCOUNT: {
    id: "my-account",
    type: "ACCOUNT",
    label: "Tài khoản & mật khẩu",
    description: "Cập nhật thông tin tài khoản và đổi mật khẩu",
    url: "/patient/profile",
  },
  PATIENT_DASHBOARD: {
    id: "patient-dashboard",
    type: "DASHBOARD",
    label: "Bảng điều khiển bệnh nhân",
    description: "Tổng quan nhanh lịch hẹn, hồ sơ và sức khỏe của bạn",
    url: "/patient",
  },
  DOCTORS: {
    id: "doctors",
    type: "DOCTORS",
    label: "Danh sách bác sĩ",
    description: "Tìm bác sĩ theo chuyên khoa, cơ sở và lịch làm việc",
    url: "/doctors",
  },
  CLINICS: {
    id: "clinics",
    type: "CLINICS",
    label: "Cơ sở & phòng khám",
    description: "Xem địa chỉ, chuyên khoa và thông tin các cơ sở y tế",
    url: "/clinics",
  },
  SPECIALTIES: {
    id: "specialties",
    type: "SPECIALTIES",
    label: "Danh sách chuyên khoa",
    description: "Khám phá các chuyên khoa hiện có trên MediUTE",
    url: "/specialties",
  },
  ARTICLES: {
    id: "articles",
    type: "ARTICLES",
    label: "Bài viết sức khỏe",
    description: "Đọc tin tức và cẩm nang y tế đã được xuất bản",
    url: "/articles",
  },
  HELP_CENTER: {
    id: "help-center",
    type: "HELP",
    label: "Hướng dẫn sử dụng",
    description: "Xem hướng dẫn chi tiết thao tác trên hệ thống MediUTE",
    url: "/help",
  },
  FORGOT_PASSWORD: {
    id: "forgot-password",
    type: "AUTH",
    label: "Quên mật khẩu",
    description: "Xác minh OTP qua email để đặt lại mật khẩu",
    url: "/forgot-password",
  },
});

function addUniqueAction(list, action) {
  const safe = normalizeAction(action);
  if (!safe) return;
  if (!list.some((item) => item.url === safe.url && item.type === safe.type)) {
    list.push(safe);
  }
}

function addUniqueTool(list, toolName) {
  if (!list.includes(toolName)) list.push(toolName);
}

const DIRECTORY_SPECIALTY_PATTERNS = [
  { name: "Hô hấp", pattern: /\b(ho hap|phoi|phe quan|hen suyen|kham ho|bi ho|ho khan|ho keo dai|ho co dom|benh ho|kho tho)\b/iu },
  { name: "Tim mạch", pattern: /\b(tim mach|benh tim|dau tim|kham tim|nhip tim|tim dap|bac si tim|chuyen khoa tim|huyet ap)\b/iu },
  { name: "Thần kinh", pattern: /\b(than kinh|kham than kinh|tien dinh|dau dau(?!\s+goi)|chong mat|mat ngu|roi loan giac ngu|dong kinh)\b/iu },
  { name: "Tiêu hóa", pattern: /\b(tieu hoa|kham tieu hoa|da day|kham da day|dai trang|gan mat|kham bung|dau bung|trao nguoc)\b/iu },
  {
    name: "Da liễu",
    pattern: /\b(da lieu|kham da|bac si da|benh da|chuyen khoa da|viem da|nam da|ngua da|di ung da|noi man|me day|benh cham|mun trung ca)\b/iu,
    accentedPattern: /(^|\s)(chàm|mụn|nấm da|khám da)(\s|$|[.,!?])/iu,
  },
  { name: "Tai Mũi Họng", pattern: /\b(tai mui hong|tmh|kham tai|kham mui|kham hong|viem hong|viem xoang|dau hong|amidan|nghet mui)\b/iu },
  { name: "Nhi khoa", pattern: /\b(nhi khoa|kham nhi|tre em)\b/iu },
  { name: "Sản phụ khoa", pattern: /\b(san phu khoa|san khoa|phu khoa|thai san)\b/iu },
  { name: "Xương khớp", pattern: /\b(co xuong khop|xuong khop|chan thuong chinh hinh|kham xuong|kham khop|dau khop|dau goi|cot song|thoat vi|khop)\b/iu },
  {
    name: "Mắt",
    pattern: /\b(nhan khoa|kham mat|chuyen khoa mat|dau mat|mo mat|do mat|ngua mat)\b/iu,
    accentedPattern: /(^|\s)(mắt|bác sĩ mắt)(\s|$|[.,!?])/iu,
  },
  { name: "Răng Hàm Mặt", pattern: /\b(rang ham mat|nha khoa|kham rang)\b/iu },
  { name: "Nội tiết", pattern: /\b(noi tiet|tieu duong|dai thao duong|tuyen giap)\b/iu },
  { name: "Tiết niệu", pattern: /\b(tiet nieu|nam khoa|kham than|than tiet nieu)\b/iu },
  { name: "Tâm thần", pattern: /\b(tam than|tam ly)\b/iu },
  { name: "Ung bướu", pattern: /\b(ung buou|ung thu)\b/iu },
  { name: "Nội tổng quát", pattern: /\b(noi tong quat|da khoa|noi khoa)\b/iu },
];

export function extractSpecialtyFromMessage(message) {
  const raw = String(message || "");
  const folded = foldVietnameseText(raw);
  if (!folded) return null;
  for (const entry of DIRECTORY_SPECIALTY_PATTERNS) {
    if (entry.pattern.test(folded) || (entry.accentedPattern && entry.accentedPattern.test(raw))) {
      return entry.name;
    }
  }
  return null;
}

/**
 * Deterministic router that separates:
 *   - SYSTEM_SUPPORT: how-to / navigation / booking / account / payments / actions
 *   - PERSONAL_DATA: authenticated user reading their own scoped MediUTE records
 *   - DIRECTORY: searching doctors, clinics, specialties, clinical services
 *   - MEDICAL_TRIAGE: symptoms & clinical health guidance
 *
 * Explicit system/personal/directory requests ALWAYS override active symptom
 * conversation context so users never get stuck in repetitive triage questions.
 */
export function routePatientMessage(message, { hasActiveConversation = false } = {}) {
  const folded = foldVietnameseText(message);
  const actions = [];
  const personalTools = [];
  let directoryIntent = null;
  let wantsBooking = false;
  let wantsClinicalBooking = false;
  let hasSystemSupportSignal = false;
  let hasPersonalDataSignal = false;
  let hasDirectorySignal = false;

  const isBookingClinical = /(dat lich|dat|book|dang ky).{0,25}(xet nghiem|sieu am|x[- ]?quang|xray|noi soi|dien tim|ecg|can lam sang|lab)/iu.test(folded);
  const isBookingAppointment = !isBookingClinical && (
    /(muon |can |giup |ho tro |cho toi |cho minh )?(dat|book|dang ky|hen) (lich|hen|kham|bac si)/iu.test(folded)
    || /\b(dat lich|dat hen|book an appointment|schedule an appointment)\b/iu.test(folded)
  );

  // 1. Booking (clinical vs doctor appointment)
  if (isBookingClinical) {
    wantsClinicalBooking = true;
    hasSystemSupportSignal = true;
    addUniqueAction(actions, PATIENT_ACTION_CATALOG.CLINICAL_BOOKING);
    addUniqueAction(actions, PATIENT_ACTION_CATALOG.CLINICAL_SERVICES);
  } else if (isBookingAppointment) {
    wantsBooking = true;
    hasSystemSupportSignal = true;
    addUniqueAction(actions, PATIENT_ACTION_CATALOG.BOOK_APPOINTMENT);
  }

  // 2. Appointments, reschedule, cancel, payments, online video, reviews
  const asksOwnAppointments = /(lich hen cua toi|lich kham cua toi|xem lich hen|xem lich kham|cac lich hen|lich sap toi|co lich hen nao|my appointments|kiem tra lich hen)/iu.test(folded);
  const asksAppointmentActions = /(huy lich|doi lich|chuyen lich|sua lich|thanh toan|vnpay|hoa don|phi kham|tien thuoc|danh gia bac si|cham sao|kham online|tu van video|tu van truc tuyen|vao phong kham|camera|micro|phong video|check[- ]?in|so thu tu|hang doi)/iu.test(folded);
  if (asksOwnAppointments) {
    hasPersonalDataSignal = true;
    addUniqueTool(personalTools, "get_my_appointments");
    addUniqueAction(actions, PATIENT_ACTION_CATALOG.MY_APPOINTMENTS);
  } else if (asksAppointmentActions) {
    hasSystemSupportSignal = true;
    addUniqueAction(actions, PATIENT_ACTION_CATALOG.MY_APPOINTMENTS);
    if (/(kham online|tu van video|tu van truc tuyen|vao phong|hoa don|thanh toan|vnpay|huy lich|doi lich|danh gia)/iu.test(folded)) {
      addUniqueTool(personalTools, "get_my_appointments");
    }
  }

  // 3. Prescriptions (personal data & navigation)
  const asksPrescriptions = /(don thuoc|toa thuoc|thuoc da ke|thuoc bac si ke|xem thuoc|tien don thuoc|my prescriptions)/iu.test(folded);
  if (asksPrescriptions) {
    hasPersonalDataSignal = true;
    addUniqueTool(personalTools, "get_my_prescriptions");
    addUniqueAction(actions, PATIENT_ACTION_CATALOG.MY_MEDICAL_RECORDS);
  }

  // 4. Medical records / exam history
  const asksMedicalRecords = /(benh an|ho so kham|lich su kham|ket qua kham|chan doan cua toi|phieu kham|tai kham|my medical records)/iu.test(folded);
  if (asksMedicalRecords) {
    hasPersonalDataSignal = true;
    addUniqueTool(personalTools, "get_my_medical_records");
    addUniqueAction(actions, PATIENT_ACTION_CATALOG.MY_MEDICAL_RECORDS);
  }

  // 5. Clinical orders / lab results (own vs catalog)
  const asksOwnClinical = /(ket qua xet nghiem|xet nghiem cua toi|phieu xet nghiem|can lam sang cua toi|phieu can lam sang|ket qua sieu am|ket qua x[- ]?quang|ket qua noi soi|my labs|my clinical)/iu.test(folded);
  const asksClinicalCatalog = !isBookingClinical && !asksOwnClinical && /(danh muc xet nghiem|dich vu can lam sang|gia xet nghiem|co nhung xet nghiem|xet nghiem o dau|dich vu xet nghiem)/iu.test(folded);
  if (asksOwnClinical) {
    hasPersonalDataSignal = true;
    addUniqueTool(personalTools, "get_my_clinical_orders");
    addUniqueAction(actions, PATIENT_ACTION_CATALOG.MY_CLINICAL_ORDERS);
  } else if (asksClinicalCatalog) {
    hasDirectorySignal = true;
    addUniqueAction(actions, PATIENT_ACTION_CATALOG.CLINICAL_SERVICES);
    addUniqueAction(actions, PATIENT_ACTION_CATALOG.CLINICAL_BOOKING);
  }

  // 6. Health record (allergies, chronic conditions, vitals, history)
  const asksHealthRecord = /(so suc khoe|ho so suc khoe|di ung cua toi|benh nen cua toi|tien su benh|tien su cua toi|chi so suc khoe|chi so sinh hieu|huyet ap da luu|nhom mau cua toi|my health|my allergies|health summary)/iu.test(folded);
  if (asksHealthRecord) {
    hasPersonalDataSignal = true;
    addUniqueTool(personalTools, "get_my_health_summary");
    addUniqueAction(actions, PATIENT_ACTION_CATALOG.MY_HEALTH_RECORD);
  }

  // 7. Patient profiles (self & relatives)
  const asksProfiles = /(ho so benh nhan|ho so nguoi benh|ho so nguoi di kham|nguoi than|them ho so|sua ho so|xoa ho so|quan ly ho so|my profiles)/iu.test(folded);
  if (asksProfiles) {
    hasPersonalDataSignal = true;
    addUniqueTool(personalTools, "get_my_patient_profiles");
    addUniqueAction(actions, PATIENT_ACTION_CATALOG.MY_PROFILES);
  }

  // 8. Notifications
  const asksNotifications = /(thong bao cua toi|xem thong bao|hop thu thong bao|co thong bao nao|nhac lich|my notifications)/iu.test(folded);
  if (asksNotifications) {
    hasPersonalDataSignal = true;
    addUniqueTool(personalTools, "get_my_notifications");
    addUniqueAction(actions, PATIENT_ACTION_CATALOG.MY_NOTIFICATIONS);
  }

  // 9. Own AI conversations
  if (/(cuoc tro chuyen cua toi|lich su chat|my conversations)/iu.test(folded)) {
    hasPersonalDataSignal = true;
    addUniqueTool(personalTools, "get_my_conversations");
  }

  // 10. Account / password / auth
  if (/(quen mat khau|dat lai mat khau|khoi phuc mat khau|forgot password)/iu.test(folded)) {
    hasSystemSupportSignal = true;
    addUniqueAction(actions, PATIENT_ACTION_CATALOG.FORGOT_PASSWORD);
  } else if (/(doi mat khau|tai khoan cua toi|thong tin tai khoan|cap nhat tai khoan|trang ca nhan)/iu.test(folded)) {
    hasSystemSupportSignal = true;
    addUniqueAction(actions, PATIENT_ACTION_CATALOG.MY_ACCOUNT);
  }

  // 11. Directory lookup (doctors / clinics / specialties)
  const asksDoctorDir = /(tim bac si|bac si nao|danh sach bac si|chon bac si|xem bac si|goi y bac si|bac si chuyen khoa|find a doctor|lich lam viec bac si|thong tin (?:ve )?bac si|ho so bac si|chi tiet bac si|gioi thieu bac si|xem lich bac si|dat (?:kham|lich) (?:voi )?bac si)/iu.test(folded);
  const asksClinicDir = /(tim phong kham|phong kham nao|co so y te|danh sach phong kham|chi nhanh|dia chi phong kham|kham o dau|find a clinic)/iu.test(folded);
  const asksSpecialtyDir = /(chuyen khoa nao|danh sach chuyen khoa|co nhung chuyen khoa|cac chuyen khoa|find a specialty)/iu.test(folded);
  if (asksDoctorDir) {
    hasDirectorySignal = true;
    directoryIntent = "SEARCH_DOCTOR";
    addUniqueAction(actions, PATIENT_ACTION_CATALOG.DOCTORS);
  } else if (asksClinicDir) {
    hasDirectorySignal = true;
    directoryIntent = "SEARCH_CLINIC";
    addUniqueAction(actions, PATIENT_ACTION_CATALOG.CLINICS);
  } else if (asksSpecialtyDir) {
    hasDirectorySignal = true;
    directoryIntent = "SEARCH_SPECIALTY";
    addUniqueAction(actions, PATIENT_ACTION_CATALOG.SPECIALTIES);
  }

  // 12. Articles & Help / General system usage
  if (/(bai viet y te|tin tuc suc khoe|cam nang suc khoe|xem bai viet)/iu.test(folded)) {
    hasSystemSupportSignal = true;
    addUniqueAction(actions, PATIENT_ACTION_CATALOG.ARTICLES);
  }
  if (/(huong dan su dung|cach dung|cach su dung|huong dan he thong|he thong co nhung chuc nang|trang tro giup|can ho tro su dung|lam sao de|lam the nao de)/iu.test(folded)) {
    hasSystemSupportSignal = true;
    addUniqueAction(actions, PATIENT_ACTION_CATALOG.HELP_CENTER);
  }
  if (/(bang dieu khien|trang tong quan benh nhan|khu vuc benh nhan)/iu.test(folded)) {
    hasSystemSupportSignal = true;
    addUniqueAction(actions, PATIENT_ACTION_CATALOG.PATIENT_DASHBOARD);
  }

  // 13. Determine primary lane (explicit non-triage requests override active symptom context)
  let lane = "MEDICAL_TRIAGE";
  if (hasPersonalDataSignal) {
    lane = "PERSONAL_DATA";
  } else if (hasSystemSupportSignal) {
    lane = "SYSTEM_SUPPORT";
  } else if (hasDirectorySignal) {
    lane = "DIRECTORY";
  }

  // Keep triage intent when user ALSO describes new symptoms with no system/personal ask.
  if (lane === "MEDICAL_TRIAGE" && !hasActiveConversation) {
    // No special override; standard triage handles it.
  }

  const requestedSpecialty = (directoryIntent || wantsBooking)
    ? extractSpecialtyFromMessage(message)
    : null;

  return {
    lane,
    personalTools,
    directoryIntent,
    requestedSpecialty,
    wantsBooking,
    wantsClinicalBooking,
    includeGuides: lane === "SYSTEM_SUPPORT" || lane === "PERSONAL_DATA" || lane === "DIRECTORY",
    actions: actions.slice(0, 4),
    isExplicitSystemRequest: hasPersonalDataSignal || hasSystemSupportSignal || hasDirectorySignal,
  };
}

/**
 * Enrich navigation actions using actual retrieved database entities (e.g. direct link
 * to a specific doctor, appointment, or medical record) while keeping URLs allowlisted.
 */
export function enrichActionsFromTools(baseActions = [], toolOutputs = []) {
  const actions = baseActions.map((a) => ({ ...a }));

  for (const output of toolOutputs) {
    if (!output || output.status !== "EXECUTED" || !output.data) continue;

    if (output.tool === "search_directory" && output.data.entityType === "DOCTOR" && Array.isArray(output.data.items) && output.data.items.length > 0) {
      const validDoctors = output.data.items
        .filter((doc) => doc?.id && doc?.name && isSafePatientActionUrl(`/doctors/${doc.id}`))
        .slice(0, 3);
      if (validDoctors.length > 0) {
        const topDoc = validDoctors[0];
        const bookingIdx = actions.findIndex((a) => a.type === "BOOKING");
        if (bookingIdx >= 0) {
          actions[bookingIdx] = {
            ...actions[bookingIdx],
            label: `Đặt khám với ${topDoc.name}`,
            url: `/doctors/${topDoc.id}`,
          };
        }
        const doctorActions = validDoctors.map((doc) => {
          const slot = doc.nextAvailableSlot;
          const slotText = !slot
            ? null
            : typeof slot === "string"
              ? slot
              : [slot.date, slot.start_time && slot.end_time ? `${slot.start_time}–${slot.end_time}` : slot.start_time]
                  .filter(Boolean)
                  .join(" ");
          return {
            id: `doctor-${doc.id}`,
            type: "DOCTORS",
            label: doc.name,
            description: [doc.specialty, doc.clinicName, slotText ? `Lịch gần nhất: ${slotText}` : null]
              .filter(Boolean)
              .join(" · ") || "Xem hồ sơ & đặt lịch khám",
            url: `/doctors/${doc.id}`,
          };
        });

        if (bookingIdx >= 0) {
          // Put remaining matched doctors right after the upgraded booking action.
          const extraDoctors = doctorActions.slice(1);
          actions.splice(bookingIdx + 1, 0, ...extraDoctors);
        } else {
          // Put all matched doctor links before the generic /doctors button.
          const dirIdx = actions.findIndex((a) => a.type === "DOCTORS" && a.url === "/doctors");
          if (dirIdx >= 0) {
            actions.splice(dirIdx, 0, ...doctorActions);
          } else {
            actions.unshift(...doctorActions);
          }
        }
      }
    }

    if (output.tool === "get_my_appointments" && Array.isArray(output.data.appointments) && output.data.appointments.length === 1) {
      const appt = output.data.appointments[0];
      const url = `/patient/appointments/${appt.id}`;
      if (isSafePatientActionUrl(url)) {
        const idx = actions.findIndex((a) => a.type === "APPOINTMENTS");
        if (idx >= 0) {
          actions[idx] = {
            ...actions[idx],
            label: `Xem lịch ${appt.booking_code || `#${appt.id}`}`,
            url,
          };
        }
      }
    }

    if (output.tool === "get_my_medical_records" && Array.isArray(output.data.records) && output.data.records.length === 1) {
      const rec = output.data.records[0];
      const url = `/patient/medical-records/${rec.id}`;
      if (isSafePatientActionUrl(url)) {
        const idx = actions.findIndex((a) => a.type === "MEDICAL_RECORDS");
        if (idx >= 0) {
          actions[idx] = {
            ...actions[idx],
            label: "Xem chi tiết bệnh án mới nhất",
            url,
          };
        }
      }
    }
  }

  return actions.map(normalizeAction).filter(Boolean).slice(0, 4);
}
