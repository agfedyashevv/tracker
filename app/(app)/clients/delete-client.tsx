'use client';

import { useTransition } from 'react';
import { useRouter } from 'next/navigation';
import { deleteClient } from '@/lib/actions/clients';

/** Полное удаление заказчика без проектов и платежей */
export default function DeleteClientButton({
  clientId,
  name,
}: {
  clientId: string;
  name: string;
}) {
  const router = useRouter();
  const [pending, startTransition] = useTransition();

  return (
    <button
      type="button"
      className="btn danger sm"
      disabled={pending}
      onClick={() => {
        if (
          !window.confirm(
            `Удалить заказчика «${name}» навсегда? Действие необратимо. Если у заказчика есть проекты, используйте «Архивировать».`,
          )
        ) {
          return;
        }
        const fd = new FormData();
        fd.set('clientId', clientId);
        startTransition(async () => {
          await deleteClient(fd);
          router.push('/clients');
        });
      }}
    >
      <svg className="ic">
        <use href="#i-trash" />
      </svg>
      Удалить
    </button>
  );
}
