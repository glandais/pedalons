#!/usr/bin/env bash
# The Patrol suite in shards, on the Android emulator of .github/workflows/patrol.yml — see
# patrol_test/README.md, « In CI ». On a workstation, use e2e.sh.
#
#   bash tool/patrol_ci.sh list 1/4    # the test files of the shard, one per line
#   bash tool/patrol_ci.sh build 1/4   # its APKs, before the emulator takes the memory
#   bash tool/patrol_ci.sh test 1/4    # its tests, on a booted emulator and a running e2e stack
#
# A shard takes every m-th file of the sorted list, minus patrol_test/emulator_exclude.txt: the long
# families (ride_editor_*, team_*) follow one another in the alphabet, so they spread out.
set -euo pipefail
cd "$(dirname "$0")/.."

EXCLUDE_FILE=patrol_test/emulator_exclude.txt
LOG_DIR=build/patrol-ci
RESULTS_DIR=build/app/outputs/androidTest-results/connected
REPORTS_DIR=build/app/reports/androidTests/connected
# Under the step's timeout (70 min), itself under the job's: a cancelled job publishes nothing.
TEST_TIMEOUT="${PATROL_CI_TIMEOUT:-55m}"

fail() {
  echo "patrol_ci: $*" >&2
  exit 1
}

# The excluded files' names, once every line is known to name an existing test and to say why.
excluded_files() {
  local file reason
  while read -r file reason || [[ -n "$file" ]]; do
    [[ -z "$file" || "$file" == \#* ]] && continue
    [[ "$file" == *_test.dart && -f "patrol_test/$file" ]] || fail "$EXCLUDE_FILE: no test file « $file »"
    [[ -n "$reason" ]] || fail "$EXCLUDE_FILE: « $file » has no reason"
    echo "$file"
  done <"$EXCLUDE_FILE"
}

list_shard() {
  local shard="$1" index count excluded files
  [[ "$shard" =~ ^([1-9][0-9]*)/([1-9][0-9]*)$ ]] || fail "shard « $shard »: expected n/m, from 1/m to m/m"
  index="${BASH_REMATCH[1]}"
  count="${BASH_REMATCH[2]}"
  ((index <= count)) || fail "shard « $shard »: expected n/m, from 1/m to m/m"
  excluded="$(excluded_files)"
  files="$(
    find patrol_test -name '*_test.dart' | LC_ALL=C sort |
      while read -r file; do
        grep -qxF "${file#patrol_test/}" <<<"$excluded" || echo "$file"
      done | awk -v n="$index" -v m="$count" 'NR % m == n % m'
  )"
  [[ -n "$files" ]] || fail "shard « $shard » holds no test"
  echo "$files"
}

# The shard as `-t file` arguments, in TARGETS.
read_targets() {
  local files file
  files="$(list_shard "$1")"
  TARGETS=()
  while read -r file; do
    TARGETS+=(-t "$file")
  done <<<"$files"
}

build_shard() {
  read_targets "$1"
  # shellcheck disable=SC2086 # E2E_DART_DEFINES holds several flags, none with a space.
  patrol build android $E2E_DART_DEFINES "${TARGETS[@]}"
  # The daemon would keep its gigabytes next to the emulator.
  (cd android && ./gradlew --quiet --stop)
}

# Prints how many tests ran, skipped ones aside, from Gradle's JUnit files.
count_executed() {
  { find "$RESULTS_DIR" -name 'TEST-*.xml' -exec cat {} + 2>/dev/null || true; } |
    awk '{ run += gsub(/<testcase[ >]/, ""); skipped += gsub(/<skipped/, "") } END { print run - skipped }'
}

# The runner's memory and its heaviest processes, every five seconds: what was left when the emulator
# went away. Linux only, like the runner.
watch_host() {
  while true; do
    date -u '+== %H:%M:%S'
    free -m
    ps -eo pid,stat,rss,pcpu,etimes,comm --sort=-rss | head -8 || true
    sleep 5
  done
}

# Whether the emulator is still there, and what the kernel says of it: a segfault, or the OOM killer.
# adb only says « device offline » (docs/LEDGER_*.md MOB-37).
host_post_mortem() {
  date -u '+== %H:%M:%S'
  echo "-- emulator processes"
  pgrep -af 'qemu-system|emulator/emulator' || echo "none left"
  echo "-- adb devices"
  "$_e2e_adb" devices || true
  echo "-- memory"
  free -m
  echo "-- kernel log"
  sudo -n dmesg -T | tail -n 200 || true
}

test_shard() {
  local status=0 executed logcat_pid host_pid="" adb
  read_targets "$1"
  command -v timeout >/dev/null || fail "no \`timeout\` command (GNU coreutils)"
  # The settings below, and the app uninstalled at the end, are for a throwaway device.
  [[ "$E2E_DEVICE" == emulator-* ]] || fail "$E2E_DEVICE is not an emulator"
  adb=("$_e2e_adb" -s "$E2E_DEVICE")
  e2e_prepare_device

  # Yesterday's results would hide a run without a test.
  rm -rf "$LOG_DIR" "$RESULTS_DIR" "$REPORTS_DIR" patrol_test/screenshots
  mkdir -p "$LOG_DIR"

  # System dialogs (an ANR, Digital Wellbeing) cover the app: README.md, « On Android ».
  "${adb[@]}" shell settings put global hide_error_dialogs 1
  "${adb[@]}" shell pm disable-user --user 0 com.google.android.apps.wellbeing ||
    echo "patrol_ci: Digital Wellbeing is not on this image"

  "${adb[@]}" logcat -v threadtime >"$LOG_DIR/logcat.txt" 2>&1 &
  logcat_pid=$!
  if [[ "$(uname)" == Linux ]]; then
    watch_host >"$LOG_DIR/host.txt" 2>&1 &
    host_pid=$!
  fi

  # --verbose: Patrol only prints Gradle's own errors (an APK that does not install) there.
  timeout --kill-after=2m "$TEST_TIMEOUT" bash e2e.sh --verbose "${TARGETS[@]}" 2>&1 |
    tee "$LOG_DIR/patrol.log" || status=$?

  if ((status != 0)); then
    if [[ -n "$host_pid" ]]; then
      host_post_mortem 2>&1 | tee "$LOG_DIR/host-post-mortem.txt" || true
    fi
    # A frozen run never reaches Patrol's own pull of its screenshots.
    timeout 30 "${adb[@]}" exec-out screencap -p >"$LOG_DIR/last-screen.png" || true
    if [[ ! -d patrol_test/screenshots ]]; then
      timeout 60 "${adb[@]}" pull /sdcard/Download/screenshots "$LOG_DIR/screenshots" || true
    fi
  fi
  kill "$logcat_pid" ${host_pid:+"$host_pid"} 2>/dev/null || true

  executed="$(count_executed)"
  echo "patrol_ci: shard $1 — $executed tests executed, $((${#TARGETS[@]} / 2)) files"
  if ((status == 124 || status == 137)); then
    fail "stopped after $TEST_TIMEOUT"
  elif ((status != 0)); then
    fail "Patrol failed (exit $status)"
  elif ((executed == 0)); then
    fail "no test ran"
  fi
}

[[ $# == 2 ]] || fail "usage: patrol_ci.sh list|build|test n/m"
case "$1" in
  list) list_shard "$2" ;;
  build | test)
    export E2E_PLATFORM=android
    # shellcheck source=tool/e2e_env.sh
    source tool/e2e_env.sh
    "$1_shard" "$2"
    ;;
  *) fail "unknown command « $1 » — list, build or test" ;;
esac
