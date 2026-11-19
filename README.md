# Coverflex MCP Server

A TypeScript [Model Context Protocol](https://modelcontextprotocol.io) server for [Coverflex](https://www.coverflex.com/), the Portuguese employee benefits platform. This server provides **read-only** access to the Coverflex employee API, enabling AI assistants to query balances, transactions, benefits, and more.

**Phase 1**: Read-only tools covering the employee-facing API comprehensively.

## Features

- ✅ **Authentication**: Email/password login with OTP support, token refresh, and user-agent trust
- ✅ **45+ Read-Only Tools**: Cards, pockets, movements, operations, benefits, reimbursements, documents, and more
- ✅ **Automatic Token Management**: Persists access/refresh/user-agent tokens securely (0600 permissions)
- ✅ **SCA Detection**: Detects Strong Customer Authentication requirements (phase 1 surfaces errors only)
- ✅ **Comprehensive Coverage**: ~40 verified and unverified employee endpoints mapped
- ✅ **Type-Safe**: Full TypeScript with Zod schemas for tool inputs
- ✅ **Tested**: Vitest unit tests with MSW for HTTP mocking

## API Coverage

### Verified Endpoints
These endpoints are confirmed working by open-source clients:
- `GET /employee/sessions` (auth)
- `GET /employee/card`, `GET /employee/cards` (payment cards)
- `GET /employee/pockets` (benefit balances)
- `GET /employee/movements` (meal card transactions)
- `GET /employee/operations`, `GET /employee/v2/operations` (all transactions)
- `GET /employee/benefits` (benefits list)
- `GET /employee/company` (employer info)
- `GET /employee/compensation` (salary details)
- `GET /employee/family` (dependants)

### Unverified Endpoints
These endpoints have paths extracted from the web app bundle but are not confirmed live. They are marked in tool descriptions as `(UNVERIFIED endpoint)`:
- Card status, individual card details
- Individual pockets, operations, benefits
- Flexible plafond (summary, periods, breakdown)
- Meal settings and network
- Reimbursements (list, details)
- Orders (marketplace)
- Vouchers
- Insurance policies and dependants
- Savings and pension accounts
- FlexPay info
- Marketplace and discounts
- Profile
- Family member details
- Notifications
- Documents

## Installation

### Prerequisites

- Node.js 20+ (required for native fetch)
- npm or pnpm
- Coverflex employee account credentials

### Install

```bash
npm install
npm run build
```

Or install globally:

```bash
npm install -g .
```

## Configuration

### Environment Variables

Set these in your environment or `.env`:

```bash
COVERFLEX_EMAIL=your.email@example.com
COVERFLEX_PASSWORD=your_password
COVERFLEX_TOKEN_FILE=.coverflex-tokens.json  # optional, default shown
```

**Security Notes:**
- Token file is created with `0600` permissions (owner read/write only)
- Never commit credentials or token files to version control
- Consider using a secrets manager for production use
- Access and refresh tokens expire (~30min and ~7 days respectively)
- User-agent tokens last ~90 days and skip SMS OTP

### Claude Desktop

Add to your `claude_desktop_config.json` (macOS: `~/Library/Application Support/Claude/claude_desktop_config.json`):

```json
{
  "mcpServers": {
    "coverflex": {
      "command": "node",
      "args": ["/path/to/coverflex-mcp-server/dist/index.js"],
      "env": {
        "COVERFLEX_EMAIL": "your.email@example.com",
        "COVERFLEX_PASSWORD": "your_password",
        "COVERFLEX_TOKEN_FILE": "/path/to/.coverflex-tokens.json"
      }
    }
  }
}
```

Or if installed globally:

```json
{
  "mcpServers": {
    "coverflex": {
      "command": "coverflex-mcp-server",
      "env": {
        "COVERFLEX_EMAIL": "your.email@example.com",
        "COVERFLEX_PASSWORD": "your_password"
      }
    }
  }
}
```

### Cursor IDE

Add to your Cursor MCP settings (`.cursor/mcp.json` or Cursor Settings > MCP):

```json
{
  "mcpServers": {
    "coverflex": {
      "command": "node",
      "args": ["/path/to/coverflex-mcp-server/dist/index.js"],
      "env": {
        "COVERFLEX_EMAIL": "your.email@example.com",
        "COVERFLEX_PASSWORD": "your_password",
        "COVERFLEX_TOKEN_FILE": "/path/to/.coverflex-tokens.json"
      }
    }
  }
}
```

## Usage

### OTP Flow

If your account requires SMS verification:

1. The initial login will return `otp_required`
2. You'll receive an SMS with a 6-digit code
3. Call the `coverflex_submit_otp` tool with the code:
   ```
   coverflex_submit_otp({ otp: "123456" })
   ```

After successful OTP submission, subsequent logins will use the saved `user_agent_token` and skip SMS verification.

### Example Queries

Ask your AI assistant:

- "What's my current meal card balance?"
- "Show me my last 10 meal transactions"
- "List all my benefits"
- "What's my company name and my compensation details?"
- "Get my pending reimbursements"
- "Show documents from January 2024"

## Tool Reference

### Authentication Tools

| Tool Name | Description |
|-----------|-------------|
| `coverflex_submit_otp` | Submit OTP code after 202 login response |

### Account & Profile

| Tool Name | Endpoint | Status |
|-----------|----------|--------|
| `coverflex_get_profile` | `GET /employee/profile` | Unverified |
| `coverflex_get_company` | `GET /employee/company` | **Verified** |
| `coverflex_get_compensation` | `GET /employee/compensation` | **Verified** |
| `coverflex_get_family` | `GET /employee/family` | **Verified** |
| `coverflex_get_family_member` | `GET /employee/family/:id` | Unverified |

### Cards & Balances

| Tool Name | Endpoint | Status |
|-----------|----------|--------|
| `coverflex_get_cards` | `GET /employee/cards` | **Verified** |
| `coverflex_get_card` | `GET /employee/card/:id` | **Verified** |
| `coverflex_get_card_status` | `GET /employee/cards/:id/status` | Unverified |
| `coverflex_get_pockets` | `GET /employee/pockets` | **Verified** |
| `coverflex_get_pocket` | `GET /employee/pockets/:id` | Unverified |

### Transactions

| Tool Name | Endpoint | Status |
|-----------|----------|--------|
| `coverflex_get_movements` | `GET /employee/movements` | **Verified** |
| `coverflex_get_operations` | `GET /employee/operations` (v1) or `GET /employee/v2/operations` (v2) | **Verified** |
| `coverflex_get_operation` | `GET /employee/operations/:id` | Unverified |

### Benefits

| Tool Name | Endpoint | Status |
|-----------|----------|--------|
| `coverflex_get_benefits` | `GET /employee/benefits` | **Verified** |
| `coverflex_get_benefit` | `GET /employee/benefits/:id` | Unverified |
| `coverflex_get_benefit_details` | `GET /employee/benefits/:id/details` | Unverified |
| `coverflex_get_flex_plafond_summary` | `GET /employee/flexible-plafond/summary` | Unverified |
| `coverflex_get_flex_plafond_periods` | `GET /employee/flexible-plafond/periods` | Unverified |
| `coverflex_get_flex_plafond_breakdown` | `GET /employee/flexible-plafond/periods/:id/breakdown` | Unverified |

### Meal Benefits

| Tool Name | Endpoint | Status |
|-----------|----------|--------|
| `coverflex_get_meal_settings` | `GET /employee/meal/settings` | Unverified |
| `coverflex_get_meal_network` | `GET /employee/meal/network` | Unverified |

### Reimbursements

| Tool Name | Endpoint | Status |
|-----------|----------|--------|
| `coverflex_get_reimbursements` | `GET /employee/reimbursements` | Unverified |
| `coverflex_get_reimbursement` | `GET /employee/reimbursements/:id` | Unverified |

### Orders & Vouchers

| Tool Name | Endpoint | Status |
|-----------|----------|--------|
| `coverflex_get_orders` | `GET /employee/orders` | Unverified |
| `coverflex_get_order` | `GET /employee/orders/:id` | Unverified |
| `coverflex_get_vouchers` | `GET /employee/vouchers` | Unverified |
| `coverflex_get_voucher` | `GET /employee/vouchers/:id` | Unverified |

### Insurance

| Tool Name | Endpoint | Status |
|-----------|----------|--------|
| `coverflex_get_insurance_policies` | `GET /employee/insurance/policies` | Unverified |
| `coverflex_get_insurance_policy` | `GET /employee/insurance/policies/:id` | Unverified |
| `coverflex_get_insurance_dependants` | `GET /employee/insurance/policies/:id/dependants` | Unverified |

### Savings & Pension

| Tool Name | Endpoint | Status |
|-----------|----------|--------|
| `coverflex_get_savings` | `GET /employee/savings` | Unverified |
| `coverflex_get_savings_account` | `GET /employee/savings/:id` | Unverified |
| `coverflex_get_pension` | `GET /employee/pension` | Unverified |
| `coverflex_get_pension_account` | `GET /employee/pension/:id` | Unverified |

### FlexPay

| Tool Name | Endpoint | Status |
|-----------|----------|--------|
| `coverflex_get_flexpay_info` | `GET /employee/flexpay/info` | Unverified |

### Marketplace & Discounts

| Tool Name | Endpoint | Status |
|-----------|----------|--------|
| `coverflex_get_marketplace` | `GET /employee/marketplace` | Unverified |
| `coverflex_get_marketplace_categories` | `GET /employee/marketplace/categories` | Unverified |
| `coverflex_get_discounts` | `GET /employee/discounts` | Unverified |
| `coverflex_get_discount` | `GET /employee/discounts/:id` | Unverified |

### Notifications & Documents

| Tool Name | Endpoint | Status |
|-----------|----------|--------|
| `coverflex_get_notifications` | `GET /employee/notifications` | Unverified |
| `coverflex_get_notification` | `GET /employee/notifications/:id` | Unverified |
| `coverflex_get_documents` | `GET /employee/documents` | Unverified |
| `coverflex_get_document` | `GET /employee/documents/:id` | Unverified |

### Generic

| Tool Name | Description | Status |
|-----------|-------------|--------|
| `coverflex_get` | Generic GET to any `/employee/*` endpoint | All |

## API Details

### Base URL
```
https://menhir-api.coverflex.com/api
```

### Required Headers
- `Authorization: Bearer <token>`
- `Content-Type: application/json`
- `x-coverflex-version: 1.920.1` (web app version)
- `x-coverflex-channel: web`
- `x-coverflex-language: en` (or `pt`)
- `x-coverflex-sca-token: <token>` (optional, for SCA operations)

### Authentication Flow

1. **Login**: `POST /employee/sessions` with `{email, password, user_agent_token?}`
   - 201: Returns `{token, refresh_token}` → authenticated
   - 202: Returns `{otp_channel, phone_last_digits}` → OTP required

2. **OTP**: `POST /employee/sessions` with `{email, password, otp, otp_channel}`
   - 201: Returns `{token, refresh_token}` → authenticated

3. **Trust**: `POST /employee/sessions/trust-user-agent` (after auth)
   - 201: Returns `{user_agent_token}` → save for future logins

4. **Refresh**: `POST /employee/sessions/renew` with refresh token as bearer
   - 201: Returns `{token, refresh_token}` → new access token

5. **Logout**: `DELETE /employee/sessions`

### Token Lifetimes
- Access token: ~30 minutes
- Refresh token: ~7 days
- User-agent token: ~90 days

### Strong Customer Authentication (SCA)

When an endpoint requires SCA, it returns:
- **401** status
- `WWW-Authenticate: SCA claim=...` header
- Body: `{operation_id, otp_channel, send_to}`

**Phase 1 behavior**: SCA-protected operations throw `CoverflexSCARequiredError` and are not supported yet.

## Development

### Build

```bash
npm run build        # Compile TypeScript
npm run dev          # Watch mode
npm run typecheck    # Type checking only
```

### Lint

```bash
npm run lint
```

### Test

```bash
npm test             # Run tests
npm run test:watch   # Watch mode
```

Tests use [Vitest](https://vitest.dev/) with [MSW](https://mswjs.io/) for HTTP mocking. No real API calls are made.

## Security Considerations

1. **Credentials**: Never commit `COVERFLEX_EMAIL`, `COVERFLEX_PASSWORD`, or token files
2. **Token Storage**: The default token file (`.coverflex-tokens.json`) is created with `0600` permissions
3. **PAN/CVV/PIN**: This server **does not** expose card PAN, CVV, or PIN retrieval endpoints
4. **Read-Only**: Phase 1 is strictly read-only; no POST/PUT/DELETE tools (except auth)
5. **SCA**: Phase 1 does not support SCA-protected operations (e.g., transfers, reimbursement submission)
6. **Unverified Endpoints**: Many endpoints are extracted from the web app bundle but not confirmed working

## Roadmap (Phase 2)

- [ ] **Write Tools**: Reimbursement submission with invoice upload
- [ ] **SCA Support**: OTP flow for write operations
- [ ] **Streamable HTTP Transport**: Add HTTP transport alongside stdio
- [ ] **Endpoint Verification**: Test unverified endpoints with real accounts
- [ ] **Enhanced Error Handling**: Better error messages and retry logic
- [ ] **Webhook Support**: Real-time balance/transaction updates

## References

### Official Resources
- [Coverflex Website](https://www.coverflex.com/)
- Employee Portal: https://my.coverflex.com
- Employer Portal: https://people.coverflex.com (out of scope)

### Open-Source Clients
- [tembleking/coverflex-mcp](https://github.com/tembleking/coverflex-mcp) (Go, 7 tools)
- [netsoft-ruidias/ha-custom-component-coverflex](https://github.com/netsoft-ruidias/ha-custom-component-coverflex) (Python, Home Assistant)
- [gmcabrita/coverflex-meal-budget-ios-widget](https://github.com/gmcabrita/coverflex-meal-budget-ios-widget) (Swift, iOS)
- [ilbonte/coverflex-downloader](https://github.com/ilbonte/coverflex-downloader) (Python)
- [frederico-apolonia/coverflex-sure-sync](https://github.com/frederico-apolonia/coverflex-sure-sync) (TypeScript)

## License

MIT

## Contributing

Contributions welcome! Please:
- Add tests for new features
- Keep phase 1 read-only
- Document unverified endpoints clearly
- Follow existing code style

## Disclaimer

This is an **unofficial** client for Coverflex. It is not affiliated with, endorsed by, or supported by Coverflex or DareData Engineering. Use at your own risk. The API is reverse-engineered from the public web app and may change without notice.
