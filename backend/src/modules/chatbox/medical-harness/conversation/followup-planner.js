// Targeted clinical follow-up question planner:
// - Asks 2–3 prioritized questions per turn.
// - Never repeats already answered slots or already asked topics.
// - Adapts questions to the chief complaint (e.g. headache asks vision/fever/injury, sore throat asks fever/swallowing/cough).
// - Uses varied Vietnamese phrasings per slot so deterministic fallbacks sound natural and less repetitive.

const QUESTION_BANK = Object.freeze({
  chief_complaint: {
    key: "chief_complaint",
    priority: 100,
    variants: [
      "Hiện tại triệu chứng nào khiến bạn khó chịu nhất?",
      "Bạn đang gặp biểu hiện cụ thể nào cần mình hỗ trợ trước?",
      "Điều gì đang làm bạn bận tâm hoặc đau nhất lúc này?",
    ],
  },
  onset_time: {
    key: "onset_time",
    priority: 95,
    variants: [
      "Triệu chứng này bắt đầu từ khi nào?",
      "Bạn để ý thấy tình trạng này xuất hiện được bao lâu rồi?",
      "Cảm giác khó chịu này mới bị gần đây hay đã kéo dài từ trước?",
    ],
  },
  onset_pattern: {
    key: "onset_pattern",
    priority: 90,
    variants: [
      "Triệu chứng xuất hiện đột ngột hay tăng dần theo thời gian?",
      "Cơn khó chịu ập đến bất chợt hay nặng lên từ từ?",
      "Tình trạng này khởi phát nhanh trong vài phút/giờ hay diễn tiến chậm hơn?",
    ],
  },
  severity: {
    key: "severity",
    priority: 88,
    variants: [
      "Mức độ khó chịu hoặc đau hiện tại khoảng mấy trên thang 10?",
      "Cơn đau/khó chịu có ảnh hưởng nhiều đến sinh hoạt hay giấc ngủ của bạn không?",
      "Nếu ước lượng từ 1 (rất nhẹ) đến 10 (rất nặng), bạn đang ở khoảng mức nào?",
    ],
  },
  location: {
    key: "location",
    priority: 76,
    variants: [
      "Cảm giác đau hoặc khó chịu nằm rõ ở vị trí nào?",
      "Bạn thấy khó chịu tập trung ở một điểm hay lan ra vùng lân cận?",
      "Vị trí cụ thể nào trên cơ thể đang khiến bạn khó chịu nhất?",
    ],
  },
  duration: {
    key: "duration",
    priority: 74,
    variants: [
      "Tình trạng này kéo dài liên tục hay từng cơn?",
      "Mỗi đợt khó chịu thường diễn ra trong bao lâu rồi mới dịu lại?",
      "Triệu chứng có xuất hiện đều đặn cả ngày hay chỉ bùng lên vào lúc nào đó?",
    ],
  },
  associated_symptoms: {
    key: "associated_symptoms",
    priority: 86,
    variants: [
      "Bạn có kèm theo sốt, buồn nôn, mệt mỏi hoặc triệu chứng nào khác không?",
      "Ngoài biểu hiện chính, cơ thể bạn còn thấy dấu hiệu gì lạ khác không?",
      "Bạn có bị sốt, ớn lạnh hay mệt bất thường đi kèm không?",
    ],
  },
  headache_red_flags: {
    key: "headache_red_flags",
    priority: 92,
    variants: [
      "Bạn có kèm sốt, nôn ói, nhìn mờ, tê yếu tay chân hay chấn thương vùng đầu gần đây không?",
      "Đợt đau đầu này có đi kèm cứng cổ, nhạy cảm ánh sáng, mờ mắt hoặc chóng mặt nhiều không?",
    ],
  },
  throat_red_flags: {
    key: "throat_red_flags",
    priority: 89,
    variants: [
      "Bạn có đo được nhiệt độ cụ thể không, và có bị khó nuốt, khàn tiếng hay ho kèm theo không?",
      "Cổ họng bạn có sưng rát nhiều khi nuốt, nổi hạch cổ hay sốt cao không?",
    ],
  },
  gi_red_flags: {
    key: "gi_red_flags",
    priority: 89,
    variants: [
      "Bạn có bị sốt, nôn liên tục, phân lẫn máu/nhầy hoặc dấu hiệu mất nước (khô miệng, tiểu ít) không?",
      "Cơn đau bụng có kèm tiêu chảy nhiều lần, sốt hay nôn ói khó ăn uống không?",
    ],
  },
  respiratory_red_flags: {
    key: "respiratory_red_flags",
    priority: 91,
    variants: [
      "Bạn có cảm thấy hụt hơi khi đi lại nhẹ, sốt hoặc ho kéo dài/có đờm đổi màu không?",
      "Khi thở sâu hoặc nằm xuống, bạn có thấy tức ngực, khò khè hay khó thở hơn không?",
    ],
  },
  genitourinary_red_flags: {
    key: "genitourinary_red_flags",
    priority: 94,
    variants: [
      "Cơn đau có kèm sưng đỏ, nóng rát, tiểu buốt/tiểu ra máu, chảy dịch bất thường hay sốt không? Nếu đau tinh hoàn/bìu dữ dội đột ngột hoặc sưng nhanh, hãy đi khám cấp cứu ngay.",
      "Bạn có thấy vùng này sưng nóng, đổi màu, đau tăng đột ngột hoặc tiểu buốt/khó tiểu không? Trường hợp đau dữ dội đột ngột vùng bìu/tinh hoàn cần đi cấp cứu ngay.",
    ],
  },
  ortho_trauma_red_flags: {
    key: "ortho_trauma_red_flags",
    priority: 93,
    variants: [
      "Sau khi té ngã/đau, bạn có còn đứng hoặc chịu lực đi lại được không? Vùng đó có biến dạng, bầm tím lan nhanh hay tê lạnh đầu ngón không?",
      "Bạn còn cử động khớp và chịu lực đi lại bình thường được không, và chỗ đau có bị biến dạng, sưng lệch hay bầm lan rộng không?",
    ],
  },
  medical_history: {
    key: "medical_history",
    priority: 65,
    variants: [
      "Bạn có bệnh nền nào đang theo dõi không (ví dụ tăng huyết áp, tiểu đường, hen)? Bạn có thể bỏ qua nếu chưa muốn chia sẻ.",
      "Trước đây bạn có gặp tình trạng tương tự hoặc có bệnh nền nào cần lưu ý không? (Không bắt buộc trả lời.)",
    ],
  },
  allergies: {
    key: "allergies",
    priority: 60,
    variants: [
      "Bạn có tiền sử dị ứng thuốc hoặc thực phẩm nào không?",
      "Trước giờ bạn từng bị dị ứng với loại thuốc hay thức ăn nào chưa?",
    ],
  },
  current_medications: {
    key: "current_medications",
    priority: 58,
    variants: [
      "Bạn đã tự dùng thuốc gì cho đợt triệu chứng này chưa?",
      "Hiện bạn có đang uống thuốc nào hoặc đã xử trí tại nhà bằng cách nào chưa?",
    ],
  },
  age_group: {
    key: "age_group",
    priority: 55,
    variants: [
      "Người đang gặp triệu chứng thuộc nhóm tuổi nào (trẻ em, người lớn hay người cao tuổi)?",
      "Bạn đang hỏi cho người lớn, trẻ nhỏ hay người lớn tuổi?",
    ],
  },
});

