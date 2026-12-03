import Link from 'next/link';
import { Fragment } from 'react';
import { requireUser } from '@/lib/auth';
import { can } from '@/lib/perms';
import { prisma } from '@/lib/db';
import { fmtSize } from '@/lib/format';
import { Avatar } from '@/lib/ui';
import DownloadFile from '@/components/download-file';
import UploadFile from '@/components/upload-file';
import DeleteFile from './delete-file';
import FileRow from './file-row';

export const dynamic = 'force-dynamic';

const CATS = [
  { key: 'all', label: 'Все' },
  { key: 'docs', label: 'Документы' },
  { key: 'images', label: 'Изображения' },
  { key: 'archives', label: 'Архивы' },
] as const;
type CatKey = (typeof CATS)[number]['key'];

/** Расширение без точки, заглавными — как ext в макете */
function extOf(name: string): string {
  const dot = name.lastIndexOf('.');
  return dot > 0 ? name.slice(dot + 1).toUpperCase() : 'FILE';
}

/** Класс бейджа типа — по расширению, как cls в макете */
function clsOf(ext: string): string {
  if (ext === 'PDF') return 'type-pdf';
  if (['XLSX', 'XLS', 'CSV'].includes(ext)) return 'type-xls';
  if (['ZIP', 'RAR'].includes(ext)) return 'type-zip';
  if (ext === 'FIG') return 'type-fig';
  if (['PNG', 'JPG', 'JPEG', 'SVG', 'GIF', 'WEBP'].includes(ext)) return 'type-img';
  return 'type-doc';
}

/** Категория чипа — по расширению, как cat в макете */
function catOf(ext: string): CatKey {
  if (['ZIP', 'RAR'].includes(ext)) return 'archives';
  if (['FIG', 'PNG', 'JPG', 'JPEG', 'SVG', 'GIF', 'WEBP'].includes(ext)) return 'images';
  return 'docs';
}

/** Дата Date → ДД.ММ.ГГГГ */
function dateDate(d: Date): string {
  const pad = (x: number) => String(x).padStart(2, '0');
  return `${pad(d.getDate())}.${pad(d.getMonth() + 1)}.${d.getFullYear()}`;
}

