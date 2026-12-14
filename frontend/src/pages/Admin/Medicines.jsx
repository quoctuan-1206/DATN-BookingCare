import { useEffect, useState } from "react";
import { Link } from "react-router-dom";
import { Plus } from "lucide-react";
import toast from "react-hot-toast";
import AdminLayout from "../../components/admin/layout/AdminLayout";
import PanelState from "../../components/ui/PanelState";
import medicineService from "../../services/medicine.service";
import { getApiErrorMessage } from "../../api/axios";

function Medicines() {
  const [medicines, setMedicines] = useState([]);
  const [appliedKey, setAppliedKey] = useState(null);
  const [reloadToken, setReloadToken] = useState(0);
  const [search, setSearch] = useState("");
  const [keyword, setKeyword] = useState("");
  const [error, setError] = useState("");

  const requestKey = `${keyword.trim()}|${reloadToken}`;
  const loading = appliedKey !== requestKey;

  useEffect(() => {
    let cancelled = false;
    const params = { page: 1, limit: 200 };
    if (keyword.trim()) params.search = keyword.trim();

    medicineService
      .getMedicines(params)
      .then((result) => {
        if (cancelled) return;
        setMedicines(result.data || []);
        setError("");
        setAppliedKey(requestKey);
      })
      .catch((error) => {
        if (cancelled) return;
        setError(getApiErrorMessage(error, "Không tải được danh sách thuốc"));
        setMedicines([]);
        setAppliedKey(requestKey);
      });

    return () => {
      cancelled = true;
    };
  }, [keyword, requestKey]);

  const handleDelete = async (item) => {
    const ok = window.confirm(`Xóa thuốc "${item.name}"?`);
    if (!ok) return;

    try {
      await medicineService.delete(item.id);
      toast.success("Đã xóa thuốc");
      setReloadToken((token) => token + 1);
    } catch (error) {
      toast.error(getApiErrorMessage(error, "Không xóa được thuốc"));
    }
  };

  return (
    <AdminLayout title="Thuốc">
      <div className="admin-page">
        <div className="admin-page-header">
          <div>
            <h2>Quản lý thuốc</h2>
            <p>Danh mục thuốc để bác sĩ kê đơn khi khám bệnh</p>
          </div>
          <div className="admin-page-actions">
            <Link
              to="/admin/medicines/create"
              className="admin-btn admin-btn-primary"
            >
              <Plus size={16} />
              Thêm thuốc
            </Link>
          </div>
        </div>

        <div className="dashboard-card">
          <div className="admin-toolbar">
            <input
              className="admin-input"
              type="text"
              placeholder="Tìm tên thuốc..."
              aria-label="Tìm thuốc theo tên"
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
                title="Không tải được thuốc"
                description={error}
                onRetry={() => setReloadToken((token) => token + 1)}
              />
            ) : medicines.length === 0 ? (
              <PanelState
                title="Chưa có thuốc"
                description="Thêm thuốc đầu tiên để bắt đầu quản lý kho."
                action={
                  <Link to="/admin/medicines/create" className="portal-panel-state-retry">
                    Thêm thuốc đầu tiên
                  </Link>
                }
              />
            ) : (
              <table className="admin-table">
                <caption className="sr-only">Danh sách thuốc</caption>
                <thead>
                  <tr>
                    <th scope="col">Tên thuốc</th>
                    <th scope="col">Đơn vị</th>
                    <th scope="col">Giá</th>
                    <th scope="col">Mô tả</th>
                    <th scope="col">Thao tác</th>
                  </tr>
                </thead>
                <tbody>
                  {medicines.map((item) => (
                    <tr key={item.id}>
                      <td>
                        <strong>{item.name}</strong>
                      </td>
                      <td>{item.unit || "—"}</td>
                      <td>
                        {Number(item.price || 0).toLocaleString("vi-VN")} đ
                      </td>
                      <td>{item.description || "—"}</td>
                      <td style={{ display: "flex", gap: 8 }}>
                        <Link
                          to={`/admin/medicines/${item.id}/edit`}
                          className="admin-btn admin-btn-primary"
                        >
                          Sửa
                        </Link>
                        <button
                          type="button"
                          className="admin-btn admin-btn-danger"
                          onClick={() => handleDelete(item)}
                        >
                          Xóa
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

export default Medicines;
