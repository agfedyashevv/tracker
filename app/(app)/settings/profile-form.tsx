'use client';

import { useActionState, useState } from 'react';
import { updateProfile } from '@/lib/actions/settings';
import { TIMEZONES, timezoneLabel } from '@/lib/timezone';

export default function ProfileForm({
  user,
  readOnly = false,
}: {
  user: {
    firstName: string;
    lastName: string;
    email: string;
    position: string;
    timezone: string;
    role: string;
  };
  readOnly?: boolean;
}) {
  const [state, formAction, pending] = useActionState(updateProfile, null);
  // Поля управляемые: после сохранения они не сбрасываются к старым значениям
  const [firstName, setFirstName] = useState(user.firstName);
  const [lastName, setLastName] = useState(user.lastName);
  const [position, setPosition] = useState(user.position);
  const [timezone, setTimezone] = useState(user.timezone);

  return (
    <form action={formAction}>
      <div className="card-body">
        <div className="form-grid">
          <div className="field">
            <label>Имя</label>
            <input
              className="input"
              name="firstName"
              value={firstName}
              onChange={(e) => setFirstName(e.target.value)}
              disabled={readOnly}
            />
          </div>
          <div className="field">
            <label>Фамилия</label>
            <input
              className="input"
              name="lastName"
              value={lastName}
              onChange={(e) => setLastName(e.target.value)}
              disabled={readOnly}
            />
          </div>
          <div className="field">
            <label>Роль</label>
            <input className="input" value={user.role} disabled />
          </div>
          <div className="field">
            <label>Email</label>
            <input className="input" type="email" value={user.email} disabled />
            <span className="hint">Email используется для входа и не изменяется</span>
          </div>
          <div className="field">
            <label>Должность</label>
            <input
              className="input"
              name="position"
              value={position}
              onChange={(e) => setPosition(e.target.value)}
              disabled={readOnly}
            />
          </div>
          <div className="field">
            <label>Часовой пояс</label>
            <select
              className="select"
              name="timezone"
              value={timezone}
              onChange={(e) => setTimezone(e.target.value)}
              disabled={readOnly}
            >
              {TIMEZONES.some((z) => z.value === timezone) ? null : (
                <option value={timezone}>{timezoneLabel(timezone)}</option>
              )}
              {TIMEZONES.map((z) => (
                <option key={z.value} value={z.value}>
                  {z.label}
                </option>
              ))}
            </select>
          </div>
        </div>
        {state?.error && <span className="field-error">{state.error}</span>}
        {state?.ok && (
          <p className="hint" style={{ color: 'var(--green)' }}>
            Профиль сохранён
          </p>
        )}
      </div>
      <div className="perm-foot">
        <span className="hint">
          {readOnly
            ? 'Только просмотр: профиль изменять нельзя'
            : 'Дата и время в интерфейсе показываются по этому часовому поясу'}
        </span>
        <button type="submit" className="btn primary sm" disabled={pending || readOnly}>
          {pending ? 'Сохраняем…' : 'Сохранить профиль'}
        </button>
      </div>
    </form>
  );
}
