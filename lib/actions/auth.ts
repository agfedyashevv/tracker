'use server';

import { redirect } from 'next/navigation';
import { prisma } from '@/lib/db';
import { createSession, destroySession, verifyPassword } from '@/lib/auth';

export async function login(_prev: string | null, formData: FormData): Promise<string | null> {
  const email = String(formData.get('email') || '').trim().toLowerCase();
  const password = String(formData.get('password') || '');

  if (!email || !password) return 'Укажите email и пароль';

  const user = await prisma.user.findUnique({ where: { email } });
  if (!user || !(await verifyPassword(password, user.passwordHash))) {
    return 'Неверный email или пароль';
  }
  if (user.blocked) return 'Аккаунт заблокирован администратором';

  await createSession(user.id, {
    ip: '127.0.0.1',
    userAgent: 'tb local',
  });
  await prisma.loginHistory.create({
    data: { userId: user.id, ip: '127.0.0.1', userAgent: 'Браузер · локальный вход' },
  });
  redirect('/home');
}

export async function logout(): Promise<void> {
  await destroySession();
  redirect('/login');
}
