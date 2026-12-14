import { useEffect, useState } from "react";
import { Link } from "react-router-dom";
import { Plus } from "lucide-react";
import toast from "react-hot-toast";
import AdminLayout from "../../components/admin/layout/AdminLayout";
import StatusBadge from "../../components/ui/StatusBadge";
import PanelState from "../../components/ui/PanelState";
import doctorService from "../../services/doctor.service";
import { getApiErrorMessage } from "../../api/axios";

function Doctors() {
  const [doctors, setDoctors] = useState([]);
  const [appliedKey, setAppliedKey] = useState(null);
  const [reloadToken, setReloadToken] = useState(0);
  const [search, setSearch] = useState("");
  const [keyword, setKeyword] = useState("");
  const [error, setError] = useState("");

  const requestKey = `${keyword.trim()}|${reloadToken}`;
  const loading = appliedKey !== requestKey;

  useEffect(() => {
    let cancelled = false;
    const params = { page: 1, limit: 100 };
    if (keyword.trim()) params.search = keyword.trim();

    doctorService
      .getDoctors(params)
      .then((result) => {
        if (cancelled) return;
        setDoctors(result.data || []);
        setError("");
        setAppliedKey(requestKey);
      })
      .catch((error) => {
        if (cancelled) return;
        setError(getApiErrorMessage(error, "Không tải được danh sách bác sĩ"));
        setDoctors([]);
        setAppliedKey(requestKey);
      });

    return () => {
      cancelled = true;
    };
  }, [keyword, requestKey]);

  const handleDelete = async (doctor) => {
    const ok = window.confirm(
      `Vô hiệu hóa tài khoản bác sĩ "${doctor.name}"?`,
    );
    if (!ok) return;

    try {
      await doctorService.deleteDoctor(doctor.id);
      toast.success("Đã vô hiệu hóa bác sĩ");
      setReloadToken((token) => token + 1);
    } catch (error) {
      toast.error(getApiErrorMessage(error, "Không xóa được bác sĩ"));
    }
  };

  return (
    <AdminLayout title="Bác sĩ">
      <div className="admin-page">
        <div className="admin-page-header">
          <div>
            <h2>Quản lý bác sĩ</h2>
            <p>Danh sách bác sĩ trên hệ thống</p>
          </div>
          <div className="admin-page-actions">
            <Link
              to="/admin/doctors/create"
              className="admin-btn admin-btn-primary"
            >
              <Plus size={16} />
              Thêm bác sĩ
            </Link>
          </div>
        </div>

        <div className="dashboard-card">
          <div className="admin-toolbar">
            <input
              className="admin-input"
              type="text"
              placeholder="Tìm bác sĩ..."
              aria-label="Tìm bác sĩ theo tên hoặc email"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              onKeyDown={(e) => {
                if (e.key === "Enter") setKeyword(search);
              }}
            />
            <button
              type="button"
              className="admin-btn admin-btn-primary"
              onClick={() => setKeyword(search)}
            >
              Tìm
            </button>
          </div>

          <div className="table-wrapper">
            {loading ? (
              <PanelState variant="loading" />
            ) : error ? (
              <PanelState
                variant="error"
                title="Không tải được bác sĩ"
                description={error}
                onRetry={() => setReloadToken((token) => token + 1)}
              />
            ) : doctors.length === 0 ? (
              <PanelState
                title="Không có bác sĩ"
                description="Thử thay đổi từ khóa tìm kiếm"
              />
            ) : (
              <table className="admin-table">
                <caption className="sr-only">Danh sách bác sĩ</caption>
                <thead>
                  <tr>
                    <th scope="col">Bác sĩ</th>
                    <th scope="col">Chuyên khoa</th>
                    <th scope="col">Phòng khám</th>
                    <th scope="col">Giá khám</th>
                    <th scope="col">Trạng thái</th>
                    <th scope="col">Thao tác</th>
                  </tr>
                </thead>
                <tbody>
                  {doctors.map((doctor) => (
                    <tr key={doctor.id}>
                      <td>
                        <div className="table-user">
                          <img
                            className="table-avatar"
                            src={doctor.avatar}
                            alt={doctor.name}
                          />
                          <div className="table-user-info">
                            <strong>{doctor.name}</strong>
                            <span>{doctor.email}</span>
                          </div>
                        </div>
                      </td>
                      <td>{doctor.specialty}</td>
                      <td>{doctor.clinic}</td>
                      <td>
                        {Number(doctor.consultation_fee || 0).toLocaleString(
                          "vi-VN",
                        )}{" "}
                        đ
                      </td>
                      <td>
                        <StatusBadge
                          tone={doctor.is_active ? "success" : "danger"}
                          label={doctor.is_active ? "Hoạt động" : "Tạm khóa"}
                        />
                      </td>
                      <td style={{ display: "flex", gap: 8 }}>
                        <Link
                          to={`/doctors/${doctor.id}`}
                          className="admin-btn admin-btn-secondary"
                        >
                          Xem
                        </Link>
                        <Link
                          to={`/admin/doctors/${doctor.id}/edit`}
                          className="admin-btn admin-btn-primary"
                        >
                          Sửa
                        </Link>
                        <button
                          type="button"
                          className="admin-btn admin-btn-danger"
                          onClick={() => handleDelete(doctor)}
                        >
                          Khóa
                        </button>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            )}
          </div>
        </div>
      </div>
    </AdminLayout>
  );
}

export default Doctors;
