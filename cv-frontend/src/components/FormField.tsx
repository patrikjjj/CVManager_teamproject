import { InputHTMLAttributes, PropsWithChildren } from 'react';

type FormFieldProps = PropsWithChildren<{
  label: string;
  htmlFor: string;
  required?: boolean;
}>;

export function FormField({ label, htmlFor, required = false, children }: FormFieldProps) {
  return (
    <label className="form-field" htmlFor={htmlFor}>
      <span>
        {label}
        {required ? <span className="required-marker" aria-hidden="true">*</span> : null}
      </span>
      {children}
    </label>
  );
}

export function TextInput(props: InputHTMLAttributes<HTMLInputElement>) {
  return <input className="text-input" {...props} />;
}
