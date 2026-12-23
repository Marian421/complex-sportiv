#!/usr/bin/env bash
# Deploy a new version on Kubernetes while people use the site.
# Needs the kind cluster from k8s/README.md.
set -euo pipefail
k() { kubectl --context kind-cs -n complex-sportiv "$@"; }
answers=$(mktemp)

visitor() {
  while [ ! -e "$answers.stop" ]; do
    curl -s -m 5 -o /dev/null -w '%{http_code}\n' localhost:3000/api/fields >>"$answers" || true
  done
}
for _ in 1 2 3 4 5; do visitor & done

echo "New version of api and web, under traffic ..."
k rollout restart deploy/api deploy/web >/dev/null
k rollout status deploy/api --timeout=90s | tail -1
k rollout status deploy/web --timeout=90s | tail -1
sleep 8 # the last old pods finish their work
touch "$answers.stop"
wait
echo "Answers by status:"
sort "$answers" | uniq -c

echo
echo "Delete the database pod: is the data still there?"
count() { k exec postgres-0 -- psql -U app -d complex_sportiv -tAc 'SELECT (SELECT count(*) FROM users) + (SELECT count(*) FROM reservations)'; }
before=$(count)
echo "  people and bookings before: $before"
k delete pod postgres-0 >/dev/null
k wait --for=condition=ready pod/postgres-0 --timeout=60s >/dev/null
echo "  people and bookings after:  $(count)"
[ "$before" -gt 0 ] || echo "  (empty before too: this proves nothing)"

echo
echo "Can the web pod reach the database directly?"
k exec deploy/web -- timeout 3 nc -z postgres 5432 && echo "  yes: BUG" || echo "  no: SAFE, the network policy blocks it"
