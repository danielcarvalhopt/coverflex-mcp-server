#!/usr/bin/env bash
set +x
set -euo pipefail

cd -- "$(dirname -- "${BASH_SOURCE[0]}")/.."
source sandbox/container-flags.sh
mode=${1:-stdio}
if [[ "$mode" != stdio && "$mode" != validate ]]; then
  printf 'Usage: bash sandbox/run-mac.sh [stdio|validate]\n' >&2
  exit 2
fi
if [[ $(uname -s) != Darwin || -z ${COVERFLEX_EMAIL:-} || "${COVERFLEX_EMAIL}" == *$'\n'* ]]; then
  printf 'Use this launcher on macOS and set COVERFLEX_EMAIL to the account email.\n' >&2
  exit 2
fi
if [[ "$mode" == validate && ( ! -t 0 || ! -t 1 ) ]]; then
  printf 'Production validation must run in an interactive terminal.\n' >&2
  exit 2
fi

context=$(docker context show)
endpoint=$(docker context inspect "$context" --format '{{.Endpoints.docker.Host}}')
if [[ "$endpoint" != unix://* || ( -n ${DOCKER_HOST:-} && "$DOCKER_HOST" != "$endpoint" ) ]]; then
  printf 'This launcher requires a local Docker Unix socket.\n' >&2
  exit 2
fi
docker_local() { docker --context "$context" "$@"; }

image=${COVERFLEX_IMAGE:-coverflex-mcp:local}
image_id=$(docker_local image inspect "$image" --format '{{.Id}}')
revision=$(git rev-parse HEAD)
candidate=$(docker_local image inspect "$image_id" --format '{{index .Config.Labels "org.opencontainers.image.revision"}}')
if [[ "$candidate" != "$revision" || -n $(git status --porcelain --untracked-files=normal) ]]; then
  printf 'Build the sandbox image from this clean checkout before using production credentials.\n' >&2
  exit 2
fi
account=$(printf '%s' "$COVERFLEX_EMAIL" | shasum -a 256 | cut -c1-24)
relay="coverflex-relay-$account-$$-$RANDOM"
if [[ "$mode" == stdio ]]; then
  state=$(persistent_session_volume "$account" "${COVERFLEX_SESSION_SLOT:-default}")
  password=$(/usr/bin/security find-generic-password -s coverflex-mcp -a "$COVERFLEX_EMAIL" -w 2>/dev/null) || {
    printf 'Add the coverflex-mcp password for this account in macOS Keychain Access.\n' >&2
    exit 2
  }
  if [[ -z "$password" || "$password" == *$'\n'* || ${#password} -ge 8192 ]]; then
    printf 'The Keychain item is empty or incompatible with the launcher.\n' >&2
    exit 2
  fi
else
  state="coverflex-validation-$account-$$-$RANDOM"
fi
gateway=''
cleanup() {
  if [[ -n "$gateway" ]]; then docker_local rm -f "$gateway" >/dev/null 2>&1 || true; fi
  docker_local volume rm "$relay" >/dev/null 2>&1 || true
  if [[ "$mode" == validate ]]; then docker_local volume rm "$state" >/dev/null 2>&1 || true; fi
}
trap cleanup EXIT
trap 'exit 130' INT
trap 'exit 143' TERM

docker_local volume create "$relay" >/dev/null
docker_local volume create "$state" >/dev/null
gateway=$(docker_local run -d "${sandbox_flags[@]}" \
  --mount "type=volume,src=$relay,dst=/run/coverflex-relay" "$image_id" node sandbox/gateway.mjs)

for ((i=0; i<25; i++)); do
  if docker_local exec "$gateway" test -S /run/coverflex-relay/proxy.sock; then break; fi
  sleep 0.2
done
if ((i == 25)); then
  printf 'The socket for the Coverflex egress relay did not become available.\n' >&2
  exit 1
fi

configure_worker "$relay" "$state"

if [[ "$mode" == validate ]]; then
  status=0
  docker_local run --rm -it "${sandbox_flags[@]}" "${worker_args[@]}" \
    --env "COVERFLEX_LIVE_EMAIL=$COVERFLEX_EMAIL" --env TMPDIR=/state --env COVERFLEX_LIVE_REPORT_DIR=/state \
    "$image_id" node scripts/validate-live.mjs --production-read-only || status=$?
  report=$(docker_local run --rm "${sandbox_flags[@]}" --network none \
    --mount "type=volume,src=$state,dst=/state,readonly" "$image_id" node -e '
      const fs = require("node:fs");
      const file = fs.readdirSync("/state").find((name) => /^PT-.+\.json$/.test(name));
      if (file) process.stdout.write(fs.readFileSync("/state/" + file, "utf8"));
    ')
  if [[ -n "$report" ]]; then
    umask 077
    mkdir -p validation-reports
    path=$(mktemp validation-reports/PT-sandbox.XXXXXXXX)
    printf '%s\n' "$report" > "$path"
    mv "$path" "$path.json"
    printf 'Local report: %s.json\n' "$path"
  fi
  exit "$status"
fi

if [[ -n ${COVERFLEX_UPLOAD_DIR:-} ]]; then
  upload=$(cd -- "$COVERFLEX_UPLOAD_DIR" && pwd -P)
  if [[ "$upload" == *','* || "$upload" == / || "$upload" == "$HOME" ]]; then
    printf 'Select a dedicated invoice directory whose path contains no commas.\n' >&2
    exit 2
  fi
  worker_args+=(--mount "type=bind,src=$upload,dst=/uploads,readonly" --env COVERFLEX_UPLOAD_DIR=/uploads)
fi

{ printf '%s\n' "$password"; unset password; exec cat; } |
  docker_local run --rm -i "${sandbox_flags[@]}" "${worker_args[@]}" --name "coverflex-worker-$account" \
    --env "COVERFLEX_EMAIL=$COVERFLEX_EMAIL" "$image_id"
