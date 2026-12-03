'use client';

// Кнопка «Добавить платёж» и модалка регистрации поступления.
// Этапы подставляются динамически — по выбранному проекту.
import { useEffect, useRef, useState, useActionState } from 'react';
import { createPayment } from '@/lib/actions/finance';
import DateField from '@/components/date-field';
import MoneyInput from '@/components/money-input';
import { todayIso } from '@/lib/format';

type StageOpt = { id: string; name: string };
type ProjectOpt = { id: string; name: string; stages: StageOpt[] };
type State = { ok?: boolean; error?: string } | null;

export default function NewPayment({ projects }: { projects: ProjectOpt[] }) {
  const [open, setOpen] = useState(false);
  const [projectId, setProjectId] = useState(projects[0]?.id ?? '');
  const [state, formAction, pending] = useActionState<State, FormData>(createPayment, null);
  const firstField = useRef<HTMLInputElement | null>(null);

  const stages = projects.find((p) => p.id === projectId)?.stages ?? [];

  useEffect(() => {
    if (state?.ok) setOpen(false);
  }, [state]);

  useEffect(() => {
    if (open) firstField.current?.focus();
  }, [open]);

  if (projects.length === 0) return null;

  return (
    <>
      <button type="button" className="btn primary push" onClick={() => setOpen(true)}>
        <svg className="ic">
          <use href="#i-plus" />
        </svg>
        Добавить платёж
      </button>

      {open && (
        <div className="modal-wrap is-open" aria-hidden={false}>
          <div className="modal-backdrop" onClick={() => setOpen(false)} />
          <div className="modal" role="dialog" aria-modal="true" aria-labelledby="payModalTitle">
            <div className="modal-head">
              <h2 id="payModalTitle">Новый платёж</h2>
              <p>Сумма сразу попадёт в оплату выбранного этапа</p>
            </div>
            <form action={formAction}>
              <div className="modal-body">
                {state?.error && <p className="field-error">{state.error}</p>}
                <div className="form-grid">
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
                    {stages.length > 0 ? (
                      <select
                        key={projectId}
                        className="select"
                        name="stageId"
                        defaultValue={stages[0].id}
                      >
                        {stages.map((s) => (
                          <option key={s.id} value={s.id}>
                            {s.name}
                          </option>
                        ))}
                      </select>
                    ) : (
                      <select className="select" name="stageId" disabled>
                        <option>Нет этапов</option>
                      </select>
                    )}
                  </div>
                  <div className="field">
                    <label>
                      Сумма, ₽ <span className="req">*</span>
                    </label>
                    <MoneyInput name="amount" inputRef={firstField} required />
                  </div>
                  <div className="field">
                    <label>Дата</label>
                    <DateField name="date" defaultValue={todayIso()} required />
                  </div>
                  <div className="field">
                    <label>Комментарий / счёт</label>
                    <input
                      className="input"
                      name="comment"
                      placeholder="№105"
                      defaultValue=""
                    />
                  </div>
                </div>
              </div>
              <div className="modal-foot">
                <button type="button" className="btn ghost" onClick={() => setOpen(false)}>
                  Отмена
                </button>
                <button type="submit" className="btn primary" disabled={pending}>
                  Добавить платёж
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </>
  );
}
