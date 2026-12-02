# Push Notifications

Status: Draft, 2026-12-01. Section 2 is the product model for the owner's review; legs `PUSH-2` onward run after the owner approves it.

This spec defines when WriteNow interrupts someone and what it says: which events notify whom, on which devices, with what words, how often, and how a person controls it. It covers the iOS app through Apple Push Notification service and browsers through the W3C Push API (Web Push), from one product model, so a person gets the same notification wherever they are signed in. Email stays in `docs/specs/03-backend.md` section 2.6.

Related: `docs/brief.md` Clarifications "Push Notifications" 1; `docs/specs/03-backend.md` sections 2.6 to 2.8; `docs/specs/07-ios-app.md`; `docs/specs/09-admin-features.md` section 2.4.

## 1. Scope

1. The product model: notification types, audiences, copy, preferences, frequency rules, permission prompts and the badge.
2. Devices: registration of iOS devices and browser subscriptions per account.
3. Delivery through APNs and Web Push from the existing notifications queue.
4. Not in this spec: email notifications, in-app notification history, marketing or promotional pushes (WriteNow sends none).

## 2. Product Model

### 2.1 Principles

1. A push tells a person about something another person did with a letter, or about their own letter being delivered. WriteNow never sends promotional, re-engagement or upsell pushes.
2. A push never contains letter text, a secret code, or a letter title on a recipient's device, because lock screens are visible to others. Authors see their own titles.
3. Every type can be turned off on its own, and the person's choice applies to every device they are signed in on.
4. Blocked authors, reported letters and letters removed by moderation never cause a push.

### 2.2 Notification Types

| Type | Event | Who gets it | Title | Body | Opens | Default |
|---|---|---|---|---|---|---|
| `LETTER_RECEIVED` | `LetterShared` with a recipient who has an account | Recipient | WriteNow | `<Author name> sent you a letter` | The letter | On |
| `SEALED_LETTER_RECEIVED` | `LetterShared` in `SECRET_CODE` mode | Recipient | WriteNow | `<Author name> sent you a sealed letter. Ask them for the code to open it.` | The unlock screen | On |
| `LETTER_OPENED` | `LetterOpened` | Author | WriteNow | `<Recipient name> opened "<title>"` | The letter | On |
| `SCHEDULED_LETTER_DELIVERED` | `LetterShared` from a scheduled share | Author | WriteNow | `Your letter "<title>" was delivered to <recipient name>` | The letter | On |
| `DRAFT_REMINDER` | A draft untouched for 3 days with at least 50 words | Author | WriteNow | `Your letter "<title>" is waiting to be finished` | The editor | Off |

1. A name is the person's first name when set, otherwise the part of their email before the `@`.
2. `DRAFT_REMINDER` is sent at most once per draft and at most once per week per person, at 18:00 in the person's last known time zone.
3. An untitled letter is shown as "your letter".

### 2.3 Frequency and Timing

1. `LETTER_OPENED` is sent once per letter and recipient.
2. A person receives at most 10 pushes per hour; further pushes in that hour are not sent, and email still follows its own preferences.
3. Quiet hours, when on, run from 22:00 to 08:00 in the person's time zone. Pushes in quiet hours are delivered silently (no sound, no banner on iOS through the `passive` interruption level, and `silent` on Web Push), and still update the badge.
4. Pushes for one letter replace each other on the device (APNs `apns-collapse-id` and Web Push `tag` set to the letter id).

### 2.4 Preferences

1. Each person has push preferences: one switch per type in section 2.2, quiet hours on or off (default off), and their time zone (from the device, updated on each app or site start).
2. Preferences are edited in Account on web and iOS under "Notifications", which also lists the devices receiving pushes with their name ("iPhone", "Chrome on macOS") and a Remove action.
3. Turning a type off stops it on every device at once.

### 2.5 Permission Prompts

