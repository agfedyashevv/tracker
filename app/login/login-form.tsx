'use client';

import { useActionState, useState } from 'react';
import { login } from '@/lib/actions/auth';

export function LoginForm() {
  const [error, formAction, pending] = useActionState(login, null);
  // Управляемые поля: после неудачного входа React не сбрасывает форму,
  // и введённая почта остаётся на месте.
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [showPassword, setShowPassword] = useState(false);

  return (
    <form action={formAction} style={{ display: 'flex', flexDirection: 'column', gap: 12 }}>
      <label className="field">
        <span style={{ fontSize: 11, fontWeight: 600, color: 'var(--muted)' }}>
          Email <span className="req">*</span>
        </span>
        <input
          className="input"
          type="email"
          name="email"
          autoComplete="email"
          value={email}
          onChange={(e) => setEmail(e.target.value)}
          required
          autoFocus
        />
      </label>
      <label className="field">
        <span style={{ fontSize: 11, fontWeight: 600, color: 'var(--muted)' }}>
          Пароль <span className="req">*</span>
        </span>
        <div style={{ position: 'relative' }}>
          <input
            className="input"
            type={showPassword ? 'text' : 'password'}
            name="password"
            autoComplete="current-password"
            value={password}
            onChange={(e) => setPassword(e.target.value)}
            required
            style={{ paddingRight: 40 }}
          />
          <button
            type="button"
            className="icon-btn"
            onClick={() => setShowPassword((v) => !v)}
            aria-label={showPassword ? 'Скрыть пароль' : 'Показать пароль'}
            aria-pressed={showPassword}
            title={showPassword ? 'Скрыть пароль' : 'Показать пароль'}
            style={{
              position: 'absolute',
              right: 4,
              top: '50%',
              transform: 'translateY(-50%)',
              width: 30,
              height: 30,
            }}
          >
            <svg className="ic" style={{ width: 16, height: 16 }}>
              <use href="#i-eye" />
            </svg>
          </button>
        </div>
      </label>

      {error && (
        <p role="alert" style={{ margin: 0, fontSize: 11.5, color: 'var(--red)', background: 'var(--red-soft)', border: '1px solid #F0C9C5', borderRadius: 8, padding: '7px 10px' }}>
          {error}
        </p>
      )}

      <button
        className="btn primary"
        type="submit"
        disabled={pending}
        style={{
          height: 36,
          alignSelf: 'center',
          minWidth: 140,
          padding: '0 28px',
          marginTop: 6,
        }}
      >
        {pending ? 'Входим…' : 'Войти'}
      </button>

    </form>
  );
}
