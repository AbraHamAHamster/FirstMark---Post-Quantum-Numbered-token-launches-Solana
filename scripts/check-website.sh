#!/bin/sh
# Verify the committed snapshot and the public Lovable revision, without credentials.
set -eu
cd "$(dirname "$0")/.."
expected=$(cat docs/website-revision)
tree=$(cat docs/website-tree)
if [ "$(git rev-parse HEAD:website)" != "$tree" ] || ! git diff --quiet HEAD -- website; then
  echo "The website source differs from the recorded Git tree." >&2
  exit 1
fi
for route in / /launch /explore; do
  html=$(curl -fsSL --max-time 30 "https://firstmark.fun$route")
  actual=$(printf '%s' "$html" | grep -oE 'data-commit-sha="[0-9a-f]{40}"' | head -1 | cut -d '"' -f2)
  if [ -z "$actual" ] || [ "$actual" != "$expected" ]; then
    echo "$route expected $expected, found ${actual:-no revision marker}" >&2
    exit 1
  fi
  echo "$route matches $expected"
done
