#!/usr/bin/env bash
set -euo pipefail

ADB=(adb -s "${ANDROID_SERIAL:-emulator-5554}")
FOCUS_TIMEOUT_SECONDS="${FOCUS_TIMEOUT_SECONDS:-60}"

close_system_dialogs() {
  "${ADB[@]}" shell am broadcast -a android.intent.action.CLOSE_SYSTEM_DIALOGS > /dev/null 2>&1 || true
}

current_focus() {
  "${ADB[@]}" shell dumpsys window 2>/dev/null | tr -d '\r' | grep -m1 'mCurrentFocus=' || true
}

"${ADB[@]}" shell settings put global hide_error_dialogs 1 || true
"${ADB[@]}" shell settings put system screen_off_timeout 2147483647 || true
"${ADB[@]}" shell svc power stayon true || true
"${ADB[@]}" shell input keyevent KEYCODE_WAKEUP || true
"${ADB[@]}" shell wm dismiss-keyguard || true
close_system_dialogs
"${ADB[@]}" shell input keyevent KEYCODE_HOME || true

deadline=$(($(date +%s) + FOCUS_TIMEOUT_SECONDS))
focus="$(current_focus)"
until [[ "$focus" == *[Ll]auncher* ]] || [ "$(date +%s)" -ge "$deadline" ]; do
  close_system_dialogs
  "${ADB[@]}" shell input keyevent KEYCODE_HOME || true
  sleep 2
  focus="$(current_focus)"
done

echo "Emulator focus: ${focus:-unknown}"
