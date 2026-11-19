# Coverflex MCP — write tools

Repository: https://cursor.com/codebase/the-user/tmp-942d18cad2a13de8

No request in this change was sent to the live Coverflex API. Request shapes come from `docs/source/write_spec.json`.

## Counts

| | |
|---|---|
| GET rows in the source table | 127 |
| Read tools | 116 |
| Read exclusions | 11 (9 candidate, 2 PIN paths) |
| Write spec rows | 120 |
| Write tools from the spec | 106 |
| High-level extra tool | `coverflex_submit_reimbursement` |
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

## Needs a live check

- Login and renew status codes and token field names. This server still accepts the earlier open-source shape (`201`, `token`, `refresh_token`). The bundle notes an axios `{data:{access_token, refresh_token}}` wrapper.
- The 10MB upload limit is a local guard, not a bundle value.
- Idempotency keys are sent. They are not regenerated after a non-409 4xx.
- Pending SCA operations expire after 10 minutes. The web app keeps SCA tokens until logout.
- Real category slugs, `pending_orders`, and invoice approval email are outside what the bundle can prove.
