# Ralph Director (Web Dashboard)

Ralph Director is the Web layer added on top of the upstream
[`frankbria/ralph-claude-code`](https://github.com/frankbria/ralph-claude-code)
bash harness. It lets you start, monitor, approve, and replay Ralph autonomous
loops across multiple projects from the browser, without giving up the well-
tested bash loop.

The bash assets (`ralph_loop.sh`, `lib/`, etc.) remain the source of truth for
the loop runtime — Director wraps them via `node-pty` and overlays a Next.js
control plane.

## Architecture

```
apps/
  web/        Next.js 16 + React 19 + Prisma + Socket.IO client + xterm.js + Monaco
  runtime/    node-pty + Socket.IO + chokidar (spawns ralph-start.sh)
packages/
  shared/         zod types shared between web/runtime
  socket-events/  Socket.IO event schema
  ralph-protocol/ parsers for .ralph/{status.json, decisions-pending.md, fix_plan.md, *.stream.json}
  ui/             reserved for shared React primitives
templates/
  basic/      minimal upstream template (PROMPT/AGENT/fix_plan)
  extended/   full template seeded from flutter-template/.ralph (scripts/, docs/, knowledge/, plans/, reviews/, skills/)
```

The high-level flow is documented in
[`.cursor/plans/ralph_web_director_plan_*.plan.md`](.cursor/plans). Quick
recap:

1. Web POSTs to runtime `POST /sessions` with `projectPath`.
2. Runtime spawns `bash .ralph/scripts/ralph-start.sh` with
   `RALPH_HEADLESS=1` so the existing TTY-only `ralph-decisions-resolve.sh`
   prompt is skipped (it `exit 2`s instead — Web shows the pending decisions
   so the operator can approve them).
3. Runtime streams stdout via Socket.IO → xterm.js, watches
   `.ralph/{status.json, decisions-pending.md, .circuit_breaker_state}`
   with chokidar and broadcasts structured events.
4. Runtime POSTs back to Web internal endpoints
   (`/api/internal/sessions/{status,exit,log}`) for persistence
   (Prisma → Postgres).

## First-time setup

Requires **Node.js 20.9+** (see root `package.json` `engines`).

```bash
# 1. dependencies
pnpm install

# 2. infra (postgres on localhost:5433 + redis)
pnpm infra:up

# 3. env — Prisma reads apps/web/.env (root .env alone is not enough)
cp .env.example .env
cp .env.example apps/web/.env

# 4. database schema
pnpm --filter @ralph-director/web db:generate
pnpm --filter @ralph-director/web db:push

# 5. dev
pnpm --parallel -r dev   # apps/web :3000, apps/runtime :4001
```

Then visit <http://localhost:3000>, click **Add project**, pick **extended** (default),
point at any repo path, and press **Start Ralph**.

> **Postgres port:** Docker maps `5433:5432` so a local Postgres on 5432 does not
> shadow the container. `DATABASE_URL` in `.env.example` uses port **5433**.

## Adding Ralph to a brand-new project

From the **Add project** screen pick `Template: extended` to expand
`templates/extended/` into the project's `.ralph/` and seed `.ralphrc`
(`PROJECT_NAME` is patched). After that the loop runs identically to the
hand-rolled flutter-template setup.

## Phase status (todos in `.cursor/plans/ralph_web_director_plan_*.plan.md`)

- Phase 0 — monorepo + protocol parsers (with golden tests)
- Phase 1 — runtime (node-pty + Socket.IO), watcher, web MVP UI
- Phase 2 — extended template, decisions resolve, error & circuit panels, multi-project persistence
- Phase 3 — Basic auth + path allowlist + audit log + log rotate UI + Docker sandbox mode (`RUNTIME_MODE=docker`)
- Phase 4 — Monaco-based plan editor, replay panel, agent timeline

## Tests

- `pnpm --filter @ralph-director/ralph-protocol test` — jest golden tests for
  `.ralph/*` parsers (fixtures sourced from real flutter-template files).
- `pnpm --filter @ralph-director/web e2e` — Playwright smoke (requires a
  running stack).
- `pnpm test:bats` — keeps the upstream bash test suite operational.

CI: `.github/workflows/director.yml` (protocol jest + templates regression
check + bash bats from upstream).

## Sandbox mode

See [`docs/sandbox.md`](docs/sandbox.md). Set `RUNTIME_MODE=docker` to invoke
the loop inside a `ralph-director/sandbox` container with `--cpus`/`--memory`
limits as needed.
