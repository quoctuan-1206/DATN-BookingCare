import { foldVietnameseText } from "../utils/text-normalizer.js";

const SYMPTOM_PATTERNS = [
  { key: "đau đầu", regex: /\b(dau dau(?!\s+goi)|nhuc dau|headache|migraine)\b/i },
  { key: "đau nửa đầu", regex: /\b(dau nua dau)\b/i },
  { key: "đau họng", regex: /\b(dau hong|rat hong|sore throat)\b/i },
  { key: "sốt nhẹ", regex: /\b(sot nhe|mild fever|low[- ]grade fever)\b/i },
  { key: "sốt cao", regex: /\b(sot cao|high fever)\b/i },
  { key: "sốt", regex: /\b(bi sot|sot|fever)\b/i },
  { key: "ho khan", regex: /\b(ho khan|dry cough)\b/i },
  { key: "ho có đờm", regex: /\b(ho co dom|ho dom|productive cough)\b/i },
  { key: "ho", regex: /\b(bi ho|ho|cough)\b/i },
  { key: "sổ mũi", regex: /\b(so mui|chay nuoc mui|runny nose)\b/i },
  { key: "nghẹt mũi", regex: /\b(nghet mui|tac mui|nasal congestion)\b/i },
  { key: "đau bụng", regex: /\b(dau bung|abdominal pain|stomach pain|stomachache)\b/i },
  { key: "đau thượng vị", regex: /\b(dau thuong vi|dau da day|dau bao tu|nong rat da day|viem da day|trao nguoc|heartburn|gastritis)\b/i },
  { key: "đau răng / nha khoa", regex: /\b(dau rang|nhuc rang|sau rang|kham rang|nha khoa|viem nuou|chay mau chan rang|toothache|dental)\b/i },
  { key: "buồn nôn", regex: /\b(buon non|nausea|nauseous)\b/i },
  { key: "nôn ói", regex: /\b(non oi|bi non|oi mua|vomiting)\b/i },
  { key: "tiêu chảy", regex: /\b(tieu chay|di ngoai long|di cau long|diarrhea)\b/i },
  { key: "táo bón", regex: /\b(tao bon|constipation)\b/i },
  { key: "chóng mặt", regex: /\b(chong mat|hoa mat|dizziness|dizzy|vertigo)\b/i },
  { key: "mệt mỏi", regex: /\b(met moi|ue oai|suy nhuoc|fatigue)\b/i },
  { key: "khó thở nhẹ", regex: /\b(kho tho nhe|hut hoi|mild shortness of breath)\b/i },
  { key: "đau ngực", regex: /\b(dau nguc|tuc nguc|chest pain)\b/i },
  { key: "phát ban", regex: /\b(phat ban|noi man|me day|rash|hives)\b/i },
  { key: "ngứa", regex: /\b(ngua|itching|itchy)\b/i },
  { key: "mất ngủ", regex: /\b(mat ngu|kho ngu|insomnia)\b/i },
  { key: "đau lưng", regex: /\b(dau lung|back pain)\b/i },
  { key: "đau cổ chân", regex: /\b(dau (?:co chan|mat ca|mat ca chan)|ankle pain)\b/i },
  { key: "đau đầu gối", regex: /\b(dau (?:dau goi|khop goi|goi)|knee pain)\b/i },
  { key: "đau cổ tay", regex: /\b(dau co tay|wrist pain)\b/i },
  { key: "đau vai", regex: /\b(dau vai|co vai gay|shoulder pain)\b/i },
  { key: "đau chân / tay", regex: /\b(dau (?:ban chan|cang chan|bap chan|chan|ban tay|canh tay|tay|got chan))\b/i },
  { key: "bong gân / trật khớp", regex: /\b(bong gan|trat khop|sai khop|sprain|dislocation)\b/i },
  { key: "sưng đỏ", regex: /\b(sung do|sung tay|sung ne|sung|swelling|swollen)\b/i },
  { key: "bầm tím", regex: /\b(bam tim|vet bam|tu mau|bruise|bruising)\b/i },
  { key: "té ngã / chấn thương", regex: /\b(bi te|te nga|bi nga|te|nga|va dap|chan thuong|fall|injury)\b/i },
  { key: "đau khớp", regex: /\b(dau khop|sung khop|joint pain)\b/i },
  { key: "đau mắt", regex: /\b(dau mat|do mat|ngua mat|eye pain|red eye)\b/i },
  { key: "ù tai", regex: /\b(u tai|dau tai|ear pain|tinnitus)\b/i },
  { key: "tiểu buốt", regex: /\b(tieu buot|tieu rat|tieu dat|painful urination)\b/i },
  { key: "đau tinh hoàn / bìu", regex: /\b(dau (?:tinh hoan|biu|hon bi|bi)|testicular pain|scrotal pain)\b/i },
  { key: "đau vùng kín / bộ phận sinh dục nam", regex: /\b((?:dau|sung|ngua|rat|buot)\s+(?:duong vat|quy dau|bao quy dau|cau nho|chim|cu|cua quy)|penile pain|penis pain)\b/i },
  { key: "đau vùng kín / bộ phận sinh dục nữ", regex: /\b((?:dau|sung|ngua|rat)\s+(?:am dao|am ho|cua minh|co be)|vaginal pain|vulvar pain)\b/i },
  { key: "đau vùng kín / bẹn", regex: /\b((?:dau|sung|ngua|rat)\s+(?:vung kin|ben|hang|co quan sinh duc|bo phan sinh duc)|groin pain|genital pain)\b/i },
  { key: "khó nuốt", regex: /\b(kho nuot|nuot dau|nuot vuong|difficulty swallowing)\b/i },
  { key: "nhìn mờ", regex: /\b(nhin mo|hoa mat|mo mat|blurred vision)\b/i },
  { key: "tê bì", regex: /\b(te bi|te tay|te chan|numbness)\b/i },
  { key: "cứng gáy", regex: /\b(cung gay|co cung|stiff neck)\b/i },
  { key: "chấn thương đầu", regex: /\b(chan thuong dau|va dap dau|dap dau|head injury)\b/i },
];

