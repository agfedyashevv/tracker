import { requireUser } from '@/lib/auth';
import { prisma } from '@/lib/db';
import { Shell, type SearchItem } from '@/components/shell';
import { taskCode, todayIso } from '@/lib/format';
import { getDensity } from '@/lib/prefs';
import { can } from '@/lib/perms';

export const dynamic = 'force-dynamic';

export default async function AppLayout({ children }: { children: React.ReactNode }) {
  const user = await requireUser();
  const today = todayIso();

  const [myActive, myWork, projectsCount, unread, dueToday, teamCount, clientsCount, stagesCount, filesCount, density, tasks, projects] = await Promise.all([
    prisma.task.count({
      where: { assigneeId: user.id, parentId: null, status: { not: 'Выполнено' } },
    }),
    prisma.task.count({
      where: { assigneeId: user.id, parentId: null, status: 'В работе' },
    }),
    prisma.project.count({ where: { deleted: false } }),
    prisma.notification.count({ where: { userId: user.id, read: false } }),
    prisma.task.count({ where: { parentId: null, due: today } }),
    prisma.user.count(),
    prisma.client.count({ where: { archived: false } }),
    prisma.stage.count({ where: { project: { deleted: false } } }),
    prisma.file.count(),
    getDensity(user.id),
    prisma.task.findMany({
      where: { parentId: null },
      select: {
        id: true,
        title: true,
        project: { select: { name: true } },
        stage: { select: { name: true } },
      },
      take: 300,
    }),
    prisma.project.findMany({
      where: { deleted: false },
      select: { id: true, name: true, client: { select: { name: true } } },
    }),
  ]);

  // Поиск учитывает права доступа (ТЗ 14)
  const access = {
    tasks: can(user, 'tasks.view'),
    projects: can(user, 'projects.view'),
    team: can(user, 'team.view'),
    clients: can(user, 'projects.view'),
    finance: can(user, 'finance.view'),
    files: can(user, 'files.view'),
  };

  const searchIndex: SearchItem[] = [
    ...(can(user, 'projects.view')
      ? projects.map((p) => ({
          title: p.name,
          sub: p.client.name,
          href: `/project/${p.id}`,
          kind: 'project' as const,
        }))
      : []),
    ...(can(user, 'tasks.view')
      ? tasks.map((t) => ({
          title: t.title,
          sub: [t.project.name, t.stage?.name].filter(Boolean).join(' · '),
          href: `/tasks?task=${t.id}`,
          kind: 'task' as const,
          code: taskCode(t.id),
        }))
      : []),
  ];

  return (
    <Shell
      user={{
        firstName: user.firstName,
        lastName: user.lastName,
        role: user.role,
        position: user.position,
        superAdmin: user.superAdmin,
        avatar: user.avatar,
        photo: user.photo,
      }}
      counts={{
        myActive,
        myWork,
        projects: projectsCount,
        unread,
        dueToday,
        team: teamCount,
        clients: clientsCount,
        stages: stagesCount,
        files: filesCount,
      }}
      access={access}
      density={density}
      searchIndex={searchIndex}
    >
      {children}
    </Shell>
  );
}
