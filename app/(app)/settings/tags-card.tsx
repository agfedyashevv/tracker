'use client';

import { useActionState } from 'react';
import { createTag, updateTag, deleteTag } from '@/lib/actions/settings';

type Tag = { id: string; name: string; color: string };

/** Справочник тегов — управляет администратор (ТЗ 11) */
export default function TagsCard({ tags }: { tags: Tag[] }) {
  const [state, formAction, pending] = useActionState(createTag, null);

  return (
    <section className="card">
      <div className="card-head">
        <div>
          <h2>Теги</h2>
          <p>Общий справочник: сотрудники назначают существующие теги задачам</p>
        </div>
      </div>
      <div className="card-body">
        <form action={formAction} style={{ display: 'flex', gap: 8, alignItems: 'flex-end' }}>
          <div className="field" style={{ flex: 1 }}>
            <label>Новый тег</label>
            <input className="input" name="name" placeholder="Например, поддержка" />
          </div>
          <div className="field" style={{ width: 90 }}>
            <label>Цвет</label>
            <input className="input" type="color" name="color" defaultValue="#6B7E91" />
          </div>
          <button type="submit" className="btn primary sm" disabled={pending}>
            Добавить
          </button>
        </form>
        {state?.error && <span className="field-error">{state.error}</span>}

        <div style={{ marginTop: 12, display: 'flex', flexDirection: 'column', gap: 6 }}>
          {tags.length === 0 && <p className="small">Тегов пока нет.</p>}
          {tags.map((t) => (
            <form
              key={t.id}
              action={updateTag}
              style={{ display: 'flex', gap: 8, alignItems: 'center' }}
            >
              <input type="hidden" name="tagId" value={t.id} />
              <input className="input" name="name" defaultValue={t.name} style={{ flex: 1 }} />
              <input
                className="input"
                type="color"
                name="color"
                defaultValue={t.color}
                style={{ width: 52 }}
              />
              <button type="submit" className="btn ghost sm">
                Сохранить
              </button>
              <button
                type="submit"
                formAction={deleteTag}
                className="icon-btn"
                style={{ width: 28, height: 28 }}
                aria-label={`Удалить тег ${t.name}`}
                title="Удалить тег"
                onClick={(e) => {
                  if (!window.confirm(`Удалить тег «${t.name}»? Он снимется со всех задач.`)) {
                    e.preventDefault();
                  }
                }}
              >
                <svg className="ic">
                  <use href="#i-trash" />
                </svg>
              </button>
            </form>
          ))}
        </div>
      </div>
    </section>
  );
}
