'use client';

import { useState } from 'react';

type SaveHandle = {
  createWritable: () => Promise<{
    write: (data: Blob) => Promise<void>;
    close: () => Promise<void>;
  }>;
};

type PickerWindow = Window & {
  showSaveFilePicker?: (options: {
    suggestedName?: string;
  }) => Promise<SaveHandle>;
};

const HINT_KEY = 'tb-download-hint-hidden';

function pad(n: number): string {
  return String(n).padStart(2, '0');
}

/** «brief.pdf» → «brief (2026-12-02 19-45-10).pdf» — не заменит существующий */
function copyName(name: string): string {
  const dot = name.lastIndexOf('.');
  const base = dot > 0 ? name.slice(0, dot) : name;
  const ext = dot > 0 ? name.slice(dot) : '';
  const d = new Date();
  return `${base} (${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())} ${pad(d.getHours())}-${pad(d.getMinutes())}-${pad(d.getSeconds())})${ext}`;
}

function isSafari(): boolean {
  const ua = navigator.userAgent;
  return /Safari/.test(ua) && !/Chrome|Chromium|Edg|OPR|Firefox/.test(ua);
}

/**
 * Скачивание в Chrome/Edge — через системное окно «Сохранить как».
 * В Safari и других браузерах без File System Access API:
 * подсказка про настройку Safari и имя с меткой времени,
 * чтобы не молча заменить существующий файл.
 */
export default function DownloadFile({
  fileId,
  fileName,
  className,
  title,
  ariaLabel,
  style,
  children,
}: {
  fileId: string;
  fileName: string;
  className?: string;
  title?: string;
  ariaLabel?: string;
  style?: React.CSSProperties;
  children: React.ReactNode;
}) {
  const [busy, setBusy] = useState(false);
  const [hint, setHint] = useState(false);
  const [dontShow, setDontShow] = useState(false);

  async function saveBlob(name: string): Promise<void> {
    const res = await fetch(`/files/download/${fileId}`);
    if (!res.ok) throw new Error('Не удалось получить файл');
    const blob = await res.blob();
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = name;
    a.click();
    setTimeout(() => URL.revokeObjectURL(url), 1500);
  }

  async function fallbackDownload(): Promise<void> {
    setBusy(true);
    try {
      await saveBlob(copyName(fileName));
    } catch {
      window.alert('Не удалось скачать файл');
    } finally {
      setBusy(false);
    }
  }

  async function download(): Promise<void> {
    if (busy) return;

    const picker = (window as PickerWindow).showSaveFilePicker;

    if (!picker) {
      let shown = false;
      try {
        shown = localStorage.getItem(HINT_KEY) === '1';
      } catch {
        // приватный режим: подсказку показываем каждый раз
      }
      if (shown) {
        await fallbackDownload();
        return;
      }
      setHint(true);
      return;
    }

    setBusy(true);
    try {
      let handle: SaveHandle;
      try {
        handle = await picker({ suggestedName: fileName });
      } catch (e) {
        if ((e as DOMException).name === 'AbortError') return;
        // API есть, но окно не открылось — предлагаем запасной путь
        setHint(true);
        return;
      }

      const res = await fetch(`/files/download/${fileId}`);
      if (!res.ok) throw new Error('Не удалось получить файл');
      const blob = await res.blob();
      const writable = await handle.createWritable();
      await writable.write(blob);
      await writable.close();
    } catch {
      window.alert('Не удалось скачать файл');
    } finally {
      setBusy(false);
    }
  }

  async function confirmFallback(): Promise<void> {
    if (dontShow) {
      try {
        localStorage.setItem(HINT_KEY, '1');
      } catch {
        // приватный режим — не страшно
      }
    }
    setHint(false);
    await fallbackDownload();
  }

  const safari = typeof navigator !== 'undefined' && isSafari();
  const message = safari
    ? 'Safari не открывает окно выбора папки из веб-приложения. Чтобы выбирать место при каждом скачивании, включите: Safari → Настройки → Основные → Папка для скачивания → «Спрашивать при каждом скачивании».'
    : 'Этот браузер не поддерживает выбор места сохранения из сайта.';

  return (
    <>
      <button
        type="button"
        className={className}
        onClick={download}
        title={title}
        aria-label={ariaLabel}
        style={style}
        disabled={busy}
      >
        {children}
      </button>

      {hint && (
        <div className="modal-wrap is-open" aria-hidden={false}>
          <div className="modal-backdrop" onClick={() => setHint(false)} />
          <div
            className="modal"
            role="dialog"
            aria-modal="true"
            aria-labelledby="dlHintTitle"
            style={{ maxWidth: 470, textAlign: 'left' }}
          >
            <div className="modal-head">
              <h2 id="dlHintTitle">Куда сохранить файл</h2>
              <p>Выбор папки в этом браузере</p>
            </div>
            <div className="modal-body">
              <p className="desc-text" style={{ fontSize: 12, lineHeight: 1.6 }}>
                {message}
              </p>
              <p className="hint" style={{ lineHeight: 1.5 }}>
                Файл будет скачан как «{copyName(fileName)}» — файл с таким же именем
                уже не заменится.
              </p>
              <label className="check" style={{ marginTop: 2 }}>
                <input
                  type="checkbox"
                  checked={dontShow}
                  onChange={(e) => setDontShow(e.target.checked)}
                />
                Больше не показывать
              </label>
            </div>
            <div className="modal-foot">
              <button type="button" className="btn ghost" onClick={() => setHint(false)}>
                Отмена
              </button>
              <button type="button" className="btn primary" onClick={confirmFallback} disabled={busy}>
                Скачать
              </button>
            </div>
          </div>
        </div>
      )}
    </>
  );
}
