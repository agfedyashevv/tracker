'use server';

// Центр уведомлений: отметки о прочтении (ТЗ 15).
import { redirect } from 'next/navigation';
import { revalidatePath } from 'next/cache';
import { prisma } from '@/lib/db';
import { requireUser } from '@/lib/auth';

const FALLBACK: Record<string, string> = {
  task: '/tasks',
  finance: '/finance',
  project: '/projects',
  file: '/files',
  system: '/notifications',
};

/** Отметить уведомление прочитанным и перейти по ссылке */
export async function markRead(formData: FormData): Promise<void> {
  const user = await requireUser();
  const id = String(formData.get('id') ?? '');

  const n = await prisma.notification.findFirst({ where: { id, userId: user.id } });
  if (!n) redirect('/notifications');

  if (!n.read) {
    await prisma.notification.update({ where: { id: n.id }, data: { read: true } });
    revalidatePath('/notifications');
  }

  const target = n.link && n.link.startsWith('/') ? n.link : (FALLBACK[n.type] ?? '/notifications');
  redirect(target);
}

export async function markAllRead(): Promise<void> {
  const user = await requireUser();
  await prisma.notification.updateMany({
    where: { userId: user.id, read: false },
    data: { read: true },
  });
  revalidatePath('/notifications');
}
