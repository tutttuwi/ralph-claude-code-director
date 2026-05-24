#!/usr/bin/env bash
# template_install.sh - Install Ralph templates into a project .ralph/ tree
# Bash counterpart of apps/web/src/lib/template-installer.ts

# Requires: enable_core.sh sourced first (enable_log, safe_create_dir)

TEMPLATE_INSTALL_KIND="${TEMPLATE_INSTALL_KIND:-extended}"
TEMPLATE_INSTALL_SYNC="${TEMPLATE_INSTALL_SYNC:-false}"
TEMPLATE_INSTALL_FORCE="${TEMPLATE_INSTALL_FORCE:-false}"
TEMPLATE_INSTALL_QUIET="${TEMPLATE_INSTALL_QUIET:-false}"

declare -a TEMPLATE_INSTALL_COPIED=()
declare -a TEMPLATE_INSTALL_SKIPPED=()
declare -a TEMPLATE_INSTALL_OVERWRITTEN=()

# resolve_templates_root - Echo templates directory (global or dev checkout)
resolve_templates_root() {
    local script_dir
    script_dir="$(cd "$(dirname "${BASH_SOURCE[0]}")" && pwd)"
    local global="${RALPH_HOME:-$HOME/.ralph}/templates"
    local local_repo="$script_dir/../templates"

    if [[ -f "$global/manifest.json" ]]; then
        echo "$global"
        return 0
    fi
    if [[ -f "$local_repo/manifest.json" ]]; then
        echo "$local_repo"
        return 0
    fi
    if [[ -d "$global" ]]; then
        echo "$global"
        return 0
    fi
    if [[ -d "$local_repo" ]]; then
        echo "$local_repo"
        return 0
    fi
    return 1
}

# read_manifest_field - Read a top-level string field from manifest.json
read_manifest_field() {
    local field="$1"
    local manifest="$2"
    jq -r --arg f "$field" '.[$f] // empty' "$manifest" 2>/dev/null
}

# manifest_default_kind - Default template kind from manifest
manifest_default_kind() {
    local root
    root="$(resolve_templates_root 2>/dev/null)" || { echo "extended"; return; }
    read_manifest_field "default" "$root/manifest.json"
}

# manifest_required_files - Required paths for a kind (relative to template root)
manifest_required_files() {
    local kind="$1"
    local root
    root="$(resolve_templates_root 2>/dev/null)" || return 1
    jq -r --arg k "$kind" '.kinds[$k].required[]? // empty' "$root/manifest.json" 2>/dev/null
}

# manifest_sync_allowlist - Files safe to overwrite with --sync --force
manifest_sync_allowlist() {
    local kind="$1"
    local root
    root="$(resolve_templates_root 2>/dev/null)" || return 1
    jq -r --arg k "$kind" '.kinds[$k].syncOverwriteAllowlist[]? // empty' "$root/manifest.json" 2>/dev/null
}

# manifest_project_root_files - Extra files copied to project root (relative paths)
manifest_project_root_files() {
    local kind="$1"
    local root
    root="$(resolve_templates_root 2>/dev/null)" || return 1
    jq -r --arg k "$kind" '.kinds[$k].projectRootFiles[]? // empty' "$root/manifest.json" 2>/dev/null
}

# map_template_target - Given src file under template kind, echo destination path
# Sets MAP_TARGET_IS_RALPHRC=1 when target is .ralphrc at project root
map_template_target() {
    local src_root="$1"
    local src_file="$2"
    local project_dir="$3"
    local rel="${src_file#"$src_root"/}"
    local base
    base="$(basename "$rel")"

    MAP_TARGET_IS_RALPHRC=0

    case "$base" in
        .ralphrc.template|ralphrc.template)
            MAP_TARGET_IS_RALPHRC=1
            echo "$project_dir/.ralphrc"
            return 0
            ;;
        .gitkeep-logs)
            echo "$project_dir/.ralph/logs/.gitkeep"
            return 0
            ;;
        docs-ralph.md)
            # fragments/docs-ralph.md -> project docs/ralph.md (handled separately)
            echo "$project_dir/.ralph/fragments/$base"
            return 0
            ;;
    esac

    echo "$project_dir/.ralph/$rel"
}

# should_install_file - Decide copy vs skip vs overwrite
should_install_file() {
    local target="$1"
    local rel_under_ralph="$2"
    local sync="$3"
    local force="$4"
    local kind="$5"

    if [[ ! -e "$target" ]]; then
        echo "copy"
        return 0
    fi

    if [[ "$sync" != "true" && "$force" != "true" ]]; then
        echo "skip"
        return 0
    fi

    if [[ "$force" == "true" ]]; then
        if [[ "$sync" == "true" ]]; then
            local allowed=0
            local item
            while IFS= read -r item; do
                [[ -z "$item" ]] && continue
                if [[ "$rel_under_ralph" == "$item" || "$rel_under_ralph" == *"/$item" ]]; then
                    allowed=1
                    break
                fi
            done < <(manifest_sync_allowlist "$kind")
            if [[ $allowed -eq 1 ]]; then
                echo "overwrite"
                return 0
            fi
        else
            echo "overwrite"
            return 0
        fi
    fi

    echo "skip"
}

