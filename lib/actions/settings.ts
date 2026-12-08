'use server';

// Настройки пользователя: профиль, внешний вид, уведомления, пароль,
// сеансы и справочник тегов (ТЗ 11, 16, 19).
import { revalidatePath } from 'next/cache';
import { cookies } from 'next/headers';
import { prisma } from '@/lib/db';
import {
  requireUser,
  hashPassword,
  verifyPassword,
  sessionKey,
  SESSION_COOKIE,
} from '@/lib/auth';
import { logAction } from '@/lib/history';
import { isViewer } from '@/lib/perms';
import {
  setDensity,
  setNotifyPrefs,
  DEFAULT_NOTIFY_PREFS,
  type Density,
  type NotifyPref,
} from '@/lib/prefs';

export type FormState = { ok?: boolean; error?: string } | null;

async function currentToken(): Promise<string | null> {
  const store = await cookies();
  return store.get(SESSION_COOKIE)?.value ?? null;
}

export async function updateProfile(_prev: FormState, formData: FormData): Promise<FormState> {
  const user = await requireUser();
  if (isViewer(user)) return { error: 'Только просмотр: профиль изменять нельзя' };

  const firstName = String(formData.get('firstName') ?? '').trim();
  const lastName = String(formData.get('lastName') ?? '').trim();
  const position = String(formData.get('position') ?? '').trim();
  const timezone = String(formData.get('timezone') ?? '').trim() || 'Europe/Moscow';

  if (!firstName || !lastName) return { error: 'Укажите имя и фамилию' };

  // Email не меняется: он идентификатор входа и выдаётся администратором.
  await prisma.user.update({
    where: { id: user.id },
    data: { firstName, lastName, position, timezone },
  });
  await logAction({
    userId: user.id,
    type: 'update',
    entity: user.id,
    text: 'Обновлён собственный профиль',
  });

  revalidatePath('/settings');
  revalidatePath('/', 'layout');
  return { ok: true };
}

/** Фото профиля: клиент присылает сжатый data URL */
export async function saveProfilePhoto(formData: FormData): Promise<void> {
  const user = await requireUser();
  if (isViewer(user)) return;
  const photo = String(formData.get('photo') ?? '');

  if (!/^data:image\/(png|jpeg|webp);base64,[A-Za-z0-9+/=]+$/.test(photo)) return;
  if (photo.length > 600_000) return;

  await prisma.user.update({ where: { id: user.id }, data: { photo } });
  await logAction({
    userId: user.id,
    type: 'update',
    entity: user.id,
    text: 'Обновлено фото профиля',
  });
  revalidatePath('/settings');
  revalidatePath('/', 'layout');
}

export async function deleteProfilePhoto(): Promise<void> {
  const user = await requireUser();
  if (isViewer(user)) return;
  await prisma.user.update({ where: { id: user.id }, data: { photo: null } });
  await logAction({
    userId: user.id,
    type: 'update',
    entity: user.id,
    text: 'Удалено фото профиля',
  });
  revalidatePath('/settings');
  revalidatePath('/', 'layout');
}

export async function saveDensity(_prev: FormState, formData: FormData): Promise<FormState> {
  const user = await requireUser();
  const value: Density = String(formData.get('density') ?? '') === 'compact' ? 'compact' : 'comfort';
  await setDensity(user.id, value);
  revalidatePath('/settings');
  revalidatePath('/', 'layout');
  return { ok: true };
}

export async function saveNotifyPrefs(_prev: FormState, formData: FormData): Promise<FormState> {
  const user = await requireUser();
  const raw = formData.getAll('prefs').map(String);
  const prefs = DEFAULT_NOTIFY_PREFS.filter((p): p is NotifyPref => raw.includes(p));
  await setNotifyPrefs(user.id, prefs);
  revalidatePath('/settings');
  return { ok: true };
}

