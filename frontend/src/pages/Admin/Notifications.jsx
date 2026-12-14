import { useEffect, useState } from "react";
import toast from "react-hot-toast";
import PanelState from "../../components/ui/PanelState";
import AdminLayout from "../../components/admin/layout/AdminLayout";
import NotificationCard from "../../components/patient/NotificationCard";
import notificationService from "../../services/notification.service";
import { getApiErrorMessage } from "../../api/axios";

function AdminNotifications() {
  const [items, setItems] = useState([]);
  const [appliedKey, setAppliedKey] = useState(null);
  const [reloadToken, setReloadToken] = useState(0);
  const [showUnread, setShowUnread] = useState(false);
  const [unreadCount, setUnreadCount] = useState(0);
  const [error, setError] = useState("");

  const requestKey = `${showUnread ? "unread" : "all"}|${reloadToken}`;
  const loading = appliedKey !== requestKey;

  useEffect(() => {
    let cancelled = false;

    notificationService
      .getNotifications({
        unread_only: showUnread ? "true" : "false",
        page: 1,
        limit: 50,
      })
      .then((result) => {
        if (cancelled) return;
        setItems(result.data);
        setUnreadCount(result.unread_count);
        setError("");
        setAppliedKey(requestKey);
      })
      .catch((error) => {
        if (cancelled) return;
        setError(getApiErrorMessage(error, "Không tải được thông báo"));
        setItems([]);
        setAppliedKey(requestKey);
      });

    return () => {
      cancelled = true;
    };
  }, [requestKey, showUnread]);

  useEffect(() => {
    const handleRealtime = (event) => {
      const notification = event.detail;
      if (!notification) {
        setReloadToken((token) => token + 1);
        return;
      }
      setItems((current) => {
        if (current.some((item) => item.id === notification.id)) return current;
        return [notification, ...current].slice(0, 50);
      });
      if (!notification.is_read) setUnreadCount((count) => count + 1);
    };
    window.addEventListener("notification:new", handleRealtime);
    return () => window.removeEventListener("notification:new", handleRealtime);
  }, []);

  const markRead = async (id) => {
    try {
      await notificationService.markRead(id);
      setItems((prev) =>
        prev.map((item) =>
          item.id === id ? { ...item, is_read: true } : item,
        ),
      );
      setUnreadCount((c) => Math.max(0, c - 1));
    } catch (error) {
      toast.error(getApiErrorMessage(error, "Không cập nhật được"));
    }
  };

  const markAllRead = async () => {
    try {
      await notificationService.markAllRead();
      setItems((prev) => prev.map((item) => ({ ...item, is_read: true })));
      setUnreadCount(0);
      toast.success("Đã đánh dấu tất cả đã đọc");
    } catch (error) {
      toast.error(getApiErrorMessage(error, "Không cập nhật được"));
    }
  };

  return (
    <AdminLayout title="Thông báo">
      <div className="admin-page">
        <div className="admin-page-header">
          <div>
            <h2>Thông báo</h2>
            <p>
              Cập nhật lịch hẹn và sự kiện hệ thống
              {unreadCount > 0 ? ` · ${unreadCount} chưa đọc` : ""}.
            </p>
          </div>
          <div className="admin-page-actions">
            <button
              type="button"
              className="admin-btn admin-btn-secondary"
              onClick={() => setShowUnread((v) => !v)}
            >
              {showUnread ? "Hiển thị tất cả" : "Chỉ chưa đọc"}
            </button>
            {unreadCount > 0 && (
              <button
                type="button"
                className="admin-btn admin-btn-secondary"
                onClick={markAllRead}
              >
                Đánh dấu tất cả đã đọc
              </button>
            )}
          </div>
        </div>

        <div className="dashboard-card">
          <div className="notification-list">
            {loading ? (
              <PanelState variant="loading" />
            ) : error ? (
              <PanelState
                variant="error"
                title="Không tải được thông báo"
                description={error}
                onRetry={() => setReloadToken((token) => token + 1)}
              />
            ) : items.length > 0 ? (
              items.map((notification) => (
                <NotificationCard
                  key={notification.id}
                  notification={notification}
                  onOpen={markRead}
                  fallbackLink="/admin/notifications"
                />
              ))
            ) : (
              <PanelState
                title="Không có thông báo"
                description="Thông báo mới sẽ xuất hiện tại đây."
              />
            )}
          </div>
        </div>
      </div>
    </AdminLayout>
  );
}

export default AdminNotifications;
