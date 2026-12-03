'use client';

import { useEffect, useState, useActionState } from 'react';
import { createUser } from '@/lib/actions/team';
import { PRESETS, PRESET_LABELS } from '@/lib/perms';

/** Кнопка «Добавить» + модалка создания сотрудника */
export default function InviteUser() {
  const [open, setOpen] = useState(false);
  const [error, formAction, pending] = useActionState(createUser, null);

  useEffect(() => {
    if (!open) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') setOpen(false);
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [open]);

  return (
    <>
      <button type="button" className="btn secondary sm" onClick={() => setOpen(true)}>
        <svg className="ic">
          <use href="#i-user-plus" />
        </svg>
        Добавить
      </button>

      {open && (
        <div className="modal-wrap is-open" aria-hidden={false}>
          <div className="modal-backdrop" onClick={() => setOpen(false)} />
          <div className="modal" role="dialog" aria-modal="true" aria-labelledby="inviteTitle">
            <div className="modal-head">
              <h2 id="inviteTitle">Новый сотрудник</h2>
              <p>Учётная запись создаётся администратором — самостоятельной регистрации нет</p>
            </div>
            <form action={formAction}>
              <div className="modal-body">
                <div className="form-grid">
                  <div className="field">
                    <label>
                      Имя <span className="req">*</span>
                    </label>
                    <input className="input" name="firstName" required autoFocus />
                  </div>
                  <div className="field">
                    <label>
                      Фамилия <span className="req">*</span>
                    </label>
                    <input className="input" name="lastName" required />
                  </div>
                  <div className="field full">
                    <label>
                      Email <span className="req">*</span>
                    </label>
                    <input className="input" type="email" name="email" required />
                  </div>
                  <div className="field">
                    <label>Должность</label>
                    <input className="input" name="position" placeholder="Например, дизайнер" />
                  </div>
                  <div className="field">
                    <label>Профиль прав</label>
                    <select className="select" name="preset" defaultValue="exec">
                      {Object.keys(PRESETS).map((key) => (
                        <option key={key} value={key}>
                          {PRESET_LABELS[key]}
                        </option>
                      ))}
                    </select>
                  </div>
                  <div className="field full">
                    <label>
                      Временный пароль <span className="req">*</span>
                    </label>
                    <input
                      className="input"
                      name="password"
                      type="text"
                      defaultValue="tb2026"
                      minLength={6}
                      required
                    />
                    <span className="hint">
                      Передайте пароль сотруднику — почтовые приглашения в MVP не отправляются.
                    </span>
                  </div>
                </div>
                {error && <span className="field-error">{error}</span>}
              </div>
              <div className="modal-foot">
                <button type="button" className="btn ghost" onClick={() => setOpen(false)}>
                  Отмена
                </button>
                <button type="submit" className="btn primary" disabled={pending}>
                  {pending ? 'Создаём…' : 'Создать сотрудника'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </>
  );
}
