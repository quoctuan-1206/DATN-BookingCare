import { useEffect, useState } from "react";
import { Link } from "react-router-dom";
import { Plus } from "lucide-react";
import toast from "react-hot-toast";
import AdminLayout from "../../components/admin/layout/AdminLayout";
import StatusBadge from "../../components/ui/StatusBadge";
import PanelState from "../../components/ui/PanelState";
import clinicService from "../../services/clinic.service";
import { getApiErrorMessage } from "../../api/axios";

function Clinics() {
  const [clinics, setClinics] = useState([]);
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

    clinicService
      .getClinics(params)
      .then((result) => {
        if (cancelled) return;
        setClinics(result.data || []);
        setError("");
        setAppliedKey(requestKey);
      })
      .catch((error) => {
        if (cancelled) return;
        setError(
          getApiErrorMessage(error, "Không tải được danh sách phòng khám"),
        );
        setClinics([]);
        setAppliedKey(requestKey);
      });

    return () => {
      cancelled = true;
    };
  }, [keyword, requestKey]);

  const handleDelete = async (clinic) => {
    const ok = window.confirm(
      `Vô hiệu hóa phòng khám "${clinic.name}"?`,
    );
    if (!ok) return;

    try {
      await clinicService.deleteClinic(clinic.id);
      toast.success("Đã vô hiệu hóa phòng khám");
      setReloadToken((token) => token + 1);
    } catch (error) {
      toast.error(getApiErrorMessage(error, "Không xóa được phòng khám"));
    }
  };

  return (
    <AdminLayout title="Phòng khám">
      <div className="admin-page">
        <div className="admin-page-header">
          <div>
            <h2>Quản lý phòng khám</h2>
            <p>Danh sách phòng khám trên hệ thống</p>
          </div>
          <div className="admin-page-actions">
            <Link
              to="/admin/clinics/create"
              className="admin-btn admin-btn-primary"
            >
              <Plus size={16} />
              Thêm phòng khám
            </Link>
          </div>
        </div>

        <div className="dashboard-card">
          <div className="admin-toolbar">
            <input
              className="admin-input"
              type="text"
              placeholder="Tìm phòng khám..."
              aria-label="Tìm phòng khám theo tên hoặc địa chỉ"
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
                title="Không tải được phòng khám"
                description={error}
                onRetry={() => setReloadToken((token) => token + 1)}
              />
            ) : clinics.length === 0 ? (
              <PanelState
                title="Không có phòng khám"
                description="Thử thay đổi từ khóa tìm kiếm"
              />
            ) : (
              <table className="admin-table">
                <caption className="sr-only">Danh sách phòng khám</caption>
                <thead>
                  <tr>
                    <th scope="col">Tên phòng khám</th>
                    <th scope="col">Địa chỉ</th>
                    <th scope="col">Điện thoại</th>
                    <th scope="col">Số bác sĩ</th>
                    <th scope="col">Trạng thái</th>
                    <th scope="col">Thao tác</th>
                  </tr>
                </thead>
                <tbody>
                  {clinics.map((clinic) => (
                    <tr key={clinic.id}>
                      <td>
                        <strong>{clinic.name}</strong>
                      </td>
                      <td>{clinic.address}</td>
                      <td>{clinic.phone || "—"}</td>
                      <td>{clinic.doctor_count}</td>
                      <td>
                        <StatusBadge
                          tone={clinic.is_active ? "success" : "danger"}
                          label={clinic.is_active ? "Hoạt động" : "Tạm khóa"}
                        />
                      </td>
                      <td style={{ display: "flex", gap: 8 }}>
                        <Link
                          to={`/clinics/${clinic.id}`}
                          className="admin-btn admin-btn-secondary"
                        >
                          Xem
                        </Link>
                        <Link
                          to={`/admin/clinics/${clinic.id}/edit`}
                          className="admin-btn admin-btn-primary"
                        >
                          Sửa
                        </Link>
                        <button
                          type="button"
                          className="admin-btn admin-btn-danger"
                          onClick={() => handleDelete(clinic)}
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

export default Clinics;
