const STEPS = [
  {
    number: "01",
    title: "Chọn cơ sở, ngày và giờ khám",
    description: "Chọn khung giờ còn trống phù hợp với lịch của bạn.",
  },
  {
    number: "02",
    title: "Xác nhận thông tin đặt lịch",
    description: "Tiếp tục đến bước xác nhận và hoàn tất đặt lịch.",
  },
  {
    number: "03",
    title: "Nhận thông báo xác nhận",
    description: "Theo dõi trạng thái lịch khám trong tài khoản của bạn.",
  },
];

function BookingGuide() {
  return (
    <section className="doctor-booking-guide" aria-labelledby="doctor-booking-guide-title">
      <h2 id="doctor-booking-guide-title">Hướng dẫn đặt lịch</h2>
      <ol className="doctor-booking-guide__steps">
        {STEPS.map((step) => (
          <li key={step.number}>
            <span className="doctor-booking-guide__number" aria-hidden="true">
              {step.number}
            </span>
            <div>
              <h3>{step.title}</h3>
              <p>{step.description}</p>
            </div>
          </li>
        ))}
      </ol>
    </section>
  );
}

export default BookingGuide;
