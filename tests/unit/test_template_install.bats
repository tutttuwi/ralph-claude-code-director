#!/usr/bin/env bats
# Tests for lib/template_install.sh — extended template materialisation

load '../helpers/test_helper'

REPO_ROOT="$(cd "${BATS_TEST_DIRNAME}/../.." && pwd)"
TEMPLATE_INSTALL="${REPO_ROOT}/lib/template_install.sh"
ENABLE_CORE="${REPO_ROOT}/lib/enable_core.sh"

setup() {
    TEST_DIR="$(mktemp -d)"
    cd "$TEST_DIR"
    export HOME="$TEST_DIR/home"
    mkdir -p "$HOME"
    export ENABLE_USE_COLORS=false
    source "$ENABLE_CORE"
    source "$TEMPLATE_INSTALL"
}

teardown() {
    if [[ -n "$TEST_DIR" ]] && [[ -d "$TEST_DIR" ]]; then
        cd /
        rm -rf "$TEST_DIR"
    fi
}

@test "install_ralph_template extended creates scripts and review_plan" {
    run install_ralph_template extended .
    assert_success
    [[ -f ".ralph/scripts/ralph-start.sh" ]]
    [[ -f ".ralph/scripts/ralph-gate.sh" ]]
    [[ -f ".ralph/scripts/ralph-work-select.sh" ]]
    [[ -f ".ralph/review_plan.md" ]]
    [[ -f ".ralphrc" ]]
    [[ -f "docs/ralph.md" ]]
}

@test "install_ralph_template basic creates minimal files" {
    run install_ralph_template basic .
    assert_success
    [[ -f ".ralph/PROMPT.md" ]]
    [[ -f ".ralph/fix_plan.md" ]]
    [[ -f ".ralph/AGENT.md" ]]
    [[ -f ".ralphrc" ]]
}

@test "install_ralph_template skips existing files" {
    install_ralph_template extended . >/dev/null
    echo "custom" > .ralph/PROMPT.md
    export TEMPLATE_INSTALL_SYNC=true
    run install_ralph_template extended .
    assert_success
    [[ "$(cat .ralph/PROMPT.md)" == "custom" ]]
}

@test "scripts are executable after extended install" {
    install_ralph_template extended . >/dev/null
    [[ -x ".ralph/scripts/ralph-gate.sh" ]]
}

@test "check_required_files_for_kind passes after extended install" {
    install_ralph_template extended . >/dev/null
    run check_required_files_for_kind extended .
    assert_success
}
