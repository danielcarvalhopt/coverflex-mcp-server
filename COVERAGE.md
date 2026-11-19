# Coverflex MCP Server - Complete API Coverage

## Summary

- **Total GET Rows in Source**: 127
- **Excluded**: 9 (pre hire offer flow: 9)
- **Mappable Endpoints**: 118
- **Tools Implemented**: 119 (118 endpoint tools + 1 OTP tool)
- **Coverage**: **100%** (all mappable GET rows covered)
- **Verified Endpoints**: 9

### By Region

- **Global**: 99 endpoints
- **Germany-specific**: 5 endpoints
- **Italy-specific**: 14 endpoints

## Source

This coverage is derived from:
- **Primary Source**: `docs/source/endpoints_table_2a01.md` (employee endpoint table from Coverflex web app v1.920.1)
- **Parser**: `scripts/parse-endpoints.cjs` (captures ALL GET rows, including combined methods like "GET, PUT")
- **Parsed Data**: `docs/parsed-endpoints.json`

Every tool maps to a real endpoint extracted from the source. No endpoints were invented.

## Excluded Endpoints

| Endpoint | Reason |
|----------|--------|
| `/candidate/offers/:offer_id` | Candidate endpoints are pre-hire offer flow, not employee-facing |
| `/candidate/offers/:offer_id/benefits` | Candidate endpoints are pre-hire offer flow, not employee-facing |
| `/candidate/offers/:offer_id/benefits-simulation` | Candidate endpoints are pre-hire offer flow, not employee-facing |
| `/candidate/offers/:offer_id/budgets` | Candidate endpoints are pre-hire offer flow, not employee-facing |
| `/candidate/offers/:offer_id/insurance` | Candidate endpoints are pre-hire offer flow, not employee-facing |
| `/candidate/offers/:offer_id/pdf` | Candidate endpoints are pre-hire offer flow, not employee-facing |
| `/candidate/offers/:offer_id/simulation` | Candidate endpoints are pre-hire offer flow, not employee-facing |
| `/candidate/offers/:offer_id/tax-profile` | Candidate endpoints are pre-hire offer flow, not employee-facing |
| `/candidate/tax-regions` | Candidate endpoints are pre-hire offer flow, not employee-facing |

## Complete Endpoint-to-Tool Mapping

**Legend**: ✅ Verified by open-source clients | 🇩🇪 Germany-specific | 🇮🇹 Italy-specific

