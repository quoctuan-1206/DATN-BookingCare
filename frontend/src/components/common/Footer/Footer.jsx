import "./Footer.css";

import { useEffect, useState } from "react";
import { Link } from "react-router-dom";
import { Mail, MapPin, Phone } from "lucide-react";
import settingsService from "../../../services/settings.service.js";

const DEFAULT_SETTINGS = Object.freeze({
  site_name: "MediUTE",
  address: "TP. Hồ Chí Minh, Việt Nam",
  hotline: "1900 1234",
  support_email: "support@mediute.vn",
});

function Footer() {
  const [settings, setSettings] = useState({ ...DEFAULT_SETTINGS });

  useEffect(() => {
    let cancelled = false;

    settingsService
      .getSettings()
      .then((data) => {
        if (cancelled || !data) return;
        setSettings({
          site_name: data.site_name || DEFAULT_SETTINGS.site_name,
          address: data.address || DEFAULT_SETTINGS.address,
          hotline: data.hotline || DEFAULT_SETTINGS.hotline,
          support_email: data.support_email || DEFAULT_SETTINGS.support_email,
        });
      })
      .catch(() => {
        // Giữ giá trị mặc định khi chưa tải được cấu hình.
      });

    return () => {
      cancelled = true;
    };
  }, []);

  const hotlineHref = `tel:${String(settings.hotline).replace(/[^\d+]/g, "")}`;

  return (
    <footer className="footer">
      <div className="footer-container">
        <div className="footer-column footer-column--brand">
          <Link to="/" className="footer-brand" aria-label={`${settings.site_name} - Trang chủ`}>
            <img src="/favicon.svg" alt="" aria-hidden="true" />
            <span>{settings.site_name}</span>
          </Link>
          <p className="footer-description">
            Nền tảng đặt lịch khám bệnh trực tuyến, giúp kết nối người bệnh với
            bác sĩ và cơ sở y tế uy tín.
          </p>
        </div>

        <div className="footer-column">
          <h3>Khám và điều trị</h3>
          <ul>
            <li>
              <Link to="/doctors">Bác sĩ</Link>
            </li>
            <li>
              <Link to="/specialties">Chuyên khoa</Link>
            </li>
            <li>
              <Link to="/clinics">Cơ sở y tế</Link>
            </li>
            <li>
              <Link to="/clinical-services">Cận lâm sàng</Link>
            </li>
            <li>
              <Link to="/articles">Cẩm nang sức khỏe</Link>
            </li>
          </ul>
        </div>

        <div className="footer-column">
          <h3>Hỗ trợ</h3>
          <ul>
            <li>
              <Link to="/help">Hướng dẫn đặt lịch</Link>
            </li>
            <li>
              <Link to="/help">Câu hỏi thường gặp</Link>
            </li>
          </ul>
        </div>

        <div className="footer-column">
          <h3>Thông tin liên hệ</h3>
          <ul className="footer-contact-list">
            <li>
              <MapPin size={17} aria-hidden="true" />
              <span>{settings.address}</span>
            </li>
            <li>
              <Phone size={17} aria-hidden="true" />
              <a href={hotlineHref}>{settings.hotline}</a>
            </li>
            <li>
              <Mail size={17} aria-hidden="true" />
              <a href={`mailto:${settings.support_email}`}>{settings.support_email}</a>
            </li>
          </ul>
        </div>
      </div>

      <div className="footer-bottom">
        © {new Date().getFullYear()} {settings.site_name}. All rights reserved.
      </div>
    </footer>
  );
}

export default Footer;
