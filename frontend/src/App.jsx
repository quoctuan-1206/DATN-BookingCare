import { Navigate, Routes, Route, useParams } from "react-router-dom";
import ScrollToTop from "./components/common/ScrollToTop";
import AIChatWidget from "./components/ai-chat/AIChatWidget";
import RoleRoute from "./components/auth/RoleRoute";

import Home from "./pages/Home/Home";
import Doctors from "./pages/Doctor/Doctors";
import DoctorDetail from "./pages/Doctor/DoctorDetail";
import Clinics from "./pages/Clinic/Clinics";
import ClinicDetail from "./pages/Clinic/ClinicDetail";
import Specialties from "./pages/Specialty/Specialties";
import SpecialtyDetail from "./pages/Specialty/SpecialtyDetail";
import Articles from "./pages/Article/Articles";
import ArticleDetail from "./pages/Article/ArticleDetail";
import Booking from "./pages/Booking/Booking";
import BookingSuccess from "./pages/Booking/BookingSuccess";
import PaymentResult from "./pages/Booking/PaymentResult";
import MockVnpayGateway from "./pages/Booking/MockVnpayGateway";

import Dashboard from "./pages/Patient/Dashboard";
import PatientProfiles from "./pages/Patient/PatientProfiles";
import Appointments from "./pages/Patient/Appointments";
import AppointmentDetail from "./pages/Patient/AppointmentDetail";
import MedicalRecords from "./pages/Patient/MedicalRecords";
import MedicalRecordDetail from "./pages/Patient/MedicalRecordDetail";
import Notifications from "./pages/Patient/Notifications";
import Profile from "./pages/Patient/Profile";
import PatientClinicalOrders from "./pages/Patient/ClinicalOrders";
import HealthRecord from "./pages/Patient/HealthRecord";

import Login from "./pages/Auth/Login";
import Register from "./pages/Auth/Register";
import ForgotPassword from "./pages/Auth/ForgotPassword";
import VerifyOTP from "./pages/Auth/VerifyOTP";
import ResetPassword from "./pages/Auth/ResetPassword";
import Unauthorized from "./pages/Auth/Unauthorized";

import AdminDashboard from "./pages/Admin/Dashboard";
import AdminDoctors from "./pages/Admin/Doctors";
import AdminDoctorCreate from "./pages/Admin/DoctorCreate";
import AdminDoctorEdit from "./pages/Admin/DoctorEdit";
import AdminClinics from "./pages/Admin/Clinics";
import AdminClinicCreate from "./pages/Admin/ClinicCreate";
import AdminClinicEdit from "./pages/Admin/ClinicEdit";
import AdminSpecialties from "./pages/Admin/Specialties";
import AdminSpecialtyCreate from "./pages/Admin/SpecialtyCreate";
import AdminSpecialtyEdit from "./pages/Admin/SpecialtyEdit";
import AdminMedicines from "./pages/Admin/Medicines";
import AdminMedicineCreate from "./pages/Admin/MedicineCreate";
import AdminMedicineEdit from "./pages/Admin/MedicineEdit";
import AdminAppointments from "./pages/Admin/Appointments";
import AdminUsers from "./pages/Admin/Users";
import AdminUserDetail from "./pages/Admin/UserDetail";
import AdminArticles from "./pages/Admin/Articles";
import AdminArticleCreate from "./pages/Admin/ArticleCreate";
import AdminArticleEdit from "./pages/Admin/ArticleEdit";
import AdminReviews from "./pages/Admin/Reviews";
import AdminPayments from "./pages/Admin/Payments";
import AdminSettings from "./pages/Admin/Settings";
import AdminProfile from "./pages/Admin/Profile";
import AdminNotifications from "./pages/Admin/Notifications";
import AdminClinicalServices from "./pages/Admin/ClinicalServices";
import AdminAuditLogs from "./pages/Admin/AuditLogs";

