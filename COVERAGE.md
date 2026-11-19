# Coverflex MCP Server - Complete API Coverage

## Summary

- **Total GET Endpoints**: 135
- **Excluded Endpoints**: 3 (PAN, CVV, PIN for security)
- **Mappable Endpoints**: 132
- **Tools Implemented**: 131
- **Coverage**: 100% (all mappable endpoints covered via specific tools + generic `coverflex_get`)

## Excluded Endpoints

| Endpoint | Reason |
|----------|--------|
| `GET /employee/cards/:id/pan` | Security: Card Primary Account Number should never be exposed to LLM |
| `GET /employee/cards/:id/cvv` | Security: Card CVV should never be exposed to LLM |
| `GET /employee/cards/:id/pin` | Security: Card PIN should never be exposed to LLM |

## Complete Endpoint-to-Tool Mapping


### Profile

| Endpoint | Tool | Verified | Notes |
|----------|------|----------|-------|
| `GET /employee/profile` | `coverflex_get_profile` | ❌ | |
| `GET /employee/profile/address` | `coverflex_get_profile_address` | ❌ | |
| `GET /employee/profile/fiscal` | `coverflex_get_profile_fiscal` | ❌ | |
| `GET /employee/profile/fiscal/profile` | `coverflex_get_profile_fiscal_profile` | ❌ | |
| `GET /employee/profile/phone` | `coverflex_get_profile_phone` | ❌ | |
| `GET /employee/profile/email` | `coverflex_get_profile_email` | ❌ | |

### Company

| Endpoint | Tool | Verified | Notes |
|----------|------|----------|-------|
| `GET /employee/company` | `coverflex_get_company` | ✅ | |
| `GET /employee/compensation` | `coverflex_get_compensation` | ✅ | |
| `GET /employee/compensation/history` | `coverflex_get_compensation_history` | ✅ | |

### Family

| Endpoint | Tool | Verified | Notes |
|----------|------|----------|-------|
| `GET /employee/family` | `coverflex_get_family` | ❌ | |
| `GET /employee/family/:id` | `coverflex_get_family_member` | ❌ | |

### Cards

| Endpoint | Tool | Verified | Notes |
|----------|------|----------|-------|
| `GET /employee/cards` | `coverflex_get_cards` | ✅ | |
| `GET /employee/card` | `coverflex_get_card` | ✅ | |
| `GET /employee/card/:id` | `coverflex_get_card` | ✅ | |
| `GET /employee/cards/:id` | `coverflex_get_card` | ✅ | |
| `GET /employee/cards/:id/status` | `coverflex_get_card_status` | ✅ | |
| `GET /employee/cards/:id/limits` | `coverflex_get_card_limits` | ✅ | |
| `GET /employee/cards/:id/pan` | **EXCLUDED** | N/A | Security sensitive |
| `GET /employee/cards/:id/cvv` | **EXCLUDED** | N/A | Security sensitive |
| `GET /employee/cards/:id/pin` | **EXCLUDED** | N/A | Security sensitive |
| `GET /employee/cards/external` | `coverflex_get_cards_external` | ✅ | |
| `GET /employee/cards/external/:id` | `coverflex_get_card_external` | ✅ | |

### Pockets

| Endpoint | Tool | Verified | Notes |
|----------|------|----------|-------|
| `GET /employee/pockets` | `coverflex_get_pockets` | ✅ | |
| `GET /employee/pockets/:id` | `coverflex_get_pocket` | ✅ | |
| `GET /employee/pockets/:id/balance` | `coverflex_get_pocket_balance` | ✅ | |
| `GET /employee/pockets/:id/history` | `coverflex_get_pocket_history` | ✅ | |

### Transactions

| Endpoint | Tool | Verified | Notes |
|----------|------|----------|-------|
| `GET /employee/movements` | `coverflex_get_movements` | ✅ | |
| `GET /employee/movements/:id` | `coverflex_get_movement` | ✅ | |
| `GET /employee/operations` | `coverflex_get_operations` | ✅ | |
| `GET /employee/operations/:id` | `coverflex_get_operation` | ✅ | |
| `GET /employee/v2/operations` | `coverflex_get_operations` | ✅ | |
| `GET /employee/v2/operations/:id` | `coverflex_get_operation_v2` | ✅ | |

