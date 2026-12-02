# iOS App

Status: Draft, 2026-12-01.

This spec builds WriteNow for iPhone in `mobile-app/`: a native Swift and SwiftUI app on the same API as the web app, with every signed-in web feature, camera import of paper letters, push notifications for received and opened letters, and universal links for letter URLs. It also lists, and builds into the app, everything App Review requires for an app where users send content to each other, from the lessons of the Rook submission.

Related: `docs/brief.md` section 3.2, Clarifications "Clients" 1 to 4; `mobile-app/README.md`; `docs/specs/03-backend.md`; `docs/specs/04-web-app.md`; `docs/specs/05-premium-experience-with-transaction.md`; `docs/specs/06-ai-enabled-letter-editing.md`.

## 1. Scope

1. The app target `WriteNow` and the Swift package `WriteNowKit` per `mobile-app/README.md`.
2. Every signed-in feature of `docs/specs/04-web-app.md` except admin pages.
3. Camera import, push notifications, universal links.
4. App Store readiness: privacy, safety, account deletion, review materials, TestFlight and submission.
5. Not in this spec: iPad-specific layouts (the app is iPhone only and runs on iPad in compatibility mode), widgets, Apple Watch, purchases (`docs/specs/05-premium-experience-with-transaction.md` leg `PRM-6`).

## 2. Behavior

### 2.1 Platform

1. Deployment target iOS 26.0, iPhone only, portrait and landscape, bundle id `social.writenow.app`, display name WriteNow, the Rook Apple Developer team.
2. `WriteNowKit` modules: `WriteNowModels` (Codable models matching `backend/src/models/api`, decoded against `export:fixtures`), `WriteNowContent` (`LetterContent` to and from `AttributedString`, layout metrics shared by the renderer and editor), `WriteNowNetworking` (`APIClient`, endpoints, errors, retry, SSE parser), `WriteNowAuth` (`AuthService` protocol, token provider), `WriteNowFeatures` (one `@Observable` view model per feature).
3. The app target holds views, the design system, and platform services: Amplify Cognito auth, APNs registration, PhotosPicker, VisionKit document camera, font registration, the draft store.
4. Debug builds talk to Test, Release builds to Prod; `Config/Local.xcconfig` points Debug at `http://localhost:4000`.

### 2.2 Authentication

1. Sign up, sign in, verify email, forgot and reset password with Amplify Swift `AWSCognitoAuthPlugin` against the stage's `ios` client, with a show password toggle and the password rules shown before submission.
2. Sign up requires accepting the Terms of Use. A signed-in user whose `termsAcceptedVersion` is older than `currentTermsVersion` sees the Terms screen first and cannot continue without accepting.
3. A migrated user who signs in gets the reset path of `docs/specs/04-web-app.md` section 2.3 rule 4.
4. Sessions persist in the keychain; tokens refresh through Amplify.

### 2.3 Navigation

A tab bar with Library, Inbox (badge with unread count), Write (a centered action), Stationery and Account. Every screen supports Dynamic Type to accessibility sizes, VoiceOver labels and hints, and reduced motion.

### 2.4 Library, Inbox and Letters

1. Library: letters as stationery cards with the share badges of `docs/specs/04-web-app.md` section 2.7, folders with create, rename, delete and move, filters, pull to refresh, swipe to delete with confirmation.
2. Inbox: received letters, sealed letters as envelopes, swipe actions Block sender and Report.
3. Scheduled: pending scheduled shares with cancel.
4. Letter view: the renderer draws `LetterContent` on the stationery with the letter's fonts, scaled as one surface to the screen width; sealed letters show the code entry and a reveal animation (a fade with reduced motion); the menu offers Block sender and Report to recipients and Edit and Share to authors.
5. Fonts: the 12 default handwriting fonts ship in the app bundle; others download from `/fonts/ttf/<slug>.ttf` on first use, register with `CTFontManagerRegisterFontURLs` for the process, and cache in Application Support. Until a font is ready the text renders in the letter's fallback face.
6. Stationery images load from `/stationery/` with a disk cache of 100 MB.

### 2.5 Editor

1. The editor is SwiftUI `TextEditor` bound to an `AttributedString` with a WriteNow attribute scope (size, ink, span font, block style), on the stationery background, converting to and from `LetterContent` without loss through `WriteNowContent`. Lists, closing blocks and images are block attributes the converter maps one to one.
2. A keyboard toolbar holds bold, italic, underline, strikethrough, size, alignment, lists, closing, ink color, span font, photo, undo and redo. A sheet picks stationery by category (Premium marked) and the letter font with live previews.
3. Photos come from PhotosPicker or the camera, converted to JPEG at 2,048 pixels on the long edge, uploaded through `POST /v1/uploads`, and inserted with editable alt text.
4. Autosave follows `docs/specs/04-web-app.md` section 2.5 rule 5: 2 seconds after the last change, server-confirmed saved time, revision conflicts shown with both versions, and unsent changes kept in an on-device draft store (SwiftData) and sent when the network returns.
5. Word count and a focus mode that hides the toolbar until a tap.

