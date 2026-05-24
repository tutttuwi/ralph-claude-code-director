import { resolve } from 'node:path';

const RAW = process.env.RALPH_PROJECT_ALLOWLIST ?? '';

const ALLOWLIST = RAW.split(':').map((p) => resolve(p.trim())).filter(Boolean);

export function isProjectPathAllowed(absPath: string): boolean {
  if (ALLOWLIST.length === 0) return true;
  const normalized = resolve(absPath);
  return ALLOWLIST.some((root) => normalized === root || normalized.startsWith(`${root}/`));
}
