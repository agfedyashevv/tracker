export const dynamic = 'force-dynamic';

import Link from 'next/link';
import type { CSSProperties } from 'react';
import { prisma } from '@/lib/db';
import { requireUser } from '@/lib/auth';
import { can, effectivePerms } from '@/lib/perms';
import { todayIso } from '@/lib/format';
import { timezoneLabel } from '@/lib/timezone';
import { Avatar, StatusChip } from '@/lib/ui';
import InviteUser from './invite-user';
import PermsForm from './perms-form';
import BlockButton from './block-button';

const A: CSSProperties = { color: 'inherit', textDecoration: 'none' };

export default async function TeamPage({
  searchParams,
}: {
  searchParams: Promise<{ member?: string }>;
}) {
  const user = await requireUser();

  if (!can(user, 'team.view')) {
    return (
      <section className="screen is-active">
        <div className="card">
          <div className="empty">
            <span className="empty-ic">
              <svg className="ic">
                <use href="#i-users" />
              </svg>
            </span>
            <h3>Нет доступа к команде</h3>
            <p>Попросите администратора выдать право «Просмотр» в разделе «Команда».</p>
          </div>
        </div>
      </section>
    );
  }

  const sp = await searchParams;
  const today = todayIso();

  const users = await prisma.user.findMany({ orderBy: { createdAt: 'asc' } });
  // По умолчанию открываем карточку текущего пользователя
  const member = users.find((u) => u.id === sp.member) ?? users.find((u) => u.id === user.id) ?? users[0];

  const [activeRows, workRows, reviewRows, lateRows] = await Promise.all([
    prisma.task.groupBy({
      by: ['assigneeId'],
      where: { parentId: null, status: { in: ['В работе', 'На проверке'] } },
      _count: { _all: true },
    }),
    prisma.task.groupBy({
      by: ['assigneeId'],
      where: { parentId: null, status: 'В работе' },
      _count: { _all: true },
    }),
    prisma.task.groupBy({
      by: ['assigneeId'],
      where: { parentId: null, status: 'На проверке' },
      _count: { _all: true },
    }),
    prisma.task.groupBy({
      by: ['assigneeId'],
      where: { parentId: null, status: { not: 'Выполнено' }, due: { lt: today } },
      _count: { _all: true },
    }),
  ]);
  const activeMap = new Map(activeRows.map((r) => [r.assigneeId, r._count._all]));
  const workMap = new Map(workRows.map((r) => [r.assigneeId, r._count._all]));
  const reviewMap = new Map(reviewRows.map((r) => [r.assigneeId, r._count._all]));
  const lateMap = new Map(lateRows.map((r) => [r.assigneeId, r._count._all]));

  const canManage = can(user, 'team.manage');
  const canPerms = can(user, 'team.permissions');

  const perms = member ? effectivePerms(member) : [];
  // Супер-админ может менять всех, кроме себя; обычный админ — не другого админа
  const permsEditable =
    canPerms &&
    !!member &&
    !member.superAdmin &&
    (member.role !== 'Администратор' || user.superAdmin);

  return (
    <section className="screen is-active">
      <div className="split">
        <section className="card">
          <div className="card-head">
            <div>
              <h2>Команда</h2>
              <p>
                {users.length} сотрудников · загрузка на неделю
              </p>
            </div>
            {canManage && <InviteUser />}
          </div>
          <div className="team-list team-select">
            {users.map((u) => {
              const active = activeMap.get(u.id) ?? 0;
              const late = lateMap.get(u.id) ?? 0;
              const pct = Math.min(100, Math.round((active / u.loadLimit) * 100));
              return (
                <Link
                  key={u.id}
                  href={`/team?member=${u.id}`}
                  className={`team-row${member?.id === u.id ? ' is-on' : ''}`}
                  style={A}
                >
                  <Avatar user={u} cls="xs" />
                  <span className="team-body">
                    <span className="team-name">
                      <span className="team-who">
                        {u.firstName} {u.lastName}
                        {u.id === user.id ? ' (я)' : ''}
                        {u.role === 'Администратор' && (
                          <span
                            className="admin-mark"
                            title={u.superAdmin ? 'Супер-администратор' : 'Администратор'}
                          >
                            {u.superAdmin ? 'Супер-админ' : 'Админ'}
                          </span>
                        )}
                      </span>
                      <span>{u.blocked ? 'Заблокирован' : u.position || 'Сотрудник'}</span>
                    </span>
                    <span className="bar">
                      <i style={{ width: `${pct}%` }} />
                    </span>
                  </span>
                  <span
                    className="team-count"
                    title={`${active} из ${u.loadLimit}: активные задачи в работе и на проверке`}
                  >
                    <b>{active}</b>/{u.loadLimit}
                    {late > 0 && (
                      <span className="late-dot" title={`Просрочено: ${late}`}>
                        {late}
                      </span>
                    )}
                  </span>
                </Link>
              );
            })}
          </div>
        </section>

        {member && (
          <section className="card member-card">
            <div className="member-head">
              <Avatar user={member} cls="xl" />
              <div className="member-head-text">
                <h2>
                  {member.firstName} {member.lastName}
                  {member.id === user.id ? ' (я)' : ''}
                </h2>
                <span className="member-role">
                  {member.position || 'Сотрудник'}
                  {member.blocked && (
                    <>
                      {' · '}
                      <StatusChip label="Заблокирован" />
                    </>
                  )}
                  {!member.blocked && member.role === 'Администратор' && (
                    <>
                      {' · '}
                      <StatusChip
                        label={member.superAdmin ? 'Супер-администратор' : 'Администратор'}
                      />
                    </>
                  )}
                </span>
              </div>
              {canManage &&
                member.id !== user.id &&
                (user.superAdmin ||
                  (member.role !== 'Администратор' && !member.superAdmin)) && (
                <BlockButton
                  userId={member.id}
                  blocked={member.blocked}
                  name={`${member.firstName} ${member.lastName}`}
                />
              )}
            </div>

            <div className="member-contacts">
              <span>
                <svg className="ic">
                  <use href="#i-mail" />
                </svg>
                {member.email}
              </span>
              <span>
                <svg className="ic">
                  <use href="#i-clock" />
                </svg>
                {timezoneLabel(member.timezone)}
              </span>
            </div>

            <div className="member-stats">
              <div>
                <span>В работе</span>
                <b>{workMap.get(member.id) ?? 0}</b>
              </div>
              <div>
                <span>На проверке</span>
                <b>{reviewMap.get(member.id) ?? 0}</b>
              </div>
              <div>
                <span>Просрочено</span>
                <b style={(lateMap.get(member.id) ?? 0) > 0 ? { color: 'var(--red)' } : undefined}>
                  {lateMap.get(member.id) ?? 0}
                </b>
              </div>
            </div>

            {member.role === 'Администратор' && canPerms && !permsEditable && (
              <p className="hint" style={{ margin: '14px 0 0' }}>
                {member.superAdmin
                  ? 'Супер-администратор имеет полный доступ ко всем разделам — изменить его права нельзя.'
                  : 'Права администратора может изменить только супер-администратор.'}
              </p>
            )}
            {canPerms ? (
              <PermsForm
                key={`${member.id}-${member.updatedAt.getTime()}`}
                userId={member.id}
                initial={perms}
                canEdit={permsEditable}
              />
            ) : (
              <p className="hint" style={{ margin: '14px 0 0' }}>
                Права доступа назначает администратор или сотрудник с правом «Изменение
                разрешений».
              </p>
            )}
          </section>
        )}
      </div>
    </section>
  );
}