function pickVariant(item, seedString) {
  const variants = item.variants || [];
  if (!variants.length) return "";
  if (variants.length === 1) return variants[0];
  let hash = 0;
  const text = `${item.key}:${seedString || ""}`;
  for (let i = 0; i < text.length; i += 1) {
    hash = ((hash << 5) - hash + text.charCodeAt(i)) | 0;
  }
  return variants[Math.abs(hash) % variants.length];
}

function isSlotAnswered(slotKey, symptomState) {
  if (!symptomState) return false;
  switch (slotKey) {
    case "chief_complaint": return Boolean(symptomState.chief_complaint);
    case "onset_time": return Boolean(symptomState.onset?.time);
    case "onset_pattern": return Boolean(symptomState.onset?.pattern);
    case "duration": return Boolean(symptomState.duration);
    case "severity": return symptomState.severity !== null && symptomState.severity !== undefined;
    case "location": return Boolean(symptomState.location);
    case "associated_symptoms": return (symptomState.associated_symptoms || []).length > 0;
    case "medical_history": return (symptomState.medical_history || []).length > 0;
    case "current_medications": return (symptomState.current_medications || []).length > 0;
    case "allergies": return (symptomState.allergies || []).length > 0;
    case "age_group": return Boolean(symptomState.age_group);
    default: return false;
  }
}

