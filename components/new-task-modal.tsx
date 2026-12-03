'use client';

import { useEffect, useState, useActionState } from 'react';
import { createTask } from '@/lib/actions/tasks';
import DateField from './date-field';

type ProjectOption = {
  id: string;
  name: string;
  stages: { id: string; name: string }[];
};

type UserOption = { id: string; name: string };

/** Кнопка «Новая задача» + модалка (по макету, строки 2603–2640) */
export default function NewTaskModal({
  projects,
  users,
  currentUserId,
  defaultProjectId,
  compact = false,
  buttonClassName,
  buttonLabel,
  returnTo,
}: {
  projects: ProjectOption[];
  users: UserOption[];
  currentUserId: string;
  defaultProjectId?: string;
  compact?: boolean;
  /** Классы кнопки-триггера; по умолчанию — основная кнопка */
  buttonClassName?: string;
  buttonLabel?: string;
  /** Куда вернуться после создания задачи (например, во вкладку проекта) */
  returnTo?: string;
}) {
  const first = projects.find((p) => p.id === defaultProjectId) ?? projects[0];
  const [open, setOpen] = useState(false);
  const [projectId, setProjectId] = useState(first?.id ?? '');
  const [error, formAction, pending] = useActionState(createTask, null);

  useEffect(() => {
    if (!open) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') setOpen(false);
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [open]);

  const stages = projects.find((p) => p.id === projectId)?.stages ?? [];

  return (
    <>
      <button
        type="button"
        className={buttonClassName ?? (compact ? 'kb-add' : 'btn primary push')}
        onClick={() => setOpen(true)}
        aria-label={compact ? 'Добавить задачу' : undefined}
      >
        <svg className="ic">
          <use href="#i-plus" />
        </svg>
        {!compact && (buttonLabel ?? 'Новая задача')}
      </button>

      {open && (
        <div className="modal-wrap is-open" aria-hidden={false}>
          <div className="modal-backdrop" onClick={() => setOpen(false)} />
          <div className="modal" role="dialog" aria-modal="true" aria-labelledby="ntTitle">
            <div className="modal-head">
              <h2 id="ntTitle">Новая задача</h2>
              <p>Задача появится в колонке «К выполнению»</p>
            </div>
            <form action={formAction}>
              {returnTo && <input type="hidden" name="returnTo" value={returnTo} />}
              <div className="modal-body">
                <div className="form-grid">
                  <div className="field full">
                    <label>
                      Название <span className="req">*</span>
                    </label>
                    <input
                      className="input"
                      name="title"
                      placeholder="Что нужно сделать"
                      required
                      autoFocus
                    />
                  </div>
                  <div className="field">
                    <label>Проект</label>
                    <select
                      className="select"
                      name="projectId"
                      value={projectId}
                      onChange={(e) => setProjectId(e.target.value)}
                    >
                      {projects.map((p) => (
                        <option key={p.id} value={p.id}>
                          {p.name}
                        </option>
                      ))}
                    </select>
                  </div>
                  <div className="field">
                    <label>Этап</label>
                    <select className="select" name="stageId" defaultValue="">
                      <option value="">Без этапа</option>
                      {stages.map((s) => (
                        <option key={s.id} value={s.id}>
                          {s.name}
                        </option>
                      ))}
                    </select>
                  </div>
                  <div className="field">
                    <label>Ответственный</label>
                    <select className="select" name="assigneeId" defaultValue={currentUserId}>
                      {users.map((u) => (
                        <option key={u.id} value={u.id}>
                          {u.name}
                          {u.id === currentUserId ? ' (я)' : ''}
                        </option>
                      ))}
                    </select>
                  </div>
                  <div className="field">
                    <label>Приоритет</label>
                    <select className="select" name="priority" defaultValue="Обычный">
                      <option>Срочный</option>
                      <option>Высокий</option>
                      <option>Обычный</option>
                      <option>Низкий</option>
                    </select>
                  </div>
                  <div className="field">
                    <label>Срок</label>
                    <DateField name="due" />
                  </div>
                  <div className="field full">
                    <label>Описание</label>
                    <textarea
                      className="textarea"
                      name="description"
                      placeholder="Контекст, ссылки, критерии готовности"
                    />
                  </div>
                </div>
                {error && <span className="field-error">{error}</span>}
              </div>
              <div className="modal-foot">
                <button type="button" className="btn ghost" onClick={() => setOpen(false)}>
                  Отмена
                </button>
                <button type="submit" className="btn primary" disabled={pending}>
                  {pending ? 'Создание…' : 'Создать задачу'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </>
  );
}
