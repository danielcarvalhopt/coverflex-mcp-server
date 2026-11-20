#!/usr/bin/env bash
set -euo pipefail

cd -- "$(dirname -- "${BASH_SOURCE[0]}")/.."
source sandbox/container-flags.sh

account=abcdef012345abcdef012345
[[ $(persistent_session_volume "$account" default) == "coverflex-state-$account" ]]
[[ $(persistent_session_volume "$account" recovery-1) == "coverflex-state-$account-recovery-1" ]]
[[ $(persistent_session_volume 012345abcdef012345abcdef recovery-1) != "$(persistent_session_volume "$account" recovery-1)" ]]
if persistent_session_volume "$account" '../outside' 2>/dev/null; then
  printf 'Invalid recovery slot was accepted.\n' >&2
  exit 1
fi

image=${1:-${COVERFLEX_IMAGE:-coverflex-mcp:local}}
image_id=$(docker image inspect "$image" --format '{{.Id}}')
tmp=$(mktemp -d /tmp/coverflex-sandbox-tests.XXXXXXXX)
relay="coverflex-test-relay-$$-$RANDOM"
state="coverflex-test-state-$$-$RANDOM"
gateway=''
cleanup() {
  if [[ -n "$gateway" ]]; then docker rm -f "$gateway" >/dev/null 2>&1 || true; fi
  docker volume rm "$relay" "$state" >/dev/null 2>&1 || true
  rm -rf -- "$tmp"
}
trap cleanup EXIT

mkdir "$tmp/tls" "$tmp/ca" "$tmp/invoices"
chmod 755 "$tmp/tls" "$tmp/ca" "$tmp/invoices"
printf 'approved test attachment' > "$tmp/invoices/invoice.pdf"
printf 'fixture outside the staging directory' > "$tmp/host-only.pdf"
ln -s ../host-only.pdf "$tmp/invoices/outside.pdf"
cat > "$tmp/tls.conf" <<'CONFIG'
[req]
distinguished_name = dn
x509_extensions = extensions
prompt = no
[dn]
CN = menhir-api.coverflex.com
[extensions]
subjectAltName = DNS:menhir-api.coverflex.com
basicConstraints = critical,CA:TRUE
CONFIG
openssl req -x509 -newkey rsa:2048 -nodes -days 1 -config "$tmp/tls.conf" \
  -keyout "$tmp/tls/key.pem" -out "$tmp/tls/cert.pem" </dev/null >/dev/null 2>&1
chmod 644 "$tmp/tls/key.pem" "$tmp/tls/cert.pem"
cp "$tmp/tls/cert.pem" "$tmp/ca/cert.pem"

docker volume create "$relay" >/dev/null
docker volume create "$state" >/dev/null
# The fixture gateway has no network either. Its approved destination is a local TLS fixture.
gateway=$(docker run -d "${sandbox_flags[@]}" --network none \
  --mount "type=volume,src=$relay,dst=/run/coverflex-relay" \
  --mount "type=bind,src=$tmp/tls,dst=/fixture-tls,readonly" "$image_id" node --input-type=module -e '
    import { readFileSync } from "node:fs";
    import { createServer } from "node:https";
    import { connect } from "node:net";
    import { createCoverflexGateway } from "./dist/api/gateway.js";
    const api = createServer({
      key: readFileSync("/fixture-tls/key.pem"),
      cert: readFileSync("/fixture-tls/cert.pem"),
    }, (_req, res) => res.writeHead(200, {"Content-Type": "application/json"}).end("{\"fixture\":true}"));
    api.listen(0, "127.0.0.1", () => {
      process.umask(0o077);
      createCoverflexGateway(() => connect(api.address().port, "127.0.0.1")).listen("/run/coverflex-relay/proxy.sock");
    });
  ')
for ((i=0; i<50; i++)); do
  if docker exec "$gateway" test -S /run/coverflex-relay/proxy.sock; then break; fi
  sleep 0.1
done
if ((i == 50)); then printf 'Fixture gateway did not start.\n' >&2; exit 1; fi

configure_worker "$relay" "$state"
docker run --rm "${sandbox_flags[@]}" "${worker_args[@]}" \
  --mount "type=bind,src=$tmp/invoices,dst=/uploads,readonly" \
  --mount "type=bind,src=$tmp/ca,dst=/fixture-ca,readonly" \
  --env COVERFLEX_UPLOAD_DIR=/uploads --env NODE_EXTRA_CA_CERTS=/fixture-ca/cert.pem \
  "$image_id" node --input-type=module -e '
    import assert from "node:assert/strict";
    import { promises as fs } from "node:fs";
    import { networkInterfaces } from "node:os";
    import { coverflexDispatcher } from "./dist/api/gateway.js";
    import { loadFile } from "./dist/write/files.js";
    assert.notEqual(process.getuid(), 0);
    const status = await fs.readFile("/proc/self/status", "utf8");
    assert.match(status, /^CapEff:\s+0+$/m);
    assert.match(status, /^NoNewPrivs:\s+1$/m);
    assert.ok(Object.values(networkInterfaces()).flat().every(({ internal }) => internal));
    await fs.writeFile("/state/fixture-tokens.json", "fixture", { mode: 0o600 });
    await assert.rejects(() => fs.writeFile("/app/package.json", "bad"), { code: "EROFS" });
    await assert.rejects(() => fs.writeFile("/uploads/invoice.pdf", "bad"), { code: "EROFS" });
    await assert.rejects(() => fs.readFile("/host-only.pdf"), { code: "ENOENT" });
    await assert.rejects(() => fs.stat("/var/run/docker.sock"), { code: "ENOENT" });
    assert.equal((await loadFile({ path: "invoice.pdf" }, "invoice")).data.toString(), "approved test attachment");
    await assert.rejects(() => loadFile({ path: "../host-only.pdf" }, "invoice"), /inside COVERFLEX_UPLOAD_DIR/);
    await assert.rejects(() => loadFile({ path: "outside.pdf" }, "invoice"), /Symbolic links/);
    await assert.rejects(() => fetch("http://192.0.2.1", { signal: AbortSignal.timeout(2_000) }));
    const dispatcher = coverflexDispatcher(process.env.COVERFLEX_PROXY_SOCKET);
    try {
      const request = (url) => fetch(url, { dispatcher, signal: AbortSignal.timeout(2_000) });
      assert.deepEqual(await (await request("https://menhir-api.coverflex.com/api/pockets")).json(), { fixture: true });
      await assert.rejects(() => request("https://unapproved.example.invalid"));
      await assert.rejects(() => request("https://menhir-api.coverflex.com:444"));
    } finally {
      await dispatcher.destroy();
    }
    console.log("Sandbox verified: files, privileges, direct network denial, and HTTPS relay policy.");
  '

docker run --rm "${sandbox_flags[@]}" "${worker_args[@]}" "$image_id" node --input-type=module -e '
  import assert from "node:assert/strict";
  import { coverflexDispatcher } from "./dist/api/gateway.js";
  const dispatcher = coverflexDispatcher(process.env.COVERFLEX_PROXY_SOCKET);
  try {
    await assert.rejects(
      () => fetch("https://menhir-api.coverflex.com", { dispatcher, signal: AbortSignal.timeout(2_000) }),
      (error) => ["DEPTH_ZERO_SELF_SIGNED_CERT", "SELF_SIGNED_CERT_IN_CHAIN"].includes(error.cause?.code)
    );
  } finally {
    await dispatcher.destroy();
  }
  console.log("Sandbox rejects an untrusted upstream certificate.");
'

node sandbox/test-stdio.mjs "$image_id" "$relay" "$state"
