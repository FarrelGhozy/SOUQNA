import React, { useId } from 'react';

export interface InputProps extends React.InputHTMLAttributes<HTMLInputElement> {
  label?: string;
  helperText?: string;
  error?: string;
}

export const Input = React.forwardRef<HTMLInputElement, InputProps>(
  ({ label, helperText, error, id, className = '', ...props }, ref) => {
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
        <input
          ref={ref}
          id={inputId}
          aria-invalid={Boolean(error) || undefined}
          aria-describedby={hasFeedback ? feedbackId : undefined}
          className={`form-input ${error ? 'has-error' : ''} ${className}`.trim()}
          {...props}
        />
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
Input.displayName = 'Input';

export { Textarea, type TextareaProps } from './Textarea.js';
export { Select, type SelectProps, type SelectOption } from './Select.js';
