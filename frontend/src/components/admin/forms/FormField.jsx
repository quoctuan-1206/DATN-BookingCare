import { cloneElement, isValidElement, useId } from "react";
import { CircleAlert } from "lucide-react";

function FormField({
  id,
  label,
  required = false,
  hint,
  error,
  className = "",
  children,
}) {
  const generatedId = useId().replace(/:/g, "");
  const fieldId = id || `af-field-${generatedId}`;
  const hintId = hint ? `${fieldId}-hint` : undefined;
  const errorId = error ? `${fieldId}-error` : undefined;
  const describedBy = error ? errorId : hintId || undefined;

  let control = children;

  if (isValidElement(children) && typeof children.type === "string") {
    const injectedProps = {
      id: children.props.id || fieldId,
      "aria-invalid": error ? true : undefined,
      "aria-describedby": describedBy,
    };

    if (required) {
      injectedProps.required = true;
      injectedProps["aria-required"] = true;
    }

    control = cloneElement(children, injectedProps);
  }

  return (
    <div
      className={`af-field${error ? " af-field--error" : ""} ${className}`.trim()}
    >
      {label && (
        <label className="af-label" htmlFor={fieldId}>
          {label}
          {required && (
            <span className="af-required" aria-hidden="true">
              *
            </span>
          )}
        </label>
      )}

      {control}

      {error ? (
        <p className="af-error" id={errorId} role="alert">
          <CircleAlert size={13} aria-hidden="true" />
          {error}
        </p>
      ) : hint ? (
        <p className="af-hint" id={hintId}>
          {hint}
        </p>
      ) : null}
    </div>
  );
}

export default FormField;
