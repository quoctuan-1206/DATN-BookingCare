import { useState } from "react";
import { ExternalLink, MapPin } from "lucide-react";
import { getGoogleMapsEmbedUrl } from "../../../utils/home-display";
import "./ClinicMap.css";

function ClinicMap({ clinics = [], loading = false, error = "" }) {
  const [selectedClinicId, setSelectedClinicId] = useState("");
  const selectedClinic =
    clinics.find((clinic) => String(clinic.id) === selectedClinicId) ||
    clinics[0] ||
    null;
  const mapUrl = getGoogleMapsEmbedUrl(selectedClinic);
  const externalMapUrl = mapUrl?.replace(/&output=embed$/, "");

  return (
    <section className="home-clinic-map" aria-labelledby="home-clinic-map-title">
      <div className="home-clinic-map__heading">
        <div>
          <span className="home-section-eyebrow">TÌM CƠ SỞ GẦN BẠN</span>
          <h3 id="home-clinic-map-title">Bản đồ cơ sở y tế</h3>
        </div>
        {selectedClinic?.address ? (
          <a
            className="home-clinic-map__open"
            href={externalMapUrl}
            target="_blank"
            rel="noreferrer"
          >
            Mở bản đồ <ExternalLink size={14} aria-hidden="true" />
          </a>
        ) : null}
      </div>

      {loading ? (
        <p className="home-clinic-map__state" role="status">
          Đang tải cơ sở y tế...
        </p>
      ) : error ? (
        <p className="home-clinic-map__state" role="alert">{error}</p>
      ) : clinics.length === 0 ? (
        <p className="home-clinic-map__state" role="status">
          Chưa có dữ liệu cơ sở y tế để hiển thị bản đồ.
        </p>
      ) : (
        <>
          <label className="home-clinic-map__selector">
            <MapPin size={17} aria-hidden="true" />
            <span className="home-clinic-map__sr-only">
              Chọn cơ sở y tế trên bản đồ
            </span>
            <select
              value={selectedClinic?.id ?? ""}
              onChange={(event) => setSelectedClinicId(event.target.value)}
            >
              {clinics.map((clinic) => (
                <option key={clinic.id} value={clinic.id}>
                  {clinic.name}
                  {clinic.address ? ` · ${clinic.address}` : ""}
                </option>
              ))}
            </select>
          </label>

          {selectedClinic?.address && mapUrl ? (
            <iframe
              className="home-clinic-map__frame"
              title={`Bản đồ Google Maps: ${selectedClinic.name}`}
              src={mapUrl}
              loading="lazy"
              referrerPolicy="no-referrer-when-downgrade"
              allowFullScreen
            />
          ) : (
            <p className="home-clinic-map__state" role="status">
              Cơ sở này chưa có địa chỉ để định vị trên bản đồ.
            </p>
          )}

          {selectedClinic?.address ? (
            <p className="home-clinic-map__address">
              <MapPin size={15} aria-hidden="true" />
              <span>{selectedClinic.address}</span>
            </p>
          ) : null}
        </>
      )}
    </section>
  );
}

export default ClinicMap;
