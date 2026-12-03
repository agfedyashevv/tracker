'use client';

import Link from 'next/link';
import { usePathname, useRouter } from 'next/navigation';
import { useEffect, useMemo, useRef, useState } from 'react';
import { Avatar } from '@/lib/ui';

type User = {
  firstName: string;
  lastName: string;
  role: string;
  position: string;
  superAdmin: boolean;
  avatar: string;
  photo: string | null;
};

type Counts = {
  myActive: number;
  myWork: number;
  projects: number;
  unread: number;
  dueToday: number;
  team: number;
  clients: number;
  stages: number;
  files: number;
};

export type Access = {
  tasks: boolean;
  projects: boolean;
  team: boolean;
  clients: boolean;
  finance: boolean;
  files: boolean;
};

const SECTION_ACCESS: Partial<Record<string, keyof Access>> = {
  tasks: 'tasks',
  projects: 'projects',
  team: 'team',
  clients: 'clients',
  finance: 'finance',
  files: 'files',
};

export type SearchItem = {
  title: string;
  sub: string;
  href: string;
  kind: 'project' | 'task';
  /** Короткий код задачи (T-V8HB) — по нему тоже ищем */
  code?: string;
};

const WEEKDAYS = ['Воскресенье', 'Понедельник', 'Вторник', 'Среда', 'Четверг', 'Пятница', 'Суббота'];
const MONTHS = ['января', 'февраля', 'марта', 'апреля', 'мая', 'июня', 'июля', 'августа', 'сентября', 'октября', 'ноября', 'декабря'];

function todayLabel(): string {
  const d = new Date();
  return `${WEEKDAYS[d.getDay()]}, ${d.getDate()} ${MONTHS[d.getMonth()]}`;
}

const BADGE_TITLES: Partial<Record<keyof Counts, string>> = {
  myActive: 'Мои задачи: где вы ответственный, кроме выполненных',
  projects: 'Все проекты',
  unread: 'Непрочитанные уведомления',
};

const NAV: { label: string; items: { section: string; href: string; icon: string; text: string; badge?: keyof Counts }[] }[] = [
  {
    label: 'Работа',
    items: [
      { section: 'home', href: '/home', icon: 'home', text: 'Главная' },
      { section: 'tasks', href: '/tasks', icon: 'check-square', text: 'Мои задачи', badge: 'myActive' },
      { section: 'projects', href: '/projects', icon: 'folder', text: 'Проекты' },
      { section: 'team', href: '/team', icon: 'users', text: 'Команда' },
      { section: 'clients', href: '/clients', icon: 'building', text: 'Заказчики' },
      { section: 'finance', href: '/finance', icon: 'wallet', text: 'Платежи' },
      { section: 'files', href: '/files', icon: 'file', text: 'Файлы' },
    ],
  },
  {
    label: 'Система',
    items: [
      { section: 'notifications', href: '/notifications', icon: 'bell', text: 'Уведомления', badge: 'unread' },
      { section: 'settings', href: '/settings', icon: 'settings', text: 'Настройки' },
    ],
  },
];

function activeSection(pathname: string): string {
  const seg = pathname.split('/')[1] || 'home';
  if (seg === 'project') return 'projects';
  return NAV.flatMap((g) => g.items).some((i) => i.section === seg) ? seg : 'home';
}

function pageTitle(section: string): string {
  const item = NAV.flatMap((g) => g.items).find((i) => i.section === section);
  return item ? item.text : 'Главная';
}