const SPECIALTY_RULES = [
  { specialty: "Tai Mũi Họng", keywords: ["đau họng", "ho", "sổ mũi", "nghẹt mũi", "ù tai", "khó nuốt"] },
  { specialty: "Tiêu hóa", keywords: ["đau bụng", "đau thượng vị", "buồn nôn", "nôn ói", "tiêu chảy", "táo bón"] },
  { specialty: "Thần kinh", keywords: ["đau đầu", "đau nửa đầu", "chóng mặt", "tê bì", "nhìn mờ", "cứng gáy", "mất ngủ"] },
  { specialty: "Da liễu", keywords: ["phát ban", "ngứa"] },
  { specialty: "Tim mạch", keywords: ["đau ngực", "khó thở nhẹ"] },
  { specialty: "Cơ Xương Khớp", keywords: ["đau lưng", "đau khớp", "đau cổ chân", "đau đầu gối", "đau cổ tay", "đau vai", "đau chân / tay", "bong gân / trật khớp", "sưng đỏ", "bầm tím", "té ngã / chấn thương"] },
  { specialty: "Răng Hàm Mặt", keywords: ["đau răng / nha khoa"] },
  { specialty: "Mắt", keywords: ["đau mắt"] },
  { specialty: "Nam khoa / Tiết niệu", keywords: ["đau tinh hoàn / bìu", "đau vùng kín / bộ phận sinh dục nam"] },
  { specialty: "Phụ khoa", keywords: ["đau vùng kín / bộ phận sinh dục nữ"] },
  { specialty: "Tiết niệu", keywords: ["tiểu buốt", "đau vùng kín / bẹn"] },
  { specialty: "Nội tổng quát", keywords: ["sốt", "sốt nhẹ", "sốt cao", "mệt mỏi"] },
];