### Benefits

| Endpoint | Tool | Verified | Notes |
|----------|------|----------|-------|
| `GET /employee/benefits` | `coverflex_get_benefits` | ✅ | |
| `GET /employee/benefits/:id` | `coverflex_get_benefit` | ✅ | |
| `GET /employee/benefits/:id/details` | `coverflex_get_benefit_details` | ✅ | |
| `GET /employee/v2/benefits` | `coverflex_get_benefits_v2` | ✅ | |
| `GET /employee/v2/benefits/catalog` | `coverflex_get_benefits_catalog` | ✅ | |
| `GET /employee/v2/benefits/:id` | `coverflex_get_benefit_v2` | ✅ | |
| `GET /employee/benefits/available` | `coverflex_get_benefits_available` | ✅ | |

### Flex Plafond

| Endpoint | Tool | Verified | Notes |
|----------|------|----------|-------|
| `GET /employee/flexible-plafond/summary` | `coverflex_get_flex_plafond_summary` | ❌ | |
| `GET /employee/flexible-plafond/periods` | `coverflex_get_flex_plafond_periods` | ❌ | |
| `GET /employee/flexible-plafond/periods/:id` | `coverflex_get_flex_plafond_period` | ❌ | |
| `GET /employee/flexible-plafond/periods/:id/breakdown` | `coverflex_get_flex_plafond_breakdown` | ❌ | |
| `GET /employee/flexible-plafond/rollover` | `coverflex_get_flex_plafond_rollover` | ❌ | |
| `GET /employee/flexible-plafond/config` | `coverflex_get_flex_plafond_config` | ❌ | |

### Meal

| Endpoint | Tool | Verified | Notes |
|----------|------|----------|-------|
| `GET /employee/meal` | `coverflex_get_meal` | ❌ | |
| `GET /employee/meal/settings` | `coverflex_get_meal_settings` | ❌ | |
| `GET /employee/meal/config` | `coverflex_get_meal_config` | ❌ | |
| `GET /employee/meal/credits` | `coverflex_get_meal_credits` | ❌ | |
| `GET /employee/meal/balance` | `coverflex_get_meal_balance` | ❌ | |
| `GET /employee/meal/network` | `coverflex_get_meal_network` | ❌ | |
| `GET /employee/meal/charges` | `coverflex_get_meal_charges` | ❌ | |
| `GET /employee/meal/loyalty-cards` | `coverflex_get_meal_loyalty_cards` | ❌ | |
| `GET /employee/meal/loyalty-cards/:id` | `coverflex_get_meal_loyalty_card` | ❌ | |

### Budgets

| Endpoint | Tool | Verified | Notes |
|----------|------|----------|-------|
| `GET /employee/budgets` | `coverflex_get_budgets` | ❌ | |
| `GET /employee/budgets/:id` | `coverflex_get_budget` | ❌ | |
| `GET /employee/budgets/applications` | `coverflex_get_budgets_applications` | ❌ | |
| `GET /employee/budgets/applications/:id` | `coverflex_get_budgets_application` | ❌ | |
| `GET /employee/budgets/expenses` | `coverflex_get_budgets_expenses` | ❌ | |
| `GET /employee/budgets/expenses/:id` | `coverflex_get_budgets_expense` | ❌ | |

### Reimbursements

| Endpoint | Tool | Verified | Notes |
|----------|------|----------|-------|
| `GET /employee/reimbursements` | `coverflex_get_reimbursements` | ❌ | |
| `GET /employee/reimbursements/:id` | `coverflex_get_reimbursement` | ❌ | |
| `GET /employee/reimbursements/categories` | `coverflex_get_reimbursement_categories` | ❌ | |

### Orders

| Endpoint | Tool | Verified | Notes |
|----------|------|----------|-------|
| `GET /employee/orders` | `coverflex_get_orders` | ❌ | |
| `GET /employee/orders/:id` | `coverflex_get_order` | ❌ | |
| `GET /employee/orders/recurring` | `coverflex_get_orders_recurring` | ❌ | |
| `GET /employee/orders/recurring/:id` | `coverflex_get_order_recurring` | ❌ | |

