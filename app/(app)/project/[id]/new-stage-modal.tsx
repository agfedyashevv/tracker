'use client';

import { useEffect, useState, useActionState } from 'react';
import { createStage } from '@/lib/actions/projects';
import DateField from '@/components/date-field';
import MoneyInput from '@/components/money-input';

type Option = { id: string; name: string };

/** Новый этап проекта: название, бюджет, сроки и ответственный */
export default function NewStageModal({
  projectId,
  users,
}: {
  projectId: string;
  users: Option[];
}) {
  const [open, setOpen] = useState(false);
  const [error, formAction, pending] = useActionState(createStage, null);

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
      <button type="button" className="btn primary sm" onClick={() => setOpen(true)}>
        <svg className="ic">
          <use href="#i-plus" />
        </svg>
        Новый этап
      </button>

      {open && (
        <div className="modal-wrap is-open" aria-hidden={false}>
          <div className="modal-backdrop" onClick={() => setOpen(false)} />
          <div className="modal" role="dialog" aria-modal="true" aria-labelledby="nsTitle">
            <div className="modal-head">
              <h2 id="nsTitle">Новый этап</h2>
              <p>Этап — оплачиваемая часть проекта со своим бюджетом и сроком</p>
            </div>
            <form action={formAction}>
              <input type="hidden" name="projectId" value={projectId} />
              <div className="modal-body">
                <div className="form-grid">
                  <div className="field full">
                    <label>
                      Название <span className="req">*</span>
                    </label>
                    <input
                      className="input"
                      name="name"
                      placeholder="Например, Дизайн"
                      required
                      autoFocus
                    />
                  </div>
                  <div className="field">
                    <label>Статус</label>
                    <select className="select" name="status" defaultValue="Новый">
                      {['Новый', 'В работе', 'На проверке', 'Завершён'].map((s) => (
                        <option key={s}>{s}</option>
                      ))}
                    </select>
                  </div>
                  <div className="field">
                    <label>Ответственный</label>
                    <select className="select" name="responsibleId" defaultValue="">
                      <option value="">— не назначен</option>
                      {users.map((u) => (
                        <option key={u.id} value={u.id}>
                          {u.name}
                        </option>
                      ))}
                    </select>
                  </div>
                  <div className="field">
                    <label>Стоимость, ₽</label>
                    <MoneyInput name="budget" defaultValue={0} />
                  </div>
                  <div className="field">
                    <label>Срок</label>
                    <DateField name="due" />
                  </div>
                  <div className="field">
                    <label>Дата начала</label>
                    <DateField name="start" />
                  </div>
                  <div className="field full">
                    <label>Описание</label>
                    <textarea className="textarea" name="description" rows={3} />
                  </div>
                  <div className="field full">
                    <label>Комментарий</label>
                    <textarea className="textarea" name="comment" rows={2} />
                  </div>
                </div>
                {error && <span className="field-error">{error}</span>}
              </div>
              <div className="modal-foot">
                <button type="button" className="btn ghost" onClick={() => setOpen(false)}>
                  Отмена
                </button>
                <button type="submit" className="btn primary" disabled={pending}>
                  {pending ? 'Создаём…' : 'Создать этап'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </>
  );
}
