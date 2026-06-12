import { InputHTMLAttributes, PropsWithChildren } from 'react';

type FormFieldProps = PropsWithChildren<{
  label: string;
  htmlFor: string;
  required?: boolean;
  error?: string;
}>;

export function FormField({ label, htmlFor, required = false, error, children }: FormFieldProps) {
  // The label wraps only its own text (associated via htmlFor) so the error
  // message below doesn't leak into the input's accessible name.
  return (
    <div className={`form-field${error ? ' invalid' : ''}`}>
      <label htmlFor={htmlFor} className={required ? 'required-label' : undefined}>{label}</label>
      {children}
      {error ? (
        <span className="field-error" role="alert" id={`${htmlFor}-error`}>
          {error}
        </span>
      ) : null}
    </div>
  );
}

export function TextInput(props: InputHTMLAttributes<HTMLInputElement>) {
  return <input className="text-input" {...props} />;
}
