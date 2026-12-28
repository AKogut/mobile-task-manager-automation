#!/usr/bin/env bash
set -euo pipefail

work=flakemetry-input
past_runs=14

now=()
earlier=()
suites=()
history=()

add_suite() {
  local selected=$1 name=$2 artifact=$3 has_history=$4
  [ "$selected" = true ] || return 0
  now+=(--pattern "$artifact")
  suites+=(--suite "$name=$work/now/$artifact")
  [ "$has_history" = true ] || return 0
  earlier+=(--pattern "$artifact")
  history+=(--history "$name=$work/history/*/$artifact")
}

add_suite "$APPIUM_IOS" 'Appium iOS' flakemetry-results-ios true
add_suite "$APPIUM_ANDROID" 'Appium Android' flakemetry-results-android true
add_suite "$XCUITEST" 'XCUITest' xcuitest-results false
add_suite "$ESPRESSO" 'Espresso' espresso-results false

if [ "${#suites[@]}" -eq 0 ]; then
  echo "No suite was selected, so there is nothing to report."
  exit 0
fi

rm -rf "$work"
mkdir -p "$work/history"

gh run download "$GITHUB_RUN_ID" "${now[@]}" --dir "$work/now" ||
  echo "::warning::The results of this run could not be downloaded."

if [ "${#earlier[@]}" -gt 0 ]; then
  gh run list --workflow nightly-e2e.yml --branch main --status completed --limit "$past_runs" \
    --json databaseId --jq '.[].databaseId' |
    xargs -P 8 -I{} gh run download {} "${earlier[@]}" --dir "$work/history/{}" ||
    echo "::warning::Some earlier runs could not be downloaded, so the history is shorter."
fi

npx --no -- flakemetry report \
  --title 'Mobile Task Manager, nightly E2E' \
  --output flakemetry-report \
  "${suites[@]}" ${history[@]+"${history[@]}"}
