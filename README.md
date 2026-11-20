# Coverflex MCP server

TypeScript [MCP](https://modelcontextprotocol.io) server for the Coverflex employee API (`https://menhir-api.coverflex.com/api`). It enables verified read tools for the configured market by default. Writes require an enabled write group and interactive approval.

Paths come from the Coverflex web bundle inventory in `docs/source/`. `COVERAGE.md` describes the full inventory. A historical test against a PT employee account returned 58 of 116 read endpoints. `FINAL_REPORT.md` records that run, and `docs/tool-verifications.json` records the tools for which the repository has individual evidence.

## Run

Use Node 22.12+ or 24 LTS for development. For macOS with production credentials, use the local Docker sandbox in read-only mode.

```bash
npm ci
docker build -f sandbox/Dockerfile -t coverflex-mcp:local \
  --build-arg COVERFLEX_BUILD_REVISION="$(git rev-parse HEAD)" .
```

In macOS Keychain Access, create a password item named `coverflex-mcp` whose account is your Coverflex email. Use that same email in the MCP configuration. The launcher checks that the image revision matches the clean checkout before reading the password from Keychain. It sends the password over a private stdin prelude before forwarding MCP messages.

```json
{
  "mcpServers": {
    "coverflex": {
      "command": "/bin/bash",
      "args": ["/absolute/path/to/sandbox/run-mac.sh"],
      "env": {
        "COVERFLEX_EMAIL": "you@example.com"
      }
    }
  }
}
```

The worker runs without privileges or a network interface other than loopback. It connects over a Unix socket to a relay limited to `menhir-api.coverflex.com:443`. TLS is verified by the worker. Neither container publishes a port. The worker's filesystem is read-only apart from its own Docker session volume. Docker logging is disabled for those containers. The Docker daemon and the reviewed application image are trusted. The application enforces read-only requests at the API boundary, so use production credentials only with a reviewed image.

The token file is written with mode `0600` and is bound to the configured email and API URL. The launcher uses a separate Docker volume per account. For development with fixtures, build with `npm run build` and launch `node dist/index.js` or use the automated stdio test.

`COVERFLEX_MARKET` defaults to `PT`. Set `COVERFLEX_ENABLE_EXPERIMENTAL=true` to discover and call tools without recorded verification for that market. Call `coverflex_tool_catalog` with an optional `market` to see each tool's verification date, availability and any disabled reason. OTP and catalog tools are available in every market.

## First login

Login is `POST /employee/sessions`. A 201 returns `{ "token", "refresh_token" }`. A 202 returns `{ "otp_channel": "sms", "phone_last_digits": "000" }` and the tool result stops there:

```json
{
  "ok": false,
  "otp_required": true,
  "otp_channel": "sms",
  "phone_last_digits": "000",
  "error": "OTP is required via sms (phone ending 000). Call coverflex_submit_otp with {otp}."
}
```

Call `coverflex_submit_otp` with `{ "otp": "123456" }`. It sends immediately: there is no confirm flag and no dry-run. That posts `{ "email", "password", "otp" }` directly. It does not start another login, so it does not send a second SMS. The SMS can arrive late, and the code expires. Each new login request invalidates the previous code, so do not retry the original tool while you are waiting for the SMS. This process sends at most one login that can trigger an SMS. A trusted-device login that returns 201 does not count.

In the read-only profile, a successful OTP opens a session and leaves device trust disabled. Where device trust is explicitly enabled, the 201 body of `POST /employee/sessions/trust-user-agent` provides the device token for subsequent logins.

## Session lifetime

The access token is a JWT and lasts about 30 minutes. The refresh token lasts about 7 days and rotates on every renew. `user_agent_token` lasts about 90 days and is kept across renews.

`POST /employee/sessions/renew` sends `Authorization: Bearer <refresh_token>` and no body. Live response is **200** `{"data":{"access_token","refresh_token"}}`. The client accepts any 2xx and also a top-level `token` / `refresh_token`. It renews on its own when the access token's `exp` is within 60 seconds.

If renew fails, the client logs in with `{email, password, user_agent_token}`. That is silent when it returns 201. Only a 202 is reported as `otp_required`, and that is the response that sends an SMS. A 401 from one endpoint, including `/employee/charges`, does not mark the whole session expired: the client renews once, retries, and if that retry is still 401 it returns that endpoint's error.

## Errors and query strings

Failures include a stable `code` and a local `request_id`. Common codes are `INVALID_INPUT`, `LOGIN_OTP_REQUIRED`, `SESSION_EXPIRED`, `ACCESS_DENIED`, `API_ERROR`, `TIMEOUT`, `NETWORK_ERROR`, and `WRITE_OUTCOME_UNKNOWN`. Tool logs on stderr contain the request ID, tool name, outcome code and duration. They omit arguments, upstream response bodies, credentials and invoice data.

The default HTTP deadline is 15 seconds, including reading the response body. Configure it with `COVERFLEX_REQUEST_TIMEOUT_MS`. The HTTP client rejects redirects. A disconnected or timed-out write, a 408, or a server error can leave its outcome unknown. Check the record before retrying. The error returns the order ID and idempotency key when available. The MCP never automatically repeats uncertain writes.

Login, device trust, and SCA verification return an error status without the upstream body to keep credentials out of tool results.

Every GET tool accepts an optional `query` object of strings, numbers, and booleans. Filter keys are literal, for example `{ "filters[name]": "pharmacy", "page": 1 }`. Descriptions name the query keys the bundle uses. `coverflex_get_employee_welfare_allocations_count` takes `status` as its own argument. The parameter is required. The known value is `pending_invoice` (what the web app sends). Other statuses are not documented and are passed through. `/v2/employee/cms/query` needs `query` (GROQ), `actor`, `language` (for example `pt-PT`), and `market` (for example `pt`). A live call with those four parameters succeeds.

`coverflex_list_reimbursements` lists reimbursement movements. There is no reimbursement collection endpoint, so it calls `GET /employee/movements?filters[subcategory_in][]=reimbursement` with `page` (default 1) and `per_page` (default 25). Each row is a transfer. `movement_status` is that transfer (often `on_hold`) and does not follow the reimbursement order: an order can be `cancelled` while the movement stays `on_hold`. The movement `description` looks like `<MOVEMENT_REF> TRANSFER FOR ORDER <UUID>`. The tool lowercases the UUID into `order_id` and keeps the CVFX code as `movement_reference`. `status` stays equal to `movement_status` until the order status is known.

`include_order_details` defaults to true. The tool then calls `GET /employee/orders/reimbursements/:category/:order_id` (the movement's `category`), about 4 requests at a time. `status` becomes the order status when that call succeeds. The row also gains `order_status`, `order_reference` (the order `reference`, for example `7N6V76Y8460M`), and `purchased_at` and `description` from the order when those fields are present. One failed order fetch keeps the row, sets `order_status` to null, and adds `order_error`. It does not fail the list.

Coverflex returns no `invoice_number`, so duplicate checks should use amount, date, and description. Optional filters apply to the current page after that enrichment: `order_status` (one status or an array), `amount_euros` (exact euros, compared as integer cents), and `reference` (exact, case-insensitive match on `movement_reference` or `order_reference`). Apple orders and v2 requests have no list endpoint, only `GET /employee/marketplace/apple/orders/:orderId` and `GET /v2/employee/requests/:id`.

`/employee/compensation` and `/employee/flexible-benefits/rollover` returned 400 in live test. No extra query parameter is documented for either. `/employee/card/apple-wallet-extension-token` stays mobile-only (400, device parameters).

## Reads

Read tools are named `coverflex_get_<path>` and call the GET (or still-unconfirmed `?`) row from the source table. Germany and Italy endpoints say so in the description. Card PIN and PAN/CVV reads are not registered.

## Writes

The production launcher enforces read-only mode. In simulated validation or an explicitly approved write environment, set `COVERFLEX_ENABLE_WRITES=true` and select the comma-separated groups in `COVERFLEX_WRITE_GROUPS`: `reimbursements`, `finance`, `account`, and `benefits`. An empty selection enables no business writes. Experimental writes also require the experimental flag.

Every write tool has `readOnlyHint: false`. Deletes, cancels, opt-outs, and card lock are marked destructive. Money-moving tools (orders, cashouts, donations, investment top-ups, Apple Store purchases, EWA requests, credit withdrawals, pension contributions, welfare fringe top-up) start their description with a warning.

Omit `confirm` or pass `false` for a dry run. Pass `confirm: true` to request interactive approval. The trusted MCP client must support form elicitation and present the exact request for human review. Approval applies only to that request, including its amount, recipient, and attachments. A different request needs fresh approval. A declined, cancelled, or unsupported approval prevents the write. A new reimbursement asks for approval at both upload and submission. Run writes only through an MCP client whose approval UI you trust.

Bodies marked **derived** are validated with zod from the bundle's request builder. **derived_partial** and **unverified** bodies are passed through as a `body` object and the description says the shape is partial or unverified.

For form submissions, use `body` for a JSON object without attachments. For multipart submissions, pass the JSON-encoded object in `fields.payload` and the attachments in `files`. Tool input schemas are enforced before network access. Movements and reimbursement list pagination accepts positive integers, with a page size of at most 100.

## SCA

Any authenticated call can return 401 with `WWW-Authenticate` containing `SCA`, or 429 with `otp_channel` when a code is already waiting. The tool result looks like:

```json
{
  "sca_required": true,
  "action": "reimbursement",
  "operation_id": "op_123",
  "otp_channel": "sms",
  "send_to": "**99"
}
```

`action` is the `claim=` value from the header. The original request is kept in memory for 10 minutes. Submit the code with:

```json
{ "otp": "123456", "operation_id": "op_123" }
```

That calls `POST /employee/sca/authenticate` with `{ "action", "otp", "operation_id" }` and replays the original request with `x-coverflex-sca-token: Bearer <token>`. The web app does not call `/employee/sca/send-otp`. To ask for a new code, repeat the original tool call.

If Coverflex reports a pending code that the server cannot match to the original request, wait for it to expire before retrying. A write's SCA token is used only to replay the saved request.

`coverflex_sca_submit_otp` is registered even when writes are disabled, because a read such as transaction history can require SCA. It sends immediately: there is no confirm flag and no dry-run.

## Reimbursement

`coverflex_submit_reimbursement` runs the bundle's two-step flow.

1. `POST /employee/orders/reimbursements/:category/files` as multipart. The only field is `files[]`, repeated once per invoice. The response is `{ "order_id" }`.
2. `PUT /employee/orders/reimbursements/:category/:order_id` as multipart, with header `Idempotency-Key` (uuid v4). This is the step that stores the invoice number and the VAT. Fields: `id`, `amount[amount]` (integer cents), `amount[currency]=EUR`, `purchased_at` (`yyyy-MM-dd`, not in the future), and optional `description`, `vat_amount[amount]` (integer cents), `vat_amount[currency]=EUR`, `invoice_number` (top-level string), `fiscal_year`, `beneficiary_person_id`, `education_level`, `budget_employee_id`, `reimbursable_item_id` (only for `retirement-investment`), `custom_fields[][<field_id>]`, `confirm_reimbursement_creation`, and `support_files[]`.

`vat_euros` is not a form field. `1.23` is sent as `vat_amount[amount]=123` and `vat_amount[currency]=EUR`, the same Money shape as the amount. `invoice_number` is sent as the top-level field of that name. `INV-0001` is sent with the hyphens. Neither value is attached to the `files[]` upload.

`:category` is the benefit slug from `GET /employee/benefits` (`health-wellbeing`, `it-education`, …), not a product slug.

`education_level` is required only for the slug `it-education`. The PT slugs `education` and `education-training` do not use it.

Invoice numbers may include letters, digits, spaces, `-`, `/`, and `.` (`FT-DRY-1`, `FT 2026/123`, `INV-0001`). A character outside that set does not block the dry-run; the preview comes back with a warning. `confirm: true` will not send it.

Pass invoice files as `{ "path": "invoice.pdf" }` or `{ "base64": "...", "filename": "invoice.pdf" }`. Set `COVERFLEX_UPLOAD_DIR` to a dedicated staging directory before using paths. The launcher mounts it read-only and the tool opens only regular files directly inside it. Symlinks and hard links are rejected. The limit is 10 MiB per file and 20 MiB across at most eight attachments, including support files. `content_type` accepts PDF, JPEG, PNG, HEIC and WebP names or MIME types and defaults to the type inferred from the extension.

The order's `product.rules` (`receipt_tax_number` / `receipt_tax_number_type`, for example `"company"` for technology) says whose NIF the invoice must carry. The web form includes `vat_amount` only when `product.vatReimbursementEnabled`. A successful submit leaves the order at `pending_transfer`. Cancel immediately returns `422` `invalid sub status` while the order is still `pending_transfer`. The cancel tool retries only that 422 for about 10 seconds (500ms, then 1s, 2s, and 4s). The same call succeeds once the order is `pending_approval`, and the status becomes `cancelled`. Any other error is returned on the first response.

If the PUT returns 409 and `errors.status` includes `pending_orders`, the tool stops and tells you. Call it again with the same `order_id` and `confirm_reimbursement_creation: true`. That flag is never set on its own.

When an upload succeeds and the PUT fails or requires SCA, the response includes the draft's `order_id`. Check the order status before retrying if the PUT outcome is uncertain. To retry the PUT or resend its SCA code, supply that ID to skip the upload.

```json
{
  "category": "health-wellbeing",
  "files": [{ "path": "/tmp/invoice.pdf" }],
  "amount_euros": 10.5,
  "purchased_at": "2024-05-01",
  "description": "pharmacy",
  "invoice_number": "FT 2024/1",
  "confirm": true
}
```

Low-level tools are `coverflex_post_employee_orders_reimbursements_category_files`, `coverflex_put_employee_orders_reimbursements_category_id` (`amount_cents`), and `coverflex_post_employee_orders_reimbursements_category_id_cancel` (no body).

Helpers that already exist as reads: `GET /employee/reimbursements/reimbursable-items` and `GET /employee/reimbursements/:category/beneficiaries`.

## Not exposed

- Raw credential endpoints for login, renew, device trust, SCA verification, registration, and SSO. Login and SCA have dedicated OTP tools, while registration and SSO are handled in Coverflex.
- `POST /employee/cards/:id/sensitive-details` and `POST /employee/cards/:id/sensitive-pin` (PAN, CVV, PIN)
- `POST /employee/card/:cardId/pin` and the unused PIN one-time-token / legacy PIN-set paths
- `POST /employee/payments/methods/setup` and `POST /employee/payments/methods/:paymentMethodId/payment-request` (Stripe.js in the browser)
- `/candidate/*` (pre-hire offer flow)
- `/employee/sca/send-otp` (unused; resend by repeating the original request)

`DELETE /employee/payments/methods/:id` and card lock, unlock, activate, and PIN-SMS request are available. Card lock is marked destructive.

## Validation

```bash
npm ci
npm run validate
```

CI runs the build, lint, unit tests, and stdio smoke test on Node 22 and 24. The Node 24 job also audits the lockfile and runs the Docker isolation test. Docker integration uses a local TLS fixture and checks the file mounts, network policy, certificate verification and startup. The stdio smoke test exercises approval, SCA and the full reimbursement lifecycle against a loopback fixture.

Require `commitlint`, `Validation (Node 22)`, and `Validation (Node 24)` on `master`, including for administrators. The private repository needs a GitHub plan with branch protection before this merge requirement can be enforced.

Build the sandbox image from the clean candidate commit as shown above. Use an interactive terminal with `COVERFLEX_EMAIL` set to an authorized PT account for the production check:

```bash
npm run validate:final
```

This runs the automated checks, audit and isolation test before the live stage. Use `npm run validate:live` to rerun just the live stage. The sandbox prompts for the password and OTPs without echo, uses an isolated temporary session, checks login and refresh, and reads balances, movements, and reimbursements. It exercises SCA if Coverflex challenges the read. The reimbursement preview uses a synthetic attachment. Business writes and device trust are blocked. The launcher exports only sanitized outcomes and the Git revision under `validation-reports/`. A check that could not be exercised is reported separately and leaves the run incomplete.

If a session may be compromised, stop the launcher, revoke the affected session through Coverflex or its support channel, and review diagnostics by request ID without copying credentials or attachments. Update the Keychain item if the password changed. After remediation, set `COVERFLEX_SESSION_SLOT` in the MCP configuration to a new label such as `recovery-1` and restart from a reviewed image. A new label opens a fresh read-only session without reusing or deleting the previous account's cached tokens. Keep that label on subsequent launches. Check the order status in Coverflex before retrying any write with an uncertain outcome.

## Commits

Commit messages follow [Conventional Commits](https://www.conventionalcommits.org) (`feat:`, `fix:`, `docs:`, `chore:`, `refactor:`, `test:`, ...). `npm install` sets up a husky `commit-msg` hook that runs commitlint, and the `commitlint` GitHub workflow checks every push to `master` and every pull request.
