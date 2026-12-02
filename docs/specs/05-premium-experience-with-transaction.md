# Premium Experience with Transactions

Status: Draft, 2026-12-01.

This spec defines WriteNow Premium end to end: the entitlement each account holds, the features Premium unlocks, the Free monthly letter limit, how admins grant Premium, what Free users see when they reach a Premium feature or their limit, and, in its final part, buying Premium as an auto-renewing App Store subscription in the iOS app that the web app honors. Parts 2.1 to 2.4 are built with the rest of the rewrite; the transaction part (section 2.5) is built only after the owner approves its legs.

Related: `docs/brief.md` Clarifications "Premium" 1 to 4, "Clients" 4; `docs/specs/03-backend.md`; `docs/specs/04-web-app.md`; `docs/specs/06-ai-enabled-letter-editing.md`; `docs/specs/07-ios-app.md`.

## 1. Scope

1. The entitlement model and `EntitlementService`, used by every gated route.
2. Gating rules and the Free monthly limit.
3. Admin grants and the first admin.
4. Upgrade and limit experiences on web and iOS.
5. App Store subscriptions: purchase, verification, renewal, expiry, refund and restore (section 2.5).
6. Not in this spec: web payments of any kind, Stripe, promotional offers, family sharing.

## 2. Behavior

### 2.1 Entitlements

1. Each account has at most one entitlement record per source (`ADMIN`, `APPLE`). An account is Premium when any record has tier `PREMIUM` and either no `expiresAt` or an `expiresAt` in the future. Otherwise it is Free.
2. `EntitlementService.summary(account)` returns `tier`, the active `source`, `expiresAt`, and `usage` (`lettersCreatedThisMonth`, `monthlyLetterLimit`, `resetsAt`). `GET /v1/me` includes it.
3. The legacy `membershipType` attribute is written `PREMIUM` or `FREE` to mirror the effective tier, for readers of the legacy shape.
4. Entitlement checks read the Library record on every gated request; nothing depends on token claims, so a grant applies on the next request without signing out.

### 2.2 Admin Grants

1. `POST /v1/admin/premium` grants Premium by `email` or `accountId`, with optional `expiresAt` and `note` (0 to 200 characters), writing the `ADMIN` record with `grantedBy` and `grantedAt`.
2. `DELETE /v1/admin/premium/{accountId}` removes the `ADMIN` record. An `APPLE` record is unaffected.
3. `GET /v1/admin/premium` lists Premium accounts with source, grant date, expiry and note.
4. Admins are added with the script of `docs/specs/09-admin-features.md` section 2.1, and manage Premium from the admin console's Premium page (section 2.7 of that spec).
5. The App Review demo account (`docs/specs/07-ios-app.md` section 2.10) is granted Premium by an admin grant without expiry.

### 2.3 Gating Rules

| Feature | Free | Premium | Enforced in |
|---|---|---|---|
| New letters, including imports | 3 per calendar month (UTC) | Unlimited | `POST /v1/letters`, `POST /v1/letters/import` |
| Editing, sharing, receiving, unlocking, folders, scheduling | Unlimited | Unlimited | Not gated |
| Free stationery | Yes | Yes | Not gated |
| Premium stationery | Shown with a Premium mark, previewable in the picker | Yes | `POST` and `PATCH /v1/letters` reject a Premium `stationeryKey` with `PREMIUM_REQUIRED` |
| Photo import | No | Yes | `POST /v1/uploads` purpose `IMPORT`, `POST /v1/letters/import` |
| AI drafting, editing and knowledge base | No | Yes | Every `/v1/ai/` route |

