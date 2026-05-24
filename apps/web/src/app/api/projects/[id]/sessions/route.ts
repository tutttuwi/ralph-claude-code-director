import { NextResponse } from 'next/server';
import { prisma } from '@/lib/db';
import { startRuntimeSession } from '@/lib/runtime-client';

export async function POST(_req: Request, props: { params: Promise<{ id: string }> }) {
  const params = await props.params;
  const project = await prisma.project.findUnique({ where: { id: params.id } });
  if (!project) return NextResponse.json({ error: 'project not found' }, { status: 404 });

  const session = await prisma.ralphSession.create({
    data: {
      projectId: project.id,
      status: 'starting',
      startedAt: new Date(),
    },
  });

  try {
    const result = await startRuntimeSession({
      projectId: project.id,
      sessionId: session.id,
      projectPath: project.path,
    });
    await prisma.ralphSession.update({
      where: { id: session.id },
      data: { status: 'running', pid: result.pid ?? null },
    });
    return NextResponse.json({ session: { ...session, status: 'running', pid: result.pid } }, { status: 201 });
  } catch (err) {
    await prisma.ralphSession.update({
      where: { id: session.id },
      data: { status: 'error', endedAt: new Date() },
    });
    return NextResponse.json({ error: (err as Error).message }, { status: 502 });
  }
}
