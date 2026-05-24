import { cp, mkdir, readFile, readdir, stat, writeFile } from 'node:fs/promises';
import { dirname, join, relative, resolve } from 'node:path';
import { existsSync } from 'node:fs';

/**
 * Resolve `<repo-root>/templates` from this Next.js process.
 * apps/web is two levels under the repo root.
 */
const TEMPLATES_ROOT = resolve(process.cwd(), '../../templates');

export interface TemplateManifest {
  version: string;
  default: 'basic' | 'extended';
  kinds: Record<
    string,
    {
      root: string;
      required?: string[];
      projectRootFiles?: string[];
      syncOverwriteAllowlist?: string[];
    }
  >;
}

export interface InstallResult {
  installed: boolean;
  kind: 'basic' | 'extended' | 'none';
  copied: string[];
  skipped: string[];
  manifestVersion?: string;
}

async function loadManifest(): Promise<TemplateManifest | null> {
  const path = join(TEMPLATES_ROOT, 'manifest.json');
  if (!existsSync(path)) return null;
  const raw = await readFile(path, 'utf8');
  return JSON.parse(raw) as TemplateManifest;
}

function mapTargetPath(
  projectPath: string,
  ralphDir: string,
  rel: string,
  base: string,
): string {
  if (base === '.ralphrc.template' || base === 'ralphrc.template') {
    return join(projectPath, '.ralphrc');
  }
  if (base === '.gitkeep-logs') {
    return join(ralphDir, 'logs', '.gitkeep');
  }
  return join(ralphDir, rel);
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
      try {
        const { chmod } = await import('node:fs/promises');
        await chmod(full, exec);
      } catch {
        // ignore EPERM in CI
      }
    }
  }
}

async function copyProjectRootExtras(
  projectPath: string,
  kindRoot: string,
  kind: 'basic' | 'extended',
  manifest: TemplateManifest | null,
  copied: string[],
  skipped: string[],
): Promise<void> {
  const extras = manifest?.kinds[kind]?.projectRootFiles ?? [];
  for (const rel of extras) {
    let src = join(kindRoot, rel);
    if (rel === 'docs/ralph.md') {
      src = join(kindRoot, 'fragments', 'docs-ralph.md');
    }
    if (!existsSync(src)) continue;
    const target = join(projectPath, rel);
    if (existsSync(target)) {
      skipped.push(target);
      continue;
    }
    await mkdir(dirname(target), { recursive: true });
    await cp(src, target);
    copied.push(target);
  }
}

/**
 * Materialise a `.ralph/` tree inside `projectPath` from a director-side template.
 * Existing files are preserved (no overwrites). Special renames match bash template_install.sh.
 */
export async function installRalphTemplate(
  projectPath: string,
  kind: 'basic' | 'extended',
): Promise<InstallResult> {
  const src = join(TEMPLATES_ROOT, kind);
  if (!existsSync(src)) {
    throw new Error(`template '${kind}' not found under ${TEMPLATES_ROOT}`);
  }

  const manifest = await loadManifest();
  const dst = join(projectPath, '.ralph');
  await mkdir(dst, { recursive: true });

  const copied: string[] = [];
  const skipped: string[] = [];

  for await (const file of walk(src)) {
    const rel = relative(src, file);
    const base = rel.split('/').pop() ?? rel;
    const target = mapTargetPath(projectPath, dst, rel, base);

    if (existsSync(target)) {
      skipped.push(target);
      continue;
    }
    await mkdir(dirname(target), { recursive: true });
    await cp(file, target);
    copied.push(target);
  }

  // basic template .gitignore -> project root
  const gitignoreSrc = join(src, '.gitignore');
  const gitignoreDst = join(projectPath, '.gitignore');
  if (existsSync(gitignoreSrc) && !existsSync(gitignoreDst)) {
    await cp(gitignoreSrc, gitignoreDst);
    copied.push(gitignoreDst);
  }

  await copyProjectRootExtras(projectPath, src, kind, manifest, copied, skipped);
  await ensureScriptsExecutable(dst);

  return {
    installed: copied.length > 0,
    kind,
    copied,
    skipped,
    manifestVersion: manifest?.version,
  };
}

/** Patch PROJECT_NAME in `.ralphrc` after template install. */
export async function patchRalphrc(
  projectPath: string,
  values: { name: string },
): Promise<void> {
  const path = join(projectPath, '.ralphrc');
  if (!existsSync(path)) return;
  const raw = await readFile(path, 'utf8');
  const escaped = values.name.replace(/"/g, '\\"');
  const replaced = raw.replace(
    /^PROJECT_NAME=.*$/m,
    `PROJECT_NAME="${escaped}"`,
  );
  if (replaced !== raw) await writeFile(path, replaced, 'utf8');
}

/** Validate manifest required files exist under templates/<kind> (CI helper). */
export async function validateTemplateManifest(kind: 'basic' | 'extended'): Promise<string[]> {
  const manifest = await loadManifest();
  if (!manifest) return [`manifest.json missing under ${TEMPLATES_ROOT}`];
  const required = manifest.kinds[kind]?.required ?? [];
  const missing: string[] = [];
  for (const rel of required) {
    const path = join(TEMPLATES_ROOT, kind, rel);
    if (!existsSync(path)) missing.push(`templates/${kind}/${rel}`);
  }
  return missing;
}
