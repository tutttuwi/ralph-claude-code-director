#!/usr/bin/env node
/**
 * node-pty prebuilds ship spawn-helper without the executable bit (644).
 * pnpm preserves tarball permissions, causing "posix_spawnp failed" on macOS.
 * @see https://github.com/microsoft/node-pty/issues/850
 */
import { chmodSync, existsSync } from 'node:fs';
import { execSync } from 'node:child_process';

function findSpawnHelpers() {
  try {
    const out = execSync(
      "find node_modules -path '*/node-pty/prebuilds/*/spawn-helper' 2>/dev/null || true",
      { encoding: 'utf8', cwd: process.cwd() },
    );
    return out
      .split('\n')
      .map((line) => line.trim())
      .filter(Boolean);
  } catch {
    return [];
  }
}

const helpers = findSpawnHelpers();
if (helpers.length === 0) {
  process.exit(0);
}

let fixed = 0;
for (const helper of helpers) {
  if (!existsSync(helper)) continue;
  try {
    chmodSync(helper, 0o755);
    fixed += 1;
  } catch {
    // ignore — best effort
  }
}

if (fixed > 0) {
  console.log(`[postinstall] node-pty: chmod +x on ${fixed} spawn-helper binary(ies)`);
}
