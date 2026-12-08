import { FormEvent, useState } from 'react';
import { Navigate, useNavigate } from 'react-router-dom';
import { useAuth } from '../auth';
import { Field, FormError } from '../components/ui';

export default function Login() {
  const { user, login } = useAuth();
  const navigate = useNavigate();
  const [email, setEmail] = useState('admin@aqar.local');
  const [password, setPassword] = useState('Admin@12345');
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);

  if (user) return <Navigate to="/dashboard" replace />;

  const onSubmit = async (event: FormEvent) => {
    event.preventDefault();
    setBusy(true);
    setError(null);
    try {
      await login(email.trim(), password);
      navigate('/dashboard');
    } catch (err) {
      setError((err as Error).message);
    } finally {
      setBusy(false);
    }
  };

  return (
    <div className="login-screen">
      <form className="login-card" onSubmit={onSubmit}>
        <div className="login-brand">
          <span className="brand-mark brand-mark-lg">ع</span>
          <div>
            <h1>عقار ERP</h1>
            <p>نظام إدارة شركة التطوير العقاري</p>
          </div>
        </div>

        <Field label="البريد الإلكتروني">
          <input
            type="email"
            value={email}
            onChange={(event) => setEmail(event.target.value)}
            autoComplete="username"
            required
          />
        </Field>

        <Field label="كلمة المرور">
          <input
            type="password"
            value={password}
            onChange={(event) => setPassword(event.target.value)}
            autoComplete="current-password"
            required
          />
        </Field>

        <FormError message={error} />

        <button type="submit" className="btn btn-primary btn-block" disabled={busy}>
          {busy ? 'جارٍ تسجيل الدخول…' : 'تسجيل الدخول'}
        </button>

        <p className="login-hint">حساب المدير الافتراضي: admin@aqar.local</p>
      </form>
    </div>
  );
}
