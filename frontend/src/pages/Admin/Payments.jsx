import { Link } from "react-router-dom";
import { Banknote } from "lucide-react";
import AdminLayout from "../../components/admin/layout/AdminLayout";

function Payments() {
    return (
        <AdminLayout title="Thanh toán">
            <div className="admin-page">
                <div className="admin-page-header">
                    <div>
                        <h3>Quản lý thanh toán</h3>
                        <p>Theo dõi giao dịch thanh toán trên hệ thống</p>
                    </div>
                </div>

                <div className="dashboard-card">
                    <div className="admin-empty-state" role="status">
                        <Banknote size={38} aria-hidden="true" />
                        <h4>Chưa có dữ liệu giao dịch</h4>
                        <p>
                            Hệ thống chưa có API danh sách giao dịch thanh toán dành
                            cho quản trị viên. Trang này không hiển thị dữ liệu mẫu để
                            tránh gây hiểu nhầm.
                        </p>
                        <Link
                            to="/admin/appointments"
                            className="admin-btn admin-btn-primary"
                        >
                            Xem lịch hẹn
                        </Link>
                    </div>
                </div>
            </div>
        </AdminLayout>
    );
}

export default Payments;
