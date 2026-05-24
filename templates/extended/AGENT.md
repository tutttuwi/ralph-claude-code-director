# AGENT (extended template)

> Project-level guardrails referenced by `PROMPT.md`. Replace TODOs.

## Operating mode

- Autonomous loop driven by Ralph Director.
- Touches code/tests/docs only inside this repository.
- Defers human-judgement calls via the Human Decisions mechanism.

## Quality gates (TODO)

- `<TODO: lint command>` must pass.
- `<TODO: test command>` must pass.
- No new files in disallowed paths.

## Forbidden actions

- Reading or writing `.env*`, `*secret*`, SSH keys.
- Running `sudo`, `rm -rf`, `git reset|clean|rebase`.
- Force-pushing to `main`/`master`.

## Definition of done

- A task is complete only when:
  1. Tests covering the change exist.
  2. Lint + tests are green.
  3. `fix_plan.md` is updated to reflect new state.
  4. The trailer in `PROMPT.md` is emitted with `EXIT_SIGNAL: true`.
