# Coverflex MCP

Repository: https://cursor.com/codebase/the-user/coverflex-mcp-server

## Live test (PT employee)

58 of 116 read tools returned a successful response. The rest of this section is what that pass showed and what the server does about it.

Confirmed shapes:

- `POST /employee/sessions` 201 is `{token, refresh_token}`. 202 is `{otp_channel, phone_last_digits}` (seen as `sms` / `000`). With a saved `user_agent_token`, the same call returns 201 and does not send an SMS.
- `POST /employee/sessions/renew` is `Authorization: Bearer <refresh_token>` and no body. Live response is **200** `{"data":{"access_token","refresh_token"}}`. The refresh token is single-use. The client accepts any 2xx, reads `data.access_token` / `data.refresh_token`, and falls back to top-level `token` / `refresh_token`. `user_agent_token` is kept.
- Access tokens last about 30 minutes (JWT `exp`). Refresh tokens last about 7 days. `user_agent_token` lasts about 90 days. The client renews when `exp` is within 60 seconds, without checking the signature.
- Recovery order: renew, then login with `{email, password, user_agent_token}`. A 201 from that login is silent. A 202 is the one SMS-capable login for the process and is returned as `otp_required`.
- `POST /employee/sessions/trust-user-agent` 201 is `{token, refresh_token, user_agent_token}`. The server saves all three.
- `GET /employee/movements/history` can return 401 SCA with claim `transaction_history` and `otp_channel: sms`. The tool result includes `action`, `otp_channel`, `operation_id`, `send_to`, and `http_status`.
- `GET /employee/operations/:id` wraps `{operation:{...}}`. `GET /v2/employee/operations/:id` is the operation at the top level.
- `GET /employee/:userId` returns `{employee:{...}}`. `userId` is `accounts[].id`, `card.owner_id`, and `pocket.owner_id`.
- Reimbursement order detail is `GET /employee/orders/reimbursements/:category/:id`. `GET /employee/orders/technology/:id` 404s. `GET /employee/orders/:category` 404s for `technology` and works for `retirement-investment`.
- `GET /employee/welfare/allocations/count` requires `status`. The known value is `pending_invoice`. The count tool exposes `status` as its own argument. `GET /v2/employee/cms/query` needs `query` (GROQ), `actor`, `language` (for example `pt-PT`), and `market` (for example `pt`), and that call succeeds.

Auth behavior after the live pass:

- A 202 stops the tool. The result is `otp_required` with the channel and the last digits, and it names `coverflex_submit_otp`.
- `coverflex_submit_otp` posts `{email, password, otp}` even when this process never logged in. It does not call login first, because that would send another SMS and invalidate the code. After 201 it trusts the user agent.
- Automatic login runs at most once per process. A failed refresh reports `session expired, OTP may be required` and does not log in again.
- A 401 that is not SCA renews once and retries. If the retry is still 401, that endpoint's status and body are returned and the session is not marked expired. `/employee/charges` does this with a valid web token: `401 {"error":{"message":"Invalid token"}}`. Its description says it is probably mobile-only or needs another auth.

Tool errors now include the HTTP status and the parsed body. Every GET tool takes an optional `query` object.

Kept, with `unverified: returned 404 in live test (PT account)`:

- `/employee/credits/config/auto-recharge`
- `/employee/salary/ewa/requests`
- `/employee/flexible-benefits/benefits/:slug/summary`

`/employee/compensation` and `/employee/flexible-benefits/rollover` returned 400 on a later pass. No extra query parameter is documented for either, so none was added. `/employee/card/apple-wallet-extension-token` and `/employee/card/time-based-otp` stay mobile-app only (400, device parameters). Germany-specific tools were already labeled.

Live writes on a PT account (after `316127c`): communication-preferences PATCH, card lock, and card unlock succeeded. Reimbursement ran end to end: file upload returned `order_id`, PUT moved the order to `pending_transfer`, and cancel moved it to `cancelled`. The order's `product.rules` (`receipt_tax_number` / `receipt_tax_number_type`, `"company"` for technology) says whose NIF the invoice must carry. File `content_type` accepts short names and MIME types.

A later pass on `d2aba06` showed two reimbursement timing and payload details. `invoice_number` and VAT are PUT fields, not part of the `files[]` upload. `invoice_number` is the top-level string (hyphens kept, so `INV-0001` is sent as that value). `vat_euros` is integer cents in `vat_amount[amount]` with `vat_amount[currency]=EUR` (`1.23` becomes `123`), the same Money shape as `amount`. Cancel while the order is still `pending_transfer` returns `422` `invalid sub status`; the same call works once the order is `pending_approval`. The cancel tool retries only that 422 for about 10 seconds. `education_level` is required only for `it-education`, not for `education` or `education-training`. `coverflex_list_reimbursements` pages `GET /employee/movements?filters[subcategory_in][]=reimbursement`. The movement status (for example `on_hold`) is not the order status; the tool loads `GET /employee/orders/reimbursements/:category/:id` and reports that status. Coverflex returns no `invoice_number`, so duplicate checks use amount, date, and description. Apple orders and v2 requests have no list endpoint.

Write request shapes still come from `docs/source/write_spec.json`.

## Counts

| | |
|---|---|
| GET rows in the source table | 127 |
| Read tools | 116 |
| Read exclusions | 11 (9 candidate, 2 PIN paths) |
| Write spec rows | 120 |
| Write tools from the spec | 106 |
| High-level extra tools | `coverflex_submit_reimbursement`, `coverflex_list_reimbursements` |
| Write tools when writes are enabled | 107 |
| Excluded spec rows | 14 |
| Derived bodies | 72 |
| Derived-partial passthrough bodies | 7 |
| No body | 25 |
| Unverified passthrough bodies | 2 |

Candidate POST paths are not in the 120-row spec. They are excluded as pre-hire and listed at the bottom of `COVERAGE.md`.

## Excluded

- Card secrets: sensitive card details, sensitive PIN, PIN set, and the unused PIN paths
- Stripe: payment-method setup and payment-request
- Unknown method or unused constants, including `/employee/sca/send-otp`
- All `/candidate/*` writes

## Still unchecked on the live API

- Writes, including the reimbursement multipart flow, `pending_orders`, and the approval email.
- The 10MB upload limit is a local guard, not a bundle value.
- Idempotency keys are sent. They are not regenerated after a non-409 4xx.
- Pending SCA operations expire after 10 minutes. The web app keeps SCA tokens until logout.
- The other 58 read tools that did not succeed in the PT pass, beyond the four 404s and two mobile-only calls called out above. Many of those are Germany, Italy, or empty-account paths.
