import { NextResponse } from 'next/server';
import { prisma } from '@/lib/db';
import {
  readCircuitState,
  readDecisionsPending,
  readFixPlanSummary,
  readStatusJson,
} from '@/lib/ralph-fs';

export async function GET(
  _req: Request,
  { params }: { params: { id: string } },
) {
  const project = await prisma.project.findUnique({ where: { id: params.id } });
  if (!project) return NextResponse.json({ error: 'not found' }, { status: 404 });

  const [status, decisions, fixPlan, circuit] = await Promise.all([
    readStatusJson(project.path),
    readDecisionsPending(project.path),
    readFixPlanSummary(project.path),
    readCircuitState(project.path),
  ]);
  return NextResponse.json({
    project,
    status,
    decisions,
    fixPlan,
    circuit,
  });
}
