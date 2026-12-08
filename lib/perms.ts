// Индивидуальные права — группы и пункты по ТЗ 2.3.
// Ключи хранятся в User.perms (массив строк); у Администратора — полный доступ.

export type PermItem = { key: string; label: string; hint: string };
export type PermGroup = { key: string; label: string; items: PermItem[] };

export const PERM_GROUPS: PermGroup[] = [
  {
    key: 'projects',
    label: 'Проекты',
    items: [
      { key: 'projects.view', label: 'Просмотр', hint: 'Список и карточки проектов и этапов' },
      { key: 'projects.create', label: 'Создание', hint: 'Новые проекты и этапы' },
      { key: 'projects.edit', label: 'Редактирование', hint: 'Изменение полей проектов и этапов' },
      { key: 'projects.archive', label: 'Архивирование', hint: 'Архив и восстановление' },
      { key: 'projects.delete', label: 'Удаление', hint: 'Корзина и окончательное удаление' },
    ],
  },
  {
    key: 'tasks',
    label: 'Задачи',
    items: [
      { key: 'tasks.view', label: 'Просмотр', hint: 'Список, доска и карточки задач' },
      { key: 'tasks.create', label: 'Создание', hint: 'Задачи и подзадачи' },
      { key: 'tasks.edit', label: 'Редактирование', hint: 'Статусы, сроки, ответственные' },
      { key: 'tasks.delete', label: 'Удаление', hint: 'Удаление задач и подзадач' },
    ],
  },
  {
    key: 'finance',
    label: 'Финансы',
    items: [
      { key: 'finance.view', label: 'Просмотр финансов', hint: 'Суммы, оплаты и остатки по проектам' },
      { key: 'finance.add', label: 'Добавление платежей', hint: 'Регистрация поступлений' },
      { key: 'finance.edit', label: 'Редактирование платежей', hint: 'Изменение сумм и дат' },
      { key: 'finance.delete', label: 'Удаление платежей', hint: 'Перенос платежей в корзину' },
    ],
  },
  {
    key: 'team',
    label: 'Команда',
    items: [
      { key: 'team.view', label: 'Просмотр', hint: 'Список сотрудников и загрузка команды' },
      { key: 'team.manage', label: 'Управление пользователями', hint: 'Приглашение и блокировка' },
      { key: 'team.permissions', label: 'Изменение разрешений', hint: 'Назначение прав сотрудникам' },
    ],
  },
  {
    key: 'files',
    label: 'Файлы',
    items: [
      { key: 'files.view', label: 'Просмотр', hint: 'Список и предпросмотр файлов' },
      { key: 'files.upload', label: 'Загрузка', hint: 'Новые файлы и вложения' },
      { key: 'files.delete', label: 'Удаление', hint: 'Удаление файлов и связей' },
    ],
  },
];

export const ALL_PERMS: string[] = PERM_GROUPS.flatMap((g) => g.items.map((i) => i.key));

/** Права на просмотр разделов — единственные, что не меняют данные */
export const VIEW_PERMS: string[] = ALL_PERMS.filter((p) => p.endsWith('.view'));

// Готовые профили (ТЗ 2.2): быстрое назначение, затем ручные правки
// Менеджер — всё, кроме удаления проектов и платежей и прав раздела «Команда»
const MANAGER_EXCLUDED = [
  'projects.delete',
  'finance.delete',
  'team.manage',
  'team.permissions',
];

export const PRESETS: Record<string, string[]> = {
  admin: ALL_PERMS,
  manager: ALL_PERMS.filter((p) => !MANAGER_EXCLUDED.includes(p)),
  exec: [
    'projects.view',
    'tasks.view',
    'tasks.create',
    'tasks.edit',
    'files.view',
    'files.upload',
    'team.view',
  ],
  viewer: VIEW_PERMS,
};

export const PRESET_LABELS: Record<string, string> = {
  admin: 'Администратор',
  manager: 'Менеджер',
  exec: 'Исполнитель',
  viewer: 'Просмотр',
};

type PermUser = { role: string; perms: string[]; blocked?: boolean; superAdmin?: boolean };

export function can(user: PermUser | null | undefined, key: string): boolean {
  if (!user || user.blocked) return false;
  if (user.superAdmin) return true;
  return user.perms.includes(key);
}

/**
 * Учётная запись «только просмотр»: в правах нет ни одного действия, кроме
 * просмотра разделов. Такому человеку закрыты и личные изменения — профиль,
 * фото, пароль и комментарии: это не данные команды, но всё равно запись.
 * Фильтры, сортировка, вид раздела и плотность интерфейса остаются доступны.
 */
export function isViewer(user: PermUser | null | undefined): boolean {
  if (!user || user.blocked || user.superAdmin) return false;
  return user.perms.length > 0 && user.perms.every((p) => p.endsWith('.view'));
}

/** Эффективный набор прав: супер-админ видит всё, остальные — свой набор */
export function effectivePerms(user: PermUser): string[] {
  return user.superAdmin ? ALL_PERMS : user.perms;
}

/** Какому пресету соответствует набор (для подсветки кнопки) */
export function presetOf(perms: string[]): string {
  const same = (a: string[], b: string[]) =>
    a.length === b.length && a.every((x) => b.includes(x));
  if (same(perms, PRESETS.admin)) return 'admin';
  if (same(perms, PRESETS.manager)) return 'manager';
  if (same(perms, PRESETS.exec)) return 'exec';
  if (same(perms, PRESETS.viewer)) return 'viewer';
  return '';
}
