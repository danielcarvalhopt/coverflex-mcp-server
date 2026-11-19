# Coverflex: inventário de funcionalidades e API (lado do colaborador)

_Pesquisa feita a 19/11/2026 (hora de Zurique). Não houve login em nenhuma conta nem se usaram credenciais._

**Fontes:** (1) clientes open-source no GitHub, alguns deles validados contra a API real; (2) o bundle JS **público** da web app `my.coverflex.com` (Expo/React Native Web, versão `1.920.1`), que contém o mapa completo de endpoints `MENHIR_ENDPOINTS`, os interceptores HTTP e os mocks MSW; (3) o bundle público do portal de empresa `people.coverflex.com`; (4) o site, o pricing e anúncios de emprego da Coverflex; (5) transcrições da agente "Menina do Coverflex".

**Legenda de confiança**
- **Alta**: endpoint usado em clientes de terceiros que funcionam contra a API real.
- **Média-alta**: path e método HTTP tirados diretamente do código do bundle de produção (chamadas `menhirClient.get/post/...` e handlers de mock `http.get/post/...`). Ainda não foi testado ao vivo.
- **Média**: o path existe no bundle, mas o método não foi determinado.
- **Inferido**: dedução minha; está marcado como tal.

## 1. Resumo da arquitetura
- **API principal (nome interno "menhir")**: `https://menhir-api.coverflex.com/api`. É REST/JSON, **não GraphQL**: o bundle não tem qualquer referência a GraphQL. Os erros vêm no formato Phoenix `{"errors":{...}}`.
- O backend é **Elixir/Phoenix + PostgreSQL**, em AWS e Kubernetes, segundo os anúncios de emprego ([Built In](https://builtin.com/job/software-engineer-backend/10698890), [Teamtailor](https://coverflex.teamtailor.com/jobs/8478694-platform-security-engineer)).
- O frontend é **React Native + Expo**, e a mesma base de código serve web, iOS e Android. Faz os pedidos com axios (`withCredentials: true`) e usa React Query.
- Prefixos de rota:
  - `/employee/*`: app do colaborador.
  - `/v2/employee/*`: nova plataforma de produtos/catálogo, com operações v2, formulários, CMS e descontos.
  - `/business/*` e `/v2/business/*`: portal da empresa/RH (`people.coverflex.com`).
  - `/candidate/*`: offer letters.
  - `/salary-transparency/*`: produto de transparência salarial.
  - `/users/*`: reset de password e pedido de convite.
- **API de IA**: `https://ai.coverflex.com`, com endpoints `/coverflexai*` e `/api/v1/ai/*`. Usa o header `x-coverflex-ai-language` e `x-coverflex-ai-capabilities: reply-chunks` (streaming). Existe ainda um webhook n8n: `https://n8n-platform-webhooks.coverflex.com/webhook/coverflexai/chat/upsell/plan`.
- **Outros hosts**: `events.coverflex.com` (proxy Amplitude, região EU), `static.coverflex.com` (assets) e `help.coverflex.com` / `aiuto.coverflex.com` (Zendesk). A observabilidade é Datadog RUM.
- **Não existe API pública nem documentação para developers.** O pricing só menciona integrações HRIS/Payroll e SSO no plano Total ([pricing](https://www.coverflex.com/en-pt/pricing)).

## 2. Autenticação (confirmada por 4 clientes independentes e pelo bundle)

**Base:** `https://menhir-api.coverflex.com/api/employee`

**Headers enviados pela web app** (interceptor `setHeaders`):
```
Authorization: Bearer <access_token>
x-coverflex-version: 1.920.1        # versão da app; clientes antigos usam 1.218.3 / 1.462.0 e continuam a funcionar
x-coverflex-channel: web
x-coverflex-language: pt-PT | en-GB | es-ES | it-IT
x-coverflex-rum-session-id: <uuid>   # id de sessão Datadog
x-coverflex-sca-token: Bearer <sca_token>   # só em operações protegidas por SCA
Accept: application/json, text/plain, */*
```
O cliente Go `tembleking/coverflex-mcp` só envia `Authorization` e `Content-Type`, e mesmo assim funciona. **Inferido:** os headers `x-coverflex-*` são recomendados mas não obrigatórios. A memória técnica do repo HA diz o contrário (que dão 4xx sem eles), por isso convém enviá-los sempre.

**Fluxo de login:**
1. `POST /employee/sessions` com `{email, password, user_agent_token?}`:
   - **201** `{token, refresh_token}`: entrou sem OTP (o dispositivo é de confiança).
   - **202** `{otp_channel:"sms", phone_last_digits}`: é preciso OTP.
2. `POST /employee/sessions` com `{email, password, otp}` → **201** `{token, refresh_token}`.
3. `POST /employee/sessions/trust-user-agent`, com `Authorization: Bearer <token>` e sem body → `{token, refresh_token, user_agent_token}`. O `user_agent_token` dura cerca de 90 dias e permite saltar o OTP nos logins seguintes.
4. Renovação: `POST /employee/sessions/renew`, com `Authorization: Bearer <refresh_token>` e body null → `{"data":{"access_token","refresh_token"}}`. O access token dura cerca de 30 min e o refresh cerca de 7 dias, com rotação.
5. Logout: `DELETE /employee/sessions` (método visto nos mocks).

**Variantes:**
- SSO: `POST /employee/sessions/sso/authorize {grant, state}` e `/sso/authenticate`.
- Registo por convite: `POST /employee/registration {registration:{invitation_code, password|phone_number}}`. Pode devolver 202 `PHONE_REQUIRED` / `OTP_REQUIRED`.
- Troca de empresa (multi-conta): `GET /employee/accounts` e `POST /employee/accounts/switch {company_id}`.
- Reset de password: `POST/PATCH /users/password_reset`.

**SCA (Strong Customer Authentication)**, para operações sensíveis como ver o PAN/PIN, pagamentos e algumas submissões:
- A API responde **401** com `WWW-Authenticate: SCA ... claim=<claim>` e body `{operation_id, otp_channel, send_to}`.
- A app chama `POST /employee/sca/send-otp` (body por confirmar) e depois `POST /employee/sca/authenticate {action, otp, operation_id}` → `{token}`.
- Esse token é enviado como `x-coverflex-sca-token: Bearer <token>` e o pedido original é repetido.
- **429** também pode abrir o modal de SCA.
- Isto bate com a experiência da Menina do Coverflex: às vezes aparece um "código SMS" a meio de uma submissão.

**Token na web:** fica em `localStorage["cvrflx_flightdeck_token"]` (visto no repo `ilbonte/coverflex-downloader`).

## 3. Funcionalidades → endpoints (lado do colaborador, salvo indicação)

| Funcionalidade | Lado | Endpoints principais (método path) | Fonte | Confiança |
|---|---|---|---|---|
| Login / OTP / dispositivo de confiança / refresh / logout | Colaborador | POST `/employee/sessions`; POST `/sessions/trust-user-agent`; POST `/sessions/renew`; DELETE `/sessions` | coverflex-mcp, HA, iOS widget, bundle | Alta |
| SCA (OTP por SMS para ações sensíveis) | Colaborador | POST `/employee/sca/send-otp`; POST `/employee/sca/authenticate` | bundle | Média-alta |
| Multi-empresa | Colaborador | GET `/employee/accounts`; POST `/employee/accounts/switch` | bundle | Média-alta |
| Saldos (pockets: meals, benefits, budgets…) | Colaborador | GET `/employee/pockets`; GET `/v2/employee/balances` | HA, iOS widget, downloader, bundle | Alta (v1) / Média-alta (v2) |
| Movimentos do cartão refeição | Colaborador | GET `/employee/movements?pocket_id=&filters[movement_from]=&filters[movement_to]=&filters[subcategory_in/not_in][]=&filters[pockets_in]=&page=&per_page=&pagination=no`; GET `/employee/movements/history` | HA, sure-sync, downloader, bundle | Alta |
| Atividade de benefícios (operations) | Colaborador | GET `/employee/operations?page&per_page&pagination&usage=all&filters[type|category|category_not_in|executed_from|executed_to|pocket_id_in|source_id_in|budget_id]`; GET `/employee/operations/:id`; GET `/employee/operations/:id/files` (comprovativo em blob); GET `/v2/employee/operations?results_per_page&filters[source_id|product_spec_id|usage_spec_id|inserted_from|inserted_to]`; GET `/v2/employee/operations/:id` | coverflex-mcp, downloader, bundle | Alta / Média-alta |
| Cartão: listar e detalhe | Colaborador | GET `/employee/card`; GET `/employee/cards` | HA, coverflex-mcp | Alta |
| Cartão: pedir cartão (virtual ou físico) e morada de envio | Colaborador | POST `/employee/card {card:{holder_name}}` (`?validate=true` para validar); POST `/employee/card/:id {card:{shipping_address,holder_name}}` | bundle | Média-alta |
| Cartão: ativar / bloquear / desbloquear | Colaborador | PATCH `/employee/card/activate/:id`; PATCH `/card/lock/:id`; PATCH `/card/unlock/:id` | bundle | Média-alta |
| Cartão: PIN | Colaborador | POST `/employee/card/request-pin-sms/:id`; POST `/employee/card/:cardId/pin {encrypted_pin, iv, session_id}`; `/card/pin/one-time-token`; `/card/pin/set` (antigo) | bundle | Média-alta (os dois últimos: Média) |
| Cartão: ver PAN/CVV/PIN (encriptado, exige SCA) | Colaborador | POST `/employee/cards/:id/sensitive-details`; POST `/employee/cards/:id/sensitive-pin` | bundle | Média-alta |
| Cartão: 3-D Secure (aprovar compras online na app) | Colaborador | GET `/employee/card/3d-secure`; PATCH `/card/3d-secure/:authorizationId/approve`; PATCH `/.../reject` | bundle | Média-alta |
| Apple Pay / wallets | Colaborador | `/employee/card/apple-wallet-extension-token`; `/employee/card/time-based-otp` | bundle | Média |
| Refeição: configuração e estratégia de pagamento | Colaborador | GET `/employee/meal/config`; POST `/meal/config/single-transaction`; PATCH `/meal/config/fringe-overlap` | bundle | Média-alta |
| Refeição: créditos (carregar, auto-recarga, levantar) e cartões externos | Colaborador | GET `/employee/credits`; GET/POST/PATCH/DELETE `/credits/config/auto-recharge`; POST `/credits/withdrawal`; GET `/employee/payments/methods`; POST `/payments/methods/setup`; POST `/payments/methods/:id/payment-request`; DELETE `/payments/methods/:id`; `/employee/charges` (método ?); POST `/charges/:chargeId/external-card/retry` | bundle | Média-alta |
| Rede de estabelecimentos (meal network, escolas, creches) | Colaborador | GET `/employee/establishments?filters[type_slug]&filters[name]`; GET `/establishments/:id`; POST `/establishments/request`; POST `/employee/networks/establishments/request` | bundle | Média-alta |
| Cartões de fidelização (ex.: Continente) | Colaborador | POST `/employee/loyalty-programs/:program_slug/cards {card_number}` | bundle | Média-alta |
| Plafond flexível / compensação (resumo, períodos, breakdown, rollover) | Colaborador | GET `/employee/compensation`; GET `/compensation/periods`; GET `/compensation/spending-breakdown?filters`; GET `/compensation/benefits/:category_slug/attributions`; GET/PATCH `.../attributions/rollover`; PATCH `.../attributions/:id/rollover`; GET `/employee/flexible-benefits/benefits/:slug/summary`; GET `/flexible-benefits/rollover` | coverflex-mcp (compensation), bundle | Alta / Média-alta |
| Benefícios (saúde, educação, tecnologia, transportes, ginásio, seniores, estacionamento, doações…) | Colaborador | GET `/employee/benefits`; GET `/benefits/:slug`; GET `/benefits/:slug/products`; GET/PUT `/benefits/opt-in`; GET `/employee/products`; v2: GET `/v2/employee/products?product_group_id`, `/v2/employee/products/:id`, `/:id/balances`, `/v2/employee/catalogue`, `/catalogue/:id/balances`, `/v2/employee/activation/usages` | coverflex-mcp, bundle | Alta (benefits) / Média-alta |
| **Reembolsos com fatura** (Tecnologia, Saúde, Educação…) | Colaborador | POST `/employee/orders/reimbursements/:category/files` (multipart; **cria a order** e devolve `order_id`); PUT `/employee/orders/reimbursements/:category/:id` (multipart: `amount, purchased_at, description, vat_amount, invoice_number, fiscal_year, beneficiary_person_id, education_level, budget_employee_id, reimbursable_item_id, custom_fields, confirm_reimbursement_creation, support_files[]`); GET `/.../:category/:id`; POST `/.../:category/:id/cancel`; GET `/employee/reimbursements/reimbursable-items?type&filters[name]`; GET `/employee/reimbursements/:category/beneficiaries` | bundle (função `P`) | Média-alta |
| Encomendas / pagamentos com saldo (PPR, comunicações, carregamentos, doações, cashout) | Colaborador | GET/POST `/employee/orders/:category` (`{product_id, amount, has_recurrence}` ou `{credits, account_number, holder_tax_id}` para comunicações); GET/PATCH/DELETE `/orders/:category/:id`; POST `/orders/:category/topup {policy_id, amount, confirm_investment_topup}`; POST `/orders/cashouts`; POST/GET `/orders/donations[/:id]`; GET/POST `/employee/recurrence/instructions`; DELETE `/recurrence/instructions/:id`; GET `/v2/employee/requests/:id`; POST `/v2/employee/requests/:id/cancellation` | bundle | Média-alta |
| Vouchers (creche/childcare, educação, mobilidade Bolt) | Colaborador | GET/POST `/employee/vouchers/:type`; GET `/vouchers/:type/:id`; GET `/vouchers/balance`; POST `/employee/budgets/:budgetEmployeeId/vouchers/childcare` | bundle | Média-alta |
| Budgets atribuídos pela empresa (candidaturas, despesas) | Colaborador | GET `/employee/budgets`; GET `/budgets/:id`; GET `/budgets/:id/budget_employees`; GET `/budgets/:id/budget_employees/:beId/expenses/:expenseId`; GET/POST `/budgets/:beId/member`; GET `/budgets/applications`; POST `/budgets/applications/files`; GET `/budgets/:id/application_template`; POST `/budgets/:id/applications`; GET `/budgets/:id/applications/:appId`; POST `/.../cancel` | bundle | Média-alta |
| Seguro de saúde (apólices, dependentes, upgrade, opt-in/out, simulação) | Colaborador | GET `/employee/insurances`; GET `/insurances/:id`; GET/POST/PATCH `/insurances/:id/:familyMemberId`; GET `/insurances/:id/family_members_not_included`; GET `/insurances/:id/payroll-payments`; GET `/insurances/duplicated-family-members`; GET/POST `/insurances/upgrade-options`; POST `/insurances/opt-out`; POST `/insurances/exclusions`; POST `/insurances/simulation`, `/simulation/eligibility`, `/simulation/confirm`; GET `/insurances/opt-in/options`, `/opt-in/eligible`; POST `/opt-in/estimate`, `/opt-in/confirm`; GET `/employee/insurance/policies/:policy_id/operator`; GET `/employee/insurance/operations` | bundle | Média-alta |
| Poupança e reforma (PPR, fundos de pensões, savings) | Colaborador | GET `/employee/pension-funds?filters[search]`; POST `/pension-funds/contribution`; GET `/employee/investments/retirement-policy/:policyId`; GET `/employee/savings?format&month&year` | bundle | Média-alta |
| Flexpay (EWA: adiantamento de salário já ganho) | Colaborador | GET `/employee/salary/ewa`; GET `/ewa/calendar?frequency`; POST `/ewa/request`; `/ewa/requests` (método ?); PUT/DELETE `/ewa/scheduling`; POST `/ewa/scheduling/validate`, `/ewa/scheduling/confirm` | bundle | Média-alta |
| Marketplace (Apple Store via tecnologia; lojas parceiras) | Colaborador | GET `/employee/marketplace/apple/stores/apple/products/:encodedReference`; POST `/marketplace/apple/stores/apple/orders`; GET `/marketplace/apple/orders/:orderId`; POST `/.../cancel`; POST `/employee/marketplace/:productSlug/launch` | bundle | Média-alta |
| Descontos / cashback / códigos promocionais | Colaborador | GET `/employee/discounts?pagination=no`; POST `/employee/discounts/promo-code {discount_id}`; GET `/v2/employee/discounts`; POST `/v2/employee/discounts/:id/code`; POST `/catalog/products/:productId/calculate-fees` | bundle | Média-alta |
| Perfil (dados pessoais, morada, email, telefone, telefone de segurança) | Colaborador | GET/PATCH `/employee/:userId`; PATCH `/:userId/profile/personal-information`, `/profile/address-information`, `/:userId/phone`, `/:userId/update_email`, `/:userId/review`; POST `/employee/update-email-verification`; GET/PATCH `/employee/security-phone` | bundle | Média-alta |
| Família / dependentes | Colaborador | GET/POST/PATCH `/employee/family`; PATCH `/family/:id` | coverflex-mcp (GET), bundle | Alta / Média-alta |
| Documentos de identificação, perfil fiscal (IRS) | Colaborador | POST `/employee/identifications`; GET `/identifications/:documentType`; GET/POST/PUT `/employee/tax-profile?validate` | bundle | Média-alta |
| Empresa do colaborador e funcionalidades ativas | Colaborador | GET `/employee/company`; GET `/employee/features`; GET `/employee/access-restrictions`; GET `/employee/actions` (tarefas pendentes) | coverflex-mcp (company), bundle | Alta / Média-alta |
| Notificações push, preferências de comunicação, spotlights, NPS | Colaborador | `/employee/notifications/tokens` (registar o token push; método por confirmar); GET `/employee/communication-preferences`; PATCH `/communication-preferences/:category`; GET `/employee/spotlights`; POST `/spotlights/notifications/:id/inactivate`; GET `/v2/employee/spotlights`; POST `/v2/employee/spotlights/:id/seen`; GET `/nps`; POST `/nps/dismiss`, `/nps/scores` | bundle | Média-alta (token: Média) |
| Formulários dinâmicos e CMS | Colaborador | GET `/v2/employee/forms/:id?product_id&usage_id`; POST `/v2/employee/forms/:id/submissions`; GET `/v2/employee/cms/query`; GET `/forms/:id`; GET `/generic-documents/:language/:slug`; GET `/external-integrations` | bundle | Média-alta |
| Welfare (Itália) e fringe benefits | Colaborador (IT) | `/employee/welfare/*` (config, auto-convert, categories, balance, allocations, invoice, beneficiaries, fringe/topup[/simulate]) | bundle | Média-alta |
| TFR (indemnização de fim de contrato, Itália) | Colaborador (IT) | GET/PATCH `/employee/tfr`; GET `/tfr/estimation`; GET `/tfr/documents`; POST `/tfr/documents/generate`; GET `/tfr/documents/:id`; POST `/tfr/documents/:id/upload`; POST `/tfr/opt-in` | bundle | Média-alta |
| Alemanha: occasion gifts e zona do código postal | Colaborador (DE) | `/v2/employee/de/occasion-gifts/*`, `/v2/employee/de/postal-code-zone*` | bundle | Média-alta |
| Coverflex AI (chat, anexos, conversas, sugestões, escalar para humano) | Colaborador | `https://ai.coverflex.com`: POST `/coverflexai`, POST `/coverflexai/attachment`, GET `/coverflexai/greeting`, `/coverflexai/agents`, GET `/coverflexai/suggested-questions`, POST `/coverflexai/feedback`, `/api/v1/ai/agents/coverflexai/chat`, POST `/api/v1/ai/conversations/sync`, GET `/api/v1/ai/conversations/list`, GET `/api/v1/ai/conversations/:id`, GET `/api/v1/ai/user-context`, POST `/api/v1/ai/proactive/evaluate`… | bundle | Média-alta (autenticação na AI API por confirmar) |
| Offer letters / simulação para candidatos | Candidato | `/candidate/auth/exchange`, `/candidate/offers/:offer_id/*` (13 endpoints) | bundle | Média-alta |
| **Portal da empresa / RH** (atribuições de plafond, budgets, aprovação de candidaturas, cartões, faturação, colaboradores, relatórios, transparência salarial) | Empresa | `/business/*` (cerca de 140 paths), `/v2/business/*`, `/salary-transparency/*`; login próprio em `POST /business/sessions` | bundle `people.coverflex.com` | Média (só os paths; os métodos não foram extraídos) |

## 4. Observações de comportamento (da Menina do Coverflex, que usa a UI web)
- Os reembolsos de Tecnologia são submetidos com PDF da fatura, NIF, data, valor e descrição. O saldo de "Benefícios" desce logo e o pedido fica "em curso / à espera de aprovação da empresa".
- A aprovação chega por email ("Your reimbursement request was approved - <ID>"), e o valor é transferido para a conta bancária do colaborador.
- **A data da fatura não pode ser no futuro.** Na prática, o seletor chegou a bloquear o próprio dia: há uma validação de datas no servidor ou na UI.
- A sessão expira com frequência, e o login pede **código SMS** para o telemóvel acabado em 000. Isto é coerente com o OTP de login e com o SCA.
- O histórico (activity) não mostra emitente nem número de fatura, só a categoria e o valor. A deduplicação tem de ser feita por valor e data, ou pelo detalhe da operação (`GET /employee/operations/:id`, cujo payload ainda não foi confirmado).

## 5. Lacunas que só se fecham com captura de tráfego numa sessão autenticada
1. **Payloads e respostas reais** da maioria dos endpoints de escrita: corpos JSON e multipart exatos, campos obrigatórios e códigos de erro (`errors.status`). Isto aplica-se sobretudo a reembolsos, orders, vouchers, insurance, budgets e meal credits.
2. **Valores dos enums**: `:category` dos reembolsos e orders (ex.: `technology`, `health`, `education`…, por agora inferidos), `pocket.type` (`meals`, `benefits`, `budgets`, confirmados em parte), `filters[type]` e `usage` das operations, `subcategory` dos movements (`budget_expiration`, `budget_reset` e `budget_removal` estão confirmados).
3. **Gatilhos do SCA**: que endpoints o pedem, o body de `/sca/send-otp`, os valores de `action` e a validade do `sca_token`.
4. Formato de `sensitive-details` e `sensitive-pin` (cifra com `public_key` e `session_key`). **Recomendo não expor isto num MCP.**
5. Autenticação e streaming da **AI API** (`ai.coverflex.com`): se usa o mesmo bearer do menhir e qual é o formato dos chunks.
6. `notifications/tokens`, `card/pin/one-time-token`, `apple-wallet-extension-token` e `time-based-otp`: métodos e bodies (são sobretudo coisas da app mobile).
7. Paginação real (`pagination=no` vs `page/per_page` vs `results_per_page` em v2) e os limites.
8. Métodos HTTP do lado `/business/*` (fora do âmbito do colaborador).

**Como capturar** (sem automatizar credenciais): o the user faz login em `my.coverflex.com` com o DevTools aberto (Network → filtro `menhir-api`), percorre cada ecrã e exporta um **HAR**. Antes de partilhar o HAR é preciso remover os headers `Authorization` e `x-coverflex-sca-token`. Outra opção é o `mitmproxy` com a app web. Com o HAR, gero os schemas (zod/JSON Schema) e os tipos.

## 6. Melhores fontes
- Bundle web público: `https://my.coverflex.com/_expo/static/js/web/index-68e2901a40b192dff2b5d52633821041.js`, com `MENHIR_ENDPOINTS`, interceptores, SCA e transformers. Os mocks estão em `.../mocks-20240219f74e62d6099ab98fb0cde325.js` (fixtures com formas de resposta). Há cópia local em `/workspace/coverflex/bundle/`.
- Bundle do portal da empresa: `https://people.coverflex.com/_expo/static/js/web/index-04e32158d436f672744c5caffc65da1e.js`, com cópia em `/workspace/coverflex/people/`.
- https://github.com/tembleking/coverflex-mcp: **MCP já existente** em Go, só de leitura, com 7 tools (benefits, cards, company, compensation, family, operations, login OTP).
- https://github.com/netsoft-ruidias/ha-custom-component-coverflex: integração Home Assistant. O ficheiro `.github/MEMORY.md` tem o fluxo de autenticação mais bem documentado (202 → OTP → trust → renew).
- https://github.com/gmcabrita/coverflex-meal-budget-ios-widget (Swift, ativo em novembro de 2026): headers, renew validado ao vivo em novembro de 2026; referencia https://github.com/gmcabrita/run-gmc/tree/49b8808/src/coverflex (inclui descontos).
- https://github.com/ilbonte/coverflex-downloader: operations com `filters[executed_*]` e `usage=all`, movements com `filters[movement_*]`, token em localStorage.
- https://github.com/frederico-apolonia/coverflex-sure-sync (Kotlin): o modelo `Movement` completo e `filters[subcategory_not_in][]`.
- Outros: josecoelhomelo/coverflex-transactions (Node), gonmmarques/coverflex-meals-csv, gmcabrita/coverflex-csv, maxtacu/coverflex-actual, sofiafrocha/coverflex-to-lunchmoney e coverflex-to-firefly-iii, McFrancesinha/CoverFlexToCSV.
- Produto e funcionalidades: https://www.coverflex.com/en-pt/pricing e https://www.coverflex.com/en-pt/terms/privacy-app

## 7. Modelos de dados conhecidos (de clientes de terceiros)
- **Card**: `id, activated_at, expiration_date, format, holder_company_name, holder_name, is_expiring, is_plastic_requested, network, owner_id, pan_last_digits, provider_id, status, version`. No bundle há ainda `sensitive_data{public_key, details, pin_view}`.
- **Pocket**: `id, type (meals|benefits|budget…), balance{amount (cêntimos), currency}, has_movements, owner_id, owner_type, provider_id`.
- **Movement**: `id, name, status, type, description, category, subcategory, amount{amount,currency}, is_debit, pocket_id, pocket{…}, executed_at, merchant_name, balance_before, balance_after, is_transfer_adjustment`. A resposta vem como `{movements:{list:[...]}}`.
- **Operation**: `id, amount, category_slug, description_tag, description_params[{key,value}], executed_at, is_debit, merchant_name, product_slug, status, type`. A resposta vem como `{operations:{list:[...]}}`.
- **Benefit**: `id, name, slug, description, limits{monthly,yearly}, products[{id,name,slug,description,status,type}]`, em `{benefits:[...]}`.
- **Compensation**: `{summary:{attributions[{id,slug,balance}], benefits[{slug,balance}], renewal_date, status}}`.
- **Company**: `{company:{id, addresses[], card_display_name, legal_name, logo_uri, market{languages,slug}, name, settings{card_request_*, card_shipping_strategy, include_employee_number_in_reports, kinship_degree_proof_required, plan, savings_employee_enabled}, tax_id{type,value}}, compensation_config{has_social_benefits}}`.
- **FamilyMember**: `id, full_name, short_name, birth_date, relation_type, gender`, em `{members:[...]}`.
- Os valores monetários vêm sempre em **cêntimos** (inteiros) com `currency`.

## 8. Rotas da web app (mapa de ecrãs, útil para planear a captura)
`/signin`, `/signin/otp`, `/oauth2/signin`, `/mfa-setup`, `/_home`, `/_home/activity`, `/meal`, `/meal/activity`, `/meal/payment-strategy[/automatic|/add-card]`, `/meal/credits/{add,auto-restore,withdraw}`, `/meal-network`, `/benefits`, `/benefits/activity`, `/benefits/[slug]`, `/benefits/reimbursement`, `/benefits/[slug]/categories[/category]`, `/benefits/childcare-voucher/emit`, `/benefits/education-voucher/emit`, `/benefits/donations/new`, `/benefits/mobility/create-voucher`, `/benefits/communications/buy-credits`, `/benefits/technology/shop-apple`, `/benefits/pension-funds/contribution`, `/benefits/retirement-investment/[productId]/setup`, `/benefits/savings`, `/benefits/opt-in`, `/benefits/opt-out`, `/benefits/fringe/*`, `/benefits/welfare-allocations`, `/insurance`, `/insurance/upgrade-plan[/choose]`, `/insurance/opt-in/choose`, `/insurance/[policyId]/add-members`, `/profile`, `/profile/card[/request|/change-pin|/activation]`, `/profile/manage-cards`, `/profile/personal-details`, `/profile/security-phone`, `/profile/company-details`, `/profile/family`, `/profile/notifications`, `/profile/documents/[documentType][/form]`, `/products/[productId][/activity]`, `/products/groups/[id]`, `/products/discounts`, `/products/reimbursement`, `/products/wellhub-credits`, `/discounts`, `/budgets[/[budgetId]|/activity|/reimbursement|/pay-childcare|/applications]`, `/ewa[/transfer|/schedule|/activity]`, `/tfr`, `/job-offer`.


## Apêndice A: todos os endpoints do colaborador (214), extraídos do bundle v1.920.1

Prefixo: `https://menhir-api.coverflex.com/api`. Os métodos vêm das chamadas axios e dos handlers MSW no código. "?" quer dizer que o método não foi determinado.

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

## Apêndice B: endpoints do portal da empresa (people.coverflex.com), só paths

| Chave | Path |
|---|---|
| `BUSINESS.SESSIONS.ROOT` | `/business/sessions` |
| `BUSINESS.SESSIONS.RENEW` | `/business/sessions/renew` |
| `BUSINESS.REGISTER` | `/business/register` |
| `BUSINESS.SIGNUP.MARKETS` | `/business/signup/markets` |
| `BUSINESS.ACCOUNTS.ROOT` | `/business/accounts` |
| `BUSINESS.ACCOUNTS.SWITCH` | `/business/accounts/switch` |
| `BUSINESS.ME.PERMISSIONS` | `/business/me/permissions` |
| `BUSINESS.SPOTLIGHTS` | `/business/spotlights` |
| `BUSINESS.BANK_ACCOUNT.VALIDATE` | `/business/bank-account/validate` |
| `BUSINESS.BANK_ACCOUNT.DOWNLOAD_COMPLIANCE_FORM` | `/business/bank-account/files/compliance-form` |
| `BUSINESS.BANKING.FILE_PROVIDER.FILES.DOWNLOAD` | `/business/banking/file-provider/files/:id/download` |
| `BUSINESS.BENEFITS.ROOT` | `/business/benefits` |
| `BUSINESS.BENEFITS.DETAIL` | `/business/benefits/:slug` |
| `BUSINESS.BENEFITS.PRODUCTS.REQUEST` | `/business/benefits/:slug/products/:id/request` |
| `BUSINESS.BILLING.BANKING_DETAILS` | `/business/billing/banking-details` |
| `BUSINESS.BUDGETS.ROOT` | `/business/budgets` |
| `BUSINESS.BUDGETS.DETAIL` | `/business/budgets/:budgetId` |
| `BUSINESS.BUDGETS.EMPLOYEES.ROOT` | `/business/budgets/:budgetId/employees` |
| `BUSINESS.BUDGETS.EMPLOYEES.BUDGET_AMOUNT` | `/business/budgets/:budgetId/employees/:employeeId/budget_amount` |
| `BUSINESS.BUDGETS.EMPLOYEES.REMOVE` | `/business/budgets/:budgetId/employees/:employeeId/remove` |
| `BUSINESS.BUDGETS.EMPLOYEES.TOPUP_BUDGET` | `/business/budgets/:budgetId/employees/topup-budget` |
| `BUSINESS.BUDGETS.EMPLOYEES.TOPUP_TEMPLATE` | `/business/budgets/:budgetId/employees/topup-template` |
| `BUSINESS.BUDGETS.UNASSIGNED_EMPLOYEES` | `/business/budgets/:budgetId/unassigned-employees` |
| `BUSINESS.BUDGETS.EMPLOYEES_TEMPLATE` | `/business/budgets/employees/attribution-template` |
| `BUSINESS.BUDGETS.EDIT_EMPLOYEES_TEMPLATE.DOWNLOAD` | `/business/budgets/employees/attribution-template` |
| `BUSINESS.BUDGETS.EDIT_EMPLOYEES_TEMPLATE.UPLOAD` | `/business/budgets/employees/attribution-template/:budgetId` |
| `BUSINESS.BUDGETS.NEW_EXPENSE` | `/business/budgets/:budgetId/budget-employees/:employeeId/expense` |
| `BUSINESS.BUDGETS.EXPENSE_DETAIL` | `/business/budgets/:budgetId/expenses/:expenseId` |
| `BUSINESS.BUDGETS.APPLICATIONS.ROOT` | `/business/budgets/applications` |
| `BUSINESS.BUDGETS.APPLICATIONS.DETAIL` | `/business/budgets/applications/:applicationId` |
| `BUSINESS.BUDGETS.APPLICATIONS.REJECT` | `/business/budgets/applications/:applicationId/reject` |
| `BUSINESS.BUDGETS.APPLICATIONS.APPROVE` | `/business/budgets/applications/:applicationId/approve` |
| `BUSINESS.CARDS.SUMMARY` | `/business/cards/summary` |
| `BUSINESS.CARDS.PRICING.CURRENT` | `/business/cards/pricing/current` |
| `BUSINESS.CARDS.REQUEST` | `/business/cards` |
| `BUSINESS.COMPENSATION.FLEXIBLE_RETRIBUTION.CALCULATE` | `/business/compensation/flexible-retribution/calculate` |
| `BUSINESS.COMPENSATION.ATTRIBUTIONS.ROOT` | `/business/compensation/attributions` |
| `BUSINESS.COMPENSATION.ATTRIBUTIONS.ACTIVATE` | `/business/compensation/attributions/activate` |
| `BUSINESS.COMPENSATION.ATTRIBUTIONS.METRICS` | `/business/compensation/attributions/metrics` |
| `BUSINESS.COMPENSATION.ATTRIBUTIONS.DETAIL.EMPLOYEES.ROOT` | `/business/compensation/attributions/:slug/employees` |
| `BUSINESS.COMPENSATION.ATTRIBUTIONS.DETAIL.EMPLOYEES.SUMMARY` | `/business/compensation/attributions/:slug/employees/summary` |
| `BUSINESS.COMPENSATION.ATTRIBUTIONS.DETAIL.EMPLOYEES.METRICS` | `/business/compensation/attributions/:slug/employees/metrics` |
| `BUSINESS.COMPENSATION.ATTRIBUTIONS.DETAIL.EMPLOYEES.TEMPLATE` | `/business/compensation/attributions/:slug/employees/template` |
| `BUSINESS.COMPENSATION.ATTRIBUTIONS.DETAIL.EMPLOYEES.BLOCK` | `/business/compensation/attributions/:slug/employees/:employeeId/block` |
| `BUSINESS.COMPENSATION.ATTRIBUTIONS.DETAIL.EMPLOYEES.UNBLOCK` | `/business/compensation/attributions/:slug/employees/:employeeId/unblock` |
| `BUSINESS.COMPENSATION.ATTRIBUTIONS.EMPLOYEES.SUMMARY` | `/business/compensation/attributions/employees/summary` |
| `BUSINESS.COMPENSATION.ATTRIBUTIONS.EMPLOYEES.DETAILS.ROOT` | `/business/compensation/attributions/employees/:id` |
| `BUSINESS.COMPENSATION.ATTRIBUTIONS.EMPLOYEES.DETAILS.METRICS` | `/business/compensation/attributions/employees/:id/metrics` |
| `BUSINESS.COMPENSATION.BENEFITS.ATTRIBUTIONS.ROLLOVER` | `/business/compensation/benefits/:category_slug/attributions/rollover` |
| `BUSINESS.COMPENSATION.ROLLOVERS.EMPLOYEES` | `/business/compensation/rollovers/:rolloverId/employees` |
| `BUSINESS.FLEXIBLE_BENEFITS.ROOT` | `/business/flexible-benefits` |
| `BUSINESS.FLEXIBLE_BENEFITS.THRESHOLD` | `/business/flexible-benefits/threshold` |
| `BUSINESS.FLEXIBLE_BENEFITS.BENEFITS.EXEMPTIONS` | `/business/flexible-benefits/benefits/:slug/exemptions` |
| `BUSINESS.MARKETPLACE.APPLE.ORDERS` | `/business/marketplace/apple/stores/apple/orders` |
| `BUSINESS.MARKETPLACE.APPLE.ORDER` | `/business/marketplace/apple/orders/:orderId` |
| `BUSINESS.MARKETPLACE.APPLE.APPROVE_ORDER` | `/business/marketplace/apple/orders/:orderId/approve` |
| `BUSINESS.MARKETPLACE.APPLE.REJECT_ORDER` | `/business/marketplace/apple/orders/:orderId/reject` |
| `BUSINESS.ORDERS.REIMBURSEMENTS.ROOT` | `/business/orders/reimbursements` |
| `BUSINESS.ORDERS.REIMBURSEMENTS.DETAIL` | `/business/orders/reimbursements/:id` |
| `BUSINESS.ORDERS.REIMBURSEMENTS.BENEFITS` | `/business/orders/reimbursements/benefits` |
| `BUSINESS.ORDERS.REIMBURSEMENTS.APPROVE_ORDER` | `/business/orders/reimbursements/:id/approve` |
| `BUSINESS.ORDERS.REIMBURSEMENTS.REJECT_ORDER` | `/business/orders/reimbursements/:id/reject` |
| `BUSINESS.ORDERS.REIMBURSEMENTS.HISTORY` | `/business/orders/reimbursements/:id/history` |
| `BUSINESS.TOP_UPS.ROOT` | `/business/top-ups` |
| `BUSINESS.TOP_UPS.SIMULATE` | `/business/top-ups/simulate` |
| `BUSINESS.TOP_UPS.DETAIL` | `/business/top-ups/:id` |
| `BUSINESS.TOP_UPS.TEMPLATE_ATTRIBUTION` | `/business/top-ups/template/attribution` |
| `BUSINESS.TOP_UPS.ITEMS` | `/business/top-ups/:id/items` |
| `BUSINESS.TOP_UPS.SUMMARY` | `/business/top-ups/summary` |
| `BUSINESS.TOP_UPS.THRESHOLD` | `/business/top-ups/threshold` |
| `BUSINESS.TOP_UPS.CANCEL` | `/business/top-ups/:id/cancel` |
| `BUSINESS.TOP_UPS.EMPLOYEES.ROOT` | `/business/top-ups/employees` |
| `BUSINESS.TOP_UPS.EMPLOYEES.ESTIMATIONS` | `/business/top-ups/employees/estimations/:slug` |
| `BUSINESS.VOUCHERS.DETAIL` | `/business/vouchers/:voucherType/:voucherId` |
| `BUSINESS.WITHDRAW_FUNDS` | `/business/withdraw-funds` |
| `BUSINESS.WITHDRAW_FUNDS_VALIDATE` | `/business/withdraw-funds/validate` |
| `BUSINESS.WALLET.ROOT` | `/business/wallet` |
| `BUSINESS.WALLET.CARDS` | `/business/wallet/cards` |
| `BUSINESS.WALLET.TOPUPS.ROOT` | `/business/wallet/topups` |
| `BUSINESS.WALLET.TOPUPS.DETAIL` | `/business/wallet/topups/:id` |
| `BUSINESS.WALLET.TOPUPS.CANCEL` | `/business/wallet/topups/:id/cancel` |
| `BUSINESS.WALLET.TOPUPS.PARSE_TEMPLATE` | `/business/wallet/topups/parse-template` |
| `BUSINESS.WALLET.TOP_UP_TEMPLATE` | `/business/wallet/top-up-template` |
| `BUSINESS.WALLET.DEPOSIT.BANKING_DETAILS` | `/business/wallet/deposit/banking-details` |
| `BUSINESS.WALLET.EXPOSURE` | `/business/wallet/exposure` |
| `BUSINESS.WALLET.SUMMARY` | `/business/wallet/summary` |
| `BUSINESS.WALLET.PENDING_PAYMENTS` | `/business/wallet/pending-payments` |
| `BUSINESS.WALLET.PAYMENTS.FILES.DETAIL` | `/business/wallet/payments/files/:id` |
| `BUSINESS.WALLET.PAYMENTS.FILES.RESPONSE_FILE` | `/business/wallet/payments/files/:id/response` |
| `BUSINESS.WALLET.MOVEMENTS` | `/business/wallet/movements` |
| `BUSINESS.WALLET.THRESHOLDS.DIRECT_DEBIT` | `/business/wallet/thresholds/direct-debit` |
| `BUSINESS.SPENDINGS_CONTROL.CATEGORY_LIMITS.EMPLOYEES.ROOT` | `/business/spendings-control/category-limits/:slug/:granularity/employees` |
| `BUSINESS.SPENDINGS_CONTROL.CATEGORY_LIMITS.EMPLOYEES.TEMPLATE` | `/business/spendings-control/category-limits/:slug/:granularity/employees/template` |
| `BUSINESS.SPENDINGS_CONTROL.USAGE_RESTRICTIONS.ROOT` | `/business/spendings-control/usage-restrictions/:slug/:periodicity` |
| `BUSINESS.SPENDINGS_CONTROL.USAGE_RESTRICTIONS.INACTIVATE` | `/business/spendings-control/usage-restrictions/:id/inactivate` |
| `BUSINESS.INVOICES.ROOT` | `/business/invoices` |
| `BUSINESS.INVOICES.DETAIL` | `/business/invoices/:id` |
| `BUSINESS.INVOICES.PAYMENT_DETAILS` | `/business/invoices/:id/payment-details` |
| `BUSINESS.INVOICES.PAYMENT_REQUEST` | `/business/invoices/:id/payment-request` |
| `BUSINESS.INVOICES.PAY` | `/business/invoices/:id/pay` |
| `BUSINESS.INVOICES.DOCUMENTS` | `/business/invoices/:id/documents` |
| `BUSINESS.JOB_OFFERS.TEMPLATES.ROOT` | `/business/job-offers/templates` |
| `BUSINESS.JOB_OFFERS.TEMPLATES.DETAIL` | `/business/job-offers/templates/:id` |
| `BUSINESS.JOB_OFFERS.TEMPLATES.DRAFT` | `/business/job-offers/templates/draft` |
| `BUSINESS.JOB_OFFERS.ROOT` | `/business/job-offers` |
| `BUSINESS.JOB_OFFERS.DRAFT` | `/business/job-offers/draft` |
| `BUSINESS.JOB_OFFERS.DETAIL` | `/business/job-offers/:id` |
| `BUSINESS.JOB_OFFERS.SEND` | `/business/job-offers/:id/send` |
| `BUSINESS.JOB_OFFERS.RESEND` | `/business/job-offers/:id/resend` |
| `BUSINESS.JOB_OFFERS.COMPLETE` | `/business/job-offers/:id/complete` |
| `BUSINESS.JOB_OFFERS.ACCEPT` | `/business/job-offers/:id/accept` |
| `BUSINESS.JOB_OFFERS.REJECT` | `/business/job-offers/:id/reject` |
| `BUSINESS.JOB_OFFERS.PDF` | `/business/job-offers/:id/pdf` |
| `BUSINESS.MANAGERS.ROOT` | `/business/managers` |
| `BUSINESS.MANAGERS.INVITE` | `/business/managers/:id/invite` |
| `BUSINESS.OPERATIONS.ROOT` | `/business/operations` |
| `BUSINESS.OPERATIONS.DETAIL` | `/business/operations/:id` |
| `BUSINESS.OPERATIONS.FILES` | `/business/operations/:id/files` |
| `BUSINESS.WELFARE` | `/business/welfare` |
| `BUSINESS.WELFARE_FRINGE_USAGE.EMPLOYEES` | `/business/welfare/fringe/usage/employees` |
| `BUSINESS.WELFARE_FRINGE_USAGE.EMPLOYEE` | `/business/welfare/fringe/usage/employees/:employeeId` |
| `BUSINESS.WELFARE_FRINGE_USAGE.BULK` | `/business/welfare/fringe/usage/bulk` |
| `BUSINESS.WELFARE_FRINGE_USAGE.PERIODS` | `/business/welfare/fringe/usage/periods` |
| `BUSINESS.WELFARE_FRINGE_USAGE.TEMPLATE` | `/business/welfare/fringe/usage/template` |
| `BUSINESS.WELFARE_FRINGE_USAGE.TEMPLATE_PARSE` | `/business/welfare/fringe/usage/template` |
| `BUSINESS.FILES.FILE` | `/business/files/:fileId` |
| `BUSINESS.DIGITAL_ARCHIVE.DOWNLOAD_FILE` | `/business/digital-archive/:fileId` |
| `BUSINESS.PENSION_FUNDS.ROOT` | `/business/pension-funds` |
| `BUSINESS.PENSION_FUNDS.ACTIVE` | `/business/pension-funds/active` |
| `BUSINESS.PENSION_FUNDS.TYPOLOGIES` | `/business/pension-funds/typologies` |
| `BUSINESS.PLAN` | `/business/plan` |
| `BUSINESS.SUBSCRIPTION.ROOT` | `/business/subscription` |
| `BUSINESS.SUBSCRIPTION.PLAN` | `/business/subscription/plan` |
| `BUSINESS.SUBSCRIPTION.ENROLLMENTS` | `/business/subscription/enrollments` |
| `BUSINESS.SUBSCRIPTION.CANCELLATION_REQUEST` | `/business/subscription/cancellation-requested` |
| `BUSINESS.SUBSCRIPTION.PLANS` | `/business/subscription/plans` |
| `BUSINESS.REPORTING.ROOT` | `/business/reporting` |
| `BUSINESS.REPORTING.DETAIL` | `/business/reporting/:id` |
| `BUSINESS.REPORTING.AVAILABLE_REPORTS` | `/business/reporting/available-reports` |
| `V2.BUSINESS.ATTRIBUTIONS.ROOT` | `/v2/business/attributions` |
| `V2.BUSINESS.ATTRIBUTIONS.DETAIL` | `/v2/business/attributions/:id` |
| `V2.BUSINESS.ATTRIBUTIONS.PREVIEW` | `/v2/business/attributions/preview` |
| `V2.BUSINESS.ATTRIBUTIONS.SCHEDULES` | `/v2/business/attributions/schedules` |
| `V2.BUSINESS.ATTRIBUTIONS.SCHEDULE_DETAIL` | `/v2/business/attributions/schedules/:id` |
| `V2.BUSINESS.ATTRIBUTIONS.SOURCES` | `/v2/business/attributions/sources` |
| `V2.BUSINESS.ATTRIBUTIONS.EMPLOYEES` | `/v2/business/attributions/sources/:source_id/employees` |
| `V2.BUSINESS.ATTRIBUTIONS.EMPLOYEE` | `/v2/business/attributions/sources/:source_id/employees/:employee_id` |
| `V2.BUSINESS.ATTRIBUTIONS.TEMPLATE` | `/v2/business/attributions/sources/:source_id/template` |
| `V2.BUSINESS.CATALOGUE` | `/v2/business/catalogue` |
| `V2.BUSINESS.CMS.QUERY` | `/v2/business/cms/query` |
| `V2.BUSINESS.FORMS.DETAIL` | `/v2/business/forms/:slug` |
| `V2.BUSINESS.FORMS.SUBMISSIONS` | `/v2/business/forms/:slug/submissions` |
| `V2.BUSINESS.PRODUCTS.ROOT` | `/v2/business/products` |
| `V2.BUSINESS.PRODUCTS.DETAIL` | `/v2/business/products/:productId` |
| `V2.BUSINESS.PRODUCTS.USAGES.DETAIL` | `/v2/business/products/:productId/usages/:usageId` |
| `V2.BUSINESS.SOURCES.ROOT` | `/v2/business/sources` |
| `V2.BUSINESS.SOURCES.SUMMARIES` | `/v2/business/sources/summaries` |
| `V2.BUSINESS.OPERATIONS.ROOT` | `/v2/business/operations` |
| `V2.BUSINESS.OPERATIONS.DETAIL` | `/v2/business/operations/:id` |
| `CATALOG.PROVIDERS` | `/catalog/providers` |
| `GENERIC_DOCUMENTS` | `/generic-documents/:language/:slug` |
| `EXTERNAL_INTEGRATIONS` | `/external-integrations` |
| `PAYMENTS.METHODS.ROOT` | `/payments/methods` |
| `PAYMENTS.METHODS.SETUP` | `/payments/methods/setup` |
| `SALARY_TRANSPARENCY.REGISTRATION` | `/salary-transparency/registration` |
| `SALARY_TRANSPARENCY.SIGNUP.MARKETS` | `/salary-transparency/signup/markets` |
| `SALARY_TRANSPARENCY.SESSIONS.ROOT` | `/salary-transparency/sessions` |
| `SALARY_TRANSPARENCY.SESSIONS.RENEW` | `/salary-transparency/sessions/renew` |
| `SALARY_TRANSPARENCY.ME` | `/salary-transparency/me` |
| `SALARY_TRANSPARENCY.PASSWORD_RESET` | `/salary-transparency/password-reset` |
| `SALARY_TRANSPARENCY.EXTERNAL_INTEGRATIONS` | `/salary-transparency/external-integrations` |
| `SALARY_TRANSPARENCY.TEMPLATE` | `/salary-transparency/template` |
| `SALARY_TRANSPARENCY.DOCUMENTS` | `/salary-transparency/documents` |
| `SALARY_TRANSPARENCY.EMPLOYEES.MISSING_FIELDS` | `/salary-transparency/employees/missing-fields` |
| `SALARY_TRANSPARENCY.DASHBOARDS.PAY_EQUITY` | `/salary-transparency/dashboards/pay-equity` |
| `SALARY_TRANSPARENCY.DASHBOARDS.PAY_EQUITY_DEPARTMENTS` | `/salary-transparency/dashboards/pay-equity/departments` |
| `SALARY_TRANSPARENCY.DASHBOARDS.COMPLIANCE` | `/salary-transparency/dashboards/compliance` |
| `SALARY_TRANSPARENCY.DASHBOARDS.ADJUSTED_GPG_BASE` | `/salary-transparency/dashboards/compliance/adjusted-gpg` |
| `SALARY_TRANSPARENCY.DASHBOARDS.ADJUSTED_GPG_GROUPS` | `/salary-transparency/dashboards/compliance/adjusted-gpg/groups` |