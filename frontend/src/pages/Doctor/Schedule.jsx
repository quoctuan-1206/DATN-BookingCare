import { useEffect, useState } from "react";
import toast from "react-hot-toast";
import DoctorLayout from "../../components/doctor-dashboard/layout/DoctorLayout";
import scheduleService from "../../services/schedule.service";
import { getApiErrorMessage } from "../../api/axios";
import { useAuth } from "../../context/auth-context";

function Schedule() {
  const { user } = useAuth();
  const userId = user?.id;
  const [schedules, setSchedules] = useState([]);
  const [loaded, setLoaded] = useState(false);

  const loading = !loaded;
  const today = new Date().toISOString().slice(0, 10);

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
        setLoaded(true);
      })
      .catch((error) => {
        if (cancelled) return;
        toast.error(getApiErrorMessage(error, "Không tải được lịch hôm nay"));
        setSchedules([]);
        setLoaded(true);
      });

    return () => {
      cancelled = true;
    };
  }, [today, userId]);

  return (
    <DoctorLayout title="Lịch hôm nay">
      <div className="doctor-page">
        <div className="doctor-card">
          <h3 style={{ marginBottom: 8 }}>Lịch khám ngày {today}</h3>
          {loading ? (
            <p>Đang tải...</p>
          ) : schedules.length === 0 ? (
            <p>Hôm nay chưa có khung giờ khám.</p>
          ) : (
            <div className="table-wrapper">
              <table className="admin-table">
                <thead>
                  <tr>
                    <th>Giờ</th>
                    <th>Phòng khám</th>
                    <th>Chuyên khoa</th>
                    <th>Đã đặt / Tối đa</th>
                    <th>Trạng thái</th>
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
                        <span
                          className={`status ${
                            item.available ? "confirmed" : "cancelled"
                          }`}
                        >
                          {item.available ? "Còn chỗ" : "Hết chỗ"}
                        </span>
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
