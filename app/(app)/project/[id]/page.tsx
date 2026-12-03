export const dynamic = 'force-dynamic';

import Link from 'next/link';
import { notFound } from 'next/navigation';
import type { CSSProperties } from 'react';
import { prisma } from '@/lib/db';
import { requireUser } from '@/lib/auth';
import { can } from '@/lib/perms';
import { money, dateRu, dueTone, whenLabel, fmtSize, todayIso, plural } from '@/lib/format';
import { StatusChip, PrioChip, Avatar, payState } from '@/lib/ui';
import ProjectTabs, { type TabKey } from './tabs';
import StageStatus from './stage-status';
import EditProjectModal from './edit-project-modal';
import NewStageModal from './new-stage-modal';
import NewTaskModal from '@/components/new-task-modal';
import DownloadFile from '@/components/download-file';
import UploadFile from '@/components/upload-file';

// В макете у ссылок нет сброса цвета — гасим дефолтный синий инлайном
const A: CSSProperties = { color: 'inherit', textDecoration: 'none' };

const TAB_KEYS: TabKey[] = ['overview', 'stages', 'tasks', 'files', 'history'];

type HistoryRow = {
  id: string;
  text: string;
  createdAt: Date;
  user: { firstName: string; lastName: string; avatar: string };
};

/** Date → «ДД.ММ.ГГГГ» (dateRu работает только со строками YYYY-MM-DD) */
function dateOf(d: Date): string {
  const pad = (x: number) => String(x).padStart(2, '0');
  return `${pad(d.getDate())}.${pad(d.getMonth() + 1)}.${d.getFullYear()}`;
}

function badgeCls(name: string): string {
  const ext = (name.split('.').pop() || '').toLowerCase();
  if (ext === 'pdf') return 'type-pdf';
  if (ext === 'xls' || ext === 'xlsx' || ext === 'csv') return 'type-xls';
  if (['png', 'jpg', 'jpeg', 'gif', 'webp'].includes(ext)) return 'type-img';
  if (ext === 'zip' || ext === 'rar' || ext === '7z') return 'type-zip';
  if (ext === 'fig') return 'type-fig';
  return 'type-doc';
}

function ActRow({ h, timeZone }: { h: HistoryRow; timeZone: string }) {
  return (
    <div className="act">
      <Avatar user={h.user} cls="xs" />
      <p>
        <b>
          {h.user.firstName} {h.user.lastName}
        </b>
        {': '}
        {h.text}
      </p>
      <time>{whenLabel(h.createdAt, timeZone)}</time>
    </div>
  );
}

