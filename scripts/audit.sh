#!/usr/bin/env bash
# scripts/audit.sh - Fail on known dependency vulnerabilities

set -euo pipefail

SCRIPT_DIR="$(cd "$(dirname "${BASH_SOURCE[0]}")" && pwd)"
PROJECT_ROOT="$(dirname "$SCRIPT_DIR")"

cd "$PROJECT_ROOT"

echo "=== Dependency Audit (npm) ==="
npm audit --audit-level=moderate
echo "✓ Dependency audit passed"
