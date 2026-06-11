import { InputHTMLAttributes, PropsWithChildren } from 'react';

type FormFieldProps = PropsWithChildren<{
  label: string;
  htmlFor: string;
  required?: boolean;
}>;

export function FormField({ label, htmlFor, required = false, children }: FormFieldProps) {
  return (
    <label className="form-field" htmlFor={htmlFor}>
      <span className={required ? 'required-label' : undefined}>{label}</span>
      {children}
    </label>
  );
}

export function TextInput(props: InputHTMLAttributes<HTMLInputElement>) {
  return <input className="text-input" {...props} />;
}
