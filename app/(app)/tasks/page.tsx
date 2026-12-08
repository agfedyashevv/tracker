export const dynamic = 'force-dynamic';

import Link from 'next/link';
import type { CSSProperties } from 'react';
import { prisma } from '@/lib/db';
import { requireUser } from '@/lib/auth';
import { can, isViewer } from '@/lib/perms';
import { dateRu, dueTone, whenLabel } from '@/lib/format';
import { getTaskPrefs } from '@/lib/prefs';
import { Avatar, Avatars, PrioChip, StatusChip } from '@/lib/ui';
import NewTaskModal from '@/components/new-task-modal';
import TaskBoard, { type BoardTask } from './board';
import TaskFilters from './filters';
import TaskDrawer from './task-drawer';
import TasksPrefsSync from './tasks-prefs-sync';

const A: CSSProperties = { color: 'inherit', textDecoration: 'none' };

const SCOPES = [
  { key: 'mine', label: 'Мои' },
  { key: 'observing', label: 'Наблюдаю' },
  { key: 'done', label: 'Выполненные' },
] as const;
type Scope = (typeof SCOPES)[number]['key'] | 'all';

const SORTS = [
  { key: 'title', label: 'Задача', cls: 'c-title' },
  { key: 'status', label: 'Статус', cls: 'c-status' },
  { key: 'prio', label: 'Приоритет', cls: 'c-prio' },
  { key: 'owner', label: 'Ответственный', cls: 'c-owner' },
  { key: 'created', label: 'Создана', cls: 'c-created' },
  { key: 'due', label: 'Дедлайн', cls: 'c-due' },
] as const;
type SortKey = (typeof SORTS)[number]['key'];

const STATUS_ORDER: Record<string, number> = {
  'К выполнению': 0,
  'В работе': 1,
  'На проверке': 2,
  'Выполнено': 3,
};
const PRIO_ORDER: Record<string, number> = {
  'Срочный': 0,
  'Высокий': 1,
  'Обычный': 2,
  'Низкий': 3,
};

type SearchParams = {
  view?: string;
  scope?: string;
  project?: string;
  prio?: string;
  owner?: string;
  sort?: string;
  dir?: string;
  task?: string;
};

