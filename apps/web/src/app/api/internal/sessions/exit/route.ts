import { NextResponse } from 'next/server';
import { z } from 'zod';
import { prisma } from '@/lib/db';
import { isInternalRequest } from '@/lib/internal-auth';

const schema = z.object({
  sessionId: z.string().min(1),
  projectId: z.string().min(1),
  exitCode: z.number().nullable(),
  signal: z.string().optional(),
});

export async function POST(req: Request) {
  if (!isInternalRequest(req)) {
    return NextResponse.json({ error: 'forbidden' }, { status: 403 });
  }
  const parse = schema.safeParse(await req.json().catch(() => ({})));
  if (!parse.success) {
    return NextResponse.json({ error: parse.error.flatten() }, { status: 400 });
  }
  const { sessionId, exitCode, signal } = parse.data;
  const status = exitCode === 0 ? 'completed' : exitCode === 2 ? 'blocked' : 'stopped';
  await prisma.ralphSession
    .update({
      where: { id: sessionId },
      data: { status, endedAt: new Date() },
    })
    .catch(() => null);
  await prisma.logEvent.create({
    data: {
      sessionId,
      stream: 'system',
      payload: JSON.stringify({ event: 'exit', exitCode, signal: signal ?? null }),
    },
  });
  return NextResponse.json({ ok: true });
}
