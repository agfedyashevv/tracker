'use server';

// Раздел «Команда»: приглашение сотрудников, права и блокировка (ТЗ 2, 3).
import { redirect } from 'next/navigation';
import { revalidatePath } from 'next/cache';
import { prisma } from '@/lib/db';
import { requireUser, hashPassword, fullName } from '@/lib/auth';
import { can, ALL_PERMS, PRESETS } from '@/lib/perms';
import { logHistory, logAction } from '@/lib/history';

const AVATARS = ['av-a', 'av-b', 'av-c', 'av-d', 'av-e', 'av-f', 'av-g'];

/** Приглашение сотрудника: администратор задаёт временный пароль */
export async function createUser(
  _prev: string | null,
  formData: FormData,
): Promise<string | null> {
  const admin = await requireUser();
  if (!can(admin, 'team.manage')) return 'Нет права управлять командой';

  const firstName = String(formData.get('firstName') ?? '').trim();
  const lastName = String(formData.get('lastName') ?? '').trim();
  const email = String(formData.get('email') ?? '').trim().toLowerCase();
  const position = String(formData.get('position') ?? '').trim();
  const password = String(formData.get('password') ?? '');
  const preset = String(formData.get('preset') ?? 'exec');

  if (!firstName || !lastName) return 'Укажите имя и фамилию';
  if (!/^[^@\s]+@[^@\s]+\.[^@\s]+$/.test(email)) return 'Укажите корректный email';
  if (password.length < 6) return 'Пароль должен быть не короче 6 символов';

  const exists = await prisma.user.findUnique({ where: { email } });
  if (exists) return 'Сотрудник с таким email уже есть';

  const count = await prisma.user.count();
  const user = await prisma.user.create({
    data: {
      firstName,
      lastName,
      email,
      position,
      passwordHash: await hashPassword(password),
      role: 'Пользователь',
      avatar: AVATARS[count % AVATARS.length],
      perms: PRESETS[preset] ?? PRESETS.exec,
    },
  });

  await logAction({
    userId: admin.id,
    type: 'create',
    entity: user.id,
    text: `Приглашён сотрудник ${firstName} ${lastName} (${email})`,
  });
  await logHistory({
    entityType: 'user',
    entityId: user.id,
    userId: admin.id,
    text: `создана учётная запись ${firstName} ${lastName}`,
  });

  revalidatePath('/team');
  redirect(`/team?member=${user.id}`);
}

/** Сохранение набора прав сотрудника (ТЗ 2.3, 19.3) */
export async function savePerms(formData: FormData): Promise<void> {
  const admin = await requireUser();
  if (!can(admin, 'team.permissions')) return;

  const userId = String(formData.get('userId') ?? '');
  const target = await prisma.user.findUnique({ where: { id: userId } });
  if (!target || target.superAdmin) return;
  if (target.role === 'Администратор' && !admin.superAdmin) return;

  const raw = formData.getAll('perms').map(String);
  const perms = ALL_PERMS.filter((p) => raw.includes(p));
  if (perms.length === target.perms.length && perms.every((p) => target.perms.includes(p))) {
    return;
  }

  await prisma.user.update({ where: { id: target.id }, data: { perms } });

  const added = perms.filter((p) => !target.perms.includes(p));
  const removed = target.perms.filter((p) => !perms.includes(p));

  await logHistory({
    entityType: 'user',
    entityId: target.id,
    userId: admin.id,
    text: `права ${fullName(target)} изменены: +${added.length} / −${removed.length}`,
    field: 'perms',
    oldValue: target.perms.join(', '),
    newValue: perms.join(', '),
  });
  await logAction({
    userId: admin.id,
    type: 'perms',
    entity: target.id,
    text:
      `Права ${fullName(target)}: добавлено [${added.join(', ') || '—'}], ` +
      `снято [${removed.join(', ') || '—'}]`,
  });

  revalidatePath('/team');
}

/** Блокировка: вход запрещён, все сессии завершаются (ТЗ 3.3) */
export async function setBlocked(formData: FormData): Promise<void> {
  const admin = await requireUser();
  if (!can(admin, 'team.manage')) return;

  const userId = String(formData.get('userId') ?? '');
  const blocked = String(formData.get('blocked') ?? '') === '1';
  const target = await prisma.user.findUnique({ where: { id: userId } });
  if (!target) return;
  // Себя заблокировать нельзя никому; админов и супер-админов — только супер-админ
  if (target.id === admin.id) return;
  if (target.superAdmin && !admin.superAdmin) return;
  if (target.role === 'Администратор' && !admin.superAdmin) return;

  await prisma.user.update({ where: { id: target.id }, data: { blocked } });
  if (blocked) {
    await prisma.session.deleteMany({ where: { userId: target.id } });
    // Участие в задачах снимается (ТЗ 3.3), ответственный остаётся автором истории
    await prisma.taskParticipant.deleteMany({ where: { userId: target.id } });
  }

  await logAction({
    userId: admin.id,
    type: blocked ? 'update' : 'restore',
    entity: target.id,
    text: blocked
      ? `Заблокирован сотрудник ${fullName(target)} — сессии завершены`
      : `Разблокирован сотрудник ${fullName(target)}`,
  });
  await logHistory({
    entityType: 'user',
    entityId: target.id,
    userId: admin.id,
    text: blocked ? 'учётная запись заблокирована' : 'учётная запись разблокирована',
    field: 'blocked',
    oldValue: String(target.blocked),
    newValue: String(blocked),
  });

  revalidatePath('/team');
}
