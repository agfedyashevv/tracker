'use client';

import { useState } from 'react';
import { useRouter } from 'next/navigation';
import { saveProfilePhoto, deleteProfilePhoto } from '@/lib/actions/settings';
import { Avatar } from '@/lib/ui';

function resizeToDataUrl(file: File): Promise<string> {
  return new Promise((resolve, reject) => {
    const url = URL.createObjectURL(file);
    const img = new Image();
    img.onload = () => {
      const size = 256;
      const canvas = document.createElement('canvas');
      canvas.width = size;
      canvas.height = size;
      const ctx = canvas.getContext('2d');
      if (!ctx) {
        URL.revokeObjectURL(url);
        reject(new Error('canvas'));
        return;
      }
      const scale = Math.max(size / img.width, size / img.height);
      const w = img.width * scale;
      const h = img.height * scale;
      ctx.fillStyle = '#fff';
      ctx.fillRect(0, 0, size, size);
      ctx.drawImage(img, (size - w) / 2, (size - h) / 2, w, h);
      URL.revokeObjectURL(url);
      resolve(canvas.toDataURL('image/jpeg', 0.85));
    };
    img.onerror = () => {
      URL.revokeObjectURL(url);
      reject(new Error('image'));
    };
    img.src = url;
  });
}

export default function PhotoUploader({
  photo,
  firstName,
  lastName,
  avatar,
  readOnly = false,
}: {
  photo: string | null;
  firstName: string;
  lastName: string;
  avatar: string;
  readOnly?: boolean;
}) {
  const router = useRouter();
  const [current, setCurrent] = useState<string | null>(photo);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  async function onFile(e: React.ChangeEvent<HTMLInputElement>) {
    const file = e.target.files?.[0];
    e.target.value = '';
    if (!file) return;

    if (!['image/png', 'image/jpeg', 'image/webp'].includes(file.type)) {
      setError('Подойдёт JPG, PNG или WEBP');
      return;
    }
    if (file.size > 5 * 1024 * 1024) {
      setError('Файл больше 5 МБ');
      return;
    }

    setError(null);
    setBusy(true);
    try {
      const dataUrl = await resizeToDataUrl(file);
      const fd = new FormData();
      fd.set('photo', dataUrl);
      await saveProfilePhoto(fd);
      setCurrent(dataUrl);
      router.refresh();
    } catch {
      setError('Не удалось загрузить фото');
    } finally {
      setBusy(false);
    }
  }

  async function remove() {
    if (!window.confirm('Удалить фото профиля?')) return;
    setBusy(true);
    setError(null);
    try {
      await deleteProfilePhoto();
      setCurrent(null);
      router.refresh();
    } catch {
      setError('Не удалось удалить фото');
    } finally {
      setBusy(false);
    }
  }

  return (
    <div style={{ display: 'flex', alignItems: 'center', gap: 14 }}>
      <Avatar
        user={{ firstName, lastName, avatar, photo: current }}
        cls="xl"
      />
      <div style={{ display: 'flex', flexDirection: 'column', gap: 6 }}>
        <div style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
          <label
            className="btn secondary sm"
            style={{ cursor: busy || readOnly ? 'default' : 'pointer', opacity: busy ? 0.6 : 1 }}
          >
            <input
              type="file"
              hidden
              accept="image/png,image/jpeg,image/webp"
              disabled={busy || readOnly}
              onChange={onFile}
            />
            <svg className="ic">
              <use href={current ? '#i-refresh' : '#i-plus'} />
            </svg>
            {busy ? 'Сохраняем…' : current ? 'Заменить фото' : 'Загрузить фото'}
          </label>
          {current && (
            <button
              type="button"
              className="btn ghost sm"
              onClick={remove}
              disabled={busy || readOnly}
            >
              Удалить
            </button>
          )}
        </div>
        <span className="hint">
          {readOnly
            ? 'Только просмотр: фото менять нельзя'
            : 'JPG, PNG или WEBP до 5 МБ. Фото сжимается до 256×256.'}
        </span>
        {error && <span className="field-error">{error}</span>}
      </div>
    </div>
  );
}
