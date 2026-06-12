import { FormEvent, useState } from 'react';
import { Link, useLocation, useNavigate } from 'react-router-dom';
import { Button } from '../../components/Button';
import { FormField, TextInput } from '../../components/FormField';
import { PageHeader } from '../../components/PageHeader';
import { AuthLayout } from './AuthLayout';
import { login } from './authApi';
import { saveCurrentUser } from './authStore';

type FieldErrors = { email?: string; password?: string };

export function LoginPage() {
  const navigate = useNavigate();
  const location = useLocation();
  const [email, setEmail] = useState('alice@example.com');
  const [password, setPassword] = useState('user123');
  const [errors, setErrors] = useState<FieldErrors>({});
  const [loading, setLoading] = useState(false);

  async function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();

    const nextErrors: FieldErrors = {};
    if (!email.trim()) nextErrors.email = 'Enter your email.';
    if (!password) nextErrors.password = 'Enter your password.';
    if (nextErrors.email || nextErrors.password) {
      setErrors(nextErrors);
      return;
    }

    setLoading(true);
    setErrors({});

    try {
      const user = await login({ email, password });
      saveCurrentUser(user);
      const redirectTo = (location.state as { from?: string } | null)?.from ?? '/';
      navigate(redirectTo);
    } catch (exception) {
      // Login failures are about the credentials as a whole; surface them under
      // the password field where the fix usually is.
      setErrors({ password: exception instanceof Error ? exception.message : 'Login failed' });
    } finally {
      setLoading(false);
    }
  }

  return (
    <AuthLayout>
      <div className="auth-card">
        <PageHeader title="Welcome back" description="Sign in to manage your CVs." />
        <form className="form-stack" onSubmit={handleSubmit} noValidate>
          <FormField label="Email" htmlFor="email" error={errors.email}>
            <TextInput
              id="email"
              type="email"
              value={email}
              onChange={(event) => {
                setEmail(event.target.value);
                setErrors((current) => ({ ...current, email: undefined }));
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
                setErrors((current) => ({ ...current, password: undefined }));
              }}
              placeholder="Enter your password"
              aria-invalid={errors.password ? true : undefined}
            />
          </FormField>
          <Button type="submit" disabled={loading}>
            {loading ? 'Logging in...' : 'Log in'}
          </Button>
        </form>
        <p className="muted" style={{ textAlign: 'center' }}>
          Need an account? <Link to="/register">Register</Link>
        </p>
      </div>
    </AuthLayout>
  );
}
