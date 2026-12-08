'use server';

// Действия раздела «Мои задачи»: создание, редактирование, Kanban,
// подзадачи и комментарии. Права проверяются на сервере (ТЗ 2.3).
import { redirect } from 'next/navigation';
import { revalidatePath } from 'next/cache';
import { prisma } from '@/lib/db';
import { requireUser, fullName } from '@/lib/auth';
import { can, isViewer } from '@/lib/perms';
import { dateRu, esc } from '@/lib/format';
import { logHistory, logAction, notify } from '@/lib/history';
import { setTaskPrefs, type TaskPrefs } from '@/lib/prefs';

const STATUSES = ['К выполнению', 'В работе', 'На проверке', 'Выполнено'];
const PRIORITIES = ['Низкий', 'Обычный', 'Высокий', 'Срочный'];

function refresh(task: { id: string; projectId: string }) {
  revalidatePath('/tasks');
  revalidatePath('/home');
  revalidatePath('/projects');
  revalidatePath(`/project/${task.projectId}`);
}

/** Создание задачи из модального окна */
export async function createTask(
  _prev: string | null,
  formData: FormData,
): Promise<string | null> {
  const user = await requireUser();
  if (!can(user, 'tasks.create')) return 'Нет права создавать задачи';

  const title = String(formData.get('title') ?? '').trim();
  if (!title) return 'Укажите название задачи';

  const projectId = String(formData.get('projectId') ?? '');
  const stageId = String(formData.get('stageId') ?? '');
  const assigneeId = String(formData.get('assigneeId') ?? '') || user.id;
  const priority = String(formData.get('priority') ?? 'Обычный');
  const due = String(formData.get('due') ?? '').trim() || null;
  const description = String(formData.get('description') ?? '').trim();

  if (!PRIORITIES.includes(priority)) return 'Некорректный приоритет';

  const project = await prisma.project.findFirst({
    where: { id: projectId, deleted: false },
    include: { stages: { select: { id: true, projectId: true, name: true } } },
  });
  if (!project) return 'Выберите проект';

  const stage = stageId ? project.stages.find((s) => s.id === stageId) : null;
  if (stageId && !stage) return 'Этап не принадлежит выбранному проекту';

  const assignee = await prisma.user.findFirst({
    where: { id: assigneeId, blocked: false },
    select: { id: true, firstName: true, lastName: true },
  });
  if (!assignee) return 'Выберите ответственного';

  const last = await prisma.task.aggregate({
    where: { projectId: project.id, parentId: null },
    _max: { position: true },
  });

  const task = await prisma.task.create({
    data: {
      title,
      description,
      projectId: project.id,
      stageId: stage?.id ?? null,
      assigneeId: assignee.id,
      priority,
      status: 'К выполнению',
      due,
      position: (last._max.position ?? -1) + 1,
    },
  });

  await logHistory({
    entityType: 'task',
    entityId: task.id,
    userId: user.id,
    text: `создана задача «${title}»`,
  });

  if (assignee.id !== user.id) {
    await notify({
      userId: assignee.id,
      type: 'task',
      icon: 'check-square',
      tone: 'blue',
      pref: 'assign',
      text: `Вы назначены ответственным за «${esc(title)}»`,
      meta: `Проект «${esc(project.name)}»${stage ? ` · этап «${esc(stage.name)}»` : ''}`,
      link: `/tasks?task=${task.id}`,
    });
  }

  refresh(task);
  const returnTo = String(formData.get('returnTo') ?? '');
  if (returnTo.startsWith('/') && !returnTo.startsWith('//')) {
    redirect(returnTo);
  }
  redirect(`/tasks?task=${task.id}`);
}

