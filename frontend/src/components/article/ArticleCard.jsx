import { Link } from "react-router-dom";
import { ArrowRight, Calendar, Newspaper } from "lucide-react";
import { DirectoryCardImage } from "../common/directory/Directory";

function formatDate(value) {
  if (!value) return "";
  try {
    return new Date(value).toLocaleDateString("vi-VN");
  } catch {
    return "";
  }
}

function ArticleCard({ article }) {
  const desc = article.description || "";
  const shortDesc = desc.length > 90 ? `${desc.slice(0, 90).trim()}...` : desc;

  return (
    <Link to={`/articles/${article.id}`} className="specialty-card">
      <DirectoryCardImage src={article.image} alt="" icon={Newspaper} />

      <div className="specialty-card-body">
        <h2 className="specialty-card-title">{article.title}</h2>

        {shortDesc ? <p className="specialty-card-desc">{shortDesc}</p> : null}

        <div className="specialty-card-stats">
          {article.category ? (
            <span className="specialty-card-stat">{article.category}</span>
          ) : null}
          {article.created_at ? (
            <span className="specialty-card-stat">
              <Calendar size={14} aria-hidden="true" />
              {formatDate(article.created_at)}
            </span>
          ) : null}
        </div>

        <span className="specialty-card-link">
          Đọc bài
          <ArrowRight size={14} aria-hidden="true" />
        </span>
      </div>
    </Link>
  );
}

export default ArticleCard;
