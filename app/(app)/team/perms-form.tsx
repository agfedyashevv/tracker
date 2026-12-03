'use client';

import { useState } from 'react';
import { savePerms } from '@/lib/actions/team';
import { PERM_GROUPS, PRESETS, PRESET_LABELS, presetOf } from '@/lib/perms';

/** Права сотрудника: готовые профили + ручные галочки (ТЗ 2.3) */
export default function PermsForm({
  userId,
  initial,
  canEdit,
}: {
  userId: string;
  initial: string[];
  canEdit: boolean;
}) {
  const [selected, setSelected] = useState<Set<string>>(() => new Set(initial));
  // Сразу подсвечиваем профиль, который соответствует текущим правам
  const [preset, setPreset] = useState<string>(() => presetOf(initial));

  const toggle = (key: string) => {
    setSelected((prev) => {
      const next = new Set(prev);
      if (next.has(key)) next.delete(key);
      else next.add(key);
      return next;
    });
    setPreset('');
  };

  const applyPreset = (key: string) => {
    setSelected(new Set(PRESETS[key] ?? []));
    setPreset(key);
  };

  return (
    <form action={savePerms}>
      <input type="hidden" name="userId" value={userId} />
      <div className="perm-head">
        <h3>Права доступа</h3>
        {canEdit && (
          <div className="seg" role="group" aria-label="Профиль прав">
            {Object.keys(PRESETS).map((key) => (
              <button
                type="button"
                key={key}
                aria-pressed={preset === key}
                onClick={() => applyPreset(key)}
              >
                {PRESET_LABELS[key]}
              </button>
            ))}
          </div>
        )}
      </div>

      <div className="perm-list">
        {PERM_GROUPS.map((group) => (
          <div key={group.key} style={{ marginBottom: 10 }}>
            <span className="kit-label" style={{ display: 'block', margin: '6px 0 2px' }}>
              {group.label}
            </span>
            {group.items.map((p) => (
              <label className={`perm-row${canEdit ? '' : ' is-disabled'}`} key={p.key}>
                <span className="perm-label">
                  <b>{p.label}</b>
                  <span>{p.hint}</span>
                </span>
                <input
                  className="check-input"
                  type="checkbox"
                  name="perms"
                  value={p.key}
                  checked={selected.has(p.key)}
                  disabled={!canEdit}
                  onChange={() => toggle(p.key)}
                />
              </label>
            ))}
          </div>
        ))}
      </div>

      {canEdit && (
        <div className="perm-foot">
          <span className="hint">
            Права применяются сразу после сохранения и проверяются на сервере
          </span>
          <button type="submit" className="btn primary sm">
            Сохранить права
          </button>
        </div>
      )}
    </form>
  );
}
