import { z } from 'zod';

const envSchema = z.object({
  RUNTIME_PORT: z
    .string()
    .default('4001')
    .transform((v) => Number.parseInt(v, 10)),
  RUNTIME_BIND_HOST: z.string().default('127.0.0.1'),
  RALPH_PROJECT_ALLOWLIST: z.string().optional(),
  WEB_ORIGIN: z.string().default('http://localhost:3000'),
  WEB_INTERNAL_URL: z.string().default('http://127.0.0.1:3000'),
  RUNTIME_INTERNAL_TOKEN: z.string().default('dev-internal-token'),
  RUNTIME_MODE: z.enum(['local', 'docker']).default('local'),
  RUNTIME_SANDBOX_IMAGE: z.string().default('ralph-director/sandbox'),
});

const parsed = envSchema.parse(process.env);

export const config = {
  port: parsed.RUNTIME_PORT,
  host: parsed.RUNTIME_BIND_HOST,
  webOrigin: parsed.WEB_ORIGIN,
  webInternalUrl: parsed.WEB_INTERNAL_URL,
  internalToken: parsed.RUNTIME_INTERNAL_TOKEN,
  mode: parsed.RUNTIME_MODE,
  sandboxImage: parsed.RUNTIME_SANDBOX_IMAGE,
  allowlist: (parsed.RALPH_PROJECT_ALLOWLIST ?? '')
    .split(':')
    .map((p) => p.trim())
    .filter(Boolean),
};

export function isPathAllowed(absPath: string): boolean {
  if (config.allowlist.length === 0) return true;
  return config.allowlist.some((root) => absPath === root || absPath.startsWith(root + '/'));
}
