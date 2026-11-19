# Coverflex MCP Server - API Coverage

This document provides a detailed mapping of all implemented MCP tools to their corresponding Coverflex API endpoints, along with verification status.

## Summary Statistics

- **Total Tools Implemented**: 46
- **Total Unique Endpoints Covered**: ~40
- **Verified Endpoints**: 12 (confirmed by open-source clients)
- **Unverified Endpoints**: ~28 (extracted from web app bundle, not confirmed live)
- **Coverage Level**: Comprehensive read-only access to employee API

## Tool-to-Endpoint Mapping

### Authentication & Session Management

| Tool Name | Method | Endpoint | Verified |
|-----------|--------|----------|----------|
| `coverflex_submit_otp` | POST | `/employee/sessions` | ✅ Yes |
| (internal) login | POST | `/employee/sessions` | ✅ Yes |
| (internal) trust_user_agent | POST | `/employee/sessions/trust-user-agent` | ✅ Yes |
| (internal) refresh_token | POST | `/employee/sessions/renew` | ✅ Yes |

### Profile & Company Information

| Tool Name | Method | Endpoint | Verified |
|-----------|--------|----------|----------|
| `coverflex_get_profile` | GET | `/employee/profile` | ❌ No |
| `coverflex_get_company` | GET | `/employee/company` | ✅ Yes |
| `coverflex_get_compensation` | GET | `/employee/compensation` | ✅ Yes |
| `coverflex_get_family` | GET | `/employee/family` | ✅ Yes |
| `coverflex_get_family_member` | GET | `/employee/family/:id` | ❌ No |

### Payment Cards

| Tool Name | Method | Endpoint | Verified |
|-----------|--------|----------|----------|
| `coverflex_get_cards` | GET | `/employee/cards` | ✅ Yes |
| `coverflex_get_card` | GET | `/employee/card/:id` | ✅ Yes |
| `coverflex_get_card_status` | GET | `/employee/cards/:id/status` | ❌ No |

**Note**: This server explicitly excludes card PAN, CVV, and PIN retrieval endpoints for security.

### Benefit Pockets & Balances

| Tool Name | Method | Endpoint | Verified |
|-----------|--------|----------|----------|
| `coverflex_get_pockets` | GET | `/employee/pockets` | ✅ Yes |
| `coverflex_get_pocket` | GET | `/employee/pockets/:id` | ❌ No |

### Transactions & Movements

| Tool Name | Method | Endpoint | Verified |
|-----------|--------|----------|----------|
| `coverflex_get_movements` | GET | `/employee/movements` | ✅ Yes |
| `coverflex_get_operations` | GET | `/employee/operations` (v1) | ✅ Yes |
| `coverflex_get_operations` | GET | `/employee/v2/operations` (v2) | ✅ Yes |
| `coverflex_get_operation` | GET | `/employee/operations/:id` | ❌ No |

**Filters Supported**: `from_date`, `to_date`, `pocket_id`, `limit`, `offset`

### Benefits Management

| Tool Name | Method | Endpoint | Verified |
|-----------|--------|----------|----------|
| `coverflex_get_benefits` | GET | `/employee/benefits` | ✅ Yes |
| `coverflex_get_benefit` | GET | `/employee/benefits/:id` | ❌ No |
| `coverflex_get_benefit_details` | GET | `/employee/benefits/:id/details` | ❌ No |

### Flexible Benefits Plafond

| Tool Name | Method | Endpoint | Verified |
|-----------|--------|----------|----------|
| `coverflex_get_flex_plafond_summary` | GET | `/employee/flexible-plafond/summary` | ❌ No |
| `coverflex_get_flex_plafond_periods` | GET | `/employee/flexible-plafond/periods` | ❌ No |
| `coverflex_get_flex_plafond_breakdown` | GET | `/employee/flexible-plafond/periods/:id/breakdown` | ❌ No |

### Meal Benefits