1. iOS asks for permission after the person's first share or when their first received letter is opened, never at first launch, after a WriteNow screen that says what WriteNow will send and offers "Turn on" and "Not now". "Not now" waits 14 days before asking again, at the next qualifying moment.
2. The web asks only after the person turns on "Notifications in this browser" in Account, or accepts the same explanation shown once after their first share. A browser that denied permission shows how to re-enable it in its settings.
3. Web Push requires a supported browser: current Chrome, Edge, Firefox and Safari on macOS, Chrome on Android, and Safari on iOS 16.4 or later for WriteNow added to the Home Screen. Elsewhere the switch is hidden.

### 2.6 Badge

1. The iOS app badge shows the number of received letters not yet opened, sent with every push and updated when the app opens.
2. The web tab title shows the same count as `(n) WriteNow` while the site is open.

## 3. Data Model

| Entity | Table | Key | Attributes | Indexes | Retention |
|---|---|---|---|---|---|
| Device | `WriteNow-Library-<Stage>` | `ACCOUNT#<accountId>` / `DEVICE#<deviceId>` | `channel` (`APNS`, `WEB_PUSH`), `token` (APNs) or `subscription` (Web Push endpoint and keys), `environment` (`SANDBOX`, `PRODUCTION`), `label`, `createdAt`, `lastSeenAt` | None | Deleted when the provider reports it gone, on sign out, or 180 days after `lastSeenAt` |
| Push preferences | `AccountTable` / `WriteNow-Account-Test` | `id` | `pushPreferences` (map: one boolean per type, `quietHours`, `timeZone`) | None | Until account deletion |
| Push sent | `WriteNow-Library-<Stage>` | `NOTIFY#<eventId>` / `PUSH#<type>#<accountId>` | `sentAt` | None | 30 days (`docs/specs/03-backend.md` section 2.6 rule 3) |
| Hourly push count | `WriteNow-Library-<Stage>` | `RATE#PUSH#<accountId>` / `<yyyy-mm-ddThh>` | `count` | None | 2 hours |
| Draft reminder sent | `WriteNow-Library-<Stage>` | `ACCOUNT#<accountId>` / `REMINDER#<letterId>` | `sentAt` | None | Until the letter is deleted |

`deviceId` is the SHA-256 of the APNs token or the Web Push endpoint, so registering the same device twice updates one item.

## 4. API

| Method and path | Tier | Request | Response | Errors |
|---|---|---|---|---|
| `GET /v1/me/devices` | `USER` | None | `deviceList.ts` | None |
| `PUT /v1/me/devices/{deviceId}` | `USER` | `registerDeviceRequest.ts` (channel, token or subscription, environment, label, time zone) | `device.ts` | `VALIDATION_ERROR` |
| `DELETE /v1/me/devices/{deviceId}` | `USER` | None | `204` | None |
| `PATCH /v1/me` | `USER` | `updateMeRequest.ts` gains `pushPreferences` | `me.ts` | `VALIDATION_ERROR` |
| `GET /v1/push/web-config` | `PUBLIC` | None | `webPushConfig.ts` (the VAPID public key) | None |

The device routes append to `accountsRoutes.ts`; the web config route to `publicRoutes.ts`.

## 5. Delivery

1. The `notifications` controller of `docs/specs/03-backend.md` section 2.6 maps each event to the types of section 2.2, applies the rules of sections 2.1 to 2.4 and the feature switch `pushEnabled` (`docs/specs/09-admin-features.md` section 2.4), and sends to every device of the target through the `PushSender` capability, idempotently per event, type and person.
2. APNs: HTTP/2 to `api.push.apple.com` (or the sandbox host for `SANDBOX` devices) with token authentication from the secret `WriteNow-Apns-<Stage>` (key id, team id, `.p8` key), topic `social.writenow.app`, `apns-push-type: alert`. A `410` or `BadDeviceToken` response deletes the device.
3. Web Push: the `web-push` library with VAPID keys from the secret `WriteNow-WebPush-<Stage>`, subject `mailto:support@writenow.social`, time to live 1 day, encrypted payload with type, title, body, letter id and badge count. A `404` or `410` response deletes the device.
4. The web app's service worker `sw.js` shows the notification, sets the tag, and focuses or opens the letter URL on click; it caches nothing.
5. The `draftReminder` schedule runs every hour and sends `DRAFT_REMINDER` to people whose local time is 18:00 and who have it on, using the `AccountLettersIndex` query of their drafts.

