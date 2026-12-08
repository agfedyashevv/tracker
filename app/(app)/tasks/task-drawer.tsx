import Link from 'next/link';
import type { Prisma } from '@prisma/client';
import { updateTask, addComment, deleteComment } from '@/lib/actions/tasks';
import { dateRu, dueTone, fmtSize, taskCode, whenLabel } from '@/lib/format';
import { Avatar, PrioChip, StatusChip } from '@/lib/ui';
import DownloadFile from '@/components/download-file';
import DateField from '@/components/date-field';
import SubtaskToggle from './subtask-toggle';
import AddSubtask from './add-subtask';
import DeleteTaskButton from './delete-task';

export type DrawerTask = Prisma.TaskGetPayload<{
  include: {
    project: { select: { id: true; name: true } };
    stage: { select: { name: true } };
    assignee: true;
    participants: { include: { user: true } };
    tags: { include: { tag: true } };
    subtasks: true;
    comments: { include: { user: true } };
  };
}>;

type HistoryRow = {
  id: string;
  text: string;
  createdAt: Date;
  user: { firstName: string; lastName: string; avatar: string };
};

type UserOption = { id: string; firstName: string; lastName: string; avatar: string; position: string };
type TagOption = { id: string; name: string; color: string };

function fileBadge(name: string): string {
  const ext = (name.split('.').pop() || '').toLowerCase();
  if (ext === 'pdf') return 'type-pdf';
  if (['xls', 'xlsx', 'csv'].includes(ext)) return 'type-xls';
  if (['png', 'jpg', 'jpeg', 'gif', 'webp', 'svg'].includes(ext)) return 'type-img';
  if (['zip', 'rar', '7z'].includes(ext)) return 'type-zip';
  if (ext === 'fig') return 'type-fig';
  return 'type-doc';
}

