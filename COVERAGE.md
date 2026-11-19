# Coverflex MCP Server - Complete API Coverage

## Summary

- **Total GET Endpoints in Source**: 83
- **Excluded (Security)**: 2
- **Mappable Endpoints**: 81
- **Tools Implemented**: 82 (81 endpoint tools + 1 OTP tool)
- **Coverage**: **100%** (all mappable endpoints covered)
- **Verified Endpoints**: 9

## Source

This coverage is derived from:
- **Primary Source**: `docs/source/endpoints_table_2a01.md` (employee endpoint table from Coverflex web app v1.920.1)
- **Parser**: `scripts/parse-endpoints.cjs`
- **Parsed Data**: `docs/parsed-endpoints.json`

Every tool maps to a real endpoint extracted from the source. No endpoints were invented.

## Excluded Endpoints (Security)

| Endpoint | Method | Reason |
|----------|--------|--------|
| `/employee/cards/:id/sensitive-details` | POST | Card PAN/CVV must never be exposed to LLM |
| `/employee/cards/:id/sensitive-pin` | POST | Card PIN must never be exposed to LLM |

## Complete Endpoint-to-Tool Mapping

| Path | Tool | Method | Verified | Category |
|------|------|--------|----------|----------|
| `/employee/:userId` | `coverflex_get_userId` | GET, PATCH | ❌ | Perfil / empresa / família / documentos |
| `/employee/access-restrictions` | `coverflex_get_access_restrictions` | GET | ❌ | Auth / sessão / SCA |
| `/employee/accounts` | `coverflex_get_accounts` | GET | ❌ | Auth / sessão / SCA |
| `/employee/actions` | `coverflex_get_actions` | GET | ❌ | Notificações / spotlights / app |
| `/employee/benefits` | `coverflex_get_benefits` | GET | ✅ | Benefícios / produtos |
| `/employee/benefits/:slug` | `coverflex_get_benefits_slug` | GET | ❌ | Benefícios / produtos |
| `/employee/benefits/:slug/products` | `coverflex_get_benefits_slug_products` | GET | ❌ | Benefícios / produtos |
| `/employee/benefits/opt-in` | `coverflex_get_benefits_opt_in` | GET, PUT | ❌ | Benefícios / produtos |
| `/employee/budgets` | `coverflex_get_budgets` | GET | ❌ | Budgets |
| `/employee/budgets/:budgetEmployeeId/member` | `coverflex_get_budgets_budgetEmployeeId_member` | GET, POST | ❌ | Budgets |
| `/employee/budgets/:budgetId` | `coverflex_get_budgets_budgetId` | GET | ❌ | Budgets |
| `/employee/budgets/:budgetId/application_template` | `coverflex_get_budgets_budgetId_application_template` | GET | ❌ | Budgets |
| `/employee/budgets/:budgetId/applications/:applicationId` | `coverflex_get_budgets_budgetId_applications_applicationId` | GET | ❌ | Budgets |
| `/employee/budgets/:budgetId/budget_employees` | `coverflex_get_budgets_budgetId_budget_employees` | GET | ❌ | Budgets |
| `/employee/budgets/:budgetId/budget_employees/:budgetEmployeeId/expenses/:expenseId` | `coverflex_get_budgets_budgetId_budget_employees_budgetEmployeeId_expenses_expenseId` | GET | ❌ | Budgets |
| `/employee/budgets/applications` | `coverflex_get_budgets_applications` | GET | ❌ | Budgets |
| `/employee/card` | `coverflex_get_card` | DELETE, GET, POST | ✅ | Cartão |
| `/employee/card/3d-secure` | `coverflex_get_card_3d_secure` | GET | ❌ | Cartão |
| `/employee/card/apple-wallet-extension-token` | `coverflex_get_card_apple_wallet_extension_token` | ? | ❌ | Cartão |
| `/employee/card/pin/one-time-token` | `coverflex_get_card_pin_one_time_token` | ? | ❌ | Cartão |
| `/employee/card/pin/set` | `coverflex_get_card_pin_set` | ? | ❌ | Cartão |
| `/employee/card/time-based-otp` | `coverflex_get_card_time_based_otp` | ? | ❌ | Cartão |
| `/employee/cards` | `coverflex_get_cards` | GET | ✅ | Cartão |
| `/employee/cards/:id/sensitive-details` | **EXCLUDED** | POST | N/A | Cartão |
| `/employee/cards/:id/sensitive-pin` | **EXCLUDED** | POST | N/A | Cartão |
| `/employee/charges` | `coverflex_get_charges` | ? | ❌ | Refeição (meal) / créditos / rede |
| `/employee/communication-preferences` | `coverflex_get_communication_preferences` | GET | ❌ | Perfil / empresa / família / documentos |
| `/employee/company` | `coverflex_get_company` | GET | ✅ | Perfil / empresa / família / documentos |
| `/employee/compensation` | `coverflex_get_compensation` | GET | ✅ | Compensação / plafond flex |
| `/employee/compensation/benefits/:category_slug/attributions` | `coverflex_get_compensation_benefits_category_slug_attributions` | GET | ❌ | Compensação / plafond flex |
| `/employee/compensation/benefits/:category_slug/attributions/rollover` | `coverflex_get_compensation_benefits_category_slug_attributions_rollover` | GET, PATCH | ❌ | Compensação / plafond flex |
| `/employee/compensation/periods` | `coverflex_get_compensation_periods` | GET | ❌ | Compensação / plafond flex |
| `/employee/compensation/spending-breakdown` | `coverflex_get_compensation_spending_breakdown` | GET | ❌ | Compensação / plafond flex |
| `/employee/credits` | `coverflex_get_credits` | GET | ❌ | Refeição (meal) / créditos / rede |
| `/employee/credits/config/auto-recharge` | `coverflex_get_credits_config_auto_recharge` | DELETE, GET, PATCH, POST | ❌ | Refeição (meal) / créditos / rede |
| `/employee/discounts` | `coverflex_get_discounts` | GET | ❌ | Descontos |
| `/employee/establishments` | `coverflex_get_establishments` | GET | ❌ | Refeição (meal) / créditos / rede |
| `/employee/establishments/:id` | `coverflex_get_establishments_id` | GET | ❌ | Refeição (meal) / créditos / rede |
| `/employee/family` | `coverflex_get_family` | GET, PATCH, POST | ✅ | Perfil / empresa / família / documentos |
| `/employee/features` | `coverflex_get_features` | GET | ❌ | Notificações / spotlights / app |
| `/employee/flexible-benefits/benefits/:slug/summary` | `coverflex_get_flexible_benefits_benefits_slug_summary` | GET | ❌ | Compensação / plafond flex |
| `/employee/flexible-benefits/rollover` | `coverflex_get_flexible_benefits_rollover` | GET | ❌ | Compensação / plafond flex |
| `/employee/identifications/:documentType` | `coverflex_get_identifications_documentType` | GET | ❌ | Perfil / empresa / família / documentos |
| `/employee/insurance/operations` | `coverflex_get_insurance_operations` | GET | ❌ | Seguros |
| `/employee/insurance/policies/:policy_id/operator` | `coverflex_get_insurance_policies_policy_id_operator` | GET | ❌ | Seguros |
| `/employee/insurances` | `coverflex_get_insurances` | GET | ❌ | Seguros |
| `/employee/insurances/:id` | `coverflex_get_insurances_id` | GET | ❌ | Seguros |
| `/employee/insurances/:id/:familyMemberId` | `coverflex_get_insurances_id_familyMemberId` | GET, PATCH, POST | ❌ | Seguros |
| `/employee/insurances/:id/family_members_not_included` | `coverflex_get_insurances_id_family_members_not_included` | GET | ❌ | Seguros |
| `/employee/insurances/:id/payroll-payments` | `coverflex_get_insurances_id_payroll_payments` | GET | ❌ | Seguros |
| `/employee/insurances/duplicated-family-members` | `coverflex_get_insurances_duplicated_family_members` | GET | ❌ | Seguros |
| `/employee/insurances/opt-in/eligible` | `coverflex_get_insurances_opt_in_eligible` | GET | ❌ | Seguros |
| `/employee/insurances/opt-in/options` | `coverflex_get_insurances_opt_in_options` | GET | ❌ | Seguros |
| `/employee/insurances/upgrade-options` | `coverflex_get_insurances_upgrade_options` | GET, POST | ❌ | Seguros |
| `/employee/marketplace/apple/orders/:orderId` | `coverflex_get_marketplace_apple_orders_orderId` | GET | ❌ | Pedidos / reembolsos / encomendas |
| `/employee/marketplace/apple/stores/apple/products/:encodedReference` | `coverflex_get_marketplace_apple_stores_apple_products_encodedReference` | GET | ❌ | Marketplace (Apple, lojas) |
| `/employee/meal/config` | `coverflex_get_meal_config` | GET | ❌ | Refeição (meal) / créditos / rede |
| `/employee/movements` | `coverflex_get_movements` | GET | ✅ | Saldos e movimentos |
| `/employee/movements/history` | `coverflex_get_movements_history` | GET | ❌ | Saldos e movimentos |
| `/employee/notifications/tokens` | `coverflex_get_notifications_tokens` | ? | ❌ | Notificações / spotlights / app |
| `/employee/operations` | `coverflex_get_operations` | GET | ✅ | Operações / atividade |
| `/employee/operations/:id` | `coverflex_get_operations_id` | GET | ❌ | Operações / atividade |
| `/employee/operations/:id/files` | `coverflex_get_operations_id_files` | GET | ❌ | Operações / atividade |
| `/employee/orders/:category` | `coverflex_get_orders_category` | GET, POST | ❌ | Pedidos / reembolsos / encomendas |
| `/employee/orders/:category/:id` | `coverflex_get_orders_category_id` | DELETE, GET, PATCH | ❌ | Pedidos / reembolsos / encomendas |
| `/employee/orders/donations/:id` | `coverflex_get_orders_donations_id` | GET | ❌ | Pedidos / reembolsos / encomendas |
| `/employee/orders/reimbursements/:category/:id` | `coverflex_get_orders_reimbursements_category_id` | GET, PUT | ❌ | Pedidos / reembolsos / encomendas |
| `/employee/payments/methods` | `coverflex_get_payments_methods` | GET | ❌ | Refeição (meal) / créditos / rede |
| `/employee/pockets` | `coverflex_get_pockets` | GET | ✅ | Saldos e movimentos |
| `/employee/products` | `coverflex_get_products` | GET | ❌ | Benefícios / produtos |
| `/employee/recurrence/instructions` | `coverflex_get_recurrence_instructions` | GET, POST | ❌ | Pedidos / reembolsos / encomendas |
| `/employee/reimbursements/:category/beneficiaries` | `coverflex_get_reimbursements_category_beneficiaries` | GET | ❌ | Pedidos / reembolsos / encomendas |
| `/employee/reimbursements/reimbursable-items` | `coverflex_get_reimbursements_reimbursable_items` | GET | ❌ | Pedidos / reembolsos / encomendas |
| `/employee/salary/ewa` | `coverflex_get_salary_ewa` | GET | ❌ | Flexpay (EWA) |
| `/employee/salary/ewa/calendar` | `coverflex_get_salary_ewa_calendar` | GET | ❌ | Flexpay (EWA) |
| `/employee/salary/ewa/requests` | `coverflex_get_salary_ewa_requests` | ? | ❌ | Flexpay (EWA) |
| `/employee/sca/send-otp` | `coverflex_get_sca_send_otp` | ? | ❌ | Auth / sessão / SCA |
| `/employee/security-phone` | `coverflex_get_security_phone` | GET, PATCH | ❌ | Auth / sessão / SCA |
| `/employee/spotlights` | `coverflex_get_spotlights` | GET | ❌ | Notificações / spotlights / app |
| `/employee/tax-profile` | `coverflex_get_tax_profile` | GET, POST, PUT | ❌ | Perfil / empresa / família / documentos |
| `/employee/vouchers/:type` | `coverflex_get_vouchers_type` | GET, POST | ❌ | Vouchers (creche, educação, mobilidade) |
| `/employee/vouchers/:type/:id` | `coverflex_get_vouchers_type_id` | GET | ❌ | Vouchers (creche, educação, mobilidade) |
| `/employee/vouchers/balance` | `coverflex_get_vouchers_balance` | GET | ❌ | Vouchers (creche, educação, mobilidade) |