export default async function Page({
  params,
  searchParams,
}: {
  params: Promise<{ id: string }>;
  searchParams: Promise<{ tab?: string }>;
}) {
  const { id } = await params;
  const { tab } = await searchParams;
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

  const project = await prisma.project.findUnique({
    where: { id },
    include: {
      client: true,
      owner: true,
      members: { include: { user: true } },
      stages: {
        orderBy: { position: 'asc' },
        include: {
          responsible: true,
          payments: { where: { deleted: false }, select: { amount: true } },
        },
      },
      tasks: {
        include: {
          assignee: true,
          stage: true,
          participants: { include: { user: true } },
        },
      },
    },
  });
  if (!project || project.deleted) notFound();

  const [history, fileLinks, clients, users] = await Promise.all([
    prisma.historyEntry.findMany({
      where: { entityType: 'project', entityId: project.id },
      include: { user: true },
      orderBy: { createdAt: 'desc' },
    }),
    prisma.fileLink.findMany({
      where: { entityType: 'project', entityId: project.id },
      include: { file: { include: { uploader: true } } },
      orderBy: { createdAt: 'desc' },
    }),
    prisma.client.findMany({
      where: { archived: false },
      orderBy: { name: 'asc' },
      select: { id: true, name: true },
    }),
    prisma.user.findMany({
      where: { blocked: false },
      orderBy: [{ firstName: 'asc' }, { lastName: 'asc' }],
      select: { id: true, firstName: true, lastName: true },
    }),
  ]);

  // Нагрузка команды: активные и просроченные задачи по каждому участнику
  const memberIds = project.members.map((m) => m.userId);
  const [loadRows, lateRows] = await Promise.all([
    prisma.task.groupBy({
      by: ['assigneeId'],
      where: {
        assigneeId: { in: memberIds },
        parentId: null,
        status: { in: ['В работе', 'На проверке'] },
      },
      _count: { _all: true },
    }),
    prisma.task.groupBy({
      by: ['assigneeId'],
      where: {
        assigneeId: { in: memberIds },
        parentId: null,
        status: { not: 'Выполнено' },
        due: { lt: todayIso() },
      },
      _count: { _all: true },
    }),
  ]);
  const loadMap = new Map(loadRows.map((r) => [r.assigneeId, r._count._all]));
  const lateMap = new Map(lateRows.map((r) => [r.assigneeId, r._count._all]));

  const stages = project.stages;
  const paidOf = (s: (typeof stages)[number]) =>
    s.payments.reduce((a, p) => a + p.amount, 0);
  const cost = stages.reduce((a, s) => a + s.budget, 0);
  const paid = stages.reduce((a, s) => a + paidOf(s), 0);
  const over = stages.reduce((a, s) => a + Math.max(0, paidOf(s) - s.budget), 0);
  const pct = canFinance
    ? cost
      ? Math.min(100, Math.round((paid / cost) * 100))
      : 0
    : stages.length
      ? Math.round((stages.filter((s) => s.status === 'Завершён').length / stages.length) * 100)
      : 0;
  const tasks = project.tasks.filter((t) => !t.parentId);
  const activeTab = (TAB_KEYS.includes(tab as TabKey) ? tab : 'overview') as TabKey;
  const canEdit = can(user, 'projects.edit');
  const canCreateTask = can(user, 'tasks.create');
  const canUpload = can(user, 'files.upload');
  const ownerOptions = users.map((u) => ({
    id: u.id,
    name: `${u.firstName} ${u.lastName}`,
  }));
  const taskUsers = ownerOptions;
  const taskProjects = [
    {
      id: project.id,
      name: project.name,
      stages: project.stages.map((s) => ({ id: s.id, name: s.name })),
    },
  ];

  return (
    <section className="screen is-active">
      <Link href="/projects" className="back-link" style={A}>
        <svg className="ic">
          <use href="#i-chevron-left" />
        </svg>
        Все проекты
      </Link>

      <div className="proj-head">
        <div className="proj-title">
          <div className="proj-title-row">
            <h1>{project.name}</h1>
            <StatusChip label={project.status} />
          </div>
          <p className="proj-sub">
            {project.client.name} · ответственный {project.owner.firstName}{' '}
            {project.owner.lastName} · до {dateRu(project.due)}
          </p>
        </div>
        <div className="proj-actions">
          {canEdit && (
            <EditProjectModal
              project={{
                id: project.id,
                name: project.name,
                clientId: project.clientId,
                ownerId: project.ownerId,
                status: project.status,
                start: project.start,
                due: project.due,
                description: project.description,
                note: project.note,
              }}
              clients={clients}
              owners={ownerOptions}
            />
          )}
          {canCreateTask && (
            <NewTaskModal
              projects={taskProjects}
              users={taskUsers}
              currentUserId={user.id}
              defaultProjectId={project.id}
              buttonClassName="btn primary"
              buttonLabel="Задача"
              returnTo={`/project/${project.id}?tab=tasks`}
            />
          )}
        </div>
      </div>

      <div className="meta-strip">
        <div className="meta-cell">
          <span>Заказчик</span>
          <b>{project.client.name}</b>
        </div>
        <div className="meta-cell">
          <span>Сроки</span>
          <b>
            {dateRu(project.start)} — {dateRu(project.due)}
          </b>
        </div>
        {canFinance && (
          <>
            <div className="meta-cell">
              <span>Стоимость</span>
              <b className="money">{money(cost)}</b>
            </div>
            <div className="meta-cell">
              <span>Оплачено</span>
              <b className="money">{money(paid)}</b>
            </div>
          </>
        )}
        <div className="meta-cell">
          <span>Прогресс</span>
          <b>{pct}%</b>
        </div>
        <div className="meta-cell">
          <span>Команда</span>
          <b>
            {project.members.length}{' '}
            {plural(project.members.length, ['человек', 'человека', 'человек'])}
          </b>
        </div>
      </div>

      <ProjectTabs
        id={project.id}
        tab={activeTab}
        counts={{
          stages: stages.length,
          tasks: tasks.length,
          files: fileLinks.length,
          history: history.length,
        }}
      />

      {activeTab === 'overview' && (
        <div className="ov-grid">
          <div className="ov-main">
            <section className="card">
              <div className="card-head">
                <div>
                  <h2>Описание проекта</h2>
                </div>
              </div>
              <div className="card-body">
                <p className="desc-text">{project.description}</p>
              </div>
            </section>
            <section className="card">
              <div className="card-head">
                <div>
                  <h2>Этапы</h2>
                  <p>Статус, ответственный и оплата</p>
                </div>
                <Link
                  href={`/project/${project.id}?tab=stages`}
                  className="link"
                  style={{ textDecoration: 'none' }}
                >
                  Все этапы{' '}
                  <svg className="ic">
                    <use href="#i-arrow-right" />
                  </svg>
                </Link>
              </div>
              <div>
                {stages.map((s) => {
                  const ps = payState(paidOf(s), s.budget);
                  return (
                    <div className="stage-row" key={s.id}>
                      <StatusChip label={s.status} />
                      <span className="stage-row-body">
                        <b>{s.name}</b>
                        <span>
                          {s.responsible
                            ? `${s.responsible.firstName} ${s.responsible.lastName}`
                            : '—'}{' '}
                          · до {dateRu(s.due)}
                        </span>
                      </span>
                      {canFinance && <span className={`pay ${ps.cls}`}>{ps.label}</span>}
                      {canFinance && <span className="money">{money(s.budget)}</span>}
                    </div>
                  );
                })}
              </div>
            </section>
          </div>
          <aside className="ov-side">
            <section className="card">
              <div className="card-head">
                <div>
                  <h2>Команда</h2>
                </div>
              </div>
              <div className="team-mini">
                {project.members.map((m) => {
                  const active = loadMap.get(m.userId) || 0;
                  const late = lateMap.get(m.userId) || 0;
                  const loadPct = Math.round((active / m.user.loadLimit) * 100);
                  return (
                    <button type="button" className="team-row" key={m.userId}>
                      <Avatar user={m.user} cls="xs" />
                      <span className="team-body">
                        <span className="team-name">
                          {m.user.firstName} {m.user.lastName}
                          <span>{m.user.position || 'Сотрудник'}</span>
                        </span>
                        <span className="bar">
                          <i style={{ width: `${loadPct}%` }} />
                        </span>
                      </span>
                      <span className="team-count">
                        <b>{active}</b>/{m.user.loadLimit}
                        {late > 0 && (
                          <span className="late-dot" title={`Просрочено: ${late}`}>
                            {late}
                          </span>
                        )}
                      </span>
                    </button>
                  );
                })}
              </div>
            </section>
            {canFinance && (
            <section className="card finance-card">
              <div className="card-head">
                <h2>Финансы</h2>
                <span className="perm">Право: просмотр</span>
              </div>
              <div className="fin-hero">
                <div>
                  <span className="fin-label">Оплачено</span>
                  <strong className="fin-big">{money(paid)}</strong>
                </div>
                <span className="fin-pct">{pct}%</span>
              </div>
              <div className="bar bar-lg">
                <i style={{ width: `${pct}%` }} />
              </div>
              <dl className="fin-rows">
                <div>
                  <dt>Стоимость проекта</dt>
                  <dd>{money(cost)}</dd>
                </div>
                <div>
                  <dt>Осталось получить</dt>
                  <dd>{money(Math.max(0, cost - Math.min(paid, cost)))}</dd>
                </div>
                <div>
                  <dt>Переплата</dt>
                  <dd className={over ? 'warn' : 'ok'}>{over ? money(over) : 'Нет'}</dd>
                </div>
              </dl>
            </section>
            )}
            <section className="card">
              <div className="card-head">
                <div>
                  <h2>Последние изменения</h2>
                </div>
              </div>
              <div className="activity">
                {history.slice(0, 3).map((h) => (
                  <ActRow key={h.id} h={h} timeZone={user.timezone} />
                ))}
              </div>
            </section>
          </aside>
        </div>
      )}

      {activeTab === 'stages' && (
        <>
          <div className="toolbar">
            <span className="small">
              {stages.length} {stages.length === 1 ? 'этап' : 'этапов'} · бюджет и оплата по этапам
            </span>
            {canEdit && (
              <NewStageModal projectId={project.id} users={ownerOptions} />
            )}
          </div>
          <div className="stage-grid">
          {stages.map((s) => {
            const sp = paidOf(s);
            const ps = payState(sp, s.budget);
            const stagePct = s.budget ? Math.min(100, Math.round((sp / s.budget) * 100)) : 0;
            return (
              <article className="stage-card" key={s.id}>
                <div className="stage-top">
                  <StatusChip label={s.status} />
                  <span className={`pay ${ps.cls}`}>{ps.label}</span>
                </div>
                <h3>{s.name}</h3>
                {s.responsible && (
                  <div className="stage-owner">
                    <Avatar user={s.responsible} cls="xs" />
                    <span>
                      {s.responsible.firstName} {s.responsible.lastName}
                    </span>
                  </div>
                )}
                <div className="stage-nums">
                  <div>
                    <span>Срок</span>
                    <b>{dateRu(s.due)}</b>
                  </div>
                  {canFinance && (
                    <div>
                      <span>Бюджет</span>
                      <b className="money">{money(s.budget)}</b>
                    </div>
                  )}
                  {canFinance && (
                    <div>
                      <span>Оплачено</span>
                      <b className="money">{money(sp)}</b>
                    </div>
                  )}
                </div>
                {canFinance && (
                  <div className={`bar bar-pay ${ps.cls}`}>
                    <i style={{ width: `${stagePct}%` }} />
                  </div>
                )}
                {canEdit && <StageStatus stageId={s.id} status={s.status} />}
              </article>
            );
          })}
          </div>
        </>
      )}

      {activeTab === 'tasks' && (
        <>
          <div className="toolbar">
            <span className="small">
              {tasks.length} {tasks.length === 1 ? 'задача' : 'задач'} в проекте
            </span>
            {canCreateTask && (
              <NewTaskModal
                projects={taskProjects}
                users={taskUsers}
                currentUserId={user.id}
                defaultProjectId={project.id}
                buttonClassName="btn primary sm"
                buttonLabel="Новая задача"
                returnTo={`/project/${project.id}?tab=tasks`}
              />
            )}
          </div>
          {tasks.length ? (
          <div className="tbl-card">
            <div className="tbl-scroll">
              <table className="tbl tbl-tasks">
                <thead>
                  <tr>
                    <th className="sortable c-title">
                      Задача <span className="sort-ic" />
                    </th>
                    <th className="sortable c-status">
                      Статус <span className="sort-ic" />
                    </th>
                    <th className="sortable c-prio">
                      Приоритет <span className="sort-ic" />
                    </th>
                    <th className="sortable c-owner">
                      Ответственный <span className="sort-ic" />
                    </th>
                    <th className="c-part">Наблюдатели</th>
                    <th className="c-proj">Проект</th>
                    <th className="c-stage">Этап</th>
                    <th className="c-created">Создана</th>
                    <th className="sortable c-due" style={{ textAlign: 'right' }}>
                      Дедлайн <span className="sort-ic" />
                    </th>
                  </tr>
                </thead>
                <tbody>
                  {tasks.map((t) => (
                    <tr key={t.id}>
                      <td className="c-title cell-title">
                        <Link href={`/tasks?task=${t.id}`} style={A}>
                          <b>{t.title}</b>
                          <span>
                            {project.name} · {t.stage ? t.stage.name : 'Без этапа'} ·{' '}
                            {t.priority}
                          </span>
                        </Link>
                      </td>
                      <td className="c-status">
                        <StatusChip label={t.status} />
                      </td>
                      <td className="c-prio">
                        <PrioChip label={t.priority} />
                      </td>
                      <td className="c-owner">
                        <span style={{ display: 'inline-flex', alignItems: 'center', gap: 6 }}>
                          {t.assignee && <Avatar user={t.assignee} cls="xs" />}
                          {t.assignee
                            ? `${t.assignee.firstName} ${t.assignee.lastName}`
                            : '—'}
                        </span>
                      </td>
                      <td className="c-part cell-team">
                        {t.participants.length ? (
                          <span className="avatars">
                            {t.participants.slice(0, 3).map((p) => (
                              <Avatar key={p.userId} user={p.user} cls="xs" />
                            ))}
                          </span>
                        ) : (
                          <span className="small">—</span>
                        )}
                      </td>
                      <td className="c-proj">{project.name}</td>
                      <td className="c-stage">{t.stage ? t.stage.name : '—'}</td>
                      <td className="c-created">{whenLabel(t.createdAt, user.timezone)}</td>
                      <td className="c-due">
                        <span className={`due ${dueTone(t.due)}`}>
                          {dateRu(t.due)}
                          {dueTone(t.due) === 'is-late' && (
                            <svg className="ic late-ic" aria-label="Просрочено">
                              <use href="#i-alert" />
                            </svg>
                          )}
                        </span>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>
        ) : (
          <div className="empty">
            <span className="empty-ic">
              <svg className="ic">
                <use href="#i-check-square" />
              </svg>
            </span>
            <h3>Задач пока нет</h3>
            <p>Создайте первую задачу в этом проекте — она появится в колонке «К выполнению».</p>
          </div>
          )}
        </>
      )}

      {activeTab === 'files' && (
        <>
          <div className="toolbar">
            <span className="small">
              {fileLinks.length} {fileLinks.length === 1 ? 'файл' : 'файлов'} в проекте
            </span>
            {canUpload && (
              <UploadFile
                projects={[{ id: project.id, name: project.name }]}
                defaultProjectId={project.id}
                className="btn primary sm"
              />
            )}
          </div>
          {fileLinks.length ? (
          <div className="tbl-card">
            <div className="tbl-scroll">
              <table className="tbl tbl-files">
                <thead>
                  <tr>
                    <th>Файл</th>
                    <th>Проект</th>
                    <th>Загрузил</th>
                    <th>Дата</th>
                    <th></th>
                  </tr>
                </thead>
                <tbody>
                  {fileLinks.map((l) => {
                    const ext = (l.file.name.split('.').pop() || '').toUpperCase();
                    return (
                      <tr key={l.id}>
                        <td>
                          <span className="file-name">
                            <span className={`type-badge ${badgeCls(l.file.name)}`}>{ext}</span>
                            <span>
                              <b>{l.file.name}</b>
                              <span>
                                {fmtSize(l.file.size)} · {dateOf(l.file.createdAt)}
                              </span>
                            </span>
                          </span>
                        </td>
                        <td>{project.name}</td>
                        <td className="cell-team">
                          <span style={{ display: 'inline-flex', alignItems: 'center', gap: 6 }}>
                            <Avatar user={l.file.uploader} cls="xs" />
                            {l.file.uploader.firstName}
                          </span>
                        </td>
                        <td style={{ whiteSpace: 'nowrap' }}>{dateOf(l.file.createdAt)}</td>
                        <td style={{ textAlign: 'right' }}>
                          <DownloadFile
                            fileId={l.file.id}
                            fileName={l.file.name}
                            className="icon-btn"
                            style={{ width: 28, height: 28 }}
                            ariaLabel="Скачать"
                            title="Скачать"
                          >
                            <svg className="ic">
                              <use href="#i-download" />
                            </svg>
                          </DownloadFile>
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
          </div>
        ) : (
          <div className="empty">
            <span className="empty-ic">
              <svg className="ic">
                <use href="#i-file" />
              </svg>
            </span>
            <h3>Файлов пока нет</h3>
            <p>Загрузите бриф, макеты или документы — они будут доступны всей команде.</p>
          </div>
          )}
        </>
      )}

      {activeTab === 'history' && (
        <section className="card">
          {history.length ? (
            <div className="activity" style={{ padding: '6px 16px 12px' }}>
              {history.map((h) => (
                <ActRow key={h.id} h={h} timeZone={user.timezone} />
              ))}
            </div>
          ) : (
            <div className="empty">
              <span className="empty-ic">
                <svg className="ic">
                  <use href="#i-history" />
                </svg>
              </span>
              <h3>История пуста</h3>
              <p>Здесь появятся изменения проекта и действия команды.</p>
            </div>
          )}
        </section>
      )}
    </section>
  );
}
