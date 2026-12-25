const createGuide = (id, title, description, category, sections, faqs = []) => ({
  id,
  title,
  description,
  category,
  sourceUrl: `/help/${id}`,
  updatedAt: "2026-11-02",
  sections,
  faqs,
});

export const PATIENT_GUIDES_FALLBACK = [
  createGuide(
    "patient-account-guide",
    "Tài khoản và hồ sơ bệnh nhân",
    "Đăng ký/đăng nhập, quản lý hồ sơ người đi khám (đặt hộ người thân) và quên/đổi mật khẩu.",
    "Tài khoản",
    [
      {
        id: "register",
        title: "Đăng ký và đăng nhập",
        content:
          "Mở Đăng nhập để vào tài khoản. Nếu chưa có tài khoản, chọn Đăng ký và làm theo biểu mẫu. Các trang đặt lịch, hồ sơ, lịch hẹn và hồ sơ khám yêu cầu đăng nhập bằng tài khoản bệnh nhân.",
      },
      {
        id: "profiles",
        title: "Quản lý hồ sơ người bệnh",
        content:
          "Mở khu vực bệnh nhân rồi chọn Hồ sơ bệnh nhân để xem hoặc quản lý hồ sơ. Khi đặt lịch, chọn hồ sơ đúng với người sẽ đi khám. Chỉ thêm và chỉnh sửa thông tin theo các trường được hiển thị trên website.",
      },
      {
        id: "password",
        title: "Quên hoặc đổi mật khẩu",
        content:
          "Tại màn hình đăng nhập, dùng chức năng Quên mật khẩu và làm theo hướng dẫn xác minh. Khi đã đăng nhập, mở Tài khoản để vào trang hồ sơ và chức năng mật khẩu nếu được hiển thị.",
      },
    ],
    [
      {
        question: "Có cần đăng nhập để đặt lịch không?",
        answer: "Có. Đặt lịch yêu cầu tài khoản bệnh nhân và hồ sơ người đi khám.",
      },
      {
        question: "Tôi có thể đặt lịch cho người thân không?",
        answer:
          "Biểu mẫu đặt lịch cho phép chọn một hồ sơ bệnh nhân. Hãy chọn hồ sơ của người sẽ đi khám.",
      },
    ]
  ),
  createGuide(
    "patient-doctor-search-guide",
    "Tìm bác sĩ và chuyên khoa",
    "Duyệt bác sĩ, chuyên khoa, cơ sở y tế và xem khung giờ khám còn khả dụng.",
    "Tìm dịch vụ",
    [
      {
        id: "doctors",
        title: "Tìm bác sĩ",
        content:
          "Mở mục Bác sĩ để xem danh sách. Chọn một bác sĩ để xem hồ sơ, nơi làm việc và lịch khám khả dụng. Bạn cũng có thể mở Chuyên khoa hoặc Cơ sở y tế để tìm theo danh mục.",
      },
      {
        id: "schedule",
        title: "Chọn lịch khám",
        content:
          "Trong hồ sơ bác sĩ, xem các ngày và khung giờ còn hiển thị. Chọn một khung giờ để mở trang đặt lịch. Lịch có thể thay đổi theo dữ liệu hiện trên hệ thống.",
      },
    ],
    [
      {
        question: "Tôi không thấy khung giờ muốn đặt, phải làm sao?",
        answer:
          "Chỉ những khung giờ đang hiển thị và có thể chọn mới mở được bước đặt lịch. Hãy kiểm tra ngày khác hoặc bác sĩ khác.",
      },
    ]
  ),
  createGuide(
    "patient-booking-guide",
    "Đặt lịch khám",
    "Điều kiện cần, 7 bước đặt lịch, kết quả mong đợi và xử lý các lỗi thường gặp.",
    "Đặt lịch",
    [
      {
        id: "requirements",
        title: "Điều kiện cần thiết",
        content:
          "Bạn cần đăng nhập bằng tài khoản bệnh nhân, có hồ sơ người đi khám, và mở trang này từ một khung giờ còn khả dụng trong hồ sơ bác sĩ. Ngày khám phải là hôm nay hoặc một ngày trong tương lai.",
      },
      {
        id: "steps",
        title: "Các bước đặt lịch",
        content:
          "1. Tại mục Bác sĩ, mở hồ sơ bác sĩ và chọn ngày, khung giờ phù hợp.\n2. Chọn Đặt lịch.\n3. Chọn hồ sơ bệnh nhân sẽ đi khám.\n4. Nhập Lý do khám; Ghi chú thêm là tùy chọn.\n5. Kiểm tra bác sĩ, cơ sở, hình thức khám và thời gian.\n6. Chọn ô xác nhận thông tin rồi nhấn Xác nhận đặt lịch.\n7. Theo dõi kết quả trên trang thành công hoặc trong Lịch hẹn của tôi.",
      },
      {
        id: "result",
        title: "Kết quả mong đợi",
        content:
          "Website gửi yêu cầu và hiển thị trang xác nhận hoặc chuyển sang trang thanh toán nếu có hóa đơn và liên kết thanh toán được tạo. Trạng thái lịch hẹn xem tại khu vực bệnh nhân, mục Lịch hẹn của tôi.",
      },
      {
        id: "troubleshooting",
        title: "Lỗi thường gặp",
        content:
          "Nếu thiếu bác sĩ hoặc khung giờ, quay lại hồ sơ bác sĩ và chọn giờ trước. Nếu chưa chọn hồ sơ, hãy tạo hoặc chọn hồ sơ bệnh nhân. Lý do khám và ô xác nhận thông tin là bắt buộc. Nếu ngày khám không đáp ứng thời gian báo trước, chọn một ngày khác đang khả dụng.",
      },
    ],
    [
      {
        question: "Tại sao nút xác nhận đặt lịch chưa dùng được?",
        answer:
          "Cần có hồ sơ bệnh nhân được chọn, nhập lý do khám, đồng ý xác nhận thông tin và không có yêu cầu nào đang gửi.",
      },
      {
        question: "Tôi xem lịch vừa đặt ở đâu?",
        answer: "Mở khu vực bệnh nhân và chọn Lịch hẹn của tôi.",
      },
    ]
  ),
  createGuide(
    "patient-appointment-guide",
    "Xem và xử lý lịch hẹn",
    "Theo dõi trạng thái lịch hẹn, hủy/đổi lịch và thanh toán qua cổng VNPAY.",
    "Lịch hẹn",
    [
      {
        id: "view",
        title: "Xem lịch hẹn",
        content:
          "Đăng nhập, mở khu vực bệnh nhân và chọn Lịch hẹn của tôi. Có thể xem danh sách theo các tab trạng thái và mở một lịch để xem chi tiết.",
      },
      {
        id: "actions",
        title: "Thao tác với lịch hẹn",
        content:
          "Trong chi tiết lịch hẹn, chỉ các nút thao tác đang hiển thị và khả dụng mới dùng được. Nếu có nút hủy, gửi yêu cầu theo hướng dẫn xác nhận trên màn hình; nếu có nút chỉnh sửa, làm theo biểu mẫu được mở. Điều kiện thao tác phụ thuộc trạng thái lịch.",
      },
      {
        id: "payments",
        title: "Thanh toán",
        content:
          "Nếu lịch hẹn có hóa đơn chưa thanh toán, mở chi tiết lịch hẹn để xem trạng thái và phương thức được cung cấp. Khi hệ thống tạo liên kết VNPAY, website sẽ chuyển tới cổng thanh toán; kết quả được trả về trang kết quả thanh toán. Không gửi lại giao dịch khi chưa kiểm tra trạng thái hiện tại.",
      },
    ],
    [
      {
        question: "Tôi có thể hủy hoặc đổi mọi lịch hẹn không?",
        answer:
          "Các thao tác phụ thuộc trạng thái và nút được bật trên chi tiết lịch hẹn. Hãy kiểm tra trực tiếp lịch cụ thể; website không đảm bảo mọi lịch đều cho phép thay đổi.",
      },
      {
        question: "Thanh toán xong nhưng trạng thái chưa đổi?",
        answer:
          "Mở lại chi tiết lịch hẹn hoặc trang kết quả thanh toán để kiểm tra trạng thái được hệ thống ghi nhận.",
      },
    ]
  ),
  createGuide(
    "patient-online-consultation-guide",
    "Tham gia tư vấn trực tuyến",
    "Chuẩn bị trước buổi khám, dùng nút camera/mic/thiết bị và xử lý sự cố kết nối.",
    "Tư vấn trực tuyến",
    [
      {
        id: "prepare",
        title: "Trước buổi tư vấn",
        content:
          "Mở lịch hẹn trực tuyến đã được xác nhận và dùng nút vào phòng nếu nút này khả dụng. Cho phép trình duyệt truy cập camera và microphone khi được hỏi. Dùng kết nối mạng ổn định.",
      },
      {
        id: "room",
        title: "Trong phòng tư vấn",
        content:
          "Trong phòng, dùng các nút Micro và Camera để bật hoặc tắt thiết bị; mở Thiết bị để chọn camera, microphone hoặc loa. Bảng Thông tin hiển thị lịch hẹn và người tham gia. Bệnh nhân có thể chọn Rời phòng để thoát.",
      },
      {
        id: "troubleshooting",
        title: "Xử lý sự cố kết nối",
        content:
          "Kiểm tra kết nối mạng và quyền camera, microphone trong cài đặt trình duyệt. Mở Thiết bị để chọn đúng thiết bị. Khi có lỗi, chọn Thử kết nối lại hoặc tải lại phòng tư vấn. Nếu trình duyệt chặn quyền, cấp quyền trong cài đặt trang rồi thử lại.",
      },
    ],
    [
      {
        question: "Vì sao tôi không vào được phòng?",
        answer:
          "Kiểm tra lịch hẹn trực tuyến và trạng thái của lịch, sau đó kiểm tra mạng và quyền camera, microphone của trình duyệt.",
      },
      {
        question: "Tôi có thể chọn camera hoặc micro khác không?",
        answer:
          "Có. Mở Thiết bị hoặc Thông tin trong phòng để quản lý thiết bị đang dùng.",
      },
    ]
  ),
  createGuide(
    "patient-medical-record-guide",
    "Hồ sơ khám, xét nghiệm và đơn thuốc",
    "Cách xem bệnh án, đơn thuốc, kết quả xét nghiệm và cận lâm sàng đã chia sẻ.",
    "Hồ sơ sức khỏe",
    [
      {
        id: "records",
        title: "Xem hồ sơ khám",
        content:
          "Đăng nhập và mở khu vực bệnh nhân, chọn Hồ sơ khám để xem danh sách. Chọn một hồ sơ để mở chi tiết. Chỉ dữ liệu được liên kết với tài khoản và được hệ thống cấp quyền mới hiển thị.",
      },
      {
        id: "prescriptions",
        title: "Xem đơn thuốc",
        content:
          "Mở hồ sơ khám tương ứng và xem phần đơn thuốc nếu có. Nội dung trên website là thông tin do cơ sở khám ghi nhận; hãy liên hệ nhân viên y tế nếu có thắc mắc về chỉ định.",
      },
      {
        id: "labs",
        title: "Xem xét nghiệm và dịch vụ cận lâm sàng",
        content:
          "Trong khu vực bệnh nhân, mở mục Xét nghiệm hoặc Cận lâm sàng để xem các yêu cầu liên quan. Mở một mục để xem trạng thái và kết quả đã được cập nhật nếu có.",
      },
    ],
    [
      {
        question: "Vì sao tôi chưa thấy kết quả?",
        answer:
          "Kết quả chỉ hiển thị sau khi được cơ sở khám cập nhật và liên kết với hồ sơ của bạn. Kiểm tra lại sau hoặc liên hệ cơ sở khám.",
      },
    ]
  ),
  createGuide(
    "patient-reviews-guide",
    "Đánh giá bác sĩ",
    "Gửi hoặc cập nhật đánh giá sau khi lịch hẹn khám đã hoàn tất.",
    "Đánh giá",
    [
      {
        id: "review",
        title: "Gửi hoặc cập nhật đánh giá",
        content:
          "Đăng nhập, mở Lịch hẹn của tôi rồi chọn một lịch đã hoàn tất để vào chi tiết. Trong phần đánh giá, chọn số sao; nhận xét là tùy chọn. Chọn Gửi đánh giá để gửi lần đầu hoặc Sửa đánh giá rồi chọn Cập nhật để lưu thay đổi.",
      },
    ],
    [
      {
        question: "Tại sao tôi chưa gửi được đánh giá?",
        answer:
          "Quyền gửi đánh giá phụ thuộc điều kiện của lịch hẹn và các trường bắt buộc trong biểu mẫu. Kiểm tra thông báo trên màn hình.",
      },
    ]
  ),
  createGuide(
    "patient-ai-chatbot-guide",
    "Sử dụng MediUTE AI và tìm trợ giúp",
    "4 luồng hỗ trợ của MediUTE AI, giới hạn an toàn và cách tìm bài hướng dẫn.",
    "Trợ giúp",
    [
      {
        id: "chatbot",
        title: "Hỏi MediUTE AI",
        content:
          "Trên website MediUTE, mở biểu tượng MediUTE AI ở góc màn hình và nhập câu hỏi. Chatbot hỗ trợ 4 luồng chính: (1) Sàng lọc triệu chứng & gợi ý chuyên khoa; (2) Hướng dẫn & chuyển hướng thao tác hệ thống (đặt lịch khám, đặt xét nghiệm, đổi/hủy lịch, thanh toán VNPAY, tư vấn video, quản lý tài khoản); (3) Tra cứu dữ liệu thuộc chính tài khoản đã đăng nhập (lịch hẹn, bệnh án đã hoàn tất, đơn thuốc đã phát hành, kết quả cận lâm sàng, sổ sức khỏe, hồ sơ người thân, thông báo); (4) Tìm bác sĩ, cơ sở, chuyên khoa và bài viết đã xuất bản.",
      },
      {
        id: "limits",
        title: "Giới hạn an toàn",
        content:
          "Chatbot không tự ý tạo/sửa/xóa dữ liệu, không truy cập dữ liệu của người dùng khác, không chẩn đoán xác định hoặc kê đơn thuốc. Mọi thao tác đặt lịch, hủy/đổi lịch hoặc thanh toán đều cần bạn tự xác nhận trên trang đích qua nút chuyển hướng.",
      },
      {
        id: "help",
        title: "Tìm hướng dẫn",
        content:
          "Trên trang Hướng dẫn sử dụng, nhập từ khóa để tìm trong tiêu đề, mô tả và nội dung; chọn danh mục để thu hẹp kết quả. Mỗi bài có địa chỉ riêng để mở trực tiếp hoặc chia sẻ.",
      },
    ],
    [
      {
        question: "Chatbot có thể xem hồ sơ hoặc hỗ trợ đặt lịch cho tôi không?",
        answer:
          "Khi đã đăng nhập, MediUTE AI có thể tra cứu tóm tắt dữ liệu thuộc chính tài khoản của bạn (lịch hẹn, bệnh án hoàn tất, đơn thuốc đã phát hành, kết quả cận lâm sàng, sổ sức khỏe, thông báo) và gắn nút chuyển hướng trực tiếp tới đúng trang thao tác. Bạn luôn là người trực tiếp xác nhận đặt lịch hoặc thanh toán trên trang đích.",
      },
    ]
  ),
];

