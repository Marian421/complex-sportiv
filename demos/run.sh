#!/usr/bin/env bash
# Replay a phase's demo on the code from before or after its fix:
#   demos/run.sh 1 before
#   demos/run.sh 1 after
# Uses a separate copy of the code and a throwaway database, so your own
# checkout and data are untouched. It stops the main stack to free the ports.
set -euo pipefail
phase=$1 moment=$2
root=$(git -C "$(dirname "$0")" rev-parse --show-toplevel)
copy=$(mktemp -d)
compose() { docker compose -p cs-demo -f "$copy/docker-compose.yml" "$@"; }
cleanup() {
  compose down -v >/dev/null 2>&1 || true
  git -C "$root" worktree remove --force "$copy"
}

docker compose -f "$root/docker-compose.yml" stop >/dev/null 2>&1
git -C "$root" worktree add --detach --force "$copy" "phase-$phase-$moment" >/dev/null 2>&1
trap cleanup EXIT
# "before" and "after" run the same script, so the comparison is fair
git -C "$copy" checkout -q "phase-$phase-after" -- demos 2>/dev/null || true
# older tags have a fixed image name: keep the demo from replacing yours
sed -i "s/image: complex-sportiv-api/image: cs-demo-api/" "$copy/docker-compose.yml"
case $phase in
6) export HOLD_SECONDS=8 ;;         # see a hold run out without waiting 10 minutes
8) export RATE_LIMIT_FACTOR=1000 ;; # one script plays many people
esac
echo "Building phase-$phase-$moment ..."
compose up -d --build --wait-timeout 90 >"$copy/up.log" 2>&1 || { cat "$copy/up.log"; exit 1; }
until curl -sf localhost:3000/api/healthz >/dev/null; do sleep 1; done
DEMO_PROJECT=cs-demo node "$copy"/demos/"$phase"-*.mjs
