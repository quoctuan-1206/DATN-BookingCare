import { getVisibleOverviewFields } from "../../utils/doctor-detail";

function DoctorBiography({ doctor }) {
  const overview = getVisibleOverviewFields(doctor);
  const hasInformation = Object.keys(overview).some(
    (field) => field !== "workplaces" || overview.workplaces.length > 0,
  );

  return (
    <section className="doctor-biography doctor-info-section">
      <h2>Tổng quan</h2>

      {overview.experience ? (
        <div className="doctor-overview__section">
          <h3>Kinh nghiệm</h3>
          <p>{overview.experience} năm hành nghề</p>
        </div>
      ) : null}

      {overview.specialty?.length ? (
        <div className="doctor-overview__section">
          <h3>Chuyên môn</h3>
          <ul className="doctor-info-list">
            {overview.specialty.map((item) => <li key={item}>{item}</li>)}
          </ul>
        </div>
      ) : null}

      {overview.biography ? (
        <div className="doctor-overview__section">
          <h3>Giới thiệu bác sĩ</h3>
          <p>{overview.biography}</p>
        </div>
      ) : null}

      {overview.workplaces.length ? (
        <div className="doctor-overview__section">
          <h3>Nơi công tác</h3>
          <ul className="doctor-workplace-list">
            {overview.workplaces.map((workplace) => (
              <li key={workplace.id}>
                {workplace.clinic_name ? (
                  <strong>{workplace.clinic_name}</strong>
                ) : null}
                {workplace.clinic_address ? (
                  <span>{workplace.clinic_address}</span>
                ) : null}
                {workplace.specialty_name ? (
                  <span>Chuyên khoa: {workplace.specialty_name}</span>
                ) : null}
                {Number(workplace.consultation_fee) > 0 ? (
                  <span>
                    Phí khám:{" "}
                    {Number(workplace.consultation_fee).toLocaleString("vi-VN")} ₫
                  </span>
                ) : null}
              </li>
            ))}
          </ul>
        </div>
      ) : null}

      {overview.education ? (
        <div className="doctor-overview__section">
          <h3>Học vấn</h3>
          <p>{overview.education}</p>
        </div>
      ) : null}

      {!hasInformation ? (
        <p className="doctor-overview__empty">
          Bác sĩ chưa cập nhật thông tin giới thiệu.
        </p>
      ) : null}
    </section>
  );
}

export default DoctorBiography;