/** Сохранение карточки задачи: поля, наблюдатели и теги */
export async function updateTask(formData: FormData): Promise<void> {
  const user = await requireUser();
  if (!can(user, 'tasks.edit')) return;

  const taskId = String(formData.get('taskId') ?? '');
  const task = await prisma.task.findUnique({
    where: { id: taskId },
    include: {
      project: { select: { name: true } },
      assignee: { select: { id: true, firstName: true, lastName: true } },
    },
  });
  if (!task) return;

  const status = String(formData.get('status') ?? task.status);
  const priority = String(formData.get('priority') ?? task.priority);
  const assigneeId = String(formData.get('assigneeId') ?? '') || null;
  const due = String(formData.get('due') ?? '').trim() || null;
  const description = String(formData.get('description') ?? '').trim();

  if (!STATUSES.includes(status) || !PRIORITIES.includes(priority)) return;

  const assignee = assigneeId
    ? await prisma.user.findFirst({
        where: { id: assigneeId, blocked: false },
        select: { id: true, firstName: true, lastName: true },
      })
    : null;
  if (assigneeId && !assignee) return;

  const participantIds = formData
    .getAll('participants')
    .map(String)
    .filter(Boolean);
  const tagIds = formData.getAll('tagIds').map(String).filter(Boolean);

  const existingUsers = await prisma.user.findMany({
    where: { id: { in: participantIds }, blocked: false },
    select: { id: true },
  });
  const existingTags = await prisma.tag.findMany({
    where: { id: { in: tagIds } },
    select: { id: true },
  });

  await prisma.$transaction([
    prisma.task.update({
      where: { id: task.id },
      data: {
        status,
        priority,
        assigneeId: assignee?.id ?? null,
        due,
        description,
        participants: {
          deleteMany: {},
          create: existingUsers.map((u) => ({ userId: u.id })),
        },
        tags: {
          deleteMany: {},
          create: existingTags.map((t) => ({ tagId: t.id })),
        },
      },
    }),
  ]);

  if (priority !== task.priority) {
    await logHistory({
      entityType: 'task',
      entityId: task.id,
      userId: user.id,
      text: `приоритет изменён: «${task.priority}» → «${priority}»`,
      field: 'priority',
      oldValue: task.priority,
      newValue: priority,
    });
  }

  if (status !== task.status) {
    await logHistory({
      entityType: 'task',
      entityId: task.id,
      userId: user.id,
      text: `статус изменён на «${status}»`,
      field: 'status',
      oldValue: task.status,
      newValue: status,
    });
    if (task.assignee && task.assignee.id !== user.id) {
      await notify({
        userId: task.assignee.id,
        type: 'task',
        icon: 'refresh',
        tone: 'blue',
        pref: 'status',
        text: `Статус задачи «${esc(task.title)}» изменён на «${esc(status)}»`,
        meta: `Проект «${esc(task.project.name)}»`,
        link: `/tasks?task=${task.id}`,
      });
    }
  }

  if ((task.assigneeId ?? null) !== (assignee?.id ?? null)) {
    await logHistory({
      entityType: 'task',
      entityId: task.id,
      userId: user.id,
      text: assignee
        ? `назначен ответственный ${fullName(assignee)}`
        : 'ответственный снят',
      field: 'assignee',
      oldValue: task.assignee ? fullName(task.assignee) : null,
      newValue: assignee ? fullName(assignee) : null,
    });
    if (assignee && assignee.id !== user.id) {
      await notify({
        userId: assignee.id,
        type: 'task',
        icon: 'check-square',
        tone: 'blue',
        pref: 'assign',
        text: `Вы назначены ответственным за «${esc(task.title)}»`,
        meta: `Проект «${esc(task.project.name)}»`,
        link: `/tasks?task=${task.id}`,
      });
    }
  }

  if ((task.due ?? null) !== due) {
    await logHistory({
      entityType: 'task',
      entityId: task.id,
      userId: user.id,
      text: `срок изменён: ${dateRu(task.due) || 'без срока'} → ${dateRu(due) || 'без срока'}`,
      field: 'due',
      oldValue: task.due,
      newValue: due,
    });
  }

  if (task.description !== description) {
    await logHistory({
      entityType: 'task',
      entityId: task.id,
      userId: user.id,
      text: 'описание обновлено',
      field: 'description',
    });
  }

  refresh(task);
}

/** Перетаскивание на Kanban: смена статуса и позиция в конце колонки */
export async function moveTask(taskId: string, status: string): Promise<void> {
  const user = await requireUser();
  if (!can(user, 'tasks.edit')) return;
  if (!STATUSES.includes(status)) return;

  const task = await prisma.task.findUnique({
    where: { id: taskId },
    include: {
      project: { select: { name: true } },
      assignee: { select: { id: true } },
    },
  });
  if (!task || task.status === status) return;

  const last = await prisma.task.aggregate({
    where: { projectId: task.projectId, parentId: null, status },
    _max: { position: true },
  });

  await prisma.task.update({
    where: { id: task.id },
    data: { status, position: (last._max.position ?? -1) + 1 },
  });

  await logHistory({
    entityType: 'task',
    entityId: task.id,
    userId: user.id,
    text: `статус изменён на «${status}»`,
    field: 'status',
    oldValue: task.status,
    newValue: status,
  });

  if (task.assignee && task.assignee.id !== user.id) {
    await notify({
      userId: task.assignee.id,
      type: 'task',
      icon: 'refresh',
      tone: 'blue',
      pref: 'status',
      text: `Статус задачи «${esc(task.title)}» изменён на «${esc(status)}»`,
      meta: `Проект «${esc(task.project.name)}»`,
      link: `/tasks?task=${task.id}`,
    });
  }

  refresh(task);
}

