'use client';

import { useState, useTransition } from 'react';
import { setStageStatus } from '@/lib/actions/projects';

const STATUSES = ['Новый', 'В работе', 'На проверке', 'Завершён'];

/** Смена статуса этапа прямо в карточке: select отправляет server action */
export default function StageStatus({ stageId, status }: { stageId: string; status: string }) {
  const [value, setValue] = useState(status);
  const [pending, startTransition] = useTransition();

  return (
    <select
      className="select"
      aria-label="Статус этапа"
      value={value}
      disabled={pending}
      onChange={(e) => {
        const next = e.target.value;
        setValue(next);
        const fd = new FormData();
        fd.set('stageId', stageId);
        fd.set('status', next);
        startTransition(() => {
          setStageStatus(fd);
        });
      }}
    >
      {STATUSES.map((s) => (
        <option key={s} value={s}>
          {s}
        </option>
      ))}
    </select>
  );
}