## 6. Infrastructure

| Resource | Construct | Stack | Grants |
|---|---|---|---|
| `WriteNow-Apns-<Stage>`, `WriteNow-WebPush-<Stage>` | `Secret` | Stateful | Read by `notifications` and `draftReminder` only |
| Device routes | `accounts` bundle | App | Library read and write on `DEVICE#` items |
| Web config route | `public` bundle | App | Read the VAPID public key from the stage `config.json` values written by CDK |
| `notifications` controller | Existing `Function` | App | Adds Library writes on `RATE#PUSH#` and reads of the two secrets |
| `draftReminder` | `ScheduledJob` `cron(0 * * * ? *)` | App | Read accounts and letters (`AccountLettersIndex`), Library read and write; read the two secrets |

The owner creates the APNs key in the Apple Developer account and stores it with `docs/runbooks/apple-developer.md`; `npm run push:vapid -- --stage <Test|Prod>` in `backend/` generates the VAPID pair and writes it to the secret after confirmation.

## 7. Local Development

| Capability | AWS implementation | Local implementation | Fake | Setting |
|---|---|---|---|---|
| Push sender | APNs and Web Push | Web Push to the local browser with a VAPID pair in `backend/.local/vapid.json`; APNs recorded and replayed to the simulator with `xcrun simctl push` by `npm run push:simulator` | Recording sink at `GET /local/recorded/push` | `APP_PUSH` (`local`, `aws`, `recording`) |

1. Browsers allow service workers and Web Push on `http://localhost`, so web push works end to end on the local stack.
2. `POST /local/run/draft-reminder` runs the reminder job with an injected clock.

## 8. Testing

| Tier | Tests |
|---|---|
| Unit | The type mapping for every event; copy for every type, including untitled letters and names without a first name; blocked, reported and removed letters send nothing; hourly cap; quiet hours per time zone with an injected clock; collapse ids and tags; device cleanup on provider errors; preference parsing; the service worker's click handling |
| Functional | On the local stack: share, open and schedule flows produce the recorded pushes of section 2.2 and none for a blocked author; turning a type off stops it; draft reminder at 18:00 local; Playwright subscribes a browser and receives a push; XCUITest receives a simulator push and opens the letter |
| Integration | Test: device registration and removal; a share to an `itest-` user with a recorded Web Push subscription returns a delivered status from the push service; APNs sandbox delivery is checked by the owner on a device |

## 9. Cost

| Item | Estimated fixed monthly cost |
|---|---|
| Secrets Manager, two secrets per stage | 1.60 US dollars |
| APNs and Web Push services | 0 US dollars |
| `draftReminder` hourly Lambda runs | Under 0.01 US dollars |

## 10. Legs

| Leg | Scope | Packages | Tests |
|---|---|---|---|
| `PUSH-1` | Product model in code: types, copy, preference model on `/v1/me`, device routes and DAO, web config route | `backend`, `cdk` | Unit; functional: device and preference routes; integration: device routes in Test |
| `PUSH-2` | Delivery after owner approval of section 2: `PushSender` with APNs, Web Push and recording, secrets, `push:vapid`, rules of sections 2.1 to 2.4 in the `notifications` controller | `backend`, `cdk` | Unit; functional: recorded pushes per flow; integration: Web Push delivery in Test |
| `PUSH-3` | Web: service worker, permission flow, Notifications settings with devices, tab title count | `web-app` | Unit; functional: Playwright subscription and receipt with axe |
| `PUSH-4` | iOS: permission flow, registration, notification handling and deep links, badge, Notifications settings | `mobile-app` | Kit unit tests; functional: simulator push opens the letter |
| `PUSH-5` | `DRAFT_REMINDER` and the `draftReminder` job | `backend`, `cdk` | Unit with an injected clock; functional: reminder through `/local/run`; integration: job exists in Test |

## Appendix: Implementation Progress

No legs built yet.
