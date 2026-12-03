import { LoginForm } from './login-form';

export default function LoginPage() {
  return (
    <div
      style={{
        minHeight: '100vh',
        display: 'flex',
        alignItems: 'center',
        justifyContent: 'center',
        background: 'var(--snow)',
        padding: 20,
      }}
    >
      <div className="card" style={{ width: '100%', maxWidth: 380 }}>
        <div className="card-head" style={{ paddingBottom: 4 }}>
          <div className="brand">
            <span className="brand-mark">
              <svg viewBox="0 0 24 24" width="18" height="18" fill="none" stroke="currentColor" strokeWidth="2.1" strokeLinecap="round">
                <path d="M3.5 9.4c2.8-3 5.6-3 8.5 0s5.7 3 8.5 0" />
                <path d="M3.5 15c2.8-3 5.6-3 8.5 0s5.7 3 8.5 0" opacity=".5" />
              </svg>
            </span>
            <span className="brand-text">
              <strong>tb</strong>
              <span>рабочее пространство</span>
            </span>
          </div>
        </div>
        <div className="card-body" style={{ paddingBottom: 16 }}>
          <p style={{ margin: '0 0 14px', fontSize: 12, color: 'var(--muted)' }}>
            Войдите, чтобы продолжить работу с проектами и задачами.
          </p>
          <LoginForm />
        </div>
      </div>
    </div>
  );
}