export default async function FilesPage({
  searchParams,
}: {
  searchParams: Promise<{ cat?: string; file?: string }>;
}) {
  const user = await requireUser();

  if (!can(user, 'files.view')) {
    return (
      <section className="screen is-active">
        <div className="card">
          <div className="empty">
            <span className="empty-ic">
              <svg className="ic">
                <use href="#i-file" />
              </svg>
            </span>
            <h3>Нет права просмотра файлов</h3>
            <p>Попросите администратора выдать право «Просмотр» в разделе «Команда».</p>
          </div>
        </div>
      </section>
    );
  }

  const sp = await searchParams;
  const cat: CatKey = (CATS.map((c) => c.key) as readonly string[]).includes(sp.cat ?? '')
    ? (sp.cat as CatKey)
    : 'all';

  const files = await prisma.file.findMany({
    orderBy: [{ createdAt: 'desc' }, { id: 'desc' }],
    include: { uploader: true, links: true },
  });

  // Имя проекта — по связи FileLink(entityType: 'project')
  const projectIds = [
    ...new Set(
      files.flatMap((f) =>
        f.links.filter((l) => l.entityType === 'project').map((l) => l.entityId),
      ),
    ),
  ];
  const projects = projectIds.length
    ? await prisma.project.findMany({ where: { id: { in: projectIds } } })
    : [];
  const projectName = new Map(projects.map((p) => [p.id, p.name]));
  const projectOf = (f: (typeof files)[number]) => {
    const link = f.links.find((l) => l.entityType === 'project');
    return (link && projectName.get(link.entityId)) || '—';
  };

  const withMeta = files.map((f) => {
    const ext = extOf(f.name);
    return { f, ext, cls: clsOf(ext), cat: catOf(ext) };
  });

  const canUpload = can(user, 'files.upload');
  const canDelete = can(user, 'files.delete');
  const uploadBtn = canUpload ? (
    <UploadFile
      projects={projects.map((p) => ({ id: p.id, name: p.name }))}
      className="btn primary push"
      label="Загрузить файл"
    />
  ) : null;

  // Пустое хранилище целиком — ветка !FILES.length из макета
  if (withMeta.length === 0) {
    return (
      <section className="screen is-active">
        <div className="toolbar">
          <div className="chips">
            <span className="chip is-on">
              Все <b>0</b>
            </span>
          </div>
          {uploadBtn}
        </div>
        <div className="card">
          <div className="empty">
            <span className="empty-ic">
              <svg className="ic">
                <use href="#i-file" />
              </svg>
            </span>
            <h3>Файлов пока нет</h3>
            <p>Загрузите первый файл — он появится у всей команды.</p>
            {uploadBtn && (
              <UploadFile
                projects={projects.map((p) => ({ id: p.id, name: p.name }))}
                className="btn primary sm"
                label="Загрузить файл"
                icon={false}
              />
            )}
          </div>
        </div>
      </section>
    );
  }

  const counts: Record<CatKey, number> = { all: withMeta.length, docs: 0, images: 0, archives: 0 };
  for (const x of withMeta) counts[x.cat]++;

  const visible = withMeta.filter((x) => cat === 'all' || x.cat === cat);

  // Выбранный файл (?file=) или первый в общем списке — как state.fileId в макете
  const selected =
    withMeta.find((x) => x.f.id === sp.file) ?? withMeta[0];

  // Занятое место — по реальным размерам, квота 50 ГБ
  const usedBytes = files.reduce((a, f) => a + f.size, 0);
  const usedGb = usedBytes / 1024 ** 3;
  const totalGb = 50;
  const pct = Math.min(100, Math.round((usedGb / totalGb) * 100));

  return (
    <section className="screen is-active">
      <div className="toolbar">
        <div className="chips">
          {CATS.map((c) => (
            <Link
              key={c.key}
              href={`/files?cat=${c.key}`}
              className={`chip${cat === c.key ? ' is-on' : ''}`}
            >
              {c.label} <b>{counts[c.key]}</b>
            </Link>
          ))}
        </div>
        {uploadBtn}
      </div>

      <div className="files-grid">
        <section className="card" style={{ overflow: 'hidden' }}>
          <div className="tbl-scroll">
            <table className="tbl tbl-files">
              <thead>
                <tr>
                  <th>Файл</th>
                  <th>Проект</th>
                  <th>Загрузил</th>
                  <th>Дата</th>
                  <th />
                </tr>
              </thead>
              <tbody>
                {visible.length === 0 && (
                  <tr>
                    <td colSpan={5} className="empty-cell">
                      Файлов в этой категории нет
                    </td>
                  </tr>
                )}
                {visible.map(({ f, ext, cls }) => (
                  <Fragment key={f.id}>
                    <FileRow fileId={f.id} cat={cat} selected={selected.f.id === f.id}>
                      <td>
                        <span className="file-name">
                          <span className={`type-badge ${cls}`}>{ext}</span>
                          <span>
                            <b>{f.name}</b>
                            <span>
                              {fmtSize(f.size)} · {dateDate(f.createdAt)}
                            </span>
                          </span>
                        </span>
                      </td>
                      <td>{projectOf(f)}</td>
                      <td className="cell-team">
                        <span style={{ display: 'inline-flex', alignItems: 'center', gap: 6 }}>
                          <Avatar user={f.uploader} cls="xs" />
                          {f.uploader.firstName}
                        </span>
                      </td>
                      <td style={{ whiteSpace: 'nowrap' }}>{dateDate(f.createdAt)}</td>
                      <td style={{ textAlign: 'right' }}>
                        <DownloadFile
                          fileId={f.id}
                          fileName={f.name}
                          className="icon-btn"
                          style={{ width: 28, height: 28 }}
                          ariaLabel="Скачать"
                          title="Скачать"
                        >
                          <svg className="ic">
                            <use href="#i-download" />
                          </svg>
                        </DownloadFile>
                      </td>
                    </FileRow>
                  </Fragment>
                ))}
              </tbody>
            </table>
          </div>
        </section>

        <aside className="files-side">
          <section className="card storage">
            <div className="storage-top">
              <b>
                {usedGb.toFixed(1).replace('.', ',')} ГБ из {totalGb} ГБ
              </b>
              <span>{pct}%</span>
            </div>
            <div className="bar">
              <i style={{ width: `${pct}%` }} />
            </div>
            <p className="storage-note">
              Лимит одного файла — 50 МБ. Квота общая на рабочее пространство.
            </p>
          </section>

          <section className="card file-preview">
            <div className="fp-head">
              <span className={`type-badge ${selected.cls}`}>{selected.ext}</span>
              <div>
                <h3>{selected.f.name}</h3>
                <p>
                  {fmtSize(selected.f.size)} · {selected.ext}
                </p>
              </div>
            </div>
            <dl className="fp-rows">
              <div>
                <dt>Проект</dt>
                <dd>{projectOf(selected.f)}</dd>
              </div>
              <div>
                <dt>Загрузил</dt>
                <dd>
                  {selected.f.uploader.firstName} {selected.f.uploader.lastName}
                </dd>
              </div>
              <div>
                <dt>Дата</dt>
                <dd>{dateDate(selected.f.createdAt)}</dd>
              </div>
              <div>
                <dt>Доступ</dt>
                <dd>Вся команда</dd>
              </div>
            </dl>
            <div className="fp-versions">
              <div className="fp-version">
                <span className="v">v1</span>
                <span>Текущая версия</span>
                <time>{dateDate(selected.f.createdAt)}</time>
              </div>
            </div>
            <div className="fp-actions">
              <DownloadFile
                fileId={selected.f.id}
                fileName={selected.f.name}
                className="btn secondary"
              >
                <svg className="ic">
                  <use href="#i-download" />
                </svg>
                Скачать
              </DownloadFile>
              {canDelete && <DeleteFile fileId={selected.f.id} />}
            </div>
          </section>
        </aside>
      </div>
    </section>
  );
}
