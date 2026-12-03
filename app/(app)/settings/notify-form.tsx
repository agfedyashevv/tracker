'use client';

import { useActionState } from 'react';
import { saveNotifyPrefs } from '@/lib/actions/settings';
import { NOTIFY_PREFS, type NotifyPref } from '@/lib/prefs';

export default function NotifyForm({ prefs }: { prefs: NotifyPref[] }) {
  const [state, formAction, pending] = useActionState(saveNotifyPrefs, null);

  return (
    <form action={formAction}>
      <div className="card-body">
        {NOTIFY_PREFS.map((p) => (
          <div className="set-row" key={p.key}>
            <div className="set-row-text">
              <b>{p.label}</b>
              <span>{p.hint}</span>
            </div>
            <label className="switch">
              <input
                type="checkbox"
                name="prefs"
                value={p.key}
                defaultChecked={prefs.includes(p.key)}
              />
            </label>
          </div>
        ))}
        <div className="set-row" style={{ opacity: 0.6 }}>
          <div className="set-row-text">
            <b>Еженедельная сводка</b>
            <span>Письмо по понедельникам — email-уведомления в MVP не отправляются</span>
          </div>
          <label className="switch">
            <input type="checkbox" disabled />
          </label>
        </div>
        {state?.ok && (
          <p className="hint" style={{ color: 'var(--green)' }}>
            Настройки уведомлений сохранены
          </p>
        )}
      </div>
      <div className="perm-foot">
        <span className="hint">Выключенные категории не попадают в центр уведомлений</span>
        <button type="submit" className="btn primary sm" disabled={pending}>
          {pending ? 'Сохраняем…' : 'Сохранить'}
        </button>
      </div>
    </form>
  );
}
