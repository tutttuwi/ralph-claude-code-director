# Ralph Makefile targets — include from project Makefile:
#   include .ralph/fragments/Makefile.ralph.mk
# Or copy these targets into your Makefile.
#
# Human workflow: edit .ralph/backlog.md then `make ralph`
# See docs/ralph.md (or docs/ralph-operating-guide.md in the Ralph repo).

.PHONY: ralph ralph-monitor ralph-gate ralph-decisions ralph-decisions-resolve \
	ralph-plan-hint ralph-status-hint ralph-should-halt ralph-diagnose-halt \
	ralph-stream-summary ralph-rotate-logs ralph-rotate-logs-dry-run

RALPH_ARGS ?=

ralph:
	@.ralph/scripts/ralph-start.sh $(RALPH_ARGS)

ralph-monitor:
	@.ralph/scripts/ralph-start-monitor.sh

ralph-gate:
	@.ralph/scripts/ralph-gate.sh

ralph-decisions:
	@.ralph/scripts/ralph-decisions-index.sh

ralph-decisions-resolve:
	@.ralph/scripts/ralph-decisions-resolve.sh

ralph-plan-hint:
	@echo "fix_plan の In Progress を次に設定: [~] (plan) Create plan for <feature>"
	@echo ".ralph/backlog.md に未チェックの機能があることを確認してください。"

ralph-status-hint:
	@.ralph/scripts/ralph-status-hint.sh

ralph-should-halt:
	@.ralph/scripts/ralph-should-halt.sh && echo "→ halt" || echo "→ continue"

ralph-diagnose-halt:
	@.ralph/scripts/ralph-diagnose-halt.sh

ralph-stream-summary:
	@.ralph/scripts/ralph-stream-summary.sh --follow

ralph-rotate-logs:
	@.ralph/scripts/ralph-rotate-logs.sh

ralph-rotate-logs-dry-run:
	@.ralph/scripts/ralph-rotate-logs.sh --dry-run