# ensure_scripts_executable - chmod +x on .ralph/scripts/*.sh
ensure_scripts_executable() {
    local ralph_dir="$1"
    local scripts_dir="$ralph_dir/scripts"
    [[ -d "$scripts_dir" ]] || return 0
    local f
    for f in "$scripts_dir"/*.sh; do
        [[ -f "$f" ]] || continue
        chmod +x "$f" 2>/dev/null || true
    done
}

# patch_ralphrc_values - Patch PROJECT_NAME and optional PROJECT_TYPE in .ralphrc
patch_ralphrc_values() {
    local project_dir="$1"
    local project_name="$2"
    local project_type="${3:-}"
    local ralphrc="$project_dir/.ralphrc"
    [[ -f "$ralphrc" ]] || return 0

    local escaped_name
    escaped_name="${project_name//\"/\\\"}"
    awk -v name="$escaped_name" '/^PROJECT_NAME=/{sub(/=.*/, "=\"" name "\""); print; next} {print}' "$ralphrc" > "$ralphrc.tmp" \
        && mv "$ralphrc.tmp" "$ralphrc"

    if [[ -n "$project_type" ]]; then
        awk -v ptype="$project_type" '/^PROJECT_TYPE=/{sub(/=.*/, "=\"" ptype "\""); print; next} {print}' "$ralphrc" > "$ralphrc.tmp" \
            && mv "$ralphrc.tmp" "$ralphrc"
    fi
    chmod 600 "$ralphrc" 2>/dev/null || true
}

# install_project_root_extras - Copy manifest projectRootFiles for extended
install_project_root_extras() {
    local kind="$1"
    local project_dir="$2"
    local sync="$3"
    local force="$4"
    local src_root="$5"

    local rel
    while IFS= read -r rel; do
        [[ -z "$rel" ]] && continue
        local target="$project_dir/$rel"
        local src=""

        case "$rel" in
            docs/ralph.md)
                src="$src_root/fragments/docs-ralph.md"
                ;;
            *)
                src="$src_root/$rel"
                ;;
        esac

        [[ -f "$src" ]] || continue

        local action
        action="$(should_install_file "$target" "$rel" "$sync" "$force" "$kind")"
        case "$action" in
            copy|overwrite)
                mkdir -p "$(dirname "$target")"
                cp "$src" "$target"
                if [[ "$action" == "overwrite" ]]; then
                    TEMPLATE_INSTALL_OVERWRITTEN+=("$target")
                    enable_log "INFO" "Overwrote $target (--sync --force)"
                else
                    TEMPLATE_INSTALL_COPIED+=("$target")
                    enable_log "SUCCESS" "Created $target"
                fi
                ;;
            skip)
                TEMPLATE_INSTALL_SKIPPED+=("$target")
                enable_log "SKIP" "$target already exists"
                ;;
        esac
    done < <(manifest_project_root_files "$kind")
}

