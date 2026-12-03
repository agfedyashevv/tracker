'use client';

import { useRouter } from 'next/navigation';

/**
 * Строка файла: клик по любому месту выбирает файл для предпросмотра.
 * Кнопки внутри строки (скачать) не перехватываются.
 * Если пользователь выделяет текст, переход не срабатывает.
 */
export default function FileRow({
  fileId,
  cat,
  selected,
  children,
}: {
  fileId: string;
  cat: string;
  selected: boolean;
  children: React.ReactNode;
}) {
  const router = useRouter();

  function select() {
    router.push(`/files?cat=${encodeURIComponent(cat)}&file=${fileId}`);
  }

  return (
    <tr
      data-file={fileId}
      className={selected ? 'is-selected' : undefined}
      tabIndex={0}
      style={{ cursor: 'pointer' }}
      onClick={(e) => {
        if ((e.target as HTMLElement).closest('a, button, input, select, textarea')) return;
        if (window.getSelection()?.toString()) return;
        select();
      }}
      onKeyDown={(e) => {
        if (e.key === 'Enter' || e.key === ' ') {
          e.preventDefault();
          select();
        }
      }}
    >
      {children}
    </tr>
  );
}