const URGENT_RED_FLAG_PATTERNS = [
  { key: "high_fever", label: "Sốt cao (≥ 39°C)", regex: /\b(sot\s*(?:3[9]|4[0-2])(?:[.,]\d)?|sot cao|39(?:[.,]\d)?\s*(?:do|°?c)|40(?:[.,]\d)?\s*(?:do|°?c))\b/i },
  { key: "severe_pain", label: "Đau mức độ nặng (≥ 8/10 hoặc dữ dội)", regex: /\b((?:8|9|10)\s*\/\s*10|dau du doi|rat dau|khong chiu noi|severe pain)\b/i },
  { key: "persistent_vomiting", label: "Nôn liên tục / không giữ được nước", regex: /\b(non lien tuc|non nhieu|khong an uong duoc|mat nuoc)\b/i },
  { key: "head_injury_recent", label: "Chấn thương đầu gần đây", regex: /\b(chan thuong dau|va dap dau|bi nga dap dau|recent head injury)\b/i },
  { key: "limb_trauma_warning", label: "Nghi ngờ tổn thương khớp/xương sau té ngã (cần đánh giá sớm / chụp X-quang)", regex: /\b(?:(?:te|nga|va dap).{0,25}(?:sung|do|bam|bien dang|khong di duoc)|(?:sung|do|bam|bien dang).{0,25}(?:te|nga|va dap))\b/i },
  { key: "neuro_warning", label: "Triệu chứng thần kinh cần đánh giá sớm", regex: /\b(nhin mo|te bi|cung gay|noi kho|lu lan)\b/i },
  { key: "chest_discomfort", label: "Đau/tức ngực", regex: /\b(dau nguc|tuc nguc|chest pain)\b/i },
  { key: "breathing_discomfort", label: "Khó thở hoặc hụt hơi", regex: /\b(kho tho|hut hoi|shortness of breath)\b/i },
  { key: "swallowing_difficulty", label: "Khó nuốt rõ", regex: /\b(kho nuot|khong nuot duoc|nuot dau nhieu)\b/i },
  { key: "testicular_torsion_risk", label: "Đau dữ dội/đột ngột tinh hoàn hoặc bìu (nguy cơ xoắn tinh hoàn — cần khám cấp cứu ngay)", regex: /\b(dau (?:du doi|dot ngot|rat dau).{0,25}(?:tinh hoan|biu)|(?:tinh hoan|biu).{0,25}(?:sung to|tim|xoan|du doi|dot ngot))\b/i },
  { key: "prolonged_fever", label: "Sốt kéo dài ≥ 3 ngày", regex: /\bsot\b.{0,30}\b([3-9]|\d{2})\s*ngay\b/i },
];

export function createEmptySymptomState() {
  return {
    chief_complaint: "",
    symptoms: [],
    onset: { time: "", pattern: "" },
    duration: "",
    severity: null,
    location: "",
    characteristics: "",
    associated_symptoms: [],
    aggravating_factors: [],
    relieving_factors: [],
    medical_history: [],
    current_medications: [],
    allergies: [],
    age_group: "",
    pregnancy_status: "",
    risk_factors: [],
    red_flags: [],
    missing_information: [],
    skipped_topics: [],
    updated_at: null,
  };
}

function uniquePush(target, value) {
  if (!value) return;
  const trimmed = String(value).trim();
  if (!trimmed) return;
  if (!target.some((item) => item.toLowerCase() === trimmed.toLowerCase())) {
    target.push(trimmed);
  }
}

function extractOnsetTime(folded) {
  const patterns = [
    /(tu hom qua|tu sang nay|tu toi qua|tu chieu qua|tu dem qua|sang nay|chieu nay|toi nay|dem qua|hom qua|vua moi|moi bi)/i,
    /(cach day\s+\d+\s*(?:phut|gio|tieng|ngay|tuan|thang)|\d+\s*(?:phut|gio|tieng|ngay|tuan|thang)\s+truoc)/i,
    /(since yesterday|since this morning|this morning|last night|\d+\s*(?:hours?|days?|weeks?)\s+ago)/i,
  ];
  for (const regex of patterns) {
    const match = folded.match(regex);
    if (match) return match[1].trim();
  }
  return "";
}

function extractDuration(folded) {
  const patterns = [
    /(?:duoc|khoang|hon|keo dai)?\s*(\d+\s*(?:phut|gio|tieng|ngay|tuan|thang))(?:\s*(?:roi|nay))?/i,
    /(tu hom qua)/i,
    /(\d+\s*(?:hours?|days?|weeks?|months?))/i,
  ];
  for (const regex of patterns) {
    const match = folded.match(regex);
    if (match) {
      if (match[1] === "tu hom qua") return "khoảng 1 ngày";
      return match[1].trim();
    }
  }
  return "";
}