export async function changePassword(_prev: FormState, formData: FormData): Promise<FormState> {
  const user = await requireUser();
  if (isViewer(user)) return { error: 'Только просмотр: пароль менять нельзя' };
  const current = String(formData.get('current') ?? '');
  const next = String(formData.get('next') ?? '');
  const repeat = String(formData.get('repeat') ?? '');

  const row = await prisma.user.findUnique({ where: { id: user.id } });
  if (!row) return { error: 'Учётная запись не найдена' };
  if (!(await verifyPassword(current, row.passwordHash))) {
    return { error: 'Текущий пароль указан неверно' };
  }
  if (next.length < 8) return { error: 'Новый пароль должен быть не короче 8 символов' };
  if (next !== repeat) return { error: 'Пароли не совпадают' };

  await prisma.user.update({
    where: { id: user.id },
    data: { passwordHash: await hashPassword(next) },
  });
  await logAction({
    userId: user.id,
    type: 'auth',
    entity: user.id,
    text: 'Сотрудник сменил пароль',
  });
  revalidatePath('/settings');
  return { ok: true };
}

/** Завершение чужого сеанса из списка «Активные сеансы» */
export async function endSession(formData: FormData): Promise<void> {
  const user = await requireUser();
  const key = String(formData.get('sessionKey') ?? '');
  const token = await currentToken();

  const sessions = await prisma.session.findMany({ where: { userId: user.id } });
  const session = sessions.find((s) => sessionKey(s.token) === key);
  if (!session || session.token === token) return;

  await prisma.session.delete({ where: { token: session.token } });
  revalidatePath('/settings');
}

export async function endOtherSessions(): Promise<void> {
  const user = await requireUser();
  const token = await currentToken();
  await prisma.session.deleteMany({
    where: token ? { userId: user.id, NOT: { token } } : { userId: user.id },
  });
  revalidatePath('/settings');
}

/** Справочник тегов — только администратор (ТЗ 11) */
export async function createTag(_prev: FormState, formData: FormData): Promise<FormState> {
  const user = await requireUser();
  if (user.role !== 'Администратор') return { error: 'Тегами управляет администратор' };

  const name = String(formData.get('name') ?? '').trim();
  const color = String(formData.get('color') ?? '#6B7E91');
  if (!name) return { error: 'Укажите название тега' };
  if (!/^#[0-9a-fA-F]{6}$/.test(color)) return { error: 'Цвет должен быть в формате #RRGGBB' };

  const exists = await prisma.tag.findUnique({ where: { name } });
  if (exists) return { error: 'Такой тег уже есть' };

  await prisma.tag.create({ data: { name, color } });
  await logAction({ userId: user.id, type: 'create', text: `Создан тег «${name}»` });
  revalidatePath('/settings');
  revalidatePath('/tasks');
  return { ok: true };
}

export async function updateTag(formData: FormData): Promise<void> {
  const user = await requireUser();
  if (user.role !== 'Администратор') return;

  const id = String(formData.get('tagId') ?? '');
  const name = String(formData.get('name') ?? '').trim();
  const color = String(formData.get('color') ?? '');
  if (!name || !/^#[0-9a-fA-F]{6}$/.test(color)) return;

  const other = await prisma.tag.findFirst({ where: { name, NOT: { id } } });
  if (other) return;

  await prisma.tag.update({ where: { id }, data: { name, color } });
  revalidatePath('/settings');
  revalidatePath('/tasks');
}

export async function deleteTag(formData: FormData): Promise<void> {
  const user = await requireUser();
  if (user.role !== 'Администратор') return;

  const id = String(formData.get('tagId') ?? '');
  const tag = await prisma.tag.findUnique({ where: { id } });
  if (!tag) return;

  await prisma.tag.delete({ where: { id } });
  await logAction({ userId: user.id, type: 'delete', text: `Удалён тег «${tag.name}»` });
  revalidatePath('/settings');
  revalidatePath('/tasks');
}