import DoctorDashboard from "./pages/Doctor/Dashboard";
import DoctorSchedule from "./pages/Doctor/Schedule";
import DoctorAppointments from "./pages/Doctor/Appointments";
import DoctorAppointmentDetail from "./pages/Doctor/AppointmentDetail";
import DoctorMedicalRecord from "./pages/Doctor/MedicalRecord";
import DoctorWorkingSchedule from "./pages/Doctor/WorkingSchedule";
import DoctorPrescriptions from "./pages/Doctor/Prescriptions";
import DoctorReviews from "./pages/Doctor/Reviews";
import DoctorProfile from "./pages/Doctor/Profile";
import DoctorNotifications from "./pages/Doctor/Notifications";
import DoctorClinicalOrders from "./pages/Doctor/ClinicalOrders";
import StaffClinical from "./pages/Staff/Clinical";
import StaffClinicalSchedules from "./pages/Staff/ClinicalSchedules";
import StaffAppointments from "./pages/Staff/Appointments";
import StaffInventory from "./pages/Staff/Inventory";
import StaffDashboard from "./pages/Staff/Dashboard";
import LabBooking from "./pages/Lab/LabBooking";
import ClinicalServiceCatalog from "./pages/Clinical/ClinicalServiceCatalog";
import ClinicalServiceDetail from "./pages/Clinical/ClinicalServiceDetail";
import ClinicalBooking from "./pages/Clinical/ClinicalBooking";
import ConsultationRoom from "./pages/Consultation/ConsultationRoom";
import ConsultationEnded from "./pages/Consultation/ConsultationEnded";
import PatientGuides from "./pages/Help/PatientGuides";

function LegacyLabTestRedirect() {
    const { id } = useParams();
    return <Navigate to={`/clinical-services/${id}`} replace />;
}

