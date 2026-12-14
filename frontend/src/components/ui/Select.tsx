import React, { useId } from 'react';

export interface SelectOption {
  value: string | number;
  label: string;
}

export interface SelectProps extends React.SelectHTMLAttributes<HTMLSelectElement> {
  label?: string;
  helperText?: string;
  error?: string;
  options?: SelectOption[];
  children?: React.ReactNode;
}

export const Select = React.forwardRef<HTMLSelectElement, SelectProps>(
  ({ label, helperText, error, id, className = '', options, children, ...props }, ref) => {
    const generatedId = useId();
    const inputId = id || generatedId;
    const feedbackId = `${inputId}-feedback`;
    const hasFeedback = Boolean(error || helperText);

    return (
      <div className="form-group">
        {label && (
          <label htmlFor={inputId} className="form-label">
            {label}
          </label>
        )}
        <select
          ref={ref}
          id={inputId}
          aria-invalid={Boolean(error) || undefined}
          aria-describedby={hasFeedback ? feedbackId : undefined}
          className={`form-select ${error ? 'has-error' : ''} ${className}`.trim()}
          {...props}
        >
          {options
            ? options.map((opt) => (
                <option key={opt.value} value={opt.value}>
                  {opt.label}
                </option>
              ))
            : children}
        </select>
        {error ? (
          <span id={feedbackId} className="form-error" role="alert">
            {error}
          </span>
        ) : helperText ? (
          <span id={feedbackId} className="form-helper">
            {helperText}
          </span>
        ) : null}
      </div>
    );
  }
);
Select.displayName = 'Select';
