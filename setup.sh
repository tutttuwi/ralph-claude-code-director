#!/bin/bash

# Ralph Project Setup Script
# Creates project structure with Ralph-specific files in .ralph/ subfolder
set -e

PROJECT_NAME=${1:-"my-project"}
TEMPLATE_KIND="extended"

if [[ "${2:-}" == "--basic" ]]; then
    TEMPLATE_KIND="basic"
fi

echo "🚀 Setting up Ralph project: $PROJECT_NAME (template: $TEMPLATE_KIND)"

# Create project directory
mkdir -p "$PROJECT_NAME"
cd "$PROJECT_NAME"

# Determine lib/templates location
TEMPLATES_DIR=""
LIB_DIR=""
SCRIPT_DIR="$(cd "$(dirname "${BASH_SOURCE[0]}")" && pwd)"
if [[ -d "$SCRIPT_DIR/templates" ]]; then
    TEMPLATES_DIR="$SCRIPT_DIR/templates"
    LIB_DIR="$SCRIPT_DIR/lib"
elif [[ -d "$HOME/.ralph/templates" ]]; then
    TEMPLATES_DIR="$HOME/.ralph/templates"
    LIB_DIR="$HOME/.ralph/lib"
else
    echo "❌ Error: Templates directory not found."
    echo "   Expected at: $SCRIPT_DIR/templates or ~/.ralph/templates"
    echo "   Please run ./install.sh first to install Ralph globally."
    exit 1
fi

if [[ ! -f "$TEMPLATES_DIR/manifest.json" ]]; then
    echo "❌ Error: manifest.json not found in $TEMPLATES_DIR"
    exit 1
fi

if [[ ! -d "$TEMPLATES_DIR/$TEMPLATE_KIND" ]]; then
    echo "❌ Error: Template '$TEMPLATE_KIND' not found in $TEMPLATES_DIR"
    exit 1
fi

# Source install helpers
export ENABLE_USE_COLORS=false
# shellcheck source=lib/enable_core.sh
source "$LIB_DIR/enable_core.sh"
# shellcheck source=lib/template_install.sh
source "$LIB_DIR/template_install.sh"

mkdir -p src

export TEMPLATE_INSTALL_KIND="$TEMPLATE_KIND"
export TEMPLATE_INSTALL_SYNC="false"
export TEMPLATE_INSTALL_FORCE="false"

if ! install_ralph_template "$TEMPLATE_KIND" "."; then
    echo "❌ Error: Failed to install Ralph template"
    exit 1
fi

patch_ralphrc_values "." "$PROJECT_NAME" "generic"

# Initialize git (skip if already initialized)
if [[ ! -d ".git" ]]; then
    git init
fi
echo "# $PROJECT_NAME" > README.md
git add .
git commit -m "Initial Ralph project setup"

echo "✅ Project $PROJECT_NAME created!"
echo "Next steps:"
echo "  1. Edit .ralph/PROMPT.md with your project requirements"
if [[ "$TEMPLATE_KIND" == "extended" ]]; then
    echo "  2. Optional: include .ralph/fragments/Makefile.ralph.mk in your Makefile"
    echo "  3. Run: ralph --monitor"
else
    echo "  2. Update .ralph/specs/ with your project specifications"
    echo "  3. Run: ralph --monitor"
fi
