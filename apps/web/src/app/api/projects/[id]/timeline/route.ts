import { NextResponse } from 'next/server';
import { prisma } from '@/lib/db';

export async function GET(_req: Request, props: { params: Promise<{ id: string }> }) {
  const params = await props.params;
  const project = await prisma.project.findUnique({ where: { id: params.id } });
  if (!project) return NextResponse.json({ error: 'not found' }, { status: 404 });

  const sessions = await prisma.ralphSession.findMany({
    where: { projectId: project.id },
    orderBy: { createdAt: 'desc' },
    take: 5,
    include: {
      iterations: { orderBy: { index: 'asc' } },
    },
  });
  return NextResponse.json({ sessions });
}