function getComplaintSpecificKeys(symptomState) {
  const all = new Set([symptomState?.chief_complaint, ...(symptomState?.symptoms || [])].filter(Boolean));
  const keys = [];
  if (all.has("đau đầu") || all.has("đau nửa đầu")) keys.push("headache_red_flags");
  if (all.has("đau họng") || all.has("sốt") || all.has("sốt nhẹ") || all.has("sốt cao")) keys.push("throat_red_flags");
  if (all.has("đau bụng") || all.has("tiêu chảy") || all.has("buồn nôn") || all.has("nôn ói")) keys.push("gi_red_flags");
  if (all.has("ho") || all.has("ho khan") || all.has("ho có đờm") || all.has("khó thở nhẹ")) keys.push("respiratory_red_flags");
  if (
    all.has("đau tinh hoàn / bìu")
    || all.has("đau vùng kín / bộ phận sinh dục nam")
    || all.has("đau vùng kín / bộ phận sinh dục nữ")
    || all.has("đau vùng kín / bẹn")
    || all.has("tiểu buốt")
  ) keys.push("genitourinary_red_flags");
  if (
    all.has("đau cổ chân")
    || all.has("đau đầu gối")
    || all.has("đau cổ tay")
    || all.has("đau vai")
    || all.has("đau chân / tay")
    || all.has("bong gân / trật khớp")
    || all.has("té ngã / chấn thương")
    || all.has("sưng đỏ")
    || all.has("bầm tím")
  ) keys.push("ortho_trauma_red_flags");
  return keys;
}

export function planFollowupQuestions({
  symptomState,
  askedTopics = [],
  maxQuestions = 3,
}) {
  const asked = new Set(askedTopics || []);
  const skipped = new Set(symptomState?.skipped_topics || []);

  const candidateKeys = [
    ...getComplaintSpecificKeys(symptomState),
    "chief_complaint",
    "onset_time",
    "onset_pattern",
    "severity",
    "location",
    "duration",
    "associated_symptoms",
    "medical_history",
    "allergies",
    "current_medications",
    "age_group",
  ];

  const seen = new Set();
  const selected = [];
  const candidates = candidateKeys
    .filter((key) => {
      if (seen.has(key)) return false;
      seen.add(key);
      if (asked.has(key) || skipped.has(key)) return false;
      return !isSlotAnswered(key, symptomState);
    })
    .map((key) => QUESTION_BANK[key])
    .filter(Boolean)
    .sort((a, b) => b.priority - a.priority);

  // If headache + already asked onset, ensure complaint-specific red flags surface immediately.
  for (const item of candidates) {
    selected.push(item);
    if (selected.length >= Math.min(Math.max(1, maxQuestions), 3)) break;
  }

  const seed = `${symptomState?.chief_complaint || ""}|${(symptomState?.symptoms || []).join(",")}|${asked.size}`;

  return {
    questions: selected.map((item) => pickVariant(item, seed)),
    topicKeys: selected.map((item) => item.key),
  };
}
