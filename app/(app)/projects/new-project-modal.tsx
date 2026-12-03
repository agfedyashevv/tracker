'use client';

import { useEffect, useState, useActionState } from 'react';
import { createProject } from '@/lib/actions/projects';
import DateField from '@/components/date-field';
import MoneyInput from '@/components/money-input';

type Option = { id: string; name: string };

/** Кнопка «Новый проект» + модалка создания (строки 2642–2679 макета) */
export default function NewProjectModal({
  clients,
  owners,
  currentUserId,
}: {
  clients: Option[];
  owners: Option[];
  currentUserId: string;
}) {
  const [open, setOpen] = useState(false);
  const [error, formAction, pending] = useActionState(createProject, null);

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
      <button type="button" className="btn primary push" onClick={() => setOpen(true)}>
        <svg className="ic">
          <use href="#i-plus" />
        </svg>
        Новый проект
      </button>

      {open && (
        <div className="modal-wrap is-open" aria-hidden={false}>
          <div className="modal-backdrop" onClick={() => setOpen(false)} />
          <div className="modal" role="dialog" aria-modal="true" aria-labelledby="npTitle">
            <div className="modal-head">
              <h2 id="npTitle">Новый проект</h2>
              <p>После создания добавим этапы и задачи</p>
            </div>
            <form action={formAction}>
              <div className="modal-body">
                <div className="form-grid">
                  <div className="field full">
                    <label>
                      Название <span className="req">*</span>
                    </label>
                    <input
                      className="input"
                      name="name"
                      placeholder="Например, Сайт клиники «Остров»"
                      required
                      autoFocus
                    />
                  </div>
                  <div className="field">
                    <label>Заказчик</label>
                    <select className="select" name="clientId" defaultValue={clients[0]?.id}>
                      {clients.map((c) => (
                        <option key={c.id} value={c.id}>
                          {c.name}
                        </option>
                      ))}
                    </select>
                  </div>
                  <div className="field">
                    <label>Ответственный</label>
                    <select className="select" name="ownerId" defaultValue="" required>
                      <option value="">— выберите ответственного —</option>
                      {owners.map((o) => (
                        <option key={o.id} value={o.id}>
                          {o.name}
                          {o.id === currentUserId ? ' (я)' : ''}
                        </option>
                      ))}
                    </select>
                  </div>
                  <div className="field">
                    <label>Стоимость, ₽</label>
                    <MoneyInput name="budget" defaultValue={300000} />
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
                      placeholder="Что входит в проект и как принимаем этапы"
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
                  {pending ? 'Создание…' : 'Создать проект'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </>
  );
}
