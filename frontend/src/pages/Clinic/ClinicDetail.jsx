import { useEffect, useState } from "react";
import { Link, useParams } from "react-router-dom";
import {
  ArrowRight,
  Building2,
  ChevronRight,
  CircleAlert,
  Info,
  Sparkles,
  Stethoscope,
} from "lucide-react";
import toast from "react-hot-toast";

import Header from "../../components/common/Header/Header";
import Footer from "../../components/common/Footer/Footer";
import ClinicProfile from "../../components/clinic/ClinicProfile";
import ClinicSection from "../../components/clinic/ClinicSection";
import ClinicDoctors from "../../components/clinic/ClinicDoctors";
import ClinicImages from "../../components/clinic/ClinicImages";
import clinicService from "../../services/clinic.service";
import doctorService from "../../services/doctor.service";
import { getApiErrorMessage } from "../../api/axios";
import { hasRichText, sanitizeRichText } from "../../utils/richText";
import "../../styles/clinic-detail.css";

const clinicSections = [
  { id: "gioi-thieu", label: "Giới thiệu" },
  { id: "chuyen-mon", label: "Thế mạnh chuyên môn" },
  { id: "bac-si", label: "Bác sĩ" },
  { id: "trang-thiet-bi", label: "Trang thiết bị" },
];

