import { NextResponse } from 'next/server';
import { z } from 'zod';
import { prisma } from '@/lib/db';
import { isInternalRequest } from '@/lib/internal-auth';

const schema = z.object({
  sessionId: z.string().min(1),
  projectId: z.string().min(1),
  stream: z.enum(['stdout', 'stderr', 'system', 'ralph']),
  payload: z.string().max(8000),
});

export async function POST(req: Request) {
  if (!isInternalRequest(req)) {
    return NextResponse.json({ error: 'forbidden' }, { status: 403 });
  }
  const parse = schema.safeParse(await req.json().catch(() => ({})));
  if (!parse.success) {
    return NextResponse.json({ error: parse.error.flatten() }, { status: 400 });
  }
  await prisma.logEvent.create({
    data: {
      sessionId: parse.data.sessionId,
      stream: parse.data.stream,
      payload: parse.data.payload,
    },
  });
  return NextResponse.json({ ok: true });
}
