'use client';

import { useTransition } from 'react';
import { useRouter } from 'next/navigation';
import { deleteTask } from '@/lib/actions/tasks';

/** Удаление задачи с подтверждением (ТЗ 12: подтверждение удаления) */
export default function DeleteTaskButton({
  taskId,
  title,
}: {
  taskId: string;
  title: string;
}) {
  const router = useRouter();
  const [pending, startTransition] = useTransition();

  return (
    <button
      type="button"
      className="btn danger sm"
      disabled={pending}
      onClick={() => {
        const ok = window.confirm(
          `Удалить задачу «${title}»? Она исчезнет вместе с подзадачами и комментариями.`,
        );
        if (!ok) return;
        const fd = new FormData();
        fd.set('taskId', taskId);
        startTransition(async () => {
          await deleteTask(fd);
          router.push('/tasks');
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