| Path | Tool | Method | Status | Category |
|------|------|--------|--------|----------|
| `/candidate/offers/:offer_id` | **EXCLUDED** | GET | Candidate endpoints are pre-hi... | Candidato / offer letter |
| `/candidate/offers/:offer_id/benefits` | **EXCLUDED** | GET | Candidate endpoints are pre-hi... | Candidato / offer letter |
| `/candidate/offers/:offer_id/benefits-simulation` | **EXCLUDED** | GET, POST | Candidate endpoints are pre-hi... | Candidato / offer letter |
| `/candidate/offers/:offer_id/budgets` | **EXCLUDED** | GET | Candidate endpoints are pre-hi... | Candidato / offer letter |
| `/candidate/offers/:offer_id/insurance` | **EXCLUDED** | GET | Candidate endpoints are pre-hi... | Candidato / offer letter |
| `/candidate/offers/:offer_id/pdf` | **EXCLUDED** | ? | Candidate endpoints are pre-hi... | Candidato / offer letter |
| `/candidate/offers/:offer_id/simulation` | **EXCLUDED** | GET | Candidate endpoints are pre-hi... | Candidato / offer letter |
| `/candidate/offers/:offer_id/tax-profile` | **EXCLUDED** | GET, POST | Candidate endpoints are pre-hi... | Candidato / offer letter |
| `/candidate/tax-regions` | **EXCLUDED** | GET | Candidate endpoints are pre-hi... | Candidato / offer letter |
| `/employee/:userId` | `coverflex_get_employee_userId` | GET, PATCH | - | Perfil / empresa / família / documentos |
| `/employee/access-restrictions` | `coverflex_get_employee_access_restrictions` | GET | - | Auth / sessão / SCA |
| `/employee/accounts` | `coverflex_get_employee_accounts` | GET | - | Auth / sessão / SCA |
| `/employee/actions` | `coverflex_get_employee_actions` | GET | - | Notificações / spotlights / app |
| `/employee/benefits` | `coverflex_get_employee_benefits` | GET | ✅  | Benefícios / produtos |
| `/employee/benefits/:slug` | `coverflex_get_employee_benefits_slug` | GET | - | Benefícios / produtos |
| `/employee/benefits/:slug/products` | `coverflex_get_employee_benefits_slug_products` | GET | - | Benefícios / produtos |
| `/employee/benefits/opt-in` | `coverflex_get_employee_benefits_opt_in` | GET, PUT | - | Benefícios / produtos |
| `/employee/budgets` | `coverflex_get_employee_budgets` | GET | - | Budgets |
| `/employee/budgets/:budgetEmployeeId/member` | `coverflex_get_employee_budgets_budgetEmployeeId_member` | GET, POST | - | Budgets |
| `/employee/budgets/:budgetId` | `coverflex_get_employee_budgets_budgetId` | GET | - | Budgets |
| `/employee/budgets/:budgetId/application_template` | `coverflex_get_employee_budgets_budgetId_application_template` | GET | - | Budgets |
| `/employee/budgets/:budgetId/applications/:applicationId` | `coverflex_get_employee_budgets_budgetId_applications_applicationId` | GET | - | Budgets |
| `/employee/budgets/:budgetId/budget_employees` | `coverflex_get_employee_budgets_budgetId_budget_employees` | GET | - | Budgets |
| `/employee/budgets/:budgetId/budget_employees/:budgetEmployeeId/expenses/:expenseId` | `coverflex_get_employee_budgets_budgetId_budget_employees_budgetEmployeeId_expenses_expenseId` | GET | - | Budgets |
| `/employee/budgets/applications` | `coverflex_get_employee_budgets_applications` | GET | - | Budgets |
| `/employee/card` | `coverflex_get_employee_card` | DELETE, GET, POST | ✅  | Cartão |
| `/employee/card/3d-secure` | `coverflex_get_employee_card_3d_secure` | GET | - | Cartão |
| `/employee/card/apple-wallet-extension-token` | `coverflex_get_employee_card_apple_wallet_extension_token` | ? | - | Cartão |
| `/employee/card/pin/one-time-token` | `coverflex_get_employee_card_pin_one_time_token` | ? | - | Cartão |
| `/employee/card/pin/set` | `coverflex_get_employee_card_pin_set` | ? | - | Cartão |
| `/employee/card/time-based-otp` | `coverflex_get_employee_card_time_based_otp` | ? | - | Cartão |
| `/employee/cards` | `coverflex_get_employee_cards` | GET | ✅  | Cartão |
| `/employee/charges` | `coverflex_get_employee_charges` | ? | - | Refeição (meal) / créditos / rede |
| `/employee/communication-preferences` | `coverflex_get_employee_communication_preferences` | GET | - | Perfil / empresa / família / documentos |
| `/employee/company` | `coverflex_get_employee_company` | GET | ✅  | Perfil / empresa / família / documentos |
| `/employee/compensation` | `coverflex_get_employee_compensation` | GET | ✅  | Compensação / plafond flex |
| `/employee/compensation/benefits/:category_slug/attributions` | `coverflex_get_employee_compensation_benefits_category_slug_attributions` | GET | - | Compensação / plafond flex |
| `/employee/compensation/benefits/:category_slug/attributions/rollover` | `coverflex_get_employee_compensation_benefits_category_slug_attributions_rollover` | GET, PATCH | - | Compensação / plafond flex |
| `/employee/compensation/periods` | `coverflex_get_employee_compensation_periods` | GET | - | Compensação / plafond flex |
| `/employee/compensation/spending-breakdown` | `coverflex_get_employee_compensation_spending_breakdown` | GET | - | Compensação / plafond flex |
| `/employee/credits` | `coverflex_get_employee_credits` | GET | - | Refeição (meal) / créditos / rede |
| `/employee/credits/config/auto-recharge` | `coverflex_get_employee_credits_config_auto_recharge` | DELETE, GET, PATCH, POST | - | Refeição (meal) / créditos / rede |
| `/employee/discounts` | `coverflex_get_employee_discounts` | GET | - | Descontos |
| `/employee/establishments` | `coverflex_get_employee_establishments` | GET | - | Refeição (meal) / créditos / rede |
| `/employee/establishments/:id` | `coverflex_get_employee_establishments_id` | GET | - | Refeição (meal) / créditos / rede |
| `/employee/family` | `coverflex_get_employee_family` | GET, PATCH, POST | ✅  | Perfil / empresa / família / documentos |
| `/employee/features` | `coverflex_get_employee_features` | GET | - | Notificações / spotlights / app |
| `/employee/flexible-benefits/benefits/:slug/summary` | `coverflex_get_employee_flexible_benefits_benefits_slug_summary` | GET | - | Compensação / plafond flex |
| `/employee/flexible-benefits/rollover` | `coverflex_get_employee_flexible_benefits_rollover` | GET | - | Compensação / plafond flex |
| `/employee/identifications/:documentType` | `coverflex_get_employee_identifications_documentType` | GET | - | Perfil / empresa / família / documentos |
| `/employee/insurance/operations` | `coverflex_get_employee_insurance_operations` | GET | - | Seguros |
| `/employee/insurance/policies/:policy_id/operator` | `coverflex_get_employee_insurance_policies_policy_id_operator` | GET | - | Seguros |
| `/employee/insurances` | `coverflex_get_employee_insurances` | GET | - | Seguros |
| `/employee/insurances/:id` | `coverflex_get_employee_insurances_id` | GET | - | Seguros |
| `/employee/insurances/:id/:familyMemberId` | `coverflex_get_employee_insurances_id_familyMemberId` | GET, PATCH, POST | - | Seguros |
| `/employee/insurances/:id/family_members_not_included` | `coverflex_get_employee_insurances_id_family_members_not_included` | GET | - | Seguros |
| `/employee/insurances/:id/payroll-payments` | `coverflex_get_employee_insurances_id_payroll_payments` | GET | - | Seguros |
| `/employee/insurances/duplicated-family-members` | `coverflex_get_employee_insurances_duplicated_family_members` | GET | - | Seguros |
| `/employee/insurances/opt-in/eligible` | `coverflex_get_employee_insurances_opt_in_eligible` | GET | - | Seguros |
| `/employee/insurances/opt-in/options` | `coverflex_get_employee_insurances_opt_in_options` | GET | - | Seguros |
| `/employee/insurances/upgrade-options` | `coverflex_get_employee_insurances_upgrade_options` | GET, POST | - | Seguros |
| `/employee/investments/retirement-policy/:policyId` | `coverflex_get_employee_investments_retirement_policy_policyId` | GET | 🇮🇹  | Poupança / reforma / TFR (IT) |
| `/employee/marketplace/apple/orders/:orderId` | `coverflex_get_employee_marketplace_apple_orders_orderId` | GET | - | Pedidos / reembolsos / encomendas |
| `/employee/marketplace/apple/stores/apple/products/:encodedReference` | `coverflex_get_employee_marketplace_apple_stores_apple_products_encodedReference` | GET | - | Marketplace (Apple, lojas) |
| `/employee/meal/config` | `coverflex_get_employee_meal_config` | GET | - | Refeição (meal) / créditos / rede |
| `/employee/movements` | `coverflex_get_employee_movements` | GET | ✅  | Saldos e movimentos |
| `/employee/movements/history` | `coverflex_get_employee_movements_history` | GET | - | Saldos e movimentos |
| `/employee/notifications/tokens` | `coverflex_get_employee_notifications_tokens` | ? | - | Notificações / spotlights / app |
| `/employee/operations` | `coverflex_get_employee_operations` | GET | ✅  | Operações / atividade |
| `/employee/operations/:id` | `coverflex_get_employee_operations_id` | GET | - | Operações / atividade |
| `/employee/operations/:id/files` | `coverflex_get_employee_operations_id_files` | GET | - | Operações / atividade |
| `/employee/orders/:category` | `coverflex_get_employee_orders_category` | GET, POST | - | Pedidos / reembolsos / encomendas |
| `/employee/orders/:category/:id` | `coverflex_get_employee_orders_category_id` | DELETE, GET, PATCH | - | Pedidos / reembolsos / encomendas |
| `/employee/orders/donations/:id` | `coverflex_get_employee_orders_donations_id` | GET | - | Pedidos / reembolsos / encomendas |
| `/employee/orders/reimbursements/:category/:id` | `coverflex_get_employee_orders_reimbursements_category_id` | GET, PUT | - | Pedidos / reembolsos / encomendas |
| `/employee/payments/methods` | `coverflex_get_employee_payments_methods` | GET | - | Refeição (meal) / créditos / rede |
| `/employee/pension-funds` | `coverflex_get_employee_pension_funds` | GET | 🇮🇹  | Poupança / reforma / TFR (IT) |
| `/employee/pockets` | `coverflex_get_employee_pockets` | GET | ✅  | Saldos e movimentos |
| `/employee/products` | `coverflex_get_employee_products` | GET | - | Benefícios / produtos |
| `/employee/recurrence/instructions` | `coverflex_get_employee_recurrence_instructions` | GET, POST | - | Pedidos / reembolsos / encomendas |
| `/employee/reimbursements/:category/beneficiaries` | `coverflex_get_employee_reimbursements_category_beneficiaries` | GET | - | Pedidos / reembolsos / encomendas |
| `/employee/reimbursements/reimbursable-items` | `coverflex_get_employee_reimbursements_reimbursable_items` | GET | - | Pedidos / reembolsos / encomendas |
| `/employee/salary/ewa` | `coverflex_get_employee_salary_ewa` | GET | - | Flexpay (EWA) |
| `/employee/salary/ewa/calendar` | `coverflex_get_employee_salary_ewa_calendar` | GET | - | Flexpay (EWA) |
| `/employee/salary/ewa/requests` | `coverflex_get_employee_salary_ewa_requests` | ? | - | Flexpay (EWA) |
| `/employee/savings` | `coverflex_get_employee_savings` | GET | 🇮🇹  | Poupança / reforma / TFR (IT) |
| `/employee/sca/send-otp` | `coverflex_get_employee_sca_send_otp` | ? | - | Auth / sessão / SCA |
| `/employee/security-phone` | `coverflex_get_employee_security_phone` | GET, PATCH | - | Auth / sessão / SCA |
| `/employee/spotlights` | `coverflex_get_employee_spotlights` | GET | - | Notificações / spotlights / app |
| `/employee/tax-profile` | `coverflex_get_employee_tax_profile` | GET, POST, PUT | - | Perfil / empresa / família / documentos |
| `/employee/tfr` | `coverflex_get_employee_tfr` | GET, PATCH | 🇮🇹  | Poupança / reforma / TFR (IT) |
| `/employee/tfr/documents` | `coverflex_get_employee_tfr_documents` | GET | 🇮🇹  | Poupança / reforma / TFR (IT) |
| `/employee/tfr/documents/:id` | `coverflex_get_employee_tfr_documents_id` | GET | 🇮🇹  | Poupança / reforma / TFR (IT) |
| `/employee/tfr/estimation` | `coverflex_get_employee_tfr_estimation` | GET | 🇮🇹  | Poupança / reforma / TFR (IT) |
| `/employee/vouchers/:type` | `coverflex_get_employee_vouchers_type` | GET, POST | - | Vouchers (creche, educação, mobilidade) |
| `/employee/vouchers/:type/:id` | `coverflex_get_employee_vouchers_type_id` | GET | - | Vouchers (creche, educação, mobilidade) |
| `/employee/vouchers/balance` | `coverflex_get_employee_vouchers_balance` | GET | - | Vouchers (creche, educação, mobilidade) |
| `/employee/welfare/allocations` | `coverflex_get_employee_welfare_allocations` | GET | 🇮🇹  | Welfare (IT) / fringe |
| `/employee/welfare/allocations/:id` | `coverflex_get_employee_welfare_allocations_id` | ? | 🇮🇹  | Welfare (IT) / fringe |
| `/employee/welfare/allocations/count` | `coverflex_get_employee_welfare_allocations_count` | GET | 🇮🇹  | Welfare (IT) / fringe |
| `/employee/welfare/balance` | `coverflex_get_employee_welfare_balance` | GET | 🇮🇹  | Welfare (IT) / fringe |
| `/employee/welfare/beneficiaries` | `coverflex_get_employee_welfare_beneficiaries` | GET | 🇮🇹  | Welfare (IT) / fringe |
| `/employee/welfare/categories` | `coverflex_get_employee_welfare_categories` | GET | 🇮🇹  | Welfare (IT) / fringe |
| `/employee/welfare/config` | `coverflex_get_employee_welfare_config` | GET | 🇮🇹  | Welfare (IT) / fringe |
| `/external-integrations` | `coverflex_get_external_integrations` | GET | - | Outros / genéricos |
| `/forms/:id` | `coverflex_get_forms_id` | GET | - | Outros / genéricos |
| `/generic-documents/:language/:slug` | `coverflex_get_generic_documents_language_slug` | GET | - | Outros / genéricos |
| `/nps` | `coverflex_get_nps` | GET | - | Outros / genéricos |
| `/v2/employee/activation/usages` | `coverflex_get_v2_employee_activation_usages` | GET | - | Benefícios / produtos |
| `/v2/employee/balances` | `coverflex_get_v2_employee_balances` | GET | - | Saldos e movimentos |
| `/v2/employee/catalogue` | `coverflex_get_v2_employee_catalogue` | GET | - | Outros / genéricos |
| `/v2/employee/catalogue/:id/balances` | `coverflex_get_v2_employee_catalogue_id_balances` | GET | - | Outros / genéricos |
| `/v2/employee/cms/query` | `coverflex_get_v2_employee_cms_query` | GET | - | Notificações / spotlights / app |
| `/v2/employee/de/occasion-gifts/attributions/:operationId` | `coverflex_get_v2_employee_de_occasion_gifts_attributions_operationId` | GET | 🇩🇪  | Alemanha (DE) |
| `/v2/employee/de/occasion-gifts/occasions` | `coverflex_get_v2_employee_de_occasion_gifts_occasions` | GET | 🇩🇪  | Alemanha (DE) |
| `/v2/employee/de/postal-code-zone` | `coverflex_get_v2_employee_de_postal_code_zone` | GET, PUT | 🇩🇪  | Alemanha (DE) |
| `/v2/employee/de/postal-code-zone/office-addresses` | `coverflex_get_v2_employee_de_postal_code_zone_office_addresses` | GET | 🇩🇪  | Alemanha (DE) |
| `/v2/employee/de/postal-code-zone/preview` | `coverflex_get_v2_employee_de_postal_code_zone_preview` | GET | 🇩🇪  | Alemanha (DE) |
| `/v2/employee/discounts` | `coverflex_get_v2_employee_discounts` | GET | - | Descontos |
| `/v2/employee/forms/:id` | `coverflex_get_v2_employee_forms_id` | GET | - | Outros / genéricos |
| `/v2/employee/operations` | `coverflex_get_v2_employee_operations` | GET | - | Operações / atividade |
| `/v2/employee/operations/:id` | `coverflex_get_v2_employee_operations_id` | GET | - | Operações / atividade |
| `/v2/employee/products` | `coverflex_get_v2_employee_products` | GET | - | Benefícios / produtos |
| `/v2/employee/products/:id` | `coverflex_get_v2_employee_products_id` | GET | - | Benefícios / produtos |
| `/v2/employee/products/:id/balances` | `coverflex_get_v2_employee_products_id_balances` | GET | - | Benefícios / produtos |
| `/v2/employee/requests/:id` | `coverflex_get_v2_employee_requests_id` | GET | - | Pedidos / reembolsos / encomendas |
| `/v2/employee/spotlights` | `coverflex_get_v2_employee_spotlights` | GET | - | Notificações / spotlights / app |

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

