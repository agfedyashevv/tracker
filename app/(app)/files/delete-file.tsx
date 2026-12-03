'use client';

// Удаление файла с подтверждением — как openConfirm() в макете.
import { deleteFile } from '@/lib/actions/files';

export default function DeleteFile({ fileId }: { fileId: string }) {
  return (
    <form
      action={deleteFile}
      style={{ display: 'contents' }}
      onSubmit={(e) => {
        if (!confirm('Удалить файл? Это действие нельзя отменить.')) e.preventDefault();
      }}
    >
      <input type="hidden" name="fileId" value={fileId} />
      <button type="submit" className="btn danger">
        <svg className="ic">
          <use href="#i-trash" />
        </svg>
        Удалить
      </button>
    </form>
  );
}
