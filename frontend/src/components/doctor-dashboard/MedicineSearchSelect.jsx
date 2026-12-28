import { useEffect, useId, useMemo, useRef, useState } from "react";
import { createPortal } from "react-dom";
import { Check, Search, X } from "lucide-react";

function normalizeText(value) {
  return String(value || "")
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .replace(/đ/g, "d")
    .replace(/Đ/g, "D")
    .toLowerCase()
    .trim();
}

function formatMedicineLabel(medicine) {
  if (!medicine) return "";
  return medicine.name || "";
}

function formatMedicineMeta(medicine) {
  const parts = [];
  if (medicine.unit) parts.push(medicine.unit);
  if (medicine.price != null && Number(medicine.price) > 0) {
    parts.push(`${Number(medicine.price).toLocaleString("vi-VN")} đ`);
  }
  return parts.join(" · ");
}

function MedicineSearchSelect({
  id,
  medicines = [],
  value = "",
  onChange,
  placeholder = "Nhập tên thuốc để tìm...",
  disabled = false,
}) {
  const listboxId = useId();
  const containerRef = useRef(null);
  const inputRef = useRef(null);
  const dropdownRef = useRef(null);
  const optionRefs = useRef([]);

  const selectedMedicine = useMemo(
    () => medicines.find((m) => String(m.id) === String(value)) || null,
    [medicines, value],
  );

  const [query, setQuery] = useState(() => formatMedicineLabel(selectedMedicine));
  const [isOpen, setIsOpen] = useState(false);
  const [isFiltering, setIsFiltering] = useState(false);
  const [highlightedIndex, setHighlightedIndex] = useState(0);
  const [dropdownStyle, setDropdownStyle] = useState(null);

  useEffect(() => {
    if (!isOpen) {
      setQuery(formatMedicineLabel(selectedMedicine));
      setIsFiltering(false);
    }
  }, [selectedMedicine, isOpen]);

  const filteredMedicines = useMemo(() => {
    const keyword = normalizeText(isFiltering ? query : "");
    if (!keyword) return medicines;

    return medicines.filter((medicine) => {
      const searchable = [
        medicine.name,
        medicine.active_ingredient,
        medicine.unit,
        medicine.category,
        medicine.description,
      ]
        .filter(Boolean)
        .map(normalizeText)
        .join(" ");

      return searchable.includes(keyword);
    });
  }, [medicines, query, isFiltering]);

  const updateDropdownPosition = () => {
    const trigger = containerRef.current;
    if (!trigger) return;

    const rect = trigger.getBoundingClientRect();
    const viewportHeight = window.innerHeight;
    const viewportWidth = window.innerWidth;
    const preferredHeight = 260;
    const spaceBelow = viewportHeight - rect.bottom - 12;
    const spaceAbove = rect.top - 12;
    const openUpward = spaceBelow < 180 && spaceAbove > spaceBelow;
    const maxHeight = Math.max(
      140,
      Math.min(preferredHeight, openUpward ? spaceAbove : spaceBelow),
    );
    const width = Math.min(Math.max(rect.width, 280), viewportWidth - 16);
    const left = Math.max(8, Math.min(rect.left, viewportWidth - width - 8));

    setDropdownStyle({
      position: "fixed",
      left: `${left}px`,
      width: `${width}px`,
      maxHeight: `${maxHeight}px`,
      zIndex: 1300,
      ...(openUpward
        ? { bottom: `${viewportHeight - rect.top + 4}px` }
        : { top: `${rect.bottom + 4}px` }),
    });
  };

  useEffect(() => {
    if (!isOpen) return undefined;

    updateDropdownPosition();
    const handleScrollOrResize = () => updateDropdownPosition();
    window.addEventListener("scroll", handleScrollOrResize, true);
    window.addEventListener("resize", handleScrollOrResize);

    return () => {
      window.removeEventListener("scroll", handleScrollOrResize, true);
      window.removeEventListener("resize", handleScrollOrResize);
    };
  }, [isOpen, filteredMedicines.length]);

  useEffect(() => {
    if (!isOpen) return undefined;

    const handleOutsideClick = (event) => {
      if (
        containerRef.current?.contains(event.target) ||
        dropdownRef.current?.contains(event.target)
      ) {
        return;
      }
      setIsOpen(false);
    };

    document.addEventListener("mousedown", handleOutsideClick);
    return () => document.removeEventListener("mousedown", handleOutsideClick);
  }, [isOpen]);

  useEffect(() => {
    if (!isOpen) return;
    const el = optionRefs.current[highlightedIndex];
    el?.scrollIntoView({ block: "nearest" });
  }, [highlightedIndex, isOpen]);

  const handleSelect = (medicine) => {
    onChange?.(String(medicine.id));
    setQuery(formatMedicineLabel(medicine));
    setIsFiltering(false);
    setIsOpen(false);
  };

  const handleClear = (event) => {
    event.preventDefault();
    event.stopPropagation();
    onChange?.("");
    setQuery("");
    setIsFiltering(true);
    setHighlightedIndex(0);
    setIsOpen(true);
    inputRef.current?.focus();
  };

  const handleInputChange = (event) => {
    const nextValue = event.target.value;
    setQuery(nextValue);
    setIsFiltering(true);
    setHighlightedIndex(0);
    if (!isOpen) setIsOpen(true);
    if (!nextValue.trim() && value) {
      onChange?.("");
    }
  };

  const handleFocus = () => {
    if (disabled) return;
    setIsOpen(true);
    setIsFiltering(false);
    const currentIndex = medicines.findIndex(
      (m) => String(m.id) === String(value),
    );
    setHighlightedIndex(currentIndex >= 0 ? currentIndex : 0);
  };

  const handleKeyDown = (event) => {
    if (disabled) return;

    if (event.key === "ArrowDown") {
      event.preventDefault();
      if (!isOpen) {
        setIsOpen(true);
        return;
      }
      setHighlightedIndex((prev) =>
        filteredMedicines.length === 0
          ? 0
          : (prev + 1) % filteredMedicines.length,
      );
      return;
    }

    if (event.key === "ArrowUp") {
      event.preventDefault();
      if (!isOpen) {
        setIsOpen(true);
        return;
      }
      setHighlightedIndex((prev) =>
        filteredMedicines.length === 0
          ? 0
          : (prev - 1 + filteredMedicines.length) % filteredMedicines.length,
      );
      return;
    }

    if (event.key === "Enter" && isOpen) {
      event.preventDefault();
      const option = filteredMedicines[highlightedIndex];
      if (option) handleSelect(option);
      return;
    }

    if (event.key === "Escape" && isOpen) {
      event.preventDefault();
      setIsOpen(false);
    }
  };

  return (
    <div ref={containerRef} className="medicine-search-select">
      <Search
        size={14}
        className="medicine-search-select__icon"
        aria-hidden="true"
      />
      <input
        ref={inputRef}
        id={id}
        type="text"
        role="combobox"
        aria-expanded={isOpen}
        aria-controls={listboxId}
        aria-autocomplete="list"
        aria-activedescendant={
          isOpen && filteredMedicines[highlightedIndex]
            ? `${listboxId}-opt-${filteredMedicines[highlightedIndex].id}`
            : undefined
        }
        className={`medicine-search-select__input${
          selectedMedicine ? " has-selection" : ""
        }`}
        placeholder={placeholder}
        value={query}
        onChange={handleInputChange}
        onFocus={handleFocus}
        onKeyDown={handleKeyDown}
        autoComplete="off"
        disabled={disabled}
      />
      {!disabled && (query || value) ? (
        <button
          type="button"
          className="medicine-search-select__clear"
          onMouseDown={handleClear}
          aria-label="Xóa thuốc đã chọn"
          tabIndex={-1}
        >
          <X size={13} />
        </button>
      ) : null}

      {isOpen && dropdownStyle
        ? createPortal(
            <div
              ref={dropdownRef}
              id={listboxId}
              role="listbox"
              className="medicine-search-dropdown"
              style={dropdownStyle}
            >
              {filteredMedicines.length === 0 ? (
                <div className="medicine-search-dropdown__empty">
                  Không tìm thấy thuốc phù hợp với &ldquo;{query.trim()}&rdquo;
                </div>
              ) : (
                filteredMedicines.map((medicine, index) => {
                  const isSelected = String(medicine.id) === String(value);
                  const isHighlighted = index === highlightedIndex;
                  const meta = formatMedicineMeta(medicine);

                  return (
                    <button
                      key={medicine.id}
                      id={`${listboxId}-opt-${medicine.id}`}
                      ref={(node) => {
                        optionRefs.current[index] = node;
                      }}
                      type="button"
                      role="option"
                      aria-selected={isSelected}
                      className={`medicine-search-dropdown__option${
                        isSelected ? " is-selected" : ""
                      }${isHighlighted ? " is-highlighted" : ""}`}
                      onMouseEnter={() => setHighlightedIndex(index)}
                      onMouseDown={(event) => {
                        event.preventDefault();
                        handleSelect(medicine);
                      }}
                    >
                      <span className="medicine-search-dropdown__info">
                        <span className="medicine-search-dropdown__name">
                          {medicine.name}
                        </span>
                        {meta ? (
                          <span className="medicine-search-dropdown__meta">
                            {meta}
                          </span>
                        ) : null}
                      </span>
                      {isSelected ? (
                        <Check
                          size={14}
                          className="medicine-search-dropdown__check"
                          aria-hidden="true"
                        />
                      ) : null}
                    </button>
                  );
                })
              )}
            </div>,
            document.body,
          )
        : null}
    </div>
  );
}

export default MedicineSearchSelect;