function extractOnsetPattern(folded) {
  if (/\b(dot ngot|bat ngo|sudden|suddenly)\b/i.test(folded)) return "đột ngột";
  if (/\b(tang dan|tu tu|gradual|gradually)\b/i.test(folded)) return "tăng dần";
  if (/\b(tung con|luc bi luc het|intermittent)\b/i.test(folded)) return "từng cơn";
  if (/\b(lien tuc|am i|khong dut|constant|continuous)\b/i.test(folded)) return "liên tục / âm ỉ";
  return "";
}

function extractSeverity(folded) {
  const scaleMatch = folded.match(/\b(10|[1-9])\s*(?:\/\s*10|tren\s*10)\b/i)
    || folded.match(/\b(?:muc|diem|khoang)\s*(10|[1-9])\b/i)
    || folded.match(/^\s*(10|[1-9])\s*$/);
  if (scaleMatch) return Number.parseInt(scaleMatch[1], 10);
  if (/\b(du doi|rat nang|khong chiu noi|severe|excruciating)\b/i.test(folded)) return 9;
  if (/\b(nang|nhieu|dau nhieu)\b/i.test(folded)) return 7;
  if (/\b(vua|trung binh|moderate)\b/i.test(folded)) return 5;
  if (/\b(nhe|hoi dau|am i|mild)\b/i.test(folded)) return 3;
  return null;
}

function extractLocation(folded) {
  const locations = [
    ["trán", /\b(vung tran|o tran|dau tran|forehead)\b/i],
    ["thái dương", /\b(thai duong|temple)\b/i],
    ["nửa đầu", /\b(nua dau|mot ben dau|one side of head)\b/i],
    ["sau gáy", /\b(sau gay|vung gay|back of head)\b/i],
    ["bụng trên / thượng vị", /\b(thuong vi|bung tren|upper abdomen)\b/i],
    ["bụng dưới phải", /\b(bung duoi phai|ho chau phai|lower right abdomen)\b/i],
    ["bụng dưới", /\b(bung duoi|lower abdomen)\b/i],
    ["ngực trái", /\b(nguc trai|left chest)\b/i],
    ["họng / amidan", /\b(o hong|co hong|amidan|throat)\b/i],
    ["lưng dưới", /\b(lung duoi|that lung|lower back)\b/i],
  ];
  for (const [label, regex] of locations) {
    if (regex.test(folded)) return label;
  }
  return "";
}

function extractCharacteristics(folded) {
  const hits = [];
  if (/\b(dau nhoi|nhoi buot|throbbing|sharp)\b/i.test(folded)) hits.push("đau nhói");
  if (/\b(am i|e am|dull)\b/i.test(folded)) hits.push("âm ỉ");
  if (/\b(bop nghet|cang tuc|squeezing|tight)\b/i.test(folded)) hits.push("căng tức");
  if (/\b(nong rat|rat|burning)\b/i.test(folded)) hits.push("nóng rát");
  if (/\b(quan that|dau quan|cramping)\b/i.test(folded)) hits.push("quặn thắt");
  return hits.join(", ");
}

function extractAgeGroup(folded) {
  const ageMatch = folded.match(/\b(\d{1,3})\s*(?:tuoi|years? old)\b/i);
  if (ageMatch) {
    const age = Number.parseInt(ageMatch[1], 10);
    if (age >= 0 && age < 2) return "trẻ sơ sinh / dưới 2 tuổi";
    if (age >= 2 && age < 12) return "trẻ em (2–11 tuổi)";
    if (age >= 12 && age < 18) return "vị thành niên (12–17 tuổi)";
    if (age >= 18 && age < 65) return "người trưởng thành (18–64 tuổi)";
    if (age >= 65 && age <= 120) return "người cao tuổi (≥ 65 tuổi)";
  }
  if (/\b(so sinh|em be|tre nho|infant|baby)\b/i.test(folded)) return "trẻ nhỏ";
  if (/\b(tre em|con toi|child)\b/i.test(folded)) return "trẻ em";
  if (/\b(nguoi gia|cao tuoi|ong toi|ba toi|elderly)\b/i.test(folded)) return "người cao tuổi";
  return "";
}