/** Отметка подзадачи в карточке задачи */
export async function toggleSubtask(subtaskId: string, done: boolean): Promise<void> {
  const user = await requireUser();
  if (!can(user, 'tasks.edit')) return;

  const subtask = await prisma.task.findUnique({ where: { id: subtaskId } });
  if (!subtask || !subtask.parentId) return;

  await prisma.task.update({
    where: { id: subtask.id },
    data: { status: done ? 'Выполнено' : 'К выполнению' },
  });

  refresh(subtask);
}

/** Новая подзадача в карточке задачи */
export async function addSubtask(formData: FormData): Promise<void> {
  const user = await requireUser();
  if (!can(user, 'tasks.create')) return;

  const parentId = String(formData.get('parentId') ?? '');
  const title = String(formData.get('title') ?? '').trim();
  if (!title) return;

  const parent = await prisma.task.findUnique({ where: { id: parentId } });
  if (!parent || parent.parentId) return;

  const last = await prisma.task.aggregate({
    where: { parentId: parent.id },
    _max: { position: true },
  });

  await prisma.task.create({
    data: {
      title,
      projectId: parent.projectId,
      stageId: parent.stageId,
      parentId: parent.id,
      assigneeId: parent.assigneeId,
      status: 'К выполнению',
      priority: parent.priority,
      position: (last._max.position ?? -1) + 1,
    },
  });

  await logHistory({
    entityType: 'task',
    entityId: parent.id,
    userId: user.id,
    text: `добавлена подзадача «${title}»`,
  });

  refresh(parent);
}

/** Новый комментарий к задаче */
export async function addComment(formData: FormData): Promise<void> {
  const user = await requireUser();
  if (!can(user, 'tasks.view') || isViewer(user)) return;

  const taskId = String(formData.get('taskId') ?? '');
  const text = String(formData.get('text') ?? '').trim();
  if (!text) return;

  const task = await prisma.task.findUnique({ where: { id: taskId } });
  if (!task) return;

  await prisma.comment.create({
    data: { taskId: task.id, userId: user.id, text },
  });
  await logHistory({
    entityType: 'task',
    entityId: task.id,
    userId: user.id,
    text: 'добавлен комментарий',
  });

  refresh(task);
}

/** Удаление своего комментария (ТЗ 9.1); администратор удаляет любой */
export async function deleteComment(formData: FormData): Promise<void> {
  const user = await requireUser();
  if (isViewer(user)) return;
  const commentId = String(formData.get('commentId') ?? '');
  const comment = await prisma.comment.findUnique({
    where: { id: commentId },
    include: { task: true },
  });
  if (!comment) return;
  if (comment.userId !== user.id && user.role !== 'Администратор') return;

  await prisma.comment.delete({ where: { id: comment.id } });
  await logHistory({
    entityType: 'task',
    entityId: comment.task.id,
    userId: user.id,
    text: 'комментарий удалён',
  });
  refresh(comment.task);
}

/** Запоминает выбранный вид и фильтры раздела «Мои задачи» */
export async function saveTaskView(prefs: Partial<TaskPrefs>): Promise<void> {
  const user = await requireUser();
  await setTaskPrefs(user.id, prefs);
}

/** Удаление задачи вместе с подзадачами и комментариями */
export async function deleteTask(formData: FormData): Promise<void> {
  const user = await requireUser();
  if (!can(user, 'tasks.delete')) return;

  const taskId = String(formData.get('taskId') ?? '');
  const task = await prisma.task.findUnique({ where: { id: taskId } });
  if (!task) return;

  await logAction({
    userId: user.id,
    type: 'delete',
    entity: task.id,
    text: `Удалена задача «${task.title}»`,
  });
  await prisma.task.delete({ where: { id: task.id } });

  refresh(task);
  redirect('/tasks');
}
