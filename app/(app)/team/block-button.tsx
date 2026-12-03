'use client';

import { setBlocked } from '@/lib/actions/team';

/** Блокировка и разблокировка сотрудника с подтверждением */
export default function BlockButton({
  userId,
  blocked,
  name,
}: {
  userId: string;
  blocked: boolean;
  name: string;
}) {
  return (
    <form
      action={setBlocked}
      onSubmit={(e) => {
        const text = blocked
          ? `Разблокировать ${name}? Сотрудник снова сможет войти.`
          : `Заблокировать ${name}? Вход станет невозможен, все активные сеансы завершатся.`;
        if (!window.confirm(text)) e.preventDefault();
      }}
    >
      <input type="hidden" name="userId" value={userId} />
      <input type="hidden" name="blocked" value={blocked ? '0' : '1'} />
      <button type="submit" className={blocked ? 'btn secondary sm' : 'btn danger sm'}>
        <svg className="ic">
          <use href={blocked ? '#i-check' : '#i-lock'} />
        </svg>
        {blocked ? 'Разблокировать' : 'Заблокировать'}
      </button>
    </form>
  );
}
