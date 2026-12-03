'use client';

import { useActionState } from 'react';
import { saveDensity } from '@/lib/actions/settings';
import type { Density } from '@/lib/prefs';

export default function AppearanceForm({ density }: { density: Density }) {
  const [state, formAction, pending] = useActionState(saveDensity, null);

  return (
    <form action={formAction}>
      <div className="card-body">
        <div className="theme-cards">
          <button type="button" className="theme-card is-on" aria-pressed="true">
            <span className="theme-prev" />
            <span>
              <b>Светлая</b>
              <span>Основная тема</span>
            </span>
          </button>
          <button type="button" className="theme-card is-off" disabled>
            <span className="theme-prev dark" />
            <span>
              <b>Тёмная</b>
              <span>Следующий этап</span>
            </span>
          </button>
        </div>
        <div className="set-row" style={{ marginTop: 12 }}>
          <div className="set-row-text">
            <b>Плотность</b>
            <span>Компактная уменьшает отступы в таблицах и карточках</span>
          </div>
          <label className="radio">
            <input type="radio" name="density" value="comfort" defaultChecked={density === 'comfort'} />
            Комфортная
          </label>
          <label className="radio">
            <input type="radio" name="density" value="compact" defaultChecked={density === 'compact'} />
            Компактная
          </label>
        </div>
        {state?.ok && (
          <p className="hint" style={{ color: 'var(--green)' }}>
            Внешний вид сохранён
          </p>
        )}
      </div>
      <div className="perm-foot">
        <span className="hint">Настройки одного сотрудника не влияют на остальных</span>
        <button type="submit" className="btn primary sm" disabled={pending}>
          {pending ? 'Сохраняем…' : 'Применить'}
        </button>
      </div>
    </form>
  );
}
