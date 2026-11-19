# Coverflex MCP server

TypeScript [MCP](https://modelcontextprotocol.io) server for the Coverflex employee API (`https://menhir-api.coverflex.com/api`). Read tools are on by default. Write tools stay off until you set `COVERFLEX_ENABLE_WRITES=true`.

Paths come from the Coverflex web bundle inventory in `docs/source/`. `COVERAGE.md` is generated from that inventory. Nothing in this server was checked against the live API.

## Run

Node.js 20 or newer.

```bash
npm install
npm test
npm run build
```

```json
{
  "mcpServers": {
    "coverflex": {
      "command": "node",
      "args": ["/absolute/path/to/dist/index.js"],
      "env": {
        "COVERFLEX_EMAIL": "you@example.com",
        "COVERFLEX_PASSWORD": "your-password",
        "COVERFLEX_TOKEN_FILE": "/absolute/path/.coverflex-tokens.json",
        "COVERFLEX_ENABLE_WRITES": "false"
      }
    }
  }
}
```

The token file is written with mode `0600`. Login is `POST /employee/sessions`. A 202 means an SMS or email code is required: call `coverflex_submit_otp` with `{ "otp": "123456" }`. After that, `POST /employee/sessions/trust-user-agent` stores a user-agent token for later logins.

## Reads

Read tools are named `coverflex_get_<path>` and call the GET (or still-unconfirmed `?`) row from the source table. Germany and Italy endpoints say so in the description. Card PIN and PAN/CVV reads are not registered.

## Writes

Set `COVERFLEX_ENABLE_WRITES=true` to register write tools. Without that variable, write tools are absent from `tools/list`.

Every write tool has `readOnlyHint: false`. Deletes, cancels, opt-outs, and card lock are marked destructive. Money-moving tools (orders, cashouts, donations, investment top-ups, Apple Store purchases, EWA requests, credit withdrawals, pension contributions, welfare fringe top-up) start their description with a warning.

`confirm` must be `true` or the tool returns a dry-run preview of the method, path, fields, and file names. It does not send the request.

Bodies marked **derived** are validated with zod from the bundle's request builder. **derived_partial** and **unverified** bodies are passed through as a `body` object and the description says the shape is partial or unverified.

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

`coverflex_sca_submit_otp` is registered even when writes are disabled, because a read such as transaction history can require SCA.

## Reimbursement

`coverflex_submit_reimbursement` runs the bundle's two-step flow.

1. `POST /employee/orders/reimbursements/:category/files` as multipart. The only field is `files[]`, repeated once per invoice. The response is `{ "order_id" }`.
2. `PUT /employee/orders/reimbursements/:category/:order_id` as multipart, with header `Idempotency-Key` (uuid v4). Fields: `id`, `amount[amount]` (integer cents), `amount[currency]=EUR`, `purchased_at` (`yyyy-MM-dd`, not in the future), and optional `description`, `vat_amount[amount]`, `vat_amount[currency]`, `invoice_number`, `fiscal_year`, `beneficiary_person_id`, `education_level`, `budget_employee_id`, `reimbursable_item_id` (only for `retirement-investment`), `custom_fields[][<field_id>]`, `confirm_reimbursement_creation`, and `support_files[]`.

`:category` is the benefit slug from `GET /employee/benefits` (`health-wellbeing`, `it-education`, …), not a product slug.

Pass invoice files as `{ "path": "/path/to/invoice.pdf" }` or `{ "base64": "...", "filename": "invoice.pdf" }`. `amount_euros` is converted to cents (`10.50` becomes `1050`). The tool checks that the date is not in the future, the amount is positive, and each file exists and is a pdf, jpeg, png, heic, or webp of at most 10MB.

If the PUT returns 409 and `errors.status` includes `pending_orders`, the tool stops and tells you. Call it again with the same `order_id` and `confirm_reimbursement_creation: true`. That flag is never set on its own.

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

- `POST /employee/cards/:id/sensitive-details` and `POST /employee/cards/:id/sensitive-pin` (PAN, CVV, PIN)
- `POST /employee/card/:cardId/pin` and the unused PIN one-time-token / legacy PIN-set paths
- `POST /employee/payments/methods/setup` and `POST /employee/payments/methods/:paymentMethodId/payment-request` (Stripe.js in the browser)
- `/candidate/*` (pre-hire offer flow)
- `/employee/sca/send-otp` (unused; resend by repeating the original request)

`DELETE /employee/payments/methods/:id` and card lock, unlock, activate, and PIN-SMS request are available. Card lock is marked destructive.

## Tests

```bash
npm test
npm run typecheck
npm run lint
```

HTTP is mocked with MSW. The suite covers login and refresh, the reimbursement multipart sequence, SCA challenge then OTP then replay, dry-run versus confirm, and a check that every non-GET source row is a tool or an exclusion.
