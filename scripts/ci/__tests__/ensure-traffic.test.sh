#!/usr/bin/env bash
set -euo pipefail

root="$(cd "$(dirname "${BASH_SOURCE[0]}")/../../.." && pwd)"
tmp="$(mktemp -d)"
trap 'rm -rf "$tmp"' EXIT
export PATH="$tmp:$PATH" CALLS="$tmp/calls" GITHUB_STEP_SUMMARY="$tmp/summary"

cat > "$tmp/gcloud" <<'STUB'
#!/usr/bin/env bash
set -euo pipefail
printf '%s\n' "$*" >> "$CALLS"
new="$SERVICE-00003-abc"
old="$SERVICE-00001-def"
newer="$SERVICE-00004-xyz"
if [[ "$FIXTURE" == custom-names ]]; then
  new="$SERVICE-release-new"
  old="$SERVICE-release-old"
fi
case "$1 $2 $3" in
  'run services describe')
    [[ "$4" == "$SERVICE" && "$*" == *"--region test-region --project test-project --format json"* ]]
    [[ "$FIXTURE" != describe-failure ]] || exit 1
    svccount=0
    [[ ! -f "$CALLS.svccount" ]] || svccount="$(cat "$CALLS.svccount")"
    echo "$((svccount + 1))" > "$CALLS.svccount"
    if [[ "$FIXTURE" == no-ready ]]; then
      echo '{"status":{}}'
    elif [[ "$FIXTURE" == missing-created ]]; then
      printf '{"status":{"latestReadyRevisionName":"%s","traffic":[{"revisionName":"%s","percent":100},{"revisionName":"%s","tag":"candidate"}]}}\n' "$new" "$old" "$new"
    elif [[ "$FIXTURE" == created-changes && "$svccount" -ge 1 ]]; then
      printf '{"status":{"latestReadyRevisionName":"%s","latestCreatedRevisionName":"%s","traffic":[{"revisionName":"%s","percent":100},{"revisionName":"%s","tag":"candidate"}]}}\n' "$old" "$newer" "$old" "$newer"
    elif [[ "$FIXTURE" == ready-transitions && -f "$CALLS.updated" ]]; then
      printf '{"status":{"latestReadyRevisionName":"%s","latestCreatedRevisionName":"%s","traffic":[{"revisionName":"%s","latestRevision":true,"percent":100}]}}\n' "$new" "$new" "$new"
    elif [[ "$FIXTURE" == ready-transitions && "$svccount" -ge 2 ]]; then
      printf '{"status":{"latestReadyRevisionName":"%s","latestCreatedRevisionName":"%s","traffic":[{"revisionName":"%s","percent":100},{"revisionName":"%s","tag":"candidate"}]}}\n' "$new" "$new" "$old" "$new"
    elif [[ "$FIXTURE" == not-ready || "$FIXTURE" == retired-pinned || "$FIXTURE" == retired-held || "$FIXTURE" == old-latest-named || "$FIXTURE" == created-changes ]]; then
      printf '{"status":{"latestReadyRevisionName":"%s","latestCreatedRevisionName":"%s","traffic":[{"revisionName":"%s","percent":100},{"revisionName":"%s","tag":"candidate"}]}}\n' "$old" "$new" "$old" "$new"
    elif [[ "$FIXTURE" == old-latest-alias ]]; then
      printf '{"status":{"latestReadyRevisionName":"%s","latestCreatedRevisionName":"%s","traffic":[{"latestRevision":true,"percent":100},{"revisionName":"%s","tag":"candidate"}]}}\n' "$old" "$new" "$new"
    elif [[ "$FIXTURE" == latest-alias ]]; then
      printf '{"status":{"latestReadyRevisionName":"%s","latestCreatedRevisionName":"%s","traffic":[{"latestRevision":true,"percent":100}]}}\n' "$new" "$new"
    elif [[ "$FIXTURE" == all-latest || "$FIXTURE" == explicit-latest ]] ||
         [[ ( "$FIXTURE" == pinned || "$FIXTURE" == becomes-ready || "$FIXTURE" == pinned-created ) && -f "$CALLS.updated" ]]; then
      latest=true
      [[ "$FIXTURE" != explicit-latest ]] || latest=false
      printf '{"status":{"latestReadyRevisionName":"%s","latestCreatedRevisionName":"%s","traffic":[{"revisionName":"%s","latestRevision":%s,"percent":100}]}}\n' "$new" "$new" "$new" "$latest"
    elif [[ "$FIXTURE" == pinned-created ]]; then
      printf '{"status":{"latestReadyRevisionName":"%s","latestCreatedRevisionName":"%s","traffic":[{"revisionName":"%s","percent":100},{"revisionName":"%s","tag":"candidate"}]}}\n' "$new" "$new" "$old" "$new"
    elif [[ "$FIXTURE" == split ]]; then
      printf '{"status":{"latestReadyRevisionName":"%s","latestCreatedRevisionName":"%s","traffic":[{"revisionName":"%s","percent":50},{"revisionName":"%s","percent":50}]}}\n' "$new" "$new" "$old" "$new"
    else
      [[ "$FIXTURE" != one-behind ]] || old="$SERVICE-00002-ghi"
      printf '{"status":{"latestReadyRevisionName":"%s","latestCreatedRevisionName":"%s","traffic":[{"revisionName":"%s","percent":100},{"revisionName":"%s","tag":"candidate"}]}}\n' "$new" "$new" "$old" "$new"
    fi
    ;;
  'run services update-traffic')
    [[ "$4" == "$SERVICE" && "$*" == *"--region test-region --project test-project --to-latest"* ]]
    [[ "$FIXTURE" != update-failure ]] || exit 1
    touch "$CALLS.updated"
    ;;
  'run revisions describe')
    [[ -n "${4:-}" && "$*" == *"--region test-region --project test-project --format json"* ]]
    printf '%s\n' "$4" >> "$CALLS.revnames"
    count=0
    [[ ! -f "$CALLS.revcount" ]] || count="$(cat "$CALLS.revcount")"
    echo "$((count + 1))" > "$CALLS.revcount"
    if [[ "$FIXTURE" == malformed-revision ]]; then
      echo 'not json{{{'
    elif [[ "$FIXTURE" == missing-condition ]]; then
      echo '{"status":{"conditions":[]}}'
    elif [[ "$FIXTURE" == ready-false ]]; then
      echo '{"status":{"conditions":[{"type":"Ready","status":"False","reason":"Failed"}]}}'
    elif [[ "$FIXTURE" == never-ready ]]; then
      echo '{"status":{"conditions":[{"type":"Ready","status":"Unknown","reason":"Progressing"}]}}'
    elif [[ "$FIXTURE" == becomes-ready && "$count" -lt 1 ]]; then
      echo '{"status":{"conditions":[{"type":"Ready","status":"Unknown","reason":"Progressing"}]}}'
    elif [[ "$FIXTURE" == not-ready || "$FIXTURE" == retired-pinned || "$FIXTURE" == retired-held || "$FIXTURE" == old-latest-named || "$FIXTURE" == created-changes ]]; then
      echo '{"status":{"conditions":[{"type":"Ready","status":"True","reason":"Retired"}]}}'
    else
      echo '{"status":{"conditions":[{"type":"Ready","status":"True","reason":"ServiceReady"}]}}'
    fi
    ;;
  'run revisions list')
    [[ "$*" == *"--service $SERVICE --region test-region --project test-project"* ]]
    printf '[{"metadata":{"name":"%s"}},{"metadata":{"name":"%s-00002-ghi"}},{"metadata":{"name":"%s"}}]\n' "$old" "$SERVICE" "$new"
    ;;
  *) exit 98 ;;
