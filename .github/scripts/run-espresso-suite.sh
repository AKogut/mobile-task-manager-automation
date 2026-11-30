#!/usr/bin/env bash
set -eo pipefail

ADB=(adb -s "${ANDROID_SERIAL:-emulator-5554}")
SCRIPTS_DIR="$(cd "$(dirname "${BASH_SOURCE[0]}")" && pwd)"
ANDROID_DIR="$GITHUB_WORKSPACE/app/android"
RESULTS_DIR="$ANDROID_DIR/app/build/outputs/androidTest-results/connected/uitest"

echo "Waiting for the package manager..."
deadline=$(($(date +%s) + 120))
until "${ADB[@]}" shell pm list packages 2>/dev/null | grep -q '^package:'; do
  if [ "$(date +%s)" -ge "$deadline" ]; then
    echo "Package manager still not ready after 120s — continuing anyway"
    break
  fi
  sleep 3
done

"${ADB[@]}" shell wm size 1280x2856 || true
"${ADB[@]}" shell wm density 480 || true
echo "Screen: $("${ADB[@]}" shell wm size | tail -1) / $("${ADB[@]}" shell wm density | tail -1)"

bash "$SCRIPTS_DIR/prepare-android-emulator.sh"

run_suite() {
  (cd "$ANDROID_DIR" && ./gradlew :app:connectedAndroidTest -PreactNativeArchitectures=x86_64 --console=plain)
}

every_failure_is_missing_focus() {
  python3 - "$RESULTS_DIR" << 'PY'
import pathlib
import sys
import xml.etree.ElementTree as ET

total = 0
missing_focus = 0
for report in pathlib.Path(sys.argv[1]).rglob('TEST-*.xml'):
    for case in ET.parse(report).getroot().iter('testcase'):
        failure = case.find('failure')
        if failure is None:
            continue
        total += 1
        details = (failure.get('message') or '') + (failure.text or '')
        if 'RootViewWithoutFocusException' in details:
            missing_focus += 1

print(f'{total} failed, {missing_focus} of them because the app window had no focus')
sys.exit(0 if total and total == missing_focus else 1)
PY
}

set +e
run_suite
status=$?
set -e

if [ "$status" -eq 0 ]; then
  exit 0
fi

if every_failure_is_missing_focus; then
  echo "::warning title=Espresso::Every failure was RootViewWithoutFocusException: the app window never received focus on this emulator session. Resetting the emulator UI state and running the suite once more."
  "${ADB[@]}" shell dumpsys window | tr -d '\r' | grep -E 'mCurrentFocus|mFocusedApp' || true
  bash "$SCRIPTS_DIR/prepare-android-emulator.sh"
  run_suite
  exit 0
fi

exit "$status"
