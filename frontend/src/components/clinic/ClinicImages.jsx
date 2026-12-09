import { MonitorCog } from "lucide-react";
import { hasRichText, sanitizeRichText } from "../../utils/richText";
import ClinicSection from "./ClinicSection";

function ClinicImages({ content = "" }) {
  return (
    <ClinicSection
      id="trang-thiet-bi"
      eyebrow="Cơ sở vật chất"
      title="Trang thiết bị"
      icon={MonitorCog}
    >
      {hasRichText(content) ? (
        <div
          className="cd-rich"
          dangerouslySetInnerHTML={{ __html: sanitizeRichText(content) }}
        />
      ) : (
        <div className="cd-empty">
          <MonitorCog size={20} aria-hidden="true" />
          <p>Thông tin trang thiết bị đang được cập nhật.</p>
        </div>
      )}
    </ClinicSection>
  );
}

export default ClinicImages;
