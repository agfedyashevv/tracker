// Экран «Главная» — разметка перенесена из renderHome(), taskRow, deadlineRow,
// actRow и projectCard макета draft/mockups/tb-concept-a.html.
// Данные читаются из БД прямо в серверном компоненте.
import Link from 'next/link';
import { prisma } from '@/lib/db';
import { requireUser } from '@/lib/auth';
import { can } from '@/lib/perms';
import { dateRu, daysUntil, dueTone, money, plural, todayIso, whenLabel } from '@/lib/format';
import { Avatar, Avatars, PrioChip, StatusChip } from '@/lib/ui';

export const dynamic = 'force-dynamic';

const MONTHS = ['янв', 'фев', 'мар', 'апр', 'май', 'июн', 'июл', 'авг', 'сен', 'окт', 'ноя', 'дек'];

type TaskRowData = {
  id: string;
  title: string;
  status: string;
  priority: string;
  due: string | null;
  projectId: string;
  project: { name: string };
  stage: { name: string } | null;
  assignee: { id: string; firstName: string; lastName: string; avatar: string; photo: string | null } | null;
};

type ActData = {
  id: string;
  text: string;
  createdAt: Date;
  user: { firstName: string; lastName: string; avatar: string; photo: string | null };
};

/** Строка списка задач — как taskRow() в макете */
function TaskRow({ t }: { t: TaskRowData }) {
  const tone = dueTone(t.due);
  const meta = t.stage ? `${t.project.name} · ${t.stage.name}` : t.project.name;
  return (
    <Link href={`/tasks?task=${t.id}`} className="task-row">
      <StatusChip label={t.status} />
      <span className="task-body">
        <span className="task-title">{t.title}</span>
        <span className="task-meta">{meta}</span>
      </span>
      <PrioChip label={t.priority} />
      <span className={`due ${tone}`}>
        {dateRu(t.due)}
        {tone === 'is-late' ? (
          <>
            {' '}
            <svg className="ic late-ic" aria-label="Просрочено">
              <use href="#i-alert" />
            </svg>
          </>
        ) : null}
      </span>
      {t.assignee ? (
        <Avatar user={t.assignee} cls="sm" />
      ) : (
        <span className="avatar sm av-f">—</span>
      )}
    </Link>
  );
}

/** Строка дедлайна — как deadlineRow() в макете: date-tile, заголовок, тег «Сегодня/Завтра/N дней» */
function DeadlineRow({ t }: { t: TaskRowData & { due: string } }) {
  const day = t.due.slice(8, 10);
  const month = MONTHS[Number(t.due.slice(5, 7)) - 1] ?? '';
  const isToday = dueTone(t.due) === 'is-today';
  const days = daysUntil(t.due);
  const tag = days <= 0 ? 'Сегодня' : days === 1 ? 'Завтра' : `${days} ${plural(days, ['день', 'дня', 'дней'])}`;
  return (
    <div className="deadline">
      <span className={`date-tile${isToday ? ' is-today' : ''}`}>
        <b>{day}</b>
        <span>{month}</span>
      </span>
      <span className="deadline-body">
        <b>{t.title}</b>
        <span>{t.project.name}</span>
      </span>
      <span className={`tag${isToday ? ' warn' : ''}`}>{tag}</span>
    </div>
  );
}

/** Запись ленты — как actRow() в макете */
function ActRow({ a, timeZone }: { a: ActData; timeZone: string }) {
  return (
    <div className="act">
      <Avatar user={a.user} cls="xs" />
      <p>
        <b>
          {a.user.firstName} {a.user.lastName}
        </b>
        {': '}
        {a.text}
      </p>
      <time>{whenLabel(a.createdAt, timeZone)}</time>
    </div>
  );
}

