import { NextResponse } from 'next/server';
import { existsSync } from 'node:fs';
import { readFile, writeFile } from 'node:fs/promises';
import { join, relative, resolve } from 'node:path';
import { z } from 'zod';
import { prisma } from '@/lib/db';

const ALLOWED = [
  '.ralph/PROMPT.md',
  '.ralph/AGENT.md',
  '.ralph/backlog.md',
  '.ralph/fix_plan.md',
  '.ralph/decisions-pending.md',
];

function isAllowed(rel: string): boolean {
  if (ALLOWED.includes(rel)) return true;
  if (rel.startsWith('.ralph/plans/') && rel.endsWith('.md')) return true;
  if (rel.startsWith('.ralph/knowledge/') && rel.endsWith('.md')) return true;
  return false;
}

const writeSchema = z.object({
  path: z.string().min(1),
  content: z.string().max(2_000_000),
});

export async function GET(req: Request, props: { params: Promise<{ id: string }> }) {
  const params = await props.params;
  const project = await prisma.project.findUnique({ where: { id: params.id } });
  if (!project) return NextResponse.json({ error: 'not found' }, { status: 404 });
  const url = new URL(req.url);
  const rel = url.searchParams.get('path');
  if (!rel || !isAllowed(rel)) {
    return NextResponse.json({ error: 'path not allowed' }, { status: 400 });
  }
  const abs = resolve(join(project.path, rel));
  if (!abs.startsWith(resolve(project.path) + '/')) {
    return NextResponse.json({ error: 'outside project root' }, { status: 400 });
  }
  if (!existsSync(abs)) {
    return NextResponse.json({ content: '', exists: false });
  }
  const content = await readFile(abs, 'utf8');
  return NextResponse.json({ content, exists: true, path: rel });
}

export async function PUT(req: Request, props: { params: Promise<{ id: string }> }) {
  const params = await props.params;
  const project = await prisma.project.findUnique({ where: { id: params.id } });
  if (!project) return NextResponse.json({ error: 'not found' }, { status: 404 });
  const parse = writeSchema.safeParse(await req.json().catch(() => ({})));
  if (!parse.success) {
    return NextResponse.json({ error: parse.error.flatten() }, { status: 400 });
  }
  const rel = parse.data.path;
  if (!isAllowed(rel)) {
    return NextResponse.json({ error: 'path not allowed' }, { status: 400 });
  }
  const abs = resolve(join(project.path, rel));
  if (!abs.startsWith(resolve(project.path) + '/')) {
    return NextResponse.json({ error: 'outside project root' }, { status: 400 });
  }
  await writeFile(abs, parse.data.content, 'utf8');
  await prisma.auditLog.create({
    data: {
      action: 'file.write',
      target: project.id,
      payload: { path: relative(project.path, abs) },
    },
  });
  return NextResponse.json({ ok: true });
}