export default async function TasksPage({ searchParams }: { searchParams: Promise<SearchParams> }) {
  const user = await requireUser();

  if (!can(user, 'tasks.view')) {
    return (
      <section className="screen is-active">
        <div className="card">
          <div className="empty">
            <span className="empty-ic">
              <svg className="ic">
                <use href="#i-check-square" />
              </svg>
            </span>
            <h3>Нет права просмотра задач</h3>
            <p>Попросите администратора выдать право «Просмотр» в разделе «Команда».</p>
          </div>
        </div>
      </section>
    );
  }

  const sp = await searchParams;
  const PREF_KEYS = ['view', 'scope', 'project', 'prio', 'owner', 'sort', 'dir'] as const;
  const hasPrefParams = PREF_KEYS.some((k) => sp[k] !== undefined);
  // Открыли конкретную задачу без фильтров (из уведомления или поиска):
  // сохраняем фильтры и добавляем только эту задачу в видимый список.
  const focusTaskId = !hasPrefParams && sp.task ? sp.task : null;
  const prefs = await getTaskPrefs(user.id);

  const view = sp.view === 'list' ? 'list' : sp.view === 'board' ? 'board' : prefs.view;
  const scope: Scope =
    sp.scope === 'all' || SCOPES.some((s) => s.key === sp.scope)
      ? (sp.scope as Scope)
      : hasPrefParams
        ? 'mine'
        : prefs.scope;
  const sort: SortKey = SORTS.some((s) => s.key === sp.sort)
    ? (sp.sort as SortKey)
    : hasPrefParams
      ? 'due'
      : prefs.sort;
  const dir =
    sp.dir === 'desc' ? -1 : sp.dir === 'asc' ? 1 : hasPrefParams ? 1 : prefs.dir === 'desc' ? -1 : 1;

  const [projects, users, tags, tasks] = await Promise.all([
    prisma.project.findMany({
      where: { deleted: false, archived: false },
      orderBy: { createdAt: 'asc' },
      select: {
        id: true,
        name: true,
        stages: { orderBy: { position: 'asc' }, select: { id: true, name: true } },
      },
    }),
    prisma.user.findMany({
      where: { blocked: false },
      orderBy: [{ firstName: 'asc' }, { lastName: 'asc' }],
      select: { id: true, firstName: true, lastName: true, avatar: true, photo: true, position: true },
    }),
    prisma.tag.findMany({ orderBy: { name: 'asc' }, select: { id: true, name: true, color: true } }),
    prisma.task.findMany({
      where: { parentId: null },
      include: {
        project: { select: { id: true, name: true } },
        stage: { select: { name: true } },
        // createdAt входит в модель Task автоматически
        assignee: { select: { firstName: true, lastName: true, avatar: true, photo: true } },
        participants: { include: { user: { select: { firstName: true, lastName: true, avatar: true, photo: true } } } },
        tags: { include: { tag: { select: { name: true } } } },
        subtasks: { select: { id: true, status: true } },
        _count: { select: { comments: true } },
      },
      orderBy: [{ position: 'asc' }, { createdAt: 'asc' }],
    }),
  ]);

  const savedProject = projects.some((p) => p.id === prefs.project) ? prefs.project : 'all';
  const savedOwner = users.some((u) => u.id === prefs.owner) ? prefs.owner : 'all';
  const savedPrio = ['Низкий', 'Обычный', 'Высокий', 'Срочный'].includes(prefs.prio)
    ? prefs.prio
    : 'all';

  const projectFilter = hasPrefParams
    ? projects.some((p) => p.id === sp.project)
      ? sp.project!
      : 'all'
    : savedProject;
  const ownerFilter = hasPrefParams
    ? users.some((u) => u.id === sp.owner)
      ? sp.owner!
      : 'all'
    : savedOwner;
  const prioFilter = hasPrefParams
    ? ['Низкий', 'Обычный', 'Высокий', 'Срочный'].includes(sp.prio ?? '')
      ? sp.prio!
      : 'all'
    : savedPrio;

  const isAssigned = (t: (typeof tasks)[number]) => t.assigneeId === user.id;
  const isObserver = (t: (typeof tasks)[number]) =>
    t.assigneeId !== user.id && t.participants.some((p) => p.userId === user.id);
  const inScope = (t: (typeof tasks)[number]) => {
    if (scope === 'all') return true;
    if (scope === 'observing') return isObserver(t);
    if (scope === 'done') return isAssigned(t) && t.status === 'Выполнено';
    return isAssigned(t) && t.status !== 'Выполнено';
  };

  const scopeCounts: Record<Scope, number> = {
    mine: tasks.filter((t) => isAssigned(t) && t.status !== 'Выполнено').length,
    observing: tasks.filter(isObserver).length,
    done: tasks.filter((t) => isAssigned(t) && t.status === 'Выполнено').length,
    all: tasks.length,
  };

  const filtered = tasks.filter((t) => {
    if (!inScope(t)) return false;
    if (projectFilter !== 'all' && t.projectId !== projectFilter) return false;
    if ((scope === 'all' || scope === 'observing') && ownerFilter !== 'all' && t.assigneeId !== ownerFilter) return false;
    if (prioFilter !== 'all' && t.priority !== prioFilter) return false;
    return true;
  });

  // Открытая из уведомления задача видна, даже если не проходит фильтры —
  // но остальные задачи остаются отфильтрованными, список не разворачивается.
  if (focusTaskId) {
    const focused = tasks.find((t) => t.id === focusTaskId);
    if (focused && !filtered.some((t) => t.id === focused.id)) filtered.push(focused);
  }

  const sorted = [...filtered].sort((a, b) => {
    const full = (u: { firstName: string; lastName: string } | null) =>
      u ? `${u.firstName} ${u.lastName}` : '';
    let x: string | number;
    let y: string | number;
    if (sort === 'title') {
      x = a.title.toLowerCase();
      y = b.title.toLowerCase();
    } else if (sort === 'status') {
      x = STATUS_ORDER[a.status] ?? 9;
      y = STATUS_ORDER[b.status] ?? 9;
    } else if (sort === 'prio') {
      x = PRIO_ORDER[a.priority] ?? 9;
      y = PRIO_ORDER[b.priority] ?? 9;
    } else if (sort === 'owner') {
      x = full(a.assignee);
      y = full(b.assignee);
    } else if (sort === 'created') {
      x = a.createdAt.getTime();
      y = b.createdAt.getTime();
    } else {
      x = a.due ?? '9999-12-31';
      y = b.due ?? '9999-12-31';
    }
    return (x < y ? -1 : x > y ? 1 : 0) * dir;
  });

  const params = new URLSearchParams();
  params.set('view', view);
  if (scope !== 'mine') params.set('scope', scope);
  if (projectFilter !== 'all') params.set('project', projectFilter);
  if (prioFilter !== 'all') params.set('prio', prioFilter);
  if (ownerFilter !== 'all') params.set('owner', ownerFilter);
  if (sort !== 'due') params.set('sort', sort);
  if (dir !== 1) params.set('dir', 'desc');
  const baseQuery = params.toString();
  const allParams = new URLSearchParams(params);
  allParams.set('scope', 'all');
  const allHref = `/tasks?${allParams.toString()}`;
  // Пришли из уведомления/поиска без фильтров: закрываем задачу возвратом
  // к сохранённым настройкам, а не к временно показанным «всем задачам».
  const closeHref = hasPrefParams ? `/tasks?${baseQuery}` : '/tasks';
  const taskHref = (id: string) =>
    `/tasks?${baseQuery ? `${baseQuery}&` : ''}task=${id}`;
  const sortHref = (key: SortKey) => {
    const next = new URLSearchParams(params);
    next.set('sort', key);
    next.set('dir', sort === key && dir === 1 ? 'desc' : 'asc');
    return `/tasks?${next.toString()}`;
  };

  const projectOptions = projects.map((p) => ({
    id: p.id,
    name: p.name,
    stages: p.stages.map((s) => ({ id: s.id, name: s.name })),
  }));
  const userOptions = users.map((u) => ({
    id: u.id,
    name: `${u.firstName} ${u.lastName}`,
  }));

  const canCreate = can(user, 'tasks.create');
  const canEdit = can(user, 'tasks.edit');
  const canDelete = can(user, 'tasks.delete');
  const readOnly = isViewer(user);

  /* ---------- Карточка задачи в шторке (?task=) ---------- */
  const drawer = sp.task
    ? await prisma.task.findUnique({
        where: { id: sp.task },
        include: {
          project: { select: { id: true, name: true } },
          stage: { select: { name: true } },
          assignee: true,
          participants: { include: { user: true } },
          tags: { include: { tag: true } },
          subtasks: { orderBy: { position: 'asc' } },
          comments: { include: { user: true }, orderBy: { createdAt: 'asc' } },
        },
      })
    : null;

  const drawerHistory = drawer
    ? await prisma.historyEntry.findMany({
        where: { entityType: 'task', entityId: drawer.id },
        include: { user: true },
        orderBy: { createdAt: 'desc' },
      })
    : [];

  const drawerFiles = drawer
    ? (
        await prisma.fileLink.findMany({
          where: { entityType: 'task', entityId: drawer.id },
          include: { file: true },
        })
      ).map((l) => ({ id: l.file.id, name: l.file.name, size: l.file.size }))
    : [];

  const boardTasks: BoardTask[] = sorted.map((t) => ({
    id: t.id,
    title: t.title,
    status: t.status,
    priority: t.priority,
    due: t.due,
    projectName: t.project.name,
    href: taskHref(t.id),
    tags: t.tags.map((x) => x.tag.name).sort((a, b) => a.localeCompare(b, 'ru')),
    assignee: t.assignee,
    participants: t.participants.map((p) => p.user),
    subDone: t.subtasks.filter((s) => s.status === 'Выполнено').length,
    subTotal: t.subtasks.length,
    comments: t._count.comments,
  }));

  const effectivePrefs = {
    view,
    scope,
    project: projectFilter,
    prio: prioFilter,
    owner: ownerFilter,
    sort,
    dir: dir === -1 ? ('desc' as const) : ('asc' as const),
  };

  return (
    <section className="screen is-active">
      <TasksPrefsSync enabled={hasPrefParams} prefs={effectivePrefs} />
      <div className="toolbar">
        <form className="seg" role="group" aria-label="Мои задачи" method="get">
          <input type="hidden" name="view" value={view} />
          {projectFilter !== 'all' && <input type="hidden" name="project" value={projectFilter} />}
          {prioFilter !== 'all' && <input type="hidden" name="prio" value={prioFilter} />}
          {ownerFilter !== 'all' && <input type="hidden" name="owner" value={ownerFilter} />}
          {sort !== 'due' && <input type="hidden" name="sort" value={sort} />}
          {dir !== 1 && <input type="hidden" name="dir" value="desc" />}
          {SCOPES.map((s) => (
            <button key={s.key} type="submit" name="scope" value={s.key} aria-pressed={scope === s.key}>
              {s.label} <span className="seg-count">{scopeCounts[s.key]}</span>
            </button>
          ))}
        </form>
        <Link
          href={allHref}
          className={`all-scope${scope === 'all' ? ' is-on' : ''}`}
          style={{ textDecoration: 'none' }}
          aria-current={scope === 'all' ? 'page' : undefined}
        >
          Все задачи <b>{scopeCounts.all}</b>
        </Link>
        <form className="seg" role="group" aria-label="Вид задач" method="get">
          {scope !== 'mine' && <input type="hidden" name="scope" value={scope} />}
          {projectFilter !== 'all' && <input type="hidden" name="project" value={projectFilter} />}
          {prioFilter !== 'all' && <input type="hidden" name="prio" value={prioFilter} />}
          {ownerFilter !== 'all' && <input type="hidden" name="owner" value={ownerFilter} />}
          {sort !== 'due' && <input type="hidden" name="sort" value={sort} />}
          {dir !== 1 && <input type="hidden" name="dir" value="desc" />}
          <button type="submit" name="view" value="board" aria-pressed={view === 'board'}>
            <svg className="ic">
              <use href="#i-grid" />
            </svg>
            Доска
          </button>
          <button type="submit" name="view" value="list" aria-pressed={view === 'list'}>
            <svg className="ic">
              <use href="#i-list" />
            </svg>
            Список
          </button>
        </form>
        {canCreate && (
          <NewTaskModal
            projects={projectOptions}
            users={userOptions}
            currentUserId={user.id}
            defaultProjectId={projectFilter === 'all' ? undefined : projectFilter}
          />
        )}
      </div>

      <div style={{ marginBottom: 12 }}>
        <TaskFilters
          projects={projectOptions.map((p) => ({ id: p.id, name: p.name }))}
          users={userOptions}
          currentUserId={user.id}
          showOwner={scope === 'all' || scope === 'observing'}
          current={{
            view,
            scope,
            project: projectFilter,
            prio: prioFilter,
            owner: ownerFilter,
            sort,
            dir: dir === -1 ? 'desc' : 'asc',
          }}
        />
      </div>

      {view === 'board' ? (
        <TaskBoard tasks={boardTasks} canEdit={canEdit} selectedId={drawer?.id ?? null} />
      ) : (
        <>
          <div className="tbl-card">
            <div
              className="table-toolbar"
              style={{ borderBottom: 0, paddingBottom: 4 }}
            >
              <span
                className="label"
                style={{ textTransform: 'none', fontSize: 10.5, color: 'var(--muted)' }}
              >
                Показано {sorted.length} из {tasks.length}
              </span>
            </div>
            <div className="tbl-scroll">
              <table className="tbl tbl-tasks">
                <thead>
                  <tr>
                    {SORTS.slice(0, 4).map((s) => (
                      <th className={`sortable ${s.cls}`} key={s.key}>
                        <Link href={sortHref(s.key)} style={A}>
                          {s.label}
                          <span className="sort-ic">
                            {sort === s.key ? (dir > 0 ? '↑' : '↓') : ''}
                          </span>
                        </Link>
                      </th>
                    ))}
                    <th className="c-part">Наблюдатели</th>
                    <th className="c-proj">Проект</th>
                    <th className="c-stage">Этап</th>
                    <th className="sortable c-created">
                      <Link href={sortHref('created')} style={A}>
                        Создана
                        <span className="sort-ic">
                          {sort === 'created' ? (dir > 0 ? '↑' : '↓') : ''}
                        </span>
                      </Link>
                    </th>
                    <th className="sortable c-due" style={{ textAlign: 'right' }}>
                      <Link href={sortHref('due')} style={A}>
                        Дедлайн
                        <span className="sort-ic">{sort === 'due' ? (dir > 0 ? '↑' : '↓') : ''}</span>
                      </Link>
                    </th>
                  </tr>
                </thead>
                <tbody>
                  {sorted.length === 0 && (
                    <tr>
                      <td colSpan={9} className="empty-cell">
                        По выбранным фильтрам задач нет
                      </td>
                    </tr>
                  )}
                  {sorted.map((t) => {
                    const tone = dueTone(t.due);
                    return (
                      <tr key={t.id} className={drawer?.id === t.id ? 'is-selected' : undefined}>
                        <td className="c-title cell-title">
                          <Link href={taskHref(t.id)} style={A}>
                            <b>{t.title}</b>
                            <span>
                              {t.project.name}
                              {t.stage ? ` · ${t.stage.name}` : ''} · {t.priority}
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
                          {t.assignee ? (
                            <span style={{ display: 'inline-flex', alignItems: 'center', gap: 6 }}>
                              <Avatar user={t.assignee} cls="xs" />
                              {t.assignee.firstName} {t.assignee.lastName}
                            </span>
                          ) : (
                            <span className="small">—</span>
                          )}
                        </td>
                        <td className="c-part cell-team">
                          {t.participants.length ? (
                            <Avatars users={t.participants.map((p) => p.user)} />
                          ) : (
                            <span className="small">—</span>
                          )}
                        </td>
                        <td className="c-proj">{t.project.name}</td>
                        <td className="c-stage">{t.stage ? t.stage.name : '—'}</td>
                        <td className="c-created">{whenLabel(t.createdAt, user.timezone)}</td>
                        <td className="c-due">
                          <span className={`due ${tone}`}>
                            {dateRu(t.due)}
                            {tone === 'is-late' && (
                              <svg className="ic late-ic" aria-label="Просрочено">
                                <use href="#i-alert" />
                              </svg>
                            )}
                          </span>
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
          </div>
          {sorted.length === 0 && (
            <p className="small" style={{ marginTop: 10 }}>
              {scope === 'mine'
                ? 'У вас нет незавершённых задач, где вы ответственный. Наблюдаемые — в «Наблюдаю», выполненные — в «Выполненные».'
                : scope === 'observing'
                  ? 'Вы пока не наблюдаете ни за одной задачей.'
                  : scope === 'done'
                    ? 'Выполненных задач пока нет.'
                    : 'По выбранным фильтрам задач нет.'}
            </p>
          )}
        </>
      )}

      {drawer && (
        <TaskDrawer
          task={drawer}
          history={drawerHistory}
          users={users}
          tags={tags}
          files={drawerFiles}
          canEdit={canEdit}
          canDelete={canDelete}
          readOnly={readOnly}
          currentUserId={user.id}
          closeHref={closeHref}
          timeZone={user.timezone}
        />
      )}
    </section>
  );
}