### 2.6 Share, Import and Account

1. The share flow has the four steps of `docs/specs/04-web-app.md` section 2.8, plus the system share sheet for the link and the QR image, and Save to Photos for the QR image.
2. Import opens the VisionKit document camera (or PhotosPicker), uploads the page, and opens the new letter with the confidence notice. It is Premium (`docs/specs/05-premium-experience-with-transaction.md` section 2.3).
3. Account: name, email, Premium status, email and push preferences, blocked senders with Unblock, AI consent toggle, Terms, privacy policy, support, and Delete account.
4. Delete account is reached from Account in two taps, explains what is deleted, requires typing DELETE, calls `DELETE /v1/me`, signs out and returns to the welcome screen.

### 2.7 Writing Help and Knowledge

1. Premium accounts get the five actions of `docs/specs/06-ai-enabled-letter-editing.md` section 2.3 from a "Writing help" button in the editor toolbar, with streaming previews over the `aiStreamUrl` SSE endpoint, and rewrite from the text selection menu.
2. The consent screen of section 2.1 of that spec appears before the first use; "Write it myself" closes it without changes.
3. Knowledge: notes, documents (from Files), photos (PhotosPicker) and recipients, with ingestion state.

### 2.8 Push Notifications

1. The app asks for notification permission after the user's first share or first received letter, never at launch, with a screen explaining why first.
2. The device token is registered with `PUT /v1/me/devices/{token}` (environment `SANDBOX` in Debug, `PRODUCTION` in Release) and removed on sign out.
3. Notifications: "<Author> sent you a letter" and "<Recipient> opened your letter", never including letter text. Tapping opens the letter.

### 2.9 Universal Links

1. The web hosting serves `/.well-known/apple-app-site-association` listing `/view/*` and `/letters/*` for app id `<team>.social.writenow.app`; the app declares `applinks:writenow.social` and `applinks:test.writenow.social`.
2. A letter link opens the letter view in the app; other paths open in the browser.

### 2.10 App Store Requirements

| Requirement | Guideline | How the app meets it |
|---|---|---|
| Account deletion in the app | 5.1.1(v) | Section 2.6 rule 4 |
| Terms accepted before content access, with zero tolerance for objectionable content | 1.2 | Section 2.2 rule 2 |
| Report objectionable content | 1.2 | Report on every received letter and inbox row |
| Block abusive users | 1.2 | Block sender on every received letter and inbox row |
| Filter and act on reports within 24 hours | 1.2 | Admin review queue with email to support on every report (`docs/specs/03-backend.md` section 2.8); `support@writenow.social` monitored |
| Published contact information | 1.2, 1.5 | Support URL `https://writenow.social/support` and support email in the app and listing |
| AI data-sharing disclosure and consent | 5.1.2(i) | Section 2.7 rule 2, enforced on the server |
| Privacy policy in the app and listing | 5.1.1(i) | Account, sign up, AI consent; `https://writenow.social/privacy` with an AI section `#ai` |
| Privacy manifest | 5.1.2 | `PrivacyInfo.xcprivacy`: no tracking; collected Email Address, Name, User ID, Photos, Other User Content (letters, knowledge), Other Diagnostic Data, each linked to the user for App Functionality; required-reason APIs declared for the app's own code (`UserDefaults` `CA92.1`), and the Organizer privacy report checked for the Amplify and AWS SDK manifests |
| App Privacy labels | 5.1.1 | Entered in App Store Connect to match the manifest |
| Sign in with Apple | 4.8 | Not required: email and password only, no third-party login |
| In-app purchase for digital goods | 3.1.1 | No purchase until `PRM-6`; the Premium sheet before it offers no external purchase link |
| Working reviewer experience | 2.1 | Demo account in Prod, granted Premium, seeded by `npm run demo:seed -- --stage Prod` in `backend/` with received, sealed, scheduled and shared letters, folders and knowledge items; its credentials and review notes entered in App Store Connect by the owner |
| Export compliance | | `ITSAppUsesNonExemptEncryption` is `NO` (HTTPS only) |
| Age rating | | Questionnaire answered with user-generated content and messaging; rating 13+ to match the Terms' minimum age |
| Release builds hold no test hooks | 2.3 | `make release-check` fails on debug-only symbols or launch-argument switches in the Release binary |

### 2.11 Release

1. `make archive`, `make export` and `make upload` produce and upload a build with a timestamp build number; the owner manages App Store Connect.
2. Screenshots are captured by `make screenshots`: an XCUITest that signs in as the Test demo account on the iPhone 6.9 inch and 6.3 inch simulators and saves the library, editor, letter view, sealed reveal, share flow and writing help screens.
3. TestFlight internal testing first, then external testing with Beta App Review, then App Store submission; review notes explain sealed letters, where report, block and account deletion are, the AI consent, and that writing help needs the Premium demo account.

