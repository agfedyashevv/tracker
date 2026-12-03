'use client';

import { useEffect } from 'react';
import { saveTaskView } from '@/lib/actions/tasks';
import type { TaskPrefs } from '@/lib/prefs';

/**
 * Когда пользователь меняет вид или фильтры (они попадают в адрес),
 * сохраняем их в профиль. При открытии /tasks без параметров страница
 * сама берёт сохранённые значения из БД.
 */
export default function TasksPrefsSync({
  enabled,
  prefs,
}: {
  enabled: boolean;
  prefs: TaskPrefs;
}) {
  const serialized = JSON.stringify(prefs);

  useEffect(() => {
    if (!enabled) return;
    void saveTaskView(JSON.parse(serialized) as TaskPrefs);
  }, [enabled, serialized]);

  return null;
}
