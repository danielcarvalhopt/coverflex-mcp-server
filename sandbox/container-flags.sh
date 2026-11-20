sandbox_flags=(--pull=never --read-only --cap-drop=ALL --security-opt=no-new-privileges --user 1000:1000 --pids-limit=128 --memory=256m --log-driver=none)

configure_worker() {
  worker_args=(--network none
    --mount "type=volume,src=$1,dst=/run/coverflex-relay,readonly"
    --mount "type=volume,src=$2,dst=/state"
    --env COVERFLEX_PROXY_SOCKET=/run/coverflex-relay/proxy.sock
    --env COVERFLEX_TOKEN_FILE=/state/session-tokens.json
    --env COVERFLEX_READ_ONLY=true)
}
