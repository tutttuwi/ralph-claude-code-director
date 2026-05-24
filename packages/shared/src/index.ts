import { z } from 'zod';

export const sessionStatusSchema = z.enum([
  'idle',
  'starting',
  'running',
  'paused',
  'blocked',
  'completed',
  'error',
  'stopped',
]);
export type SessionStatus = z.infer<typeof sessionStatusSchema>;

export const ralphStatusJsonSchema = z.object({
  timestamp: z.string(),
  loop_count: z.number(),
  calls_made_this_hour: z.number().optional(),
  max_calls_per_hour: z.number().optional(),
  tokens_used_this_hour: z.number().optional(),
  max_tokens_per_hour: z.number().optional(),
  last_action: z.string().optional(),
  status: z.string(),
  exit_reason: z.string().optional(),
  next_reset: z.string().optional(),
  current_task: z.string().optional(),
});
export type RalphStatusJson = z.infer<typeof ralphStatusJsonSchema>;

export const decisionItemSchema = z.object({
  planFile: z.string(),
  decisionId: z.string(),
  question: z.string(),
  options: z.array(
    z.object({
      key: z.string(),
      label: z.string(),
    }),
  ),
  status: z.enum(['pending', 'decided', 'skipped']),
  chosen: z.string().optional(),
});
export type DecisionItem = z.infer<typeof decisionItemSchema>;

export const projectSchema = z.object({
  id: z.string(),
  name: z.string(),
  path: z.string(),
  templateKind: z.enum(['basic', 'extended', 'none']).default('none'),
  createdAt: z.string(),
});
export type Project = z.infer<typeof projectSchema>;

export const sessionSchema = z.object({
  id: z.string(),
  projectId: z.string(),
  status: sessionStatusSchema,
  loopCount: z.number().default(0),
  startedAt: z.string().nullable(),
  endedAt: z.string().nullable(),
  pid: z.number().nullable(),
});
export type Session = z.infer<typeof sessionSchema>;

export const RALPH_HEADLESS_ENV = 'RALPH_HEADLESS';

export const DEFAULT_RUNTIME_PORT = 4001;
export const DEFAULT_WEB_PORT = 3000;
