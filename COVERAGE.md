# Coverflex MCP coverage

Generated from `docs/source/endpoints_table_2a01.md`, `docs/parsed-endpoints.json`, and `docs/source/write_spec.json`. Do not edit by hand.

## Reads

These counts describe the inventory. By default the MCP enables only tools with recorded verification for the configured market. The `coverflex_tool_catalog` tool and `docs/tool-verifications.json` document verification status and dates.

- GET rows parsed: **127**
- Excluded: **11** (pre-hire-offer-flow: 9, security-card-secrets: 2)
- Read tools: **116**
- Verified by open-source clients: **9**
- Germany: 5, Italy: 14, other: 97

| Path | Tool or exclusion | Methods |
|---|---|---|
| `/candidate/offers/:offer_id` | excluded: Candidate endpoints are pre-hire offer flow, not employee-facing | GET |
| `/candidate/offers/:offer_id/benefits` | excluded: Candidate endpoints are pre-hire offer flow, not employee-facing | GET |
| `/candidate/offers/:offer_id/benefits-simulation` | excluded: Candidate endpoints are pre-hire offer flow, not employee-facing | GET, POST |
| `/candidate/offers/:offer_id/budgets` | excluded: Candidate endpoints are pre-hire offer flow, not employee-facing | GET |
| `/candidate/offers/:offer_id/insurance` | excluded: Candidate endpoints are pre-hire offer flow, not employee-facing | GET |
| `/candidate/offers/:offer_id/pdf` | excluded: Candidate endpoints are pre-hire offer flow, not employee-facing | ? |
| `/candidate/offers/:offer_id/simulation` | excluded: Candidate endpoints are pre-hire offer flow, not employee-facing | GET |
| `/candidate/offers/:offer_id/tax-profile` | excluded: Candidate endpoints are pre-hire offer flow, not employee-facing | GET, POST |
| `/candidate/tax-regions` | excluded: Candidate endpoints are pre-hire offer flow, not employee-facing | GET |
| `/employee/:userId` | `coverflex_get_employee_userId` | GET, PATCH |
| `/employee/access-restrictions` | `coverflex_get_employee_access_restrictions` | GET |
| `/employee/accounts` | `coverflex_get_employee_accounts` | GET |
| `/employee/actions` | `coverflex_get_employee_actions` | GET |
| `/employee/benefits` | `coverflex_get_employee_benefits` | GET |
| `/employee/benefits/:slug` | `coverflex_get_employee_benefits_slug` | GET |
| `/employee/benefits/:slug/products` | `coverflex_get_employee_benefits_slug_products` | GET |
| `/employee/benefits/opt-in` | `coverflex_get_employee_benefits_opt_in` | GET, PUT |
| `/employee/budgets` | `coverflex_get_employee_budgets` | GET |
| `/employee/budgets/:budgetEmployeeId/member` | `coverflex_get_employee_budgets_budgetEmployeeId_member` | GET, POST |
| `/employee/budgets/:budgetId` | `coverflex_get_employee_budgets_budgetId` | GET |
| `/employee/budgets/:budgetId/application_template` | `coverflex_get_employee_budgets_budgetId_application_template` | GET |
| `/employee/budgets/:budgetId/applications/:applicationId` | `coverflex_get_employee_budgets_budgetId_applications_applicationId` | GET |
| `/employee/budgets/:budgetId/budget_employees` | `coverflex_get_employee_budgets_budgetId_budget_employees` | GET |
| `/employee/budgets/:budgetId/budget_employees/:budgetEmployeeId/expenses/:expenseId` | `coverflex_get_employee_budgets_budgetId_budget_employees_budgetEmployeeId_expenses_expenseId` | GET |
| `/employee/budgets/applications` | `coverflex_get_employee_budgets_applications` | GET |
| `/employee/card` | `coverflex_get_employee_card` | DELETE, GET, POST |
| `/employee/card/3d-secure` | `coverflex_get_employee_card_3d_secure` | GET |
| `/employee/card/apple-wallet-extension-token` | `coverflex_get_employee_card_apple_wallet_extension_token` | ? |
| `/employee/card/pin/one-time-token` | excluded: Card PAN/CVV/PIN must never be exposed to the model | ? |
| `/employee/card/pin/set` | excluded: Card PAN/CVV/PIN must never be exposed to the model | ? |
| `/employee/card/time-based-otp` | `coverflex_get_employee_card_time_based_otp` | ? |
| `/employee/cards` | `coverflex_get_employee_cards` | GET |
| `/employee/charges` | `coverflex_get_employee_charges` | ? |
| `/employee/communication-preferences` | `coverflex_get_employee_communication_preferences` | GET |
| `/employee/company` | `coverflex_get_employee_company` | GET |
| `/employee/compensation` | `coverflex_get_employee_compensation` | GET |
| `/employee/compensation/benefits/:category_slug/attributions` | `coverflex_get_employee_compensation_benefits_category_slug_attributions` | GET |
| `/employee/compensation/benefits/:category_slug/attributions/rollover` | `coverflex_get_employee_compensation_benefits_category_slug_attributions_rollover` | GET, PATCH |
| `/employee/compensation/periods` | `coverflex_get_employee_compensation_periods` | GET |
| `/employee/compensation/spending-breakdown` | `coverflex_get_employee_compensation_spending_breakdown` | GET |
| `/employee/credits` | `coverflex_get_employee_credits` | GET |
| `/employee/credits/config/auto-recharge` | `coverflex_get_employee_credits_config_auto_recharge` | DELETE, GET, PATCH, POST |
| `/employee/discounts` | `coverflex_get_employee_discounts` | GET |
| `/employee/establishments` | `coverflex_get_employee_establishments` | GET |
| `/employee/establishments/:id` | `coverflex_get_employee_establishments_id` | GET |
| `/employee/family` | `coverflex_get_employee_family` | GET, PATCH, POST |
| `/employee/features` | `coverflex_get_employee_features` | GET |
| `/employee/flexible-benefits/benefits/:slug/summary` | `coverflex_get_employee_flexible_benefits_benefits_slug_summary` | GET |
| `/employee/flexible-benefits/rollover` | `coverflex_get_employee_flexible_benefits_rollover` | GET |
| `/employee/identifications/:documentType` | `coverflex_get_employee_identifications_documentType` | GET |
| `/employee/insurance/operations` | `coverflex_get_employee_insurance_operations` | GET |
| `/employee/insurance/policies/:policy_id/operator` | `coverflex_get_employee_insurance_policies_policy_id_operator` | GET |
| `/employee/insurances` | `coverflex_get_employee_insurances` | GET |
| `/employee/insurances/:id` | `coverflex_get_employee_insurances_id` | GET |
| `/employee/insurances/:id/:familyMemberId` | `coverflex_get_employee_insurances_id_familyMemberId` | GET, PATCH, POST |
| `/employee/insurances/:id/family_members_not_included` | `coverflex_get_employee_insurances_id_family_members_not_included` | GET |
| `/employee/insurances/:id/payroll-payments` | `coverflex_get_employee_insurances_id_payroll_payments` | GET |
| `/employee/insurances/duplicated-family-members` | `coverflex_get_employee_insurances_duplicated_family_members` | GET |
| `/employee/insurances/opt-in/eligible` | `coverflex_get_employee_insurances_opt_in_eligible` | GET |
| `/employee/insurances/opt-in/options` | `coverflex_get_employee_insurances_opt_in_options` | GET |
| `/employee/insurances/upgrade-options` | `coverflex_get_employee_insurances_upgrade_options` | GET, POST |
| `/employee/investments/retirement-policy/:policyId` | `coverflex_get_employee_investments_retirement_policy_policyId` Italy | GET |
| `/employee/marketplace/apple/orders/:orderId` | `coverflex_get_employee_marketplace_apple_orders_orderId` | GET |
| `/employee/marketplace/apple/stores/apple/products/:encodedReference` | `coverflex_get_employee_marketplace_apple_stores_apple_products_encodedReference` | GET |
| `/employee/meal/config` | `coverflex_get_employee_meal_config` | GET |
| `/employee/movements` | `coverflex_get_employee_movements` | GET |
| `/employee/movements/history` | `coverflex_get_employee_movements_history` | GET |
| `/employee/notifications/tokens` | `coverflex_get_employee_notifications_tokens` | ? |
| `/employee/operations` | `coverflex_get_employee_operations` | GET |
| `/employee/operations/:id` | `coverflex_get_employee_operations_id` | GET |
| `/employee/operations/:id/files` | `coverflex_get_employee_operations_id_files` | GET |
| `/employee/orders/:category` | `coverflex_get_employee_orders_category` | GET, POST |
| `/employee/orders/:category/:id` | `coverflex_get_employee_orders_category_id` | DELETE, GET, PATCH |
| `/employee/orders/donations/:id` | `coverflex_get_employee_orders_donations_id` | GET |
| `/employee/orders/reimbursements/:category/:id` | `coverflex_get_employee_orders_reimbursements_category_id` | GET, PUT |
| `/employee/payments/methods` | `coverflex_get_employee_payments_methods` | GET |
| `/employee/pension-funds` | `coverflex_get_employee_pension_funds` Italy | GET |
| `/employee/pockets` | `coverflex_get_employee_pockets` | GET |
| `/employee/products` | `coverflex_get_employee_products` | GET |
| `/employee/recurrence/instructions` | `coverflex_get_employee_recurrence_instructions` | GET, POST |
| `/employee/reimbursements/:category/beneficiaries` | `coverflex_get_employee_reimbursements_category_beneficiaries` | GET |
| `/employee/reimbursements/reimbursable-items` | `coverflex_get_employee_reimbursements_reimbursable_items` | GET |
| `/employee/salary/ewa` | `coverflex_get_employee_salary_ewa` | GET |
| `/employee/salary/ewa/calendar` | `coverflex_get_employee_salary_ewa_calendar` | GET |
| `/employee/salary/ewa/requests` | `coverflex_get_employee_salary_ewa_requests` | ? |
| `/employee/savings` | `coverflex_get_employee_savings` Italy | GET |
| `/employee/sca/send-otp` | `coverflex_get_employee_sca_send_otp` | ? |
| `/employee/security-phone` | `coverflex_get_employee_security_phone` | GET, PATCH |
| `/employee/spotlights` | `coverflex_get_employee_spotlights` | GET |
| `/employee/tax-profile` | `coverflex_get_employee_tax_profile` | GET, POST, PUT |
| `/employee/tfr` | `coverflex_get_employee_tfr` Italy | GET, PATCH |
| `/employee/tfr/documents` | `coverflex_get_employee_tfr_documents` Italy | GET |
| `/employee/tfr/documents/:id` | `coverflex_get_employee_tfr_documents_id` Italy | GET |
| `/employee/tfr/estimation` | `coverflex_get_employee_tfr_estimation` Italy | GET |
| `/employee/vouchers/:type` | `coverflex_get_employee_vouchers_type` | GET, POST |
| `/employee/vouchers/:type/:id` | `coverflex_get_employee_vouchers_type_id` | GET |
| `/employee/vouchers/balance` | `coverflex_get_employee_vouchers_balance` | GET |
| `/employee/welfare/allocations` | `coverflex_get_employee_welfare_allocations` Italy | GET |
| `/employee/welfare/allocations/:id` | `coverflex_get_employee_welfare_allocations_id` Italy | ? |
| `/employee/welfare/allocations/count` | `coverflex_get_employee_welfare_allocations_count` Italy | GET |
| `/employee/welfare/balance` | `coverflex_get_employee_welfare_balance` Italy | GET |
| `/employee/welfare/beneficiaries` | `coverflex_get_employee_welfare_beneficiaries` Italy | GET |
| `/employee/welfare/categories` | `coverflex_get_employee_welfare_categories` Italy | GET |
| `/employee/welfare/config` | `coverflex_get_employee_welfare_config` Italy | GET |
| `/external-integrations` | `coverflex_get_external_integrations` | GET |
| `/forms/:id` | `coverflex_get_forms_id` | GET |
| `/generic-documents/:language/:slug` | `coverflex_get_generic_documents_language_slug` | GET |
| `/nps` | `coverflex_get_nps` | GET |
| `/v2/employee/activation/usages` | `coverflex_get_v2_employee_activation_usages` | GET |
| `/v2/employee/balances` | `coverflex_get_v2_employee_balances` | GET |
| `/v2/employee/catalogue` | `coverflex_get_v2_employee_catalogue` | GET |
| `/v2/employee/catalogue/:id/balances` | `coverflex_get_v2_employee_catalogue_id_balances` | GET |
| `/v2/employee/cms/query` | `coverflex_get_v2_employee_cms_query` | GET |
| `/v2/employee/de/occasion-gifts/attributions/:operationId` | `coverflex_get_v2_employee_de_occasion_gifts_attributions_operationId` Germany | GET |
| `/v2/employee/de/occasion-gifts/occasions` | `coverflex_get_v2_employee_de_occasion_gifts_occasions` Germany | GET |
| `/v2/employee/de/postal-code-zone` | `coverflex_get_v2_employee_de_postal_code_zone` Germany | GET, PUT |
| `/v2/employee/de/postal-code-zone/office-addresses` | `coverflex_get_v2_employee_de_postal_code_zone_office_addresses` Germany | GET |
| `/v2/employee/de/postal-code-zone/preview` | `coverflex_get_v2_employee_de_postal_code_zone_preview` Germany | GET |
| `/v2/employee/discounts` | `coverflex_get_v2_employee_discounts` | GET |
| `/v2/employee/forms/:id` | `coverflex_get_v2_employee_forms_id` | GET |
| `/v2/employee/operations` | `coverflex_get_v2_employee_operations` | GET |
| `/v2/employee/operations/:id` | `coverflex_get_v2_employee_operations_id` | GET |
| `/v2/employee/products` | `coverflex_get_v2_employee_products` | GET |
| `/v2/employee/products/:id` | `coverflex_get_v2_employee_products_id` | GET |
| `/v2/employee/products/:id/balances` | `coverflex_get_v2_employee_products_id_balances` | GET |
| `/v2/employee/requests/:id` | `coverflex_get_v2_employee_requests_id` | GET |
| `/v2/employee/spotlights` | `coverflex_get_v2_employee_spotlights` | GET |

