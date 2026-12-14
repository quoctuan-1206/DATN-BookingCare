import { useEffect, useState } from "react";
import DoctorLayout from "../../components/doctor-dashboard/layout/DoctorLayout";
import PanelState from "../../components/ui/PanelState";
import StatusBadge from "../../components/ui/StatusBadge";
import scheduleService from "../../services/schedule.service";
import { getApiErrorMessage } from "../../api/axios";
import { useAuth } from "../../context/auth-context";

function Schedule() {
  const { user } = useAuth();
  const userId = user?.id;
  const [schedules, setSchedules] = useState([]);
  const [appliedKey, setAppliedKey] = useState(null);
  const [reloadToken, setReloadToken] = useState(0);
  const [error, setError] = useState("");

  const today = new Date().toISOString().slice(0, 10);
  const requestKey = `${today}|${userId ?? ""}|${reloadToken}`;
  const loading = appliedKey !== requestKey;

  useEffect(() => {
    if (!userId) return undefined;

    let cancelled = false;

    scheduleService
      .getSchedules({
        doctor_id: userId,
        work_date: today,
        limit: 50,
      })
      .then((result) => {
        if (cancelled) return;
        setSchedules(result.data);
        setError("");
        setAppliedKey(requestKey);
      })
      .catch((error) => {
        if (cancelled) return;
        setError(getApiErrorMessage(error, "Không tải được lịch hôm nay"));
        setSchedules([]);
        setAppliedKey(requestKey);
      });

    return () => {
      cancelled = true;
    };
  }, [requestKey, today, userId]);

  return (
    <DoctorLayout title="Lịch hôm nay">
      <div className="doctor-page">
        <div className="doctor-card">
          <h2 style={{ marginBottom: 8 }}>Lịch khám ngày {today}</h2>
          {loading ? (
            <PanelState variant="loading" />
          ) : error ? (
            <PanelState
              variant="error"
              title="Không tải được lịch hôm nay"
              description={error}
              onRetry={() => setReloadToken((token) => token + 1)}
            />
          ) : schedules.length === 0 ? (
            <p>Hôm nay chưa có khung giờ khám.</p>
          ) : (
            <div className="table-wrapper">
              <table className="admin-table">
                <caption className="sr-only">Lịch khám trong ngày</caption>
                <thead>
                  <tr>
                    <th scope="col">Giờ</th>
                    <th scope="col">Phòng khám</th>
                    <th scope="col">Chuyên khoa</th>
                    <th scope="col">Đã đặt / Tối đa</th>
                    <th scope="col">Trạng thái</th>
                  </tr>
                </thead>
                <tbody>
                  {schedules.map((item) => (
                    <tr key={item.id}>
                      <td>{item.time}</td>
                      <td>{item.clinic_name}</td>
                      <td>{item.specialty_name}</td>
                      <td>
                        {item.booked_patients}/{item.max_patients}
                      </td>
                      <td>
                        <StatusBadge
                          tone={item.available ? "success" : "danger"}
                          label={item.available ? "Còn chỗ" : "Hết chỗ"}
                        />
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </div>
      </div>
    </DoctorLayout>
  );
}

export default Schedule;
