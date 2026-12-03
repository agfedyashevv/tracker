import { getSessionUser } from '@/lib/auth';
import { can } from '@/lib/perms';
import { prisma } from '@/lib/db';
import { dateRu, todayIso } from '@/lib/format';

export const dynamic = 'force-dynamic';

/** CSV для Excel: разделитель «;», BOM, суммы без разделителей тысяч */
function cell(value: string | number): string {
  const s = String(value).replace(/"/g, '""');
  return /[";\n\r]/.test(s) ? `"${s}"` : s;
}

export async function GET(): Promise<Response> {
  const user = await getSessionUser();
  if (!user) return new Response('Требуется вход', { status: 401 });
  if (!can(user, 'finance.view')) {
    return new Response('Нет права просмотра финансов', { status: 403 });
  }

  const payments = await prisma.payment.findMany({
    where: { deleted: false },
    orderBy: [{ date: 'desc' }, { createdAt: 'desc' }],
    include: { client: true, project: true, stage: true, registeredBy: true },
  });

  const head = ['Дата', 'Заказчик', 'Проект', 'Этап', 'Сумма', 'Комментарий', 'Регистратор'];
  const rows = payments.map((p) => [
    dateRu(p.date),
    p.client.name,
    p.project.name,
    p.stage?.name ?? '',
    p.amount,
    p.comment,
    `${p.registeredBy.firstName} ${p.registeredBy.lastName}`,
  ]);

  const csv = [head, ...rows].map((r) => r.map(cell).join(';')).join('\r\n');
  return new Response('﻿' + csv, {
    headers: {
      'Content-Type': 'text/csv; charset=utf-8',
      'Content-Disposition': `attachment; filename="tb-payments-${todayIso()}.csv"`,
      'Cache-Control': 'no-store',
    },
  });
}
