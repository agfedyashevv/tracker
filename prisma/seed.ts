// Демо-данные перенесены из макета draft/mockups/tb-concept-a.html
// Запуск: npm run db:seed (после db:migrate)
import { PrismaClient } from '@prisma/client';
import bcrypt from 'bcryptjs';
import { PRESETS } from '../lib/perms';

const prisma = new PrismaClient();

// «28.11.2026» → «2026-11-28»
function iso(s: string): string {
  const [d, m, y] = s.split('.');
  return `${y}-${m}-${d}`;
}

// «Сегодня, 14:32» / «Вчера, 17:05» / «28.11, 10:22» → Date
function ts(label: string): Date {
  const now = new Date();
  const [when, time = '12:00'] = label.split(', ');
  const [hh, mm] = time.split(':').map(Number);
  const at = (base: Date) => {
    const d = new Date(base);
    d.setHours(hh, mm, 0, 0);
    return d;
  };
  if (when === 'Сегодня') return at(now);
  if (when === 'Вчера') {
    const y = new Date(now);
    y.setDate(y.getDate() - 1);
    return at(y);
  }
  const [dd, mm2] = when.split('.').map(Number);
  const d = new Date(now.getFullYear(), mm2 - 1, dd, hh, mm, 0, 0);
  return d;
}

