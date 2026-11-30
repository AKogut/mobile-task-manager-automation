#!/usr/bin/env bash
set -euo pipefail

REPO_ROOT="$(cd "$(dirname "$0")/../.." && pwd)"
WORKSPACE="$REPO_ROOT/app/ios/MobileTaskManager.xcworkspace"
SCHEME="MobileTaskManager"
DESTINATION="${IOS_TEST_DESTINATION:-platform=iOS Simulator,name=iPhone 17 Pro Max}"
DESTINATION_TIMEOUT="${IOS_TEST_DESTINATION_TIMEOUT:-120}"
DERIVED_DATA="$REPO_ROOT/app/ios/build/uitests"
EMBED_BUNDLE="${IOS_TEST_EMBED_BUNDLE:-NO}"
RESULT_BUNDLE="${IOS_TEST_RESULT_BUNDLE:-}"
REPORT_HTML="$REPO_ROOT/ios-tests/report.html"

require_metro() {
  if [ "$EMBED_BUNDLE" = "YES" ]; then
    return 0
  fi
  if ! curl -s --max-time 3 http://localhost:8081/status 2>/dev/null | grep -q "packager-status:running"; then
    echo "Metro is not reachable on http://localhost:8081 — start it first: npm run app:start" >&2
    exit 1
  fi
}

build_for_testing() {
  local extra=()
  [ "$EMBED_BUNDLE" = "YES" ] && extra+=(FORCE_BUNDLING=YES)
  xcodebuild build-for-testing \
    -workspace "$WORKSPACE" \
    -scheme "$SCHEME" \
    -sdk iphonesimulator \
    -destination "$DESTINATION" \
    -destination-timeout "$DESTINATION_TIMEOUT" \
    -derivedDataPath "$DERIVED_DATA" \
    CODE_SIGNING_ALLOWED=NO \
    ${extra[@]+"${extra[@]}"}
}

test_without_building() {
  require_metro
  local extra=()
  [ -n "$RESULT_BUNDLE" ] && extra+=(-resultBundlePath "$RESULT_BUNDLE")
  xcodebuild test-without-building \
    -workspace "$WORKSPACE" \
    -scheme "$SCHEME" \
    -destination "$DESTINATION" \
    -destination-timeout "$DESTINATION_TIMEOUT" \
    -derivedDataPath "$DERIVED_DATA" \
    -retry-tests-on-failure \
    -test-iterations 3 \
    ${extra[@]+"${extra[@]}"}
}

report() {
  local bundle
  bundle=$(find "$DERIVED_DATA/Logs/Test" -maxdepth 1 -name "*.xcresult" 2>/dev/null | sort | tail -1)
  if [ -z "$bundle" ] || [ ! -e "$bundle" ]; then
    echo "No .xcresult found — run the suite first (npm run ios:test)" >&2
    exit 1
  fi
  if ! command -v xchtmlreport >/dev/null 2>&1; then
    echo "xchtmlreport not found — install it: brew install xctesthtmlreport" >&2
    exit 1
  fi
  local out status=0
  out=$(mktemp -d)
  xchtmlreport -i -o "$out" "$bundle" || status=$?
  if [ ! -f "$out/index.html" ]; then
    rm -rf "$out"
    echo "xchtmlreport wrote no report (exit $status)" >&2
    exit 1
  fi
  mv "$out/index.html" "$REPORT_HTML"
  rm -rf "$out"
  if [ "$status" -eq 3 ]; then
    echo "Report written to ios-tests/report.html, but xchtmlreport flagged parts of it as missing (exit 3)" >&2
  elif [ "$status" -ne 0 ]; then
    echo "xchtmlreport exited $status" >&2
    exit "$status"
  fi
  echo "Report written to ios-tests/report.html"
}

case "${1:-all}" in
  build) build_for_testing ;;
  run) test_without_building ;;
  all) build_for_testing && test_without_building ;;
  report) report ;;
  *)
    echo "usage: run-tests.sh [build|run|all|report]" >&2
    exit 1
    ;;
esac
