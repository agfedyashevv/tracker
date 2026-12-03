'use client';

import { useTransition } from 'react';
import { useRouter } from 'next/navigation';
import { toggleSubtask } from '@/lib/actions/tasks';

/** Чекбокс подзадачи: сразу сохраняет статус (ТЗ 8.6) */
export default function SubtaskToggle({
  subtaskId,
  done,
  canEdit,
  title,
}: {
  subtaskId: string;
  done: boolean;
  canEdit: boolean;
  title: string;
}) {
  const router = useRouter();
  const [pending, startTransition] = useTransition();

  return (
    <label className={`subtask${done ? ' is-done' : ''}`}>
      <span className="check">
        <input
          type="checkbox"
          checked={done}
          disabled={!canEdit || pending}
          onChange={(e) => {
            const next = e.target.checked;
            startTransition(async () => {
              await toggleSubtask(subtaskId, next);
              router.refresh();
            });
          }}
        />
      </span>
      <span className="st-text">{title}</span>
    </label>
  );
}