/** Карточка задачи в боковой шторке — по макету renderDrawer() */
export default function TaskDrawer({
  task,
  history,
  users,
  tags,
  files,
  canEdit,
  canDelete,
  readOnly = false,
  currentUserId,
  closeHref,
  timeZone,
}: {
  task: DrawerTask;
  history: HistoryRow[];
  users: UserOption[];
  tags: TagOption[];
  files: { id: string; name: string; size: number }[];
  canEdit: boolean;
  canDelete: boolean;
  /** Только просмотр: комментарии видны, писать нельзя */
  readOnly?: boolean;
  currentUserId: string;
  closeHref: string;
  timeZone: string;
}) {
  const done = task.subtasks.filter((s) => s.status === 'Выполнено').length;
  const total = task.subtasks.length;
  const formId = `task-edit-${task.id}`;
  const myTags = new Set(task.tags.map((t) => t.tagId));
  const myParts = new Set(task.participants.map((p) => p.userId));
  // Сначала выбранные теги — в том же порядке, что на карточке задачи,
  // затем остальные. Внутри групп — по названию.
  const sortedTags = [...tags].sort((a, b) => {
    const bySelected = Number(myTags.has(b.id)) - Number(myTags.has(a.id));
    return bySelected !== 0 ? bySelected : a.name.localeCompare(b.name, 'ru');
  });

  return (
    <>
      <Link href={closeHref} className="drawer-backdrop is-open" aria-label="Закрыть карточку" />
      <aside className="drawer is-open" aria-label="Карточка задачи">
        <div className="drawer-head">
          <div className="drawer-top">
            <span className="drawer-id">
              #{taskCode(task.id)} · {task.project.name}
            </span>
            <Link href={closeHref} className="drawer-close" aria-label="Закрыть">
              <svg className="ic">
                <use href="#i-x" />
              </svg>
            </Link>
          </div>
          <h2>{task.title}</h2>
          <div className="drawer-badges">
            <StatusChip label={task.status} />
            <PrioChip label={task.priority} />
            {task.stage && (
              <span className="tag2" title="Этап проекта, к которому относится задача">
                Этап: {task.stage.name}
              </span>
            )}
            {task.due && (
              <span className={`tag ${dueTone(task.due) === 'is-late' ? 'late' : ''}`}>
                до {dateRu(task.due)}
              </span>
            )}
          </div>
          <div className="drawer-meta">
            Создана {whenLabel(task.createdAt, timeZone)} · обновлена {whenLabel(task.updatedAt, timeZone)}
            {task.assignee && (
              <>
                {' · ответственный: '}
                <b>
                  {task.assignee.firstName} {task.assignee.lastName}
                </b>
              </>
            )}
          </div>
        </div>

        <div className="drawer-body">
          <form
            id={formId}
            key={`${task.id}:${task.status}:${task.priority}:${task.assigneeId ?? ''}:${task.due ?? ''}`}
            action={updateTask}
          >
            <input type="hidden" name="taskId" value={task.id} />
            <div className="dfield-grid">
              <div className="field">
                <label>Статус</label>
                <select className="select" name="status" defaultValue={task.status} disabled={!canEdit}>
                  {['К выполнению', 'В работе', 'На проверке', 'Выполнено'].map((s) => (
                    <option key={s}>{s}</option>
                  ))}
                </select>
              </div>
              <div className="field">
                <label>Приоритет</label>
                <select className="select" name="priority" defaultValue={task.priority} disabled={!canEdit}>
                  {['Срочный', 'Высокий', 'Обычный', 'Низкий'].map((s) => (
                    <option key={s}>{s}</option>
                  ))}
                </select>
              </div>
              <div className="field">
                <label>Ответственный</label>
                <select
                  className="select"
                  name="assigneeId"
                  defaultValue={task.assigneeId ?? ''}
                  disabled={!canEdit}
                >
                  <option value="">— не назначен</option>
                  {users.map((u) => (
                    <option key={u.id} value={u.id}>
                      {u.firstName} {u.lastName}
                      {u.id === currentUserId ? ' (я)' : ''}
                    </option>
                  ))}
                </select>
              </div>
              <div className="field">
                <label>Срок</label>
                <DateField name="due" defaultValue={task.due} disabled={!canEdit} />
              </div>
            </div>

            <div className="dr-section">
              <h3>Описание</h3>
              <textarea
                className="textarea"
                name="description"
                rows={4}
                defaultValue={task.description}
                placeholder="Контекст, ссылки, критерии готовности"
                disabled={!canEdit}
              />
            </div>

            <div className="dr-section">
              <h3>
                Подзадачи <span className="count">{total ? `${done} из ${total}` : '0'}</span>
              </h3>
              {total > 0 && (
                <div className="sub-progress">
                  <span>
                    Выполнено {done} из {total}
                  </span>
                  <span className="bar">
                    <i style={{ width: `${Math.round((done / total) * 100)}%` }} />
                  </span>
                  <b>
                    {done}/{total}
                  </b>
                </div>
              )}
              {task.subtasks.map((s) => (
                <SubtaskToggle
                  key={s.id}
                  subtaskId={s.id}
                  title={s.title}
                  done={s.status === 'Выполнено'}
                  canEdit={canEdit}
                />
              ))}
              {canEdit && <AddSubtask parentId={task.id} />}
              {!total && !canEdit && (
                <p className="small" style={{ margin: 0 }}>
                  Подзадач пока нет.
                </p>
              )}
            </div>

            <div className="dr-section">
              <h3>
                Теги <span className="count">{task.tags.length}</span>
              </h3>
              {sortedTags.length ? (
                <div style={{ display: 'flex', flexWrap: 'wrap', gap: 10 }}>
                  {sortedTags.map((t) => (
                    <label className="check" key={t.id}>
                      <input
                        type="checkbox"
                        name="tagIds"
                        value={t.id}
                        defaultChecked={myTags.has(t.id)}
                        disabled={!canEdit}
                      />
                      <span className="tag2">{t.name}</span>
                    </label>
                  ))}
                </div>
              ) : (
                <p className="small" style={{ margin: 0 }}>
                  Тегов пока нет.
                </p>
              )}
            </div>
            <div className="dr-section">
              <h3>
                Наблюдатели <span className="count">{task.participants.length}</span>
              </h3>
              <p className="small" style={{ margin: '0 0 7px', lineHeight: 1.5 }}>
                Главный ответственный —{' '}
                <b>
                  {task.assignee
                    ? `${task.assignee.firstName} ${task.assignee.lastName}`
                    : 'не назначен'}
                </b>
                . Здесь отмечаются наблюдатели задачи.
              </p>
              <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '4px 14px' }}>
                {users
                  .filter((u) => u.id !== task.assigneeId)
                  .map((u) => (
                    <label className="check" key={u.id}>
                      <input
                        type="checkbox"
                        name="participants"
                        value={u.id}
                        defaultChecked={myParts.has(u.id)}
                        disabled={!canEdit}
                      />
                      {u.firstName} {u.lastName}
                    </label>
                  ))}
              </div>
            </div>
          </form>

          <div className="dr-section">
            <h3>
              Вложения <span className="count">{files.length}</span>
            </h3>
            {files.length ? (
              files.map((f) => (
                <div className="attach" key={f.id}>
                  <span className={`type-badge ${fileBadge(f.name)}`}>
                    {(f.name.split('.').pop() || 'FILE').toUpperCase()}
                  </span>
                  <span className="attach-name">
                    <b>{f.name}</b>
                    <span>{fmtSize(f.size)}</span>
                  </span>
                  <DownloadFile
                    fileId={f.id}
                    fileName={f.name}
                    className="icon-btn"
                    ariaLabel="Скачать"
                    title="Скачать"
                  >
                    <svg className="ic">
                      <use href="#i-download" />
                    </svg>
                  </DownloadFile>
                </div>
              ))
            ) : (
              <p className="small" style={{ margin: 0 }}>
                Вложений нет.
              </p>
            )}
          </div>

          <div className="dr-section">
            <h3>
              Комментарии <span className="count">{task.comments.length}</span>
            </h3>
            {task.comments.length ? (
              task.comments.map((c) => (
                <div className="comment" key={c.id}>
                  <Avatar user={c.user} cls="xs" />
                  <div>
                    <div className="comment-head">
                      <b>
                        {c.user.firstName} {c.user.lastName}
                      </b>
                      <time>{whenLabel(c.createdAt, timeZone)}</time>
                      {!readOnly && (c.userId === currentUserId || canDelete) && (
                        <form action={deleteComment}>
                          <input type="hidden" name="commentId" value={c.id} />
                          <button
                            type="submit"
                            className="icon-btn"
                            style={{ width: 22, height: 22 }}
                            aria-label="Удалить комментарий"
                            title="Удалить комментарий"
                          >
                            <svg className="ic">
                              <use href="#i-trash" />
                            </svg>
                          </button>
                        </form>
                      )}
                    </div>
                    <p>{c.text}</p>
                  </div>
                </div>
              ))
            ) : (
              <p className="small" style={{ margin: 0 }}>
                Комментариев пока нет.
              </p>
            )}
            <form action={addComment} className="comment-form">
              <input type="hidden" name="taskId" value={task.id} />
              <input
                className="input"
                name="text"
                placeholder={readOnly ? 'Только просмотр: комментарии недоступны' : 'Написать комментарий…'}
                autoComplete="off"
                aria-label="Комментарий"
                disabled={readOnly}
              />
              <button type="submit" className="btn primary sm" disabled={readOnly}>
                Отправить
              </button>
            </form>
          </div>

          <div className="dr-section">
            <h3>История изменений</h3>
            {history.length ? (
              history.map((h) => (
                <div className="history-row" key={h.id}>
                  <Avatar user={h.user} cls="xs" />
                  <p>
                    <b>
                      {h.user.firstName} {h.user.lastName}
                    </b>
                    {': '}
                    {h.text}
                  </p>
                  <time>{whenLabel(h.createdAt, timeZone)}</time>
                </div>
              ))
            ) : (
              <p className="small" style={{ margin: 0 }}>
                Изменений пока не было.
              </p>
            )}
          </div>
        </div>

        <div className="drawer-foot">
          {canDelete && <DeleteTaskButton taskId={task.id} title={task.title} />}
          <span className="spacer" />
          <Link href={closeHref} className="btn ghost">
            Закрыть
          </Link>
          {canEdit && (
            <button type="submit" form={formId} className="btn primary">
              Сохранить
            </button>
          )}
        </div>
      </aside>
    </>
  );
}