## Extra tools

`coverflex_list_reimbursements` is not a source-table row. It pages `GET /employee/movements` with `filters[subcategory_in][]=reimbursement`. `movement_status` is the transfer movement (for example `on_hold`) and is not the reimbursement order status. `include_order_details` defaults to true and loads `GET /employee/orders/reimbursements/:category/:id`, then sets `status` from the order when that call succeeds. Coverflex returns no `invoice_number`, so duplicate checks use amount, date, and description.

## Writes

Write tools require `COVERFLEX_ENABLE_WRITES=true` and a group selected in `COVERFLEX_WRITE_GROUPS`. `confirm: true` requests interactive approval; omitting it returns a dry-run preview. `coverflex_submit_reimbursement` is an extra high-level tool and is not a separate source row.

| Method | Path | Tool or exclusion | Body |
|---|---|---|---|
| PUT | `/v2/employee/de/postal-code-zone` | `coverflex_put_v2_employee_de_postal_code_zone` | derived |
| POST | `/employee/accounts/switch` | `coverflex_post_employee_accounts_switch` | derived |
| POST | `/employee/registration` | excluded: Register in Coverflex. This interactive flow can issue session credentials. | — |
| POST | `/employee/sca/authenticate` | excluded: The SCA OTP tool uses the returned token internally to repeat the original request. | — |
| unknown | `/employee/sca/send-otp` | excluded: Constant is unused. The web app resends a code by repeating the original request, which returns 401 SCA or 429. | — |
| PATCH | `/employee/security-phone` | `coverflex_patch_employee_security_phone` | derived |
| DELETE | `/employee/sessions` | `coverflex_delete_employee_sessions` | unverified |
| POST | `/employee/sessions` | excluded: Login and OTP submission are handled internally so session tokens and credentials stay out of tool results. | — |
| POST | `/employee/sessions/renew` | excluded: Session renewal is handled internally using the stored refresh token. | — |
| POST | `/employee/sessions/sso/authenticate` | excluded: Start the interactive SSO flow in Coverflex. | — |
| POST | `/employee/sessions/sso/authorize` | excluded: Complete SSO in Coverflex. This endpoint can issue session credentials. | — |
| POST | `/employee/sessions/trust-user-agent` | excluded: The login OTP tool trusts the device and saves the token internally. | — |
| POST | `/employee/update-email-verification` | `coverflex_post_employee_update_email_verification` | derived |
| PATCH | `/users/password_reset` | `coverflex_patch_users_password_reset` | derived |
| POST | `/users/password_reset` | `coverflex_post_users_password_reset` | derived |
| POST | `/users/request_invitation` | `coverflex_post_users_request_invitation` | derived |
| PUT | `/employee/benefits/opt-in` | `coverflex_put_employee_benefits_opt_in` | derived |
| POST | `/employee/budgets/:budgetEmployeeId/member` | `coverflex_post_employee_budgets_budgetEmployeeId_member` | derived |
| POST | `/employee/budgets/:budgetId/applications` | `coverflex_post_employee_budgets_budgetId_applications` | derived |
| POST | `/employee/budgets/:budgetId/applications/:applicationId/cancel` | `coverflex_post_employee_budgets_budgetId_applications_applicationId_cancel` | no_body |
| POST | `/employee/budgets/applications/files` | `coverflex_post_employee_budgets_applications_files` | derived |
| DELETE | `/employee/card` | `coverflex_delete_employee_card` | no_body |
| POST | `/employee/card` | `coverflex_post_employee_card` | derived |
| PATCH | `/employee/card/3d-secure/:authorizationId/approve` | `coverflex_patch_employee_card_3d_secure_authorizationId_approve` | no_body |
| PATCH | `/employee/card/3d-secure/:authorizationId/reject` | `coverflex_patch_employee_card_3d_secure_authorizationId_reject` | no_body |
| POST | `/employee/card/:cardId/pin` | excluded: PIN set needs client-side encryption (encrypted_pin, iv, session_id). Not safe to perform from an MCP tool. | — |
| POST | `/employee/card/:id` | `coverflex_post_employee_card_id` | derived |
| PATCH | `/employee/card/activate/:id` | `coverflex_patch_employee_card_activate_id` | derived |
| unknown | `/employee/card/apple-wallet-extension-token` | excluded: Method unknown. Mobile wallet flow, never referenced by the web bundle. | — |
| PATCH | `/employee/card/lock/:id` | `coverflex_patch_employee_card_lock_id` | no_body |
| unknown | `/employee/card/pin/one-time-token` | excluded: PIN one-time token. Card secret, and the web bundle never calls it. | — |
| unknown | `/employee/card/pin/set` | excluded: Legacy PIN set. Card secret / mobile-only, unused by the web bundle. | — |
| POST | `/employee/card/request-pin-sms/:id` | `coverflex_post_employee_card_request_pin_sms_id` | no_body |
| unknown | `/employee/card/time-based-otp` | excluded: Method unknown. Mobile wallet flow, never referenced by the web bundle. | — |
| PATCH | `/employee/card/unlock/:id` | `coverflex_patch_employee_card_unlock_id` | no_body |
| POST | `/employee/cards/:id/sensitive-details` | excluded: Card PAN/CVV. The bundle posts a session key and returns card secrets; never expose that to the model. | — |
| POST | `/employee/cards/:id/sensitive-pin` | excluded: Card PIN view. Excluded even though the call is a POST. | — |
| POST | `/employee/loyalty-programs/:program_slug/cards` | `coverflex_post_employee_loyalty_programs_program_slug_cards` | derived |
| PATCH | `/employee/compensation/benefits/:category_slug/attributions/:id/rollover` | `coverflex_patch_employee_compensation_benefits_category_slug_attributions_id_rollover` | derived |
| PATCH | `/employee/compensation/benefits/:category_slug/attributions/rollover` | `coverflex_patch_employee_compensation_benefits_category_slug_attributions_rollover` | derived |
| POST | `/employee/discounts/promo-code` | `coverflex_post_employee_discounts_promo_code` | derived |
| POST | `/v2/employee/discounts/:id/code` | `coverflex_post_v2_employee_discounts_id_code` | no_body |
| POST | `/employee/salary/ewa/request` | `coverflex_post_employee_salary_ewa_request` | derived |
| unknown | `/employee/salary/ewa/requests` | excluded: Method unknown. Constant never referenced in the web bundle. | — |
| DELETE | `/employee/salary/ewa/scheduling` | `coverflex_delete_employee_salary_ewa_scheduling` | no_body |
| PUT | `/employee/salary/ewa/scheduling` | `coverflex_put_employee_salary_ewa_scheduling` | derived |
| POST | `/employee/salary/ewa/scheduling/confirm` | `coverflex_post_employee_salary_ewa_scheduling_confirm` | derived |
| POST | `/employee/salary/ewa/scheduling/validate` | `coverflex_post_employee_salary_ewa_scheduling_validate` | derived |
| POST | `/employee/marketplace/:productSlug/launch` | `coverflex_post_employee_marketplace_productSlug_launch` | no_body |
| unknown | `/employee/notifications/tokens` | excluded: Method unknown. Push-token registration is mobile-only; the web stub does not call it. | — |
| POST | `/employee/spotlights/notifications/:notification_id/inactivate` | `coverflex_post_employee_spotlights_notifications_notification_id_inactivate` | no_body |
| POST | `/v2/employee/spotlights/:id/seen` | `coverflex_post_v2_employee_spotlights_id_seen` | no_body |
| POST | `/catalog/products/:productId/calculate-fees` | `coverflex_post_catalog_products_productId_calculate_fees` | derived |
| POST | `/nps/dismiss` | `coverflex_post_nps_dismiss` | no_body |
| POST | `/nps/scores` | `coverflex_post_nps_scores` | derived |
| POST | `/v2/employee/forms/:id/submissions` | `coverflex_post_v2_employee_forms_id_submissions` | derived |
| POST | `/employee/marketplace/apple/orders/:orderId/cancel` | `coverflex_post_employee_marketplace_apple_orders_orderId_cancel` | no_body |
| POST | `/employee/marketplace/apple/stores/apple/orders` | `coverflex_post_employee_marketplace_apple_stores_apple_orders` | derived |
| POST | `/employee/orders/:category` | `coverflex_post_employee_orders_category` | derived |
| DELETE | `/employee/orders/:category/:id` | `coverflex_delete_employee_orders_category_id` | no_body |
| PATCH | `/employee/orders/:category/:id` | `coverflex_patch_employee_orders_category_id` | derived |
| POST | `/employee/orders/:category/topup` | `coverflex_post_employee_orders_category_topup` | derived |
| POST | `/employee/orders/cashouts` | `coverflex_post_employee_orders_cashouts` | derived |
| POST | `/employee/orders/donations` | `coverflex_post_employee_orders_donations` | derived |
| PUT | `/employee/orders/reimbursements/:category/:id` | `coverflex_put_employee_orders_reimbursements_category_id` | derived |
| POST | `/employee/orders/reimbursements/:category/:id/cancel` | `coverflex_post_employee_orders_reimbursements_category_id_cancel` | no_body |
| POST | `/employee/orders/reimbursements/:category/files` | `coverflex_post_employee_orders_reimbursements_category_files` | derived |
| POST | `/employee/recurrence/instructions` | `coverflex_post_employee_recurrence_instructions` | derived |
| DELETE | `/employee/recurrence/instructions/:id` | `coverflex_delete_employee_recurrence_instructions_id` | no_body |
| POST | `/v2/employee/requests/:id/cancellation` | `coverflex_post_v2_employee_requests_id_cancellation` | no_body |
| PATCH | `/employee/:userId` | `coverflex_patch_employee_userId` | derived |
| PATCH | `/employee/:userId/phone` | `coverflex_patch_employee_userId_phone` | derived |
| PATCH | `/employee/:userId/profile/address-information` | `coverflex_patch_employee_userId_profile_address_information` | derived_partial |
| PATCH | `/employee/:userId/profile/personal-information` | `coverflex_patch_employee_userId_profile_personal_information` | derived_partial |
| PATCH | `/employee/:userId/review` | `coverflex_patch_employee_userId_review` | derived |
| PATCH | `/employee/:userId/update_email` | `coverflex_patch_employee_userId_update_email` | derived |
| PATCH | `/employee/communication-preferences/:category` | `coverflex_patch_employee_communication_preferences_category` | derived_partial |
| PATCH | `/employee/family` | `coverflex_patch_employee_family` | derived_partial |
| POST | `/employee/family` | `coverflex_post_employee_family` | derived |
| PATCH | `/employee/family/:id` | `coverflex_patch_employee_family_id` | derived_partial |
| POST | `/employee/identifications` | `coverflex_post_employee_identifications` | derived |
| POST | `/employee/tax-profile` | `coverflex_post_employee_tax_profile` | derived |
| PUT | `/employee/tax-profile` | `coverflex_put_employee_tax_profile` | derived |
| POST | `/employee/pension-funds/contribution` | `coverflex_post_employee_pension_funds_contribution` | derived_partial |
| PATCH | `/employee/tfr` | `coverflex_patch_employee_tfr` | derived_partial |
| POST | `/employee/tfr/documents/generate` | `coverflex_post_employee_tfr_documents_generate` | no_body |
| POST | `/employee/tfr/documents/:id/upload` | `coverflex_post_employee_tfr_documents_id_upload` | derived |
| POST | `/employee/tfr/opt-in` | `coverflex_post_employee_tfr_opt_in` | no_body |
| unknown | `/employee/charges` | excluded: Method unknown. Constant never referenced in the web bundle. | — |
| POST | `/employee/charges/:chargeId/external-card/retry` | `coverflex_post_employee_charges_chargeId_external_card_retry` | derived |
| DELETE | `/employee/credits/config/auto-recharge` | `coverflex_delete_employee_credits_config_auto_recharge` | no_body |
| PATCH | `/employee/credits/config/auto-recharge` | `coverflex_patch_employee_credits_config_auto_recharge` | derived |
| POST | `/employee/credits/config/auto-recharge` | `coverflex_post_employee_credits_config_auto_recharge` | derived |
| POST | `/employee/credits/withdrawal` | `coverflex_post_employee_credits_withdrawal` | derived |
| POST | `/employee/establishments/request` | `coverflex_post_employee_establishments_request` | derived |
| PATCH | `/employee/meal/config/fringe-overlap` | `coverflex_patch_employee_meal_config_fringe_overlap` | derived |
| POST | `/employee/meal/config/single-transaction` | `coverflex_post_employee_meal_config_single_transaction` | derived |
| POST | `/employee/networks/establishments/request` | `coverflex_post_employee_networks_establishments_request` | unverified |
| DELETE | `/employee/payments/methods/:paymentMethodId` | `coverflex_delete_employee_payments_methods_paymentMethodId` | no_body |
| POST | `/employee/payments/methods/:paymentMethodId/payment-request` | excluded: Followed by Stripe confirmCardPayment. Needs card encryption in the browser. | — |
| POST | `/employee/payments/methods/setup` | excluded: Starts a Stripe card setup that must be confirmed in the browser with Stripe.js. Card data never goes through this server. | — |
| PATCH | `/employee/insurances/:id/:familyMemberId` | `coverflex_patch_employee_insurances_id_familyMemberId` | derived |
| POST | `/employee/insurances/:id/:familyMemberId` | `coverflex_post_employee_insurances_id_familyMemberId` | derived |
| POST | `/employee/insurances/exclusions` | `coverflex_post_employee_insurances_exclusions` | derived |
| POST | `/employee/insurances/opt-in/confirm` | `coverflex_post_employee_insurances_opt_in_confirm` | derived |
| POST | `/employee/insurances/opt-in/estimate` | `coverflex_post_employee_insurances_opt_in_estimate` | derived |
| POST | `/employee/insurances/opt-out` | `coverflex_post_employee_insurances_opt_out` | derived |
| POST | `/employee/insurances/simulation` | `coverflex_post_employee_insurances_simulation` | derived |
| POST | `/employee/insurances/simulation/confirm` | `coverflex_post_employee_insurances_simulation_confirm` | derived |
| POST | `/employee/insurances/simulation/eligibility` | `coverflex_post_employee_insurances_simulation_eligibility` | derived |
| POST | `/employee/insurances/upgrade-options` | `coverflex_post_employee_insurances_upgrade_options` | derived |
| POST | `/employee/budgets/:budgetEmployeeId/vouchers/childcare` | `coverflex_post_employee_budgets_budgetEmployeeId_vouchers_childcare` | derived |
| POST | `/employee/vouchers/:type` | `coverflex_post_employee_vouchers_type` | derived |
| POST | `/employee/welfare/allocations` | `coverflex_post_employee_welfare_allocations` | derived |
| DELETE | `/employee/welfare/allocations/:id` | `coverflex_delete_employee_welfare_allocations_id` | no_body |
| unknown | `/employee/welfare/allocations/:id` | excluded: Duplicate of DELETE /employee/welfare/allocations/:id. The unknown-method constant is unused. | — |
| POST | `/employee/welfare/allocations/:id/invoice` | `coverflex_post_employee_welfare_allocations_id_invoice` | derived |
| PATCH | `/employee/welfare/config/auto-convert` | `coverflex_patch_employee_welfare_config_auto_convert` | derived |
| POST | `/employee/welfare/fringe/topup` | `coverflex_post_employee_welfare_fringe_topup` | derived |
| POST | `/employee/welfare/fringe/topup/simulate` | `coverflex_post_employee_welfare_fringe_topup_simulate` | derived |

