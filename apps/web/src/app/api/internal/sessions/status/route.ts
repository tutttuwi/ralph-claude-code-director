import { NextResponse } from 'next/server';
import { z } from 'zod';
import { prisma } from '@/lib/db';
import { isInternalRequest } from '@/lib/internal-auth';

const schema = z.object({
  sessionId: z.string().min(1),
  projectId: z.string().min(1),
  status: z.string().min(1),
  statusJson: z
    .object({
      loop_count: z.number().optional(),
      current_task: z.string().optional(),
      tokens_used_this_hour: z.number().optional(),
    })
    .passthrough()
    .nullable()
    .optional(),
});

export async function POST(req: Request) {
  if (!isInternalRequest(req)) {
    return NextResponse.json({ error: 'forbidden' }, { status: 403 });
  }
  const parse = schema.safeParse(await req.json().catch(() => ({})));
  if (!parse.success) {
    return NextResponse.json({ error: parse.error.flatten() }, { status: 400 });
  }
  const { sessionId, status, statusJson } = parse.data;

  const session = await prisma.ralphSession
    .update({
      where: { id: sessionId },
      data: {
        status,
        loopCount: statusJson?.loop_count ?? undefined,
      },
    })
    .catch(() => null);
  if (!session) return NextResponse.json({ ok: false, error: 'session not found' }, { status: 404 });

  const loopIndex = statusJson?.loop_count ?? session.loopCount;
  if (typeof loopIndex === 'number' && loopIndex > 0) {
    await prisma.loopIteration.upsert({
      where: {
        // composite uniqueness emulated via createMany then update
        id: `${sessionId}:${loopIndex}`,
      },
      create: {
        id: `${sessionId}:${loopIndex}`,
        sessionId,
        index: loopIndex,
        status,
        summary: statusJson?.current_task ?? null,
        tokensUsed: statusJson?.tokens_used_this_hour ?? null,
      },
      update: {
        status,
        summary: statusJson?.current_task ?? null,
        tokensUsed: statusJson?.tokens_used_this_hour ?? null,
      },
    });
  }

  await prisma.logEvent.create({
    data: {
      sessionId,
      stream: 'system',
      payload: JSON.stringify({ event: 'status', status, loop: loopIndex }),
    },
  });

  return NextResponse.json({ ok: true });
}
