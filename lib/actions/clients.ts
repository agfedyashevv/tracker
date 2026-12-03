'use server';

// Заказчики: создание, редактирование и архивирование (ТЗ 5).
import { redirect } from 'next/navigation';
import { revalidatePath } from 'next/cache';
import { prisma } from '@/lib/db';
import { requireUser } from '@/lib/auth';
import { can } from '@/lib/perms';
import { logHistory, logAction } from '@/lib/history';

function fields(formData: FormData) {
  return {
    name: String(formData.get('name') ?? '').trim(),
    contactName: String(formData.get('contactName') ?? '').trim(),
    contactRole: String(formData.get('contactRole') ?? '').trim(),
    phone: String(formData.get('phone') ?? '').trim(),
    email: String(formData.get('email') ?? '').trim(),
    site: String(formData.get('site') ?? '').trim(),
    note: String(formData.get('note') ?? '').trim(),
  };
}

export async function createClient(
  _prev: string | null,
  formData: FormData,
): Promise<string | null> {
  const user = await requireUser();
  if (!can(user, 'projects.create')) return 'Нет права создавать заказчиков';

  const data = fields(formData);
  if (!data.name) return 'Укажите название заказчика';

  const client = await prisma.client.create({ data });
  await logAction({
    userId: user.id,
    type: 'create',
    entity: client.id,
    text: `Создан заказчик «${client.name}»`,
  });
  await logHistory({
    entityType: 'client',
    entityId: client.id,
    userId: user.id,
    text: `создан заказчик «${client.name}»`,
  });

  revalidatePath('/clients');
  revalidatePath('/projects');
  redirect(`/clients?client=${client.id}`);
}

export async function updateClient(formData: FormData): Promise<void> {
  const user = await requireUser();
  if (!can(user, 'projects.edit')) return;

  const id = String(formData.get('clientId') ?? '');
  const client = await prisma.client.findUnique({ where: { id } });
  if (!client) return;

  const data = fields(formData);
  if (!data.name) return;

  await prisma.client.update({ where: { id: client.id }, data });
  await logAction({
    userId: user.id,
    type: 'update',
    entity: client.id,
    text: `Изменён заказчик «${data.name}»`,
  });

  revalidatePath('/clients');
  revalidatePath('/projects');
}

/** Полное удаление заказчика — только если у него нет проектов и платежей */
export async function deleteClient(formData: FormData): Promise<void> {
  const user = await requireUser();
  if (!can(user, 'projects.delete')) return;

  const id = String(formData.get('clientId') ?? '');
  const client = await prisma.client.findUnique({ where: { id } });
  if (!client) return;

  const [projectsCount, paymentsCount] = await Promise.all([
    prisma.project.count({ where: { clientId: client.id } }),
    prisma.payment.count({ where: { clientId: client.id } }),
  ]);
  if (projectsCount > 0 || paymentsCount > 0) return;

  await logAction({
    userId: user.id,
    type: 'delete',
    entity: client.id,
    text: `Удалён заказчик «${client.name}»`,
  });
  await prisma.client.delete({ where: { id: client.id } });

  revalidatePath('/clients');
  revalidatePath('/projects');
  redirect('/clients');
}

/** Архивирование заказчика (ТЗ 5.2): проекты и данные сохраняются */
export async function setClientArchived(formData: FormData): Promise<void> {
  const user = await requireUser();
  if (!can(user, 'projects.archive')) return;

  const id = String(formData.get('clientId') ?? '');
  const archived = String(formData.get('archived') ?? '') === '1';
  const client = await prisma.client.findUnique({ where: { id } });
  if (!client) return;

  await prisma.client.update({ where: { id: client.id }, data: { archived } });
  await logAction({
    userId: user.id,
    type: archived ? 'archive' : 'restore',
    entity: client.id,
    text: archived
      ? `Заказчик «${client.name}» отправлен в архив`
      : `Заказчик «${client.name}» восстановлен из архива`,
  });

  revalidatePath('/clients');
  revalidatePath('/projects');
}
