// Форматы по ТЗ 22: дата ДД.ММ.ГГГГ, время 24-часовое, рубль с разделителями тысяч

const num = new Intl.NumberFormat('ru-RU');

export function money(n: number): string {
  return num.format(Math.round(n)) + ' ₽';
}

export function numFmt(n: number): string {
  return num.format(Math.round(n));
}

/** "2026-12-02" → "02.12.2026"; пустая дата → "" */
export function dateRu(iso?: string | null): string {
  if (!iso) return '';
  const [y, m, d] = iso.split('-');
  if (!y || !m || !d) return iso;
  return `${d}.${m}.${y}`;
}

/** Сегодняшняя дата в локальном поясе в формате YYYY-MM-DD */
export function todayIso(): string {
  const d = new Date();
  const pad = (x: number) => String(x).padStart(2, '0');
  return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`;
}

export function addDaysIso(iso: string, days: number): string {
  const d = new Date(iso + 'T12:00:00');
  d.setDate(d.getDate() + days);
  const pad = (x: number) => String(x).padStart(2, '0');
  return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`;
}

/** Тон дедлайна: is-late | is-today | '' */
export function dueTone(iso?: string | null): 'is-late' | 'is-today' | '' {
  if (!iso) return '';
  const t = todayIso();
  if (iso < t) return 'is-late';
  if (iso === t) return 'is-today';
  return '';
}

/** Разница в днях: дедлайн минус сегодня */
export function daysUntil(iso: string): number {
  const a = new Date(iso + 'T12:00:00').getTime();
  const b = new Date(todayIso() + 'T12:00:00').getTime();
  return Math.round((a - b) / 86400000);
}

/** "3 задачи" / "1 задача" / "5 задач" */
export function plural(n: number, forms: [string, string, string]): string {
  const a = Math.abs(n) % 100;
  const b = a % 10;
  if (a > 10 && a < 20) return forms[2];
  if (b === 1) return forms[0];
  if (b >= 2 && b <= 4) return forms[1];
  return forms[2];
}

/** Байты → "2,4 МБ" */
export function fmtSize(bytes: number): string {
  if (bytes < 1024) return `${bytes} Б`;
  const kb = bytes / 1024;
  if (kb < 1024) return `${num.format(Math.round(kb))} КБ`;
  const mb = kb / 1024;
  if (mb < 1024) return `${mb.toFixed(1).replace('.', ',')} МБ`;
  return `${(mb / 1024).toFixed(1).replace('.', ',')} ГБ`;
}

/** Инициалы: "Мария Лебедева" → "МЛ" */
export function initials(first: string, last: string): string {
  return ((first[0] || '') + (last[0] || '')).toUpperCase();
}

/** Короткий код задачи для карточки и поиска: T-V8HB */
export function taskCode(id: string): string {
  return `T-${id.slice(-4).toUpperCase()}`;
}

export function firstNameOf(full: string): string {
  return full.split(' ')[0] || full;
}

/** "Сегодня, 14:32" / "28.11, 13:20" для лент; время — в часовом поясе пользователя */
export function whenLabel(d: Date, timeZone?: string): string {
  const tz = timeZone || undefined;
  const dateKey = (x: Date) =>
    new Intl.DateTimeFormat('en-CA', {
      timeZone: tz,
      year: 'numeric',
      month: '2-digit',
      day: '2-digit',
    }).format(x);
  const time = new Intl.DateTimeFormat('ru-RU', {
    timeZone: tz,
    hour: '2-digit',
    minute: '2-digit',
    hour12: false,
  }).format(d);

  const now = new Date();
  const yesterday = new Date(now.getTime() - 86400000);
  if (dateKey(d) === dateKey(now)) return `Сегодня, ${time}`;
  if (dateKey(d) === dateKey(yesterday)) return `Вчера, ${time}`;

  const dayMonth = new Intl.DateTimeFormat('ru-RU', {
    timeZone: tz,
    day: '2-digit',
    month: '2-digit',
  }).format(d);
  return `${dayMonth}, ${time}`;
}

/**
 * Безопасный HTML для текста уведомлений: в базе он хранится строкой
 * с разметкой <b>…</b>. Всё остальное экранируем, чтобы данные из БД
 * не могли внедрить тег.
 */
export function boldHtml(s: string): string {
  const OPEN = '\u0001';
  const CLOSE = '\u0002';
  return esc(
    s
      .replace(/<b>/g, OPEN)
      .replace(/<\/b>/g, CLOSE),
  )
    .replaceAll(OPEN, '<b>')
    .replaceAll(CLOSE, '</b>');
}

/** Экранирование пользовательского текста для HTML-строк уведомлений */
export function esc(s: string): string {
  return s
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;');
}
