import { useEffect, useState } from "react";
import { Link } from "react-router-dom";
import { Plus } from "lucide-react";
import toast from "react-hot-toast";
import AdminLayout from "../../components/admin/layout/AdminLayout";
import StatusBadge from "../../components/ui/StatusBadge";
import PanelState from "../../components/ui/PanelState";
import articleService from "../../services/article.service";
import { getApiErrorMessage } from "../../api/axios";

function formatDate(value) {
  if (!value) return "—";
  try {
    return new Date(value).toLocaleDateString("vi-VN");
  } catch {
    return "—";
  }
}

function Articles() {
  const [articles, setArticles] = useState([]);
  const [appliedKey, setAppliedKey] = useState(null);
  const [reloadToken, setReloadToken] = useState(0);
  const [search, setSearch] = useState("");
  const [articleType, setArticleType] = useState("");
  const [status, setStatus] = useState("");
  const [error, setError] = useState("");
  const [filters, setFilters] = useState({
    search: "",
    article_type: "",
    status: "",
  });

  const requestKey = `${JSON.stringify(filters)}|${reloadToken}`;
  const loading = appliedKey !== requestKey;

  useEffect(() => {
    let cancelled = false;
    const params = { page: 1, limit: 100 };
    if (filters.search.trim()) params.search = filters.search.trim();
    if (filters.article_type) params.article_type = filters.article_type;
    if (filters.status === "published") params.is_published = "true";
    if (filters.status === "draft") params.is_published = "false";

    articleService
      .getArticles(params)
      .then((result) => {
        if (cancelled) return;
        setArticles(result.data.filter((a) => a.is_active !== false));
        setError("");
        setAppliedKey(requestKey);
      })
      .catch((error) => {
        if (cancelled) return;
        setError(
          getApiErrorMessage(error, "Không tải được danh sách bài viết"),
        );
        setArticles([]);
        setAppliedKey(requestKey);
      });

    return () => {
      cancelled = true;
    };
  }, [filters, requestKey]);

  const applyFilters = () => {
    setFilters({
      search,
      article_type: articleType,
      status,
    });
  };

  const handleDelete = async (article) => {
    const ok = window.confirm(`Xóa bài viết "${article.title}"?`);
    if (!ok) return;

    try {
      await articleService.deleteArticle(article.id);
      toast.success("Đã xóa bài viết");
      setReloadToken((token) => token + 1);
    } catch (error) {
      toast.error(getApiErrorMessage(error, "Không xóa được bài viết"));
    }
  };

  return (
    <AdminLayout title="Bài viết">
      <div className="admin-page">
        <div className="admin-page-header">
          <div>
            <h2>Quản lý bài viết</h2>
            <p>Danh sách bài viết trên hệ thống</p>
          </div>
          <div className="admin-page-actions">
            <Link
              to="/admin/articles/create"
              className="admin-btn admin-btn-primary"
            >
              <Plus size={16} />
              Viết bài mới
            </Link>
          </div>
        </div>

        <div className="dashboard-card">
          <div className="admin-toolbar">
            <input
              className="admin-input"
              type="text"
              placeholder="Tìm bài viết..."
              aria-label="Tìm bài viết theo tiêu đề"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              onKeyDown={(e) => {
                if (e.key === "Enter") applyFilters();
              }}
            />
            <select
              className="admin-select"
              style={{ maxWidth: 180 }}
              value={articleType}
              aria-label="Lọc bài viết theo loại"
              onChange={(e) => setArticleType(e.target.value)}
            >
              <option value="">Tất cả loại</option>
              <option value="NEWS">Tin tức</option>
              <option value="SPECIALTY">Chuyên khoa</option>
              <option value="CLINIC">Phòng khám</option>
              <option value="DOCTOR">Bác sĩ</option>
            </select>
            <select
              className="admin-select"
              style={{ maxWidth: 160 }}
              value={status}
              aria-label="Lọc bài viết theo trạng thái"
              onChange={(e) => setStatus(e.target.value)}
            >
              <option value="">Tất cả trạng thái</option>
              <option value="published">Đã đăng</option>
              <option value="draft">Nháp</option>
            </select>
            <button
              type="button"
              className="admin-btn admin-btn-primary"
              onClick={applyFilters}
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
                title="Không tải được bài viết"
                description={error}
                onRetry={() => setReloadToken((token) => token + 1)}
              />
            ) : articles.length === 0 ? (
              <PanelState
                title="Không có bài viết"
                description="Thử thay đổi bộ lọc hoặc từ khóa"
              />
            ) : (
              <table className="admin-table">
                <caption className="sr-only">Danh sách bài viết</caption>
                <thead>
                  <tr>
                    <th scope="col">Tiêu đề</th>
                    <th scope="col">Tác giả</th>
                    <th scope="col">Loại</th>
                    <th scope="col">Ngày</th>
                    <th scope="col">Trạng thái</th>
                    <th scope="col">Thao tác</th>
                  </tr>
                </thead>
                <tbody>
                  {articles.map((article) => (
                    <tr key={article.id}>
                      <td>
                        <strong>{article.title}</strong>
                      </td>
                      <td>{article.author}</td>
                      <td>{article.category}</td>
                      <td>{formatDate(article.created_at)}</td>
                      <td>
                        <StatusBadge
                          tone={article.status === "published" ? "success" : "warning"}
                          label={article.status === "published" ? "Đã đăng" : "Nháp"}
                        />
                      </td>
                      <td style={{ display: "flex", gap: 8 }}>
                        <Link
                          to={`/admin/articles/${article.id}/edit`}
                          className="admin-btn admin-btn-secondary"
                        >
                          Sửa
                        </Link>
                        <button
                          type="button"
                          className="admin-btn admin-btn-danger"
                          onClick={() => handleDelete(article)}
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

export default Articles;