| Tool Name | Method | Endpoint | Verified |
|-----------|--------|----------|----------|
| `coverflex_get_meal_settings` | GET | `/employee/meal/settings` | ❌ No |
| `coverflex_get_meal_network` | GET | `/employee/meal/network` | ❌ No |

### Reimbursements

| Tool Name | Method | Endpoint | Verified |
|-----------|--------|----------|----------|
| `coverflex_get_reimbursements` | GET | `/employee/reimbursements` | ❌ No |
| `coverflex_get_reimbursement` | GET | `/employee/reimbursements/:id` | ❌ No |

**Filters Supported**: `status`, `limit`, `offset`

**Note**: Reimbursement submission (POST with invoice upload) is planned for Phase 2.

### Marketplace & Orders

| Tool Name | Method | Endpoint | Verified |
|-----------|--------|----------|----------|
| `coverflex_get_orders` | GET | `/employee/orders` | ❌ No |
| `coverflex_get_order` | GET | `/employee/orders/:id` | ❌ No |
| `coverflex_get_vouchers` | GET | `/employee/vouchers` | ❌ No |
| `coverflex_get_voucher` | GET | `/employee/vouchers/:id` | ❌ No |

**Filters Supported**: `status`, `limit`, `offset`

### Insurance

| Tool Name | Method | Endpoint | Verified |
|-----------|--------|----------|----------|
| `coverflex_get_insurance_policies` | GET | `/employee/insurance/policies` | ❌ No |
| `coverflex_get_insurance_policy` | GET | `/employee/insurance/policies/:id` | ❌ No |
| `coverflex_get_insurance_dependants` | GET | `/employee/insurance/policies/:id/dependants` | ❌ No |

### Savings & Pension

| Tool Name | Method | Endpoint | Verified |
|-----------|--------|----------|----------|
| `coverflex_get_savings` | GET | `/employee/savings` | ❌ No |
| `coverflex_get_savings_account` | GET | `/employee/savings/:id` | ❌ No |
| `coverflex_get_pension` | GET | `/employee/pension` | ❌ No |
| `coverflex_get_pension_account` | GET | `/employee/pension/:id` | ❌ No |

### FlexPay (Salary Advance)

| Tool Name | Method | Endpoint | Verified |
|-----------|--------|----------|----------|
| `coverflex_get_flexpay_info` | GET | `/employee/flexpay/info` | ❌ No |

### Marketplace & Discounts

| Tool Name | Method | Endpoint | Verified |
|-----------|--------|----------|----------|
| `coverflex_get_marketplace` | GET | `/employee/marketplace` | ❌ No |
| `coverflex_get_marketplace_categories` | GET | `/employee/marketplace/categories` | ❌ No |
| `coverflex_get_discounts` | GET | `/employee/discounts` | ❌ No |
| `coverflex_get_discount` | GET | `/employee/discounts/:id` | ❌ No |

**Filters Supported**: `category`, `limit`, `offset`

### Notifications

| Tool Name | Method | Endpoint | Verified |
|-----------|--------|----------|----------|
| `coverflex_get_notifications` | GET | `/employee/notifications` | ❌ No |
| `coverflex_get_notification` | GET | `/employee/notifications/:id` | ❌ No |

**Filters Supported**: `read` (boolean), `limit`, `offset`

### Documents

| Tool Name | Method | Endpoint | Verified |
|-----------|--------|----------|----------|
| `coverflex_get_documents` | GET | `/employee/documents` | ❌ No |
| `coverflex_get_document` | GET | `/employee/documents/:id` | ❌ No |

**Filters Supported**: `type`, `limit`, `offset`

### Generic Access

| Tool Name | Method | Endpoint | Verified |
|-----------|--------|----------|----------|
| `coverflex_get` | GET | `/employee/*` (any path) | N/A |

**Purpose**: Allows access to any GET endpoint under `/employee/` not covered by specific tools.

## Endpoint Categories by Status

### Verified Endpoints (12)

These endpoints are confirmed working by at least one open-source client:

