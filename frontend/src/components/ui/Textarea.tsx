import React, { useId } from 'react';

export interface TextareaProps extends React.TextareaHTMLAttributes<HTMLTextAreaElement> {
  label?: string;
  helperText?: string;
  error?: string;
}

export const Textarea = React.forwardRef<HTMLTextAreaElement, TextareaProps>(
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
        <textarea
          ref={ref}
          id={inputId}
          aria-invalid={Boolean(error) || undefined}
          aria-describedby={hasFeedback ? feedbackId : undefined}
          className={`form-textarea ${error ? 'has-error' : ''} ${className}`.trim()}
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
Textarea.displayName = 'Textarea';