export function Shell({
  user,
  counts,
  searchIndex,
  access,
  density,
  children,
}: {
  user: User;
  counts: Counts;
  searchIndex: SearchItem[];
  access: Access;
  density: 'comfort' | 'compact';
  children: React.ReactNode;
}) {
  const pathname = usePathname();
  const router = useRouter();
  const section = activeSection(pathname);
  const [searchOpen, setSearchOpen] = useState(false);
  const [query, setQuery] = useState('');
  const searchInput = useRef<HTMLInputElement>(null);

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === 'k') {
        e.preventDefault();
        setSearchOpen(true);
      }
      if (e.key === 'Escape') setSearchOpen(false);
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, []);

  useEffect(() => {
    if (searchOpen) searchInput.current?.focus();
  }, [searchOpen]);

  const results = useMemo(() => {
    const q = query.trim().toLowerCase().replace(/^#/, '');
    if (!q) return searchIndex.slice(0, 8);
    return searchIndex
      .filter((i) =>
        (i.title + ' ' + i.sub + ' ' + (i.code ?? '')).toLowerCase().includes(q),
      )
      .slice(0, 8);
  }, [query, searchIndex]);

  const sub = (() => {
    switch (section) {
      case 'home':
        return todayLabel();
      case 'tasks':
        return '';
      case 'projects':
        return `${counts.projects} проектов`;
      case 'team':
        return `${counts.team} сотрудников · загрузка на неделю`;
      case 'clients':
        return `${counts.clients} заказчиков`;
      case 'finance':
        return `${counts.stages} этапов · оплата и остатки`;
      case 'files':
        return `${counts.files} файлов · общее хранилище`;
      case 'notifications':
        return `${counts.unread} непрочитанных`;
      case 'settings':
        return 'Профиль, внешний вид и безопасность';
      default:
        return 'tb · рабочее пространство';
    }
  })();

  return (
    <div className={`app${density === 'compact' ? ' is-compact' : ''}`} id="app">
      <aside className="sidebar" id="sidebar">
        <div className="brand">
          <span className="brand-mark">
            <svg viewBox="0 0 24 24" width="18" height="18" fill="none" stroke="currentColor" strokeWidth="2.1" strokeLinecap="round">
              <path d="M3.5 9.4c2.8-3 5.6-3 8.5 0s5.7 3 8.5 0" />
              <path d="M3.5 15c2.8-3 5.6-3 8.5 0s5.7 3 8.5 0" opacity=".5" />
            </svg>
          </span>
          <span className="brand-text">
            <strong>tb</strong>
            <span>рабочее пространство</span>
          </span>
        </div>

        <nav className="nav" aria-label="Разделы">
          {NAV.map((group) => (
            <div key={group.label} style={{ display: 'contents' }}>
              <span className="nav-label">{group.label}</span>
              {group.items.filter((item) => { const key = SECTION_ACCESS[item.section]; return !key || access[key]; }).map((item) => {
                const badge = item.badge ? counts[item.badge] : 0;
                return (
                  <Link key={item.section} href={item.href} className={`nav-item${section === item.section ? ' is-active' : ''}`}>
                    <svg className="ic">
                      <use href={`#i-${item.icon}`} />
                    </svg>
                    <span className="nav-text">{item.text}</span>
                    {item.badge && (badge > 0 || item.badge === 'myActive') ? (
                      <span className="nav-badge" title={BADGE_TITLES[item.badge]}>
                        {badge}
                      </span>
                    ) : null}
                  </Link>
                );
              })}
            </div>
          ))}
        </nav>

        <div className="sidebar-foot">
          <Link href="/settings" className="profile">
            <Avatar user={user} cls="sm" />
            <span className="profile-text">
              <strong>
                {user.firstName} {user.lastName}
              </strong>
              <span>{user.superAdmin ? 'Супер-администратор' : user.position || user.role}</span>
            </span>
            <svg className="ic chev">
              <use href="#i-chevron-down" />
            </svg>
          </Link>
        </div>
      </aside>

      <div className="workspace">
        <header className="topbar">
          <div className="topbar-title">
            <h1 id="pageTitle">{pageTitle(section)}</h1>
            {sub && <p id="pageSub">{sub}</p>}
          </div>
          <div className="topbar-actions">
            <button className="search" id="searchBtn" aria-label="Поиск" onClick={() => setSearchOpen(true)}>
              <svg className="ic">
                <use href="#i-search" />
              </svg>
              <span>Поиск по задачам и проектам</span>
              <kbd>⌘K</kbd>
            </button>
            <Link href="/notifications" className="icon-btn" aria-label="Уведомления">
              <svg className="ic">
                <use href="#i-bell" />
              </svg>
              {counts.unread > 0 && <i className="dot" id="bellDot" />}
            </Link>
            <span className="topbar-divider" />
            <Link href="/settings" className="topbar-user" aria-label="Профиль">
              <Avatar user={user} cls="sm" />
              <span className="topbar-user-name">{user.firstName}</span>
              <svg className="ic chev">
                <use href="#i-chevron-down" />
              </svg>
            </Link>
          </div>
        </header>

        <main className="page" id="page">
          {children}
        </main>
      </div>

      {searchOpen && (
        <div className="modal-wrap is-open" aria-hidden={false}>
          <div className="modal-backdrop" onClick={() => setSearchOpen(false)} />
          <div className="modal" role="dialog" aria-modal="true" aria-label="Поиск" style={{ maxWidth: 460 }}>
            <div className="modal-body" style={{ paddingTop: 16 }}>
              <div style={{ position: 'relative' }}>
                <input
                  ref={searchInput}
                  className="input"
                  placeholder="Поиск по задачам и проектам…"
                  value={query}
                  onChange={(e) => setQuery(e.target.value)}
                  style={{ height: 38, fontSize: 13, paddingRight: query ? 38 : undefined }}
                />
                {query && (
                  <button
                    type="button"
                    className="icon-btn"
                    onClick={() => {
                      setQuery('');
                      searchInput.current?.focus();
                    }}
                    aria-label="Очистить поиск"
                    title="Очистить"
                    style={{
                      position: 'absolute',
                      right: 4,
                      top: '50%',
                      transform: 'translateY(-50%)',
                      width: 28,
                      height: 28,
                    }}
                  >
                    <svg className="ic" style={{ width: 15, height: 15 }}>
                      <use href="#i-x" />
                    </svg>
                  </button>
                )}
              </div>
              <div className="search-results">
                <p
                  style={{
                    margin: '0 2px 4px',
                    fontSize: 9.5,
                    fontWeight: 600,
                    letterSpacing: '.08em',
                    textTransform: 'uppercase',
                    color: 'var(--faint)',
                  }}
                >
                  {query.trim() ? 'Результаты' : 'Подсказки: проекты и задачи'}
                </p>
                {results.length === 0 && (
                  <p style={{ margin: '8px 2px', fontSize: 12, color: 'var(--faint)' }}>Ничего не найдено</p>
                )}
                {results.map((r) => (
                  <button
                    key={r.href + r.title}
                    className="nav-item"
                    style={{ width: '100%' }}
                    onClick={() => {
                      setSearchOpen(false);
                      setQuery('');
                      router.push(r.href);
                    }}
                  >
                    <svg className="ic">
                      <use href="#i-arrow-right" />
                    </svg>
                    <span className="nav-text" style={{ display: 'flex', flexDirection: 'column', alignItems: 'flex-start', gap: 1 }}>
                      <strong style={{ fontSize: 12 }}>{r.title}</strong>
                      <span style={{ fontSize: 10.5, color: 'var(--faint)', fontWeight: 400 }}>
                        {r.code ? `#${r.code} · ` : ''}
                        {r.sub}
                      </span>
                    </span>
                    <span
                      className={`tag2 search-kind ${r.kind === 'project' ? 'is-project' : 'is-task'}`}
                      style={{ marginLeft: 'auto', flex: 'none' }}
                    >
                      {r.kind === 'project' ? 'Проект' : 'Задача'}
                    </span>
                  </button>
                ))}
              </div>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
