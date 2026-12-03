// Пользовательские настройки хранятся в таблице Setting по ключам
// «density:<userId>» и «notify:<userId>» — отдельные колонки для этого не нужны.
import { prisma } from './db';

export type Density = 'comfort' | 'compact';

export type NotifyPref = 'assign' | 'status' | 'finance' | 'due';

export const NOTIFY_PREFS: { key: NotifyPref; label: string; hint: string }[] = [
  { key: 'assign', label: 'Назначение на задачу', hint: 'Когда вас назначают ответственным' },
  { key: 'status', label: 'Изменения статусов', hint: 'Проверка, выполнение, возврат в работу' },
  { key: 'finance', label: 'Платежи и остатки', hint: 'Поступления и переплаты по проектам' },
  { key: 'due', label: 'Напоминания о дедлайне', hint: 'За 3 и за 1 день до срока' },
];

export const DEFAULT_NOTIFY_PREFS: NotifyPref[] = ['assign', 'status', 'finance', 'due'];

export type TaskSort = 'title' | 'status' | 'prio' | 'owner' | 'created' | 'due';
export type TaskScope = 'mine' | 'observing' | 'done' | 'all';

export type TaskPrefs = {
  view: 'board' | 'list';
  scope: TaskScope;
  project: string;
  prio: string;
  owner: string;
  sort: TaskSort;
  dir: 'asc' | 'desc';
};

export const DEFAULT_TASK_PREFS: TaskPrefs = {
  view: 'board',
  scope: 'mine',
  project: 'all',
  prio: 'all',
  owner: 'all',
  sort: 'due',
  dir: 'asc',
};

const TASK_SCOPES: TaskScope[] = ['mine', 'observing', 'done', 'all'];
const TASK_PRIOS = ['all', 'Низкий', 'Обычный', 'Высокий', 'Срочный'];
const TASK_SORTS = ['title', 'status', 'prio', 'owner', 'created', 'due'];

const densityKey = (userId: string) => `density:${userId}`;
const notifyKey = (userId: string) => `notify:${userId}`;
const tasksKey = (userId: string) => `tasks:${userId}`;

export async function getDensity(userId: string): Promise<Density> {
  const row = await prisma.setting.findUnique({ where: { key: densityKey(userId) } });
  return row?.value === 'compact' ? 'compact' : 'comfort';
}

export async function setDensity(userId: string, value: Density): Promise<void> {
  await prisma.setting.upsert({
    where: { key: densityKey(userId) },
    update: { value },
    create: { key: densityKey(userId), value },
  });
}

export async function getNotifyPrefs(userId: string): Promise<NotifyPref[]> {
  const row = await prisma.setting.findUnique({ where: { key: notifyKey(userId) } });
  if (!row) return DEFAULT_NOTIFY_PREFS;
  try {
    const parsed = JSON.parse(row.value);
    if (!Array.isArray(parsed)) return DEFAULT_NOTIFY_PREFS;
    return parsed.filter((x): x is NotifyPref =>
      DEFAULT_NOTIFY_PREFS.includes(x as NotifyPref),
    );
  } catch {
    return DEFAULT_NOTIFY_PREFS;
  }
}

export async function setNotifyPrefs(userId: string, prefs: NotifyPref[]): Promise<void> {
  await prisma.setting.upsert({
    where: { key: notifyKey(userId) },
    update: { value: JSON.stringify(prefs) },
    create: { key: notifyKey(userId), value: JSON.stringify(prefs) },
  });
}

function sanitizeTaskPrefs(raw: Partial<TaskPrefs>): TaskPrefs {
  const id = (v: unknown) =>
    typeof v === 'string' && v.length <= 64 ? v : 'all';
  return {
    view: raw.view === 'list' ? 'list' : 'board',
    scope: TASK_SCOPES.includes(raw.scope as TaskScope) ? (raw.scope as TaskScope) : 'mine',
    project: id(raw.project),
    prio: TASK_PRIOS.includes(raw.prio ?? '') ? raw.prio! : 'all',
    owner: id(raw.owner),
    sort: (TASK_SORTS as readonly string[]).includes(raw.sort ?? '')
      ? (raw.sort as TaskSort)
      : 'due',
    dir: raw.dir === 'desc' ? 'desc' : 'asc',
  };
}

export async function getTaskPrefs(userId: string): Promise<TaskPrefs> {
  const row = await prisma.setting.findUnique({ where: { key: tasksKey(userId) } });
  if (!row) return DEFAULT_TASK_PREFS;
  try {
    const parsed = JSON.parse(row.value);
    return parsed && typeof parsed === 'object'
      ? sanitizeTaskPrefs(parsed)
      : DEFAULT_TASK_PREFS;
  } catch {
    return DEFAULT_TASK_PREFS;
  }
}

export async function setTaskPrefs(
  userId: string,
  prefs: Partial<TaskPrefs>,
): Promise<void> {
  const value = JSON.stringify(sanitizeTaskPrefs({ ...DEFAULT_TASK_PREFS, ...prefs }));
  await prisma.setting.upsert({
    where: { key: tasksKey(userId) },
    update: { value },
    create: { key: tasksKey(userId), value },
  });
}
