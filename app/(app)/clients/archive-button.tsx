'use client';

import { setClientArchived } from '@/lib/actions/clients';

/** Архив и восстановление заказчика (ТЗ 5.2) */
export default function ArchiveClientButton({
  clientId,
  archived,
  name,
}: {
  clientId: string;
  archived: boolean;
  name: string;
}) {
  return (
    <form
      action={setClientArchived}
      onSubmit={(e) => {
        const text = archived
          ? `Восстановить заказчика «${name}» из архива?`
          : `Отправить заказчика «${name}» в архив? Проекты и данные сохранятся.`;
        if (!window.confirm(text)) e.preventDefault();
      }}
    >
      <input type="hidden" name="clientId" value={clientId} />
      <input type="hidden" name="archived" value={archived ? '0' : '1'} />
      <button type="submit" className="btn ghost sm">
        <svg className="ic">
          <use href={archived ? '#i-refresh' : '#i-archive'} />
        </svg>
        {archived ? 'Восстановить' : 'В архив'}
      </button>
    </form>
  );
}
