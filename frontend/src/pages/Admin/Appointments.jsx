import { useEffect, useState } from "react";
import toast from "react-hot-toast";
import AdminLayout from "../../components/admin/layout/AdminLayout";
import StatusBadge from "../../components/ui/StatusBadge";
import PanelState from "../../components/ui/PanelState";
import appointmentService, { STATUS_LABEL } from "../../services/appointment.service";
import { getApiErrorMessage } from "../../api/axios";

function Appointments() {
  const [appointments, setAppointments] = useState([]);
  const [appliedKey, setAppliedKey] = useState(null);
  const [reloadToken, setReloadToken] = useState(0);
  const [search, setSearch] = useState("");
  const [status, setStatus] = useState("");
  const [filters, setFilters] = useState({ search: "", status: "" });
  const [error, setError] = useState("");

  const requestKey = `${JSON.stringify(filters)}|${reloadToken}`;
  const loading = appliedKey !== requestKey;

  useEffect(() => {
    let cancelled = false;
    const params = { page: 1, limit: 100 };
    if (filters.search.trim()) params.search = filters.search.trim();
    if (filters.status) params.status = filters.status;

    appointmentService
      .getAppointments(params)
      .then((result) => {
        if (cancelled) return;
        setAppointments(result.data);
        setError("");
        setAppliedKey(requestKey);
      })
      .catch((error) => {
        if (cancelled) return;
        setError(getApiErrorMessage(error, "Không tải được lịch hẹn"));
        setAppointments([]);
        setAppliedKey(requestKey);
      });

    return () => {
      cancelled = true;
    };
  }, [filters, requestKey]);

  const handleStatus = async (item, nextStatus) => {
    const ok = window.confirm(
      `Chuyển ${item.booking_code} → ${STATUS_LABEL[nextStatus]}?`,
    );
    if (!ok) return;

    try {
      await appointmentService.updateStatus(item.id, nextStatus);
      toast.success("Đã cập nhật");
      setReloadToken((token) => token + 1);
    } catch (error) {
      toast.error(getApiErrorMessage(error, "Không cập nhật được"));
    }
  };

  const handleWorkflow = async (item, action) => {
    try {
      await appointmentService.performAction(item.id, action);
      toast.success("Đã cập nhật lượt khám");
      setReloadToken((token) => token + 1);
    } catch (error) {
      toast.error(getApiErrorMessage(error, "Không cập nhật được"));
    }
  };

  return (
    <AdminLayout title="Lịch hẹn">
      <div className="admin-page">
        <div className="admin-page-header">
          <div>
            <h2>Quản lý lịch hẹn</h2>
            <p>Theo dõi và xử lý lịch hẹn trên hệ thống</p>
          </div>
        </div>

        <div className="dashboard-card">
          <div className="admin-toolbar">
            <input
              className="admin-input"
              type="text"
              placeholder="Tìm mã / bệnh nhân..."
              aria-label="Tìm mã lịch hoặc bệnh nhân"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              onKeyDown={(e) => {
                if (e.key === "Enter") {
                  setFilters({ search, status });
                }
              }}
            />
            <select
              className="admin-select"
              style={{ maxWidth: 200 }}
              value={status}
              aria-label="Lọc theo trạng thái lịch hẹn"
              onChange={(e) => setStatus(e.target.value)}
            >
              <option value="">Tất cả trạng thái</option>
              <option value="PENDING">Đang chờ</option>
              <option value="CONFIRMED">Đã xác nhận</option>
              <option value="CHECKED_IN">Đã check-in</option>
              <option value="WAITING">Đang chờ khám</option>
              <option value="CALLED">Đã gọi</option>
              <option value="IN_PROGRESS">Đang khám</option>
              <option value="COMPLETED">Hoàn thành</option>
              <option value="CANCELLED">Đã hủy</option>
              <option value="NO_SHOW">Không đến</option>
            </select>
            <button
              type="button"
              className="admin-btn admin-btn-primary"
              onClick={() => setFilters({ search, status })}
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
                title="Không tải được lịch hẹn"
                description={error}
                onRetry={() => setReloadToken((token) => token + 1)}
              />
            ) : appointments.length === 0 ? (
              <PanelState
                title="Không có lịch hẹn"
                description="Lịch hẹn mới sẽ xuất hiện tại đây"
              />
            ) : (
              <table className="admin-table">
                <caption className="sr-only">Danh sách lịch hẹn</caption>
                <thead>
                  <tr>
                    <th scope="col">Mã</th>
                    <th scope="col">Bệnh nhân</th>
                    <th scope="col">Bác sĩ</th>
                    <th scope="col">Ngày</th>
                    <th scope="col">Giờ</th>
                    <th scope="col">Trạng thái</th>
                    <th scope="col">Thao tác</th>
                  </tr>
                </thead>
                <tbody>
                  {appointments.map((item) => (
                    <tr key={item.id}>
                      <td>{item.booking_code}</td>
                      <td>{item.patient_name}</td>
                      <td>{item.doctor_name}</td>
                      <td>{item.date_display}</td>
                      <td>{item.start_time}</td>
                      <td>
                        <StatusBadge status={item.status} />
                      </td>
                      <td style={{ display: "flex", gap: 8, flexWrap: "wrap" }}>
                        {item.status === "PENDING" && (
                          <button
                            type="button"
                            className="admin-btn admin-btn-primary"
                            onClick={() => handleStatus(item, "CONFIRMED")}
                          >
                            Xác nhận
                          </button>
                        )}
                        {(item.status === "PENDING" ||
                          item.status === "CONFIRMED") && (
                          <button
                            type="button"
                            className="admin-btn admin-btn-danger"
                            onClick={() => handleStatus(item, "CANCELLED")}
                          >
                            Hủy
                          </button>
                        )}
                        {item.status === "CONFIRMED" && item.consultation_type !== "ONLINE" && (
                          <>
                            <button type="button" className="admin-btn admin-btn-primary" onClick={() => handleWorkflow(item, "check-in")}>Check-in & cấp số</button>
                            <button type="button" className="admin-btn admin-btn-secondary" onClick={() => handleWorkflow(item, "no-show")}>Không đến</button>
                          </>
                        )}
                        {item.status === "CHECKED_IN" && item.consultation_type !== "ONLINE" && (
                          <button type="button" className="admin-btn admin-btn-primary" onClick={() => handleWorkflow(item, "enqueue")}>Cấp số</button>
                        )}
                        {item.status === "WAITING" && (
                          <button type="button" className="admin-btn admin-btn-primary" onClick={() => handleWorkflow(item, "call")}>Gọi</button>
                        )}
                        {item.status === "CALLED" && (
                          <button type="button" className="admin-btn admin-btn-primary" onClick={() => handleWorkflow(item, "start")}>Bắt đầu khám</button>
                        )}
                        {item.status === "IN_PROGRESS" && item.can_complete_exam && (
                          <button type="button" className="admin-btn admin-btn-primary" onClick={() => handleWorkflow(item, "complete")}>Hoàn thành</button>
                        )}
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

export default Appointments;
