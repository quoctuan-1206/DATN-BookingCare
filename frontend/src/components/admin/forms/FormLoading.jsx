function FormLoading({ rows = 6, columns = 2 }) {
  return (
    <div className="af-loading" aria-busy="true" aria-label="Đang tải dữ liệu">
      <span className="af-loading-title" />
      <div className={`af-grid af-grid--${columns}`}>
        {Array.from({ length: rows }).map((_, index) => (
          <span
            key={index}
            className={`af-loading-field${index % 4 === 3 ? " af-col-span-2" : ""}`}
          />
        ))}
      </div>
    </div>
  );
}

export default FormLoading;
