'use client';

import { useEffect, useState, useActionState } from 'react';
import { updateProject } from '@/lib/actions/projects';
import DateField from '@/components/date-field';

type Option = { id: string; name: string };

export type EditableProject = {
  id: string;
  name: string;
  clientId: string;
  ownerId: string;
  status: string;
  start: string | null;
  due: string | null;
  description: string;
  note: string;
};

/** Редактирование карточки проекта (ТЗ 6.1) */
export default function EditProjectModal({
  project,
  clients,
  owners,
}: {
  project: EditableProject;
  clients: Option[];
  owners: Option[];
}) {
  const [open, setOpen] = useState(false);
  const [error, formAction, pending] = useActionState(updateProject, null);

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
      <button type="button" className="btn secondary" onClick={() => setOpen(true)}>
        <svg className="ic">
          <use href="#i-edit" />
        </svg>
        Редактировать
      </button>

      {open && (
        <div className="modal-wrap is-open" aria-hidden={false}>
          <div className="modal-backdrop" onClick={() => setOpen(false)} />
          <div className="modal" role="dialog" aria-modal="true" aria-labelledby="epTitle">
            <div className="modal-head">
              <h2 id="epTitle">Редактировать проект</h2>
              <p>Название, заказчик, сроки и описание</p>
            </div>
            <form action={formAction}>
              <input type="hidden" name="projectId" value={project.id} />
              <div className="modal-body">
                <div className="form-grid">
                  <div className="field full">
                    <label>
                      Название <span className="req">*</span>
                    </label>
                    <input className="input" name="name" defaultValue={project.name} required autoFocus />
                  </div>
                  <div className="field">
                    <label>Заказчик</label>
                    <select className="select" name="clientId" defaultValue={project.clientId}>
                      {clients.map((c) => (
                        <option key={c.id} value={c.id}>
                          {c.name}
                        </option>
                      ))}
                    </select>
                  </div>
                  <div className="field">
                    <label>Ответственный</label>
                    <select className="select" name="ownerId" defaultValue={project.ownerId}>
                      {owners.map((o) => (
                        <option key={o.id} value={o.id}>
                          {o.name}
                        </option>
                      ))}
                    </select>
                  </div>
                  <div className="field">
                    <label>Статус</label>
                    <select className="select" name="status" defaultValue={project.status}>
                      {['Новый', 'В работе', 'На паузе', 'Завершён', 'Отменён'].map((s) => (
                        <option key={s}>{s}</option>
                      ))}
                    </select>
                  </div>
                  <div className="field">
                    <label>Срок</label>
                    <DateField name="due" defaultValue={project.due} />
                  </div>
                  <div className="field">
                    <label>Дата начала</label>
                    <DateField name="start" defaultValue={project.start} />
                  </div>
                  <div className="field full">
                    <label>Описание</label>
                    <textarea
                      className="textarea"
                      name="description"
                      rows={4}
                      defaultValue={project.description}
                    />
                  </div>
                  <div className="field full">
                    <label>Внутренняя заметка</label>
                    <textarea className="textarea" name="note" rows={2} defaultValue={project.note} />
                  </div>
                </div>
                {error && <span className="field-error">{error}</span>}
              </div>
              <div className="modal-foot">
                <button type="button" className="btn ghost" onClick={() => setOpen(false)}>
                  Отмена
                </button>
                <button type="submit" className="btn primary" disabled={pending}>
                  {pending ? 'Сохраняем…' : 'Сохранить'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </>
  );
}
