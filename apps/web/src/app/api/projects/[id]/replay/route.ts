import { NextResponse } from 'next/server';
import { existsSync } from 'node:fs';
import { readdir, readFile, stat } from 'node:fs/promises';
import { join, resolve } from 'node:path';
import { prisma } from '@/lib/db';
import { summarizeStreamLog } from '@ralph-director/ralph-protocol';

export async function GET(req: Request, props: { params: Promise<{ id: string }> }) {
  const params = await props.params;
  const project = await prisma.project.findUnique({ where: { id: params.id } });
  if (!project) return NextResponse.json({ error: 'not found' }, { status: 404 });

  const url = new URL(req.url);
  const file = url.searchParams.get('file');
  const logsRoot = join(project.path, '.ralph/logs');

  if (!file) {
    if (!existsSync(logsRoot)) return NextResponse.json({ files: [] });
    const names = (await readdir(logsRoot)).filter(
      (n) => n.endsWith('.stream.json') || n.endsWith('.jsonl'),
    );
    const files = await Promise.all(
      names.map(async (name) => {
        try {
          const st = await stat(join(logsRoot, name));
          return { name, size: st.size, mtime: st.mtime.toISOString() };
        } catch {
          return null;
        }
      }),
    );
    return NextResponse.json({ files: files.filter(Boolean) });
  }

  // Resolve and ensure the requested file is inside `.ralph/logs`.
  const abs = resolve(join(logsRoot, file));
  if (!abs.startsWith(resolve(logsRoot) + '/')) {
    return NextResponse.json({ error: 'outside logs root' }, { status: 400 });
  }
  if (!existsSync(abs)) {
    return NextResponse.json({ error: 'file not found' }, { status: 404 });
  }
  const raw = await readFile(abs, 'utf8');
  const events = summarizeStreamLog(raw).slice(-500);
  return NextResponse.json({ file, events });
}