1. The monthly limit is the runtime setting `limits.freeMonthlyLetters`, default 3 (`docs/specs/09-admin-features.md` section 2.4). The monthly counter is `ACCOUNT#<id>` / `USAGE#<yyyy-mm>` with `lettersCreated`. `consumeLetterCredit` increments it with a condition that, for a Free account, it is below the limit, in the same request that creates the letter; a failed condition returns `402 LETTER_LIMIT_REACHED` with `resetsAt`. Deleting a letter does not return a credit. The welcome letter does not count.
2. When Premium lapses, letters already on Premium stationery keep rendering and editing with it; switching to another Premium design is rejected; knowledge base items are kept and unusable until Premium returns.
3. Stationery `tier` comes from the catalog data files (`docs/specs/03-backend.md` section 2.4). Every legacy design stays `FREE`. New seasonal sets (issues #79 to #89) are added as `PREMIUM`.

### 2.4 Upgrade and Limit Experience

1. A Free user who reaches a Premium feature sees the Premium sheet: what Premium includes (Premium stationery, unlimited letters, copy text from a photo, writing help with AI), and how to get it. Before section 2.5 ships, the sheet says "Premium is invitation-only during early access" with a "Request access" link to `/contact?topic=premium`. After it ships, the iOS sheet offers the subscription and the web sheet says "Get Premium in the WriteNow iOS app" with the App Store link.
2. A Free user at the limit who starts a letter sees: "You have written 3 letters this month. Free accounts write 3 new letters a month. Your next letter is available on <date>." with the Premium sheet's action. Existing drafts stay editable.
3. The library header shows Free users "2 of 3 letters left this month".
4. `/account` and the iOS Account screen show the tier, its source, the renewal or expiry date, and, for `APPLE`, "Manage subscription" (the App Store subscriptions page).
5. `/pricing` and the marketing pricing section list Free and Premium as in section 2.3.

### 2.5 App Store Subscriptions

1. Subscription group `WriteNow Premium` with products `social.writenow.premium.monthly` and `social.writenow.premium.yearly`, auto-renewing, priced by the owner in App Store Connect.
2. The iOS app sells them with StoreKit 2, setting `appAccountToken` to the account id (a UUID). After a verified purchase it sends the transaction's JWS to `POST /v1/purchases/apple`.
3. The backend verifies every JWS with the App Store Server Library's `SignedDataVerifier` against Apple's root certificates, the bundle id `social.writenow.app` and the stage's environment (Sandbox in Test, Production in Prod), rejects a transaction whose `appAccountToken` is not the caller's account, and writes the `APPLE` record with `expiresAt` from `expiresDate` and `originalTransactionId`.
4. `POST /v1/webhooks/app-store` (public) receives App Store Server Notifications V2, verifies the signed payload the same way, and updates the record: `SUBSCRIBED`, `DID_RENEW` extend `expiresAt`; `EXPIRED`, `REFUND`, `REVOKE` end it; `DID_FAIL_TO_RENEW` with a grace period keeps Premium until the grace period ends. Each notification is stored by `notificationUUID` and processed once.
5. "Restore Purchases" on iOS sends every current transaction through rule 3.
6. A daily `reconcileSubscriptions` job calls the App Store Server API `Get All Subscription Statuses` for every `APPLE` record expiring within 3 days, with the API key from secret `WriteNow-AppStoreApi-<Stage>`.
7. An admin grant and a subscription can coexist; the account is Premium while either is active.
8. The iOS paywall shows the price, period, auto-renewal terms, and links to the Terms and the privacy policy (Guideline 3.1.2).

## 3. Data Model

| Entity | Table | Key | Attributes | Indexes | Retention |
|---|---|---|---|---|---|
| Entitlement | `WriteNow-Library-<Stage>` | `ACCOUNT#<accountId>` / `ENTITLEMENT#<source>` | `tier`, `source`, `grantedBy`, `grantedAt`, `expiresAt`, `note`, `originalTransactionId`, `productId`, `environment` | `GSI1`: `ENTITLEMENTS#PREMIUM` / `<grantedAt>` | Until removed or account deletion |
| Usage | `WriteNow-Library-<Stage>` | `ACCOUNT#<accountId>` / `USAGE#<yyyy-mm>` | `lettersCreated` | None | `ttl` 13 months |
| Apple transaction link | `WriteNow-Library-<Stage>` | `APPLE_TX#<originalTransactionId>` / `LINK` | `accountId` | None | Kept |
| App Store notification | `WriteNow-Library-<Stage>` | `APPLE_NOTIFY#<notificationUUID>` / `RECEIVED` | `type`, `subtype`, `receivedAt` | None | `ttl` 90 days |

## 4. API

| Method and path | Tier | Request | Response | Errors |
|---|---|---|---|---|
| `GET /v1/admin/premium` | `ADMIN` | Query `cursor` | `premiumList.ts` | None |
| `POST /v1/admin/premium` | `ADMIN` | `grantPremiumRequest.ts` | `entitlement.ts` | `VALIDATION_ERROR`, `NOT_FOUND` |
| `DELETE /v1/admin/premium/{accountId}` | `ADMIN` | None | `204` | `NOT_FOUND` |
| `POST /v1/purchases/apple` | `USER` | `applePurchaseRequest.ts` | `entitlement.ts` | `VALIDATION_ERROR`, `FORBIDDEN` |
| `POST /v1/webhooks/app-store` | `PUBLIC` | Apple `responseBodyV2` | `200` | `VALIDATION_ERROR` |

Bundles: the admin routes append to `adminRoutes.ts`; the purchase and webhook routes form the bundle `purchases`, added by leg `PRM-5`.

## 5. Infrastructure

| Resource | Construct | Stack | Grants |
|---|---|---|---|
| Entitlement reads and usage writes | Existing bundles | App | Library read and write on `ACCOUNT#` items for `letters`, `accounts`, `ai` |
| Admin premium routes | `admin` bundle | App | Library read and write |
| `purchases` bundle | `ApiBundle` | App | Library read and write; read secret `WriteNow-AppStoreApi-<Stage>` |
| `reconcileSubscriptions` | `ScheduledJob` `cron(0 6 * * ? *)` | App | Library read and write; read the secret |
| App Store Server API key | `Secret` | Stateful | Read by `purchases` and `reconcileSubscriptions` |

## 6. Local Development

| Capability | AWS implementation | Local implementation | Fake | Setting |
|---|---|---|---|---|
| App Store verification | App Store Server Library with Apple roots | StoreKit Testing in Xcode with a local `WriteNow.storekit` configuration; the verifier accepts Xcode-signed transactions only in the `local` preset | Fixed decoded transactions | `APP_APPSTORE` (`xcode`, `apple`, `fake`) |

1. Local seeds include a Free user at 2 of 3 letters, a Free user at the limit, an admin-granted Premium user and an expired Premium user.
2. `POST /local/run/reconcile-subscriptions` runs the daily job.

## 7. Testing

| Tier | Tests |
|---|---|
| Unit | `EntitlementService` for every combination of sources and expiry; `consumeLetterCredit` at 0, 2, 3 and across a month boundary with an injected clock; every gated route returns `PREMIUM_REQUIRED` or `LETTER_LIMIT_REACHED` for Free; JWS verification with valid, wrong bundle, wrong environment and wrong account token fixtures; each notification type; notification idempotency |
| Functional | Free user hits the limit and sees the notice on the local stack; admin grants Premium and the next request is unlimited; lapse keeps existing Premium stationery; purchase with fake verification and a renewal and refund notification |
| Integration | Test: admin grant and revoke on an `itest-` user; limit on a fresh `itest-` Free user; the webhook rejects an unsigned payload. Sandbox purchase is run by the owner on a device (`docs/runbooks/apple-developer.md`), not in the pipeline |

## 8. Cost

| Item | Estimated fixed monthly cost |
|---|---|
| Secrets Manager, App Store API key per stage | 0.80 US dollars |
| Apple commission | 15% of subscription revenue under the App Store Small Business Program (usage) |

## 9. Legs

| Leg | Scope | Packages | Tests |
|---|---|---|---|
| `PRM-1` | `EntitlementService`, entitlement and usage DAOs, `consumeLetterCredit`, `PREMIUM_REQUIRED` and `LETTER_LIMIT_REACHED`, gating on letters, uploads, import and stationery, `GET /v1/me` summary | `backend` | Unit; functional: limit and gating flows; integration: limit on an `itest-` user |
| `PRM-2` | Admin premium routes, stationery `tier` on new seasonal files | `backend`, `cdk` | Unit; functional: grant and revoke; integration: grant and revoke in Test |
| `PRM-3` | Web: Premium sheet, limit notice, usage in the library header, account tier display, pricing copy | `web-app` | Unit; functional: Free and Premium flows with axe; integration: account page in Test |
| `PRM-4` | iOS: Premium sheet, limit notice, account tier display (no purchase) | `mobile-app` | Kit unit tests; functional: XCUITest of the limit notice against the local server |
| `PRM-5` | Transactions, after owner approval: `purchases` bundle, JWS verification, App Store Server Notifications V2 endpoint, `reconcileSubscriptions`, App Store API secret, `docs/runbooks/apple-developer.md` section for products and the notification URL | `backend`, `cdk`, `docs` | Unit; functional: fake purchase, renewal, refund; integration: webhook rejects unsigned payloads in Test |
| `PRM-6` | Transactions, after owner approval: iOS StoreKit 2 purchase, restore, manage subscription, paywall terms, `WriteNow.storekit` | `mobile-app` | Kit unit tests with StoreKit Testing; functional: XCUITest purchase against the local server with Xcode-signed transactions |
| `PRM-7` | Transactions, after owner approval: web and marketing copy for App Store purchase | `web-app` | Unit; functional: Premium sheet copy |

## Appendix: Implementation Progress

No legs built yet.
