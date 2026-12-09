import React from "react";
import ReactDOM from "react-dom/client";
import App from "./App";
import { BrowserRouter } from "react-router-dom";
import { Toaster } from "react-hot-toast";
import { AuthProvider } from "./context/AuthContext";
import NotificationRealtime from "./components/common/NotificationRealtime";
import "./styles/variables.css";
import "./styles/global.css";
import "./styles/layout.css";
import "./styles/section.css";
import "./styles/home.css";
import "./styles/card.css";
import "./styles/button.css";
import "./styles/form.css";
import "./styles/doctor.css";
import "./styles/clinic.css";
import "./styles/specialty.css";
import "./styles/article.css";
import "./styles/listing.css";
import "./styles/booking.css";
import "./styles/patient.css";
import "./styles/auth.css";
import "./styles/admin.css";
import "./styles/audit-log.css";
import "./styles/doctor-dashboard.css";
import "./styles/lab.css";
import "./styles/clinical.css";
import "./styles/inventory.css";
import "./styles/staff-dashboard.css";
import "./styles/staff-appointments.css";
import "./styles/phase8.css";
import "./styles/admin-shell.css";
import "./styles/admin-dashboard.css";
import "./styles/admin-forms.css";
import "./styles/portal-shared.css";
import "./styles/focus.css";

ReactDOM.createRoot(document.getElementById("root")).render(
  <React.StrictMode>
    <BrowserRouter>
      <AuthProvider>
        <NotificationRealtime />
        <App />
        <Toaster
          position="top-right"
          toastOptions={{
            style: {
              borderRadius: "12px",
              border: "1px solid #e6edf7",
              background: "#ffffff",
              color: "#0f172a",
              fontSize: "13px",
              fontFamily:
                '"Figtree", "Segoe UI", system-ui, -apple-system, sans-serif',
              boxShadow: "0 14px 34px rgba(15, 23, 42, 0.14)",
            },
            success: {
              iconTheme: { primary: "#0d9488", secondary: "#ffffff" },
            },
            error: {
              iconTheme: { primary: "#dc2626", secondary: "#ffffff" },
            },
          }}
        />
      </AuthProvider>
    </BrowserRouter>
  </React.StrictMode>,
);