## Verified Endpoints (9)

These endpoints are confirmed working by open-source clients:

- `/employee/benefits` (`EMPLOYEE.BENEFITS.ROOT`)
- `/employee/card` (`EMPLOYEE.CARD.ROOT`)
- `/employee/cards` (`EMPLOYEE.CARD.CARDS`)
- `/employee/company` (`EMPLOYEE.COMPANY`)
- `/employee/compensation` (`EMPLOYEE.COMPENSATION.ROOT`)
- `/employee/family` (`EMPLOYEE.FAMILY.ROOT`)
- `/employee/movements` (`EMPLOYEE.MOVEMENTS.ROOT`)
- `/employee/operations` (`EMPLOYEE.OPERATIONS.ROOT`)
- `/employee/pockets` (`EMPLOYEE.POCKETS`)

## Implementation

The MCP server (`src/index.ts`) reads `docs/parsed-endpoints.json` at startup and dynamically generates all tools. This ensures:
- **100% accuracy**: Tools only exist for real endpoints
- **Maintainability**: Single source of truth
- **Verifiability**: Coverage test validates against source (`tests/coverage-real.test.ts`)

## Tool Naming Convention

Paths are converted to tool names:
- `/employee/card` → `coverflex_get_card`
- `/employee/movements/history` → `coverflex_get_movements_history`
- `/employee/operations/:id/files` → `coverflex_get_operations_id_files`

---

**Generated**: 2026-11-19  
**Base URL**: `https://menhir-api.coverflex.com/api`  
**Source Version**: Coverflex web app v1.920.1
