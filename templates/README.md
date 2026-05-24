# Ralph templates

| Kind | Path | Use when |
|------|------|----------|
| **extended** (default) | `extended/` | Full harness: backlog/plans/gate/scripts/docs/knowledge/skills |
| **basic** | `basic/` | Minimal upstream set: PROMPT, AGENT, fix_plan, `.ralphrc` |

Install into a project:

```bash
ralph enable                    # extended (default)
ralph enable --template basic     # minimal
ralph enable --sync               # add missing template files only
```

Manifest: [`manifest.json`](manifest.json) — required files for CI and `--sync`.
