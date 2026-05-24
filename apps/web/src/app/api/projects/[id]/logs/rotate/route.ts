import { NextResponse } from 'next/server';
import { existsSync } from 'node:fs';
import { join } from 'node:path';
import { prisma } from '@/lib/db';
import { runBashScript } from '@/lib/run-script';

export async function POST(_req: Request, props: { params: Promise<{ id: string }> }) {
  const params = await props.params;
  const project = await prisma.project.findUnique({ where: { id: params.id } });
  if (!project) return NextResponse.json({ error: 'not found' }, { status: 404 });
  const script = join(project.path, '.ralph/scripts/ralph-rotate-logs.sh');
  if (!existsSync(script)) {
    return NextResponse.json({ error: 'ralph-rotate-logs.sh not found' }, { status: 404 });
  }
  const result = await runBashScript(project.path, script, [], 60_000);
  await prisma.auditLog.create({
    data: {
      action: 'logs.rotate',
      target: project.id,
      payload: { exitCode: result.exitCode, ok: result.ok },
    },
  });
  return NextResponse.json(result);
}
