import { useId, useState } from "react";
import { Link } from "react-router-dom";
import {
  ChevronRight,
  ImageOff,
  RotateCcw,
  Search,
  X,
} from "lucide-react";
import "./directory.css";

export function DirectoryPage({ breadcrumb, title, description, children }) {
  return (
    <main id="main-content" className="dir-page">
      <div className="dir-container">
        <nav className="dir-breadcrumb" aria-label="Breadcrumb">
          <Link to="/">Trang chủ</Link>
          <ChevronRight size={14} aria-hidden="true" />
          <span aria-current="page">{breadcrumb}</span>
        </nav>

        <header className="dir-page-head">
          <h1>{title}</h1>
          {description ? <p>{description}</p> : null}
        </header>

        {children}
      </div>
    </main>
  );
}

export function DirectorySearch({
  value = "",
  onChange,
  onSubmit,
  onClear,
  placeholder = "Tìm kiếm...",
  label = "Tìm kiếm",
  inputRef,
}) {
  const inputId = useId();

  return (
    <form className="dir-search" role="search" onSubmit={onSubmit}>
      <Search size={20} className="dir-search__icon" aria-hidden="true" />
      <label className="sr-only" htmlFor={inputId}>
        {label}
      </label>
      <input
        ref={inputRef}
        id={inputId}
        className="dir-search__input"
        type="search"
        value={value}
        onChange={(event) => onChange?.(event.target.value)}
        placeholder={placeholder}
        autoComplete="off"
      />
      {value ? (
        <button
          type="button"
          className="dir-search__clear"
          aria-label="Xóa nội dung tìm kiếm"
          onClick={onClear}
        >
          <X size={16} aria-hidden="true" />
        </button>
      ) : null}
      <button className="dir-search__submit" type="submit">
        <Search size={17} aria-hidden="true" />
        <span>Tìm kiếm</span>
      </button>
    </form>
  );
}

export function DirectoryState({
  icon: Icon = Search,
  title,
  description,
  actionLabel,
  onAction,
  tone = "default",
  role = "status",
}) {
  return (
    <div
      className={`dir-state${tone === "error" ? " dir-state--error" : ""}`}
      role={role}
    >
      <span className="dir-state__icon">
        <Icon size={26} aria-hidden="true" />
      </span>
      <h2>{title}</h2>
      {description ? <p>{description}</p> : null}
      {actionLabel && onAction ? (
        <button type="button" className="dir-btn dir-btn--primary" onClick={onAction}>
          <RotateCcw size={16} aria-hidden="true" />
          {actionLabel}
        </button>
      ) : null}
    </div>
  );
}

export function DirectorySkeletonGrid({ count = 6 }) {
  return (
    <div
      className="dir-skeleton-grid"
      role="status"
      aria-label="Đang tải danh sách"
    >
      {Array.from({ length: count }, (_, index) => (
        <div className="dir-skeleton-card" key={index} aria-hidden="true">
          <span className="dir-skeleton-image" />
          <span className="dir-skeleton-body">
            <span className="dir-skeleton-line dir-skeleton-line--title" />
            <span className="dir-skeleton-line" />
            <span className="dir-skeleton-line dir-skeleton-line--short" />
            <span className="dir-skeleton-line dir-skeleton-line--cta" />
          </span>
        </div>
      ))}
    </div>
  );
}

export function DirectoryCardImage({
  src,
  alt = "",
  icon: Icon = ImageOff,
  className = "specialty-card-image",
}) {
  const [failed, setFailed] = useState(
    !src || /^https?:\/\/picsum\.photos\//i.test(String(src)),
  );

  if (!src || failed) {
    return (
      <div
        className={`${className} ${className}--placeholder`}
        aria-hidden="true"
      >
        <span className="dir-card-placeholder-icon">
          <Icon size={32} strokeWidth={1.6} />
        </span>
      </div>
    );
  }

  return (
    <div className={className}>
      <img
        src={src}
        alt={alt}
        loading="lazy"
        onError={() => setFailed(true)}
      />
    </div>
  );
}
