import Link from 'next/link';
import { Fragment } from 'react';
import { requireUser } from '@/lib/auth';
import { can } from '@/lib/perms';
import { prisma } from '@/lib/db';
import { money, dateRu, plural } from '@/lib/format';
import { StatusChip, payState } from '@/lib/ui';
import NewPayment from './new-payment';
import FinanceFocus from './finance-focus';

export const dynamic = 'force-dynamic';

const FIN_KEYS = ['all', 'unpaid', 'partial', 'paid', 'over'] as const;
type FinKey = (typeof FIN_KEYS)[number];

const NOM_MONTHS = [
  'январь', 'февраль', 'март', 'апрель', 'май', 'июнь',
  'июль', 'август', 'сентябрь', 'октябрь', 'ноябрь', 'декабрь',
];

function monthLabel(iso: string): string {
  const [y, m] = iso.split('-');
  return `${NOM_MONTHS[Number(m) - 1] ?? ''} ${y}`;
}

function PaymentStatusChip() {
  // В базе нет отдельного статуса: любой сохранённый платёж проведён
  return (
    <span className="status s-done" style={{ height: 20, fontSize: 10 }}>
      <i />
      Проведён
    </span>
  );
}

export default async function FinancePage({
  searchParams,
}: {
  searchParams: Promise<{ fin?: string; payment?: string }>;
}) {
  const user = await requireUser();

  if (!can(user, 'finance.view')) {
    return (
      <section className="screen is-active">
        <div className="card">
          <div className="empty">
            <span className="empty-ic">
              <svg className="ic">
                <use href="#i-wallet" />
              </svg>
            </span>
            <h3>Нет права просмотра финансов</h3>
            <p>Попросите администратора выдать право «Просмотр финансов» в разделе «Команда».</p>
          </div>
        </div>
      </section>
    );
  }

  const sp = await searchParams;
  const fin: FinKey = (FIN_KEYS as readonly string[]).includes(sp.fin ?? '')
    ? (sp.fin as FinKey)
    : 'all';

  const [projects, payments] = await Promise.all([
    prisma.project.findMany({
      where: { deleted: false },
      orderBy: [{ createdAt: 'asc' }, { name: 'asc' }],
      include: {
        client: true,
        stages: { orderBy: { position: 'asc' }, include: { responsible: true } },
      },
    }),
    prisma.payment.findMany({
      where: { deleted: false },
      orderBy: [{ date: 'desc' }, { createdAt: 'desc' }],
      include: { client: true, project: true, stage: true, registeredBy: true },
    }),
  ]);

  // Оплачено по этапу — сумма платежей, привязанных к этапу
  const paidByStage = new Map<string, number>();
  for (const p of payments) {
    if (p.stageId) paidByStage.set(p.stageId, (paidByStage.get(p.stageId) ?? 0) + p.amount);
  }
  const stagePaid = (stageId: string) => paidByStage.get(stageId) ?? 0;

  // Сводка — как financeTotals() в макете (строки 1355–1365)
  let cost = 0;
  let received = 0;
  let capped = 0;
  let over = 0;
  let stageCount = 0;
  for (const p of projects) {
    for (const s of p.stages) {
      const paid = stagePaid(s.id);
      cost += s.budget;
      received += paid;
      stageCount++;
      if (paid > s.budget) over += paid - s.budget;
      capped += Math.min(paid, s.budget);
    }
  }
  const left = cost - capped;
  const pct = cost ? Math.round((capped / cost) * 100) : 0;

  // Чипы-фильтры: считаются по этапам всех проектов
  const stageItems = projects.flatMap((p) => p.stages.map((stage) => ({ stage, project: p })));
  const countBy = (key: FinKey) =>
    key === 'all'
      ? stageItems.length
      : stageItems.filter(
          (x) => payState(stagePaid(x.stage.id), x.stage.budget).key === key,
        ).length;
  const filters = [
    { key: 'all' as const, label: 'Все' },
    { key: 'unpaid' as const, label: 'Не оплачено' },
    { key: 'partial' as const, label: 'Частично' },
    { key: 'paid' as const, label: 'Оплачено' },
    { key: 'over' as const, label: 'Переплата' },
  ].map((f) => ({ ...f, count: countBy(f.key) }));

  // Группы проектов: внутри — этапы, прошедшие фильтр
  const groups = projects
    .map((p) => ({
      project: p,
      stages: p.stages.filter(
        (s) => fin === 'all' || payState(stagePaid(s.id), s.budget).key === fin,
      ),
    }))
    .filter((g) => g.stages.length > 0);

  const canAdd = can(user, 'finance.add');
  const paymentProjects = projects.map((p) => ({
    id: p.id,
    name: p.name,
    stages: p.stages.map((s) => ({ id: s.id, name: s.name })),
  }));

  const paymentsSub = payments[0]
    ? `Поступления за ${monthLabel(payments[0].date)}`
    : 'Поступлений пока нет';

  return (
    <section className="screen is-active">
      <FinanceFocus paymentId={sp.payment} />
      <section className="kpi-strip kpi-4" aria-label="Финансовые показатели">
        <div className="kpi">
          <span>Стоимость проектов</span>
          <strong>{money(cost)}</strong>
          <small>
            {stageCount} {plural(stageCount, ['этап', 'этапа', 'этапов'])} в {projects.length}{' '}
            {plural(projects.length, ['проекте', 'проектах', 'проектах'])}
          </small>
        </div>
        <div className="kpi">
          <span>Получено</span>
          <strong>{money(received)}</strong>
          <small>{pct}% стоимости</small>
        </div>
        <div className="kpi">
          <span>Осталось получить</span>
          <strong>{money(left)}</strong>
          <small>по бюджетам этапов</small>
        </div>
        <div className={`kpi${over ? ' is-alert' : ''}`}>
          <span>Переплаты</span>
          <strong>{over ? money(over) : '0 ₽'}</strong>
          <small>{over ? 'зачесть или вернуть' : 'переплат нет'}</small>
        </div>
      </section>

      <div className="fin-note">
        <svg className="ic">
          <use href="#i-info" />
        </svg>
        <span>
          Остаток считается по бюджетам этапов без учёта переплаты. Фактически поступило{' '}
          {money(received)}, из них {money(over)} — сверх бюджета.
        </span>
      </div>

      <div className="toolbar">
        <div className="chips">
          {filters.map((f) => (
            <Link
              key={f.key}
              href={`/finance?fin=${f.key}`}
              className={`chip${fin === f.key ? ' is-on' : ''}`}
            >
              {f.label} <b>{f.count}</b>
            </Link>
          ))}
        </div>
        {canAdd && <NewPayment projects={paymentProjects} />}
      </div>

      <div className="card" style={{ marginBottom: 16 }}>
        <div className="card-head">
          <div>
            <h2>Этапы и оплата</h2>
            <p>Сгруппировано по проектам: этап, бюджет, оплата и остаток</p>
          </div>
          <span className="perm">Право: просмотр</span>
        </div>
        <div className="tbl-scroll">
          <table className="tbl tbl-stages">
            <thead>
              <tr>
                <th className="c-fstage">Этап</th>
                <th className="c-date">Срок</th>
                <th className="c-budget num">Бюджет</th>
                <th className="c-paid num">Оплачено</th>
                <th className="c-left num">Остаток</th>
                <th className="c-pay">Статус оплаты</th>
              </tr>
            </thead>
            <tbody>
              {groups.length === 0 && (
                <tr>
                  <td colSpan={6} style={{ padding: 0 }}>
                    <div className="empty">
                      <span className="empty-ic">
                        <svg className="ic">
                          <use href="#i-wallet" />
                        </svg>
                      </span>
                      <h3>Этапов с таким статусом нет</h3>
                      <p>Измените фильтр, чтобы увидеть остальные этапы.</p>
                    </div>
                  </td>
                </tr>
              )}
              {groups.map((g) => {
                const gPaid = g.stages.reduce((a, s) => a + stagePaid(s.id), 0);
                const gCost = g.stages.reduce((a, s) => a + s.budget, 0);
                return (
                  <Fragment key={g.project.id}>
                    <tr className="group-row">
                      <td colSpan={6}>
                        <div className="group-cell">
                          <StatusChip label={g.project.status} />
                          <b>{g.project.name}</b>
                          <span className="grp-meta">
                            {g.stages.length}{' '}
                            {plural(g.stages.length, ['этап', 'этапа', 'этапов'])} · оплачено{' '}
                            {money(gPaid)} из {money(gCost)}
                          </span>
                        </div>
                      </td>
                    </tr>
                    {g.stages.map((s) => {
                      const paid = stagePaid(s.id);
                      const ps = payState(paid, s.budget);
                      const stageLeft = s.budget - paid;
                      return (
                        <tr key={s.id} className={`stage-data${stageLeft < 0 ? ' is-over' : ''}`}>
                          <td className="c-fstage">
                            <b>{s.name}</b>
                            <span>
                              {s.responsible
                                ? `${s.responsible.firstName} ${s.responsible.lastName}`
                                : '—'}
                            </span>
                          </td>
                          <td className="c-date">{dateRu(s.due)}</td>
                          <td className="c-budget num">{money(s.budget)}</td>
                          <td className="c-paid num">{money(paid)}</td>
                          <td className="c-left num">
                            {stageLeft < 0 ? (
                              <span className="neg">−{money(Math.abs(stageLeft))}</span>
                            ) : (
                              money(stageLeft)
                            )}
                          </td>
                          <td className="c-pay">
                            <span className={`pay ${ps.cls}`}>{ps.label}</span>
                          </td>
                        </tr>
                      );
                    })}
                  </Fragment>
                );
              })}
            </tbody>
          </table>
        </div>
      </div>

      <div className="card">
        <div className="card-head">
          <div>
            <h2>Платежи</h2>
            <p>{paymentsSub}</p>
          </div>
          <a
            className="btn secondary sm"
            href="/finance/export"
            title="Скачать все платежи в CSV для Excel"
          >
            <svg className="ic">
              <use href="#i-upload" />
            </svg>
            Экспорт CSV
          </a>
        </div>
        <div className="tbl-scroll">
          <table className="tbl tbl-payments">
            <thead>
              <tr>
                <th className="c-date">Дата</th>
                <th className="c-client">Заказчик</th>
                <th>Проект / этап</th>
                <th className="c-sum" style={{ textAlign: 'right' }}>
                  Сумма
                </th>
                <th className="c-invoice">Счёт</th>
                <th className="c-who">Кто внёс</th>
                <th>Статус</th>
              </tr>
            </thead>
            <tbody>
              {payments.length === 0 && (
                <tr>
                  <td colSpan={7} className="empty-cell">
                    Платежей пока нет
                  </td>
                </tr>
              )}
              {payments.map((p) => (
                <tr key={p.id} data-payment={p.id}>
                  <td className="c-date" style={{ whiteSpace: 'nowrap' }}>
                    {dateRu(p.date)}
                  </td>
                  <td className="c-client">{p.client.name}</td>
                  <td className="cell-title">
                    <b>{p.stage?.name ?? p.project.name}</b>
                    <span>{p.project.name}</span>
                  </td>
                  <td className="c-sum num">{money(p.amount)}</td>
                  <td className="c-invoice">{p.comment || '—'}</td>
                  <td className="c-who">
                    {p.registeredBy.firstName} {p.registeredBy.lastName}
                  </td>
                  <td>
                    <PaymentStatusChip />
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </div>
    </section>
  );
}
