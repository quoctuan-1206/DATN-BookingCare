function EmptyState({ icon: Icon, title, description, action }) {
  return (
    <div className="portal-page-state" role="status">
      {Icon && (
        <span className="portal-page-state-icon" aria-hidden="true">
          <Icon size={24} />
        </span>
      )}
      {title && <strong>{title}</strong>}
      {description && <p>{description}</p>}
      {action}
    </div>
  );
}

export default EmptyState;
