export const dynamic = 'force-dynamic';

import { prisma } from '@/lib/db';
import { requireUser, getCurrentSessionKey, sessionKey } from '@/lib/auth';
import { getDensity, getNotifyPrefs } from '@/lib/prefs';
import ProfileForm from './profile-form';
import PhotoUploader from './photo-uploader';
import AppearanceForm from './appearance-form';
import NotifyForm from './notify-form';
import PasswordForm from './password-form';
import TagsCard from './tags-card';
import { endSession, endOtherSessions } from '@/lib/actions/settings';
import { logout } from '@/lib/actions/auth';
import { isViewer } from '@/lib/perms';
import pkg from '@/package.json';

function dateTime(d: Date, timeZone: string): string {
  const parts = new Intl.DateTimeFormat('ru-RU', {
    timeZone,
    day: '2-digit',
    month: '2-digit',
    year: 'numeric',
    hour: '2-digit',
    minute: '2-digit',
    hour12: false,
  }).formatToParts(d);
  const get = (type: string) => parts.find((p) => p.type === type)?.value ?? '';
  return `${get('day')}.${get('month')}.${get('year')}, ${get('hour')}:${get('minute')}`;
}

/** "MacBook Pro · Chrome 131 · Москва" → устройство / браузер / место */
function agentParts(ua: string): { device: string; browser: string; place: string } {
  const parts = ua.split('·').map((s) => s.trim()).filter(Boolean);
  if (parts.length >= 3) {
    return {
      device: parts[0],
      browser: parts.slice(1, -1).join(' · '),
      place: parts[parts.length - 1],
    };
  }
  if (parts.length === 2) return { device: parts[0], browser: parts[1], place: '—' };
  return { device: ua || 'Устройство не определено', browser: '—', place: '—' };
}