function ClinicDetail() {
  const { id } = useParams();
  const [clinic, setClinic] = useState(null);
  const [doctors, setDoctors] = useState([]);
  const [loading, setLoading] = useState(true);
  const [loadError, setLoadError] = useState(false);
  const [reload, setReload] = useState(0);
  const [activeSection, setActiveSection] = useState(clinicSections[0].id);

  const specialties = [
    ...new Set(
      doctors
        .map((doctor) => doctor.specialty)
        .filter((name) => name && name !== "—"),
    ),
  ];

  useEffect(() => {
    let cancelled = false;

    async function load() {
      setLoading(true);
      setLoadError(false);
      try {
        const [clinicData, doctorsResult] = await Promise.all([
          clinicService.getClinicById(id),
          doctorService.getDoctors({ clinic_id: Number(id), limit: 50 }),
        ]);

        if (cancelled) return;
        setClinic(clinicData);
        setDoctors(doctorsResult.data || []);
      } catch (error) {
        if (cancelled) return;
        setClinic(null);
        setDoctors([]);

        if (error?.response?.status === 404) {
          setLoadError(false);
        } else {
          setLoadError(true);
          toast.error(
            getApiErrorMessage(error, "Không tải được thông tin cơ sở khám"),
          );
        }
      } finally {
        if (!cancelled) setLoading(false);
      }
    }

    load();
    return () => {
      cancelled = true;
    };
  }, [id, reload]);

  function scrollToSection(sectionId) {
    setActiveSection(sectionId);
    const reduceMotion = window.matchMedia?.(
      "(prefers-reduced-motion: reduce)",
    ).matches;
    document.getElementById(sectionId)?.scrollIntoView({
      behavior: reduceMotion ? "auto" : "smooth",
      block: "start",
    });
  }

  useEffect(() => {
    if (loading || !clinic || typeof IntersectionObserver === "undefined") {
      return undefined;
    }

    const observer = new IntersectionObserver(
      (entries) => {
        const visible = entries
          .filter((entry) => entry.isIntersecting)
          .sort(
            (left, right) => right.intersectionRatio - left.intersectionRatio,
          )[0];
        if (visible) setActiveSection(visible.target.id);
      },
      { rootMargin: "-150px 0px -60% 0px", threshold: [0, 0.2, 0.5, 0.8] },
    );

    clinicSections.forEach(({ id: sectionId }) => {
      const section = document.getElementById(sectionId);
      if (section) observer.observe(section);
    });

    return () => observer.disconnect();
  }, [clinic, loading]);

  if (loading) {
    return (
      <>
        <Header />
        <main id="main-content" className="cd-page">
          <div className="cd-container" role="status" aria-label="Đang tải thông tin cơ sở y tế">
            <div className="cd-skeleton-breadcrumb" aria-hidden="true" />
            <div className="cd-skeleton-hero" aria-hidden="true">
              <span className="cd-skeleton-media" />
              <span className="cd-skeleton-copy">
                <span className="cd-skeleton-line cd-skeleton-line--eyebrow" />
                <span className="cd-skeleton-line cd-skeleton-line--title" />
                <span className="cd-skeleton-line" />
                <span className="cd-skeleton-line cd-skeleton-line--short" />
                <span className="cd-skeleton-actions" />
              </span>
            </div>
            <div className="cd-skeleton-tabs" aria-hidden="true" />
            <div className="cd-skeleton-section" aria-hidden="true" />
            <div className="cd-skeleton-section" aria-hidden="true" />
          </div>
        </main>
        <Footer />
      </>
    );
  }

  if (!clinic) {
    return (
      <>
        <Header />
        <main id="main-content" className="cd-page">
          <div className="cd-container">
            <div
              className={`cd-state${loadError ? " cd-state--error" : ""}`}
              role={loadError ? "alert" : "status"}
            >
              <span className="cd-state__icon">
                {loadError ? (
                  <CircleAlert size={28} aria-hidden="true" />
                ) : (
                  <Building2 size={28} aria-hidden="true" />
                )}
              </span>
              <h1>
                {loadError
                  ? "Chưa tải được thông tin cơ sở khám"
                  : "Không tìm thấy cơ sở khám"}
              </h1>
              <p>
                {loadError
                  ? "Vui lòng kiểm tra kết nối rồi thử lại."
                  : "Cơ sở khám này không tồn tại hoặc hiện không hoạt động."}
              </p>
              {loadError ? (
                <button
                  className="cd-btn cd-btn--primary"
                  type="button"
                  onClick={() => setReload((value) => value + 1)}
                >
                  Thử lại
                </button>
              ) : (
                <Link to="/clinics" className="cd-btn cd-btn--primary">
                  Quay lại danh sách
                </Link>
              )}
            </div>
          </div>
        </main>
        <Footer />
      </>
    );
  }

  return (
    <>
      <Header />

      <main id="main-content" className="cd-page">
        <div className="cd-container">
          <nav className="cd-breadcrumb" aria-label="Breadcrumb">
            <Link to="/">Trang chủ</Link>
            <ChevronRight size={14} aria-hidden="true" />
            <Link to="/clinics">Cơ sở y tế</Link>
            <ChevronRight size={14} aria-hidden="true" />
            <span aria-current="page">{clinic.name}</span>
          </nav>

          <ClinicProfile clinic={clinic} specialtyCount={specialties.length} />
        </div>

        <nav className="cd-nav" aria-label="Nội dung trang">
          <div className="cd-container cd-nav__inner">
            {clinicSections.map(({ id: sectionId, label }) => (
              <a
                key={sectionId}
                href={`#${sectionId}`}
                className={activeSection === sectionId ? "is-active" : ""}
                aria-current={
                  activeSection === sectionId ? "location" : undefined
                }
                onClick={(event) => {
                  event.preventDefault();
                  scrollToSection(sectionId);
                }}
              >
                {label}
              </a>
            ))}
          </div>
        </nav>

        <div className="cd-container cd-body">
          <ClinicSection
            id="gioi-thieu"
            eyebrow="Thông tin cơ sở"
            title="Giới thiệu"
            icon={Info}
          >
            {hasRichText(clinic.description) ? (
              <div
                className="cd-rich"
                dangerouslySetInnerHTML={{
                  __html: sanitizeRichText(clinic.description),
                }}
              />
            ) : (
              <div className="cd-empty">
                <Info size={20} aria-hidden="true" />
                <p>Thông tin giới thiệu của cơ sở khám đang được cập nhật.</p>
              </div>
            )}
          </ClinicSection>

          <ClinicSection
            id="chuyen-mon"
            eyebrow="Dịch vụ nổi bật"
            title="Thế mạnh chuyên môn"
            icon={Sparkles}
          >
            {hasRichText(clinic.specialties_content) ? (
              <div
                className="cd-rich"
                dangerouslySetInnerHTML={{
                  __html: sanitizeRichText(clinic.specialties_content),
                }}
              />
            ) : null}

            {specialties.length ? (
              <div className="cd-specialty-grid">
                {specialties.map((specialty, index) => (
                  <div className="cd-specialty" key={specialty}>
                    <span className="cd-specialty__number">
                      {String(index + 1).padStart(2, "0")}
                    </span>
                    <span className="cd-specialty__icon">
                      <Stethoscope size={19} aria-hidden="true" />
                    </span>
                    <strong>{specialty}</strong>
                  </div>
                ))}
              </div>
            ) : !hasRichText(clinic.specialties_content) ? (
              <div className="cd-empty">
                <Stethoscope size={20} aria-hidden="true" />
                <p>Thông tin chuyên khoa đang được cập nhật.</p>
              </div>
            ) : null}
          </ClinicSection>

          <ClinicDoctors doctors={doctors} />
          <ClinicImages content={clinic.equipment_content} />

          <section className="cd-cta">
            <div className="cd-cta__content">
              <span className="cd-cta__eyebrow">Đặt khám dễ dàng</span>
              <h2>Chọn bác sĩ và đặt lịch khám phù hợp ngay hôm nay</h2>
              <p>
                Đặt lịch trực tuyến nhanh chóng, chủ động chọn bác sĩ và khung
                giờ phù hợp.
              </p>
            </div>
            <a href="#bac-si" className="cd-btn cd-btn--primary">
              Đặt lịch khám
              <ArrowRight size={16} aria-hidden="true" />
            </a>
          </section>
        </div>
      </main>

      <Footer />
    </>
  );
}

export default ClinicDetail;
