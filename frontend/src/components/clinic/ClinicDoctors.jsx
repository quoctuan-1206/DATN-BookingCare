import { Users } from "lucide-react";
import DoctorCard from "../doctor/DoctorCard";
import ClinicSection from "./ClinicSection";

function ClinicDoctors({ doctors = [] }) {
  return (
    <ClinicSection
      id="bac-si"
      eyebrow="Đội ngũ chuyên môn"
      title="Bác sĩ đang công tác"
      icon={Users}
      action={<span className="cd-count">{doctors.length} bác sĩ</span>}
    >
      {doctors.length === 0 ? (
        <div className="cd-empty">
          <Users size={20} aria-hidden="true" />
          <p>Chưa có thông tin bác sĩ tại cơ sở này.</p>
        </div>
      ) : (
        <div className="cd-doctors-grid">
          {doctors.map((doctor) => (
            <DoctorCard key={doctor.id} doctor={doctor} />
          ))}
        </div>
      )}
    </ClinicSection>
  );
}

export default ClinicDoctors;
