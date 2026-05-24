import { NextResponse } from 'next/server';
import { readFile, writeFile } from 'node:fs/promises';
import { existsSync } from 'node:fs';
import { join } from 'node:path';
import { z } from 'zod';
import { prisma } from '@/lib/db';
import { applyChosenToPlan } from '@ralph-director/ralph-protocol';
import { runBashScript } from '@/lib/run-script';

const decideSchema = z.object({
  planFile: z.string().min(1),
  chosen: z.string().min(1),
  rationale: z.string().optional(),
  decidedBy: z.string().optional(),
});

export async function POST(req: Request, props: { params: Promise<{ id: string; decId: string }> }) {
  const params = await props.params;
  const project = await prisma.project.findUnique({ where: { id: params.id } });
  if (!project) return NextResponse.json({ error: 'not found' }, { status: 404 });

  const body = await req.json().catch(() => ({}));
  const parse = decideSchema.safeParse(body);
  if (!parse.success) {
    return NextResponse.json({ error: parse.error.flatten() }, { status: 400 });
  }
  const planAbs = join(project.path, parse.data.planFile);
  if (!existsSync(planAbs)) {
    return NextResponse.json({ error: `plan not found: ${parse.data.planFile}` }, { status: 404 });
  }

  const before = await readFile(planAbs, 'utf8');
  const after = applyChosenToPlan(before, params.decId, parse.data.chosen);
  if (after === before) {
    return NextResponse.json(
      { error: `decision ${params.decId} not found in plan or already decided` },
      { status: 409 },
    );
  }
  await writeFile(planAbs, after, 'utf8');

  // Re-run the bash index so .ralph/decisions-pending.md reflects the new state.
  const indexScript = join(project.path, '.ralph/scripts/ralph-decisions-index.sh');
  let indexResult: Awaited<ReturnType<typeof runBashScript>> | null = null;
  if (existsSync(indexScript)) {
    indexResult = await runBashScript(project.path, indexScript);
  }

  await prisma.decisionItem.upsert({
    where: {
      projectId_planFile_decisionId: {
        projectId: project.id,
        planFile: parse.data.planFile,
        decisionId: params.decId,
      },
    },
    create: {
      projectId: project.id,
      planFile: parse.data.planFile,
      decisionId: params.decId,
      question: '',
      options: [],
      status: 'decided',
      chosen: parse.data.chosen,
      rationale: parse.data.rationale,
      decidedBy: parse.data.decidedBy,
      decidedAt: new Date(),
    },
    update: {
      status: 'decided',
      chosen: parse.data.chosen,
      rationale: parse.data.rationale,
      decidedBy: parse.data.decidedBy,
      decidedAt: new Date(),
    },
  });
  await prisma.auditLog.create({
    data: {
      action: 'decision.resolved',
      actor: parse.data.decidedBy ?? 'system',
      target: `${project.id}/${parse.data.planFile}#${params.decId}`,
      payload: { chosen: parse.data.chosen },
    },
  });

  return NextResponse.json({
    ok: true,
    decisionId: params.decId,
    chosen: parse.data.chosen,
    indexResult,
  });
}
