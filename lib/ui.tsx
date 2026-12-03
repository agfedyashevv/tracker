// Общие элементы разметки — перенесены из функций макета tb-concept-a.html
// (statusChip, prioChip, avatarTag, peopleAvatars, payState), чтобы все
// экраны собирались одинаково.
import type { ReactNode } from 'react';

export const STATUS_TONE: Record<string, string> = {
  'К выполнению': 'todo',
  'В работе': 'work',
  'На проверке': 'review',
  'Выполнено': 'done',
  'Новый': 'new',
  'Супер-администратор': 'review',
  'На паузе': 'pause',
  'Завершён': 'done',
  'Отменён': 'cancel',
};

export const PRIO_TONE: Record<string, string> = {
  'Низкий': 'low',
  'Обычный': 'normal',
  'Высокий': 'high',
  'Срочный': 'urgent',
};

export const COLS = [
  { key: 'todo', label: 'К выполнению', tone: 'todo' },
  { key: 'work', label: 'В работе', tone: 'work' },
  { key: 'review', label: 'На проверке', tone: 'review' },
  { key: 'done', label: 'Выполнено', tone: 'done' },
] as const;

export function StatusChip({ label }: { label: string }) {
  const tone = STATUS_TONE[label] ?? 'todo';
  return (
    <span className={`status s-${tone}`}>
      <i />
      {label}
    </span>
  );
}

export function PrioChip({ label }: { label: string }) {
  const tone = PRIO_TONE[label] ?? 'normal';
  const flag = tone === 'low' ? 'i-flag-line' : 'i-flag-fill';
  return (
    <span className={`prio p-${tone}`}>
      <svg className="ic pflag">
        <use href={`#${flag}`} />
      </svg>
      {label}
    </span>
  );
}

export type SmallUser = {
  firstName: string;
  lastName: string;
  avatar: string;
  photo?: string | null;
};

export function Avatar({
  user,
  cls = 'sm',
}: {
  user: SmallUser;
  cls?: 'xs' | 'sm' | 'md' | 'lg' | 'xl' | '';
}) {
  return (
    <span
      className={`avatar ${cls} ${user.avatar}`}
      title={`${user.firstName} ${user.lastName}`}
    >
      {user.photo ? (
        <img src={user.photo} alt="" />
      ) : (
        (user.firstName[0] || '') + (user.lastName[0] || '')
      )}
    </span>
  );
}

export function Avatars({ users, cls = 'xs' }: { users: SmallUser[]; cls?: 'xs' | 'sm' }) {
  const seen = new Map<string, SmallUser>();
  for (const u of users) {
    const key = u.firstName + u.lastName;
    if (!seen.has(key)) seen.set(key, u);
  }
  return (
    <span className="avatars">
      {[...seen.values()].slice(0, 3).map((u) => (
        <Avatar key={u.firstName + u.lastName} user={u} cls={cls} />
      ))}
    </span>
  );
}

/** Состояние оплаты этапа — как payState() в макете */
export function payState(paid: number, budget: number): { label: string; cls: string; key: string } {
  if (!paid) return { label: 'Не оплачено', cls: 'pay-unpaid', key: 'unpaid' };
  if (paid < budget) return { label: 'Частично оплачено', cls: 'pay-partial', key: 'partial' };
  if (paid === budget) return { label: 'Оплачено', cls: 'pay-paid', key: 'paid' };
  return { label: 'Переплата', cls: 'pay-over', key: 'over' };
}

/** Заголовок секции в духе макета: заголовок + подпись */
export function SectionHead({ title, sub, right }: { title: string; sub?: string; right?: ReactNode }) {
  return (
    <div className="section-head" style={right ? { display: 'flex', alignItems: 'center', gap: 10 } : undefined}>
      <div>
        <h2>{title}</h2>
        {sub && <p>{sub}</p>}
      </div>
      {right}
    </div>
  );
}
