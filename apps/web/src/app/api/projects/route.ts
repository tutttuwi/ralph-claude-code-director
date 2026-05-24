import { NextResponse } from 'next/server';
import { z } from 'zod';
import { existsSync } from 'node:fs';
import { resolve, join } from 'node:path';
import { prisma } from '@/lib/db';
import { installRalphTemplate, patchRalphrc } from '@/lib/template-installer';
import { isProjectPathAllowed } from '@/lib/path-allowlist';

const createSchema = z.object({
  name: z.string().min(1),
  path: z.string().min(1),
  templateKind: z.enum(['none', 'basic', 'extended']).default('extended'),
});

export async function GET() {
  const projects = await prisma.project.findMany({ orderBy: { createdAt: 'desc' } });
  return NextResponse.json({ projects });
}

export async function POST(req: Request) {
  const body = await req.json().catch(() => ({}));
  const parse = createSchema.safeParse(body);
  if (!parse.success) {
    return NextResponse.json({ error: parse.error.flatten() }, { status: 400 });
  }
  const absPath = resolve(parse.data.path);
  if (!existsSync(absPath)) {
    return NextResponse.json({ error: `path does not exist: ${absPath}` }, { status: 400 });
  }
  if (!isProjectPathAllowed(absPath)) {
    return NextResponse.json(
      { error: `path not in RALPH_PROJECT_ALLOWLIST: ${absPath}` },
      { status: 403 },
    );
  }

  if (parse.data.templateKind !== 'none' && !existsSync(join(absPath, '.ralph'))) {
    try {
      await installRalphTemplate(absPath, parse.data.templateKind);
      await patchRalphrc(absPath, { name: parse.data.name });
    } catch (err) {
      return NextResponse.json(
        { error: `template install failed: ${(err as Error).message}` },
        { status: 500 },
      );
    }
  }

  const project = await prisma.project.upsert({
    where: { path: absPath },
    create: {
      name: parse.data.name,
      path: absPath,
      templateKind: parse.data.templateKind,
    },
    update: {
      name: parse.data.name,
      templateKind: parse.data.templateKind,
    },
  });
  await prisma.auditLog.create({
    data: {
      action: 'project.upsert',
      target: project.id,
      payload: { path: absPath, templateKind: parse.data.templateKind },
    },
  });
  return NextResponse.json({ project }, { status: 201 });
}