function normalizeText(value) {
  return String(value || "")
    .toLocaleLowerCase("vi")
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .replace(/đ/g, "d")
    .trim();
}

export function buildAssistantReply(guides, rawQuestion) {
  const question = normalizeText(rawQuestion);
  const tokens = question.split(/[^a-z0-9]+/).filter((t) => t.length >= 2);

  if (!tokens.length) {
    return {
      text: "Bạn vui lòng nhập câu hỏi cụ thể hơn (ví dụ: cách đặt lịch khám, hủy lịch, thanh toán VNPAY hoặc xem kết quả xét nghiệm).",
      matches: [],
    };
  }

  const scored = guides
    .map((guide) => {
      const titleNorm = normalizeText(guide.title);
      const categoryNorm = normalizeText(guide.category);
      const descNorm = normalizeText(guide.description);
      const sectionsNorm = guide.sections.map((s) => ({
        title: s.title,
        content: s.content,
        norm: normalizeText(`${s.title} ${s.content}`),
      }));
      const faqsNorm = guide.faqs.map((f) => ({
        question: f.question,
        answer: f.answer,
        norm: normalizeText(`${f.question} ${f.answer}`),
      }));

      let score = 0;
      let snippet = guide.description;
      let bestSectionScore = 0;

      for (const token of tokens) {
        if (titleNorm.includes(token)) score += 6;
        if (categoryNorm.includes(token)) score += 4;
        if (descNorm.includes(token)) score += 3;
        for (const faq of faqsNorm) {
          if (faq.norm.includes(token)) {
            score += 3;
            if (bestSectionScore < 3) {
              bestSectionScore = 3;
              snippet = `${faq.question} — ${faq.answer}`;
            }
          }
        }
        for (const section of sectionsNorm) {
          if (section.norm.includes(token)) {
            score += 2;
            if (bestSectionScore < 2) {
              bestSectionScore = 2;
              snippet = section.content.split("\n").slice(0, 3).join(" ");
            }
          }
        }
      }

      if (question && titleNorm.includes(question)) score += 10;

      return { guide, score, snippet };
    })
    .filter((entry) => entry.score > 0)
    .sort((a, b) => b.score - a.score)
    .slice(0, 2);

  if (!scored.length) {
    return {
      text: "Mình chưa tìm thấy mục khớp trực tiếp trong 8 bài hướng dẫn. Bạn có thể thử từ khóa như “đặt lịch”, “VNPAY”, “tư vấn video”, “đơn thuốc”, hoặc “đánh giá bác sĩ”.",
      matches: [],
    };
  }

  const top = scored[0];
  return {
    text: `Theo bài “${top.guide.title}”: ${top.snippet}`,
    matches: scored.map((entry) => ({
      id: entry.guide.id,
      title: entry.guide.title,
      category: entry.guide.category,
    })),
  };
}
