'use client';

import { useRouter } from 'next/navigation';

export type TabKey = 'overview' | 'stages' | 'tasks' | 'files' | 'history';

const TABS: { key: TabKey; label: string }[] = [
  { key: 'overview', label: 'Обзор' },
  { key: 'stages', label: 'Этапы' },
  { key: 'tasks', label: 'Задачи' },
  { key: 'files', label: 'Файлы' },
  { key: 'history', label: 'История' },
];

/** Табы карточки проекта: переход на ?tab=… (searchParams) */
export default function ProjectTabs({
  id,
  tab,
  counts,
}: {
  id: string;
  tab: TabKey;
  counts: Partial<Record<TabKey, number>>;
}) {
  const router = useRouter();
  return (
    <div className="tabs" role="tablist">
      {TABS.map((t) => (
        <button
          key={t.key}
          type="button"
          role="tab"
          aria-selected={tab === t.key}
          onClick={() => router.push(`/project/${id}?tab=${t.key}`)}
        >
          {t.label}
          {counts[t.key] != null && <span className="count">{counts[t.key]}</span>}
        </button>
      ))}
    </div>
  );
}
