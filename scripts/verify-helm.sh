#!/usr/bin/env bash

set -euo pipefail

run_helm() {
  if command -v helm >/dev/null 2>&1; then
    helm "$@"
    return
  fi

  if ! docker info >/dev/null 2>&1; then
    echo "Helm is unavailable and Docker is not running." >&2
    exit 1
  fi

  docker run --rm \
    --volume "$PWD:/work" \
    --workdir /work \
    alpine/helm:4.3.3@sha256:7a67b35df96f2ebc295072d4748a82853224c8ea70eed5aaddc107482d0589ba "$@"
}

external_values=(
  --set hodor.password=test-password
  --set postgresql.external.url=postgresql://user:pass@postgres:5432/divetracx
  --set divemate.existingSecret=divetracx-divemate
  --set divemate.googleDriveFolderId=example-folder-id
  --set sync.enabled=true
  --set garmin.sync.enabled=true
  --set opendiving.sync.enabled=true
  --set mcp.enabled=true
)

bundled_values=(
  --set hodor.password=test-password
  --set postgresql.enabled=true
  --set postgresql.auth.password=database-password
  --set divemate.existingSecret=divetracx-divemate
  --set divemate.googleDriveFolderId=example-folder-id
  --set sync.enabled=true
  --set garmin.sync.enabled=true
  --set opendiving.sync.enabled=true
)

run_helm lint charts "${external_values[@]}"
run_helm template divetracx charts "${external_values[@]}" >/dev/null
run_helm lint charts "${bundled_values[@]}"
run_helm template divetracx charts "${bundled_values[@]}" >/dev/null
