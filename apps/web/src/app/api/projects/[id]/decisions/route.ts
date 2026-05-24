import { NextResponse } from 'next/server';
import { prisma } from '@/lib/db';
import { readDecisionsPending } from '@/lib/ralph-fs';

export async function GET(
  _req: Request,
  { params }: { params: { id: string } },
) {
  const project = await prisma.project.findUnique({ where: { id: params.id } });
  if (!project) return NextResponse.json({ error: 'not found' }, { status: 404 });
  const decisions = await readDecisionsPending(project.path);
  return NextResponse.json({ decisions });
}
