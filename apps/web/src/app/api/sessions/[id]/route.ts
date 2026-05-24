import { NextResponse } from 'next/server';
import { prisma } from '@/lib/db';
import { stopRuntimeSession } from '@/lib/runtime-client';

export async function DELETE(_req: Request, props: { params: Promise<{ id: string }> }) {
  const params = await props.params;
  const session = await prisma.ralphSession.findUnique({ where: { id: params.id } });
  if (!session) return NextResponse.json({ error: 'not found' }, { status: 404 });

  try {
    await stopRuntimeSession(session.id);
  } catch (err) {
    return NextResponse.json({ error: (err as Error).message }, { status: 502 });
  }

  await prisma.ralphSession.update({
    where: { id: session.id },
    data: { status: 'stopped', endedAt: new Date() },
  });
  return NextResponse.json({ ok: true });
}
