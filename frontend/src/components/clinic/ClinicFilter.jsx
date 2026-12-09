import {
  ArrowUpDown,
  Building2,
  ChevronDown,
  MapPin,
  RotateCcw,
  Search,
  Star,
  X,
} from "lucide-react";
import {
  CLINIC_RATING_OPTIONS,
  CLINIC_SORT_OPTIONS,
  CLINIC_TYPE_OPTIONS,
} from "../../utils/clinic-listing";

function FilterSelect({
  id,
  label,
  icon: Icon,
  value,
  onChange,
  children,
}) {
  return (
    <div className="cl-filter">
      <Icon size={17} className="cl-filter__icon" aria-hidden="true" />
      <label className="sr-only" htmlFor={id}>
        {label}
      </label>
      <select
        id={id}
        className="cl-filter__select"
        aria-label={label}
        value={value}
        onChange={(event) => onChange(event.target.value)}
      >
        {children}
      </select>
      <ChevronDown size={16} className="cl-filter__chevron" aria-hidden="true" />
    </div>
  );
}

function ClinicFilter({
  search = "",
  onSearchChange,
  onClearSearch,
  onSubmit,
  inputRef,
  regions = [],
  region = "",
  type = "",
  minRating = "",
  sort = "default",
  onRegionChange,
  onTypeChange,
  onRatingChange,
  onSortChange,
  onClearAll,
  hasActiveFilters = false,
}) {
  return (
    <section className="cl-toolbar" aria-label="Tìm kiếm và lọc cơ sở y tế">
      <form className="cl-search" onSubmit={onSubmit} role="search">
        <Search size={20} className="cl-search__icon" aria-hidden="true" />
        <label className="sr-only" htmlFor="clinic-search">
          Tìm kiếm cơ sở y tế
        </label>
        <input
          ref={inputRef}
          id="clinic-search"
          type="search"
          className="cl-search__input"
          placeholder="Tìm theo tên cơ sở, địa chỉ, quận/huyện..."
          value={search}
          onChange={(event) => onSearchChange?.(event.target.value)}
        />
        {search && (
          <button
            type="button"
            className="cl-search__clear"
            aria-label="Xóa nội dung tìm kiếm"
            onClick={onClearSearch}
          >
            <X size={16} aria-hidden="true" />
          </button>
        )}
        <button className="cl-search__submit" type="submit">
          <Search size={17} aria-hidden="true" />
          <span>Tìm kiếm</span>
        </button>
      </form>

      <div className="cl-filters">
        <FilterSelect
          id="clinic-region"
          label="Tỉnh/Thành phố"
          icon={MapPin}
          value={region}
          onChange={onRegionChange}
        >
          <option value="">Tỉnh/Thành phố</option>
          {regions.map((item) => (
            <option key={item} value={item}>
              {item}
            </option>
          ))}
        </FilterSelect>

        <FilterSelect
          id="clinic-type"
          label="Loại cơ sở"
          icon={Building2}
          value={type}
          onChange={onTypeChange}
        >
          {CLINIC_TYPE_OPTIONS.map((option) => (
            <option key={option.value || "all"} value={option.value}>
              {option.label}
            </option>
          ))}
        </FilterSelect>

        <FilterSelect
          id="clinic-rating"
          label="Đánh giá"
          icon={Star}
          value={minRating}
          onChange={onRatingChange}
        >
          {CLINIC_RATING_OPTIONS.map((option) => (
            <option key={option.value || "all"} value={option.value}>
              {option.label}
            </option>
          ))}
        </FilterSelect>

        <FilterSelect
          id="clinic-sort"
          label="Sắp xếp"
          icon={ArrowUpDown}
          value={sort}
          onChange={onSortChange}
        >
          {CLINIC_SORT_OPTIONS.map((option) => (
            <option key={option.value} value={option.value}>
              {option.label}
            </option>
          ))}
        </FilterSelect>

        <button
          type="button"
          className="cl-clear-filters"
          onClick={onClearAll}
          disabled={!hasActiveFilters}
        >
          <RotateCcw size={16} aria-hidden="true" />
          Xóa bộ lọc
        </button>
      </div>
    </section>
  );
}

export default ClinicFilter;
