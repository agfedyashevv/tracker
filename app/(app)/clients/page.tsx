export const dynamic = 'force-dynamic';

import Link from 'next/link';
import type { CSSProperties } from 'react';
import { prisma } from '@/lib/db';
import { requireUser } from '@/lib/auth';
import { can } from '@/lib/perms';
import { money, plural } from '@/lib/format';
import { StatusChip } from '@/lib/ui';
import ClientModal from './client-modal';
import ArchiveClientButton from './archive-button';

const A: CSSProperties = { color: 'inherit', textDecoration: 'none' };

export default async function ClientsPage({
  searchParams,
}: {
  searchParams: Promise<{ client?: string; archived?: string }>;
}) {
  const user = await requireUser();

  if (!can(user, 'projects.view')) {
    return (
      <section className="screen is-active">
        <div className="card">
          <div className="empty">
            <span className="empty-ic">
              <svg className="ic">
                <use href="#i-building" />
              </svg>
            </span>
            <h3>Нет права просмотра заказчиков</h3>
            <p>Попросите администратора выдать право «Просмотр» в разделе «Команда».</p>
          </div>
        </div>
      </section>
    );
  }

  const sp = await searchParams;
  const showArchived = sp.archived === '1';

  const [allClients, projects] = await Promise.all([
    prisma.client.findMany({ orderBy: { name: 'asc' } }),
    prisma.project.findMany({
      where: { deleted: false },
      orderBy: { createdAt: 'asc' },
      include: {
        stages: {
          select: { budget: true, payments: { where: { deleted: false }, select: { amount: true } } },
        },
      },
    }),
  ]);

  const visible = allClients.filter((c) => c.archived === showArchived);
  const selected =
    visible.find((c) => c.id === sp.client) ??
    allClients.find((c) => c.id === sp.client && c.archived === showArchived) ??
    visible[0];

  const clientProjects = selected
    ? projects.filter((p) => p.clientId === selected.id)
    : [];
  const costOf = (list: typeof clientProjects) =>
    list.reduce(
      (acc, p) => acc + p.stages.reduce((a, s) => a + s.budget, 0),
      0,
    );
  const paidOf = (list: typeof clientProjects) =>
    list.reduce(
      (acc, p) =>
        acc + p.stages.reduce((a, s) => a + s.payments.reduce((b, x) => b + x.amount, 0), 0),
      0,
    );

  const canFinance = can(user, 'finance.view');
  const canCreate = can(user, 'projects.create');
  const canEdit = can(user, 'projects.edit');
  const canArchive = can(user, 'projects.archive');
  const canDelete = can(user, 'projects.delete');
  const archivedCount = allClients.filter((c) => c.archived).length;
  const totalCost = projects.reduce(
    (acc, p) => acc + p.stages.reduce((a, s) => a + s.budget, 0),
    0,
  );

  function clientStatus(clientId: string) {
    const first = projects.find((p) => p.clientId === clientId);
    return { status: first?.status ?? 'Новый' };
  }

  return (
    <section className="screen is-active">
      <div className="toolbar">
       {(archivedCount > 0 || showArchived) && (
          <div className="chips" style={{ marginLeft: 0 }}>
            <Link
              href="/clients"
              className={`chip${!showArchived ? ' is-on' : ''}`}
              style={A}
            >
              Активные <b>{allClients.length - archivedCount}</b>
            </Link>
            <Link
              href="/clients?archived=1"
              className={`chip${showArchived ? ' is-on' : ''}`}
              style={A}
            >
              Архив <b>{archivedCount}</b>
            </Link>
          </div>
        )}
        <span className="small">
          {canFinance
            ? `${allClients.length} ${plural(allClients.length, ['компания', 'компании', 'компаний'])} · ${money(totalCost)} в проектах`
            : `${allClients.length} ${plural(allClients.length, ['компания', 'компании', 'компаний'])}`}
        </span>
        {canCreate && <ClientModal variant="create" buttonClassName="btn primary push" />}
      </div>

      {visible.length === 0 ? (
        <div className="card">
          <div className="empty">
            <span className="empty-ic">
              <svg className="ic">
                <use href="#i-building" />
              </svg>
            </span>
            <h3>{showArchived ? 'В архиве пусто' : 'Заказчиков пока нет'}</h3>
            <p>
              {showArchived
                ? 'Архивированные заказчики появятся здесь вместе со своими проектами.'
                : 'Создайте первого заказчика, чтобы добавлять проекты, этапы и платежи.'}
            </p>
            {canCreate && !showArchived && <ClientModal variant="create" />}
          </div>
        </div>
      ) : (
        <div className="split">
          <section className="card">
            <div className="card-head">
              <div>
                <h2>{showArchived ? 'Архив заказчиков' : 'Заказчики'}</h2>
                <p>
                  {visible.length}{' '}
                  {plural(visible.length, ['компания', 'компании', 'компаний'])}
                  {canFinance && !showArchived && ` · ${money(totalCost)} в проектах`}
                </p>
              </div>
            </div>
            <div className="client-list">
              {visible.map((c) => {
                const list = projects.filter((p) => p.clientId === c.id);
                const st = clientStatus(c.id);
                return (
                  <Link
                    key={c.id}
                    href={`/clients?client=${c.id}${showArchived ? '&archived=1' : ''}`}
                    className={`client-row${selected?.id === c.id ? ' is-on' : ''}`}
                    style={A}
                  >
                    <span>
                      <span className="client-name">{c.name}</span>
                      <span className="client-contact" style={{ display: 'block' }}>
                        {c.contactName || 'Контакт не указан'}
                        {c.contactRole ? ` · ${c.contactRole}` : ''}
                      </span>
                    </span>
                    <span>
                      <StatusChip label={st.status} />
                    </span>
                    {canFinance && <span className="client-sum">{money(costOf(list))}</span>}
                  </Link>
                );
              })}
            </div>
          </section>

          {selected && (
            <section className="card client-card">
              <div className="client-head">
                <span className="client-mark">
                  <svg className="ic">
                    <use href="#i-building" />
                  </svg>
                </span>
                <div>
                  <h2>{selected.name}</h2>
                  <StatusChip label={clientStatus(selected.id).status} />
                </div>
                <div className="push" style={{ display: 'flex', gap: 6, marginLeft: 'auto' }}>
                  {canEdit && (
                    <ClientModal
                      variant="edit"
                      client={selected}
                      canDelete={canDelete && clientProjects.length === 0}
                    />
                  )}
                  {canArchive && (
                    <ArchiveClientButton
                      clientId={selected.id}
                      archived={selected.archived}
                      name={selected.name}
                    />
                  )}
                </div>
              </div>

              <div className="member-contacts">
                <span>
                  <svg className="ic">
                    <use href="#i-users" />
                  </svg>
                  {selected.contactName || 'Контакт не указан'}
                  {selected.contactRole ? ` · ${selected.contactRole}` : ''}
                </span>
                {selected.phone && (
                  <span>
                    <svg className="ic">
                      <use href="#i-phone" />
                    </svg>
                    {selected.phone}
                  </span>
                )}
                {selected.email && (
                  <span>
                    <svg className="ic">
                      <use href="#i-mail" />
                    </svg>
                    {selected.email}
                  </span>
                )}
                {selected.site && (
                  <span>
                    <svg className="ic">
                      <use href="#i-external" />
                    </svg>
                    <a href={selected.site} target="_blank" rel="noreferrer">
                      {selected.site}
                    </a>
                  </span>
                )}
              </div>

              <div className="member-stats">
                <div>
                  <span>Проектов</span>
                  <b>{clientProjects.length}</b>
                </div>
                {canFinance && (
                  <>
                    <div>
                      <span>Стоимость</span>
                      <b className="money" style={{ fontSize: 13 }}>
                        {money(costOf(clientProjects))}
                      </b>
                    </div>
                    <div>
                      <span>Оплачено</span>
                      <b className="money" style={{ fontSize: 13 }}>
                        {money(paidOf(clientProjects))}
                      </b>
                    </div>
                  </>
                )}
              </div>

              <div className="perm-head" style={{ marginTop: 16 }}>
                <h3>Проекты</h3>
              </div>
              <div className="client-projects">
                {clientProjects.length ? (
                  clientProjects.map((p) => (
                    <Link
                      key={p.id}
                      href={`/project/${p.id}`}
                      className="client-project"
                      style={A}
                    >
                      <StatusChip label={p.status} />
                      <span className="cp-name">{p.name}</span>
                      {canFinance && <span className="money">{money(costOf([p]))}</span>}
                    </Link>
                  ))
                ) : (
                  <p className="small" style={{ padding: '10px 0' }}>
                    Проектов пока нет
                  </p>
                )}
              </div>

              {selected.note && (
                <div className="client-note">
                  <h3>Комментарий</h3>
                  <p>{selected.note}</p>
                </div>
              )}
            </section>
          )}
        </div>
      )}
    </section>
  );
}
