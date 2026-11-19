# Coverflex employee API: write request spec

Source: static analysis of `my.coverflex.com` web bundle `index-68e2901a40b192dff2b5d52633821041.js` (byte offsets cited). **Nothing here was sent to the live API.** Every entry with `body_status=derived` comes from the request builder code. `derived_partial` means the wrapper is known but the payload is passed through from the caller, so the keys come from call sites. `no_body` means the request has no body. `unverified` means the constant is defined but no web call site uses it.

Base URL: `https://menhir-api.coverflex.com/api`

## 0. Global conventions

**Headers on every `menhirClient` request** (request interceptor `k`, offset ~4830300):
- `Authorization: Bearer <access_token>` (only set if the request doesn't already have one)
- `x-coverflex-version: <app version>`, `x-coverflex-channel: web`, `x-coverflex-language: <pt|en|es|it...>`, `x-coverflex-rum-session-id` (optional)
- `x-coverflex-sca-token: Bearer <sca_token>` if an SCA token is stored for **exactly this request URL** (see §2)

**Money** = `{amount: <integer cents>, currency: "EUR"}` in JSON. Mocks show `amount:800` for €8.00. A few endpoints send only the integer: `ORDERS.DONATIONS` and `CATALOG...CALCULATE_FEES`.

**Dates** use `yyyy-MM-dd` (`formatDateISO`, format const `l='yyyy-MM-dd'`).

**Multipart encoding** (`getFormDataFromObject(obj, prefix='', indexed=false)`, offset 7325659):
- Nested objects become `parent[child]`.
- Arrays become `parent[]`, or `parent[0]` when `indexed=true`.
- `null`/`undefined` becomes `''`, but callers filter null values out first.
- Files are appended with `addFilesFormData(fd, key, files)`, which calls `fd.append(key, blob)` once per file under the same literal key.

```
const t=(n,o,c)=>{...Object.keys(n).forEach((s,f)=>{const l=t(n[s],o?Array.isArray(n)?`${o}[${c?f:''}]`:`${o}[${s}]`:s,c)...}; e.addFilesFormData=function(t,n,c){o(c).forEach(o=>{t.append(n,o)})}
```

**Idempotency**: the creation flows send `Idempotency-Key: <uuid v4>` (`useIdempotencyKey`, const `l='Idempotency-Key'`, offset 8669682). The key is regenerated on any 4xx except 409, and the web treats 409 as `'conflict'`. These flows are the reimbursement PUT, vouchers, childcare voucher, orders, recurrence instructions and the investment top-up.

**"Confirm" pattern**: the first submit goes out without the confirm flag. If the server returns `409` with `errors.status` including `'pending_orders'` (or a similar warning), the UI asks the user, then re-sends the same request with the flag:
- `confirm_reimbursement_creation: true`
- `voucher.confirm_voucher_creation: 'confirm_voucher_creation'` (the value is that literal string)
- `confirm_order_creation`
- `confirm_investment_topup`

**Error shape** (rejected by the interceptor): `{statusCode, errorCode: data.errors.status ?? data.code ?? data.error, errors: data.errors}`.

**Token refresh**: a 401 without SCA triggers `POST /employee/sessions/renew` with `Authorization: Bearer <refresh_token>`, no body, and a 5s timeout. The response is `{data:{access_token, refresh_token}}` and the original request is retried. After more than 3 attempts per `method:url:params`, the web logs out. Renew is skipped for any URL containing `/sessions`, `/registration` or the notifications-token path.

## 1. Reimbursement flow (exact)

Web service module 3790 (offsets 7324157 to 7325411) plus the form at 8799610.

1. **Optional catalog lookups (GET)**
   - `GET /employee/reimbursements/reimbursable-items?pagination=no&type=<category>&filters[name]=<search>` returns `reimbursable_items.list`. Only used when `category='retirement-investment'`.
   - `GET /employee/reimbursements/:category/beneficiaries` returns `beneficiaries` (IT welfare).
2. **Upload the invoice, which creates a draft order**
   - `POST /employee/orders/reimbursements/:category/files`, `multipart/form-data`.
   - Field key is literally **`files[]`**, repeated once per file. No other fields.
   - Response: `{order_id}`.
   ```
   _=async({category:t,files:c})=>{const E=(0,u.getFormDataFromObject)({});return c.length>0&&(0,u.addFilesFormData)(E,'files[]',c),n.menhirClient.post((0,o.endpointFor)(o.MENHIR_ENDPOINTS.EMPLOYEE.ORDERS.REIMBURSEMENTS.FILES,t),E,{headers:{'Content-Type':'multipart/form-data'}}).then(t=>({orderId:t.order_id}))}
   ```
3. **Fill in and submit**
   - `PUT /employee/orders/reimbursements/:category/:order_id`, `multipart/form-data`, optional header `Idempotency-Key`.
   - Null/undefined fields are dropped before encoding.

| form key | type | required | notes |
|---|---|---|---|
| `id` | string | yes | the order_id (same as path) |
| `amount[amount]` | int cents | yes | must be >0 and <= available balance (client check) |
| `amount[currency]` | `EUR` | yes | |
| `purchased_at` | `yyyy-MM-dd` | yes | invoice date, max = today |
| `description` | string | no | |
| `vat_amount[amount]`, `vat_amount[currency]` | Money | no | only when product `vatReimbursementEnabled` (formType `vatReimbursement`) |
| `reimbursable_item_id` | string | no | **only** if category = `retirement-investment` |
| `budget_employee_id` | string | no | |
| `invoice_number` | string | no (required in IT form) | regex `^[a-zA-Z0-9 _'"´'",;.#()/ºª]*$` |
| `fiscal_year` | number | no | IT |
| `beneficiary_person_id` | string | no | IT (family member) |
| `education_level` | string | no | required when category `it-education` |
| `custom_fields[][<field_id>]` | string | no | from `mergeDynamicFormFieldValues`, which gives an array of `{[fieldId]: value}`. Dates use `yyyy-MM-dd`, checkboxes are booleans (stringified) |
| `confirm_reimbursement_creation` | boolean | no | send `true` only after a 409 `pending_orders` |
| `support_files[]` | file(s) | no | **key is `support_files[]`**, repeated once per file |

   - Response: `{order:{id}}`.
   ```
   M=Object.fromEntries(Object.entries({amount:s,purchased_at:(0,c.formatDateISO)(p),description:f,vat_amount:l,reimbursable_item_id:'retirement-investment'===O&&I?I.id:void 0,budget_employee_id:b??void 0,invoice_number:R??void 0,fiscal_year:N??void 0,beneficiary_person_id:D??void 0,education_level:P??void 0,id:T,confirm_reimbursement_creation:y,custom_fields:S??void 0}).filter(([t,n])=>null!=n)),F=(0,u.getFormDataFromObject)(M);return h&&h.length>0&&(0,u.addFilesFormData)(F,'support_files[]',h),n.menhirClient.put(...REIMBURSEMENTS.DETAIL,O,T),F,...{headers:{'Content-Type':'multipart/form-data'}})).then(t=>t.order.id)
   ```
   - `createReimbursementOrder` accepts either `files` (it runs step 2 itself) or an existing `orderId`.
   - Error handling in the UI:
     - 409 with `errors.status` including `'pending_orders'`: show a dialog, then resubmit with `confirm_reimbursement_creation=true`.
     - `hasInvalidFileError` (server lists the invalid file names): the UI shows `errors.api.invalid_support_file`.
   - Transportation category: before step 3 the web may upload the transport card through `POST /employee/identifications`:
     - `identification[type]`, `identification[number]`, `identification[expires_at]`
     - `identification[files][]` for the front and back images
4. **Cancel**: `POST /employee/orders/reimbursements/:category/:id/cancel` with no body.

`:category` is the **benefit/category slug** the user picked (`selectedBenefit`). Slugs seen in the bundle and mocks:
- PT: `technology`, `health-wellbeing`, `education`, `education-training`, `childcare`, `family-care-services`, `senior-expenses`, `professional-training`, `summer-camp`, `parking`, `transportation`/`mobility`, `gym-fitness`, `retirement-investment`, `communications`
- IT: `it-education`, `it-transportation`
- ES: `es-childcare`, `es-public-transport`

The authoritative list is the user's `GET /employee/benefits`. Note that product slugs like `technology-reimbursement` are **not** the category.

## 2. SCA handshake (exact)

Response interceptor `D` (offset ~4830500), store `useScaModalStore` (module 3029), token store `useScaStore` (module 3034), `SCAService` (module 5156):

1. Any `menhirClient` request can get a **401 whose `WWW-Authenticate` header contains `SCA`**.
   - The claim comes from `/claim=(\w+)/` in that header.
   - The body may carry `operation_id`, `otp_channel` (`'sms'|'email'`) and `send_to` (masked phone digits or email).
   - The server has already sent the OTP at that point.
   ```
   const s=t.headers['www-authenticate']?.includes('SCA');if(401===t.status&&s){const e=(0,c.extractScaFromHeader)(t.headers['www-authenticate']);if(e){const s=t.data?.operation_id,c=t.data?.otp_channel,u=t.data?.send_to ...l.openModal(e.claim,s,c,u,n.url,...{config:n,resolve:t,reject:o})
   ```
   - If a modal is already open for the same claim, the web rejects with `errorCode:'SCA_IN_PROGRESS'`.
2. **429** means OTP rate limiting or resend. If a claim is already pending and the body has `otp_channel`, the modal re-opens with `operation_id = body.operation_id ?? previous`. Otherwise it rejects `{statusCode:429}`.
3. To verify: `POST /employee/sca/authenticate`, JSON `{"action": <claim>, "otp": "<6 digits>", "operation_id": <operation_id or omitted>}`. The response is `{token}`.
   ```
   verifyOTPCode:(c,u,E,S)=>t.menhirClient.post(n.MENHIR_ENDPOINTS.EMPLOYEE.SCA.AUTENTICATE,{action:u,otp:c,operation_id:S}).then(t=>(o.useScaStore.getState().updateToken(E,t.token),t.token))
   ```
4. Store the token keyed by the **original request's `config.url`**. That is the relative path after `endpointFor`, e.g. `/employee/security-phone`, without base URL or query.
5. **Replay** the original request config unchanged. The request interceptor adds `x-coverflex-sca-token: Bearer <token>`.
   ```
   const n=y.useScaStore.getState().getToken(e.url);return n&&(e.headers['x-coverflex-sca-token']=`Bearer ${n}`)
   ```
6. **Resend code**: the web does NOT call `/employee/sca/send-otp`. That constant is unused. It re-issues the original request, which makes the server send a new OTP and answer 401 SCA (or 429) again. For `SECURITY_PHONE` the resend uses `validateStatus: s => s<300 || s===401`.
7. Tokens have no client-side TTL. They are cleared on logout (`clearTokens`).

**The claim/action values are server-defined.** No literal claim strings are in the bundle, so pass back whatever `claim=` the header contains.

**Flows observed to hit SCA in the UI**:
- `PATCH /employee/security-phone`. This is special: it is a two-step email then SMS verification to the new number, with the dedicated `isSecurityPhoneUpdate` modal.
- Card sensitive details/PIN view: `POST /employee/cards/:id/sensitive-details` and `/sensitive-pin`. They catch `ScaCancelledError`/`SCA_IN_PROGRESS`; the translation is `otp_code.dialog.card_details`.
- IBAN update through `PATCH /employee/:userId` with `employee.bank_account.number` (translation `otp_code.dialog.iban_update`).
- Transaction history GETs (translation `otp_code.dialog.transaction_history`).

Because the interceptor is generic, the MCP should treat **every** authenticated call as SCA-capable. Session endpoints are the exception: they use `menhirClientVanilla` or are skipped.

## 3. Login (for reference)

- `POST /employee/sessions` (vanilla client, no interceptors) with `{email, password, otp?, user_agent_token?, invitation_code?}`.
  - A `202` response means an OTP is required: `{otp_channel ('sms' default), phone_last_digits}`. Repeat the call with `otp`.
  - A `200` response returns the session token.
- `POST /employee/sessions/trust-user-agent` with `Authorization: Bearer <token>` and no body, to get a `user_agent_token` for later logins.
- Web logout makes **no** `DELETE /employee/sessions` call.

## 4. Endpoint catalogue (120 method×path entries from 110 table rows)

Status counts: {"derived":76,"unverified":11,"no_body":25,"derived_partial":8}. "SCA" column: **obs** = observed in UI, **gen** = generic interceptor (possible), **—** = not applicable.

### Alemanha (DE)

#### `PUT /v2/employee/de/postal-code-zone`  (DE_POSTAL_CODE_ZONE.ROOT)
- content: application/json · body: **derived** · SCA: gen · fn: `updatePostalCodeZone`
- body:
  - `option` ('office' or 'custom') **required**
  - `address_id` (string) — required when option='office'
  - `postal_code` (string) — required when option='custom'
- response: {current:{period 'YYYY-MM', postal_code, zone{code,name}, adjacent_zones[], option, address_id?, city?}, next?}
- evidence @5124688: `menhirClient.put(o.DE_POSTAL_CODE_ZONE_ENDPOINTS.ROOT,(0,n.transformUpdatePostalCodeZonePayload)(s)).then(n.transformPostalCodeZoneResponse)`

### Auth / sessão / SCA

#### `POST /employee/accounts/switch`  (EMPLOYEE.ACCOUNTS.SWITCH)
- content: application/json · body: **derived** · SCA: gen
- body:
  - `company_id` (string) **required**
- evidence @7788315: `menhirClient.post(n.MENHIR_ENDPOINTS.EMPLOYEE.ACCOUNTS.SWITCH,{company_id:c})`

#### `POST /employee/registration`  (EMPLOYEE.SESSIONS.SIGNUP)
- content: application/json · body: **derived** · SCA: — · fn: `AuthService validateInvitation/signUp/setupPhone/confirmSignUp`
- body:
  - `registration.invitation_code` (string) **required**
  - `registration.password` (string) — signUp step
  - `registration.phone_number` (string) — setupPhone step
  - `registration.otp` (string) — confirm step
- response: 202 {channel, phone_number} => PHONE_REQUIRED; 202 {channel, phone_last_digits} => OTP_REQUIRED; 200 session
- notes: Multi-step: same endpoint, body {registration:{invitation_code, +one of password|phone_number|otp}}
- evidence @7790470: `menhirClientVanilla.post(E.MENHIR_ENDPOINTS.EMPLOYEE.SESSIONS.SIGNUP,{registration:{invitation_code:t,password:n}}).then(async({status:t,data:n})`

#### `POST /employee/sca/authenticate`  (EMPLOYEE.SCA.AUTENTICATE)
- content: application/json · body: **derived** · SCA: — · fn: `SCAService.verifyOTPCode`
- body:
  - `action` (string) **required** — = claim parsed from WWW-Authenticate 'claim=(\w+)'
  - `otp` (string) **required** — 6-digit code
  - `operation_id` (string) — from 401 body operation_id
- response: {token} -> stored per request URL, sent as x-coverflex-sca-token: Bearer <token>
- evidence @9379904: `menhirClient.post(n.MENHIR_ENDPOINTS.EMPLOYEE.SCA.AUTENTICATE,{action:u,otp:c,operation_id:S}).then(t=>(o.useScaStore.getState()`

#### `unknown /employee/sca/send-otp`  (EMPLOYEE.SCA.OTP_CODE)
- content: unknown · body: **unverified** · SCA: —
- notes: Constant defined but never referenced in web bundle. Web 'resend code' re-issues the ORIGINAL request (server re-sends OTP and replies 401 SCA again). Do not rely on /employee/sca/send-otp.

#### `PATCH /employee/security-phone`  (EMPLOYEE.SECURITY_PHONE)
- content: application/json · body: **derived** · SCA: obs · fn: `updateSecurityPhone`
- body:
  - `phone.country_code` (string ISO2) **required** — derived from dial code (e.g. '+351'->'PT')
  - `phone.number` (string) **required** — trimmed
- notes: Special SCA case: ScaModalProvider flags endpoint===SECURITY_PHONE; code is sent to otp_channel (email then sms to NEW number, two-step). Resend uses validateStatus <300||401.
- evidence @7609109: `menhirClient.patch(n.MENHIR_ENDPOINTS.EMPLOYEE.SECURITY_PHONE,{phone:{country_code:(0,l.dialCodeToCountryCode)(e.dialCode),number:e.number.trim()}})`

#### `DELETE /employee/sessions`  (EMPLOYEE.SESSIONS.ROOT)
- content: none · body: **unverified** · SCA: —
- notes: Web signOut() only clears local storage; no DELETE call found in bundle. Method from table/open-source clients.

#### `POST /employee/sessions`  (EMPLOYEE.SESSIONS.ROOT)
- content: application/json · body: **derived** · SCA: — · fn: `AuthService.signIn`
- body:
  - `email` (string) **required**
  - `password` (string) **required**
  - `otp` (string) — 6-digit SMS/email code on 2nd call
  - `user_agent_token` (string) — from trust-user-agent, skips OTP
  - `invitation_code` (string) — only if pending invitation
- response: 200 {token, refresh_token?...} (decoded JWT -> user) | 202 {otp_channel:'sms'|'email', phone_last_digits} => OTP required, resend same body with otp
- evidence @7791206: `menhirClientVanilla.post(E.MENHIR_ENDPOINTS.EMPLOYEE.SESSIONS.ROOT,Object.assign({email:t,password:n,otp:o,user_agent_token:await h.StorageService.getUserAgentToken()||void 0},u())).then(async({status:o,data:s})`

#### `POST /employee/sessions/renew`  (EMPLOYEE.SESSIONS.RENEW)
- content: none · body: **no_body** · SCA: — · fn: `axios interceptor A()`
- headers: {"Authorization":"Bearer <refresh_token>"}
- response: {data:{access_token, refresh_token}}
- notes: Triggered on 401 without WWW-Authenticate SCA; max 3 retries per method+url+params; timeout 5s.
- evidence @4829950: `_=b.default.post('${j}${u.MENHIR_ENDPOINTS.EMPLOYEE.SESSIONS.RENEW}',null,{headers:{Authorization:'Bearer ${n}'},timeout:5e3}));const{data:s}=await _;...const{data:{access_token:o,refresh_token:c}}=s`

#### `POST /employee/sessions/sso/authenticate`  (EMPLOYEE.SESSIONS.SSO.AUTHENTICATE)
- content: application/json · body: **derived** · SCA: — · fn: `SSOAuthenticate`
- body:
  - `email` (string) **required**
  - `invitation_code` (string)
- evidence @7789942: `menhirClient.post(E.MENHIR_ENDPOINTS.EMPLOYEE.SESSIONS.SSO.AUTHENTICATE,Object.assign({email:t},u()))`

#### `POST /employee/sessions/sso/authorize`  (EMPLOYEE.SESSIONS.SSO.AUTHORIZE)
- content: application/json · body: **derived** · SCA: — · fn: `SSOAuthorize`
- body:
  - `grant` (string) **required**
  - `state` (string) **required**
  - `invitation_code` (string)
- response: session {token...}
- evidence @7790055: `menhirClient.post(E.MENHIR_ENDPOINTS.EMPLOYEE.SESSIONS.SSO.AUTHORIZE,Object.assign({grant:t,state:n},u())).then(O)`

#### `POST /employee/sessions/trust-user-agent`  (EMPLOYEE.SESSIONS.TRUST_USER_AGENT)
- content: none · body: **no_body** · SCA: — · fn: `AuthService trust (p)`
- headers: {"Authorization":"Bearer <access token from sessions>"}
- response: session payload incl. token (+ user_agent_token stored for ~90d)
- evidence @7789791: `menhirClient.post(E.MENHIR_ENDPOINTS.EMPLOYEE.SESSIONS.TRUST_USER_AGENT,null,{headers:{Authorization:'Bearer ${t}'}}).then(async t=>await O(t))`

#### `POST /employee/update-email-verification`  (EMPLOYEE.UPDATE_EMAIL_VERIFICATION)
- content: application/json · body: **derived** · SCA: gen · fn: `EmailVerificationService`
- body:
  - `update_email_verification.verification_code` (string) **required**
  - `update_email_verification.password` (string) — only in updateEmailVerification (final step)
- evidence @9617975: `menhirClient.post(n.MENHIR_ENDPOINTS.EMPLOYEE.UPDATE_EMAIL_VERIFICATION,E).then(o.transformUpdateEmailVerificationResponse)`

#### `PATCH /users/password_reset`  (USERS.PASSWORD_RESET)
- content: application/json · body: **derived** · SCA: — · fn: `resetPassword`
- body:
  - `token` (string) **required** — from reset email
  - `password` (string) **required**
- evidence @7792537: `menhirClient.patch(E.MENHIR_ENDPOINTS.USERS.PASSWORD_RESET,{token:t,password:n})`

#### `POST /users/password_reset`  (USERS.PASSWORD_RESET)
- content: application/json · body: **derived** · SCA: — · fn: `requestPasswordReset`
- body:
  - `email` (string) **required**
  - `invitation_code` (string)
- evidence @7792330: `menhirClient.post(E.MENHIR_ENDPOINTS.USERS.PASSWORD_RESET,Object.assign({email:t},u()))`

#### `POST /users/request_invitation`  (USERS.REQUEST_INVITATION)
- content: application/json · body: **derived** · SCA: —
- body:
  - `email` (string) **required**
- evidence @7792441: `menhirClient.post(E.MENHIR_ENDPOINTS.USERS.REQUEST_INVITATION,{email:t})`

### Benefícios / produtos

#### `PUT /employee/benefits/opt-in`  (EMPLOYEE.BENEFITS.OPTIN)
- content: application/json · body: **derived** · SCA: gen
- body:
  - `opt_in.benefits_amount` (Money{amount:int cents,currency:'EUR'}) **required**
- evidence @7592864: `menhirClient.put(E.MENHIR_ENDPOINTS.EMPLOYEE.BENEFITS.OPTIN,{opt_in:{benefits_amount:{amount:t.amount,currency:t.currency}}}).then(t=>t.opt_in?.id)`

### Budgets

#### `POST /employee/budgets/:budgetEmployeeId/member`  (EMPLOYEE.BUDGETS.FAMILY_MEMBER)
- content: application/json · body: **derived** · SCA: gen · fn: `setBudgetFamilyMember`
- body:
  - `name` (string) **required**
  - `birthdate` (string yyyy-MM-dd) **required**
  - `short_name` (string) **required**
- response: {member}
- evidence @7336676: `menhirClient.post((0,E.endpointFor)(E.MENHIR_ENDPOINTS.EMPLOYEE.BUDGETS.FAMILY_MEMBER,o),l).then(({member:n})`

#### `POST /employee/budgets/:budgetId/applications`  (EMPLOYEE.BUDGETS.BUDGET_APPLICATIONS.APPLY)
- content: application/json · body: **derived** · SCA: gen · fn: `submitBudgetApplication`
- body:
  - `answers` (array<{field_id:string,answer:any}>) **required** — attachments -> answer=file_id from APPLICATIONS.FILES
  - `name` (string) **required**
- evidence @7336175: `menhirClient.post((0,E.endpointFor)(E.MENHIR_ENDPOINTS.EMPLOYEE.BUDGETS.BUDGET_APPLICATIONS.APPLY,t),{answers:O,name:s.name})`

#### `POST /employee/budgets/:budgetId/applications/:applicationId/cancel`  (EMPLOYEE.BUDGETS.BUDGET_APPLICATIONS.CANCEL)
- content: none · body: **no_body** · SCA: gen
- evidence @7336360: `menhirClient.post((0,E.endpointFor)(E.MENHIR_ENDPOINTS.EMPLOYEE.BUDGETS.BUDGET_APPLICATIONS.CANCEL,t,o))`

#### `POST /employee/budgets/applications/files`  (EMPLOYEE.BUDGETS.APPLICATIONS.FILES)
- content: multipart/form-data · body: **derived** · SCA: gen · fn: `BudgetsService.uploadApplicationFiles`
- body:
  - `files[<fieldId>]` (file) **required** — one key per attachment field id
- response: {files:[{field_id,file_id,...}]}
- evidence @7333261: `menhirClient.post(E.MENHIR_ENDPOINTS.EMPLOYEE.BUDGETS.APPLICATIONS.FILES,t,{headers:{'Content-Type':'multipart/form-data'}}).then(({files:t})`

### Cartão

#### `DELETE /employee/card`  (EMPLOYEE.CARD.ROOT)
- content: none · body: **no_body** · SCA: gen · fn: `cancelCard`
- path note: Real URL is `/employee/card/${cardId}` (template string, not endpointFor)
- evidence @7769198: `menhirClient.delete('${o.MENHIR_ENDPOINTS.EMPLOYEE.CARD.ROOT}/${s}').then(t.transformStatus)`

#### `POST /employee/card`  (EMPLOYEE.CARD.ROOT)
- content: application/json · body: **derived** · SCA: gen · fn: `requestCard / validateCardName`
- query: `validate`=true (validateCardName only)
- body:
  - `card.holder_name` (string) **required**
- evidence @7769317: `menhirClient.post(o.MENHIR_ENDPOINTS.EMPLOYEE.CARD.ROOT,{card:{holder_name:s}}).then(t.transformCard)`

#### `PATCH /employee/card/3d-secure/:authorizationId/approve`  (EMPLOYEE.CARD.3D_SECURE.APPROVE)
- content: none · body: **no_body** · SCA: gen
- evidence @7771800: `menhirClient.patch((0,o.endpointFor)(o.MENHIR_ENDPOINTS.EMPLOYEE.CARD['3D_SECURE'].APPROVE,t))`

#### `PATCH /employee/card/3d-secure/:authorizationId/reject`  (EMPLOYEE.CARD.3D_SECURE.REJECT)
- content: none · body: **no_body** · SCA: gen
- evidence @7771946: `menhirClient.patch((0,o.endpointFor)(o.MENHIR_ENDPOINTS.EMPLOYEE.CARD['3D_SECURE'].REJECT,t))`

#### `POST /employee/card/:cardId/pin`  (EMPLOYEE.CARD.PIN.SET)
- content: application/json · body: **derived** · SCA: gen · fn: `setPin`
- body:
  - `encrypted_pin` (string) **required** — client-side encrypted
  - `iv` (string) **required**
  - `session_id` (string) **required**
- notes: Requires client crypto (session key); out of scope for MCP.
- evidence @7769929: `menhirClient.post((0,o.endpointFor)(o.MENHIR_ENDPOINTS.EMPLOYEE.CARD.PIN.SET,t),{encrypted_pin:s,iv:c,session_id:E})`

#### `POST /employee/card/:id`  (EMPLOYEE.CARD.DETAIL)
- content: application/json · body: **derived** · SCA: gen · fn: `requestPhysicalCard`
- body:
  - `card.holder_name` (string) **required**
  - `card.shipping_address{address_line_1,address_line_2,zipcode,type:'card_shipping_address',country,city,district}` (object)
- evidence @7769472: `menhirClient.post((0,o.endpointFor)(o.MENHIR_ENDPOINTS.EMPLOYEE.CARD.DETAIL,s),{card:{shipping_address:c?{address_line_1:c.addressLine1,address_line_2:c.addressLine2,zipcode:c.zipCode,type:'card_shipping_address',country:c.country,city:c.city,district:c.district}:void 0,holder_name:E}}).then(t.tr...`

#### `PATCH /employee/card/activate/:id`  (EMPLOYEE.CARD.ACTIVATE)
- content: application/json · body: **derived** · SCA: gen
- body:
  - `pan_confirmation` (string) **required** — last digits of PAN as typed by user
- evidence @7769063: `menhirClient.patch((0,o.endpointFor)(o.MENHIR_ENDPOINTS.EMPLOYEE.CARD.ACTIVATE,s),{pan_confirmation:c}).then(t.transformStatus)`

#### `unknown /employee/card/apple-wallet-extension-token`  (EMPLOYEE.XPAYS.APPLE_WALLET_EXTENSION_TOKEN)
- content: unknown · body: **unverified** · SCA: gen
- notes: Constant defined, never referenced in web bundle (mobile-only wallet/PIN flows). Skip.

#### `PATCH /employee/card/lock/:id`  (EMPLOYEE.CARD.LOCK)
- content: none · body: **no_body** · SCA: gen
- evidence @7768812: `menhirClient.patch((0,o.endpointFor)(o.MENHIR_ENDPOINTS.EMPLOYEE.CARD.LOCK,s)).then(t.transformStatus)`

#### `unknown /employee/card/pin/one-time-token`  (EMPLOYEE.CARD.PIN.ONE_TIME_TOKEN)
- content: unknown · body: **unverified** · SCA: gen
- notes: Constant defined, never referenced in web bundle (mobile-only wallet/PIN flows). Skip.

#### `unknown /employee/card/pin/set`  (EMPLOYEE.CARD.PIN.SET_OLD)
- content: unknown · body: **unverified** · SCA: gen
- notes: Constant defined, never referenced in web bundle (mobile-only wallet/PIN flows). Skip.

#### `POST /employee/card/request-pin-sms/:id`  (EMPLOYEE.CARD.REQUEST_PIN_SMS)
- content: none · body: **no_body** · SCA: gen
- evidence @7769789: `menhirClient.post((0,o.endpointFor)(o.MENHIR_ENDPOINTS.EMPLOYEE.CARD.REQUEST_PIN_SMS,t))`

#### `unknown /employee/card/time-based-otp`  (EMPLOYEE.XPAYS.TIME_BASED_OTP)
- content: unknown · body: **unverified** · SCA: gen
- notes: Constant defined, never referenced in web bundle (mobile-only wallet/PIN flows). Skip.

#### `PATCH /employee/card/unlock/:id`  (EMPLOYEE.CARD.UNLOCK)
- content: none · body: **no_body** · SCA: gen
- evidence @7768922: `menhirClient.patch((0,o.endpointFor)(o.MENHIR_ENDPOINTS.EMPLOYEE.CARD.UNLOCK,s)).then(t.transformStatus)`

#### `POST /employee/cards/:id/sensitive-details`  (CARD_ENDPOINTS.SENSITIVE_DETAILS)
- content: application/json · body: **derived** · SCA: obs · fn: `getCardDetails`
- body:
  - `session_key` (string) — encrypted mode (RSA-wrapped)
  - `style` (object) — hosted mode
- response: {delivery:{method:'encrypted'|'hosted',...},expiration}
- notes: EXCLUDED from MCP (PAN/CVV). SCA dialog 'card_details'.
- evidence @7770187: `menhirClient.post((0,o.endpointFor)(c.CARD_ENDPOINTS.SENSITIVE_DETAILS,t),E)`

#### `POST /employee/cards/:id/sensitive-pin`  (CARD_ENDPOINTS.SENSITIVE_PIN)
- content: application/json · body: **derived** · SCA: obs · fn: `getCardPinView`
- body:
  - `style` (object) **required** — CARD_PIN_STYLE
- response: {delivery}
- notes: EXCLUDED (PIN). UI catches ScaCancelledError/SCA_IN_PROGRESS.
- evidence @7771278: `menhirClient.post((0,o.endpointFor)(c.CARD_ENDPOINTS.SENSITIVE_PIN,t),{style:E.CARD_PIN_STYLE})`

#### `POST /employee/loyalty-programs/:program_slug/cards`  (LOYALTY_PROGRAMS.CARDS)
- content: application/json · body: **derived** · SCA: gen
- body:
  - `card_number` (string) **required**
- evidence @8042310: `menhirClient.post((0,n.endpointFor)(o.LOYALTY_PROGRAMS_ENDPOINTS.CARDS,u),{card_number:c})`

### Compensação / plafond flex

#### `PATCH /employee/compensation/benefits/:category_slug/attributions/:id/rollover`  (EMPLOYEE.COMPENSATION.BENEFITS.ATTRIBUTIONS.ROLLOVER_BY_ID)
- content: application/json · body: **derived** · SCA: gen · fn: `patchCompensationBenefitAttributionRollover(categorySlug,id,rest)`
- body:
  - `rollover.active` (boolean) **required**
- evidence @7681458: `menhirClient.patch((0,o.endpointFor)(o.MENHIR_ENDPOINTS.EMPLOYEE.COMPENSATION.BENEFITS.ATTRIBUTIONS.ROLLOVER_BY_ID,n,E),O)`

#### `PATCH /employee/compensation/benefits/:category_slug/attributions/rollover`  (EMPLOYEE.COMPENSATION.BENEFITS.ATTRIBUTIONS.ROLLOVER)
- content: application/json · body: **derived** · SCA: gen · fn: `patchCompensationBenefitAttributionsRollover(categorySlug, rest)`
- body:
  - `rollover.active` (boolean) **required**
- evidence @7681330: `menhirClient.patch((0,o.endpointFor)(o.MENHIR_ENDPOINTS.EMPLOYEE.COMPENSATION.BENEFITS.ATTRIBUTIONS.ROLLOVER,n),E)`

### Descontos

#### `POST /employee/discounts/promo-code`  (API_ROUTES.PROMO_CODE (legacy))
- content: application/json · body: **derived** · SCA: gen
- body:
  - `discount_id` (string) **required**
- evidence @7865306: `menhirClient.post(s.PROMO_CODE,{discount_id:e}).then(e=>n.default.transformPromoCode(e))`

#### `POST /v2/employee/discounts/:id/code`  (V2.EMPLOYEE.DISCOUNTS.CODE)
- content: none · body: **no_body** · SCA: gen
- evidence @7929597: `menhirClient.post((0,o.endpointFor)(o.MENHIR_ENDPOINTS.V2.EMPLOYEE.DISCOUNTS.CODE,u)).then(t.transformDiscountCode)`

### Flexpay (EWA)

#### `POST /employee/salary/ewa/request`  (EMPLOYEE.SALARY.EWA.REQUEST)
- content: application/json · body: **derived** · SCA: gen
- body:
  - `amount` (Money{amount:int cents,currency:'EUR'}) **required**
- evidence @7697487: `menhirClient.post(E.MENHIR_ENDPOINTS.EMPLOYEE.SALARY.EWA.REQUEST,{amount:{amount:n.amount,currency:n.currency}})`

#### `unknown /employee/salary/ewa/requests`  (EMPLOYEE.SALARY.EWA.REQUESTS)
- content: unknown · body: **unverified** · SCA: gen
- notes: Never referenced in web bundle.

#### `DELETE /employee/salary/ewa/scheduling`  (EMPLOYEE.SALARY.EWA.SCHEDULE)
- content: none · body: **no_body** · SCA: gen
- evidence @7697842: `menhirClient.delete(E.MENHIR_ENDPOINTS.EMPLOYEE.SALARY.EWA.SCHEDULE)`

#### `PUT /employee/salary/ewa/scheduling`  (EMPLOYEE.SALARY.EWA.SCHEDULE)
- content: application/json · body: **derived** · SCA: gen
- body:
  - `frequency` (string) **required**
- evidence @7697918: `menhirClient.put(E.MENHIR_ENDPOINTS.EMPLOYEE.SALARY.EWA.SCHEDULE,{frequency:n})`

#### `POST /employee/salary/ewa/scheduling/confirm`  (EMPLOYEE.SALARY.EWA.SCHEDULE_CONFIRM)
- content: application/json · body: **derived** · SCA: gen
- body:
  - `frequency` (string) **required**
- evidence @7697745: `menhirClient.post(E.MENHIR_ENDPOINTS.EMPLOYEE.SALARY.EWA.SCHEDULE_CONFIRM,{frequency:n})`

#### `POST /employee/salary/ewa/scheduling/validate`  (EMPLOYEE.SALARY.EWA.SCHEDULE_VALIDATE)
- content: application/json · body: **derived** · SCA: gen
- body:
  - `frequency` (string) **required** — enum not resolved
- evidence @7697607: `menhirClient.post(E.MENHIR_ENDPOINTS.EMPLOYEE.SALARY.EWA.SCHEDULE_VALIDATE,{frequency:u}).then(n.transformEWASchedulingValidation)`

### Marketplace (Apple, lojas)

#### `POST /employee/marketplace/:productSlug/launch`  (EMPLOYEE.MARKETPLACE.PRODUCT.LAUNCH_STORE)
- content: none · body: **no_body** · SCA: gen
- response: {location} (URL to open)
- evidence @7287758: `menhirClient.post((0,p.endpointFor)(p.MENHIR_ENDPOINTS.EMPLOYEE.MARKETPLACE.PRODUCT.LAUNCH_STORE,t)).then(t=>t.location)`

### Notificações / spotlights / app

#### `unknown /employee/notifications/tokens`  (EMPLOYEE.NOTIFICATIONS.TOKEN)
- content: unknown · body: **unverified** · SCA: gen
- notes: Only referenced in refresh-skip list of interceptor; web registerDeviceToken is a no-op stub (push tokens are mobile-only). Not useful for MCP.

#### `POST /employee/spotlights/notifications/:notification_id/inactivate`  (EMPLOYEE.SPOTLIGHTS.NOTIFICATIONS.INACTIVATE)
- content: none · body: **no_body** · SCA: gen
- response: {notification}
- evidence @7618031: `menhirClient.post((0,o.endpointFor)(o.MENHIR_ENDPOINTS.EMPLOYEE.SPOTLIGHTS.NOTIFICATIONS.INACTIVATE,t),null,c)`

#### `POST /v2/employee/spotlights/:id/seen`  (V2.EMPLOYEE.SPOTLIGHTS.SEEN)
- content: none · body: **no_body** · SCA: gen
- evidence @9367123: `menhirClient.post((0,o.endpointFor)(o.MENHIR_ENDPOINTS.V2.EMPLOYEE.SPOTLIGHTS.SEEN,u),null,l).then(t.transformSpotlightCue)`

### Outros / genéricos

#### `POST /catalog/products/:productId/calculate-fees`  (CATALOG.PRODUCTS.CALCULATE_FEES)
- content: application/json · body: **derived** · SCA: gen
- body:
  - `amount` (integer cents) **required** — Money.amount only
- evidence @8828115: `menhirClient.post((0,o.endpointFor)(o.MENHIR_ENDPOINTS.CATALOG.PRODUCTS.CALCULATE_FEES,u),{amount:c.amount}).then(t.transformCatalogProductFees)`

#### `POST /nps/dismiss`  (NPS.DISMISS)
- content: none · body: **no_body** · SCA: gen
- evidence @7808296: `menhirClient.post(n.MENHIR_ENDPOINTS.NPS.DISMISS,null)`

#### `POST /nps/scores`  (NPS.SCORES)
- content: application/json · body: **derived** · SCA: gen
- body:
  - `score` (integer 0-10) **required**
  - `feedback` (string or null) **required** — null when empty
- evidence @7808358: `menhirClient.post(n.MENHIR_ENDPOINTS.NPS.SCORES,(0,s.transformNpsScorePayload)(u))`

#### `POST /v2/employee/forms/:id/submissions`  (V2.EMPLOYEE.FORMS.SUBMISSIONS)
- content: json | multipart (if file fields) · body: **derived** · SCA: gen · fn: `FormsService.submitForm`
- query: `product_id`=string, `usage_id`=string
- body:
  - `<form values>` (object) **required** — JSON = values object as-is (dynamic form from GET /v2/employee/forms/:id)
  - `payload` (string(JSON)) — multipart only: JSON of values with file entries removed
  - `<field>[path] / <field>[path][]` (file) — multipart: each file field path 'a.b' -> key 'a[b]', arrays get '[]'
- response: void; 422 -> field errors
- evidence @9006727: `menhirClient.post((0,o.endpointFor)(o.MENHIR_ENDPOINTS.V2.EMPLOYEE.FORMS.SUBMISSIONS,u),F?(0,s.buildMultipartFormData)(c,p,'payload'):c,{params:{product_id:l.productId,usage_id:l.usageId},headers:E}).then(()`

### Pedidos / reembolsos / encomendas

#### `POST /employee/marketplace/apple/orders/:orderId/cancel`  (EMPLOYEE.MARKETPLACE.APPLE.ORDERS.CANCEL)
- content: none · body: **no_body** · SCA: gen
- evidence @7287462: `menhirClient.post((0,p.endpointFor)(p.MENHIR_ENDPOINTS.EMPLOYEE.MARKETPLACE.APPLE.ORDERS.CANCEL,t))`

#### `POST /employee/marketplace/apple/stores/apple/orders`  (EMPLOYEE.MARKETPLACE.APPLE.STORES.APPLE.ORDERS)
- content: application/json · body: **derived** · SCA: gen
- body:
  - `shipping_address{address_line_1,address_line_2,zipcode,city,country,type:'shipping_address'}` (object) **required**
  - `items` (array<{quantity:1,product_id,add_ons:string[]}>) **required** — add_ons = AppleCare addOn id if chosen
  - `confirm_order_creation` (boolean)
- evidence @7286987: `menhirClient.post(p.MENHIR_ENDPOINTS.EMPLOYEE.MARKETPLACE.APPLE.STORES.APPLE.ORDERS,{shipping_address:{address_line_1:t.address.addressLine1,address_line_2:t.address.addressLine2,zipcode:t.address.zipCode,city:t.address.city,country:t.address.country,type:'shipping_address'},items:t.items.map(t=>...`

#### `POST /employee/orders/:category`  (EMPLOYEE.ORDERS.ROOT)
- content: application/json · body: **derived** · SCA: gen · Idempotency-Key · fn: `createOrder`
- path params: {"category":"benefit category slug; 'communications' changes body"}
- body:
  - `product_id` (string) **required**
  - `amount` (Money{amount:int cents,currency:'EUR'}) — non-communications
  - `has_recurrence` (boolean) — non-communications
  - `credits` (Money{amount:int cents,currency:'EUR'}) — communications only
  - `account_number` (string) — communications only
  - `holder_tax_id` (string) — communications only
- response: {order:{id}}
- evidence @7322510: `menhirClient.post((0,o.endpointFor)(o.MENHIR_ENDPOINTS.EMPLOYEE.ORDERS.ROOT,u.category),Object.assign({product_id:u.productId},l(u)?Object.assign({credits:{amount:u.credits.amount,currency:u.credits.currency}},u.accountNumber&&{account_number:u.accountNumber},u.holderTaxId&&{holder_tax_id:u.holde...`

#### `DELETE /employee/orders/:category/:id`  (EMPLOYEE.ORDERS.DETAIL)
- content: none · body: **no_body** · SCA: gen
- evidence @7323148: `menhirClient.delete((0,o.endpointFor)(o.MENHIR_ENDPOINTS.EMPLOYEE.ORDERS.DETAIL,t,c))`

#### `PATCH /employee/orders/:category/:id`  (EMPLOYEE.ORDERS.DETAIL)
- content: application/json · body: **derived** · SCA: gen
- body:
  - `amount` (Money{amount:int cents,currency:'EUR'}) **required**
  - `product_id` (string) **required**
  - `has_recurrence` (boolean) **required**
- evidence @7322992: `menhirClient.patch((0,o.endpointFor)(o.MENHIR_ENDPOINTS.EMPLOYEE.ORDERS.DETAIL,t,c),{amount:u,product_id:E,has_recurrence:O})`

#### `POST /employee/orders/:category/topup`  (EMPLOYEE.ORDERS.TOP_UP)
- content: application/json · body: **derived** · SCA: gen · Idempotency-Key · fn: `createPolicyTopUp`
- body:
  - `policy_id` (string) **required**
  - `amount` (Money{amount:int cents,currency:'EUR'}) **required**
  - `confirm_investment_topup` (boolean)
- response: {operation}
- evidence @7323301: `menhirClient.post((0,o.endpointFor)(o.MENHIR_ENDPOINTS.EMPLOYEE.ORDERS.TOP_UP,c),{policy_id:u,amount:{amount:E.amount,currency:E.currency},confirm_investment_topup:O},s).then(n=>(0,t.transformOrderOperation)`

#### `POST /employee/orders/cashouts`  (EMPLOYEE.ORDERS.CASHOUTS)
- content: application/json · body: **derived** · SCA: gen
- body:
  - `amount` (Money{amount:int cents,currency:'EUR'}) **required**
- response: {order}
- evidence @7322024: `menhirClient.post((0,o.endpointFor)(o.MENHIR_ENDPOINTS.EMPLOYEE.ORDERS.CASHOUTS),{amount:c}).then(n=>(0,t.transformOrder)`

#### `POST /employee/orders/donations`  (EMPLOYEE.ORDERS.DONATIONS.ROOT)
- content: application/json · body: **derived** · SCA: gen
- body:
  - `establishment_id` (string) **required**
  - `amount` (integer cents) **required** — Money.amount only
- response: donation order details
- evidence @7323695: `menhirClient.post(o.MENHIR_ENDPOINTS.EMPLOYEE.ORDERS.DONATIONS.ROOT,{establishment_id:c,amount:u.amount}).then(t.transformDonationOrderDetails)`

#### `PUT /employee/orders/reimbursements/:category/:id`  (EMPLOYEE.ORDERS.REIMBURSEMENTS.DETAIL)
- content: multipart/form-data · body: **derived** · SCA: gen · Idempotency-Key · fn: `createReimbursementOrder`
- body:
  - `id` (string) **required** — order_id from FILES (also in path)
  - `amount[amount]` (int cents) **required**
  - `amount[currency]` (string) **required** — 'EUR'
  - `purchased_at` (string yyyy-MM-dd) **required** — invoice date, <= today
  - `description` (string)
  - `vat_amount[amount]/vat_amount[currency]` (Money) — only if product.vatReimbursementEnabled
  - `reimbursable_item_id` (string) — only when category='retirement-investment'
  - `budget_employee_id` (string)
  - `invoice_number` (string) — required for IT
  - `fiscal_year` (number) — IT
  - `beneficiary_person_id` (string) — IT welfare
  - `education_level` (string) — required for 'it-education'
  - `custom_fields[][<field_id>]` (string) — dynamic form, dates yyyy-MM-dd, checkbox 'true'/'false'
  - `confirm_reimbursement_creation` (boolean) — send true only after 409 pending_orders
  - `support_files[]` (file) — extra support docs
- response: {order:{id}}
- evidence @7325191: `menhirClient.put((0,o.endpointFor)(o.MENHIR_ENDPOINTS.EMPLOYEE.ORDERS.REIMBURSEMENTS.DETAIL,O,T),F,Object.assign({},E,{headers:{'Content-Type':'multipart/form-data'}})).then(t=>t.order.id)`

#### `POST /employee/orders/reimbursements/:category/:id/cancel`  (EMPLOYEE.ORDERS.REIMBURSEMENTS.CANCEL)
- content: none · body: **no_body** · SCA: gen · fn: `cancelReimbursementOrder`
- evidence @7325411: `menhirClient.post((0,o.endpointFor)(o.MENHIR_ENDPOINTS.EMPLOYEE.ORDERS.REIMBURSEMENTS.CANCEL,t,c))`

#### `POST /employee/orders/reimbursements/:category/files`  (EMPLOYEE.ORDERS.REIMBURSEMENTS.FILES)
- content: multipart/form-data · body: **derived** · SCA: gen · fn: `uploadReimbursementFiles`
- body:
  - `files[]` (file) **required** — invoice file(s), key literally 'files[]', repeat per file
- response: {order_id} (draft reimbursement order)
- evidence @7324157: `menhirClient.post((0,o.endpointFor)(o.MENHIR_ENDPOINTS.EMPLOYEE.ORDERS.REIMBURSEMENTS.FILES,t),E,{headers:{'Content-Type':'multipart/form-data'}}).then(t=>({orderId:t.order_id}))`

#### `POST /employee/recurrence/instructions`  (EMPLOYEE.RECURRENCE.INSTRUCTIONS)
- content: application/json · body: **derived** · SCA: gen · Idempotency-Key · fn: `createRecurrenceInstruction`
- body:
  - `product_id` (string) **required**
  - `anchor_day` (number) **required**
  - `start_date` (string) **required**
  - `amount` (Money{amount:int cents,currency:'EUR'}) **required**
  - `metadata.account_number` (string)
  - `metadata.holder_tax_id` (string)
- evidence @8160825: `menhirClient.post(c.MENHIR_ENDPOINTS.EMPLOYEE.RECURRENCE.INSTRUCTIONS,Object.assign({product_id:u.productId,anchor_day:u.anchorDay,start_date:u.startDate,amount:{amount:u.amount.amount,currency:u.amount.currency}},u.metadata&&{metadata:{account_number:u.metadata.accountNumber,holder_tax_id:u.meta...`

#### `DELETE /employee/recurrence/instructions/:id`  (EMPLOYEE.RECURRENCE.INSTRUCTION)
- content: none · body: **no_body** · SCA: gen
- evidence @8161363: `menhirClient.delete((0,c.endpointFor)(c.MENHIR_ENDPOINTS.EMPLOYEE.RECURRENCE.INSTRUCTION,u),o).then(n=>(0,t.transformRecurrenceInstruction)`

#### `POST /v2/employee/requests/:id/cancellation`  (REQUESTS.CANCELLATION)
- content: none · body: **no_body** · SCA: gen · fn: `cancelRequest`
- evidence @7250734: `menhirClient.post((0,n.endpointFor)(u.REQUESTS_ENDPOINTS.CANCELLATION,o))`

### Perfil / empresa / família / documentos

#### `PATCH /employee/:userId`  (EMPLOYEE.DETAIL.ROOT)
- content: application/json · body: **derived** · SCA: obs · fn: `updateEmployeeDetails`
- body:
  - `employee.bank_account.number` (string IBAN)
  - `employee.address{address_line_1,address_line_2,zipcode,city,country(ISO2),district,share_with_insurer:boolean}` (object)
  - `employee.birthdate` (string yyyy-MM-dd)
  - `employee.gender` (string)
  - `employee.language` (string) — e.g. 'pt','en','es','it'
  - `employee.name` (string)
- response: {employee}
- notes: Payload keys seen at call sites (each call sends a subset). IBAN change maps to SCA dialog 'iban_update' (translation key) -> expect 401 SCA.
- evidence @7606953: `menhirClient.patch((0,n.endpointFor)(n.MENHIR_ENDPOINTS.EMPLOYEE.DETAIL.ROOT,o),{employee:E}).then(t=>e.EmployeeDTO.transformEmployee(t.employee))`

#### `PATCH /employee/:userId/phone`  (EMPLOYEE.DETAIL.PHONE)
- content: application/json · body: **derived** · SCA: gen
- body:
  - `phone.country_code` (string ISO2) **required**
  - `phone.number` (string) **required**
  - `propagate_to_all` (boolean) — sent as true when flag set
- evidence @7607297: `menhirClient.patch((0,n.endpointFor)(n.MENHIR_ENDPOINTS.EMPLOYEE.DETAIL.PHONE,e),Object.assign({phone:{country_code:(0,l.dialCodeToCountryCode)(o.dialCode),number:o.number.trim()}},E&&{propagate_to_all:!0}))`

#### `PATCH /employee/:userId/profile/address-information`  (EMPLOYEE.DETAIL.PROFILE.ADDRESS_INFORMATION)
- content: application/json · body: **derived_partial** · SCA: gen · fn: `updateEmployeeAddressDetails`
- body:
  - `employee.address{address_line_1,address_line_2,zipcode,city,country,district,share_with_insurer}` (object) **required** — passthrough, shape inferred from address call sites
- response: {employee}
- evidence @7607753: `menhirClient.patch((0,n.endpointFor)(n.MENHIR_ENDPOINTS.EMPLOYEE.DETAIL.PROFILE.ADDRESS_INFORMATION,o),{employee:E}).then(t=>e.EmployeeDTO.transformEmployee(t.employee))`

#### `PATCH /employee/:userId/profile/personal-information`  (EMPLOYEE.DETAIL.PROFILE.PERSONAL_INFORMATION)
- content: application/json · body: **derived_partial** · SCA: gen · fn: `updateEmployeePersonalDetails`
- body:
  - `employee` (object) **required** — passthrough of caller payload (same snake_case keys as DETAIL.ROOT, e.g. name, birthdate, gender)
- response: {employee}
- evidence @7607544: `menhirClient.patch((0,n.endpointFor)(n.MENHIR_ENDPOINTS.EMPLOYEE.DETAIL.PROFILE.PERSONAL_INFORMATION,o),{employee:E}).then(t=>e.EmployeeDTO.transformEmployee(t.employee))`

#### `PATCH /employee/:userId/review`  (EMPLOYEE.DETAIL.REVIEW)
- content: application/json · body: **derived** · SCA: gen · fn: `reviewEmployeeInfo`
- body:
  - `employee.bank_account.number` (string)
  - `employee.address{address_line_1,zipcode,city,country}` (object)
  - `employee.name` (string)
- response: {employee}
- evidence @7607951: `menhirClient.patch((0,n.endpointFor)(n.MENHIR_ENDPOINTS.EMPLOYEE.DETAIL.REVIEW,o),{employee:{bank_account:E.bankAccount?{number:E.bankAccount}:void 0,address:E.address?{address_line_1:E.address.addressLine1,zipcode:E.address.zipCode,city:E.address.city,country:E.address.country}:void 0,name:E.nam...`

#### `PATCH /employee/:userId/update_email`  (EMPLOYEE.DETAIL.UPDATE_EMAIL)
- content: application/json · body: **derived** · SCA: gen
- body:
  - `employee.email` (string) **required**
- notes: Followed by POST /employee/update-email-verification
- evidence @7607129: `menhirClient.patch((0,n.endpointFor)(n.MENHIR_ENDPOINTS.EMPLOYEE.DETAIL.UPDATE_EMAIL,e),{employee:{email:o}}).then(e=>({email:e.email}))`

#### `PATCH /employee/communication-preferences/:category`  (COMMUNICATION_PREFERENCES.CATEGORY)
- content: application/json · body: **derived_partial** · SCA: gen · fn: `patchCommunicationPreferences(category, patch)`
- body:
  - `channels.<channel>` (boolean) — patch object, e.g. {channels:{push:true}}, channel names (push,email,...) inferred
- evidence @8597077: `menhirClient.patch((0,t.endpointFor)(c.COMMUNICATION_PREFERENCES_ENDPOINTS.CATEGORY,u),C).then(o.transformCommunicationPreferences)`

#### `PATCH /employee/family`  (EMPLOYEE.FAMILY.ROOT)
- content: application/json · body: **derived_partial** · SCA: gen · fn: `updateFamilyMembers`
- body:
  - `members` (array) **required** — array of member objects (snake_case)
- evidence @7605750: `menhirClient.patch((0,n.endpointFor)(n.MENHIR_ENDPOINTS.EMPLOYEE.FAMILY.ROOT),{members:e})`

#### `POST /employee/family`  (EMPLOYEE.FAMILY.ROOT)
- content: multipart/form-data · body: **derived** · SCA: gen · fn: `createFamilyMember`
- body:
  - `member[type]` (string) **required** — e.g. child/spouse
  - `member[tax_id]` (string)
  - `member[short_name]` (string) **required** — defaults to first word of full_name
  - `member[gender]` (string)
  - `member[full_name]` (string) **required**
  - `member[birth_date]` (string yyyy-MM-dd)
  - `member[dependant]` (boolean)
  - `member[non_sufficient]` (boolean)
  - `member[files][]` (file) — repeat per file
- response: {member}
- evidence @7605384: `menhirClient.post(n.MENHIR_ENDPOINTS.EMPLOYEE.FAMILY.ROOT,l,{headers:{'Content-Type':'multipart/form-data'}})`

#### `PATCH /employee/family/:id`  (EMPLOYEE.FAMILY.DETAIL)
- content: application/json · body: **derived_partial** · SCA: gen · fn: `updateFamilyMember`
- body:
  - `member` (object) **required** — snake_case member fields (full_name, short_name, tax_id, gender, birth_date, ...)
- response: {member}
- evidence @7605576: `menhirClient.patch((0,n.endpointFor)(n.MENHIR_ENDPOINTS.EMPLOYEE.FAMILY.DETAIL,o),{member:E}).then(t=>e.EmployeeDTO.transformFamilyMember(t.member))`

#### `POST /employee/identifications`  (EMPLOYEE.IDENTIFICATIONS.ROOT)
- content: multipart/form-data · body: **derived** · SCA: gen · fn: `addOrUpdateEmployeeIdentification`
- body:
  - `identification[type]` (string) **required** — DocumentSlugIdentificationTypeMapping[documentType] (e.g. documentType 'transportation-card')
  - `identification[<detail>]` (string) — e.g. identification[number], identification[expires_at] (yyyy-MM-dd) for transportation card
  - `identification[files][]` (file) — front/back images
- response: {identification}
- evidence @7606534: `menhirClient.post(n.MENHIR_ENDPOINTS.EMPLOYEE.IDENTIFICATIONS.ROOT,s,{headers:{'Content-Type':'multipart/form-data'}})`

#### `POST /employee/tax-profile`  (EMPLOYEE.TAX_PROFILE)
- content: application/json · body: **derived** · SCA: gen · fn: `createTaxProfile`
- query: `validate`=boolean (default false)
- body:
  - `tax_profile.marital_status` (string) **required**
  - `tax_profile.salary` (Money{amount:int cents,currency:'EUR'}) **required**
  - `tax_profile.dependents` (number) **required**
- response: {tax_profile}
- evidence @7608484: `menhirClient.post(n.MENHIR_ENDPOINTS.EMPLOYEE.TAX_PROFILE,O(o),{params:{validate:E??!1}}).then(t=>e.EmployeeDTO.transformEmployeeTaxProfile(t.tax_profile))`

#### `PUT /employee/tax-profile`  (EMPLOYEE.TAX_PROFILE)
- content: application/json · body: **derived** · SCA: gen · fn: `updateTaxProfile`
- query: `validate`=boolean
- body:
  - `tax_profile.marital_status` (string) **required**
  - `tax_profile.salary` (Money{amount:int cents,currency:'EUR'}) **required**
  - `tax_profile.dependents` (number) **required**
- response: {tax_profile}
- evidence @7608666: `menhirClient.put(n.MENHIR_ENDPOINTS.EMPLOYEE.TAX_PROFILE,O(o),{params:{validate:E??!1}}).then(t=>e.EmployeeDTO.transformEmployeeTaxProfile(t.tax_profile))`

### Poupança / reforma / TFR (IT)

#### `POST /employee/pension-funds/contribution`  (EMPLOYEE.PENSION_FUNDS.CONTRIBUTION)
- content: application/json · body: **derived_partial** · SCA: gen
- body:
  - `contribution` (unknown) **required** — raw arg (likely Money or percentage)
- evidence @8770269: `menhirClient.post(o.MENHIR_ENDPOINTS.EMPLOYEE.PENSION_FUNDS.CONTRIBUTION,{contribution:n})`

#### `PATCH /employee/tfr`  (EMPLOYEE.TFR)
- content: application/json · body: **derived_partial** · SCA: gen · fn: `patchTFR`
- body:
  - `submission` (object) **required** — e.g. {submission:{profile:{...identity}}}, other steps send beneficiaries/fund choices (snake_case: wants_insurance_coverage, health_declarations_confirmed, insurance_coverage_type, insurance_annual_premium, beneficiary_designation_type, beneficiaries[])
- notes: Italy only. 409 handled specially.
- evidence @7970950: `menhirClient.patch(n.MENHIR_ENDPOINTS.EMPLOYEE.TFR,s).then(b)`

#### `POST /employee/tfr/documents/generate`  (EMPLOYEE.TFR_DOCUMENTS_GENERATE)
- content: none · body: **no_body** · SCA: gen
- response: {submission_id,status,documents[]}
- evidence @7971918: `menhirClient.post(n.MENHIR_ENDPOINTS.EMPLOYEE.TFR_DOCUMENTS_GENERATE,void 0).then(T)`

#### `POST /employee/tfr/documents/{id}/upload`  (EMPLOYEE.TFR_DOCUMENT_UPLOAD)
- content: multipart/form-data · body: **derived** · SCA: gen · fn: `uploadTFRSignedDocument(id,file)`
- path note: path built by function TFR_DOCUMENT_UPLOAD(id) -> /employee/tfr/documents/{id}/upload
- body:
  - `file` (file) **required**
- evidence @7972313: `menhirClient.post(n.MENHIR_ENDPOINTS.EMPLOYEE.TFR_DOCUMENT_UPLOAD(o),_,{headers:{'Content-Type':'multipart/form-data'}})`

#### `POST /employee/tfr/opt-in`  (EMPLOYEE.TFR_OPT_IN)
- content: none · body: **no_body** · SCA: gen
- response: tfr
- evidence @7972087: `menhirClient.post(n.MENHIR_ENDPOINTS.EMPLOYEE.TFR_OPT_IN,void 0).then(b)`

### Refeição (meal) / créditos / rede

#### `unknown /employee/charges`  (EMPLOYEE.CHARGES.ROOT)
- content: unknown · body: **unverified** · SCA: gen
- notes: Constant never referenced in web bundle.

#### `POST /employee/charges/:chargeId/external-card/retry`  (EMPLOYEE.CHARGES.RETRY)
- content: application/json · body: **derived** · SCA: gen · fn: `retryPayment(chargeId)`
- body:
  - `charge_id` (string) **required** — same as :chargeId
- evidence @7615079: `menhirClient.post((0,n.endpointFor)(n.MENHIR_ENDPOINTS.EMPLOYEE.CHARGES.RETRY,c),{charge_id:c})`

#### `DELETE /employee/credits/config/auto-recharge`  (EMPLOYEE.CREDITS.CONFIG.AUTO_RECHARGE)
- content: none · body: **no_body** · SCA: gen
- evidence @8442768: `menhirClient.delete(o.MENHIR_ENDPOINTS.EMPLOYEE.CREDITS.CONFIG.AUTO_RECHARGE)`

#### `PATCH /employee/credits/config/auto-recharge`  (EMPLOYEE.CREDITS.CONFIG.AUTO_RECHARGE)
- content: application/json · body: **derived** · SCA: gen
- body:
  - `target_amount` (Money{amount:int cents,currency:'EUR'}) **required**
  - `threshold_amount` (Money{amount:int cents,currency:'EUR'}) **required**
  - `payment_method_id` (string) **required**
- evidence @8442500: `menhirClient.patch(o.MENHIR_ENDPOINTS.EMPLOYEE.CREDITS.CONFIG.AUTO_RECHARGE,{target_amount:C.targetAmount,threshold_amount:C.thresholdAmount,payment_method_id:C.paymentMethodId}).then(n=>(0,t.transformCreditsAutoRechargeConfig)`

#### `POST /employee/credits/config/auto-recharge`  (EMPLOYEE.CREDITS.CONFIG.AUTO_RECHARGE)
- content: application/json · body: **derived** · SCA: gen
- body:
  - `target_amount` (Money{amount:int cents,currency:'EUR'}) **required**
  - `threshold_amount` (Money{amount:int cents,currency:'EUR'}) **required**
  - `payment_method_id` (string) **required**
- response: (mock) {target_amount,threshold_amount,payment_method_id}
- evidence @8442232: `menhirClient.post(o.MENHIR_ENDPOINTS.EMPLOYEE.CREDITS.CONFIG.AUTO_RECHARGE,{target_amount:C.targetAmount,threshold_amount:C.thresholdAmount,payment_method_id:C.paymentMethodId}).then(n=>(0,t.transformCreditsAutoRechargeConfig)`

#### `POST /employee/credits/withdrawal`  (EMPLOYEE.CREDITS.WITHDRAWAL)
- content: application/json · body: **derived** · SCA: gen · Idempotency-Key
- body:
  - `amount` (Money{amount:int cents,currency:'EUR'}) **required** — inferred Money (mock withdrawable_amount is Money)
- response: (mock) {operation_id}
- evidence @8443007: `menhirClient.post(o.MENHIR_ENDPOINTS.EMPLOYEE.CREDITS.WITHDRAWAL,{amount:C.amount},u).then(n=>(0,t.transformCreditsWithdraw)`

#### `POST /employee/establishments/request`  (EMPLOYEE.ESTABLISHMENTS.REQUEST)
- content: application/json · body: **derived** · SCA: gen
- body:
  - `establishment_request.email` (string) **required**
  - `establishment_request.name` (string) **required**
  - `establishment_request.phone{country_code,number}` (object)
  - `establishment_request.contact_name` (string)
  - `establishment_request.establishment_type_slug` (string) **required**
  - `establishment_request.location_description` (string)
  - `establishment_request.family_member_name` (string)
- response: {establishment_request}
- evidence @8027564: `menhirClient.post(s.MENHIR_ENDPOINTS.EMPLOYEE.ESTABLISHMENTS.REQUEST,{establishment_request:{email:E,name:o,phone:u&&b?{country_code:u,number:b}:void 0,contact_name:h||void 0,establishment_type_slug:l,location_description:c,family_member_name:p}}).then(n=>(0,t.transformEstablishmentRequest)`

#### `PATCH /employee/meal/config/fringe-overlap`  (EMPLOYEE.MEAL.CONFIG.FRINGE_OVERLAP)
- content: application/json · body: **derived** · SCA: gen
- body:
  - `active` (boolean) **required**
- evidence @7619326: `menhirClient.patch(n.MENHIR_ENDPOINTS.EMPLOYEE.MEAL.CONFIG.FRINGE_OVERLAP,{active:E})`

#### `POST /employee/meal/config/single-transaction`  (EMPLOYEE.MEAL.CONFIG.SINGLE_TRANSACTION)
- content: application/json · body: **derived** · SCA: gen · fn: `activateMealSinglePayment`
- body:
  - `payment_method_id` (string) **required**
- evidence @7619219: `menhirClient.post(n.MENHIR_ENDPOINTS.EMPLOYEE.MEAL.CONFIG.SINGLE_TRANSACTION,{payment_method_id:E})`

#### `POST /employee/networks/establishments/request`  (EMPLOYEE.NETWORKS.REQUEST)
- content: application/json · body: **unverified** · SCA: gen · fn: `requestNetworkEstablishment`
- body:
  - `<payload>` (object) **required** — passed through unchanged from caller, likely same shape as ESTABLISHMENTS.REQUEST
- evidence @8028016: `menhirClient.post(s.MENHIR_ENDPOINTS.EMPLOYEE.NETWORKS.REQUEST,t)`

#### `DELETE /employee/payments/methods/:paymentMethodId`  (EMPLOYEE.PAYMENTS.METHODS.DELETE)
- content: none · body: **no_body** · SCA: gen
- evidence @8586428: `menhirClient.delete((0,E.endpointFor)(E.MENHIR_ENDPOINTS.EMPLOYEE.PAYMENTS.METHODS.DELETE,t))`

#### `POST /employee/payments/methods/:paymentMethodId/payment-request`  (EMPLOYEE.PAYMENTS.METHODS.PAYMENT_REQUEST)
- content: application/json · body: **derived_partial** · SCA: gen · fn: `createPaymentIntent`
- body:
  - `<amount>` (unknown) **required** — raw 'amount' arg sent as entire body (likely Money object)
- response: {payment_request:{provider_payment_data:{client_secret}}}
- notes: Stripe confirmCardPayment follows; not MCP-able.
- evidence @8586238: `menhirClient.post((0,E.endpointFor)(E.MENHIR_ENDPOINTS.EMPLOYEE.PAYMENTS.METHODS.PAYMENT_REQUEST,t),o).then(t=>({clientSecret:t.payment_request.provider_payment_data.client_secret}))`

#### `POST /employee/payments/methods/setup`  (EMPLOYEE.PAYMENTS.METHODS.SETUP)
- content: application/json · body: **derived** · SCA: gen · fn: `getPaymentMethodIntent(purpose)`
- body:
  - `purpose` (string) **required** — enum not resolved (constant c.PAYMENT etc.)
- response: {client_secret ...} -> Stripe confirmCardSetup
- notes: Stripe card setup; requires browser Stripe.js -> not MCP-able.
- evidence @8585939: `menhirClient.post(E.MENHIR_ENDPOINTS.EMPLOYEE.PAYMENTS.METHODS.SETUP,{purpose:o}).then(n=>(0,t.transformPaymentMethodIntent)`

### Seguros

#### `PATCH /employee/insurances/:id/:familyMemberId`  (EMPLOYEE.INSURANCES.COVERED_MEMBER)
- content: application/json · body: **derived** · SCA: gen
- body:
  - `payment_type` (string) **required**
- evidence @7896841: `menhirClient.patch((0,l.endpointFor)(l.MENHIR_ENDPOINTS.EMPLOYEE.INSURANCES.COVERED_MEMBER,e,n),{payment_type:t})`

#### `POST /employee/insurances/:id/:familyMemberId`  (EMPLOYEE.INSURANCES.COVERED_MEMBER)
- content: application/json · body: **derived** · SCA: gen
- body:
  - `payment_type` (string) **required**
  - `use_grace_period` (boolean)
- evidence @7897019: `menhirClient.post((0,l.endpointFor)(l.MENHIR_ENDPOINTS.EMPLOYEE.INSURANCES.COVERED_MEMBER,e,n),{payment_type:t,use_grace_period:o})`

#### `POST /employee/insurances/exclusions`  (EMPLOYEE.INSURANCES.REMOVE_PERSON_FROM_POLICY)
- content: application/json · body: **derived** · SCA: gen
- body:
  - `policy_id` (string) **required**
  - `person_id` (string) **required**
- evidence @7897312: `menhirClient.post((0,l.endpointFor)(l.MENHIR_ENDPOINTS.EMPLOYEE.INSURANCES.REMOVE_PERSON_FROM_POLICY),{policy_id:e,person_id:n})`

#### `POST /employee/insurances/opt-in/confirm`  (EMPLOYEE.INSURANCES.CONFIRM_OPT_IN)
- content: application/json · body: **derived** · SCA: gen
- body:
  - `policy_id` (string) **required**
  - `family_member_ids` (string[]) **required**
- evidence @7898870: `menhirClient.post(l.MENHIR_ENDPOINTS.EMPLOYEE.INSURANCES.CONFIRM_OPT_IN,{policy_id:e,family_member_ids:n})`

#### `POST /employee/insurances/opt-in/estimate`  (EMPLOYEE.INSURANCES.PLAN_ESTIMATIONS)
- content: application/json · body: **derived** · SCA: gen
- body:
  - `policy_id` (string) **required**
  - `family_members_ids` (string[]) **required** — note plural 'members' here
- evidence @7898642: `menhirClient.post((0,l.endpointFor)(l.MENHIR_ENDPOINTS.EMPLOYEE.INSURANCES.PLAN_ESTIMATIONS),{policy_id:e,family_members_ids:n}).then(e=>(0,p.transformInsuranceAvailablePlan)`

#### `POST /employee/insurances/opt-out`  (EMPLOYEE.INSURANCES.REMOVE_FROM_POLICY)
- content: application/json · body: **derived** · SCA: gen
- body:
  - `policy_id` (string) **required**
- evidence @7897171: `menhirClient.post((0,l.endpointFor)(l.MENHIR_ENDPOINTS.EMPLOYEE.INSURANCES.REMOVE_FROM_POLICY),{policy_id:e})`

#### `POST /employee/insurances/simulation`  (EMPLOYEE.INSURANCES.PLAN_SIMULATION)
- content: application/json · body: **derived** · SCA: gen
- body:
  - `policy_id` (string) **required**
  - `persons` (array<person minus 'files'>) **required** — person = {id?,type,full_name,short_name,tax_id?,gender,birth_date,selected}
- response: {simulation}
- evidence @7899111: `menhirClient.post((0,l.endpointFor)(l.MENHIR_ENDPOINTS.EMPLOYEE.INSURANCES.PLAN_SIMULATION),{policy_id:n,persons:t.map(n=>(0,o.default)(n,e))}).then(e=>(0,p.transformPlanSimulation)`

#### `POST /employee/insurances/simulation/confirm`  (EMPLOYEE.INSURANCES.PLAN_CONFIRMATION)
- content: multipart/form-data · body: **derived** · SCA: gen
- body:
  - `policy_id` (string) **required**
  - `payment_method` (string) **required**
  - `persons[<i>][id]` (string)
  - `persons[<i>][type]` (string) **required**
  - `persons[<i>][full_name]` (string) **required**
  - `persons[<i>][short_name]` (string) **required**
  - `persons[<i>][tax_id]` (string)
  - `persons[<i>][gender]` (string) **required**
  - `persons[<i>][birth_date]` (string) **required**
  - `persons[<i>][selected]` (boolean) **required**
  - `persons[<i>][files][<j>]` (file)
- notes: getFormDataFromObject(...,'',true) => indexed array keys persons[0][...]
- evidence @7900120: `menhirClient.post((0,l.endpointFor)(l.MENHIR_ENDPOINTS.EMPLOYEE.INSURANCES.PLAN_CONFIRMATION),n,{headers:{'Content-Type':'multipart/form-data'}})`

#### `POST /employee/insurances/simulation/eligibility`  (EMPLOYEE.INSURANCES.PLAN_ELIGIBILITY)
- content: application/json · body: **derived** · SCA: gen
- body:
  - `policy_id` (string) **required**
  - `persons` (array<{type,full_name,short_name,tax_id,gender,birth_date}>) **required**
- response: {eligibility}
- evidence @7899504: `menhirClient.post((0,l.endpointFor)(l.MENHIR_ENDPOINTS.EMPLOYEE.INSURANCES.PLAN_ELIGIBILITY),t).then(e=>(0,p.transformPlanEligibility)`

#### `POST /employee/insurances/upgrade-options`  (EMPLOYEE.INSURANCES.UPGRADE_OPTIONS)
- content: application/json · body: **derived** · SCA: gen
- body:
  - `policy_id` (string) **required**
  - `payment_method` (string) **required**
  - `family_member_ids` (string[]) **required**
- evidence @7897980: `menhirClient.post(l.MENHIR_ENDPOINTS.EMPLOYEE.INSURANCES.UPGRADE_OPTIONS,{policy_id:e,payment_method:n,family_member_ids:t})`

### Vouchers (creche, educação, mobilidade)

#### `POST /employee/budgets/:budgetEmployeeId/vouchers/childcare`  (EMPLOYEE.BUDGETS.VOUCHERS.CHILDCARE)
- content: application/json · body: **derived** · SCA: gen · Idempotency-Key · fn: `submitChildcareVoucher`
- body:
  - `amount` (Money{amount:int cents,currency:'EUR'}) **required**
  - `school_id` (string) **required**
- evidence @7336890: `menhirClient.post((0,E.endpointFor)(E.MENHIR_ENDPOINTS.EMPLOYEE.BUDGETS.VOUCHERS.CHILDCARE,t),{amount:{amount:o.amount,currency:o.currency},school_id:l},p)`

#### `POST /employee/vouchers/:type`  (EMPLOYEE.VOUCHERS.ROOT)
- content: application/json · body: **derived** · SCA: gen · Idempotency-Key · fn: `createVoucher`
- path params: {"type":["childcare","education"]}
- body:
  - `voucher.family_member_id` (string) **required**
  - `voucher.establishment_id` (string) **required**
  - `voucher.amount` (Money{amount:int cents,currency:'EUR'}) **required**
  - `voucher.confirm_voucher_creation` (string) — literally 'confirm_voucher_creation' when user confirms after a warning, else omitted
- response: {voucher}
- evidence @7580860: `menhirClient.post((0,o.endpointFor)(o.MENHIR_ENDPOINTS.EMPLOYEE.VOUCHERS.ROOT,O),{voucher:{family_member_id:u,establishment_id:h,amount:{amount:c.amount,currency:c.currency},confirm_voucher_creation:E}},s).then(n=>n)`

### Welfare (IT) / fringe

#### `POST /employee/welfare/allocations`  (EMPLOYEE.WELFARE.ALLOCATION)
- content: application/json · body: **derived** · SCA: gen · fn: `submitWelfareAllocation`
- body:
  - `category_slug` (string) **required**
  - `sub_category_slug` (string) **required**
  - `beneficiary` (string) **required** — beneficiary id/value from GET welfare/beneficiaries
- evidence @7666066: `menhirClient.post(E.MENHIR_ENDPOINTS.EMPLOYEE.WELFARE.ALLOCATION,t)`

#### `DELETE /employee/welfare/allocations/:id`  (EMPLOYEE.WELFARE.ALLOCATIONS.DETAIL)
- content: none · body: **no_body** · SCA: gen
- evidence @7666464: `menhirClient.delete((0,E.endpointFor)(E.MENHIR_ENDPOINTS.EMPLOYEE.WELFARE.ALLOCATIONS.DETAIL,t))`

#### `unknown /employee/welfare/allocations/:id`  (EMPLOYEE.WELFARE.ALLOCATION_DETAIL)
- content: unknown · body: **unverified** · SCA: gen
- notes: Duplicate constant of ALLOCATIONS.DETAIL; never referenced.

#### `POST /employee/welfare/allocations/:id/invoice`  (EMPLOYEE.WELFARE.ALLOCATIONS.INVOICE)
- content: multipart/form-data · body: **derived** · SCA: gen
- body:
  - `file` (file) **required**
- evidence @7666805: `menhirClient.post((0,E.endpointFor)(E.MENHIR_ENDPOINTS.EMPLOYEE.WELFARE.ALLOCATIONS.INVOICE,t),O,{headers:{'Content-Type':'multipart/form-data'}})`

#### `PATCH /employee/welfare/config/auto-convert`  (EMPLOYEE.WELFARE.CONFIG.AUTO_CONVERT)
- content: application/json · body: **derived** · SCA: gen
- body:
  - `active` (boolean) **required**
- evidence @7667174: `menhirClient.patch(E.MENHIR_ENDPOINTS.EMPLOYEE.WELFARE.CONFIG.AUTO_CONVERT,{active:t})`

#### `POST /employee/welfare/fringe/topup`  (EMPLOYEE.WELFARE.FRINGE_TOPUP)
- content: application/json · body: **derived** · SCA: gen · fn: `submitWelfareFringeTopup`
- body:
  - `amount` (Money{amount:int cents,currency:'EUR'}) **required**
- response: (mock) {topup:{amount,operation_id}}
- evidence @7666568: `menhirClient.post(E.MENHIR_ENDPOINTS.EMPLOYEE.WELFARE.FRINGE_TOPUP,t)`

#### `POST /employee/welfare/fringe/topup/simulate`  (EMPLOYEE.WELFARE.FRINGE_TOPUP_SIMULATE)
- content: application/json · body: **derived** · SCA: gen
- body:
  - `amount` (Money{amount:int cents,currency:'EUR'}) **required**
- evidence @7666645: `menhirClient.post(E.MENHIR_ENDPOINTS.EMPLOYEE.WELFARE.FRINGE_TOPUP_SIMULATE,t)`