### Write counts

- Spec rows: **120**
- Write tools from the spec: **99** plus `coverflex_submit_reimbursement`
- Excluded: **21**
- Body derived: **67**
- Body derived_partial (passthrough): **7**
- No body: **23**
- Body unverified (passthrough): **2**

Source write or unknown-method rows that are not separate spec entries:

| Method | Path | Reason |
|---|---|---|
| POST | `/candidate/auth/exchange` | Candidate pre-hire offer flow, not an employee action. |
| POST | `/candidate/offers/:offer_id/benefits-simulation` | Candidate pre-hire offer flow, not an employee action. |
| POST | `/candidate/offers/:offer_id/insurance/cost-by-age` | Candidate pre-hire offer flow, not an employee action. |
| POST | `/candidate/offers/:offer_id/insurance/family-simulation` | Candidate pre-hire offer flow, not an employee action. |
| ? | `/candidate/offers/:offer_id/pdf` | Candidate pre-hire offer flow, not an employee action. |
| POST | `/candidate/offers/:offer_id/response` | Candidate pre-hire offer flow, not an employee action. |
| POST | `/candidate/offers/:offer_id/tax-profile` | Candidate pre-hire offer flow, not an employee action. |

Card secrets, PIN set, and Stripe card-setup or payment-request calls are excluded. `/employee/sca/send-otp` is excluded because the web app never calls it.
