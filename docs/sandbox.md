# Sandbox execution mode (Phase 3)

Ralph Director can isolate each project's loop in a Docker container so the
host system isn't directly executing arbitrary `Bash(*)` calls. This is opt-in.

## Build the sandbox image

```bash
docker build -f apps/runtime/Dockerfile.sandbox -t ralph-director/sandbox .
```

## Enable sandbox mode

Set `RUNTIME_MODE=docker` in `.env` before starting `apps/runtime`:

```bash
RUNTIME_MODE=docker RUNTIME_SANDBOX_IMAGE=ralph-director/sandbox pnpm --filter @ralph-director/runtime dev
```

`apps/runtime/src/sandbox-spawner.ts` will be used instead of `RalphSpawner`,
and `docker run` is invoked per session with the project path mounted at
`/workspace`. The `RALPH_HEADLESS=1` env keeps the bash side from prompting.

## Notes

- The container runs Claude Code via `npm install -g @anthropic-ai/claude-code`;
  override `CLAUDE_CODE_CMD` in `.ralphrc` if you ship the CLI differently.
- Decisions and `.ralph/decisions-pending.md` are watched on the host (the
  mounted volume), so the existing UI continues to work.
- Add `--cpus`, `--memory`, `--read-only --tmpfs /tmp` switches to the
  `docker run` args in `sandbox-spawner.ts` to harden the sandbox further.