## Country-Specific Endpoints

### Germany (5 endpoints)

- `/v2/employee/de/occasion-gifts/attributions/:operationId` - DE_OCCASION_GIFTS.ATTRIBUTION
- `/v2/employee/de/occasion-gifts/occasions` - DE_OCCASION_GIFTS.OCCASIONS
- `/v2/employee/de/postal-code-zone` - DE_POSTAL_CODE_ZONE.ROOT
- `/v2/employee/de/postal-code-zone/office-addresses` - DE_POSTAL_CODE_ZONE.OFFICE_ADDRESSES
- `/v2/employee/de/postal-code-zone/preview` - DE_POSTAL_CODE_ZONE.PREVIEW

### Italy (14 endpoints)

Includes TFR (employee severance fund) and welfare endpoints:

- `/employee/investments/retirement-policy/:policyId` - EMPLOYEE.INVESTMENTS.RETIREMENT_POLICY.DETAIL
- `/employee/pension-funds` - EMPLOYEE.PENSION_FUNDS.ROOT
- `/employee/savings` - EMPLOYEE.SAVINGS
- `/employee/tfr` - EMPLOYEE.TFR
- `/employee/tfr/documents` - EMPLOYEE.TFR_DOCUMENTS
- `/employee/tfr/documents/:id` - EMPLOYEE.TFR_DOCUMENT
- `/employee/tfr/estimation` - EMPLOYEE.TFR_ESTIMATION
- `/employee/welfare/allocations` - EMPLOYEE.WELFARE.ALLOCATIONS.ROOT
- `/employee/welfare/allocations/:id` - EMPLOYEE.WELFARE.ALLOCATION_DETAIL
- `/employee/welfare/allocations/count` - EMPLOYEE.WELFARE.ALLOCATIONS.COUNT
- `/employee/welfare/balance` - EMPLOYEE.WELFARE.BALANCE
- `/employee/welfare/beneficiaries` - EMPLOYEE.WELFARE.BENEFICIARIES
- `/employee/welfare/categories` - EMPLOYEE.WELFARE.CATEGORIES
- `/employee/welfare/config` - EMPLOYEE.WELFARE.CONFIG.ROOT

## Implementation

The MCP server (`src/index.ts`) reads `docs/parsed-endpoints.json` at startup and dynamically generates all tools. This ensures:
- **100% accuracy**: Tools only exist for real endpoints
- **Complete coverage**: All GET rows are either mapped or explicitly excluded
- **Maintainability**: Single source of truth
- **Verifiability**: Coverage test validates against source (`tests/coverage-real.test.ts`)

## Tool Naming Convention

Paths are converted to tool names:
- `/employee/card` → `coverflex_get_employee_card`
- `/v2/employee/balances` → `coverflex_get_v2_employee_balances`
- `/nps` → `coverflex_get_nps`
- `/forms/:id` → `coverflex_get_forms_id`

Country-specific endpoints include region markers in their descriptions (e.g., "[Germany-specific]", "[Italy-specific]").

---

**Generated**: 2026-11-19  
**Base URL**: `https://menhir-api.coverflex.com/api`  
**Source Version**: Coverflex web app v1.920.1
