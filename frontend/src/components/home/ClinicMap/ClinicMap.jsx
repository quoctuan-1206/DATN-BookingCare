import { useState } from "react";
import {
  ChevronDown,
  CircleAlert,
  ExternalLink,
  MapPin,
  MapPinned,
} from "lucide-react";
import { getGoogleMapsEmbedUrl } from "../../../utils/home-display";
import "./ClinicMap.css";

function ClinicMap({
  clinics = [],
  loading = false,
  error = "",
  defaultClinicId = "",
}) {
  const [selectedClinicId, setSelectedClinicId] = useState("");
  const preferredClinic = clinics.find(
    (clinic) => String(clinic.id) === String(defaultClinicId),
  );
  const selectedClinic =
    clinics.find((clinic) => String(clinic.id) === selectedClinicId) ||
    preferredClinic ||
    clinics[0] ||
    null;
  const mapUrl = getGoogleMapsEmbedUrl(selectedClinic);
  const externalMapUrl = mapUrl?.replace(/&output=embed$/, "");
  const hasAddress = Boolean(selectedClinic?.address);

  return (
    <section className="home-clinic-map" aria-labelledby="home-clinic-map-title">
      <div className="home-clinic-map__heading">
        <div>
          <span className="home-section-eyebrow">Bản đồ</span>
          <h3 id="home-clinic-map-title">Bản đồ cơ sở y tế</h3>
          <p className="home-clinic-map__subtitle">
            Chọn cơ sở để xem vị trí trên bản đồ.
          </p>
        </div>
      </div>

      {loading ? (
        <div
          className="home-clinic-map__skeleton"
          role="status"
          aria-label="Đang tải bản đồ cơ sở y tế"
        >
          <span className="home-clinic-map__skeleton-pin">
            <MapPinned size={26} aria-hidden="true" />
          </span>
          <span className="home-clinic-map__skeleton-line" />
        </div>
      ) : error ? (
        <div className="home-care-state home-clinic-map__state" role="alert">
          <span className="home-care-state__icon is-error">
            <CircleAlert size={24} aria-hidden="true" />
          </span>
          <h3>Không tải được bản đồ</h3>
          <p>{error}</p>
        </div>
      ) : clinics.length === 0 ? (
        <div className="home-care-state home-clinic-map__state" role="status">
          <span className="home-care-state__icon">
            <MapPinned size={24} aria-hidden="true" />
          </span>
          <h3>Chưa có cơ sở y tế</h3>
          <p>Dữ liệu cơ sở y tế sẽ hiển thị khi được cập nhật.</p>
        </div>
      ) : (
        <>
          <div className="home-clinic-map__selector">
            <label className="sr-only" htmlFor="home-clinic-map-select">
              Chọn cơ sở y tế
            </label>
            <MapPin
              size={15}
              className="home-clinic-map__selector-icon"
              aria-hidden="true"
            />
            <select
              id="home-clinic-map-select"
              className="home-clinic-map__select"
              value={String(selectedClinic?.id || "")}
              onChange={(event) => setSelectedClinicId(event.target.value)}
            >
              {clinics.map((clinic) => (
                <option key={clinic.id} value={String(clinic.id)}>
                  {clinic.name}
                </option>
              ))}
            </select>
            <ChevronDown
              size={16}
              className="home-clinic-map__selector-arrow"
              aria-hidden="true"
            />
          </div>

          {hasAddress && mapUrl ? (
            <iframe
              key={selectedClinic.id}
              className="home-clinic-map__frame"
              title={`Bản đồ Google Maps: ${selectedClinic.name}`}
              src={mapUrl}
              loading="lazy"
              referrerPolicy="no-referrer-when-downgrade"
              allowFullScreen
            />
          ) : (
            <div className="home-care-state home-clinic-map__state" role="status">
              <span className="home-care-state__icon">
                <MapPin size={24} aria-hidden="true" />
              </span>
              <h3>Chưa có địa chỉ</h3>
              <p>Cơ sở này chưa có địa chỉ để định vị trên bản đồ.</p>
            </div>
          )}

          <div className="home-clinic-map__info" aria-live="polite">
            <div className="home-clinic-map__info-copy">
              <strong>{selectedClinic.name}</strong>
              <p>
                <MapPin size={14} aria-hidden="true" />
                <span>{selectedClinic.address || "Chưa cập nhật địa chỉ"}</span>
              </p>
            </div>

            {externalMapUrl && hasAddress ? (
              <a
                className="home-clinic-map__open"
                href={externalMapUrl}
                target="_blank"
                rel="noreferrer"
              >
                Mở Google Maps
                <ExternalLink size={14} aria-hidden="true" />
              </a>
            ) : null}
          </div>
        </>
      )}
    </section>
  );
}

export default ClinicMap;
