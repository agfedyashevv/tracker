'use client';

// Кнопка «Загрузить файл» и модалка загрузки: выбор файла + проект.
import { useEffect, useRef, useState, useActionState } from 'react';
import { useRouter } from 'next/navigation';
import { uploadFile } from '@/lib/actions/files';

type ProjectOpt = { id: string; name: string };
type State = { ok?: boolean; error?: string } | null;

function humanSize(bytes: number): string {
  if (bytes > 1048576) return `${(bytes / 1048576).toFixed(1).replace('.', ',')} МБ`;
  return `${Math.max(1, Math.round(bytes / 1024))} КБ`;
}

export default function UploadFile({
  projects,
  className = 'btn primary push',
  label = 'Загрузить файл',
  icon = true,
  defaultProjectId,
}: {
  projects: ProjectOpt[];
  className?: string;
  label?: string;
  icon?: boolean;
  defaultProjectId?: string;
}) {
  const router = useRouter();
  const [open, setOpen] = useState(false);
  const [chosen, setChosen] = useState<{ name: string; size: number } | null>(null);
  const [state, formAction, pending] = useActionState<State, FormData>(uploadFile, null);
  const firstField = useRef<HTMLSelectElement | null>(null);

  useEffect(() => {
    if (state?.ok) {
      setOpen(false);
      setChosen(null);
      router.refresh();
    }
  }, [state]);

  useEffect(() => {
    if (open) firstField.current?.focus();
  }, [open]);

  if (projects.length === 0) return null;

  return (
    <>
      <button type="button" className={className} onClick={() => setOpen(true)}>
        {icon && (
          <svg className="ic">
            <use href="#i-plus" />
          </svg>
        )}
        {label}
      </button>

      {open && (
        <div className="modal-wrap is-open" aria-hidden={false}>
          <div className="modal-backdrop" onClick={() => setOpen(false)} />
          <div className="modal" role="dialog" aria-modal="true" aria-labelledby="upModalTitle">
            <div className="modal-head">
              <h2 id="upModalTitle">Загрузка файла</h2>
              <p>Файл будет доступен всей команде проекта</p>
            </div>
            <form action={formAction}>
              <div className="modal-body">
                {state?.error && <p className="field-error">{state.error}</p>}
                <label className="dropzone">
                  <input
                    type="file"
                    name="file"
                    hidden
                    onChange={(e) => {
                      const f = e.target.files?.[0];
                      setChosen(f ? { name: f.name, size: f.size } : null);
                    }}
                  />
                  <b>Выберите файл на диске</b>
                  <span>
                    {chosen
                      ? `${chosen.name} · ${humanSize(chosen.size)}`
                      : 'или перетащите сюда · до 50 МБ'}
                  </span>
                </label>
                <div className="form-grid">
                  <div className="field">
                    <label>Проект</label>
                    <select
                      ref={firstField}
                      className="select"
                      name="projectId"
                      defaultValue={defaultProjectId ?? projects[0].id}
                    >
                      {projects.map((p) => (
                        <option key={p.id} value={p.id}>
                          {p.name}
                        </option>
                      ))}
                    </select>
                  </div>
                </div>
              </div>
              <div className="modal-foot">
                <button type="button" className="btn ghost" onClick={() => setOpen(false)}>
                  Отмена
                </button>
                <button type="submit" className="btn primary" disabled={pending}>
                  Загрузить
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </>
  );
}
