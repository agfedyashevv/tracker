'use client';

import { useState, useTransition } from 'react';
import { addSubtask } from '@/lib/actions/tasks';

/** Добавление подзадачи без вложенной формы — можно держать внутри формы задачи */
export default function AddSubtask({ parentId }: { parentId: string }) {
  const [title, setTitle] = useState('');
  const [pending, startTransition] = useTransition();

  function add() {
    const value = title.trim();
    if (!value || pending) return;
    const fd = new FormData();
    fd.set('parentId', parentId);
    fd.set('title', value);
    startTransition(async () => {
      await addSubtask(fd);
      setTitle('');
    });
  }

  return (
    <div className="comment-form" style={{ marginTop: 6 }}>
      <input
        className="input"
        value={title}
        onChange={(e) => setTitle(e.target.value)}
        placeholder="Новая подзадача…"
        aria-label="Новая подзадача"
        onKeyDown={(e) => {
          if (e.key === 'Enter') {
            e.preventDefault();
            add();
          }
        }}
      />
      <button type="button" className="btn secondary sm" onClick={add} disabled={pending}>
        {pending ? 'Добавляем…' : 'Добавить'}
      </button>
    </div>
  );
}
