#!/usr/bin/env bash
set -uo pipefail

FAILED=""
SUMMARY=""

record() {
  local name="$1" status="$2"
  if [ "$status" -eq 0 ]; then
    SUMMARY+="$name: OK\n"
  else
    SUMMARY+="$name: FAIL\n"
    FAILED+="$name "
  fi
}

tsgo -p tsconfig.check.json
record "TypeScript" $?

npx biome lint
record "Biome" $?

npx tailwindcss -i ./index.css -o /dev/null
record "Tailwind CSS" $?

bash testBuild.sh
record "Vite smoke build" $?

echo
echo "--------- ALAASMART CHECKS ---------"
printf '%b' "$SUMMARY"
echo "------------------------------------"

if [ -n "$FAILED" ]; then
  echo "ERROR: failed checks -> $FAILED"
  exit 1
fi

echo "SUCCESS"
