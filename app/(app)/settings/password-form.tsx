'use client';

import { useEffect, useState, useActionState } from 'react';
import { changePassword } from '@/lib/actions/settings';

function PasswordField({
  label,
  name,
  full = false,
  autoFocus = false,
  minLength,
  disabled = false,
}: {
  label: string;
  name: string;
  full?: boolean;
  autoFocus?: boolean;
  minLength?: number;
  disabled?: boolean;
}) {
  const [show, setShow] = useState(false);
  return (
    <div className={`field${full ? ' full' : ''}`}>
      <label>
        {label} <span className="req">*</span>
      </label>
      <div style={{ position: 'relative' }}>
        <input
          className="input"
          type={show ? 'text' : 'password'}
          name={name}
          minLength={minLength}
          required
          autoFocus={autoFocus}
          disabled={disabled}
          style={{ paddingRight: 40 }}
        />
        <button
          type="button"
          className="icon-btn"
          onClick={() => setShow((v) => !v)}
          aria-label={show ? 'Скрыть пароль' : 'Показать пароль'}
          aria-pressed={show}
          title={show ? 'Скрыть пароль' : 'Показать пароль'}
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
    </div>
  );
}

/** Смена пароля в модалке (ТЗ 3.1) */
export default function PasswordForm({ readOnly = false }: { readOnly?: boolean }) {
  const [open, setOpen] = useState(false);
  const [state, formAction, pending] = useActionState(changePassword, null);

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
        Изменить
      </button>
      {open && (
        <div className="modal-wrap is-open" aria-hidden={false}>
          <div className="modal-backdrop" onClick={() => setOpen(false)} />
          <div className="modal" role="dialog" aria-modal="true" aria-labelledby="pwdTitle">
            <div className="modal-head">
              <h2 id="pwdTitle">Смена пароля</h2>
              <p>После смены пароля текущий сеанс останется активным</p>
            </div>
            <form action={formAction}>
              <div className="modal-body">
                <div className="form-grid">
                  <PasswordField label="Текущий пароль" name="current" full autoFocus disabled={readOnly} />
                  <PasswordField label="Новый пароль" name="next" minLength={8} disabled={readOnly} />
                  <PasswordField label="Повторите пароль" name="repeat" minLength={8} disabled={readOnly} />
                </div>
                {readOnly && (
                  <p className="hint" style={{ margin: '2px 0 0' }}>
                    Только просмотр: пароль менять нельзя
                  </p>
                )}
                {state?.error && <span className="field-error">{state.error}</span>}
                {state?.ok && (
                  <p
                    style={{
                      margin: '2px 0 0',
                      fontSize: 13,
                      lineHeight: 1.55,
                      color: 'var(--green)',
                      fontWeight: 500,
                    }}
                  >
                    Пароль изменён. Следующий вход — с новым паролем.
                  </p>
                )}
              </div>
              <div className="modal-foot">
                <button type="button" className="btn ghost" onClick={() => setOpen(false)}>
                  Закрыть
                </button>
                <button type="submit" className="btn primary" disabled={pending || readOnly}>
                  {pending ? 'Сохраняем…' : 'Сменить пароль'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </>
  );
}
