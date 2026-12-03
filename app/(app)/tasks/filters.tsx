'use client';

import { useRouter } from 'next/navigation';

type Option = { id: string; name: string };

const SORT_OPTIONS = [
  { value: 'due-asc', label: 'Дедлайн: ближайшие' },
  { value: 'due-desc', label: 'Дедлайн: поздние' },
  { value: 'created-desc', label: 'Создана: новые' },
  { value: 'created-asc', label: 'Создана: старые' },
  { value: 'prio-asc', label: 'Приоритет: срочные' },
  { value: 'prio-desc', label: 'Приоритет: низкие' },
  { value: 'status-asc', label: 'Статус: К выполнению → Выполнено' },
  { value: 'status-desc', label: 'Статус: Выполнено → К выполнению' },
  { value: 'owner-asc', label: 'Ответственный: А–Я' },
  { value: 'owner-desc', label: 'Ответственный: Я–А' },
  { value: 'title-asc', label: 'Название: А–Я' },
  { value: 'title-desc', label: 'Название: Я–А' },
];

/** Панель фильтров и сортировки: выбор сразу меняет адрес */
export default function TaskFilters({
  projects,
  users,
  current,
  currentUserId,
  showOwner,
}: {
  projects: Option[];
  users: Option[];
  current: {
    view: string;
    scope: string;
    project: string;
    prio: string;
    owner: string;
    sort: string;
    dir: string;
  };
  currentUserId: string;
  showOwner: boolean;
}) {
  const router = useRouter();

  function go(patch: Partial<typeof current>) {
    const next = { ...current, ...patch };
    const p = new URLSearchParams();
    p.set('view', next.view);
    p.set('scope', next.scope);
    if (next.project !== 'all') p.set('project', next.project);
    if (next.prio !== 'all') p.set('prio', next.prio);
    if (next.owner !== 'all') p.set('owner', next.owner);
    p.set('sort', next.sort);
    p.set('dir', next.dir);
    router.push(`/tasks?${p.toString()}`);
  }

  return (
    <div className="table-toolbar">
      <span className="label">Проект</span>
      <select
        className="select"
        aria-label="Проект"
        value={current.project}
        onChange={(e) => go({ project: e.target.value })}
      >
        <option value="all">Все проекты</option>
        {projects.map((p) => (
          <option key={p.id} value={p.id}>
            {p.name}
          </option>
        ))}
      </select>
      <span className="label">Приоритет</span>
      <select
        className="select"
        aria-label="Приоритет"
        value={current.prio}
        onChange={(e) => go({ prio: e.target.value })}
      >
        <option value="all">Любой приоритет</option>
        <option>Срочный</option>
        <option>Высокий</option>
        <option>Обычный</option>
        <option>Низкий</option>
      </select>
      <span className="label">Ответственный</span>
      {showOwner ? (
        <select
          className="select"
          aria-label="Ответственный"
          value={current.owner}
          onChange={(e) => go({ owner: e.target.value })}
        >
          <option value="all">Все ответственные</option>
          {users.map((u) => (
            <option key={u.id} value={u.id}>
              {u.name}
              {u.id === currentUserId ? ' (я)' : ''}
            </option>
          ))}
        </select>
      ) : (
        <span className="filter-locked" title="В личном срезе ответственный — вы">
          Ответственный: я
        </span>
      )}
      <span className="label">Сортировка</span>
      <select
        className="select"
        aria-label="Сортировка"
        value={`${current.sort}-${current.dir}`}
        onChange={(e) => {
          const [sort, dir] = e.target.value.split('-');
          go({ sort, dir });
        }}
      >
        {SORT_OPTIONS.map((o) => (
          <option key={o.value} value={o.value}>
            {o.label}
          </option>
        ))}
      </select>
      <button
        type="button"
        className="btn ghost sm reset"
        onClick={() => go({ project: 'all', prio: 'all', owner: 'all' })}
      >
        Сбросить
      </button>
    </div>
  );
}