async function main() {
  // Защита от повторной заливки: сид затирает все данные.
  // Если база не пустая — выходим. Принудительный пересброс: SEED_FORCE=1.
  const existing = await prisma.user.count();
  if (existing > 0 && process.env.SEED_FORCE !== '1') {
    console.log(`База не пустая (пользователей: ${existing}) — сид пропущен. Принудительно: SEED_FORCE=1 npm run db:seed`);
    await prisma.$disconnect();
    return;
  }

  // Полный сброс (сида только демо-данных)
  await prisma.$transaction([
    prisma.notification.deleteMany(),
    prisma.loginHistory.deleteMany(),
    prisma.actionLog.deleteMany(),
    prisma.historyEntry.deleteMany(),
    prisma.fileLink.deleteMany(),
    prisma.file.deleteMany(),
    prisma.payment.deleteMany(),
    prisma.comment.deleteMany(),
    prisma.taskParticipant.deleteMany(),
    prisma.taskTag.deleteMany(),
    prisma.task.deleteMany(),
    prisma.stage.deleteMany(),
    prisma.projectTag.deleteMany(),
    prisma.projectMember.deleteMany(),
    prisma.project.deleteMany(),
    prisma.client.deleteMany(),
    prisma.tag.deleteMany(),
    prisma.setting.deleteMany(),
    prisma.session.deleteMany(),
    prisma.user.deleteMany(),
  ]);

  const hash = await bcrypt.hash('tb2026', 10);

  /* ---------- КОМАНДА ---------- */
  type SeedUser = {
    first: string; last: string; email: string; role: string; position: string;
    avatar: string; limit: number; perms: string[]; superAdmin?: boolean; password?: string; photo?: string;
  };
  const TEAM: SeedUser[] = [
    { first: 'Мария', last: 'Лебедева', email: 'maria@tb.team', role: 'Администратор', superAdmin: true, position: 'Супер-администратор', avatar: 'av-a', limit: 8, perms: [], password: 'Lri$lFrh~VG%4r', photo: '/avatars/maria.png' },
    { first: 'Илья', last: 'Соколов', email: 'ilya@tb.team', role: 'Администратор', position: 'Администратор', avatar: 'av-b', limit: 8, perms: PRESETS.admin, password: 'Admin!2026', photo: '/avatars/ilya.png' },
    { first: 'Дарья', last: 'Морозова', email: 'daria@tb.team', role: 'Пользователь', position: 'Менеджер', avatar: 'av-c', limit: 7, perms: PRESETS.manager, password: 'Manager!2026', photo: '/avatars/daria.png' },
    { first: 'Олег', last: 'Никитин', email: 'oleg@tb.team', role: 'Пользователь', position: 'Разработчик', avatar: 'av-d', limit: 6,
      perms: ['projects.view', 'projects.edit', 'tasks.view', 'tasks.create', 'tasks.edit', 'files.view', 'files.upload'] },
    { first: 'Ксения', last: 'Орлова', email: 'ksenia@tb.team', role: 'Пользователь', position: 'Разработчик', avatar: 'av-e', limit: 6,
      perms: ['projects.view', 'tasks.view', 'tasks.create', 'tasks.edit', 'files.view', 'files.upload'] },
    { first: 'Пётр', last: 'Егоров', email: 'petr@tb.team', role: 'Пользователь', position: 'QA-инженер', avatar: 'av-f', limit: 5,
      perms: ['projects.view', 'tasks.view', 'tasks.create', 'tasks.edit', 'files.view', 'files.upload'] },
    { first: 'Тимур', last: 'Асланов', email: 'timur@tb.team', role: 'Пользователь', position: 'Исполнитель', avatar: 'av-g', limit: 4, perms: PRESETS.exec, password: 'Executor!2026', photo: '/avatars/timur.png' },
  ];
  const users: Record<string, string> = {}; // 'Мария Лебедева' → id
  for (const t of TEAM) {
    const u = await prisma.user.create({
      data: {
        firstName: t.first, lastName: t.last, email: t.email,
        passwordHash: t.password ? await bcrypt.hash(t.password, 10) : hash,
        role: t.role, superAdmin: t.superAdmin ?? false, position: t.position, avatar: t.avatar, photo: t.photo ?? null, perms: t.perms,
        loadLimit: t.limit,
      },
    });
    users[`${t.first} ${t.last}`] = u.id;
  }
  const maria = users['Мария Лебедева'];

  /* ---------- ЗАКАЗЧИКИ ---------- */
  const CLIENTS = [
    { id: 'c1', name: 'Клиника «Остров»', contact: 'Анна Ветрова', role: 'Маркетинг', phone: '+7 921 555-01-24', email: 'a.vetrova@ostrov-clinic.ru', site: 'https://ostrov-clinic.ru', note: 'Договор №14/10. Оплата в течение 5 банковских дней после подписания акта этапа.' },
    { id: 'c2', name: 'Терра Нова', contact: 'Игорь Ким', role: 'Бренд-директор', phone: '+7 921 555-02-18', email: 'kim@terranova.ru', site: 'https://terranova.ru', note: 'Работаем по предоплате 50% на каждом этапе. Согласование через бренд-комитет.' },
    { id: 'c3', name: 'Кофейня «Полюс»', contact: 'Марина Полюсова', role: 'Владелец', phone: '+7 921 555-03-07', email: 'marina@polyus.cafe', site: 'https://polyus.cafe', note: 'Проект на паузе до открытия второй точки. Оплата по факту этапа.' },
    { id: 'c4', name: 'Севморпуть', contact: 'Ольга Смирнова', role: 'PR-директор', phone: '+7 921 555-04-11', email: 'o.smirnova@sevmorput.ru', site: 'https://sevmorput.ru', note: 'Годовой отчёт к совету директоров 12.12. Срочные правки согласуем письмом.' },
    { id: 'c5', name: 'Северный сад', contact: 'Павел Орлов', role: 'Основатель', phone: '+7 921 555-05-33', email: 'pavel@severny-sad.ru', site: 'https://severny-sad.ru', note: 'Проект закрыт. По переплате 20 000 ₽ договорились о зачёте в следующем сезоне.' },
  ];
  const clients: Record<string, string> = {};
  for (const c of CLIENTS) {
    const row = await prisma.client.create({
      data: { name: c.name, contactName: c.contact, contactRole: c.role, phone: c.phone, email: c.email, site: c.site, note: c.note },
    });
    clients[c.id] = row.id;
  }

  /* ---------- ТЕГИ ---------- */
  const TAG_COLORS: Record<string, string> = {
    'вёрстка': '#4CC9F0', 'оплата': '#00A9A5', 'a11y': '#7C6BF0', 'формы': '#6B7E91',
    'контент': '#F2A93B', 'каталог': '#00A9A5', 'макет': '#4CC9F0', 'главная': '#7C6BF0',
    'запуск': '#2FBF71', 'seo': '#2FBF71', 'аналитика': '#4CC9F0', 'тексты': '#F2A93B',
    'брендинг': '#FF7A59', 'qa': '#7C6BF0', 'адаптив': '#4CC9F0', 'отчёт': '#00A9A5',
    'логотип': '#FF7A59', 'рассылка': '#F2A93B', 'баг': '#FF5C77', 'crm': '#6B7E91',
    'фидбек': '#6B7E91',
  };
  const tags: Record<string, string> = {};
  for (const [name, color] of Object.entries(TAG_COLORS)) {
    const t = await prisma.tag.create({ data: { name, color } });
    tags[name] = t.id;
  }

  /* ---------- ПРОЕКТЫ И ЭТАПЫ ---------- */
  type SeedStage = { name: string; status: string; due: string; budget: number; owner: string };
  const PROJECTS = [
    {
      key: 'ostrov', name: 'Сайт клиники «Остров»', clientId: 'c1', status: 'В работе',
      start: '12.10.2026', due: '18.12.2026', owner: 'Мария Лебедева', team: ['m1', 'm2', 'm5', 'm6'],
      desc: 'Корпоративный сайт клиники: 12 страниц, запись на приём, карточки врачей и интеграция с CRM. Работаем по этапам, оплата после приёмки каждого этапа.',
      stages: [
        { name: 'Исследование и прототипы', status: 'Завершён', due: '28.10.2026', budget: 180000, owner: 'Мария Лебедева' },
        { name: 'Дизайн', status: 'Завершён', due: '16.11.2026', budget: 320000, owner: 'Илья Соколов' },
        { name: 'Вёрстка и разработка', status: 'В работе', due: '08.12.2026', budget: 420000, owner: 'Олег Никитин' },
        { name: 'Контент и SEO', status: 'В работе', due: '12.12.2026', budget: 180000, owner: 'Дарья Морозова' },
        { name: 'Запуск и аналитика', status: 'Новый', due: '18.12.2026', budget: 140000, owner: 'Ксения Орлова' },
      ] as SeedStage[],
      history: [
        { who: 'Илья Соколов', text: 'перевёл задачу «Согласовать структуру каталога» на проверку', time: 'Сегодня, 14:32' },
        { who: 'Мария Лебедева', text: 'добавила платёж 200 000 ₽ по этапу «Вёрстка и разработка»', time: 'Сегодня, 12:10' },
        { who: 'Олег Никитин', text: 'загрузил 3 файла в проект', time: 'Вчера, 17:05' },
        { who: 'Ксения Орлова', text: 'перенесла срок этапа «Контент и SEO» на 12.12', time: '28.11, 10:22' },
      ],
    },
    {
      key: 'terra', name: 'Ребрендинг «Терра Нова»', clientId: 'c2', status: 'В работе',
      start: '20.09.2026', due: '05.01.2027', owner: 'Мария Лебедева', team: ['m1', 'm2', 'm3'],
      desc: 'Полный ребрендинг: исследование, платформа бренда, логотип, айдентика и гайдлайн. Финальные материалы передаём в январе.',
      stages: [
        { name: 'Исследование', status: 'Завершён', due: '20.10.2026', budget: 120000, owner: 'Мария Лебедева' },
        { name: 'Концепция', status: 'Завершён', due: '05.11.2026', budget: 240000, owner: 'Илья Соколов' },
        { name: 'Айдентика', status: 'В работе', due: '10.12.2026', budget: 300000, owner: 'Илья Соколов' },
        { name: 'Гайдлайн', status: 'Новый', due: '20.12.2026', budget: 200000, owner: 'Дарья Морозова' },
      ] as SeedStage[],
      history: [
        { who: 'Илья Соколов', text: 'перевёл задачу «Собрать финальный макет главной» на проверку', time: 'Сегодня, 14:32' },
        { who: 'Мария Лебедева', text: 'согласовала концепцию айдентики с заказчиком', time: 'Вчера, 16:40' },
        { who: 'Илья Соколов', text: 'загрузил файл maket-glavnoy-v3.fig', time: '26.11, 13:20' },
        { who: 'Мария Лебедева', text: 'добавила платёж 150 000 ₽ по этапу «Айдентика»', time: '24.11, 11:02' },
      ],
    },
    {
      key: 'polyus', name: 'Интернет-магазин «Полюс»', clientId: 'c3', status: 'На паузе',
      start: '01.10.2026', due: '20.02.2027', owner: 'Мария Лебедева', team: ['m4', 'm3', 'm5'],
      desc: 'Интернет-магазин кофе: каталог, корзина, оплата, доставка и программа лояльности. Проект приостановлен заказчиком до открытия второй точки.',
      stages: [
        { name: 'Проектирование', status: 'Завершён', due: '14.10.2026', budget: 250000, owner: 'Мария Лебедева' },
        { name: 'Дизайн', status: 'Завершён', due: '08.11.2026', budget: 350000, owner: 'Илья Соколов' },
        { name: 'Разработка', status: 'В работе', due: '20.01.2027', budget: 600000, owner: 'Олег Никитин' },
        { name: 'Контент', status: 'Новый', due: '10.02.2027', budget: 150000, owner: 'Дарья Морозова' },
        { name: 'Запуск', status: 'Новый', due: '20.02.2027', budget: 150000, owner: 'Ксения Орлова' },
      ] as SeedStage[],
      history: [
        { who: 'Мария Лебедева', text: 'поставила проект на паузу по просьбе заказчика', time: '27.11, 15:30' },
        { who: 'Олег Никитин', text: 'взял в работу задачу «Исправить ошибку в калькуляторе доставки»', time: 'Вчера, 10:12' },
        { who: 'Мария Лебедева', text: 'загрузила структуру каталога', time: '25.11, 09:40' },
        { who: 'Олег Никитин', text: 'сверстал страницу «Цены»', time: '20.11, 18:05' },
      ],
    },
    {
      key: 'sevmorput', name: 'Годовой отчёт «Севморпуть»', clientId: 'c4', status: 'В работе',
      start: '10.09.2026', due: '12.12.2026', owner: 'Мария Лебедева', team: ['m1', 'm6'],
      desc: 'Годовой отчёт для совета директоров: сбор материалов, дизайн, вёрстка и печать тиража. Осталось согласовать развороты и отправить в типографию.',
      stages: [
        { name: 'Сбор материалов', status: 'Завершён', due: '01.11.2026', budget: 90000, owner: 'Мария Лебедева' },
        { name: 'Дизайн', status: 'Завершён', due: '15.11.2026', budget: 150000, owner: 'Илья Соколов' },
        { name: 'Вёрстка', status: 'На проверке', due: '05.12.2026', budget: 120000, owner: 'Пётр Егоров' },
        { name: 'Печать и доставка', status: 'Новый', due: '12.12.2026', budget: 60000, owner: 'Мария Лебедева' },
      ] as SeedStage[],
      history: [
        { who: 'Мария Лебедева', text: 'собрала черновик отчёта', time: 'Сегодня, 11:20' },
        { who: 'Мария Лебедева', text: 'добавила платёж 29 000 ₽ по этапу «Вёрстка»', time: '26.11, 09:15' },
        { who: 'Пётр Егоров', text: 'проверил вёрстку разворотов', time: '25.11, 17:48' },
        { who: 'Мария Лебедева', text: 'согласовала дизайн с заказчиком', time: '18.11, 14:00' },
      ],
    },
    {
      key: 'sad', name: 'Лендинг «Северный сад»', clientId: 'c5', status: 'Завершён',
      start: '01.09.2026', due: '30.10.2026', owner: 'Мария Лебедева', team: ['m1', 'm2'],
      desc: 'Лендинг для питомника растений: дизайн и вёрстка. Проект завершён, все этапы приняты. По этапу «Вёрстка» образовалась переплата 20 000 ₽.',
      stages: [
        { name: 'Дизайн', status: 'Завершён', due: '10.10.2026', budget: 120000, owner: 'Илья Соколов' },
        { name: 'Вёрстка', status: 'Завершён', due: '30.10.2026', budget: 160000, owner: 'Олег Никитин' },
      ] as SeedStage[],
      history: [
        { who: 'Мария Лебедева', text: 'закрыла этап «Вёрстка» и проект', time: '30.10, 16:10' },
        { who: 'Мария Лебедева', text: 'зафиксировала переплату 20 000 ₽ по этапу', time: '28.10, 12:00' },
        { who: 'Илья Соколов', text: 'сдал дизайн', time: '10.10, 15:42' },
        { who: 'Мария Лебедева', text: 'создала проект', time: '01.09, 10:05' },
      ],
    },
  ];

  const projectIds: Record<string, string> = {}; // key → id
  const stageIds: Record<string, string> = {}; // 'ostrov/Дизайн' → id

  for (const p of PROJECTS) {
    const teamNames = p.team.map((m) => {
      const t = TEAM[Number(m.slice(1)) - 1];
      return `${t.first} ${t.last}`;
    });
    const proj = await prisma.project.create({
      data: {
        name: p.name, clientId: clients[p.clientId], description: p.desc, status: p.status,
        start: iso(p.start), due: iso(p.due), ownerId: users[p.owner],
        members: { create: teamNames.map((n) => ({ userId: users[n] })) },
      },
    });
    projectIds[p.key] = proj.id;
    for (let i = 0; i < p.stages.length; i++) {
      const s = p.stages[i];
      const stage = await prisma.stage.create({
        data: {
          projectId: proj.id, name: s.name, status: s.status, due: iso(s.due),
          budget: s.budget, responsibleId: users[s.owner], position: i,
        },
      });
      stageIds[`${p.key}/${s.name}`] = stage.id;
    }
    // История проекта
    for (const h of p.history) {
      await prisma.historyEntry.create({
        data: {
          entityType: 'project', entityId: proj.id, userId: users[h.who],
          text: h.text, createdAt: ts(h.time),
        },
      });
    }
  }

  /* ---------- ЗАДАЧИ ---------- */
  // stage — подпись этапа из макета; mapStage — реальное имя этапа в проекте
  type SeedTask = {
    id: number; title: string; project: string; stage: string; mapStage?: string;
    status: string; prio: string; due: string; owner: string; participants?: string[];
    tags?: string[];
    subs?: [string, boolean][];
    comments?: { who: string; time: string; text: string }[];
    files?: { name: string; size: number; ext: string }[];
  };
  const TASKS: SeedTask[] = [
    { id: 1, title: 'Проверить вёрстку страницы оплаты', project: 'polyus', stage: 'Разработка', mapStage: 'Разработка', status: 'В работе', prio: 'Высокий', due: '30.11.2026', owner: 'Олег Никитин', participants: ['Дарья Морозова'], tags: ['вёрстка', 'оплата'],
      subs: [['Проверить форму карты', true], ['Сверить состояния ошибок', false], ['Проверить адаптив 390', false]],
      comments: [
        { who: 'Мария Лебедева', time: 'Сегодня, 10:12', text: 'Добавьте, пожалуйста, состояние «оплата отклонена» — клиент просил показать его в демо.' },
        { who: 'Олег Никитин', time: 'Сегодня, 11:40', text: 'Понял, добавлю вместе с ошибками валидации.' },
      ],
      files: [{ name: 'payment-page.png', size: 430080, ext: 'IMG' }] },
    { id: 2, title: 'Аудит доступности форм заявки', project: 'ostrov', stage: 'Дизайн', mapStage: 'Дизайн', status: 'К выполнению', prio: 'Высокий', due: '01.12.2026', owner: 'Пётр Егоров', participants: ['Мария Лебедева'], tags: ['a11y', 'формы'] },
    { id: 3, title: 'Подготовить контент для карточек товара', project: 'polyus', stage: 'Контент', mapStage: 'Контент', status: 'К выполнению', prio: 'Срочный', due: '02.12.2026', owner: 'Дарья Морозова', participants: ['Мария Лебедева'], tags: ['контент'] },
    { id: 4, title: 'Согласовать структуру каталога', project: 'ostrov', stage: 'Проектирование', mapStage: 'Исследование и прототипы', status: 'На проверке', prio: 'Обычный', due: '03.12.2026', owner: 'Мария Лебедева', participants: ['Илья Соколов'], tags: ['каталог'],
      subs: [['Проверить вложенность разделов', true], ['Сверить с CRM', true], ['Согласовать с заказчиком', false]],
      comments: [{ who: 'Мария Лебедева', time: 'Сегодня, 12:04', text: 'Структуру согласовали, осталось подтвердить раздел «Врачи» у клиники.' }],
      files: [{ name: 'catalog-structure.xlsx', size: 655360, ext: 'XLSX' }] },
    { id: 5, title: 'Собрать финальный макет главной', project: 'terra', stage: 'Дизайн', mapStage: 'Концепция', status: 'На проверке', prio: 'Высокий', due: '04.12.2026', owner: 'Илья Соколов', participants: ['Мария Лебедева', 'Дарья Морозова'], tags: ['макет', 'главная'],
      subs: [['Hero-блок', true], ['Блок с кейсами', true], ['Адаптив 1440 и 1280', false]],
      comments: [
        { who: 'Илья Соколов', time: 'Сегодня, 14:30', text: 'Готово к проверке. В hero оставил вариант с крупной типографикой.' },
        { who: 'Мария Лебедева', time: 'Сегодня, 14:46', text: 'Посмотрю сегодня после созвона.' },
      ],
      files: [{ name: 'maket-glavnoy-v3.fig', size: 19608314, ext: 'FIG' }] },
    { id: 6, title: 'Перенести блог на новый домен', project: 'polyus', stage: 'Запуск', mapStage: 'Запуск', status: 'В работе', prio: 'Обычный', due: '07.12.2026', owner: 'Ксения Орлова', participants: ['Олег Никитин'], tags: ['запуск', 'seo'] },
    { id: 7, title: 'Настроить аналитику целей', project: 'ostrov', stage: 'Запуск', mapStage: 'Запуск и аналитика', status: 'К выполнению', prio: 'Обычный', due: '10.12.2026', owner: 'Тимур Асланов', tags: ['аналитика'] },
    { id: 8, title: 'Подготовить тексты для блока «Врачи»', project: 'ostrov', stage: 'Контент', mapStage: 'Контент и SEO', status: 'В работе', prio: 'Обычный', due: '05.12.2026', owner: 'Дарья Морозова', participants: ['Пётр Егоров'], tags: ['контент', 'тексты'] },
    { id: 9, title: 'Сверстать страницу «Цены»', project: 'polyus', stage: 'Разработка', mapStage: 'Разработка', status: 'Выполнено', prio: 'Высокий', due: '28.11.2026', owner: 'Олег Никитин', tags: ['вёрстка'] },
    { id: 10, title: 'Обновить гайд по фирменному стилю', project: 'terra', stage: 'Брендинг', mapStage: 'Гайдлайн', status: 'Выполнено', prio: 'Обычный', due: '27.11.2026', owner: 'Илья Соколов', tags: ['брендинг'] },
    { id: 11, title: 'Проверить адаптив карточки врача', project: 'ostrov', stage: 'QA', mapStage: 'Вёрстка и разработка', status: 'На проверке', prio: 'Высокий', due: '02.12.2026', owner: 'Пётр Егоров', participants: ['Олег Никитин'], tags: ['qa', 'адаптив'],
      subs: [['390 × 844', true], ['768 × 1024', true], ['1280 × 800', false]] },
    { id: 12, title: 'Собрать отчёт для «Севморпути»', project: 'sevmorput', stage: 'Отчётность', mapStage: 'Сбор материалов', status: 'В работе', prio: 'Срочный', due: '03.12.2026', owner: 'Мария Лебедева', participants: ['Пётр Егоров'], tags: ['отчёт'],
      subs: [['Собрать цифры по проектам', true], ['Сверить с бухгалтерией', false], ['Собрать подписи', false]],
      files: [{ name: 'report-sevmorput-draft.docx', size: 3984588, ext: 'DOCX' }] },
    { id: 13, title: 'Согласовать логотип с заказчиком', project: 'terra', stage: 'Брендинг', mapStage: 'Айдентика', status: 'На проверке', prio: 'Обычный', due: '04.12.2026', owner: 'Илья Соколов', participants: ['Мария Лебедева'], tags: ['логотип'] },
    { id: 14, title: 'Подготовить письмо о запуске', project: 'sevmorput', stage: 'Контент', mapStage: 'Сбор материалов', status: 'К выполнению', prio: 'Низкий', due: '09.12.2026', owner: 'Ксения Орлова', tags: ['рассылка'] },
    { id: 15, title: 'Исправить ошибку в калькуляторе доставки', project: 'polyus', stage: 'Разработка', mapStage: 'Разработка', status: 'К выполнению', prio: 'Срочный', due: '30.11.2026', owner: 'Олег Никитин', participants: ['Мария Лебедева'], tags: ['баг', 'оплата'] },
    { id: 16, title: 'Обновить схему этапов в CRM', project: 'sevmorput', stage: 'Проектирование', mapStage: 'Сбор материалов', status: 'Выполнено', prio: 'Низкий', due: '26.11.2026', owner: 'Тимур Асланов', tags: ['crm'] },
    { id: 17, title: 'Собрать фидбек после демо', project: 'ostrov', stage: 'Аналитика', mapStage: 'Запуск и аналитика', status: 'В работе', prio: 'Низкий', due: '11.12.2026', owner: 'Мария Лебедева', participants: ['Илья Соколов'], tags: ['фидбек'] },
    { id: 18, title: 'Проверить контраст кнопок по WCAG', project: 'terra', stage: 'QA', mapStage: 'Айдентика', status: 'Выполнено', prio: 'Обычный', due: '29.11.2026', owner: 'Пётр Егоров', tags: ['qa', 'a11y'] },
    { id: 19, title: 'Согласовать рубрики блога', project: 'polyus', stage: 'Контент', mapStage: 'Контент', status: 'На проверке', prio: 'Обычный', due: '06.12.2026', owner: 'Дарья Морозова', participants: ['Мария Лебедева'], tags: ['контент', 'тексты'] },
    { id: 20, title: 'Проверить интеграцию CRM с сайтом', project: 'ostrov', stage: 'Вёрстка и разработка', mapStage: 'Вёрстка и разработка', status: 'В работе', prio: 'Высокий', due: '10.12.2026', owner: 'Тимур Асланов', participants: ['Олег Никитин'], tags: ['crm', 'аналитика'] },
  ];

  // Файлы, уже известные из общего списка (чтобы не плодить дубли)
  const fileIds: Record<string, string> = {};
  const seedFile = async (name: string, size: number, ext: string, uploader: string) => {
    if (fileIds[name]) return fileIds[name];
    const f = await prisma.file.create({
      data: { name, size, mime: '', path: '', uploaderId: users[uploader] },
    });
    fileIds[name] = f.id;
    return f.id;
  };

  const taskIds: Record<string, string> = {}; // title → id, для ссылок в уведомлениях
  for (const t of TASKS) {
    const task = await prisma.task.create({
      data: {
        title: t.title, projectId: projectIds[t.project],
        stageId: t.mapStage ? stageIds[`${t.project}/${t.mapStage}`] : null,
        status: t.status, priority: t.prio, due: iso(t.due),
        assigneeId: users[t.owner],
        participants: t.participants
          ? { create: t.participants.map((p) => ({ userId: users[p] })) }
          : undefined,
        tags: t.tags ? { create: t.tags.map((n) => ({ tagId: tags[n] })) } : undefined,
      },
    });
    taskIds[t.title] = task.id;
    if (t.subs) {
      for (let i = 0; i < t.subs.length; i++) {
        await prisma.task.create({
          data: {
            title: t.subs[i][0], projectId: projectIds[t.project], parentId: task.id,
            status: t.subs[i][1] ? 'Выполнено' : 'К выполнению',
            assigneeId: users[t.owner], position: i,
          },
        });
      }
    }
    if (t.comments) {
      for (const c of t.comments) {
        await prisma.comment.create({
          data: { taskId: task.id, userId: users[c.who], text: c.text, createdAt: ts(c.time) },
        });
      }
    }
    if (t.files) {
      for (const f of t.files) {
        const fid = await seedFile(f.name, f.size, f.ext, t.owner);
        await prisma.fileLink.create({
          data: { fileId: fid, entityType: 'task', entityId: task.id },
        });
      }
    }
  }

  /* ---------- ПЛАТЕЖИ ---------- */
  // 9 строк из макета + 6 закрывающих остатки этапов (в макете «оплачено»
  // по этапам включает и ранние поступления, которых нет в списке)
  const PAYMENTS = [
    { date: '28.11.2026', project: 'ostrov', stage: 'Вёрстка и разработка', sum: 200000, invoice: '№104', note: '' },
    { date: '26.11.2026', project: 'sevmorput', stage: 'Вёрстка', sum: 29000, invoice: '№103', note: '' },
    { date: '24.11.2026', project: 'sad', stage: 'Вёрстка', sum: 180000, invoice: '№102', note: 'переплата 20 000 ₽' },
    { date: '20.11.2026', project: 'ostrov', stage: 'Контент и SEO', sum: 80000, invoice: '№101', note: '' },
    { date: '18.11.2026', project: 'terra', stage: 'Айдентика', sum: 150000, invoice: '№100', note: '' },
    { date: '15.11.2026', project: 'polyus', stage: 'Разработка', sum: 300000, invoice: '№99', note: '' },
    { date: '12.11.2026', project: 'sevmorput', stage: 'Дизайн', sum: 150000, invoice: '№98', note: '' },
    { date: '08.11.2026', project: 'sad', stage: 'Дизайн', sum: 120000, invoice: '№97', note: '' },
    { date: '05.11.2026', project: 'polyus', stage: 'Дизайн', sum: 350000, invoice: '№96', note: '' },
    { date: '03.11.2026', project: 'sevmorput', stage: 'Сбор материалов', sum: 90000, invoice: '№95', note: '' },
    { date: '30.10.2026', project: 'terra', stage: 'Концепция', sum: 240000, invoice: '№94', note: '' },
    { date: '29.10.2026', project: 'ostrov', stage: 'Исследование и прототипы', sum: 180000, invoice: '№93', note: '' },
    { date: '26.10.2026', project: 'polyus', stage: 'Проектирование', sum: 250000, invoice: '№92', note: '' },
    { date: '20.10.2026', project: 'terra', stage: 'Исследование', sum: 120000, invoice: '№91', note: '' },
    { date: '16.10.2026', project: 'ostrov', stage: 'Дизайн', sum: 320000, invoice: '№90', note: '' },
  ];
  const paymentIds: Record<string, string> = {}; // номер счёта → id, для ссылок из уведомлений
  for (const p of PAYMENTS) {
    const stageId = stageIds[`${p.project}/${p.stage}`];
    const payment = await prisma.payment.create({
      data: {
        amount: p.sum, date: iso(p.date), comment: p.note,
        clientId: (await prisma.project.findUniqueOrThrow({ where: { id: projectIds[p.project] } })).clientId,
        projectId: projectIds[p.project], stageId, registeredById: maria,
      },
    });
    paymentIds[p.invoice] = payment.id;
  }

  /* ---------- ФАЙЛЫ ПРОЕКТОВ ---------- */
  const FILES = [
    { name: 'brief-ostrov.pdf', size: 2516582, project: 'ostrov', owner: 'Дарья Морозова', date: '28.11.2026' },
    { name: 'maket-glavnoy-v3.fig', size: 19608314, project: 'terra', owner: 'Илья Соколов', date: '27.11.2026' },
    { name: 'catalog-structure.xlsx', size: 655360, project: 'polyus', owner: 'Мария Лебедева', date: '25.11.2026' },
    { name: 'logo-concepts.zip', size: 35862937, project: 'terra', owner: 'Илья Соколов', date: '22.11.2026' },
    { name: 'dogovor-ostrov.pdf', size: 1153433, project: 'ostrov', owner: 'Мария Лебедева', date: '20.11.2026' },
    { name: 'photo-team-ostrov.zip', size: 50855936, project: 'ostrov', owner: 'Дарья Морозова', date: '18.11.2026' },
    { name: 'report-sevmorput-draft.docx', size: 3984588, project: 'sevmorput', owner: 'Мария Лебедева', date: '15.11.2026' },
    { name: 'prices-final.xlsx', size: 430080, project: 'polyus', owner: 'Олег Никитин', date: '12.11.2026' },
  ];
  for (const f of FILES) {
    const fid = await seedFile(f.name, f.size, f.name.split('.').pop()!.toUpperCase(), f.owner);
    const exists = await prisma.fileLink.findFirst({
      where: { fileId: fid, entityType: 'project', entityId: projectIds[f.project] },
    });
    if (!exists) {
      await prisma.fileLink.create({
        data: { fileId: fid, entityType: 'project', entityId: projectIds[f.project] },
      });
    }
  }

  /* ---------- УВЕДОМЛЕНИЯ ---------- */
  const NOTIFS = [
    { type: 'task', icon: 'check-square', tone: 'blue', unread: true, text: '<b>Илья Соколов</b> перевёл задачу «Собрать финальный макет главной» на проверку', meta: 'Проект «Ребрендинг „Терра Нова“» · 14:32', link: `/tasks?task=${taskIds['Собрать финальный макет главной']}` },
    { type: 'finance', icon: 'wallet', tone: 'green', unread: true, text: 'Поступил платёж <b>200 000 ₽</b> от клиники «Остров»', meta: 'Этап «Вёрстка и разработка» · 12:10', link: `/finance?payment=${paymentIds['№104']}` },
    { type: 'task', icon: 'alert', tone: 'red', unread: true, text: 'Просрочена задача «Аудит доступности форм заявки»', meta: 'Срок был 01.12 · 09:00', link: `/tasks?task=${taskIds['Аудит доступности форм заявки']}` },
    { type: 'project', icon: 'folder', tone: 'teal', unread: false, text: 'Проект «Лендинг „Северный сад“» завершён', meta: 'Все этапы приняты и оплачены · вчера', link: `/project/${projectIds.sad}` },
    { type: 'task', icon: 'message', tone: 'blue', unread: false, text: '<b>Мария Лебедева</b> оставила комментарий к задаче «Согласовать структуру каталога»', meta: 'Проект «Сайт клиники „Остров“» · вчера', link: `/tasks?task=${taskIds['Согласовать структуру каталога']}` },
    { type: 'file', icon: 'upload', tone: 'violet', unread: false, text: 'Загружено 3 файла в проект «Интернет-магазин „Полюс“»', meta: 'Олег Никитин · 28.11', link: '/files' },
    { type: 'system', icon: 'shield', tone: 'steel', unread: false, text: 'Новый вход в аккаунт с MacBook Pro', meta: 'Москва · 28.11, 09:02', link: '/settings' },
    { type: 'finance', icon: 'wallet', tone: 'green', unread: false, text: 'Платёж <b>150 000 ₽</b> по проекту «Ребрендинг „Терра Нова“» подтверждён', meta: 'Счёт №100 · 18.11', link: `/finance?payment=${paymentIds['№100']}` },
  ];
  for (const n of NOTIFS) {
    await prisma.notification.create({
      data: { userId: maria, type: n.type, icon: n.icon, tone: n.tone, text: n.text, meta: n.meta, link: n.link, read: !n.unread },
    });
  }

  // Уведомления менеджеру и исполнителю
  const EXTRA_NOTIFS = [
    { who: 'Дарья Морозова', type: 'task', icon: 'check-square', tone: 'blue', unread: true, text: 'Задача «Согласовать рубрики блога» ждёт проверки', meta: 'Проект «Интернет-магазин „Полюс“» · сегодня', link: `/tasks?task=${taskIds['Согласовать рубрики блога']}` },
    { who: 'Тимур Асланов', type: 'task', icon: 'alert', tone: 'red', unread: true, text: 'Вам назначена задача «Проверить интеграцию CRM с сайтом»', meta: 'Проект «Сайт клиники „Остров“» · сегодня', link: `/tasks?task=${taskIds['Проверить интеграцию CRM с сайтом']}` },
    { who: 'Тимур Асланов', type: 'task', icon: 'clock', tone: 'steel', unread: false, text: 'Задача «Настроить аналитику целей» ждёт выполнения', meta: 'Проект «Сайт клиники „Остров“» · вчера', link: `/tasks?task=${taskIds['Настроить аналитику целей']}` },
  ];
  for (const n of EXTRA_NOTIFS) {
    await prisma.notification.create({
      data: { userId: users[n.who], type: n.type, icon: n.icon, tone: n.tone, text: n.text, meta: n.meta, link: n.link, read: !n.unread },
    });
  }

  /* ---------- ИСТОРИЯ ВХОДОВ ---------- */
  const LOGINS = [
    { date: '02.12.2026', time: '09:02', ip: '127.0.0.1', ua: 'MacBook Pro · Chrome 131 · Москва' },
    { date: '01.12.2026', time: '19:44', ip: '127.0.0.1', ua: 'iPhone 15 · Safari · Москва' },
    { date: '30.11.2026', time: '08:51', ip: '127.0.0.1', ua: 'MacBook Pro · Chrome 131 · Москва' },
    { date: '28.11.2026', time: '10:15', ip: '127.0.0.1', ua: 'Windows · офис · Chrome 130 · Санкт-Петербург' },
  ];
  for (const l of LOGINS) {
    const [hh, mm] = l.time.split(':').map(Number);
    const d = new Date(iso(l.date) + 'T00:00:00');
    d.setHours(hh, mm, 0, 0);
    await prisma.loginHistory.create({
      data: { userId: maria, ip: l.ip, userAgent: l.ua, createdAt: d },
    });
  }

  console.log('Сид готов: 7 пользователей, 5 заказчиков, 5 проектов, 20 задач, 15 платежей.');
}

main()
  .catch((e) => {
    console.error(e);
    process.exit(1);
  })
  .finally(() => prisma.$disconnect());
