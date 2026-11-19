| Área | Chave (bundle) | Método(s) | Path | Confiança |
|---|---|---|---|---|
| Alemanha (DE) | `DE_OCCASION_GIFTS.ATTRIBUTION` | GET | `/v2/employee/de/occasion-gifts/attributions/:operationId` | Média-alta (bundle; método do código) |
| Alemanha (DE) | `DE_OCCASION_GIFTS.OCCASIONS` | GET | `/v2/employee/de/occasion-gifts/occasions` | Média-alta (bundle; método do código) |
| Alemanha (DE) | `DE_POSTAL_CODE_ZONE.ROOT` | GET, PUT | `/v2/employee/de/postal-code-zone` | Média-alta (bundle; método do código) |
| Alemanha (DE) | `DE_POSTAL_CODE_ZONE.OFFICE_ADDRESSES` | GET | `/v2/employee/de/postal-code-zone/office-addresses` | Média-alta (bundle; método do código) |
| Alemanha (DE) | `DE_POSTAL_CODE_ZONE.PREVIEW` | GET | `/v2/employee/de/postal-code-zone/preview` | Média-alta (bundle; método do código) |
| Auth / sessão / SCA | `EMPLOYEE.ACCESS_RESTRICTIONS` | GET | `/employee/access-restrictions` | Média-alta (bundle; método do código) |
| Auth / sessão / SCA | `EMPLOYEE.ACCOUNTS.ROOT` | GET | `/employee/accounts` | Média-alta (bundle; método do código) |
| Auth / sessão / SCA | `EMPLOYEE.ACCOUNTS.SWITCH` | POST | `/employee/accounts/switch` | Média-alta (bundle; método do código) |
| Auth / sessão / SCA | `EMPLOYEE.SESSIONS.SIGNUP` | POST | `/employee/registration` | Média-alta (bundle; método do código) |
| Auth / sessão / SCA | `EMPLOYEE.SCA.AUTENTICATE` | POST | `/employee/sca/authenticate` | Média-alta (bundle; método do código) |
| Auth / sessão / SCA | `EMPLOYEE.SCA.OTP_CODE` | ? | `/employee/sca/send-otp` | Média (path no bundle; método por confirmar) |
| Auth / sessão / SCA | `EMPLOYEE.SECURITY_PHONE` | GET, PATCH | `/employee/security-phone` | Média-alta (bundle; método do código) |
| Auth / sessão / SCA | `EMPLOYEE.SESSIONS.ROOT` | DELETE, POST | `/employee/sessions` | Alta (usado em clientes open-source) |
| Auth / sessão / SCA | `EMPLOYEE.SESSIONS.RENEW` | POST | `/employee/sessions/renew` | Alta (usado em clientes open-source) |
| Auth / sessão / SCA | `EMPLOYEE.SESSIONS.SSO.AUTHENTICATE` | POST | `/employee/sessions/sso/authenticate` | Média-alta (bundle; método do código) |
| Auth / sessão / SCA | `EMPLOYEE.SESSIONS.SSO.AUTHORIZE` | POST | `/employee/sessions/sso/authorize` | Média-alta (bundle; método do código) |
| Auth / sessão / SCA | `EMPLOYEE.SESSIONS.TRUST_USER_AGENT` | POST | `/employee/sessions/trust-user-agent` | Alta (usado em clientes open-source) |
| Auth / sessão / SCA | `EMPLOYEE.UPDATE_EMAIL_VERIFICATION` | POST | `/employee/update-email-verification` | Média-alta (bundle; método do código) |
| Auth / sessão / SCA | `USERS.PASSWORD_RESET` | PATCH, POST | `/users/password_reset` | Média-alta (bundle; método do código) |
| Auth / sessão / SCA | `USERS.REQUEST_INVITATION` | POST | `/users/request_invitation` | Média-alta (bundle; método do código) |
| Benefícios / produtos | `EMPLOYEE.BENEFITS.ROOT` | GET | `/employee/benefits` | Alta (usado em clientes open-source) |
| Benefícios / produtos | `EMPLOYEE.BENEFITS.DETAIL` | GET | `/employee/benefits/:slug` | Média-alta (bundle; método do código) |
| Benefícios / produtos | `EMPLOYEE.BENEFITS.PRODUCTS` | GET | `/employee/benefits/:slug/products` | Média-alta (bundle; método do código) |
| Benefícios / produtos | `EMPLOYEE.BENEFITS.OPTIN` | GET, PUT | `/employee/benefits/opt-in` | Média-alta (bundle; método do código) |
| Benefícios / produtos | `EMPLOYEE.PRODUCTS` | GET | `/employee/products` | Média-alta (bundle; método do código) |
| Benefícios / produtos | `V2.EMPLOYEE.ACTIVATION.USAGES` | GET | `/v2/employee/activation/usages` | Média-alta (bundle; método do código) |
| Benefícios / produtos | `V2.EMPLOYEE.PRODUCTS.ROOT` | GET | `/v2/employee/products` | Média-alta (bundle; método do código) |
| Benefícios / produtos | `V2.EMPLOYEE.PRODUCTS.DETAIL` | GET | `/v2/employee/products/:id` | Média-alta (bundle; método do código) |
| Benefícios / produtos | `V2.EMPLOYEE.PRODUCTS.BALANCES` | GET | `/v2/employee/products/:id/balances` | Média-alta (bundle; método do código) |
| Budgets | `EMPLOYEE.BUDGETS.ROOT` | GET | `/employee/budgets` | Média-alta (bundle; método do código) |
| Budgets | `EMPLOYEE.BUDGETS.FAMILY_MEMBER` | GET, POST | `/employee/budgets/:budgetEmployeeId/member` | Média-alta (bundle; método do código) |
| Budgets | `EMPLOYEE.BUDGETS.DETAIL` | GET | `/employee/budgets/:budgetId` | Média-alta (bundle; método do código) |
| Budgets | `EMPLOYEE.BUDGETS.BUDGET_APPLICATIONS.TEMPLATE` | GET | `/employee/budgets/:budgetId/application_template` | Média-alta (bundle; método do código) |
| Budgets | `EMPLOYEE.BUDGETS.BUDGET_APPLICATIONS.APPLY` | POST | `/employee/budgets/:budgetId/applications` | Média-alta (bundle; método do código) |
| Budgets | `EMPLOYEE.BUDGETS.BUDGET_APPLICATIONS.DETAIL` | GET | `/employee/budgets/:budgetId/applications/:applicationId` | Média-alta (bundle; método do código) |
| Budgets | `EMPLOYEE.BUDGETS.BUDGET_APPLICATIONS.CANCEL` | POST | `/employee/budgets/:budgetId/applications/:applicationId/cancel` | Média-alta (bundle; método do código) |
| Budgets | `EMPLOYEE.BUDGETS.BUDGET_EMPLOYEES.ROOT` | GET | `/employee/budgets/:budgetId/budget_employees` | Média-alta (bundle; método do código) |
| Budgets | `EMPLOYEE.BUDGETS.BUDGET_EMPLOYEES.EXPENSES.DETAIL` | GET | `/employee/budgets/:budgetId/budget_employees/:budgetEmployeeId/expenses/:expenseId` | Média-alta (bundle; método do código) |
| Budgets | `EMPLOYEE.BUDGETS.APPLICATIONS.ROOT` | GET | `/employee/budgets/applications` | Média-alta (bundle; método do código) |
| Budgets | `EMPLOYEE.BUDGETS.APPLICATIONS.FILES` | POST | `/employee/budgets/applications/files` | Média-alta (bundle; método do código) |
| Candidato / offer letter | `CANDIDATE.AUTH.EXCHANGE` | POST | `/candidate/auth/exchange` | Média-alta (bundle; método do código) |
| Candidato / offer letter | `CANDIDATE.JOB_OFFERS.DETAIL` | GET | `/candidate/offers/:offer_id` | Média-alta (bundle; método do código) |
| Candidato / offer letter | `CANDIDATE.JOB_OFFERS.BENEFITS` | GET | `/candidate/offers/:offer_id/benefits` | Média-alta (bundle; método do código) |
| Candidato / offer letter | `CANDIDATE.JOB_OFFERS.BENEFITS_SIMULATION` | GET, POST | `/candidate/offers/:offer_id/benefits-simulation` | Média-alta (bundle; método do código) |
| Candidato / offer letter | `CANDIDATE.JOB_OFFERS.BUDGETS` | GET | `/candidate/offers/:offer_id/budgets` | Média-alta (bundle; método do código) |
| Candidato / offer letter | `CANDIDATE.JOB_OFFERS.INSURANCE` | GET | `/candidate/offers/:offer_id/insurance` | Média-alta (bundle; método do código) |
| Candidato / offer letter | `CANDIDATE.JOB_OFFERS.INSURANCE_COST_BY_AGE` | POST | `/candidate/offers/:offer_id/insurance/cost-by-age` | Média-alta (bundle; método do código) |
| Candidato / offer letter | `CANDIDATE.JOB_OFFERS.INSURANCE_FAMILY_SIMULATION` | POST | `/candidate/offers/:offer_id/insurance/family-simulation` | Média-alta (bundle; método do código) |
| Candidato / offer letter | `CANDIDATE.JOB_OFFERS.PDF` | ? | `/candidate/offers/:offer_id/pdf` | Média (path no bundle; método por confirmar) |
| Candidato / offer letter | `CANDIDATE.JOB_OFFERS.RESPONSE` | POST | `/candidate/offers/:offer_id/response` | Média-alta (bundle; método do código) |
| Candidato / offer letter | `CANDIDATE.JOB_OFFERS.SIMULATION` | GET | `/candidate/offers/:offer_id/simulation` | Média-alta (bundle; método do código) |
| Candidato / offer letter | `CANDIDATE.JOB_OFFERS.TAX_PROFILE` | GET, POST | `/candidate/offers/:offer_id/tax-profile` | Média-alta (bundle; método do código) |
| Candidato / offer letter | `CANDIDATE.JOB_OFFERS.TAX_REGIONS` | GET | `/candidate/tax-regions` | Média-alta (bundle; método do código) |
| Cartão | `EMPLOYEE.CARD.ROOT` | DELETE, GET, POST | `/employee/card` | Alta (usado em clientes open-source) |
| Cartão | `EMPLOYEE.CARD.3D_SECURE.ROOT` | GET | `/employee/card/3d-secure` | Média-alta (bundle; método do código) |
| Cartão | `EMPLOYEE.CARD.3D_SECURE.APPROVE` | PATCH | `/employee/card/3d-secure/:authorizationId/approve` | Média-alta (bundle; método do código) |
| Cartão | `EMPLOYEE.CARD.3D_SECURE.REJECT` | PATCH | `/employee/card/3d-secure/:authorizationId/reject` | Média-alta (bundle; método do código) |
| Cartão | `EMPLOYEE.CARD.PIN.SET` | POST | `/employee/card/:cardId/pin` | Média-alta (bundle; método do código) |
| Cartão | `EMPLOYEE.CARD.DETAIL` | POST | `/employee/card/:id` | Média-alta (bundle; método do código) |
| Cartão | `EMPLOYEE.CARD.ACTIVATE` | PATCH | `/employee/card/activate/:id` | Média-alta (bundle; método do código) |
| Cartão | `EMPLOYEE.XPAYS.APPLE_WALLET_EXTENSION_TOKEN` | ? | `/employee/card/apple-wallet-extension-token` | Média (path no bundle; método por confirmar) |
| Cartão | `EMPLOYEE.CARD.LOCK` | PATCH | `/employee/card/lock/:id` | Média-alta (bundle; método do código) |
| Cartão | `EMPLOYEE.CARD.PIN.ONE_TIME_TOKEN` | ? | `/employee/card/pin/one-time-token` | Média (path no bundle; método por confirmar) |
| Cartão | `EMPLOYEE.CARD.PIN.SET_OLD` | ? | `/employee/card/pin/set` | Média (path no bundle; método por confirmar) |
| Cartão | `EMPLOYEE.CARD.REQUEST_PIN_SMS` | POST | `/employee/card/request-pin-sms/:id` | Média-alta (bundle; método do código) |
| Cartão | `EMPLOYEE.XPAYS.TIME_BASED_OTP` | ? | `/employee/card/time-based-otp` | Média (path no bundle; método por confirmar) |
| Cartão | `EMPLOYEE.CARD.UNLOCK` | PATCH | `/employee/card/unlock/:id` | Média-alta (bundle; método do código) |
| Cartão | `EMPLOYEE.CARD.CARDS` | GET | `/employee/cards` | Alta (usado em clientes open-source) |
| Cartão | `CARD_ENDPOINTS.SENSITIVE_DETAILS` | POST | `/employee/cards/:id/sensitive-details` | Média-alta (bundle; método do código) |
| Cartão | `CARD_ENDPOINTS.SENSITIVE_PIN` | POST | `/employee/cards/:id/sensitive-pin` | Média-alta (bundle; método do código) |
| Cartão | `LOYALTY_PROGRAMS.CARDS` | POST | `/employee/loyalty-programs/:program_slug/cards` | Média-alta (bundle; método do código) |
| Compensação / plafond flex | `EMPLOYEE.COMPENSATION.ROOT` | GET | `/employee/compensation` | Alta (usado em clientes open-source) |
| Compensação / plafond flex | `EMPLOYEE.COMPENSATION.BENEFITS.ATTRIBUTIONS.ROOT` | GET | `/employee/compensation/benefits/:category_slug/attributions` | Média-alta (bundle; método do código) |
| Compensação / plafond flex | `EMPLOYEE.COMPENSATION.BENEFITS.ATTRIBUTIONS.ROLLOVER_BY_ID` | PATCH | `/employee/compensation/benefits/:category_slug/attributions/:id/rollover` | Média-alta (bundle; método do código) |
| Compensação / plafond flex | `EMPLOYEE.COMPENSATION.BENEFITS.ATTRIBUTIONS.ROLLOVER` | GET, PATCH | `/employee/compensation/benefits/:category_slug/attributions/rollover` | Média-alta (bundle; método do código) |
| Compensação / plafond flex | `EMPLOYEE.COMPENSATION.PERIODS` | GET | `/employee/compensation/periods` | Média-alta (bundle; método do código) |
| Compensação / plafond flex | `EMPLOYEE.COMPENSATION.SPENDING_BREAKDOWN` | GET | `/employee/compensation/spending-breakdown` | Média-alta (bundle; método do código) |
| Compensação / plafond flex | `EMPLOYEE.FLEXIBLE_BENEFITS.BENEFITS.SUMMARY` | GET | `/employee/flexible-benefits/benefits/:slug/summary` | Média-alta (bundle; método do código) |
| Compensação / plafond flex | `EMPLOYEE.FLEXIBLE_BENEFITS.ROLLOVER` | GET | `/employee/flexible-benefits/rollover` | Média-alta (bundle; método do código) |
| Descontos | `API_ROUTES.DISCOUNTS (legacy)` | GET | `/employee/discounts` | Média-alta (bundle; método do código) |
| Descontos | `API_ROUTES.PROMO_CODE (legacy)` | POST | `/employee/discounts/promo-code` | Média-alta (bundle; método do código) |
| Descontos | `V2.EMPLOYEE.DISCOUNTS.ROOT` | GET | `/v2/employee/discounts` | Média-alta (bundle; método do código) |
| Descontos | `V2.EMPLOYEE.DISCOUNTS.CODE` | POST | `/v2/employee/discounts/:id/code` | Média-alta (bundle; método do código) |
| Flexpay (EWA) | `EMPLOYEE.SALARY.EWA.DETAILS` | GET | `/employee/salary/ewa` | Média-alta (bundle; método do código) |
| Flexpay (EWA) | `EMPLOYEE.SALARY.EWA.CALENDAR` | GET | `/employee/salary/ewa/calendar` | Média-alta (bundle; método do código) |
| Flexpay (EWA) | `EMPLOYEE.SALARY.EWA.REQUEST` | POST | `/employee/salary/ewa/request` | Média-alta (bundle; método do código) |
| Flexpay (EWA) | `EMPLOYEE.SALARY.EWA.REQUESTS` | ? | `/employee/salary/ewa/requests` | Média (path no bundle; método por confirmar) |
| Flexpay (EWA) | `EMPLOYEE.SALARY.EWA.SCHEDULE` | DELETE, PUT | `/employee/salary/ewa/scheduling` | Média-alta (bundle; método do código) |
| Flexpay (EWA) | `EMPLOYEE.SALARY.EWA.SCHEDULE_CONFIRM` | POST | `/employee/salary/ewa/scheduling/confirm` | Média-alta (bundle; método do código) |
| Flexpay (EWA) | `EMPLOYEE.SALARY.EWA.SCHEDULE_VALIDATE` | POST | `/employee/salary/ewa/scheduling/validate` | Média-alta (bundle; método do código) |
| Marketplace (Apple, lojas) | `EMPLOYEE.MARKETPLACE.PRODUCT.LAUNCH_STORE` | POST | `/employee/marketplace/:productSlug/launch` | Média-alta (bundle; método do código) |
| Marketplace (Apple, lojas) | `EMPLOYEE.MARKETPLACE.APPLE.STORES.APPLE.PRODUCTS.DETAIL` | GET | `/employee/marketplace/apple/stores/apple/products/:encodedReference` | Média-alta (bundle; método do código) |
| Notificações / spotlights / app | `EMPLOYEE.ACTIONS` | GET | `/employee/actions` | Média-alta (bundle; método do código) |
| Notificações / spotlights / app | `EMPLOYEE.FEATURES` | GET | `/employee/features` | Média-alta (bundle; método do código) |
| Notificações / spotlights / app | `EMPLOYEE.NOTIFICATIONS.TOKEN` | ? | `/employee/notifications/tokens` | Média (path no bundle; método por confirmar) |
| Notificações / spotlights / app | `EMPLOYEE.SPOTLIGHTS.ROOT` | GET | `/employee/spotlights` | Média-alta (bundle; método do código) |
| Notificações / spotlights / app | `EMPLOYEE.SPOTLIGHTS.NOTIFICATIONS.INACTIVATE` | POST | `/employee/spotlights/notifications/:notification_id/inactivate` | Média-alta (bundle; método do código) |
| Notificações / spotlights / app | `V2.EMPLOYEE.CMS.QUERY` | GET | `/v2/employee/cms/query` | Média-alta (bundle; método do código) |
| Notificações / spotlights / app | `V2.EMPLOYEE.SPOTLIGHTS.ROOT` | GET | `/v2/employee/spotlights` | Média-alta (bundle; método do código) |
| Notificações / spotlights / app | `V2.EMPLOYEE.SPOTLIGHTS.SEEN` | POST | `/v2/employee/spotlights/:id/seen` | Média-alta (bundle; método do código) |
| Operações / atividade | `EMPLOYEE.OPERATIONS.ROOT` | GET | `/employee/operations` | Alta (usado em clientes open-source) |
| Operações / atividade | `EMPLOYEE.OPERATIONS.DETAIL` | GET | `/employee/operations/:id` | Média-alta (bundle; método do código) |
| Operações / atividade | `EMPLOYEE.OPERATIONS.VOUCHER` | GET | `/employee/operations/:id/files` | Média-alta (bundle; método do código) |
| Operações / atividade | `V2.EMPLOYEE.OPERATIONS.ROOT` | GET | `/v2/employee/operations` | Média-alta (bundle; método do código) |
| Operações / atividade | `OPERATIONS_ENDPOINTS.V2_DETAIL` | GET | `/v2/employee/operations/:id` | Média-alta (bundle; método do código) |
| Outros / genéricos | `CATALOG.PRODUCTS.CALCULATE_FEES` | POST | `/catalog/products/:productId/calculate-fees` | Média-alta (bundle; método do código) |
| Outros / genéricos | `EXTERNAL_INTEGRATIONS` | GET | `/external-integrations` | Média-alta (bundle; método do código) |
| Outros / genéricos | `FORMS` | GET | `/forms/:id` | Média-alta (bundle; método do código) |
| Outros / genéricos | `GENERIC_DOCUMENTS` | GET | `/generic-documents/:language/:slug` | Média-alta (bundle; método do código) |
| Outros / genéricos | `NPS.ROOT` | GET | `/nps` | Média-alta (bundle; método do código) |
| Outros / genéricos | `NPS.DISMISS` | POST | `/nps/dismiss` | Média-alta (bundle; método do código) |
| Outros / genéricos | `NPS.SCORES` | POST | `/nps/scores` | Média-alta (bundle; método do código) |
| Outros / genéricos | `V2.EMPLOYEE.CATALOGUE.ROOT` | GET | `/v2/employee/catalogue` | Média-alta (bundle; método do código) |
| Outros / genéricos | `V2.EMPLOYEE.CATALOGUE.BALANCES` | GET | `/v2/employee/catalogue/:id/balances` | Média-alta (bundle; método do código) |
| Outros / genéricos | `V2.EMPLOYEE.FORMS.DETAIL` | GET | `/v2/employee/forms/:id` | Média-alta (bundle; método do código) |
| Outros / genéricos | `V2.EMPLOYEE.FORMS.SUBMISSIONS` | POST | `/v2/employee/forms/:id/submissions` | Média-alta (bundle; método do código) |
| Pedidos / reembolsos / encomendas | `EMPLOYEE.MARKETPLACE.APPLE.ORDERS.DETAIL` | GET | `/employee/marketplace/apple/orders/:orderId` | Média-alta (bundle; método do código) |
| Pedidos / reembolsos / encomendas | `EMPLOYEE.MARKETPLACE.APPLE.ORDERS.CANCEL` | POST | `/employee/marketplace/apple/orders/:orderId/cancel` | Média-alta (bundle; método do código) |
| Pedidos / reembolsos / encomendas | `EMPLOYEE.MARKETPLACE.APPLE.STORES.APPLE.ORDERS` | POST | `/employee/marketplace/apple/stores/apple/orders` | Média-alta (bundle; método do código) |
| Pedidos / reembolsos / encomendas | `EMPLOYEE.ORDERS.ROOT` | GET, POST | `/employee/orders/:category` | Média-alta (bundle; método do código) |
| Pedidos / reembolsos / encomendas | `EMPLOYEE.ORDERS.DETAIL` | DELETE, GET, PATCH | `/employee/orders/:category/:id` | Média-alta (bundle; método do código) |
| Pedidos / reembolsos / encomendas | `EMPLOYEE.ORDERS.TOP_UP` | POST | `/employee/orders/:category/topup` | Média-alta (bundle; método do código) |
| Pedidos / reembolsos / encomendas | `EMPLOYEE.ORDERS.CASHOUTS` | POST | `/employee/orders/cashouts` | Média-alta (bundle; método do código) |
| Pedidos / reembolsos / encomendas | `EMPLOYEE.ORDERS.DONATIONS.ROOT` | POST | `/employee/orders/donations` | Média-alta (bundle; método do código) |
| Pedidos / reembolsos / encomendas | `EMPLOYEE.ORDERS.DONATIONS.DETAIL` | GET | `/employee/orders/donations/:id` | Média-alta (bundle; método do código) |
| Pedidos / reembolsos / encomendas | `EMPLOYEE.ORDERS.REIMBURSEMENTS.DETAIL` | GET, PUT | `/employee/orders/reimbursements/:category/:id` | Média-alta (bundle; método do código) |
| Pedidos / reembolsos / encomendas | `EMPLOYEE.ORDERS.REIMBURSEMENTS.CANCEL` | POST | `/employee/orders/reimbursements/:category/:id/cancel` | Média-alta (bundle; método do código) |
| Pedidos / reembolsos / encomendas | `EMPLOYEE.ORDERS.REIMBURSEMENTS.FILES` | POST | `/employee/orders/reimbursements/:category/files` | Média-alta (bundle; método do código) |
| Pedidos / reembolsos / encomendas | `EMPLOYEE.RECURRENCE.INSTRUCTIONS` | GET, POST | `/employee/recurrence/instructions` | Média-alta (bundle; método do código) |
| Pedidos / reembolsos / encomendas | `EMPLOYEE.RECURRENCE.INSTRUCTION` | DELETE | `/employee/recurrence/instructions/:id` | Média-alta (bundle; método do código) |
| Pedidos / reembolsos / encomendas | `EMPLOYEE.REIMBURSEMENTS.BENEFICIARIES` | GET | `/employee/reimbursements/:category/beneficiaries` | Média-alta (bundle; método do código) |
| Pedidos / reembolsos / encomendas | `EMPLOYEE.REIMBURSEMENTS.REIMBURSABLE_ITEMS` | GET | `/employee/reimbursements/reimbursable-items` | Média-alta (bundle; método do código) |
| Pedidos / reembolsos / encomendas | `REQUESTS.DETAIL` | GET | `/v2/employee/requests/:id` | Média-alta (bundle; método do código) |
| Pedidos / reembolsos / encomendas | `REQUESTS.CANCELLATION` | POST | `/v2/employee/requests/:id/cancellation` | Média-alta (bundle; método do código) |
| Perfil / empresa / família / documentos | `EMPLOYEE.DETAIL.ROOT` | GET, PATCH | `/employee/:userId` | Média-alta (bundle; método do código) |
| Perfil / empresa / família / documentos | `EMPLOYEE.DETAIL.PHONE` | PATCH | `/employee/:userId/phone` | Média-alta (bundle; método do código) |
| Perfil / empresa / família / documentos | `EMPLOYEE.DETAIL.PROFILE.ADDRESS_INFORMATION` | PATCH | `/employee/:userId/profile/address-information` | Média-alta (bundle; método do código) |
| Perfil / empresa / família / documentos | `EMPLOYEE.DETAIL.PROFILE.PERSONAL_INFORMATION` | PATCH | `/employee/:userId/profile/personal-information` | Média-alta (bundle; método do código) |
| Perfil / empresa / família / documentos | `EMPLOYEE.DETAIL.REVIEW` | PATCH | `/employee/:userId/review` | Média-alta (bundle; método do código) |
| Perfil / empresa / família / documentos | `EMPLOYEE.DETAIL.UPDATE_EMAIL` | PATCH | `/employee/:userId/update_email` | Média-alta (bundle; método do código) |
| Perfil / empresa / família / documentos | `COMMUNICATION_PREFERENCES.ROOT` | GET | `/employee/communication-preferences` | Média-alta (bundle; método do código) |
| Perfil / empresa / família / documentos | `COMMUNICATION_PREFERENCES.CATEGORY` | PATCH | `/employee/communication-preferences/:category` | Média-alta (bundle; método do código) |
| Perfil / empresa / família / documentos | `EMPLOYEE.COMPANY` | GET | `/employee/company` | Alta (usado em clientes open-source) |
| Perfil / empresa / família / documentos | `EMPLOYEE.FAMILY.ROOT` | GET, PATCH, POST | `/employee/family` | Alta (usado em clientes open-source) |
| Perfil / empresa / família / documentos | `EMPLOYEE.FAMILY.DETAIL` | PATCH | `/employee/family/:id` | Média-alta (bundle; método do código) |
| Perfil / empresa / família / documentos | `EMPLOYEE.IDENTIFICATIONS.ROOT` | POST | `/employee/identifications` | Média-alta (bundle; método do código) |
| Perfil / empresa / família / documentos | `EMPLOYEE.IDENTIFICATIONS.DETAIL` | GET | `/employee/identifications/:documentType` | Média-alta (bundle; método do código) |
| Perfil / empresa / família / documentos | `EMPLOYEE.TAX_PROFILE` | GET, POST, PUT | `/employee/tax-profile` | Média-alta (bundle; método do código) |
| Poupança / reforma / TFR (IT) | `EMPLOYEE.INVESTMENTS.RETIREMENT_POLICY.DETAIL` | GET | `/employee/investments/retirement-policy/:policyId` | Média-alta (bundle; método do código) |
| Poupança / reforma / TFR (IT) | `EMPLOYEE.PENSION_FUNDS.ROOT` | GET | `/employee/pension-funds` | Média-alta (bundle; método do código) |
| Poupança / reforma / TFR (IT) | `EMPLOYEE.PENSION_FUNDS.CONTRIBUTION` | POST | `/employee/pension-funds/contribution` | Média-alta (bundle; método do código) |
| Poupança / reforma / TFR (IT) | `EMPLOYEE.SAVINGS` | GET | `/employee/savings` | Média-alta (bundle; método do código) |
| Poupança / reforma / TFR (IT) | `EMPLOYEE.TFR` | GET, PATCH | `/employee/tfr` | Média-alta (bundle; método do código) |
| Poupança / reforma / TFR (IT) | `EMPLOYEE.TFR_DOCUMENTS` | GET | `/employee/tfr/documents` | Média-alta (bundle; método do código) |
| Poupança / reforma / TFR (IT) | `EMPLOYEE.TFR_DOCUMENTS_GENERATE` | POST | `/employee/tfr/documents/generate` | Média-alta (bundle; método do código) |
| Poupança / reforma / TFR (IT) | `EMPLOYEE.TFR_DOCUMENT` | GET | `/employee/tfr/documents/{id}` | Média-alta (bundle; método do código) |
| Poupança / reforma / TFR (IT) | `EMPLOYEE.TFR_DOCUMENT_UPLOAD` | POST | `/employee/tfr/documents/{id}/upload` | Média-alta (bundle; método do código) |
| Poupança / reforma / TFR (IT) | `EMPLOYEE.TFR_ESTIMATION` | GET | `/employee/tfr/estimation` | Média-alta (bundle; método do código) |
| Poupança / reforma / TFR (IT) | `EMPLOYEE.TFR_OPT_IN` | POST | `/employee/tfr/opt-in` | Média-alta (bundle; método do código) |
| Refeição (meal) / créditos / rede | `EMPLOYEE.CHARGES.ROOT` | ? | `/employee/charges` | Média (path no bundle; método por confirmar) |
| Refeição (meal) / créditos / rede | `EMPLOYEE.CHARGES.RETRY` | POST | `/employee/charges/:chargeId/external-card/retry` | Média-alta (bundle; método do código) |
| Refeição (meal) / créditos / rede | `EMPLOYEE.CREDITS.ROOT` | GET | `/employee/credits` | Média-alta (bundle; método do código) |
| Refeição (meal) / créditos / rede | `EMPLOYEE.CREDITS.CONFIG.AUTO_RECHARGE` | DELETE, GET, PATCH, POST | `/employee/credits/config/auto-recharge` | Média-alta (bundle; método do código) |
| Refeição (meal) / créditos / rede | `EMPLOYEE.CREDITS.WITHDRAWAL` | POST | `/employee/credits/withdrawal` | Média-alta (bundle; método do código) |
| Refeição (meal) / créditos / rede | `EMPLOYEE.ESTABLISHMENTS.ROOT` | GET | `/employee/establishments` | Média-alta (bundle; método do código) |
| Refeição (meal) / créditos / rede | `EMPLOYEE.ESTABLISHMENTS.DETAIL` | GET | `/employee/establishments/:id` | Média-alta (bundle; método do código) |
| Refeição (meal) / créditos / rede | `EMPLOYEE.ESTABLISHMENTS.REQUEST` | POST | `/employee/establishments/request` | Média-alta (bundle; método do código) |
| Refeição (meal) / créditos / rede | `EMPLOYEE.MEAL.CONFIG.ROOT` | GET | `/employee/meal/config` | Média-alta (bundle; método do código) |
| Refeição (meal) / créditos / rede | `EMPLOYEE.MEAL.CONFIG.FRINGE_OVERLAP` | PATCH | `/employee/meal/config/fringe-overlap` | Média-alta (bundle; método do código) |
| Refeição (meal) / créditos / rede | `EMPLOYEE.MEAL.CONFIG.SINGLE_TRANSACTION` | POST | `/employee/meal/config/single-transaction` | Média-alta (bundle; método do código) |
| Refeição (meal) / créditos / rede | `EMPLOYEE.NETWORKS.REQUEST` | POST | `/employee/networks/establishments/request` | Média-alta (bundle; método do código) |
| Refeição (meal) / créditos / rede | `EMPLOYEE.PAYMENTS.METHODS.ROOT` | GET | `/employee/payments/methods` | Média-alta (bundle; método do código) |
| Refeição (meal) / créditos / rede | `EMPLOYEE.PAYMENTS.METHODS.DELETE` | DELETE | `/employee/payments/methods/:paymentMethodId` | Média-alta (bundle; método do código) |
| Refeição (meal) / créditos / rede | `EMPLOYEE.PAYMENTS.METHODS.PAYMENT_REQUEST` | POST | `/employee/payments/methods/:paymentMethodId/payment-request` | Média-alta (bundle; método do código) |
| Refeição (meal) / créditos / rede | `EMPLOYEE.PAYMENTS.METHODS.SETUP` | POST | `/employee/payments/methods/setup` | Média-alta (bundle; método do código) |
| Saldos e movimentos | `EMPLOYEE.MOVEMENTS.ROOT` | GET | `/employee/movements` | Alta (usado em clientes open-source) |
| Saldos e movimentos | `EMPLOYEE.MOVEMENTS.HISTORY` | GET | `/employee/movements/history` | Média-alta (bundle; método do código) |
| Saldos e movimentos | `EMPLOYEE.POCKETS` | GET | `/employee/pockets` | Alta (usado em clientes open-source) |
| Saldos e movimentos | `V2.EMPLOYEE.BALANCES` | GET | `/v2/employee/balances` | Média-alta (bundle; método do código) |
| Seguros | `INSURANCE_ENDPOINTS.OPERATIONS` | GET | `/employee/insurance/operations` | Média-alta (bundle; método do código) |
| Seguros | `EMPLOYEE.INSURANCES.POLICY_OPERATOR` | GET | `/employee/insurance/policies/:policy_id/operator` | Média-alta (bundle; método do código) |
| Seguros | `EMPLOYEE.INSURANCES.ROOT` | GET | `/employee/insurances` | Média-alta (bundle; método do código) |
| Seguros | `EMPLOYEE.INSURANCES.POLICY` | GET | `/employee/insurances/:id` | Média-alta (bundle; método do código) |
| Seguros | `EMPLOYEE.INSURANCES.COVERED_MEMBER` | GET, PATCH, POST | `/employee/insurances/:id/:familyMemberId` | Média-alta (bundle; método do código) |
| Seguros | `EMPLOYEE.INSURANCES.NOT_COVERED_MEMBERS` | GET | `/employee/insurances/:id/family_members_not_included` | Média-alta (bundle; método do código) |
| Seguros | `EMPLOYEE.INSURANCES.PAYROLL_PAYMENTS` | GET | `/employee/insurances/:id/payroll-payments` | Média-alta (bundle; método do código) |
| Seguros | `EMPLOYEE.INSURANCES.DUPLICATED_FAMILY_MEMBERS` | GET | `/employee/insurances/duplicated-family-members` | Média-alta (bundle; método do código) |
| Seguros | `EMPLOYEE.INSURANCES.REMOVE_PERSON_FROM_POLICY` | POST | `/employee/insurances/exclusions` | Média-alta (bundle; método do código) |
| Seguros | `EMPLOYEE.INSURANCES.CONFIRM_OPT_IN` | POST | `/employee/insurances/opt-in/confirm` | Média-alta (bundle; método do código) |
| Seguros | `EMPLOYEE.INSURANCES.OPT_IN_ELIGIBILITY` | GET | `/employee/insurances/opt-in/eligible` | Média-alta (bundle; método do código) |
| Seguros | `EMPLOYEE.INSURANCES.PLAN_ESTIMATIONS` | POST | `/employee/insurances/opt-in/estimate` | Média-alta (bundle; método do código) |
| Seguros | `EMPLOYEE.INSURANCES.AVAILABLE_OPTIONS` | GET | `/employee/insurances/opt-in/options` | Média-alta (bundle; método do código) |
| Seguros | `EMPLOYEE.INSURANCES.REMOVE_FROM_POLICY` | POST | `/employee/insurances/opt-out` | Média-alta (bundle; método do código) |
| Seguros | `EMPLOYEE.INSURANCES.PLAN_SIMULATION` | POST | `/employee/insurances/simulation` | Média-alta (bundle; método do código) |
| Seguros | `EMPLOYEE.INSURANCES.PLAN_CONFIRMATION` | POST | `/employee/insurances/simulation/confirm` | Média-alta (bundle; método do código) |
| Seguros | `EMPLOYEE.INSURANCES.PLAN_ELIGIBILITY` | POST | `/employee/insurances/simulation/eligibility` | Média-alta (bundle; método do código) |
| Seguros | `EMPLOYEE.INSURANCES.UPGRADE_OPTIONS` | GET, POST | `/employee/insurances/upgrade-options` | Média-alta (bundle; método do código) |
| Vouchers (creche, educação, mobilidade) | `EMPLOYEE.BUDGETS.VOUCHERS.CHILDCARE` | POST | `/employee/budgets/:budgetEmployeeId/vouchers/childcare` | Média-alta (bundle; método do código) |
| Vouchers (creche, educação, mobilidade) | `EMPLOYEE.VOUCHERS.ROOT` | GET, POST | `/employee/vouchers/:type` | Média-alta (bundle; método do código) |
| Vouchers (creche, educação, mobilidade) | `EMPLOYEE.VOUCHERS.DETAIL` | GET | `/employee/vouchers/:type/:id` | Média-alta (bundle; método do código) |
| Vouchers (creche, educação, mobilidade) | `EMPLOYEE.VOUCHERS.BALANCE` | GET | `/employee/vouchers/balance` | Média-alta (bundle; método do código) |
| Welfare (IT) / fringe | `EMPLOYEE.WELFARE.ALLOCATIONS.ROOT` | GET | `/employee/welfare/allocations` | Média-alta (bundle; método do código) |
| Welfare (IT) / fringe | `EMPLOYEE.WELFARE.ALLOCATION` | POST | `/employee/welfare/allocations` | Média-alta (bundle; método do código) |
| Welfare (IT) / fringe | `EMPLOYEE.WELFARE.ALLOCATIONS.DETAIL` | DELETE | `/employee/welfare/allocations/:id` | Média-alta (bundle; método do código) |
| Welfare (IT) / fringe | `EMPLOYEE.WELFARE.ALLOCATION_DETAIL` | ? | `/employee/welfare/allocations/:id` | Média (path no bundle; método por confirmar) |
| Welfare (IT) / fringe | `EMPLOYEE.WELFARE.ALLOCATIONS.INVOICE` | POST | `/employee/welfare/allocations/:id/invoice` | Média-alta (bundle; método do código) |
| Welfare (IT) / fringe | `EMPLOYEE.WELFARE.ALLOCATIONS.COUNT` | GET | `/employee/welfare/allocations/count` | Média-alta (bundle; método do código) |
| Welfare (IT) / fringe | `EMPLOYEE.WELFARE.BALANCE` | GET | `/employee/welfare/balance` | Média-alta (bundle; método do código) |
| Welfare (IT) / fringe | `EMPLOYEE.WELFARE.BENEFICIARIES` | GET | `/employee/welfare/beneficiaries` | Média-alta (bundle; método do código) |
| Welfare (IT) / fringe | `EMPLOYEE.WELFARE.CATEGORIES` | GET | `/employee/welfare/categories` | Média-alta (bundle; método do código) |
| Welfare (IT) / fringe | `EMPLOYEE.WELFARE.CONFIG.ROOT` | GET | `/employee/welfare/config` | Média-alta (bundle; método do código) |
| Welfare (IT) / fringe | `EMPLOYEE.WELFARE.CONFIG.AUTO_CONVERT` | PATCH | `/employee/welfare/config/auto-convert` | Média-alta (bundle; método do código) |
| Welfare (IT) / fringe | `EMPLOYEE.WELFARE.FRINGE_TOPUP` | POST | `/employee/welfare/fringe/topup` | Média-alta (bundle; método do código) |
| Welfare (IT) / fringe | `EMPLOYEE.WELFARE.FRINGE_TOPUP_SIMULATE` | POST | `/employee/welfare/fringe/topup/simulate` | Média-alta (bundle; método do código) |