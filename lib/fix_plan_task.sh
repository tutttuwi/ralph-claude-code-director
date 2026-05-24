#!/bin/bash
# Helpers for tracking the current fix_plan.md task (In Progress section + RALPH_STATUS)

# Read the active task from ## In Progress in fix_plan.md
# Prints task title or empty string if (none) / missing section
read_fix_plan_in_progress_task() {
    local fix_plan="${1:-.ralph/fix_plan.md}"

    if [[ ! -f "$fix_plan" ]]; then
        return 0
    fi

    local task
    task=$(awk '
        /^## In Progress$/ { in_section=1; next }
        /^## / && in_section { exit }
        in_section && /^[[:space:]]*- \[[~ ]\] / {
            sub(/^[[:space:]]*- \[[~ ]\] /, "")
            print
            exit
        }
        in_section && /^[[:space:]]*- \(none\)[[:space:]]*$/ { exit }
    ' "$fix_plan")

    task=$(echo "$task" | sed 's/^[[:space:]]*//;s/[[:space:]]*$//')
    if [[ -n "$task" && "$task" != "(none)" ]]; then
        echo "$task"
    fi
}

# Extract CURRENT_TASK: from a RALPH_STATUS block in text (e.g. .result field)
extract_ralph_status_current_task() {
    local text="$1"
    local task

    if [[ -z "$text" ]]; then
        return 0
    fi

    task=$(echo "$text" | sed -n '/---RALPH_STATUS---/,/---END_RALPH_STATUS---/p' \
        | grep -m1 '^CURRENT_TASK:' | cut -d: -f2- | sed 's/^[[:space:]]*//;s/[[:space:]]*$//')

    case "$task" in
        ""|none|None|"(none)"|NONE)
            return 0
            ;;
        *)
            echo "$task"
            ;;
    esac
}

# Prefer fix_plan In Progress, then RALPH_STATUS CURRENT_TASK from analysis file
resolve_current_task() {
    local analysis_file="${1:-.ralph/.response_analysis}"
    local fix_plan="${2:-.ralph/fix_plan.md}"
    local task

    task=$(read_fix_plan_in_progress_task "$fix_plan")
    if [[ -n "$task" ]]; then
        echo "$task"
        return 0
    fi

    if [[ -f "$analysis_file" ]]; then
        task=$(jq -r '.analysis.current_task // ""' "$analysis_file" 2>/dev/null)
        if [[ -n "$task" && "$task" != "null" ]]; then
            echo "$task"
        fi
    fi
}

export -f read_fix_plan_in_progress_task
export -f extract_ralph_status_current_task
export -f resolve_current_task
