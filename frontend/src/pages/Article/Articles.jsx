import { useEffect, useMemo, useState } from "react";
import { ChevronDown, CircleAlert, Newspaper } from "lucide-react";
import toast from "react-hot-toast";
import Header from "../../components/common/Header/Header";
import Footer from "../../components/common/Footer/Footer";
import {
  DirectoryPage,
  DirectorySearch,
  DirectorySkeletonGrid,
  DirectoryState,
} from "../../components/common/directory/Directory";
import ArticleCard from "../../components/article/ArticleCard";
import articleService from "../../services/article.service";
import { getApiErrorMessage } from "../../api/axios";

const ARTICLE_TYPES = [
  { value: "NEWS", label: "Tin tức" },
  { value: "SPECIALTY", label: "Chuyên khoa" },
  { value: "DOCTOR", label: "Bác sĩ" },
  { value: "CLINIC", label: "Phòng khám" },
];

function Articles() {
  const [articles, setArticles] = useState([]);
  const [loading, setLoading] = useState(true);
  const [loadError, setLoadError] = useState(false);
  const [reload, setReload] = useState(0);
  const [searchInput, setSearchInput] = useState("");
  const [search, setSearch] = useState("");
  const [articleType, setArticleType] = useState("");

  useEffect(() => {
    let cancelled = false;

    async function load() {
      setLoading(true);
      setLoadError(false);
      try {
        const result = await articleService.getArticles({
          page: 1,
          limit: 100,
        });
        if (!cancelled) setArticles(result.data || []);
      } catch (error) {
        if (cancelled) return;
        setArticles([]);
        setLoadError(true);
        toast.error(
          getApiErrorMessage(error, "Không tải được danh sách bài viết"),
        );
      } finally {
        if (!cancelled) setLoading(false);
      }
    }

    load();
    return () => {
      cancelled = true;
    };
  }, [reload]);

  const filtered = useMemo(() => {
    let list = articles;

    if (search.trim()) {
      const kw = search.trim().toLowerCase();
      list = list.filter(
        (item) =>
          item.title?.toLowerCase().includes(kw) ||
          item.description?.toLowerCase().includes(kw) ||
          item.category?.toLowerCase().includes(kw),
      );
    }

    if (articleType) {
      list = list.filter((item) => item.article_type === articleType);
    }

    return list;
  }, [articleType, articles, search]);

  function submitSearch(event) {
    event.preventDefault();
    setSearch(searchInput.trim());
  }

  function clearSearch() {
    setSearchInput("");
    setSearch("");
  }

  function clearFilters() {
    setSearchInput("");
    setSearch("");
    setArticleType("");
  }

  const hasFilters = Boolean(search.trim() || articleType);

  return (
    <>
      <Header />

      <DirectoryPage
        breadcrumb="Bài viết"
        title="Bài viết"
        description="Cập nhật kiến thức chăm sóc sức khỏe, tin tức y tế và hướng dẫn từ MediUTE."
      >
        <DirectorySearch
          value={searchInput}
          onChange={setSearchInput}
          onSubmit={submitSearch}
          onClear={clearSearch}
          placeholder="Tìm theo tiêu đề, mô tả bài viết..."
          label="Tìm bài viết"
        />

        {!loading && !loadError ? (
          <div className="dir-results">
            <p
              className="dir-result-count"
              role="status"
              aria-live="polite"
              aria-atomic="true"
            >
              Tìm thấy <strong>{filtered.length}</strong> bài viết
            </p>

            <div className="dir-filter">
              <Newspaper
                size={16}
                className="dir-filter__icon"
                aria-hidden="true"
              />
              <label className="sr-only" htmlFor="article-type-filter">
                Lọc theo loại bài viết
              </label>
              <select
                id="article-type-filter"
                value={articleType}
                onChange={(event) => setArticleType(event.target.value)}
              >
                <option value="">Tất cả loại bài</option>
                {ARTICLE_TYPES.map((type) => (
                  <option key={type.value} value={type.value}>
                    {type.label}
                  </option>
                ))}
              </select>
              <ChevronDown
                size={15}
                className="dir-filter__chevron"
                aria-hidden="true"
              />
            </div>
          </div>
        ) : null}

        {loading ? (
          <DirectorySkeletonGrid />
        ) : loadError ? (
          <DirectoryState
            icon={CircleAlert}
            tone="error"
            role="alert"
            title="Không tải được danh sách bài viết"
            description="Vui lòng kiểm tra kết nối rồi thử lại."
            actionLabel="Thử lại"
            onAction={() => setReload((value) => value + 1)}
          />
        ) : filtered.length === 0 ? (
          <DirectoryState
            icon={Newspaper}
            title="Không tìm thấy bài viết phù hợp"
            description={
              hasFilters
                ? "Thử đổi từ khóa hoặc xóa bộ lọc để xem lại danh sách."
                : "Hiện chưa có bài viết để hiển thị."
            }
            actionLabel={hasFilters ? "Xóa bộ lọc" : undefined}
            onAction={hasFilters ? clearFilters : undefined}
          />
        ) : (
          <div className="dir-grid">
            {filtered.map((article) => (
              <ArticleCard key={article.id} article={article} />
            ))}
          </div>
        )}
      </DirectoryPage>

      <Footer />
    </>
  );
}

export default Articles;
