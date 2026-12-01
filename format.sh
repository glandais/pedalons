#!/usr/bin/env bash
# Formats every module. Run this before any commit.
set -euo pipefail

ROOT="$(cd "$(dirname "${BASH_SOURCE[0]}")" && pwd)"

ALL_MODULES=(backend frontend mobile karoo garmin-app static-map scripts)

usage() {
  local joined
  joined="$(printf '%s|' "${ALL_MODULES[@]}")"
  echo "Usage: $0 [all|${joined%|}]" >&2
  echo "       $0                 # same as: $0 all" >&2
  exit 1
}

# Fail loudly rather than silently skipping a module: a partially formatted commit
# is worse than an obvious error telling you what to install.
need() {
  command -v "$1" >/dev/null 2>&1 ||
    { echo "format.sh: '$1' not found in PATH — required to format $2" >&2; exit 1; }
}

banner() { echo "==> formatting $1"; }

format_backend() (
  banner backend
  need mvn backend
  cd "$ROOT/backend"
  mvn -q spotless:apply
)

format_frontend() (
  banner frontend
  need pnpm frontend
  cd "$ROOT/frontend"
  [ -d node_modules ] ||
    { echo "format.sh: frontend/node_modules is missing — run 'pnpm install' first" >&2; exit 1; }
  # Formatting only needs prettier, so don't let pnpm's deps-vs-lockfile check (which wants a
  # TTY to purge node_modules) turn a slightly stale install into a failed format.
  pnpm --config.verify-deps-before-run=false run format
)

format_mobile() (
  banner mobile
  need dart mobile
  cd "$ROOT/mobile"
  # The formatter picks its style from the package's language version, which it reads from
  # .dart_tool/package_config.json — without it (no `pub get` yet) it falls back to the SDK's
  # latest style. Pass the version from pubspec's SDK constraint so every machine agrees.
  local lang
  lang="$(sed -nE 's/^[[:space:]]+sdk:[[:space:]]*[\^>=]*[[:space:]]*([0-9]+\.[0-9]+).*/\1/p' pubspec.yaml | head -n1)"
  if [ -z "$lang" ]; then
    echo "format.sh: cannot read the Dart SDK constraint from mobile/pubspec.yaml" >&2
    exit 1
  fi
  # `dart format` has no --exclude flag, and generated sources are committed but already
  # formatted by their generators, so filter them out here.
  # patrol_test/test_bundle.dart is Patrol's, regenerated at each run and gitignored.
  find lib test patrol_test -name '*.dart' \
    -not -path 'lib/api/generated/*' \
    -not -name '*.g.dart' \
    -not -name '*.freezed.dart' \
    -not -name 'test_bundle.dart' \
    -print0 | xargs -0 dart format --language-version="$lang"
)

format_karoo() (
  banner karoo
  need java karoo
  cd "$ROOT/karoo"
  # Stop the Gradle daemon this run spawned, even on failure, so it doesn't linger.
  trap './gradlew --quiet --stop' EXIT
  ./gradlew --quiet spotlessApply
)

format_garmin_app() (
  banner garmin-app
  need npx garmin-app
  cd "$ROOT/garmin-app"
  # No package.json here on purpose — Monkey C tooling is not a Node project.
  # Versions are pinned so formatting stays reproducible across machines.
  # Prettier resolves --plugin relative to the CWD, not to the npx cache, so the plugin
  # has to be passed as an absolute path to its entry point (derived from the npx bin dir).
  npx --yes --package=prettier@3 --package=@markw65/prettier-plugin-monkeyc@1.0.69 sh -c '
    plugin="${PATH%%:*}/../@markw65/prettier-plugin-monkeyc"
    entry=$(node -p "require(\"$plugin/package.json\").main")
    prettier --plugin="$plugin/$entry" --write "source/**/*.mc"'
)

format_static_map() (
  banner static-map
  need pnpm static-map
  cd "$ROOT/static-map"
  [ -d node_modules ] ||
    { echo "format.sh: static-map/node_modules is missing — run 'pnpm install' first" >&2; exit 1; }
  pnpm --config.verify-deps-before-run=false run format
)

format_scripts() (
  banner scripts
  need pnpm scripts
  # The repo's Node tooling (scripts/*.mjs) has no package.json of its own — it borrows
  # frontend's prettier, the same one that formats frontend/*.mjs, so the two agree.
  # Shell scripts are left alone: there is no formatter for them here, and picking one
  # would rewrite every backup script for no gain.
  cd "$ROOT/frontend"
  [ -d node_modules ] ||
    { echo "format.sh: frontend/node_modules is missing — run 'pnpm install' first" >&2; exit 1; }
  # --config explicitly: prettier resolves its config from each *file's* directory, not the CWD,
  # and scripts/ has no .prettierrc above it. Without this the whole directory is rewritten to
  # prettier's defaults (semicolons, double quotes, 80 columns) — the opposite of the repo's style.
  pnpm --config.verify-deps-before-run=false exec prettier \
    --config .prettierrc --write --no-cache --log-level warn "../scripts/**/*.{mjs,js}"
)

format_module() {
  case "$1" in
    backend) format_backend ;;
    frontend) format_frontend ;;
    mobile) format_mobile ;;
    karoo) format_karoo ;;
    garmin-app) format_garmin_app ;;
    static-map) format_static_map ;;
    scripts) format_scripts ;;
    *) echo "format.sh: unknown module '$1'" >&2; usage ;;
  esac
}

if [ "$#" -eq 0 ] || { [ "$#" -eq 1 ] && [ "$1" = "all" ]; }; then
  TARGETS=("${ALL_MODULES[@]}")
else
  TARGETS=("$@")
fi

for module in "${TARGETS[@]}"; do
  format_module "$module"
done