## 3. Data Model

None on the server beyond `docs/specs/03-backend.md`. On device: the SwiftData draft store (letter id, content, revision, pending flag) and the font and image caches, all deleted on sign out and account deletion.

## 4. API

The app calls the routes of `docs/specs/03-backend.md` section 4, `docs/specs/05-premium-experience-with-transaction.md` section 4 and `docs/specs/06-ai-enabled-letter-editing.md` section 4, and adds none.

## 5. Infrastructure

| Resource | Construct | Stack | Grants |
|---|---|---|---|
| `/.well-known/apple-app-site-association` with content type `application/json` | `WebHosting` | App | None |
| APNs key secret | `Secret` (`docs/specs/02-infrastructure.md` section 2.5) | Stateful | Read by `notifications` |
| Demo account seeding script | `backend/` script `demo:seed` | None (runs with the project profile after confirmation) | Cognito admin and table writes for the demo account only |

## 6. Local Development

| Capability | AWS implementation | Local implementation | Fake | Setting |
|---|---|---|---|---|
| API | Stage API | Local server through `Config/Local.xcconfig` | Hand-written fakes in Kit tests | `API_BASE_URL` |
| Auth | Amplify Cognito | `DevAuthService` sending `x-dev-caller`, compiled only into Debug builds with `LOCAL_AUTH=1` set by `Local.xcconfig` | Fake `AuthService` in tests | `LOCAL_AUTH` |
| Push | APNs sandbox | Recording push on the local server; simulator push with `xcrun simctl push` | Fake registrar | `APP_PUSH` on the server |

## 7. Testing

| Tier | Tests |
|---|---|
| Unit | `WriteNowKit` at 90% or more: model decoding against every backend fixture; `LetterContent` and `AttributedString` conversion both ways for every node and mark; every view model with fake services and an injected clock (autosave timing, conflicts, offline queue, limits, consent); SSE parsing; API error mapping |
| Functional | XCUITest against the local server with the `ci` preset: sign up, write with toolbar actions, autosave and relaunch, share in each mode, read as the recipient, unlock, block, report, folders, import with fake OCR, writing help with the fake, account deletion; accessibility audit (`performAccessibilityAudit`) on every screen |
| Integration | The same core flows against Test with `itest-` users, run by `make test-integration` after the owner's confirmation; not part of the pipeline |

## 8. Cost

| Item | Estimated fixed monthly cost |
|---|---|
| Apple Developer Program | Already paid for the Rook team |
| APNs | 0 US dollars |

## 9. Legs

| Leg | Scope | Packages | Tests |
|---|---|---|---|
| `IOS-1` | Design system, tab navigation, `APIClient` with the full error model, models for every fixture, AASA file | `mobile-app`, `web-app` | Kit unit tests; functional: launch and tabs against the local server |
| `IOS-2` | Authentication, Terms gate, migrated-user reset, `DevAuthService` | `mobile-app` | Kit unit tests; functional: sign up and sign in |
| `IOS-3` | `WriteNowContent` converter and the letter renderer, font download and registration, stationery cache | `mobile-app` | Kit unit tests for every node; functional: rendered fixtures |
| `IOS-4` | Library, folders, inbox, scheduled list, letter view, unlock reveal | `mobile-app` | Kit unit tests; functional: lists, unlock, folder moves |
| `IOS-5` | Editor with toolbar, pickers, photos, autosave, draft store, focus mode | `mobile-app` | Kit unit tests; functional: write, autosave, relaunch, conflict |
| `IOS-6` | Share flow, system share sheet, QR save, universal links | `mobile-app` | Kit unit tests; functional: each share mode, link opening |
| `IOS-7` | Account, preferences, blocks, reports, account deletion | `mobile-app` | Kit unit tests; functional: block, report, deletion |
| `IOS-8` | Push notifications: permission flow, registration, notification handling | `mobile-app` | Kit unit tests; functional: simulator push opens the letter |
| `IOS-9` | Camera import | `mobile-app` | Kit unit tests; functional: import with fake OCR |
| `IOS-10` | Writing help and knowledge screens with SSE streaming | `mobile-app` | Kit unit tests; functional: each action with the fake |
| `IOS-11` | App Store readiness: privacy manifest, `make release-check`, `make screenshots`, `demo:seed`, `docs/runbooks/apple-developer.md` updated with the WriteNow app record, review notes and APNs key steps | `mobile-app`, `backend`, `docs` | `make release-check`; functional: screenshot flow; integration: demo account seeded in Test |
| `IOS-12` | TestFlight and App Store submission with the owner | `mobile-app` | Beta App Review and App Review |

## Appendix: Implementation Progress

No legs built yet.