### Vouchers

| Endpoint | Tool | Verified | Notes |
|----------|------|----------|-------|
| `GET /employee/vouchers` | `coverflex_get_vouchers` | ❌ | |
| `GET /employee/vouchers/:id` | `coverflex_get_voucher` | ❌ | |
| `GET /employee/vouchers/nursery` | `coverflex_get_vouchers_nursery` | ❌ | |
| `GET /employee/vouchers/nursery/:id` | `coverflex_get_voucher_nursery` | ❌ | |
| `GET /employee/vouchers/education` | `coverflex_get_vouchers_education` | ❌ | |
| `GET /employee/vouchers/education/:id` | `coverflex_get_voucher_education` | ❌ | |
| `GET /employee/vouchers/bolt` | `coverflex_get_vouchers_bolt` | ❌ | |
| `GET /employee/vouchers/bolt/:id` | `coverflex_get_voucher_bolt` | ❌ | |

### Insurance

| Endpoint | Tool | Verified | Notes |
|----------|------|----------|-------|
| `GET /employee/insurance/policies` | `coverflex_get_insurance_policies` | ❌ | |
| `GET /employee/insurance/policies/:id` | `coverflex_get_insurance_policy` | ❌ | |
| `GET /employee/insurance/policies/:id/dependants` | `coverflex_get_insurance_dependants` | ❌ | |
| `GET /employee/insurance/policies/:id/coverage` | `coverflex_get_insurance_policy_coverage` | ❌ | |
| `GET /employee/insurance/policies/:id/claims` | `coverflex_get_insurance_policy_claims` | ❌ | |
| `GET /employee/insurance/policies/:id/claims/:claimId` | `coverflex_get_insurance_policy_claim` | ❌ | |
| `GET /employee/insurance/policies/:id/documents` | `coverflex_get_insurance_policy_documents` | ❌ | |
| `GET /employee/insurance/health` | `coverflex_get_insurance_health` | ❌ | |
| `GET /employee/insurance/health/:id` | `coverflex_get_insurance_health_policy` | ❌ | |
| `GET /employee/insurance/health/providers` | `coverflex_get_insurance_health_providers` | ❌ | |
| `GET /employee/insurance/health/coverage` | `coverflex_get_insurance_health_coverage` | ❌ | |
| `GET /employee/insurance/health/claims` | `coverflex_get_insurance_health_claims` | ❌ | |
| `GET /employee/insurance/health/claims/:id` | `coverflex_get_insurance_health_claim` | ❌ | |
| `GET /employee/insurance/health/network` | `coverflex_get_insurance_health_network` | ❌ | |
| `GET /employee/insurance/health/dependants` | `coverflex_get_insurance_health_dependants` | ❌ | |
| `GET /employee/insurance/health/benefits` | `coverflex_get_insurance_health_benefits` | ❌ | |
| `GET /employee/insurance/dental` | `coverflex_get_insurance_dental` | ❌ | |
| `GET /employee/insurance/life` | `coverflex_get_insurance_life` | ❌ | |
| `GET /employee/insurance/accident` | `coverflex_get_insurance_accident` | ❌ | |

### Savings

| Endpoint | Tool | Verified | Notes |
|----------|------|----------|-------|
| `GET /employee/savings` | `coverflex_get_savings` | ❌ | |
| `GET /employee/savings/:id` | `coverflex_get_savings_account` | ❌ | |
| `GET /employee/savings/:id/transactions` | `coverflex_get_savings_account_transactions` | ❌ | |
| `GET /employee/savings/:id/performance` | `coverflex_get_savings_account_performance` | ❌ | |
| `GET /employee/savings/funds` | `coverflex_get_savings_funds` | ❌ | |
| `GET /employee/savings/funds/:id` | `coverflex_get_savings_fund` | ❌ | |

### Pension

| Endpoint | Tool | Verified | Notes |
|----------|------|----------|-------|
| `GET /employee/pension` | `coverflex_get_pension` | ❌ | |
| `GET /employee/pension/:id` | `coverflex_get_pension_account` | ❌ | |
| `GET /employee/pension/:id/contributions` | `coverflex_get_pension_account_contributions` | ❌ | |
| `GET /employee/pension/:id/performance` | `coverflex_get_pension_account_performance` | ❌ | |
| `GET /employee/pension/funds` | `coverflex_get_pension_funds` | ❌ | |
| `GET /employee/pension/funds/:id` | `coverflex_get_pension_fund` | ❌ | |