export default async function Page() {
  const user = await requireUser();
  const today = todayIso();
  const canFinance = can(user, 'finance.view');

  const [tasks, stageRows, acts, projects] = await Promise.all([
    // Задачи верхнего уровня (без подзадач) — как TASKS в макете
    prisma.task.findMany({
      where: { parentId: null },
      orderBy: { due: 'asc' },
      select: {
        id: true,
        title: true,
        status: true,
        priority: true,
        due: true,
        projectId: true,
        project: { select: { name: true } },
        stage: { select: { name: true } },
        assignee: { select: { id: true, firstName: true, lastName: true, avatar: true, photo: true } },
      },
    }),
    // Этапы с платежами — чтобы посчитать financeTotals()
    prisma.stage.findMany({
      where: { project: { deleted: false } },
      select: {
        budget: true,
        payments: { where: { deleted: false }, select: { amount: true } },
      },
    }),
    // Последние действия — как ACTIVITY в макете
    prisma.historyEntry.findMany({
      orderBy: { createdAt: 'desc' },
      take: 4,
      include: { user: { select: { firstName: true, lastName: true, avatar: true, photo: true } } },
    }),
    // Активные проекты — как activeProjects в макете (все, кроме «Завершён»)
    prisma.project.findMany({
      where: { deleted: false, archived: false, status: { not: 'Завершён' } },
      orderBy: { createdAt: 'asc' },
      include: {
        client: { select: { name: true } },
        stages: { select: { status: true, budget: true } },
        members: { select: { user: { select: { firstName: true, lastName: true, avatar: true, photo: true } } } },
      },
    }),
  ]);

  /* ---------- KPI: считаем по БД, как в макете ---------- */
  const total = tasks.length;
  const projectCount = new Set(tasks.map((t) => t.projectId)).size;
  const work = tasks.filter((t) => t.status === 'В работе').length;
  const review = tasks.filter((t) => t.status === 'На проверке').length;
  // Просрочено = срок прошёл, но задача не закрыта (в макете у «Выполнено» dueTone пустой)
  const late = tasks.filter((t) => t.status !== 'Выполнено' && dueTone(t.due) === 'is-late').length;

  /* ---------- Ближайшие дедлайны: срок не раньше сегодня, первые 4 ---------- */
  const deadlines = tasks
    .filter((t): t is TaskRowData & { due: string } => !!t.due && t.due >= today && t.status !== 'Выполнено')
    .slice(0, 4);

  /* ---------- Мои задачи: назначены на меня, не «Выполнено», ближайшие по сроку ---------- */
  const myTasks = tasks
    .filter((t) => t.assignee?.id === user.id && t.status !== 'Выполнено')
    .sort((a, b) => (a.due ?? '9999-12-31').localeCompare(b.due ?? '9999-12-31'))
    .slice(0, 6);

  /* ---------- Финансы: как financeTotals() в макете ---------- */
  let cost = 0;
  let received = 0;
  let capped = 0;
  let over = 0;
  for (const s of stageRows) {
    const paid = s.payments.reduce((sum, p) => sum + p.amount, 0);
    cost += s.budget;
    received += paid;
    capped += Math.min(paid, s.budget);
    if (paid > s.budget) over += paid - s.budget;
  }
  const left = cost - capped;
  const pct = cost ? Math.round((capped / cost) * 100) : 0;

  /* ---------- Проекты: прогресс = доля завершённых этапов ---------- */
  const cards = projects.map((p) => {
    const progress = p.stages.length
      ? Math.round((p.stages.filter((s) => s.status === 'Завершён').length / p.stages.length) * 100)
      : 0;
    const sum = p.stages.reduce((acc, s) => acc + s.budget, 0);
    return { p, progress, sum, members: p.members.map((m) => m.user) };
  });

  return (
    <section className="screen is-active">
      {/* Ссылки-кнопки макета были <button>: убираем подчёркивание и синий цвет браузера */}
      <style>{`
        section.screen a { text-decoration: none; }
        section.screen a:not(.link) { color: inherit; }
      `}</style>

      <section className="kpi-strip kpi-4" aria-label="Показатели">
        <div className="kpi">
          <span>Всего задач</span>
          <strong>{total}</strong>
          <small>
            в {projectCount} {plural(projectCount, ['проекте', 'проектах', 'проектах'])}
          </small>
        </div>
        <div className="kpi">
          <span>В работе</span>
          <strong>{work}</strong>
          <small>у команды</small>
        </div>
        <div className="kpi">
          <span>На проверке</span>
          <strong>{review}</strong>
          <small>ждут решения</small>
        </div>
        <div className="kpi is-alert">
          <span>Просрочено</span>
          <strong>{late}</strong>
          <small>нужны действия</small>
        </div>
      </section>

      <div className="dash-grid">
        <div className="dash-main">
          <section className="card">
            <div className="card-head">
              <div>
                <h2>Мои задачи</h2>
                <p>Назначены на вас и ещё не выполнены</p>
              </div>
            </div>
            {myTasks.length ? (
              <div className="task-list">
                {myTasks.map((t) => (
                  <TaskRow key={t.id} t={t} />
                ))}
              </div>
            ) : (
              <div className="card-body">
                <p className="small">Активных задач нет</p>
              </div>
            )}
            <div className="card-foot">
              <Link className="link" href="/tasks">
                Все задачи{' '}
                <svg className="ic">
                  <use href="#i-arrow-right" />
                </svg>
              </Link>
            </div>
          </section>

          <section className="card">
            <div className="card-head">
              <div>
                <h2>Ближайшие дедлайны</h2>
              </div>
            </div>
            {deadlines.length ? (
              <div className="deadline-list">
                {deadlines.map((t) => (
                  <DeadlineRow key={t.id} t={t} />
                ))}
              </div>
            ) : (
              <div className="card-body">
                <p className="small">Ближайших дедлайнов нет</p>
              </div>
            )}
          </section>
        </div>

        <aside className="dash-side">
          {canFinance && (
          <section className="card finance-card">
            <div className="card-head">
              <h2>Финансы</h2>
              <span className="perm">Право: просмотр</span>
            </div>
            <div className="fin-hero">
              <div>
                <span className="fin-label">Получено</span>
                <strong className="fin-big">{money(received)}</strong>
              </div>
              <span className="fin-pct">{pct}%</span>
            </div>
            <div className="bar bar-lg">
              <i style={{ width: `${pct}%` }} />
            </div>
            <dl className="fin-rows">
              <div>
                <dt>Стоимость проектов</dt>
                <dd>{money(cost)}</dd>
              </div>
              <div>
                <dt>Осталось получить</dt>
                <dd>{money(left)}</dd>
              </div>
              <div>
                <dt>Переплаты</dt>
                <dd className={over ? 'warn' : 'ok'}>{over ? money(over) : 'Нет'}</dd>
              </div>
            </dl>
            <Link className="link" href="/finance">
              Открыть платежи{' '}
              <svg className="ic">
                <use href="#i-arrow-right" />
              </svg>
            </Link>
          </section>
          )}

          <section className="card">
            <div className="card-head">
              <div>
                <h2>Последние действия</h2>
              </div>
            </div>
            {acts.length ? (
              <div className="activity">
                {acts.map((a) => (
                  <ActRow key={a.id} a={a} timeZone={user.timezone} />
                ))}
              </div>
            ) : (
              <div className="card-body">
                <p className="small">Действий пока нет</p>
              </div>
            )}
          </section>
        </aside>
      </div>

      <section className="projects-section">
        <div className="section-head">
          <h2>Активные проекты</h2>
          <Link className="link" href="/projects">
            Все проекты{' '}
            <svg className="ic">
              <use href="#i-arrow-right" />
            </svg>
          </Link>
        </div>
        {cards.length ? (
          <div className="projects-row">
            {cards.map(({ p, progress, sum, members }) => (
              <Link key={p.id} href={`/project/${p.id}`} className="project-card">
                <span className="pc-top">
                  <StatusChip label={p.status} />
                  <span className="pc-client">{p.client.name}</span>
                </span>
                <h3>{p.name}</h3>
                <span className="bar">
                  <i style={{ width: `${progress}%` }} />
                </span>
                <span className="pc-meta">
                  <span>
                    <b>{progress}%</b> готово
                  </span>
                  <span>до {dateRu(p.due)}</span>
                </span>
                <span className="pc-foot">
                  <span className="money">{money(sum)}</span>
                  <Avatars users={members} />
                </span>
              </Link>
            ))}
          </div>
        ) : (
          <p className="small">Активных проектов нет</p>
        )}
      </section>
    </section>
  );
}
