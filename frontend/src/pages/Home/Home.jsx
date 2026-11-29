import { useEffect, useState } from "react";
import Header from "../../components/common/Header/Header";
import Hero from "../../components/home/Hero/Hero";
import SpecialtySection from "../../components/home/SpecialtySection/SpecialtySection";
import DoctorSection from "../../components/home/DoctorSection/DoctorSection";
import ArticleSection from "../../components/home/ArticleSection/ArticleSection";
import LatestComments from "../../components/home/LatestComments/LatestComments";
import Footer from "../../components/common/Footer/Footer";
import clinicService from "../../services/clinic.service";
import { getApiErrorMessage } from "../../api/axios";

function Home() {
  const [clinics, setClinics] = useState([]);
  const [clinicsLoading, setClinicsLoading] = useState(true);
  const [clinicsError, setClinicsError] = useState("");

  useEffect(() => {
    let cancelled = false;

    async function loadClinics() {
      try {
        const result = await clinicService.getClinics({ page: 1, limit: 50 });
        if (!cancelled) setClinics(result.data || []);
      } catch (error) {
        if (!cancelled) {
          setClinics([]);
          setClinicsError(
            getApiErrorMessage(error, "Không tải được danh sách cơ sở y tế."),
          );
        }
      } finally {
        if (!cancelled) setClinicsLoading(false);
      }
    }

    loadClinics();
    return () => {
      cancelled = true;
    };
  }, []);

  return (
    <>
      <Header />
      <main id="main-content" className="home-page">
        <Hero />
        <div className="home-layout">
          <div className="home-layout-main">
            <SpecialtySection />
            <DoctorSection
              clinics={clinics}
              clinicsLoading={clinicsLoading}
              clinicsError={clinicsError}
            />
            <ArticleSection />
            <LatestComments />
          </div>
        </div>
      </main>
      <Footer />
    </>
  );
}

export default Home;
