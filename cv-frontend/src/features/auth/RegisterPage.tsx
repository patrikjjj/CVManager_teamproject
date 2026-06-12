import { FormEvent, useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { Button } from '../../components/Button';
import { ErrorMessage } from '../../components/ErrorMessage';
import { FormField, TextInput } from '../../components/FormField';
import { PageHeader } from '../../components/PageHeader';
import { AuthLayout } from './AuthLayout';
import { register } from './authApi';
import { saveCurrentUser } from './authStore';

type FieldErrors = { displayName?: string; email?: string; password?: string; form?: string };

const EMAIL_PATTERN = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

// Best-effort routing of a server error message to the field it's about, so it
// lands under the relevant input instead of a generic banner.
function routeRegisterError(message: string): FieldErrors {
  const lower = message.toLowerCase();
  if (lower.includes('email')) return { email: message };
  if (lower.includes('password')) return { password: message };
  if (lower.includes('name')) return { displayName: message };
  return { form: message };
}

export function RegisterPage() {
  const navigate = useNavigate();
  const [displayName, setDisplayName] = useState('');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [errors, setErrors] = useState<FieldErrors>({});
  const [loading, setLoading] = useState(false);

  function clearError(field: keyof FieldErrors) {
    setErrors((current) => ({ ...current, [field]: undefined, form: undefined }));
  }

  async function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();

    const nextErrors: FieldErrors = {};
    if (!displayName.trim()) nextErrors.displayName = 'Enter a display name.';
    if (!email.trim()) nextErrors.email = 'Enter your email.';
    else if (!EMAIL_PATTERN.test(email.trim())) nextErrors.email = 'Enter a valid email address.';
    if (!password) nextErrors.password = 'Create a password.';
    else if (password.length < 8) nextErrors.password = 'Use at least 8 characters.';
    if (nextErrors.displayName || nextErrors.email || nextErrors.password) {
      setErrors(nextErrors);
      return;
    }

    setLoading(true);
    setErrors({});

    try {
      const user = await register({ email, displayName, password });
      saveCurrentUser(user);
      navigate('/');
    } catch (exception) {
      setErrors(routeRegisterError(exception instanceof Error ? exception.message : 'Registration failed'));
    } finally {
      setLoading(false);
    }
  }

  return (
    <AuthLayout>
      <div className="auth-card">
        <PageHeader title="Create your account" description="Register to start managing your CVs." />
        <form className="form-stack" onSubmit={handleSubmit} noValidate>
          <FormField label="Display name" htmlFor="displayName" error={errors.displayName}>
            <TextInput
              id="displayName"
              value={displayName}
              onChange={(event) => {
                setDisplayName(event.target.value);
                clearError('displayName');
              }}
              placeholder="John Smith"
              aria-invalid={errors.displayName ? true : undefined}
            />
          </FormField>
          <FormField label="Email" htmlFor="email" error={errors.email}>
            <TextInput
              id="email"
              type="email"
              value={email}
              onChange={(event) => {
                setEmail(event.target.value);
                clearError('email');
              }}
              placeholder="name@example.com"
              aria-invalid={errors.email ? true : undefined}
            />
          </FormField>
          <FormField label="Password" htmlFor="password" error={errors.password}>
            <TextInput
              id="password"
              type="password"
              value={password}
              onChange={(event) => {
                setPassword(event.target.value);
                clearError('password');
              }}
              placeholder="Create a password"
              aria-invalid={errors.password ? true : undefined}
            />
          </FormField>
          {errors.form ? <ErrorMessage message={errors.form} /> : null}
          <Button type="submit" disabled={loading}>
            {loading ? 'Creating account...' : 'Create account'}
          </Button>
        </form>
        <p className="muted" style={{ textAlign: 'center' }}>
          Already have an account? <Link to="/login">Log in</Link>
        </p>
      </div>
    </AuthLayout>
  );
}
