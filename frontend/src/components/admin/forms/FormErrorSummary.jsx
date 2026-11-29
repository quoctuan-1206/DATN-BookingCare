function FormErrorSummary({ errors = {} }) {
  const entries = Object.entries(errors).filter(([, message]) => message);

  if (entries.length === 0) return null;

  return (
    <div className="af-error-summary" role="alert" tabIndex={-1}>
      <strong>Vui lòng kiểm tra các trường sau</strong>
      <ul>
        {entries.map(([field, message]) => (
          <li key={field}>
            <a href={`#${field}`}>{message}</a>
          </li>
        ))}
      </ul>
    </div>
  );
}

export default FormErrorSummary;
