import { useEffect, useState } from "react";
import { Link } from "react-router-dom";
import { Plus } from "lucide-react";
import toast from "react-hot-toast";
import AdminLayout from "../../components/admin/layout/AdminLayout";
import StatusBadge from "../../components/ui/StatusBadge";
import PanelState from "../../components/ui/PanelState";
import specialtyService from "../../services/specialty.service";
import { getApiErrorMessage } from "../../api/axios";

function Specialties() {
  const [specialties, setSpecialties] = useState([]);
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

    specialtyService
      .getSpecialties(params)
      .then((result) => {
        if (cancelled) return;
        setSpecialties(result.data || []);
        setError("");
        setAppliedKey(requestKey);
      })
      .catch((error) => {
        if (cancelled) return;
        setError(
          getApiErrorMessage(error, "Không tải được danh sách chuyên khoa"),
        );
        setSpecialties([]);
        setAppliedKey(requestKey);
      });

    return () => {
      cancelled = true;
    };
  }, [keyword, requestKey]);

  const handleDelete = async (item) => {
    const ok = window.confirm(
      `Vô hiệu hóa chuyên khoa "${item.name}"?`,
    );
    if (!ok) return;

    try {
      await specialtyService.deleteSpecialty(item.id);
      toast.success("Đã vô hiệu hóa chuyên khoa");
      setReloadToken((token) => token + 1);
    } catch (error) {
      toast.error(getApiErrorMessage(error, "Không xóa được chuyên khoa"));
    }
  };

  return (
    <AdminLayout title="Chuyên khoa">
      <div className="admin-page">
        <div className="admin-page-header">
          <div>
            <h2>Quản lý chuyên khoa</h2>
            <p>Danh sách chuyên khoa trên hệ thống</p>
          </div>
          <div className="admin-page-actions">
            <Link
              to="/admin/specialties/create"
              className="admin-btn admin-btn-primary"
            >
              <Plus size={16} />
              Thêm chuyên khoa
            </Link>
          </div>
        </div>

        <div className="dashboard-card">
          <div className="admin-toolbar">
            <input
              className="admin-input"
              type="text"
              placeholder="Tìm chuyên khoa..."
              aria-label="Tìm chuyên khoa theo tên"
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
                title="Không tải được chuyên khoa"
                description={error}
                onRetry={() => setReloadToken((token) => token + 1)}
              />
            ) : specialties.length === 0 ? (
              <PanelState
                title="Không có chuyên khoa"
                description="Thử thay đổi từ khóa tìm kiếm"
              />
            ) : (
              <table className="admin-table">
                <caption className="sr-only">Danh sách chuyên khoa</caption>
                <thead>
                  <tr>
                    <th scope="col">Tên chuyên khoa</th>
                    <th scope="col">Số bác sĩ</th>
                    <th scope="col">Số phòng khám</th>
                    <th scope="col">Trạng thái</th>
                    <th scope="col">Thao tác</th>
                  </tr>
                </thead>
                <tbody>
                  {specialties.map((item) => (
                    <tr key={item.id}>
                      <td>
                        <strong>{item.name}</strong>
                      </td>
                      <td>{item.doctor_count}</td>
                      <td>{item.clinic_count}</td>
                      <td>
                        <StatusBadge
                          tone={item.is_active ? "success" : "danger"}
                          label={item.is_active ? "Hoạt động" : "Tạm khóa"}
                        />
                      </td>
                      <td style={{ display: "flex", gap: 8 }}>
                        <Link
                          to={`/specialties/${item.id}`}
                          className="admin-btn admin-btn-secondary"
                        >
                          Xem
                        </Link>
                        <Link
                          to={`/admin/specialties/${item.id}/edit`}
                          className="admin-btn admin-btn-primary"
                        >
                          Sửa
                        </Link>
                        <button
                          type="button"
                          className="admin-btn admin-btn-danger"
                          onClick={() => handleDelete(item)}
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

export default Specialties;
