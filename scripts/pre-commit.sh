#!/usr/bin/env bash
# pre-commit.sh — Local pre-commit checks mirroring CI workflows.
#
# Runs the same checks as the GitHub Actions pipelines:
#   - Type check (tsc --noEmit)
#   - ESLint
#   - Build (esbuild)
#   - Security audit (npm audit)
#   - RPM packaging (make rpm + content verification)
#
# Usage:
#   bash scripts/pre-commit.sh          # run all checks
#   bash scripts/pre-commit.sh --quick  # skip slow checks (npm audit)
#
# To install as a git pre-commit hook:
#   ln -sf ../../scripts/pre-commit.sh .git/hooks/pre-commit

# ── Resolve repo root ────────────────────────────────────────────────
SCRIPT_REAL="$(readlink -f "${BASH_SOURCE[0]}")"
SCRIPT_DIR="$(cd "$(dirname "$SCRIPT_REAL")" && pwd)"
cd "$SCRIPT_DIR/.." || exit 1

# ── Colours (disabled when stdout is not a terminal) ──────────────────
if [ -t 1 ]; then
    RED='\033[0;31m'
    GREEN='\033[0;32m'
    YELLOW='\033[0;33m'
    BOLD='\033[1m'
    RESET='\033[0m'
else
    RED='' GREEN='' YELLOW='' BOLD='' RESET=''
fi

# ── Ensure dependencies are installed ─────────────────────────────────
REQUIRED_BINARIES=(tsc eslint vitest esbuild)

missing_dependencies() {
    local missing=""
    for binary in "${REQUIRED_BINARIES[@]}"; do
        if [ ! -x "node_modules/.bin/$binary" ]; then
            missing="$missing $binary"
        fi
    done
    echo "$missing"
}

ensure_dependencies() {
    local missing
    missing="$(missing_dependencies)"
    if [ -n "$missing" ]; then
        echo -e "${YELLOW}Missing dependencies:$missing${RESET}"
        echo -e "Running npm ci to install them..."
        if ! npm ci; then
            echo -e "${RED}npm ci failed. Fix the installation and retry.${RESET}"
            exit 1
        fi
    fi
}

# ── Parse arguments ──────────────────────────────────────────────────
QUICK=0
for arg in "$@"; do
    case "$arg" in
        --quick) QUICK=1 ;;
        *)
            echo "Unknown option: $arg"
            echo "Usage: $0 [--quick]"
            exit 1
            ;;
    esac
done

passed=0
failed=0
skipped=0

run_step() {
  local name="$1"
  shift
  printf "  %-20s" "$name"
  if "$@" &> /dev/null; then
    echo -e "${GREEN}OK${RESET}"
    ((passed++))
  else
    echo -e "${RED}FAIL${RESET}"
    ((failed++))
  fi
}

skip_step() {
  printf "  %-20s" "$1"
  echo -e "${YELLOW}SKIP${RESET} ($2)"
  ((skipped++))
}

ensure_dependencies

echo -e "${BOLD}Running CI checks...${RESET}"
echo ""

run_step "Type Check" npx tsc --noEmit
run_step "Lint" npm run --silent lint
printf "  %-20s" "Test + Coverage"
rm -rf coverage/
if npm run --silent test:coverage &> /dev/null; then
    cov_pct=$(node -e "const s=require('./coverage/coverage-summary.json');console.log(s.total.statements.pct+'%')" 2>/dev/null)
    echo -e "${GREEN}OK${RESET} (${cov_pct:-?} coverage)"
    ((passed++))
else
    echo -e "${RED}FAIL${RESET}"
    ((failed++))
fi
run_step "Build" npm run --silent build

# ── Security audit ───────────────────────────────────────────────────
if [ "$QUICK" -eq 1 ]; then
    skip_step "Security Audit" "--quick mode"
else
    run_step "Security Audit" npm audit --omit=dev
fi

# ── RPM Packaging ────────────────────────────────────────────────────
if [ "$QUICK" -eq 1 ]; then
    skip_step "RPM Packaging" "--quick mode"
elif ! command -v rpmbuild &> /dev/null; then
    skip_step "RPM Packaging" "rpmbuild not installed"
else
    printf "  %-20s" "RPM Packaging"
    if make rpm &> /dev/null; then
        rpm_file=$(ls -1 cockpit-keylime-webtool-*.rpm 2>/dev/null | head -1)
        if [ -n "$rpm_file" ]; then
            rpm_contents=$(rpm -qlp "$rpm_file" 2>/dev/null)
            missing=""
            for f in manifest.json index.html index.js; do
                if ! echo "$rpm_contents" | grep -q "$f"; then
                    missing="$missing $f"
                fi
            done
            if [ -z "$missing" ]; then
                echo -e "${GREEN}OK${RESET}"
                ((passed++))
            else
                echo -e "${RED}FAIL${RESET} (missing:$missing)"
                ((failed++))
            fi
        else
            echo -e "${RED}FAIL${RESET} (RPM file not found)"
            ((failed++))
        fi
    else
        echo -e "${RED}FAIL${RESET}"
        ((failed++))
    fi
    rm -f cockpit-keylime-webtool-*.rpm cockpit-keylime-webtool-*.tar.xz
    rm -f cockpit-keylime-webtool.spec runtime-npm-modules.txt
    rm -rf rpmbuild/ output/ build/
fi

echo ""
if [ "$failed" -eq 0 ]; then
    echo -e "${GREEN}${BOLD}Results: $passed passed, $failed failed${RESET}"
else
    echo -e "${RED}${BOLD}Results: $passed passed, $failed failed${RESET}"
fi

if [ "$failed" -gt 0 ]; then
  exit 1
fi
