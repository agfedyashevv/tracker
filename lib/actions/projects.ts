'use server';

import { redirect } from 'next/navigation';
import { revalidatePath } from 'next/cache';
import { prisma } from '@/lib/db';
import { requireUser } from '@/lib/auth';
import { can } from '@/lib/perms';
import { logHistory } from '@/lib/history';
import { todayIso } from '@/lib/format';

const STAGE_STATUSES = ['Новый', 'В работе', 'На проверке', 'Завершён'];
const PROJECT_STATUSES = ['Новый', 'В работе', 'На паузе', 'Завершён', 'Отменён'];

/** Создание проекта: право projects.create, запись + история, переход в карточку */
export async function createProject(
  _prev: string | null,
  formData: FormData,
): Promise<string | null> {
  const user = await requireUser();
  if (!can(user, 'projects.create')) return 'Нет права создавать проекты';

  const name = String(formData.get('name') || '').trim();
  if (!name) return 'Укажите название проекта';

  const clientId = String(formData.get('clientId') || '');
  const ownerId = String(formData.get('ownerId') || '');
  const budget = Math.max(0, parseInt(String(formData.get('budget') || '0'), 10) || 0);
  const due = String(formData.get('due') || '').trim() || null;
  const description = String(formData.get('description') || '').trim();

  const [client, owner] = await Promise.all([
    prisma.client.findUnique({ where: { id: clientId } }),
    prisma.user.findUnique({ where: { id: ownerId } }),
  ]);
  if (!client) return 'Выберите заказчика';
  if (!owner) return 'Выберите ответственного';

  const project = await prisma.project.create({
    data: {
      name,
      clientId,
      description: description || 'Новый проект. Добавьте этапы, сроки и бюджет.',
      status: 'Новый',
      start: todayIso(),
      due,
      ownerId,
      members: { create: [{ userId: ownerId }] },
      stages: {
        create: [
          {
            name: 'Подготовка',
            status: 'Новый',
            due,
            budget,
            responsibleId: ownerId,
            position: 0,
          },
        ],
      },
    },
  });

  await logHistory({
    entityType: 'project',
    entityId: project.id,
    userId: user.id,
    text: 'проект создан',
  });

  revalidatePath('/projects');
  redirect(`/project/${project.id}`);
}

/** Редактирование карточки проекта */
export async function updateProject(
  _prev: string | null,
  formData: FormData,
): Promise<string | null> {
  const user = await requireUser();
  if (!can(user, 'projects.edit')) return 'Нет права редактировать проекты';

  const id = String(formData.get('projectId') ?? '');
  const project = await prisma.project.findFirst({ where: { id, deleted: false } });
  if (!project) return 'Проект не найден';

  const name = String(formData.get('name') ?? '').trim();
  const clientId = String(formData.get('clientId') ?? '');
  const ownerId = String(formData.get('ownerId') ?? '');
  const status = String(formData.get('status') ?? '');
  const start = String(formData.get('start') ?? '').trim() || null;
  const due = String(formData.get('due') ?? '').trim() || null;
  const description = String(formData.get('description') ?? '').trim();
  const note = String(formData.get('note') ?? '').trim();

  if (!name) return 'Укажите название проекта';
  if (!PROJECT_STATUSES.includes(status)) return 'Некорректный статус проекта';

  const [client, owner] = await Promise.all([
    prisma.client.findUnique({ where: { id: clientId } }),
    prisma.user.findFirst({ where: { id: ownerId, blocked: false } }),
  ]);
  if (!client) return 'Выберите заказчика';
  if (!owner) return 'Выберите ответственного';

  await prisma.project.update({
    where: { id: project.id },
    data: { name, clientId, ownerId, status, start, due, description, note },
  });

  await logHistory({
    entityType: 'project',
    entityId: project.id,
    userId: user.id,
    text: 'обновлены данные проекта',
  });

  revalidatePath('/projects');
  revalidatePath(`/project/${project.id}`);
  redirect(`/project/${project.id}`);
}

/** Новый этап проекта */
export async function createStage(
  _prev: string | null,
  formData: FormData,
): Promise<string | null> {
  const user = await requireUser();
  if (!can(user, 'projects.edit')) return 'Нет права редактировать проекты';

  const projectId = String(formData.get('projectId') ?? '');
  const project = await prisma.project.findFirst({ where: { id: projectId, deleted: false } });
  if (!project) return 'Проект не найден';

  const name = String(formData.get('name') ?? '').trim();
  const description = String(formData.get('description') ?? '').trim();
  const status = String(formData.get('status') ?? 'Новый');
  const responsibleId = String(formData.get('responsibleId') ?? '') || null;
  const start = String(formData.get('start') ?? '').trim() || null;
  const due = String(formData.get('due') ?? '').trim() || null;
  const budget = Math.max(0, parseInt(String(formData.get('budget') ?? '0'), 10) || 0);
  const comment = String(formData.get('comment') ?? '').trim();

  if (!name) return 'Укажите название этапа';
  if (!STAGE_STATUSES.includes(status)) return 'Некорректный статус этапа';

  if (responsibleId) {
    const responsible = await prisma.user.findFirst({
      where: { id: responsibleId, blocked: false },
      select: { id: true },
    });
    if (!responsible) return 'Ответственный не найден';
  }

  const last = await prisma.stage.aggregate({
    where: { projectId: project.id },
    _max: { position: true },
  });

  const stage = await prisma.stage.create({
    data: {
      projectId: project.id,
      name,
      description,
      status,
      responsibleId,
      start,
      due,
      budget,
      comment,
      position: (last._max.position ?? -1) + 1,
    },
  });

  await logHistory({
    entityType: 'project',
    entityId: project.id,
    userId: user.id,
    text: `добавлен этап «${stage.name}»`,
  });

  revalidatePath('/projects');
  revalidatePath(`/project/${project.id}`);
  redirect(`/project/${project.id}?tab=stages`);
}

/** Смена статуса этапа: право projects.edit, запись + история */
export async function setStageStatus(formData: FormData): Promise<void> {
  const user = await requireUser();
  if (!can(user, 'projects.edit')) return;

  const stageId = String(formData.get('stageId') || '');
  const status = String(formData.get('status') || '');
  if (!STAGE_STATUSES.includes(status)) return;

  const stage = await prisma.stage.findUnique({ where: { id: stageId } });
  if (!stage || stage.status === status) return;

  await prisma.stage.update({ where: { id: stageId }, data: { status } });

  await logHistory({
    entityType: 'project',
    entityId: stage.projectId,
    userId: user.id,
    text: `статус этапа «${stage.name}» изменён: «${stage.status}» → «${status}»`,
    field: 'status',
    oldValue: stage.status,
    newValue: status,
  });

  revalidatePath('/projects');
  revalidatePath(`/project/${stage.projectId}`);
}
