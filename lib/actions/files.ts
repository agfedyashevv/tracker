'use server';

// Действия экрана «Файлы»: загрузка в uploads/ и удаление файла.
import { revalidatePath } from 'next/cache';
import { mkdir, writeFile, unlink } from 'fs/promises';
import { join } from 'path';
import { requireUser } from '@/lib/auth';
import { can } from '@/lib/perms';
import { prisma } from '@/lib/db';
import { esc } from '@/lib/format';
import { logHistory, logAction } from '@/lib/history';

export type FileFormState = { ok?: boolean; error?: string } | null;

const MAX_SIZE = 50 * 1024 * 1024; // лимит одного файла — 50 МБ

/** Загрузка файла: имя на диске = id записи + оригинальное расширение */
export async function uploadFile(
  _prev: FileFormState,
  formData: FormData,
): Promise<FileFormState> {
  const user = await requireUser();
  if (!can(user, 'files.upload')) return { error: 'Нет права загружать файлы' };

  const file = formData.get('file');
  if (!(file instanceof File) || file.size === 0) return { error: 'Сначала выберите файл' };
  if (file.size > MAX_SIZE) return { error: 'Файл больше 50 МБ' };

  const projectId = String(formData.get('projectId') ?? '');
  const project = await prisma.project.findFirst({ where: { id: projectId, deleted: false } });
  if (!project) return { error: 'Проект не найден' };

  const dot = file.name.lastIndexOf('.');
  const ext = dot > 0 ? file.name.slice(dot) : '';
  const record = await prisma.file.create({
    data: { name: file.name, size: file.size, mime: file.type || '', path: '', uploaderId: user.id },
  });

  const filename = `${record.id}${ext}`;
  try {
    const dir = join(process.cwd(), 'uploads');
    await mkdir(dir, { recursive: true });
    await writeFile(join(dir, filename), Buffer.from(await file.arrayBuffer()));
  } catch {
    await prisma.file.delete({ where: { id: record.id } });
    return { error: 'Не удалось сохранить файл на диске' };
  }

  await prisma.file.update({ where: { id: record.id }, data: { path: filename } });
  await prisma.fileLink.create({
    data: { fileId: record.id, entityType: 'project', entityId: project.id },
  });
  await logHistory({
    entityType: 'file',
    entityId: record.id,
    userId: user.id,
    text: `загружен файл «${file.name}» в проект «${project.name}»`,
  });
  await logAction({
    userId: user.id,
    type: 'file',
    entity: record.id,
    text: `Загрузка файла «${file.name}» — проект «${project.name}»`,
  });

  revalidatePath('/files');
  revalidatePath(`/project/${project.id}`);
  return { ok: true };
}

/** Удаление файла: запись, все связи и файл на диске */
export async function deleteFile(formData: FormData): Promise<void> {
  const user = await requireUser();
  if (!can(user, 'files.delete')) return;

  const id = String(formData.get('fileId') ?? '');
  const file = await prisma.file.findUnique({ where: { id } });
  if (!file) return;

  await logHistory({
    entityType: 'file',
    entityId: file.id,
    userId: user.id,
    text: `удалён файл «${file.name}»`,
  });
  await logAction({
    userId: user.id,
    type: 'delete',
    entity: file.id,
    text: `Удалён файл «${file.name}»`,
  });

  // Каскадом уходят и связи FileLink
  await prisma.file.delete({ where: { id: file.id } });

  if (file.path) {
    const abs = file.path.startsWith('uploads/')
      ? join(process.cwd(), file.path)
      : join(process.cwd(), 'uploads', file.path);
    try {
      await unlink(abs);
    } catch {
      // файла на диске уже нет — удалять нечего
    }
  }

  revalidatePath('/files');
}