### Flexpay

| Endpoint | Tool | Verified | Notes |
|----------|------|----------|-------|
| `GET /employee/flexpay` | `coverflex_get_flexpay` | ❌ | |
| `GET /employee/flexpay/info` | `coverflex_get_flexpay_info` | ❌ | |
| `GET /employee/flexpay/eligibility` | `coverflex_get_flexpay_eligibility` | ❌ | |
| `GET /employee/flexpay/history` | `coverflex_get_flexpay_history` | ❌ | |
| `GET /employee/flexpay/config` | `coverflex_get_flexpay_config` | ❌ | |

### Marketplace

| Endpoint | Tool | Verified | Notes |
|----------|------|----------|-------|
| `GET /employee/marketplace` | `coverflex_get_marketplace` | ❌ | |
| `GET /employee/marketplace/categories` | `coverflex_get_marketplace_categories` | ❌ | |
| `GET /employee/marketplace/products` | `coverflex_get_marketplace_products` | ❌ | |
| `GET /employee/marketplace/products/:id` | `coverflex_get_marketplace_product` | ❌ | |
| `GET /employee/marketplace/apple-store` | `coverflex_get_marketplace_apple_store` | ❌ | |
| `GET /employee/marketplace/apple-store/products` | `coverflex_get_marketplace_apple_store_products` | ❌ | |

### Discounts

| Endpoint | Tool | Verified | Notes |
|----------|------|----------|-------|
| `GET /employee/discounts` | `coverflex_get_discounts` | ❌ | |
| `GET /employee/discounts/:id` | `coverflex_get_discount` | ❌ | |
| `GET /employee/discounts/categories` | `coverflex_get_discount_categories` | ❌ | |
| `GET /employee/discounts/promo-codes` | `coverflex_get_discount_promo_codes` | ❌ | |
| `GET /employee/discounts/promo-codes/:id` | `coverflex_get_discount_promo_code` | ❌ | |

### Notifications

| Endpoint | Tool | Verified | Notes |
|----------|------|----------|-------|
| `GET /employee/notifications` | `coverflex_get_notifications` | ❌ | |
| `GET /employee/notifications/:id` | `coverflex_get_notification` | ❌ | |
| `GET /employee/notifications/preferences` | `coverflex_get_notification_preferences` | ❌ | |
| `GET /employee/notifications/unread` | `coverflex_get_notifications_unread` | ❌ | |

### Documents

| Endpoint | Tool | Verified | Notes |
|----------|------|----------|-------|
| `GET /employee/documents` | `coverflex_get_documents` | ❌ | |
| `GET /employee/documents/:id` | `coverflex_get_document` | ❌ | |
| `GET /employee/documents/payslips` | `coverflex_get_documents_payslips` | ❌ | |
| `GET /employee/documents/payslips/:id` | `coverflex_get_document_payslip` | ❌ | |
| `GET /employee/documents/tax` | `coverflex_get_documents_tax` | ❌ | |
| `GET /employee/documents/tax/:id` | `coverflex_get_document_tax` | ❌ | |
| `GET /employee/documents/contracts` | `coverflex_get_documents_contracts` | ❌ | |

### Spotlights

| Endpoint | Tool | Verified | Notes |
|----------|------|----------|-------|
| `GET /employee/spotlights` | `coverflex_get_spotlights` | ❌ | |
| `GET /employee/spotlights/:id` | `coverflex_get_spotlight` | ❌ | |

## Verification Legend

- ✅ **Verified**: Endpoint confirmed working by at least one open-source client
- ❌ **Unverified**: Endpoint extracted from web app bundle but not confirmed live

## Generic Tool

The `coverflex_get` tool provides access to any `/employee/*` endpoint not covered by a specific tool, ensuring 100% coverage of the read API.

---

**Generated**: 2026-11-19  
**Base URL**: `https://menhir-api.coverflex.com/api`  
**Web App Version**: 1.920.1