esac
STUB
chmod +x "$tmp/gcloud"

run_case() {
  export FIXTURE="$1" SERVICE="$2"
  local mode="$3" expected_status="$4" expected_updates="$5" expected_text="$6"
  local wait="${7:-}" poll="${8:-}"
  rm -f "$CALLS.updated" "$CALLS.revcount" "$CALLS.svccount" "$CALLS.revnames"
  : > "$CALLS"
  : > "$GITHUB_STEP_SUMMARY"
  if [[ -n "$wait" ]]; then export ENSURE_TRAFFIC_WAIT_SECONDS="$wait"; fi
  if [[ -n "$poll" ]]; then export ENSURE_TRAFFIC_POLL_SECONDS="$poll"; fi
  local status=0 output
  output="$(bash "$root/scripts/ci/ensure-traffic.sh" "$SERVICE" test-region test-project "$mode" 2>&1)" || status=$?
  unset ENSURE_TRAFFIC_WAIT_SECONDS ENSURE_TRAFFIC_POLL_SECONDS
  if [[ "$status" != "$expected_status" || "$output" != *"$expected_text"* ]]; then
    printf 'FAIL %s (%s): exit %s, output: %s\n' "$FIXTURE" "$SERVICE" "$status" "$output" >&2
    exit 1
  fi
  [[ "$(grep -c 'run services update-traffic' "$CALLS" || true)" == "$expected_updates" ]]
  grep -Fq "$expected_text" "$GITHUB_STEP_SUMMARY"
  if [[ "$FIXTURE" == pinned && "$expected_updates" == 1 ]]; then
    [[ "$(grep -c 'run services describe' "$CALLS")" == 4 ]]
  fi
  printf 'PASS %s (%s)\n' "$FIXTURE" "$SERVICE"
}

