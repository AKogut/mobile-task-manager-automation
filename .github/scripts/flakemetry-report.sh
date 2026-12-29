#!/usr/bin/env bash
set -euo pipefail

work=flakemetry-input
past_runs=14

artifacts=()
suites=()
history=()

add_suite() {
  local selected=$1 name=$2 artifact=$3
  [ "$selected" = true ] || return 0
  artifacts+=(--pattern "$artifact")
  suites+=(--suite "$name=$work/now/$artifact")
  history+=(--history "$name=$work/history/*/$artifact")
}

add_suite "$APPIUM_IOS" 'Appium iOS' flakemetry-results-ios
add_suite "$APPIUM_ANDROID" 'Appium Android' flakemetry-results-android
add_suite "$XCUITEST" 'XCUITest' xcuitest-results
add_suite "$ESPRESSO" 'Espresso' espresso-results

if [ "${#suites[@]}" -eq 0 ]; then
  echo "No suite was selected, so there is nothing to report."
  exit 0
fi

rm -rf "$work"
mkdir -p "$work/history"

gh run download "$GITHUB_RUN_ID" "${artifacts[@]}" --dir "$work/now" ||
  echo "::warning::The results of this run could not be downloaded."

gh run list --workflow nightly-e2e.yml --branch main --status completed --limit "$past_runs" \
  --json databaseId,event --jq '.[] | select(.event | startswith("pull_request") | not) | .databaseId' |
  xargs -P 8 -I{} gh run download {} "${artifacts[@]}" --dir "$work/history/{}" ||
  echo "::warning::Some earlier runs could not be downloaded, so the history is shorter."

npx --no -- flakemetry report \
  --title 'Mobile Task Manager, nightly E2E' \
  --output flakemetry-report \
  "${suites[@]}" "${history[@]}"
