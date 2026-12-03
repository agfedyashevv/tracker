export const dynamic = 'force-dynamic';

import Link from 'next/link';
import type { CSSProperties } from 'react';
import { prisma } from '@/lib/db';
import { requireUser } from '@/lib/auth';
import { boldHtml, whenLabel } from '@/lib/format';
import { markRead, markAllRead } from '@/lib/actions/notifications';

const A: CSSProperties = { color: 'inherit', textDecoration: 'none' };

const FILTERS = [
  { key: 'all', label: 'Все' },
  { key: 'unread', label: 'Непрочитанные' },
  { key: 'tasks', label: 'Задачи' },
  { key: 'finance', label: 'Финансы' },
  { key: 'projects', label: 'Проекты' },
  { key: 'files', label: 'Файлы' },
  { key: 'system', label: 'Система' },
] as const;
type FilterKey = (typeof FILTERS)[number]['key'];

const TYPE_OF: Record<Exclude<FilterKey, 'all' | 'unread'>, string[]> = {
  tasks: ['task'],
  finance: ['finance'],
  projects: ['project'],
  files: ['file'],
  system: ['system'],
};

export default async function NotificationsPage({
  searchParams,
}: {
  searchParams: Promise<{ f?: string }>;
}) {
  const user = await requireUser();
  const sp = await searchParams;
  const f: FilterKey = FILTERS.some((x) => x.key === sp.f) ? (sp.f as FilterKey) : 'all';

  const items = await prisma.notification.findMany({
    where: { userId: user.id },
    orderBy: { createdAt: 'desc' },
  });

  const counts: Record<FilterKey, number> = {
    all: items.length,
    unread: items.filter((n) => !n.read).length,
    tasks: items.filter((n) => TYPE_OF.tasks.includes(n.type)).length,
    finance: items.filter((n) => TYPE_OF.finance.includes(n.type)).length,
    projects: items.filter((n) => TYPE_OF.projects.includes(n.type)).length,
    files: items.filter((n) => TYPE_OF.files.includes(n.type)).length,
    system: items.filter((n) => TYPE_OF.system.includes(n.type)).length,
  };

  const visible = items.filter((n) => {
    if (f === 'all') return true;
    if (f === 'unread') return !n.read;
    return TYPE_OF[f].includes(n.type);
  });

  const unread = counts.unread;

  return (
    <section className="screen is-active">
      <div className="toolbar">
        <div className="chips" style={{ marginLeft: 0 }}>
          {FILTERS.map((x) => (
            <Link
              key={x.key}
              href={x.key === 'all' ? '/notifications' : `/notifications?f=${x.key}`}
              className={`chip${f === x.key ? ' is-on' : ''}`}
              style={A}
            >
              {x.label} <b>{counts[x.key]}</b>
            </Link>
          ))}
        </div>
        <form action={markAllRead} className="push" style={{ marginLeft: 'auto' }}>
          <button type="submit" className="btn secondary" disabled={unread === 0}>
            <svg className="ic">
              <use href="#i-check" />
            </svg>
            Прочитать всё
          </button>
        </form>
      </div>

      <div className="card" style={{ overflow: 'hidden' }}>
        {visible.length === 0 ? (
          <div className="empty">
            <span className="empty-ic">
              <svg className="ic">
                <use href="#i-bell" />
              </svg>
            </span>
            <h3>{f === 'unread' ? 'Непрочитанных уведомлений нет' : 'Уведомлений пока нет'}</h3>
            <p>
              {f === 'unread'
                ? 'Всё прочитано. Новые события появятся здесь.'
                : 'Здесь появятся назначения, смены статусов, платежи и системные события.'}
            </p>
          </div>
        ) : (
          <div className="notif-list">
            {visible.map((n) => (
              <form action={markRead} key={n.id}>
                <input type="hidden" name="id" value={n.id} />
                <button
                  type="submit"
                  className={`notif${n.read ? '' : ' is-unread'}`}
                  style={{ width: '100%', textAlign: 'left' }}
                >
                  <span className={`notif-ic ni-${n.tone}`}>
                    <svg className="ic">
                      <use href={`#i-${n.icon}`} />
                    </svg>
                  </span>
                  <span>
                    {/* Текст хранится с безопасной разметкой <b>; всё остальное экранируется */}
                    <p dangerouslySetInnerHTML={{ __html: boldHtml(n.text) }} />
                    <span className="meta">
                      {n.meta || whenLabel(n.createdAt, user.timezone)}
                    </span>
                  </span>
                  <span>{!n.read && <span className="unread-dot" />}</span>
                </button>
              </form>
            ))}
          </div>
        )}
      </div>
    </section>
  );
}