function extractPregnancyStatus(folded) {
  if (/\b(khong mang thai|khong co thai|not pregnant)\b/i.test(folded)) return "không mang thai";
  if (/\b(dang mang thai|co thai|ba bau|thai phu|pregnant)\b/i.test(folded)) return "đang mang thai";
  return "";
}

function extractListByHint(message, folded, regexes) {
  const out = [];
  for (const regex of regexes) {
    const m = folded.match(regex);
    if (m && m[1]) {
      out.push(m[1].trim().slice(0, 100));
    }
  }
  // Keep original casing only when clean.
  void message;
  return out;
}

export function detectSensitiveSkipRequest(message) {
  const folded = foldVietnameseText(message);
  return /\b(bo qua|khong muon (tra loi|noi|chia se)|de sau|skip|prefer not to say)\b/i.test(folded);
}

export function computeMissingInformation(state) {
  const missing = [];
  const skipped = new Set(state.skipped_topics || []);
  const check = (key, filled) => {
    if (!filled && !skipped.has(key)) missing.push(key);
  };

  check("chief_complaint", Boolean(state.chief_complaint));
  check("onset_time", Boolean(state.onset?.time));
  check("onset_pattern", Boolean(state.onset?.pattern));
  check("duration", Boolean(state.duration));
  check("severity", state.severity !== null && state.severity !== undefined);
  check("location", Boolean(state.location));
  check("associated_symptoms", state.associated_symptoms.length > 0);
  check("medical_history", state.medical_history.length > 0);
  check("current_medications", state.current_medications.length > 0);
  check("allergies", state.allergies.length > 0);
  check("age_group", Boolean(state.age_group));

  return missing;
}

export function recommendSpecialty(symptomState) {
  const allSymptoms = [
    symptomState?.chief_complaint,
    ...(symptomState?.symptoms || []),
    ...(symptomState?.associated_symptoms || []),
  ].filter(Boolean);
  for (const rule of SPECIALTY_RULES) {
    if (rule.keywords.some((kw) => allSymptoms.includes(kw))) {
      return rule.specialty;
    }
  }
  return allSymptoms.length > 0 ? "Nội tổng quát" : null;
}

