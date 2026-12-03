'use client';

import { useEffect, useState, useActionState } from 'react';
import { createClient, updateClient } from '@/lib/actions/clients';
import DeleteClientButton from './delete-client';

type Client = {
  id: string;
  name: string;
  contactName: string;
  contactRole: string;
  phone: string;
  email: string;
  site: string;
  note: string;
};

/** Создание и редактирование заказчика в одной модалке */
export default function ClientModal({
  client,
  variant,
  buttonClassName,
  canDelete = false,
}: {
  client?: Client;
  variant: 'create' | 'edit';
  buttonClassName?: string;
  canDelete?: boolean;
}) {
  const isEdit = variant === 'edit' && !!client;
  const [open, setOpen] = useState(false);
  const [error, formAction, pending] = useActionState(createClient, null);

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
      <button
        type="button"
        className={buttonClassName ?? 'btn secondary sm'}
        onClick={() => setOpen(true)}
      >
        <svg className="ic">
          <use href={isEdit ? '#i-edit' : '#i-plus'} />
        </svg>
        {isEdit ? 'Редактировать' : 'Новый'}
      </button>

      {open && (
        <div className="modal-wrap is-open" aria-hidden={false}>
          <div className="modal-backdrop" onClick={() => setOpen(false)} />
          <div className="modal" role="dialog" aria-modal="true" aria-labelledby="clientModalTitle">
            <div className="modal-head">
              <h2 id="clientModalTitle">
                {isEdit ? 'Редактировать заказчика' : 'Новый заказчик'}
              </h2>
              <p>Карточка заказчика: контакты, сайт и комментарий по работе</p>
            </div>
            <form action={isEdit ? updateClient : formAction}>
              {isEdit && <input type="hidden" name="clientId" value={client.id} />}
              <div className="modal-body">
                <div className="form-grid">
                  <div className="field full">
                    <label>
                      Название <span className="req">*</span>
                    </label>
                    <input
                      className="input"
                      name="name"
                      defaultValue={client?.name}
                      placeholder="Компания или имя заказчика"
                      required
                      autoFocus
                    />
                  </div>
                  <div className="field">
                    <label>Контактное лицо</label>
                    <input className="input" name="contactName" defaultValue={client?.contactName} />
                  </div>
                  <div className="field">
                    <label>Должность</label>
                    <input className="input" name="contactRole" defaultValue={client?.contactRole} />
                  </div>
                  <div className="field">
                    <label>Телефон</label>
                    <input className="input" name="phone" defaultValue={client?.phone} />
                  </div>
                  <div className="field">
                    <label>Email</label>
                    <input className="input" type="email" name="email" defaultValue={client?.email} />
                  </div>
                  <div className="field full">
                    <label>Сайт или соцсети</label>
                    <input
                      className="input"
                      name="site"
                      defaultValue={client?.site}
                      placeholder="https://…"
                    />
                  </div>
                  <div className="field full">
                    <label>Комментарий</label>
                    <textarea className="textarea" name="note" rows={3} defaultValue={client?.note} />
                  </div>
                </div>
                {error && <span className="field-error">{error}</span>}
              </div>
              <div className="modal-foot">
                {isEdit && canDelete && client && (
                  <div style={{ marginRight: 'auto' }}>
                    <DeleteClientButton clientId={client.id} name={client.name} />
                  </div>
                )}
                <button type="button" className="btn ghost" onClick={() => setOpen(false)}>
                  Отмена
                </button>
                <button type="submit" className="btn primary" disabled={pending}>
                  {pending ? 'Сохраняем…' : isEdit ? 'Сохранить' : 'Создать заказчика'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </>
  );
}
