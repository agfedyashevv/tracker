import { redirect } from 'next/navigation';
import { readFile } from 'fs/promises';
import { join } from 'path';
import { getSessionUser } from '@/lib/auth';
import { can } from '@/lib/perms';
import { prisma } from '@/lib/db';

// Скачивание файла из uploads/: право files.view, отдача с диска
export async function GET(
  _req: Request,
  { params }: { params: Promise<{ id: string }> },
) {
  const user = await getSessionUser();
  if (!user) redirect('/login');
  if (!can(user, 'files.view')) {
    return new Response('Нет права просмотра файлов', { status: 403 });
  }

  const { id } = await params;
  const file = await prisma.file.findUnique({ where: { id } });
  if (!file) return new Response('Файл не найден', { status: 404 });
  if (!file.path) return new Response('Файл не найден на диске', { status: 404 });

  const abs = file.path.startsWith('uploads/')
    ? join(process.cwd(), file.path)
    : join(process.cwd(), 'uploads', file.path);

  try {
    const buf = await readFile(abs);
    return new Response(new Uint8Array(buf), {
      headers: {
        'Content-Type': file.mime || 'application/octet-stream',
        'Content-Disposition': `attachment; filename*=UTF-8''${encodeURIComponent(file.name)}`,
        'Content-Length': String(buf.length),
      },
    });
  } catch {
    return new Response('Файл не найден на диске', { status: 404 });
  }
}
