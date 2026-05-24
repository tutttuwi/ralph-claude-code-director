import { notFound } from 'next/navigation';
import { prisma } from '@/lib/db';
import { ProjectDashboard } from './ProjectDashboard';
import { RUNTIME_PUBLIC_URL } from '@/lib/runtime-client';

export const dynamic = 'force-dynamic';

export default async function ProjectDetailPage(props: { params: Promise<{ id: string }> }) {
  const params = await props.params;
  const project = await prisma.project.findUnique({
    where: { id: params.id },
    include: { sessions: { orderBy: { createdAt: 'desc' }, take: 1 } },
  });
  if (!project) notFound();

  const activeSession = project.sessions.find((s) => s.status === 'running' || s.status === 'starting');
  return (
    <ProjectDashboard
      project={{ id: project.id, name: project.name, path: project.path }}
      initialSessionId={activeSession?.id ?? null}
      runtimeUrl={RUNTIME_PUBLIC_URL}
    />
  );
}