# install_ralph_template - Main entry: copy template kind into project
#
# Environment:
#   TEMPLATE_INSTALL_KIND     basic | extended (default extended)
#   TEMPLATE_INSTALL_SYNC       true = add missing only; with FORCE overwrite allowlist
#   TEMPLATE_INSTALL_FORCE      true = overwrite (all or allowlist when sync)
#   TEMPLATE_INSTALL_QUIET      suppress per-file logs
#
# Returns 0 on success, 1 on error
install_ralph_template() {
    local kind="${1:-$TEMPLATE_INSTALL_KIND}"
    local project_dir="${2:-.}"

    TEMPLATE_INSTALL_COPIED=()
    TEMPLATE_INSTALL_SKIPPED=()
    TEMPLATE_INSTALL_OVERWRITTEN=()

    local templates_root
    if ! templates_root="$(resolve_templates_root)"; then
        enable_log "ERROR" "Templates directory not found (~/.ralph/templates or repo templates/)"
        return 1
    fi

    local manifest="$templates_root/manifest.json"
    if [[ ! -f "$manifest" ]]; then
        enable_log "ERROR" "manifest.json not found in $templates_root"
        return 1
    fi

    local kind_root="$templates_root/$kind"
    if [[ ! -d "$kind_root" ]]; then
        enable_log "ERROR" "Template '$kind' not found at $kind_root"
        return 1
    fi

    local sync="${TEMPLATE_INSTALL_SYNC:-false}"
    local force="${TEMPLATE_INSTALL_FORCE:-false}"

    enable_log "INFO" "Installing template '$kind' from $kind_root"

    mkdir -p "$project_dir/.ralph/logs"

    # Walk template tree
    while IFS= read -r -d '' src_file; do
        local rel="${src_file#"$kind_root"/}"
        local base
        base="$(basename "$rel")"

        # Skip manifest-only paths at templates root
        [[ "$base" == "manifest.json" ]] && continue

        local target
        target="$(map_template_target "$kind_root" "$src_file" "$project_dir")"

        local rel_under_ralph="${target#"$project_dir/.ralph/"}"
        if [[ "$target" == "$project_dir/.ralphrc" ]]; then
            rel_under_ralph=".ralphrc"
        fi

        local action
        action="$(should_install_file "$target" "$rel_under_ralph" "$sync" "$force" "$kind")"

        case "$action" in
            copy|overwrite)
                mkdir -p "$(dirname "$target")"
                cp "$src_file" "$target"
                if [[ "$action" == "overwrite" ]]; then
                    TEMPLATE_INSTALL_OVERWRITTEN+=("$target")
                    enable_log "INFO" "Overwrote $target"
                else
                    TEMPLATE_INSTALL_COPIED+=("$target")
                    enable_log "SUCCESS" "Created $target"
                fi
                ;;
            skip)
                TEMPLATE_INSTALL_SKIPPED+=("$target")
                enable_log "SKIP" "$target already exists"
                ;;
        esac
    done < <(find "$kind_root" -type f -print0)

    # basic: .gitignore lives in template root -> project root
    if [[ -f "$kind_root/.gitignore" ]]; then
        local gitignore_target="$project_dir/.gitignore"
        local gi_action
        gi_action="$(should_install_file "$gitignore_target" ".gitignore" "$sync" "$force" "$kind")"
        if [[ "$gi_action" == "copy" || "$gi_action" == "overwrite" ]]; then
            cp "$kind_root/.gitignore" "$gitignore_target"
            TEMPLATE_INSTALL_COPIED+=("$gitignore_target")
            enable_log "SUCCESS" "Created $gitignore_target"
        fi
    fi

    install_project_root_extras "$kind" "$project_dir" "$sync" "$force" "$kind_root"

    ensure_scripts_executable "$project_dir/.ralph"

    enable_log "INFO" "Template install: ${#TEMPLATE_INSTALL_COPIED[@]} created, ${#TEMPLATE_INSTALL_SKIPPED[@]} skipped, ${#TEMPLATE_INSTALL_OVERWRITTEN[@]} overwritten"
    return 0
}

# check_required_files_for_kind - Verify manifest required files exist under .ralph/
check_required_files_for_kind() {
    local kind="${1:-extended}"
    local project_dir="${2:-.}"
    local missing=()

    local req
    while IFS= read -r req; do
        [[ -z "$req" ]] && continue
        case "$req" in
            ralphrc.template|.ralphrc.template|.gitignore)
                continue
                ;;
        esac
        local path="$project_dir/.ralph/$req"
        if [[ ! -e "$path" ]]; then
            missing+=(".ralph/$req")
        fi
    done < <(manifest_required_files "$kind")

    # .ralphrc is always required at project root for extended/basic
    if [[ ! -f "$project_dir/.ralphrc" ]]; then
        missing+=(".ralphrc")
    fi

    if [[ ${#missing[@]} -gt 0 ]]; then
        printf '%s\n' "${missing[@]}"
        return 1
    fi
    return 0
}

# merge_tasks_into_fix_plan - Prepend imported tasks to High Priority section
merge_tasks_into_fix_plan() {
    local tasks="$1"
    local fix_plan="${2:-.ralph/fix_plan.md}"
    [[ -n "$tasks" ]] || return 0
    [[ -f "$fix_plan" ]] || return 0

    if grep -q '^## High Priority' "$fix_plan" 2>/dev/null; then
        local tmp
        tmp="$(mktemp)"
        awk -v tasks="$tasks" '
            /^## High Priority/ {
                print
                print tasks
                in_hp=1
                next
            }
            in_hp && /^## / { in_hp=0 }
            { print }
        ' "$fix_plan" > "$tmp" && mv "$tmp" "$fix_plan"
    else
        {
            echo "## High Priority"
            echo "$tasks"
            echo ""
            cat "$fix_plan"
        } > "${fix_plan}.tmp" && mv "${fix_plan}.tmp" "$fix_plan"
    fi
}

export -f resolve_templates_root
export -f manifest_default_kind
export -f manifest_required_files
export -f manifest_sync_allowlist
export -f install_ralph_template
export -f patch_ralphrc_values
export -f merge_tasks_into_fix_plan
export -f check_required_files_for_kind
