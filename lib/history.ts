// Журнал истории и уведомления (ТЗ 9.2 и 15): единая точка записи,
// чтобы все действия писались одинаково.
import { prisma } from './db';
import { getNotifyPrefs, type NotifyPref } from './prefs';

export async function logHistory(d: {
  entityType: string;
  entityId: string;
  userId: string;
  text: string;
  field?: string;
  oldValue?: string | null;
  newValue?: string | null;
}): Promise<void> {
  await prisma.historyEntry.create({
    data: {
      entityType: d.entityType,
      entityId: d.entityId,
      userId: d.userId,
      text: d.text,
      field: d.field ?? null,
      oldValue: d.oldValue ?? null,
      newValue: d.newValue ?? null,
    },
  });
}

export async function notify(d: {
  userId: string;
  type: string;
  text: string;
  meta?: string;
  link?: string;
  icon?: string;
  tone?: string;
  /** Категорию можно отключить в настройках уведомлений (ТЗ 15.2) */
  pref?: NotifyPref;
}): Promise<void> {
  if (d.pref) {
    const prefs = await getNotifyPrefs(d.userId);
    if (!prefs.includes(d.pref)) return;
  }

  await prisma.notification.create({
    data: {
      userId: d.userId,
      type: d.type,
      text: d.text,
      meta: d.meta ?? '',
      link: d.link ?? '',
      icon: d.icon ?? 'bell',
      tone: d.tone ?? 'blue',
    },
  });
}

export async function logAction(d: {
  userId?: string | null;
  type: string;
  entity?: string;
  text: string;
}): Promise<void> {
  await prisma.actionLog.create({
    data: { userId: d.userId ?? null, type: d.type, entity: d.entity ?? '', text: d.text },
  });
}
