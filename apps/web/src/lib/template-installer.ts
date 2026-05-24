import { cp, mkdir, readdir, readFile, stat, writeFile } from 'node:fs/promises';
import { dirname, join, relative, resolve } from 'node:path';
import { existsSync } from 'node:fs';

/**
 * Resolve `<repo-root>/templates/<kind>` from this Next.js process.
 * apps/web is two levels under the repo root.
 */
const TEMPLATES_ROOT = resolve(process.cwd(), '../../templates');

export interface InstallResult {
  installed: boolean;
  kind: 'basic' | 'extended' | 'none';
  copied: string[];
  skipped: string[];
}

/**
 * Materialise a `.ralph/` tree inside `projectPath` from a director-side template.
 * Existing files are preserved (no overwrites). Files that begin with `.gitkeep-`
 * are renamed to `.gitkeep` to keep the dropped directory under VCS.
 */
export async function installRalphTemplate(
  projectPath: string,
  kind: 'basic' | 'extended',
): Promise<InstallResult> {
  const src = join(TEMPLATES_ROOT, kind);
  if (!existsSync(src)) {
    throw new Error(`template '${kind}' not found under ${TEMPLATES_ROOT}`);
  }
  const dst = join(projectPath, '.ralph');
  await mkdir(dst, { recursive: true });

  const copied: string[] = [];
  const skipped: string[] = [];

  for await (const file of walk(src)) {
    const rel = relative(src, file);
    let target = join(dst, rel);
    const base = rel.split('/').pop() ?? rel;
    if (base === '.gitkeep-logs') {
      target = join(dirname(target), '.gitkeep');
    }
    if (base === '.ralphrc.template') {
      target = join(projectPath, '.ralphrc');
    }
    if (existsSync(target)) {
      skipped.push(target);
      continue;
    }
    await mkdir(dirname(target), { recursive: true });
    await cp(file, target);
    copied.push(target);
  }

  await ensureScriptsExecutable(dst);

  return { installed: copied.length > 0, kind, copied, skipped };
}

async function* walk(dir: string): AsyncGenerator<string> {
  const entries = await readdir(dir, { withFileTypes: true });
  for (const entry of entries) {
    const full = join(dir, entry.name);
    if (entry.isDirectory()) yield* walk(full);
    else if (entry.isFile()) yield full;
  }
}

async function ensureScriptsExecutable(ralphDir: string) {
  const scripts = join(ralphDir, 'scripts');
  if (!existsSync(scripts)) return;
  const entries = await readdir(scripts, { withFileTypes: true });
  for (const entry of entries) {
    if (!entry.isFile()) continue;
    const full = join(scripts, entry.name);
    const st = await stat(full);
    const exec = st.mode | 0o111;
    if (st.mode !== exec) {
      // Best effort; ignore EPERM in CI environments.
      try {
        const { chmod } = await import('node:fs/promises');
        await chmod(full, exec);
      } catch {
        // ignore
      }
    }
  }
}

/**
 * Initialise `.ralphrc` placeholders (PROJECT_NAME) so the new project
 * boots cleanly the first time the loop runs.
 */
export async function patchRalphrc(
  projectPath: string,
  values: { name: string },
): Promise<void> {
  const path = join(projectPath, '.ralphrc');
  if (!existsSync(path)) return;
  const raw = await readFile(path, 'utf8');
  const replaced = raw.replace(
    /^PROJECT_NAME=.*$/m,
    `PROJECT_NAME="${values.name.replace(/"/g, '\\"')}"`,
  );
  if (replaced !== raw) await writeFile(path, replaced, 'utf8');
}