export function extractAndMergeSymptoms({
  message,
  existingState = null,
  lastAskedTopics = [],
  nowIso = new Date().toISOString(),
}) {
  const base = createEmptySymptomState();
  const state = existingState
    ? {
        ...base,
        ...existingState,
        onset: { ...base.onset, ...(existingState.onset || {}) },
        symptoms: [...(existingState.symptoms || [])],
        associated_symptoms: [...(existingState.associated_symptoms || [])],
        aggravating_factors: [...(existingState.aggravating_factors || [])],
        relieving_factors: [...(existingState.relieving_factors || [])],
        medical_history: [...(existingState.medical_history || [])],
        current_medications: [...(existingState.current_medications || [])],
        allergies: [...(existingState.allergies || [])],
        risk_factors: [...(existingState.risk_factors || [])],
        red_flags: [...(existingState.red_flags || [])],
        skipped_topics: [...(existingState.skipped_topics || [])],
      }
    : base;

  const folded = foldVietnameseText(message);

  // Respect user opting out of sensitive questions.
  if (detectSensitiveSkipRequest(message) && lastAskedTopics.length > 0) {
    for (const topic of lastAskedTopics) uniquePush(state.skipped_topics, topic);
  }

  // Extract symptoms without overwriting more specific forms.
  const newlyFound = [];
  for (const item of SYMPTOM_PATTERNS) {
    if (item.regex.test(folded)) {
      if (item.key === "sốt" && newlyFound.some((s) => s === "sốt nhẹ" || s === "sốt cao")) continue;
      if (item.key === "ho" && newlyFound.some((s) => s === "ho khan" || s === "ho có đờm")) continue;
      if (item.key === "đau đầu" && newlyFound.includes("đau nửa đầu")) continue;
      newlyFound.push(item.key);
      uniquePush(state.symptoms, item.key);
    }
  }

  if (!state.chief_complaint && newlyFound.length > 0) {
    state.chief_complaint = newlyFound[0];
  } else if (state.chief_complaint && newlyFound.length > 0) {
    for (const sym of newlyFound) {
      if (sym !== state.chief_complaint) uniquePush(state.associated_symptoms, sym);
    }
  } else if (!state.chief_complaint && state.symptoms.length > 0) {
    state.chief_complaint = state.symptoms[0];
  }
  if (newlyFound.length > 1) {
    for (const sym of newlyFound.slice(1)) uniquePush(state.associated_symptoms, sym);
  }

  const onsetTime = extractOnsetTime(folded);
  if (onsetTime) state.onset.time = onsetTime;

  const onsetPattern = extractOnsetPattern(folded);
  if (onsetPattern) state.onset.pattern = onsetPattern;

  const duration = extractDuration(folded);
  if (duration) state.duration = duration;

  const severity = extractSeverity(folded);
  if (severity !== null) state.severity = severity;

  const location = extractLocation(folded);
  if (location) state.location = location;

  const characteristics = extractCharacteristics(folded);
  if (characteristics) state.characteristics = characteristics;

  const ageGroup = extractAgeGroup(folded);
  if (ageGroup) {
    state.age_group = ageGroup;
    if (ageGroup.includes("cao tuổi") || ageGroup.includes("dưới 2 tuổi")) {
      uniquePush(state.risk_factors, ageGroup);
    }
  }

  const pregnancyStatus = extractPregnancyStatus(folded);
  if (pregnancyStatus) {
    state.pregnancy_status = pregnancyStatus;
    if (pregnancyStatus === "đang mang thai") uniquePush(state.risk_factors, "đang mang thai");
  }

  if (/\b(khong co tien su|chua tung bi benh nen|khong benh nen)\b/i.test(folded)) {
    uniquePush(state.medical_history, "người dùng báo chưa ghi nhận bệnh nền");
  } else {
    for (const item of extractListByHint(message, folded, [
      /\b(?:tien su|bi benh nen|dang bi)\s+(?:benh\s+)?(tieu duong|cao huyet ap|tang huyet ap|hen suyen|tim mach|suy than|viem gan|da day|ung thu)/i,
    ])) uniquePush(state.medical_history, item);
  }

  if (/\b(khong di ung|chua tung di ung)\b/i.test(folded)) {
    uniquePush(state.allergies, "người dùng báo chưa ghi nhận dị ứng");
  } else {
    for (const item of extractListByHint(message, folded, [
      /\bdi ung (?:voi )?([^.,;\n]{2,60})/i,
    ])) uniquePush(state.allergies, item);
  }

  if (/\b(khong dung thuoc|chua uong thuoc|khong uong thuoc)\b/i.test(folded)) {
    uniquePush(state.current_medications, "chưa dùng thuốc");
  } else {
    for (const item of extractListByHint(message, folded, [
      /\b(?:dang uong|da uong|dang dung)\s+(paracetamol|ibuprofen|panadol|efferalgan|aspirin|khang sinh|thuoc ha sot|thuoc huyet ap|thuoc tieu duong)/i,
    ])) uniquePush(state.current_medications, item);
  }

  for (const item of extractListByHint(message, folded, [
    /\b(?:tang len khi|nang hon khi|dau hon khi)\s+([^.,;\n]{2,60})/i,
  ])) uniquePush(state.aggravating_factors, item);

  for (const item of extractListByHint(message, folded, [
    /\b(?:giam khi|do hon khi|bot khi)\s+([^.,;\n]{2,60})/i,
  ])) uniquePush(state.relieving_factors, item);

  // Urgent red-flag extraction (never guesses negative!).
  for (const flag of URGENT_RED_FLAG_PATTERNS) {
    if (flag.regex.test(folded)) {
      uniquePush(state.red_flags, flag.label);
    }
  }

  state.missing_information = computeMissingInformation(state);
  state.updated_at = nowIso;
  return state;
}
