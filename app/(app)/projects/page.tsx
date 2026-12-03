export const dynamic = 'force-dynamic';

import Link from 'next/link';
import type { CSSProperties } from 'react';
import { prisma } from '@/lib/db';
import { requireUser } from '@/lib/auth';
import { can } from '@/lib/perms';
import { money, dateRu } from '@/lib/format';
import { StatusChip, Avatar } from '@/lib/ui';
import NewProjectModal from './new-project-modal';

// В макете у ссылок нет сброса цвета — гасим дефолтный синий инлайном
const A: CSSProperties = { color: 'inherit', textDecoration: 'none' };

type SearchParams = Promise<{ view?: string; status?: string }>;

const FILTERS = [
  { key: 'all', label: 'Все', status: null },
  { key: 'work', label: 'В работе', status: 'В работе' },
  { key: 'pause', label: 'На паузе', status: 'На паузе' },
  { key: 'done', label: 'Завершён', status: 'Завершён' },
] as const;

export default async function Page({ searchParams }: { searchParams: SearchParams }) {
  const user = await requireUser();

  if (!can(user, 'projects.view')) {
    return (
      <section className="screen is-active">
        <div className="card">
          <div className="empty">
            <span className="empty-ic">
              <svg className="ic">
                <use href="#i-folder" />
              </svg>
            </span>
            <h3>Нет права просмотра проектов</h3>
            <p>Попросите администратора выдать право «Просмотр» в разделе «Команда».</p>
          </div>
        </div>
      </section>
    );
  }

  const canFinance = can(user, 'finance.view');
  const sp = await searchParams;
  const view = sp.view === 'table' ? 'table' : 'cards';
  const statusKey = FILTERS.some((f) => f.key === sp.status) ? (sp.status as string) : 'all';

  const [projects, clients, owners] = await Promise.all([
    prisma.project.findMany({
      where: { deleted: false },
      include: {
        client: true,
        members: { include: { user: true } },
        stages: {
          select: {
            status: true,
            budget: true,
            payments: { where: { deleted: false }, select: { amount: true } },
          },
        },
      },
      orderBy: { createdAt: 'desc' },
    }),
    prisma.client.findMany({ orderBy: { name: 'asc' }, select: { id: true, name: true } }),
    prisma.user.findMany({
      where: { blocked: false },
      orderBy: [{ firstName: 'asc' }, { lastName: 'asc' }],
      select: { id: true, firstName: true, lastName: true },
    }),
  ]);

  const activeFilter = FILTERS.find((f) => f.key === statusKey)!;
  const list = activeFilter.status
    ? projects.filter((p) => p.status === activeFilter.status)
    : projects;

  const total = projects.length;
  const active = projects.filter((p) => p.status !== 'Завершён').length;
  const counts: Record<string, number> = { all: total };
  for (const f of FILTERS) {
    if (f.status) counts[f.key] = projects.filter((p) => p.status === f.status).length;
  }

  const ownerOptions = owners.map((o) => ({ id: o.id, name: `${o.firstName} ${o.lastName}` }));
  const canCreate = can(user, 'projects.create');

  return (
    <section className="screen is-active">
      <div className="toolbar">
        <form className="seg" role="group" aria-label="Вид проектов" method="get">
          {statusKey !== 'all' && <input type="hidden" name="status" value={statusKey} />}
          <button type="submit" name="view" value="cards" aria-pressed={view === 'cards'}>
            <svg className="ic">
              <use href="#i-grid" />
            </svg>
            Карточки
          </button>
          <button type="submit" name="view" value="table" aria-pressed={view === 'table'}>
            <svg className="ic">
              <use href="#i-list" />
            </svg>
            Таблица
          </button>
        </form>
        <span className="small">
          {total} проектов · {active} активных
        </span>
        <div className="chips">
          {FILTERS.map((f) => (
            <Link
              key={f.key}
              href={`/projects?view=${view}${f.key === 'all' ? '' : `&status=${f.key}`}`}
              className={`chip${statusKey === f.key ? ' is-on' : ''}`}
              style={{ textDecoration: 'none' }}
            >
              {f.label} <b>{counts[f.key]}</b>
            </Link>
          ))}
        </div>
        {canCreate && (
          <NewProjectModal clients={clients} owners={ownerOptions} currentUserId={user.id} />
        )}
      </div>

      {list.length === 0 ? (
        <div className="card">
          <div className="empty">
            <span className="empty-ic">
              <svg className="ic">
                <use href="#i-folder" />
              </svg>
            </span>
            <h3>Проектов нет</h3>
            <p>В выбранной категории проектов пока нет.</p>
          </div>
        </div>
      ) : view === 'cards' ? (
        <div
          className="projects-row"
          style={{ gridTemplateColumns: 'repeat(auto-fill,minmax(230px,1fr))' }}
        >
          {list.map((p) => {
            const cost = p.stages.reduce((a, s) => a + s.budget, 0);
            const paid = p.stages.reduce(
              (a, s) => a + s.payments.reduce((b, pay) => b + pay.amount, 0),
              0,
            );
            const pct = canFinance
              ? cost
                ? Math.min(100, Math.round((paid / cost) * 100))
                : 0
              : p.stages.length
                ? Math.round(
                    (p.stages.filter((s) => s.status === 'Завершён').length / p.stages.length) * 100,
                  )
                : 0;
            return (
              <Link key={p.id} href={`/project/${p.id}`} className="project-card" style={A}>
                <span className="pc-top">
                  <StatusChip label={p.status} />
                  <span className="pc-client">{p.client.name}</span>
                </span>
                <h3>{p.name}</h3>
                <span className="bar">
                  <i style={{ width: `${pct}%` }} />
                </span>
                <span className="pc-meta">
                  <span>
                    <b>{pct}%</b> готово
                  </span>
                  <span>до {dateRu(p.due)}</span>
                </span>
                <span className="pc-foot">
                  {canFinance && <span className="money">{money(cost)}</span>}
                  <span className="avatars">
                    {p.members.slice(0, 3).map((m) => (
                      <Avatar key={m.userId} user={m.user} cls="" />
                    ))}
                  </span>
                </span>
              </Link>
            );
          })}
        </div>
      ) : (
        <div className="tbl-card">
          <div className="tbl-scroll">
            <table className="tbl tbl-projects">
              <thead>
                <tr>
                  <th className="c-pname">Проект</th>
                  <th className="c-client">Заказчик</th>
                  <th className="c-status">Статус</th>
                  <th className="c-team">Команда</th>
                  <th className="c-dates">Сроки</th>
                  <th className="c-prog">Прогресс</th>
                  {canFinance && (
                    <th className="c-sum" style={{ textAlign: 'right' }}>
                      Стоимость
                    </th>
                  )}
                </tr>
              </thead>
              <tbody>
                {list.map((p) => {
                  const cost = p.stages.reduce((a, s) => a + s.budget, 0);
                  const paid = p.stages.reduce(
                    (a, s) => a + s.payments.reduce((b, pay) => b + pay.amount, 0),
                    0,
                  );
                  const pct = canFinance
                    ? cost
                      ? Math.min(100, Math.round((paid / cost) * 100))
                      : 0
                    : p.stages.length
                      ? Math.round(
                          (p.stages.filter((s) => s.status === 'Завершён').length /
                            p.stages.length) *
                            100,
                        )
                      : 0;
                  return (
                    <tr key={p.id}>
                      <td className="c-pname cell-title">
                        <Link href={`/project/${p.id}`} style={A}>
                          <b>{p.name}</b>
                          <span>{p.description.slice(0, 64)}…</span>
                        </Link>
                      </td>
                      <td className="c-client">{p.client.name}</td>
                      <td className="c-status">
                        <StatusChip label={p.status} />
                      </td>
                      <td className="c-team cell-team">
                        <span className="avatars">
                          {p.members.slice(0, 3).map((m) => (
                            <Avatar key={m.userId} user={m.user} cls="xs" />
                          ))}
                        </span>
                      </td>
                      <td className="c-dates">
                        {dateRu(p.start)} — {dateRu(p.due)}
                      </td>
                      <td className="c-prog">
                        <span
                          className="bar"
                          style={{
                            width: 110,
                            display: 'inline-block',
                            verticalAlign: 'middle',
                            margin: '0 7px 0 0',
                          }}
                        >
                          <i style={{ width: `${pct}%` }} />
                        </span>
                        {pct}%
                      </td>
                      {canFinance && (
                        <td className="c-sum num" style={{ textAlign: 'right' }}>
                          {money(cost)}
                        </td>
                      )}
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        </div>
      )}
    </section>
  );
}
