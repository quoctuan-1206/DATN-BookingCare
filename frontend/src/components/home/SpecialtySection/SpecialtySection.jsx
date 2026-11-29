import { useEffect, useState } from "react";
import { Link } from "react-router-dom";
import SectionHeader from "../../common/SectionHeader/SectionHeader";
import specialtyService from "../../../services/specialty.service";
import { getSpecialtyCardLabel } from "../../../utils/home-display";

function SpecialtySection() {
  const [specialties, setSpecialties] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");

  useEffect(() => {
    let cancelled = false;

    async function load() {
      try {
        const result = await specialtyService.getSpecialties({
          page: 1,
          limit: 12,
        });
        if (!cancelled) setSpecialties(result.data || []);
      } catch (loadError) {
        if (!cancelled) {
          setSpecialties([]);
          setError(loadError?.message || "Không tải được danh sách chuyên khoa.");
        }
      } finally {
        if (!cancelled) setLoading(false);
      }
    }

    load();
    return () => {
      cancelled = true;
    };
  }, []);

  return (
    <section className="section home-modern-section home-specialty-section">
      <div className="home-content-container">
        <SectionHeader
          title="Chuyên khoa"
          viewMoreLink="/specialties"
          viewMoreLabel="Xem tất cả"
        />

        {loading ? (
          <p className="home-section-empty" role="status">
            Đang tải chuyên khoa...
          </p>
        ) : error ? (
          <p className="home-section-empty" role="alert">{error}</p>
        ) : specialties.length === 0 ? (
          <p className="home-section-empty" role="status">
            Chưa có chuyên khoa để hiển thị.
          </p>
        ) : (
          <div
            className="home-specialty-strip"
            aria-label="Danh sách chuyên khoa"
            tabIndex={0}
          >
            {specialties.map((item) => {
              const label = getSpecialtyCardLabel(item.name);
              const Icon = label.icon;
              return (
                <Link
                  key={item.id}
                  to={`/specialties/${item.id}`}
                  className="home-specialty-card"
                >
                  <span className="home-specialty-card__icon">
                    <Icon size={25} strokeWidth={1.8} aria-hidden="true" />
                  </span>
                  {label.english ? (
                    <strong className="home-specialty-card__english">
                      {label.english}
                    </strong>
                  ) : null}
                  <span className="home-specialty-card__vietnamese">
                    {label.vietnamese}
                  </span>
                </Link>
              );
            })}
          </div>
        )}
      </div>
    </section>
  );
}

export default SpecialtySection;