1. `POST /employee/sessions` (login)
2. `POST /employee/sessions/trust-user-agent`
3. `POST /employee/sessions/renew` (refresh token)
4. `GET /employee/card` (single card, alternate endpoint)
5. `GET /employee/cards` (list cards)
6. `GET /employee/pockets` (list benefit balances)
7. `GET /employee/movements` (meal card transactions)
8. `GET /employee/operations` (all transactions v1)
9. `GET /employee/v2/operations` (all transactions v2)
10. `GET /employee/benefits` (list benefits)
11. `GET /employee/company` (employer info)
12. `GET /employee/compensation` (salary details)
13. `GET /employee/family` (dependants list)

### Unverified Endpoints (~28 unique paths)

These endpoints were extracted from the Coverflex web app JavaScript bundle (v1.920.1) but have not been confirmed live in production:

- Individual resource detail endpoints (card/:id/status, pocket/:id, operation/:id, benefit/:id, etc.)
- Flexible plafond endpoints (summary, periods, breakdown)
- Meal settings and network
- Reimbursements (list and detail)
- Orders and vouchers
- Insurance policies and dependants
- Savings and pension accounts
- FlexPay info
- Marketplace and discounts
- Profile
- Notifications
- Documents

**Confidence Level**: Medium to High. These paths exist in the production web app code, but:
- May require specific account features to be enabled
- May be deprecated or unused
- May have different response schemas than expected
- May be protected by additional auth (e.g., SCA)

## Excluded Endpoints

The following endpoint categories from the research were intentionally excluded:

### Security-Sensitive (Excluded)
- `GET /employee/cards/:id/pan` (card number)
- `GET /employee/cards/:id/cvv` (CVV code)
- `GET /employee/cards/:id/pin` (PIN code)
- Any card activation or PIN setting endpoints

**Rationale**: These should never be exposed to LLM tools.

### Write Operations (Phase 2)
- `POST /employee/reimbursements` (submit reimbursement with invoice upload)
- `POST /employee/sca/*` (SCA authentication flow)
- `PUT /employee/profile` (update profile)
- Any DELETE endpoints

**Rationale**: Phase 1 is read-only. Write operations require SCA support and careful testing.

### Business/Employer Portal (Out of Scope)
- All `/business/*` endpoints (employer-facing API at people.coverflex.com)
- ~150+ employer endpoints discovered

**Rationale**: This server targets employee use cases only.

## API Versioning

The Coverflex API appears to have:

1. **v1 endpoints**: `/employee/operations`, most other paths
2. **v2 endpoints**: `/employee/v2/operations` (enhanced operations API)
3. **No formal versioning**: Most endpoints don't include version in path

**Header Versioning**: The `x-coverflex-version` header (currently `1.920.1`) likely controls feature flags and response schemas, but this is not documented.

## Common Query Parameters

Most list endpoints support:

- `limit`: Maximum number of results (pagination)
- `offset`: Pagination offset
- Date filters: `from_date`, `to_date` (format: `YYYY-MM-DD`)
- Status filters: `status` (varies by endpoint)
- Type filters: `type` (for documents, etc.)

## Response Formats

All endpoints return JSON. Common patterns:

- **List endpoints**: Array of objects
- **Detail endpoints**: Single object
- **Summary endpoints**: Object with aggregated data
- **Error responses**: `{ error: "message" }` with appropriate HTTP status

## Strong Customer Authentication (SCA)

Some write operations require SCA (Strong Customer Authentication):

- Server detects via `WWW-Authenticate: SCA` header
- Response includes `{operation_id, otp_channel, send_to}`
- Requires 2-step flow: send OTP, authenticate with OTP
- **Phase 1 Status**: Detected but not supported (throws `CoverflexSCARequiredError`)

## Testing Coverage

### Unit Tests (26 tests, all passing)

