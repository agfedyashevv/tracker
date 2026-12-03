import { cookies } from 'next/headers';
import { createHash, randomBytes } from 'crypto';
import { redirect } from 'next/navigation';
import bcrypt from 'bcryptjs';
import { prisma } from './db';

export const SESSION_COOKIE = 'tb_session';
const COOKIE = SESSION_COOKIE;
const MAX_AGE_DAYS = 30;

export type SessionUser = {
  id: string;
  firstName: string;
  lastName: string;
  email: string;
  role: string;
  superAdmin: boolean;
  position: string;
  timezone: string;
  avatar: string;
  photo: string | null;
  perms: string[];
  blocked: boolean;
  loadLimit: number;
};

export function fullName(u: { firstName: string; lastName: string }): string {
  return `${u.firstName} ${u.lastName}`;
}

/**
 * Публичный ключ сеанса для интерфейса: хеш токена. Сам токен в HTML
 * не попадает — по хешу нельзя войти в аккаунт.
 */
export function sessionKey(token: string): string {
  return createHash('sha256').update(token).digest('hex').slice(0, 32);
}

export async function hashPassword(password: string): Promise<string> {
  return bcrypt.hash(password, 10);
}

export async function verifyPassword(password: string, hash: string): Promise<boolean> {
  return bcrypt.compare(password, hash);
}

export async function createSession(
  userId: string,
  meta: { ip?: string; userAgent?: string } = {},
): Promise<void> {
  const token = randomBytes(32).toString('hex');
  const expiresAt = new Date(Date.now() + MAX_AGE_DAYS * 86400000);
  await prisma.session.create({ data: { token, userId, expiresAt, ...meta } });
  const store = await cookies();
  store.set(COOKIE, token, {
    httpOnly: true,
    sameSite: 'lax',
    path: '/',
    expires: expiresAt,
  });
}

/** Хеш текущего сеанса — безопасно отдавать в разметку */
export async function getCurrentSessionKey(): Promise<string | null> {
  const store = await cookies();
  const token = store.get(COOKIE)?.value;
  return token ? sessionKey(token) : null;
}

export async function getSessionUser(): Promise<SessionUser | null> {
  const store = await cookies();
  const token = store.get(COOKIE)?.value;
  if (!token) return null;

  const session = await prisma.session.findUnique({
    where: { token },
    include: { user: true },
  });
  if (!session || session.expiresAt < new Date()) return null;

  // Блокировка: немедленное завершение всех сессий (ТЗ 3.3)
  if (session.user.blocked) {
    await prisma.session.deleteMany({ where: { userId: session.userId } });
    return null;
  }

  const u = session.user;
  return {
    id: u.id,
    firstName: u.firstName,
    lastName: u.lastName,
    email: u.email,
    role: u.role,
    superAdmin: u.superAdmin,
    position: u.position,
    timezone: u.timezone,
    avatar: u.avatar,
    photo: u.photo,
    perms: u.perms,
    blocked: u.blocked,
    loadLimit: u.loadLimit,
  };
}

export async function requireUser(): Promise<SessionUser> {
  const user = await getSessionUser();
  if (!user) redirect('/login');
  return user;
}

export async function destroySession(): Promise<void> {
  const store = await cookies();
  const token = store.get(COOKIE)?.value;
  if (token) {
    await prisma.session.deleteMany({ where: { token } });
  }
  store.delete(COOKIE);
}

export async function destroyAllSessions(userId: string): Promise<void> {
  await prisma.session.deleteMany({ where: { userId } });
  const store = await cookies();
  store.delete(COOKIE);
}