function App() {
    return (
        <>
            <ScrollToTop />
            <a className="skip-link" href="#main-content">
                Bỏ qua điều hướng, đến nội dung chính
            </a>
            <Routes>
            <Route path="/" element={<Home />} />

            <Route path="/doctors" element={<Doctors />} />
            <Route path="/doctors/:id" element={<DoctorDetail />} />

            <Route path="/clinics" element={<Clinics />} />
            <Route path="/clinics/:id" element={<ClinicDetail />} />

            <Route path="/specialties" element={<Specialties />} />
            <Route path="/specialties/:id" element={<SpecialtyDetail />} />

            <Route path="/articles" element={<Articles />} />
            <Route path="/articles/:id" element={<ArticleDetail />} />
            <Route path="/help" element={<PatientGuides />} />
            <Route path="/help/:guideId" element={<PatientGuides />} />

            <Route path="/lab-tests" element={<Navigate to="/clinical-services" replace />} />
            <Route path="/lab-tests/:id" element={<LegacyLabTestRedirect />} />
            <Route path="/lab-booking" element={<LabBooking />} />
            <Route path="/clinical-services" element={<ClinicalServiceCatalog />} />
            <Route path="/clinical-services/:id" element={<ClinicalServiceDetail />} />
            <Route path="/clinical-booking" element={<ClinicalBooking />} />

            <Route path="/booking" element={<Booking />} />
            <Route element={<RoleRoute roles={["Patient", "Doctor"]} />}>
                <Route
                    path="/consultations/:id"
                    element={<ConsultationRoom />}
                />
                <Route
                    path="/consultations/:id/ended"
                    element={<ConsultationEnded />}
                />
            </Route>
            <Route path="/booking/success" element={<BookingSuccess />} />
            <Route path="/payment/result" element={<PaymentResult />} />
            <Route
                path="/payment/mock-gateway"
                element={<MockVnpayGateway />}
            />

            <Route element={<RoleRoute roles={["Patient"]} />}>
                <Route path="/patient" element={<Dashboard />} />
                <Route path="/patient/profiles" element={<PatientProfiles />} />
                <Route path="/patient/health-record" element={<HealthRecord />} />
                <Route path="/patient/appointments" element={<Appointments />} />
                <Route
                    path="/patient/appointments/:id"
                    element={<AppointmentDetail />}
                />
                <Route
                    path="/patient/medical-records"
                    element={<MedicalRecords />}
                />
                <Route
                    path="/patient/medical-records/:id"
                    element={<MedicalRecordDetail />}
                />
                <Route path="/patient/notifications" element={<Notifications />} />
                <Route path="/patient/profile/password" element={<Profile />} />
                <Route path="/patient/profile" element={<Profile />} />
                <Route path="/patient/lab-orders" element={<Navigate to="/patient/clinical" replace />} />
                <Route path="/patient/clinical" element={<PatientClinicalOrders />} />
            </Route>

            <Route element={<RoleRoute roles={["Doctor"]} />}>
                <Route path="/doctor" element={<DoctorDashboard />} />
                <Route path="/doctor/schedule" element={<DoctorSchedule />} />
                <Route path="/doctor/appointments" element={<DoctorAppointments />} />
                <Route
                    path="/doctor/appointments/:id"
                    element={<DoctorAppointmentDetail />}
                />
                <Route
                    path="/doctor/medical-records"
                    element={<DoctorMedicalRecord />}
                />
                <Route
                    path="/doctor/working-schedule"
                    element={<DoctorWorkingSchedule />}
                />
                <Route
                    path="/doctor/prescriptions"
                    element={<DoctorPrescriptions />}
                />
                <Route path="/doctor/reviews" element={<DoctorReviews />} />
                <Route path="/doctor/notifications" element={<DoctorNotifications />} />
                <Route path="/doctor/profile" element={<DoctorProfile />} />
                <Route path="/doctor/labs" element={<Navigate to="/doctor/clinical" replace />} />
                <Route path="/doctor/clinical" element={<DoctorClinicalOrders />} />
            </Route>

            <Route path="/staff" element={<StaffDashboard />} />
            <Route path="/staff/clinical" element={<Navigate to="/staff/clinical/orders" replace />} />
            <Route path="/staff/appointments" element={<StaffAppointments />} />
            <Route path="/staff/inventory" element={<StaffInventory />} />
            <Route path="/staff/clinical/orders" element={<StaffClinical />} />
            <Route path="/staff/clinical/schedules" element={<StaffClinicalSchedules />} />
            <Route path="/staff/labs" element={<Navigate to="/staff/clinical/orders" replace />} />
            <Route path="/staff/labs/orders" element={<Navigate to="/staff/clinical/orders" replace />} />
            <Route path="/staff/labs/tests" element={<Navigate to="/staff/clinical/orders" replace />} />
            <Route path="/staff/labs/schedules" element={<Navigate to="/staff/clinical/schedules" replace />} />

            <Route path="/admin" element={<AdminDashboard />} />
            <Route path="/admin/doctors" element={<AdminDoctors />} />
            <Route path="/admin/doctors/create" element={<AdminDoctorCreate />} />
            <Route path="/admin/doctors/:id/edit" element={<AdminDoctorEdit />} />
            <Route path="/admin/clinics" element={<AdminClinics />} />
            <Route path="/admin/clinics/create" element={<AdminClinicCreate />} />
            <Route path="/admin/clinics/:id/edit" element={<AdminClinicEdit />} />
            <Route path="/admin/specialties" element={<AdminSpecialties />} />
            <Route
                path="/admin/specialties/create"
                element={<AdminSpecialtyCreate />}
            />
            <Route
                path="/admin/specialties/:id/edit"
                element={<AdminSpecialtyEdit />}
            />
            <Route path="/admin/medicines" element={<AdminMedicines />} />
            <Route
                path="/admin/medicines/create"
                element={<AdminMedicineCreate />}
            />
            <Route
                path="/admin/medicines/:id/edit"
                element={<AdminMedicineEdit />}
            />
            <Route path="/admin/appointments" element={<AdminAppointments />} />
            <Route path="/admin/users" element={<AdminUsers />} />
            <Route path="/admin/users/:id" element={<AdminUserDetail />} />
            <Route path="/admin/articles" element={<AdminArticles />} />
            <Route
                path="/admin/articles/create"
                element={<AdminArticleCreate />}
            />
            <Route
                path="/admin/articles/:id/edit"
                element={<AdminArticleEdit />}
            />
            <Route path="/admin/reviews" element={<AdminReviews />} />
            <Route path="/admin/payments" element={<AdminPayments />} />
            <Route path="/admin/notifications" element={<AdminNotifications />} />
            <Route path="/admin/settings" element={<AdminSettings />} />
            <Route path="/admin/profile" element={<AdminProfile />} />
            <Route path="/admin/clinical-services" element={<AdminClinicalServices />} />
            <Route path="/admin/audit-logs" element={<AdminAuditLogs />} />

            <Route path="/login" element={<Login />} />
            <Route path="/register" element={<Register />} />
            <Route path="/forgot-password" element={<ForgotPassword />} />
            <Route path="/verify-otp" element={<VerifyOTP />} />
            <Route path="/reset-password" element={<ResetPassword />} />
            <Route path="/unauthorized" element={<Unauthorized />} />
            </Routes>
            <AIChatWidget />
        </>
    );
}

export default App;
