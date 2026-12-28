#!/usr/bin/env bash
set -euo pipefail

version=0.0.0
build=1

if [[ "${GITHUB_REF_TYPE:-}" == tag ]]; then
  if [[ ! "$GITHUB_REF_NAME" =~ ^v([0-9]+)\.([0-9]{1,2})\.([0-9]{1,2})$ ]]; then
    echo "::error title=App version::The tag $GITHUB_REF_NAME is not v<major>.<minor>.<patch>, with minor and patch up to 99."
    exit 1
  fi
  version="${GITHUB_REF_NAME#v}"
  build=$((10#${BASH_REMATCH[1]} * 10000 + 10#${BASH_REMATCH[2]} * 100 + 10#${BASH_REMATCH[3]}))
fi

echo "App version $version, build $build"
{
  echo "APP_VERSION=$version"
  echo "APP_BUILD=$build"
} >> "$GITHUB_ENV"
