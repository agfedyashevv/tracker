'use client';

import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { useTransition, useState } from 'react';
import { moveTask } from '@/lib/actions/tasks';
import { Avatars, PrioChip, StatusChip, COLS } from '@/lib/ui';
import { dateRu, dueTone } from '@/lib/format';

export type BoardTask = {
  id: string;
  title: string;
  status: string;
  priority: string;
  due: string | null;
  projectName: string;
  href: string;
  tags: string[];
  assignee: { firstName: string; lastName: string; avatar: string; photo: string | null } | null;
  participants: { firstName: string; lastName: string; avatar: string; photo: string | null }[];
  subDone: number;
  subTotal: number;
  comments: number;
};

/** Kanban из макета: колонки по статусам, перетаскивание меняет статус */
export default function TaskBoard({
  tasks,
  canEdit,
  selectedId,
}: {
  tasks: BoardTask[];
  canEdit: boolean;
  selectedId?: string | null;
}) {
  const router = useRouter();
  const [, startTransition] = useTransition();
  const [over, setOver] = useState<string | null>(null);

  function onDrop(e: React.DragEvent, status: string) {
    e.preventDefault();
    setOver(null);
    if (!canEdit) return;
    const id = e.dataTransfer.getData('text/plain');
    if (!id) return;
    startTransition(async () => {
      await moveTask(id, status);
      router.refresh();
    });
  }

  return (
    <div className="kb">
      {COLS.map((col) => {
        const items = tasks.filter((t) => t.status === col.label);
        return (
          <section
            className="kb-col"
            key={col.key}
            onDragOver={(e) => {
              if (!canEdit) return;
              e.preventDefault();
              setOver(col.key);
            }}
            onDragLeave={() => setOver((v) => (v === col.key ? null : v))}
            onDrop={(e) => onDrop(e, col.label)}
            style={over === col.key ? { outline: '1.5px dashed var(--teal)', outlineOffset: -3 } : undefined}
          >
            <div className="kb-head">
              <StatusChip label={col.label} />
              <span className="kb-count">{items.length}</span>
            </div>
            <div className="kb-cards">
              {items.map((t) => {
                const tone = dueTone(t.due);
                const users = [
                  ...(t.assignee ? [t.assignee] : []),
                  ...t.participants,
                ];
                return (
                  <Link
                    key={t.id}
                    href={t.href}
                    className={`kb-card${t.id === selectedId ? ' is-selected' : ''}`}
                    draggable={canEdit}
                    onDragStart={(e) => {
                      e.dataTransfer.setData('text/plain', t.id);
                      e.dataTransfer.effectAllowed = 'move';
                    }}
                    style={{ textDecoration: 'none', color: 'inherit' }}
                  >
                    <span className="kb-top">
                      <PrioChip label={t.priority} />
                      {tone === 'is-late' && <span className="tag late">Просрочено</span>}
                      {tone === 'is-today' && <span className="tag warn">Сегодня</span>}
                    </span>
                    <p className="kb-title">{t.title}</p>
                    <span className="kb-proj">{t.projectName}</span>
                    {t.tags.length > 0 && (
                      <span className="kb-tags">
                        {t.tags.map((tag) => (
                          <span className="tag2" key={tag}>
                            {tag}
                          </span>
                        ))}
                      </span>
                    )}
                    <span className="kb-foot">
                      {t.subTotal > 0 && (
                        <span className="kbi">
                          <svg className="ic">
                            <use href="#i-check-square" />
                          </svg>
                          {t.subDone}/{t.subTotal}
                        </span>
                      )}
                      {t.comments > 0 && (
                        <span className="kbi">
                          <svg className="ic">
                            <use href="#i-message" />
                          </svg>
                          {t.comments}
                        </span>
                      )}
                      <Avatars users={users.map((u) => ({ ...u }))} />
                      <span className={`due ${tone}`}>{dateRu(t.due)}</span>
                    </span>
                  </Link>
                );
              })}
              {items.length === 0 && <div className="kb-empty">Нет задач</div>}
            </div>
          </section>
        );
      })}
    </div>
  );
}
