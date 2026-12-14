import { Link } from "react-router-dom";
import {
  Check,
  ChevronRight,
  ClipboardPlus,
  MessageSquare,
  Pill,
  Users,
} from "lucide-react";

function TaskRow({ item }) {
  const isDone = item.count === 0;

  return (
    <Link
      to={item.to}
      className={`doctor-todo-item ${isDone ? "done" : ""}`}
    >
      <span className="doctor-todo-icon" aria-hidden="true">
        {item.icon}
      </span>

      <div>
        <strong>{item.label}</strong>
        <span>{item.hint}</span>
      </div>

      {isDone ? (
        <span className="doctor-todo-done-icon" aria-hidden="true">
          <Check size={14} strokeWidth={1.5} aria-hidden="true" />
        </span>
      ) : (
        <>
          <em className="doctor-todo-count">{item.count}</em>
          <ChevronRight
            size={16}
            strokeWidth={1.5}
            className="doctor-todo-arrow"
            aria-hidden="true"
          />
        </>
      )}
    </Link>
  );
}

function TodayTasks({
  waitingCount = 0,
  recordCount = 0,
  prescriptionCount = 0,
  reviewCount = 0,
}) {
  const items = [
    {
      id: "waiting",
      label: "Bệnh nhân đang chờ khám",
      hint:
        waitingCount > 0
          ? `${waitingCount} bệnh nhân cần xử lý`
          : "Không có bệnh nhân đang chờ",
      count: waitingCount,
      to: "/doctor/appointments",
      icon: <Users size={16} strokeWidth={1.5} aria-hidden="true" />,
    },
    {
      id: "records",
      label: "Hoàn thành hồ sơ bệnh án",
      hint:
        recordCount > 0
          ? `${recordCount} hồ sơ cần hoàn thành`
          : "Không còn hồ sơ cần hoàn thành",
      count: recordCount,
      to: "/doctor/medical-records",
      icon: <ClipboardPlus size={16} strokeWidth={1.5} aria-hidden="true" />,
    },
    {
      id: "prescriptions",
      label: "Ký đơn thuốc",
      hint:
        prescriptionCount > 0
          ? `${prescriptionCount} đơn thuốc cần ký`
          : "Không còn đơn thuốc cần ký",
      count: prescriptionCount,
      to: "/doctor/prescriptions",
      icon: <Pill size={16} strokeWidth={1.5} aria-hidden="true" />,
    },
    {
      id: "reviews",
      label: "Phản hồi từ bệnh nhân",
      hint:
        reviewCount > 0
          ? `${reviewCount} phản hồi cần xem`
          : "Không có phản hồi mới",
      count: reviewCount,
      to: "/doctor/reviews",
      icon: <MessageSquare size={16} strokeWidth={1.5} aria-hidden="true" />,
    },
  ];

  return (
    <div className="doctor-card doctor-today-tasks">
      <div className="doctor-card-header">
        <div>
          <h2>Việc cần làm hôm nay</h2>
          <p>Theo dõi công việc trong ngày</p>
        </div>
      </div>

      <div className="doctor-todo-list">
        {items.map((item) => (
          <TaskRow key={item.id} item={item} />
        ))}
      </div>
    </div>
  );
}

export default TodayTasks;
