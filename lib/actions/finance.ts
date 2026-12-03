'use server';

// Действия экрана «Платежи»: регистрация поступления с проверкой прав,
// записью истории и уведомлением владельца проекта.
import { revalidatePath } from 'next/cache';
import { requireUser } from '@/lib/auth';
import { can } from '@/lib/perms';
import { prisma } from '@/lib/db';
import { money, dateRu, esc } from '@/lib/format';
import { logHistory, logAction, notify } from '@/lib/history';

export type PaymentFormState = { ok?: boolean; error?: string } | null;

/** Регистрация платежа: форма модалки «Новый платёж» */
export async function createPayment(
  _prev: PaymentFormState,
  formData: FormData,
): Promise<PaymentFormState> {
  const user = await requireUser();
  if (!can(user, 'finance.add')) return { error: 'Нет права добавлять платежи' };

  const projectId = String(formData.get('projectId') ?? '');
  const stageId = String(formData.get('stageId') ?? '');
  const amount = Math.round(Number(formData.get('amount')));
  const date = String(formData.get('date') ?? '');
  const comment = String(formData.get('comment') ?? '').trim();

  if (!projectId) return { error: 'Выберите проект' };
  if (!Number.isFinite(amount) || amount <= 0) return { error: 'Укажите сумму больше нуля' };
  if (!/^\d{4}-\d{2}-\d{2}$/.test(date)) return { error: 'Укажите дату поступления' };

  const project = await prisma.project.findFirst({
    where: { id: projectId, deleted: false },
    include: { stages: true },
  });
  if (!project) return { error: 'Проект не найден' };

  const stage = project.stages.find((s) => s.id === stageId);
  if (stageId && !stage) return { error: 'Этап не принадлежит выбранному проекту' };

  const payment = await prisma.payment.create({
    data: {
      amount,
      date,
      comment,
      clientId: project.clientId,
      projectId: project.id,
      stageId: stage?.id ?? null,
      registeredById: user.id,
    },
  });

  const stageLabel = stage ? ` по этапу «${stage.name}»` : '';
  await logHistory({
    entityType: 'payment',
    entityId: payment.id,
    userId: user.id,
    text: `зарегистрирован платёж ${money(amount)}${stageLabel}`,
  });
  await logAction({
    userId: user.id,
    type: 'payment',
    entity: payment.id,
    text: `Новый платёж ${money(amount)} — проект «${project.name}»`,
  });
  await notify({
    userId: project.ownerId,
    type: 'finance',
    icon: 'wallet',
    tone: 'green',
    pref: 'finance',
    text: `Поступил платёж <b>${money(amount)}</b> по проекту «${esc(project.name)}»`,
    meta: stage ? `Этап «${esc(stage.name)}» · ${dateRu(date)}` : dateRu(date),
    link: `/finance?payment=${payment.id}`,
  });

  revalidatePath('/finance');
  return { ok: true };
}
