#!/usr/bin/env bash
# Checks both tagged revisions of the push build before the traffic build writes anything.
set -euo pipefail

if [[ $# -ne 2 ]]; then
  echo "usage: verify-sales-release-revisions.sh EXPECTED_IMAGE OUTPUT_DIR" >&2
  exit 2
fi

expected_image="$1"
output_dir="$2"
capture="$(dirname "${BASH_SOURCE[0]}")/capture-sales-cloud-run-tag.sh"

bash "$capture" legacy-rollback "$expected_image" "${output_dir}/.sales-release-legacy" legacy-school
bash "$capture" candidate "$expected_image" "${output_dir}/.sales-release-candidate" company

if [[ "$(cat "${output_dir}/.sales-release-legacy.revision")" == "$(cat "${output_dir}/.sales-release-candidate.revision")" ]]; then
  echo "The Sales rollback and candidate tags name one revision" >&2
  exit 1
fi
