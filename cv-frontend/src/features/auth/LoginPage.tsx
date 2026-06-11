import { FormEvent, useState } from 'react';
import { Link, useLocation, useNavigate } from 'react-router-dom';
import { Button } from '../../components/Button';
import { ErrorMessage } from '../../components/ErrorMessage';
import { FormField, TextInput } from '../../components/FormField';
import { PageHeader } from '../../components/PageHeader';
import { AuthLayout } from './AuthLayout';
import { login } from './authApi';
import { saveCurrentUser } from './authStore';

export function LoginPage() {
  const navigate = useNavigate();
  const location = useLocation();
  const [email, setEmail] = useState('alice@example.com');
  const [password, setPassword] = useState('user123');
  const [error, setError] = useState('');
  const [loading, setLoading] = useState(false);

  async function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setLoading(true);
    setError('');

    try {
      const user = await login({ email, password });
      saveCurrentUser(user);
      const redirectTo = (location.state as { from?: string } | null)?.from ?? '/';
      navigate(redirectTo);
    } catch (exception) {
      setError(exception instanceof Error ? exception.message : 'Login failed');
    } finally {
      setLoading(false);
    }
  }

  return (
    <AuthLayout>
      <div className="auth-card">
        <PageHeader title="Welcome back" description="Sign in to manage your CVs." />
        <form className="form-stack" onSubmit={handleSubmit}>
          <FormField label="Email" htmlFor="email">
            <TextInput
              id="email"
              type="email"
              value={email}
              onChange={(event) => setEmail(event.target.value)}
              placeholder="name@example.com"
            />
          </FormField>
          <FormField label="Password" htmlFor="password">
            <TextInput
              id="password"
              type="password"
              value={password}
              onChange={(event) => setPassword(event.target.value)}
              placeholder="Enter your password"
            />
          </FormField>
          {error ? <ErrorMessage message={error} /> : null}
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