export default async function SettingsPage() {
  const user = await requireUser();
  // Только хеш текущего сеанса — сам токен в разметку не попадает
  const currentKey = await getCurrentSessionKey();

  const [sessions, logins, tags, density, prefs] = await Promise.all([
    prisma.session.findMany({ where: { userId: user.id }, orderBy: { createdAt: 'desc' } }),
    prisma.loginHistory.findMany({
      where: { userId: user.id },
      orderBy: { createdAt: 'desc' },
      take: 4,
    }),
    prisma.tag.findMany({ orderBy: { name: 'asc' } }),
    getDensity(user.id),
    getNotifyPrefs(user.id),
  ]);

  const isAdmin = user.role === 'Администратор';
  // Только просмотр: профиль, фото и пароль показываем, но менять нельзя
  const readOnly = isViewer(user);
  const otherSessions = sessions.filter((s) => sessionKey(s.token) !== currentKey);

  return (
    <section className="screen is-active">
      <div className="settings-grid">
        <div className="stack">
          <section className="card">
            <div className="card-head">
              <div>
                <h2>Профиль</h2>
                <p>Имя, контакты и роль в пространстве</p>
              </div>
            </div>
            <div className="card-body" style={{ paddingBottom: 0 }}>
              <PhotoUploader
                photo={user.photo}
                firstName={user.firstName}
                lastName={user.lastName}
                avatar={user.avatar}
                readOnly={readOnly}
              />
            </div>
            <ProfileForm
              user={{
                firstName: user.firstName,
                lastName: user.lastName,
                email: user.email,
                position: user.position,
                timezone: user.timezone,
                role: user.superAdmin ? 'Супер-администратор' : user.role,
              }}
              readOnly={readOnly}
            />
          </section>

          <section className="card">
            <div className="card-head">
              <div>
                <h2>Внешний вид</h2>
                <p>Тема и плотность интерфейса</p>
              </div>
            </div>
            <AppearanceForm density={density} />
          </section>

          <section className="card">
            <div className="card-head">
              <div>
                <h2>Уведомления</h2>
                <p>Что присылать в центр уведомлений</p>
              </div>
            </div>
            <NotifyForm prefs={prefs} />
          </section>

          {isAdmin && <TagsCard tags={tags} />}
        </div>

        <div className="stack">
          <section className="card" id="security">
            <div className="card-head">
              <div>
                <h2>Безопасность</h2>
                <p>Пароль и активные сеансы</p>
              </div>
            </div>
            <div className="card-body">
              <div className="set-row" style={{ opacity: 0.6 }}>
                <div className="set-row-text">
                  <b>Двухфакторная аутентификация</b>
                  <span>Код из приложения при входе — на следующем этапе</span>
                </div>
                <label className="switch">
                  <input type="checkbox" disabled />
                </label>
              </div>
              <div className="set-row">
                <div className="set-row-text">
                  <b>Пароль</b>
                  <span>Хранится в виде bcrypt-хеша</span>
                </div>
                <PasswordForm readOnly={readOnly} />
              </div>
              <div className="set-row">
                <div className="set-row-text">
                  <b>Выход из аккаунта</b>
                  <span>Завершить текущий сеанс и вернуться на страницу входа</span>
                </div>
                <form action={logout}>
                  <button type="submit" className="btn danger sm">
                    <svg className="ic">
                      <use href="#i-logout" />
                    </svg>
                    Выйти
                  </button>
                </form>
              </div>

              <div className="perm-head" style={{ marginTop: 14 }}>
                <h3>Активные сеансы</h3>
                {otherSessions.length > 0 && (
                  <form action={endOtherSessions}>
                    <button type="submit" className="btn ghost sm">
                      Завершить остальные
                    </button>
                  </form>
                )}
              </div>
              <div className="sessions">
                {sessions.map((s) => {
                  const current = sessionKey(s.token) === currentKey;
                  const a = agentParts(s.userAgent ?? '');
                  return (
                    <div className="session-row" key={sessionKey(s.token)}>
                      <svg className="ic">
                        <use href={a.device.toLowerCase().includes('iphone') || a.device.toLowerCase().includes('android') ? '#i-smartphone' : '#i-monitor'} />
                      </svg>
                      <span className="session-text">
                        <b>{a.device}</b>
                        <span>
                          {s.ip || 'IP неизвестен'} · {a.browser} · с{' '}
                          {dateTime(s.createdAt, user.timezone)}
                        </span>
                      </span>
                      {current ? (
                        <span
                          className="tag"
                          style={{ background: 'var(--teal-soft)', color: 'var(--teal-ink)' }}
                        >
                          Текущий
                        </span>
                      ) : (
                        <form action={endSession}>
                          <input type="hidden" name="sessionKey" value={sessionKey(s.token)} />
                          <button type="submit" className="btn ghost sm">
                            Завершить
                          </button>
                        </form>
                      )}
                    </div>
                  );
                })}
              </div>
            </div>
          </section>

          <section className="card">
            <div className="card-head">
              <div>
                <h2>История входов</h2>
                <p>Последние {logins.length} входов в аккаунт</p>
              </div>
            </div>
            <div className="tbl-scroll">
              <table className="tbl">
                <thead>
                  <tr>
                    <th>Дата</th>
                    <th>Устройство</th>
                    <th>Место</th>
                    <th>Браузер</th>
                  </tr>
                </thead>
                <tbody>
                  {logins.length === 0 && (
                    <tr>
                      <td colSpan={4} className="empty-cell">
                        Записей о входах пока нет
                      </td>
                    </tr>
                  )}
                  {logins.map((l) => {
                    const a = agentParts(l.userAgent ?? '');
                    return (
                      <tr key={l.id}>
                        <td style={{ whiteSpace: 'nowrap' }}>
                          {dateTime(l.createdAt, user.timezone)}
                        </td>
                        <td>{a.device}</td>
                        <td>{a.place}</td>
                        <td>{a.browser}</td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
          </section>

          <section className="card">
            <div className="card-head">
              <div>
                <h2>О приложении</h2>
              </div>
            </div>
            <div className="card-body">
              <p className="desc-text small" style={{ fontSize: 11 }}>
                tb — трекер проектов, задач и финансов для команды 5–10 человек. Next.js + PostgreSQL.
              </p>
              <p className="hint" style={{ margin: '8px 0 0' }}>
                Версия {pkg.version}
              </p>
            </div>
          </section>
        </div>
      </div>
    </section>
  );
}
