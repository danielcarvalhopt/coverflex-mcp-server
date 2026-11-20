sandbox_flags=(--pull=never --read-only --cap-drop=ALL --security-opt=no-new-privileges --user 1000:1000 --pids-limit=128 --memory=256m --log-driver=none)

persistent_session_volume() {
  local account=$1 slot=$2
  if [[ ! "$account" =~ ^[a-f0-9]{24}$ || ! "$slot" =~ ^[a-z0-9][a-z0-9-]{0,23}$ ]]; then
    printf 'Use 1 to 24 lowercase letters, digits or hyphens for COVERFLEX_SESSION_SLOT, starting with a letter or digit.\n' >&2
    return 2
  fi
  if [[ "$slot" == default ]]; then
    printf 'coverflex-state-%s\n' "$account"
  else
    printf 'coverflex-state-%s-%s\n' "$account" "$slot"
  fi
}

configure_worker() {
  worker_args=(--network none
    --mount "type=volume,src=$1,dst=/run/coverflex-relay,readonly"
    --mount "type=volume,src=$2,dst=/state"
    --env COVERFLEX_PROXY_SOCKET=/run/coverflex-relay/proxy.sock
    --env COVERFLEX_TOKEN_FILE=/state/session-tokens.json
    --env COVERFLEX_READ_ONLY=true)
}