www=www-reading-advantage
run_case all-latest "$www" direct 0 0 "traffic: ok"
run_case latest-alias "$www" direct 0 0 "traffic: ok"
run_case explicit-latest "$www" direct 0 0 "traffic: ok"
run_case pinned "$www" direct 0 1 "traffic: ok"
run_case pinned primary-advantage-app gated 0 0 \
  "traffic: HELD. Revision primary-advantage-app-00003-abc is ready and takes NO traffic. Serving: primary-advantage-app-00001-def. To route traffic, run apps/primary-advantage/cloudbuild-traffic.yaml."
grep -Fq 'WARNING: Serving revision primary-advantage-app-00001-def is more than one revision behind' "$GITHUB_STEP_SUMMARY"
run_case custom-names marketing gated 0 0 "apps/marketing/cloudbuild-traffic.yaml."
grep -Fq 'WARNING: Serving revision marketing-release-old is more than one revision behind' "$GITHUB_STEP_SUMMARY"
grep -Fq 'run revisions list' "$CALLS"
run_case one-behind storytime-app gated 0 0 "docs/runbooks/storytime-deploy.md (step 4)"
if grep -q 'more than one revision behind' "$GITHUB_STEP_SUMMARY"; then
  echo "FAIL: one revision behind is not stale" >&2
  exit 1
fi
run_case pinned sales-advantage direct 0 0 "apps/sales-advantage/cloudbuild-traffic.yaml."
run_case describe-failure "$www" direct 1 0 "could not describe"
run_case no-ready "$www" direct 1 0 "no latest ready revision"
run_case not-ready "$www" direct 1 0 "refusing --to-latest" 3 1
grep -Fq 'Retired' "$GITHUB_STEP_SUMMARY"
run_case update-failure "$www" direct 1 1 "could not restore traffic to LATEST"
run_case confirmation-failure "$www" direct 1 1 "could not confirm"
run_case split "$www" direct 1 0 "unexpected traffic split"
run_case split accounting gated 1 0 "unexpected traffic split"
run_case pinned unknown-service gated 1 0 "no manual traffic entry"
run_case pinned-created "$www" direct 0 1 "traffic: ok"
run_case becomes-ready "$www" direct 0 1 "traffic: ok" 20 0.2
run_case ready-false "$www" direct 1 0 "is not Ready"
run_case never-ready "$www" direct 1 0 "timed out waiting for revision" 2 0.5
run_case retired-pinned "$www" direct 1 0 "refusing --to-latest" 3 1
grep -Fq 'Retired' "$GITHUB_STEP_SUMMARY"
run_case retired-held primary-advantage-app gated 0 0 \
  "traffic: HELD. Revision primary-advantage-app-00003-abc is ready and takes NO traffic. Serving: primary-advantage-app-00001-def. To route traffic, run apps/primary-advantage/cloudbuild-traffic.yaml."
grep -Fq 'WARNING: Serving revision primary-advantage-app-00001-def is more than one revision behind' "$GITHUB_STEP_SUMMARY"
run_case missing-created "$www" direct 1 0 "no latest created revision"
[[ "$(grep -c 'run revisions describe' "$CALLS" || true)" == 0 ]]
run_case old-latest-named "$www" direct 1 0 "refusing --to-latest" 3 1
run_case old-latest-named primary-advantage-app gated 0 0 \
  "traffic: HELD. Revision primary-advantage-app-00003-abc is ready and takes NO traffic. Serving: primary-advantage-app-00001-def. To route traffic, run apps/primary-advantage/cloudbuild-traffic.yaml."
grep -Fq 'WARNING: Serving revision primary-advantage-app-00001-def is more than one revision behind' "$GITHUB_STEP_SUMMARY"
run_case old-latest-alias "$www" direct 1 0 "refusing --to-latest" 3 1
run_case old-latest-alias primary-advantage-app gated 0 0 \
  "traffic: HELD. Revision primary-advantage-app-00003-abc is ready and takes NO traffic. Serving: primary-advantage-app-00001-def. To route traffic, run apps/primary-advantage/cloudbuild-traffic.yaml."
grep -Fq 'WARNING: Serving revision primary-advantage-app-00001-def is more than one revision behind' "$GITHUB_STEP_SUMMARY"
run_case created-changes "$www" direct 1 0 "latest created revision changed" 5 0.5
[[ "$(sort -u "$CALLS.revnames")" == "$www-00003-abc" ]]
run_case ready-transitions "$www" direct 0 1 "traffic: ok" 10 0.2
[[ "$(sort -u "$CALLS.revnames")" == "$www-00003-abc" ]]
run_case malformed-revision "$www" direct 1 0 "invalid revision data"
run_case missing-condition "$www" direct 1 0 "timed out waiting for revision" 2 0.5
[[ "$(grep -c 'run revisions describe' "$CALLS")" -ge 2 ]]
run_case pinned "$www" direct 0 1 "traffic: ok" 0 0.2
run_case never-ready "$www" direct 1 0 "timed out waiting for revision" 0 0.2