#### Client Tests (11 tests)
- ✅ Login with 201 response
- ✅ Login with 202 OTP required
- ✅ Login failure handling
- ✅ OTP submission after 202
- ✅ OTP submission error (no pending OTP)
- ✅ Trust user agent token saving
- ✅ Token refresh on 401
- ✅ SCA detection and error handling
- ✅ Request headers validation
- ✅ Token persistence to file
- ✅ Token file permissions (0600)

#### API Endpoint Tests (15 tests)
- ✅ Get all cards
- ✅ Get card by ID
- ✅ Get all pockets
- ✅ Get movements with filters
- ✅ Get operations v1
- ✅ Get operations v2 with pocket filter
- ✅ Get all benefits
- ✅ Get benefit details
- ✅ Get profile
- ✅ Get company
- ✅ Get compensation
- ✅ Get reimbursements with status filter
- ✅ Get documents with type filter
- ✅ Generic GET to /employee/* paths
- ✅ Generic GET rejects non-/employee/ paths

### Integration Tests

**Status**: Not implemented (no live API calls in tests).

**Rationale**: Tests use MSW (Mock Service Worker) to avoid hitting the real API. Integration testing would require real credentials and may trigger account limits or notifications.

## References

### Source Attribution

**Endpoint Discovery**: 
- Primary: Reverse-engineered from my.coverflex.com web app JavaScript bundle (v1.920.1)
- Secondary: Analyzed 5 open-source Coverflex clients (see README)

**Verified Endpoints**:
- [tembleking/coverflex-mcp](https://github.com/tembleking/coverflex-mcp) (Go)
- [netsoft-ruidias/ha-custom-component-coverflex](https://github.com/netsoft-ruidias/ha-custom-component-coverflex) (Python)
- [gmcabrita/coverflex-meal-budget-ios-widget](https://github.com/gmcabrita/coverflex-meal-budget-ios-widget) (Swift)
- [ilbonte/coverflex-downloader](https://github.com/ilbonte/coverflex-downloader) (Python)
- [frederico-apolonia/coverflex-sure-sync](https://github.com/frederico-apolonia/coverflex-sure-sync) (TypeScript)

## Phase 2 Roadmap

### Write Operations Priority List

1. **Reimbursements** (most requested)
   - `POST /employee/reimbursements` with invoice upload (multipart/form-data)
   - Requires SCA support

2. **Profile Updates**
   - `PUT /employee/profile` (address, phone, etc.)
   - May require SCA

3. **Family Management**
   - `POST /employee/family` (add dependant)
   - `PUT /employee/family/:id` (update dependant)
   - `DELETE /employee/family/:id` (remove dependant)

4. **SCA Flow**
   - `POST /employee/sca/send-otp`
   - `POST /employee/sca/authenticate`
   - MCP tool to handle SCA challenges

### Endpoint Verification

Goals:
- Test all unverified endpoints with real accounts
- Document actual response schemas
- Identify deprecated or feature-gated endpoints
- Add integration tests (optional, with opt-in)

### Transport Options

- Add Streamable HTTP transport alongside stdio
- Enable HTTP-based MCP server deployment

## Notes for Contributors

1. **Adding New Tools**: 
   - Add endpoint method to `src/api/endpoints.ts`
   - Add Zod schema to `src/tools/schemas.ts`
   - Register tool in `src/index.ts` (ListTools and CallTool handlers)
   - Add tests in `tests/endpoints.test.ts`
   - Update this document

2. **Marking Verification Status**:
   - Use `(VERIFIED endpoint)` in tool description if confirmed by external client
   - Use `(UNVERIFIED endpoint)` if only extracted from web app bundle
   - Update this document's summary table

3. **Security Review**:
   - Never expose PAN, CVV, PIN, or other card security details
   - Read-only tools should never modify state
   - Write tools (Phase 2) must handle SCA properly

4. **Testing**:
   - All new endpoints need MSW mocked tests
   - No live API calls in unit tests
   - Integration tests are opt-in only

---

**Last Updated**: 2026-11-19  
**API Version**: Web app v1.920.1  
**Base URL**: `https://menhir-api.coverflex.com/api`
