# Web App

Status: Draft, 2026-12-01.

This spec rewrites the WriteNow web client in `web-app/` on React, TypeScript, Vite and Tailwind CSS: a new marketing site, the signed-in library, a rich letter editor on stationery, the share and unlock flows, letter views that keep every legacy URL working, account and safety settings, and admin pages. It addresses the owner's usability feedback in issue #109 and every open web issue in `docs/legacy/README.md` section 5. The app runs in memory mode before the backend exists and against the local server through `npm run dev`.

Related: `docs/brief.md` sections 1 and 3.1, Clarifications "Letters and Sharing" 1 to 6, "Clients" 3 and 4; `docs/specs/03-backend.md`; `docs/specs/05-premium-experience-with-transaction.md` section 2.4; `docs/specs/06-ai-enabled-letter-editing.md` section 2.5.

## 1. Scope

1. Marketing pages, authentication pages, the library, editor, share flow, letter views, stationery gallery, account.
2. The letter renderer shared by the editor, the views and the marketing examples.
3. Live and memory services for every backend route in `docs/specs/03-backend.md` section 4.
4. Not in this spec: the paywall and upgrade screens (`docs/specs/05-premium-experience-with-transaction.md`), the AI panel (`docs/specs/06-ai-enabled-letter-editing.md`), web push (`docs/specs/08-push-notifications.md`), the admin console (`docs/specs/09-admin-features.md`).

## 2. Behavior

### 2.1 Marketing Site

1. Routes: `/` (home), `/how-it-works`, `/pricing`, `/stationery` (public gallery), `/faq`, `/contact`, `/privacy`, `/terms`, `/support`. Every page has a title, description and Open Graph image, and is crawlable: the build step `scripts/prerender.ts` renders these routes with React's `prerenderToNodeStream` into `dist/<route>/index.html`, and the CloudFront rewrite function serves those files for their paths.
2. The home page, top to bottom: a hero with the headline "Write a letter worth keeping", a live letter on stationery that types itself once (static when reduced motion is set), and the primary action "Start writing" (issue #109); three live example letters on different stationery and fonts; how it works in four steps (write, choose stationery and font, share by link, code or QR, they read and keep it); share modes explained, with "Unlock a sealed letter" presented as a reveal moment; "Copy text from a photo of a paper letter" (issue #109 wording); statistics from `GET /v1/stats` (issue #95); pricing summary; FAQ excerpt; footer.
3. The FAQ answers: what WriteNow costs, what Free includes and what Premium adds, whether personal information is safe in a letter and who can see it, how sealed letters work, how photo import works and which files it takes, how to delete an account.
4. `/contact` posts to `POST /v1/contact` and shows a confirmation; it does not open an email client (issue #109).
5. The footer links the pages and the App Store badge once the iOS app is live.
6. The visual design uses the brand colors `#0E67B4` (primary) and `#F7F3E8` (paper), League Gothic for display headings, a serif body face, and paper textures from `docs/legacy/web-images/` where they fit. Layouts work from 320 pixels wide (issue #109 mobile experience).

### 2.2 Design System

1. Tailwind tokens: `primary` `#0E67B4`, `paper` `#F7F3E8`, `ink` `#1B2430`, `success` `#2E7D5B`, `warning` `#8F5E14`, `danger` `#B23A48`, each meeting WCAG 2.2 AA against `paper` and white (issue #96).
2. Components: button, icon button, text field, select, checkbox, switch, dialog, sheet, toast, tabs, menu, tooltip, skeleton, spinner, empty state, error state. Each is under 200 lines and keyboard operable, with visible focus and 44 pixel targets.
3. Icons are inline SVG with text alternatives.

### 2.3 Authentication

1. `/signup`, `/signin`, `/forgot-password`, `/reset-password`, `/verify-email` use Amplify JS Auth against the stage pool from `config.json`.
2. Password fields have a show and hide toggle (issue #62) and state the password rules before submission.
3. Sign up collects email, password, optional first and last name, and acceptance of the Terms of Use, which state that objectionable content and abusive users are not tolerated. A signed-in user whose `termsAcceptedVersion` is older than `currentTermsVersion` sees the Terms screen before anything else.
4. A user migrated from the legacy system who signs in gets "We moved WriteNow to a new home. Check your email for a reset code" and the reset form.
5. After sign-in the app goes to the page the user came from, or `/library`.
6. The ID token is sent as `Authorization: Bearer <token>` on every API call, refreshed by Amplify.

### 2.4 Navigation

1. Signed in, the header holds: Library, Inbox (with unread count), Stationery, the "Write a letter" button, and the user menu (Account, Blocked senders, Admin for admins, Sign out). Sign out lives only in the user menu (issue #109).
2. On small screens the header collapses to a bottom tab bar with the same items.

### 2.5 Editor

1. `/write` starts a letter, optionally from `?stationery=<key>`; `/write/<id>` edits one. A Free account at its monthly limit sees the limit notice from `docs/specs/05-premium-experience-with-transaction.md` section 2.4 instead of a new draft.
2. The editor is TipTap on ProseMirror with a schema of exactly the nodes and marks of `docs/specs/03-backend.md` section 2.3, converting to and from `LetterContent` without loss. Pasted content is reduced to that schema.
3. The page shows the letter on its stationery at the stationery's aspect ratio, in the letter font. A toolbar holds: bold, italic, underline, strikethrough, text size, alignment, bulleted and numbered lists, closing block, ink color, span font, insert photo, undo, redo. Every action has a keyboard shortcut listed in a help dialog.
4. A side panel (a sheet on small screens) picks stationery by category with Premium sets marked, and the letter font with a live preview of the letter's first line. Stationery thumbnails show a spinner until loaded (issue #98).
5. Autosave sends `PATCH` 2 seconds after the last change and on blur, with `expectedRevision`. The status reads "Saving", "Saved at 3:42 PM" from the server's `lastModifiedTimestamp` (issue #105), or "Offline, changes kept on this device" with the draft held in IndexedDB and sent when back online. A `REVISION_CONFLICT` shows both versions and lets the user keep one.
6. Word and character counts show in the status bar. Distraction-free mode hides every control except the letter and the status, toggled with a button or `Ctrl+Shift+F`.
7. Inserting a photo uploads through `POST /v1/uploads` after converting HEIC to JPEG and downscaling to 2,048 pixels, shows progress, and inserts the image node with alt text the user can edit.
8. A secret code letter shows its code and lock state in the editor's share summary (issue #101).
9. "Share" opens the share flow; "Delete" asks for confirmation and returns to the library.

### 2.6 Stationery

1. `/stationery` lists the catalog by category with search by name; selecting one opens `/write?stationery=<key>` (issue #99).
2. Stationery renders as a CSS background on a `div`, never an `img`, so the browser's save-image menu is absent (issue #102); images load from `/stationery/` through CloudFront.

### 2.7 Library and Inbox

1. `/library` lists the user's letters as cards on their stationery thumbnails, with title, preview, last edited time and a share badge: Draft, Shared by link, Sealed with code (with the code, issue #101), QR code, Scheduled for a date, Opened. Filters: All, Drafts, Shared; sort by edited or created.
2. Folders appear in a sidebar (a select on small screens): create, rename, delete, and move letters by drag and drop or a "Move to" menu (issue #18).
3. `/inbox` lists received letters, newest first, with sealed letters shown as an envelope with the author and "Enter the code to open". Each item has a menu with Block sender and Report.
4. `/scheduled` lists pending scheduled shares with their send time in the user's time zone and a Cancel action.
5. Every list has loading skeletons, an empty state with a next action, and an error state with retry.

### 2.8 Share Flow

1. A dialog of four steps with Back, Next and Cancel on every step (issue #109): who (an email, or "anyone with the link"; when the letter already has a recipient, the step states "<email> will no longer be able to open this letter"), how (link, secret code, QR code, each explained in one sentence), when (now, or a date and time with the user's time zone), confirm (summary and "Notify them by email" checkbox, issue #56).
2. The result step shows the link with a copy button, the secret code, or the QR image with download, and a "Done" button back to the library.

### 2.9 Letter Views

1. `/view/<id>` renders a public letter for anyone, with a "Write your own letter" call to action for visitors.
2. `/letters/<id>` renders a private letter for its author or recipient; a signed-out visitor is sent to sign in and returned. A sealed letter shows the envelope and the code form first, then opens with an animated reveal (static with reduced motion).
3. The renderer draws `LetterContent` on the stationery with fonts loaded from `/fonts/<slug>.woff2`, preserving the editor's layout at every width by scaling the letter as one surface. Legacy plain-text letters render with their line breaks.
4. Recipients see Block sender and Report in the letter menu; authors see opened state and Edit.
5. Legacy paths keep working: `/edit/<id>` redirects to `/write/<id>`, `/share/<id>` to `/write/<id>?share=1`, `/profile` and `/profile/letters` to `/library`, `/profile/inbox` to `/inbox`, `/profile/scheduled-shares` to `/scheduled`, `/profile/stationery` to `/stationery`, `/account` to `/account`.

### 2.10 Account

1. `/account` shows name, email, Premium status (from `docs/specs/05-premium-experience-with-transaction.md`), email preferences, push settings (`docs/specs/08-push-notifications.md`), blocked senders with Unblock, and Delete account with a typed confirmation.
2. Admins reach the admin console at `/admin` from the user menu (`docs/specs/09-admin-features.md`).

### 2.11 Fonts

1. The 219 font families are self-hosted as `woff2` files in `web-app/public/fonts/`, with a `ttf` copy of each in `web-app/public/fonts/ttf/` for the iOS app, built by `npm run fonts:sync` from the Google Fonts API into the repository, each under its SIL Open Font License, with the licenses in `web-app/public/fonts/LICENSES/`.
2. Fonts load on demand with `font-display: swap`; the editor's font picker loads previews lazily as they scroll into view.

## 3. Data Model

None on the server. The browser keeps unsent drafts in IndexedDB database `writenow-drafts`, keyed by letter id, deleted after a successful save.

## 4. API

The web app calls the routes of `docs/specs/03-backend.md` section 4 and adds none. Every response is parsed with the zod models from `@api-models`.

## 5. Infrastructure

| Resource | Construct | Stack | Grants |
|---|---|---|---|
| Prerendered marketing pages and the app shell | `WebHosting` (`docs/specs/01-baseline-infra.md`) | App | None |
| Stage `config.json` field `appStoreUrl` | `WebHosting` | App | None |
| Content Security Policy additions: `img-src` for the attachments bucket's presigned host and `/legacy-imports/`, `connect-src` for the stage API and Cognito | `WebHosting` | App | None |

## 6. Local Development

| Capability | AWS implementation | Local implementation | Fake | Setting |
|---|---|---|---|---|
| Data services | Live services against the stage API | Live services against `http://localhost:4000` | Memory services with `test-data/` | `VITE_DATA_MODE` |
| Auth | Amplify against the stage pool | `x-dev-caller` header with a user picker shown only in local and memory builds | Same | `config.json` `auth: "dev"` |

1. `npm run dev:memory` runs every page with `test-data/` and no backend, which is how the marketing site and editor are prototyped first.
2. The local user picker offers `demo` seed users (author, recipient, Premium, admin) and is excluded from live builds by `liveBundleGuard`.

## 7. Testing

| Tier | Tests |
|---|---|
| Unit | Every component, hook, service and page at 90% or more per file; the TipTap schema converts every `LetterContent` node and mark both ways without loss, and pasted HTML reduces to the schema; the renderer for every node; autosave timing, revision conflict and offline queue with fake timers; legacy redirects |
| Functional | Playwright against the local stack with the `ci` preset and axe on every page: visitor reads the home page and a public letter; sign up and provisioning; write with every toolbar action, autosave, reload shows the saved letter; share in each mode and read as the recipient; unlock a sealed letter; block and report; folders; scheduled share cancelled; account deletion; admin resolves a report; each page at 320 and 1280 pixels wide |
| Integration | The same core flows against Test with `itest-` users and `SMOKE_WRITES=stage`; Prod runs the visitor flows and a public letter read-only |

## 8. Cost

| Item | Estimated fixed monthly cost |
|---|---|
| Fonts and prerendered pages in the web bucket (about 15 MB) | Under 0.01 US dollars |
| CloudFront transfer at current traffic | Free tier |

## 9. Legs

| Leg | Scope | Packages | Tests |
|---|---|---|---|
| `WEB-1` | Design system tokens and components, layout shell, header and bottom tabs, error and empty states | `web-app` | Unit for every component; functional: axe on a component gallery page in memory mode |
| `WEB-2` | Letter renderer, ink palette, font loading, `fonts:sync` with the 219 families and licenses, stationery backgrounds | `web-app` | Unit for every node and legacy text; functional: rendered example letters with axe |
| `WEB-3` | Marketing site: every route of section 2.1 with prerendering, stats, stationery gallery, contact form, legal pages | `web-app` | Unit; functional: every marketing page at two widths with axe; integration: Test marketing pages and Prod read-only |
| `WEB-4` | Authentication pages with Amplify, the dev user picker, migrated-user reset path | `web-app` | Unit with Amplify mocked; functional: sign up and sign in on the local stack; integration: sign in with an `itest-` user in Test |
| `WEB-5` | Library, folders, inbox, scheduled list | `web-app` | Unit; functional: lists, folder moves, empty and error states; integration: library in Test |
| `WEB-6` | Editor: TipTap schema and conversion, toolbar, stationery and font panel, autosave with revisions and offline queue, counts, distraction-free mode, photo insert | `web-app` | Unit including lossless conversion; functional: every toolbar action, autosave, reload, conflict; integration: write and reload in Test |
| `WEB-7` | Share flow, letter views, unlock reveal, legacy redirects, read state | `web-app` | Unit; functional: each share mode end to end, unlock, legacy URLs; integration: share and read between two `itest-` users |
| `WEB-8` | Account page, preferences, blocked senders, account deletion | `web-app` | Unit; functional: deletion flow; integration: preferences in Test |
| `WEB-9` | Photo import page with upload, progress and the confidence notice | `web-app` | Unit; functional: import with fake OCR; integration: import a fixture image in Test |

## Appendix: Implementation Progress

### `WEB-1`, 2026-12-04

1. `warning` is `#8F5E14`: the first value, `#B7791F`, reaches only 3.3:1 on `paper`, below the AA ratio rule 1 requires. `tests/unit/tokens.test.ts` checks every color token against `paper` and white.
2. `src/components/ui/` holds the sixteen components of section 2.2 rule 2; `Sheet` is `Dialog` with side placement, and both keep focus inside, close on Escape and the backdrop, and return focus to the opener. `src/components/layout/` holds `AppShell` (skip link, header, page, footer, and the bottom tab bar when signed in), `Header`, `BottomTabs` and `Footer`. The session is a prop until leg `WEB-4` supplies it.
3. `/gallery` shows every component and exists only in development builds, where the functional tier checks it with axe closed and with each overlay open.
4. Gates: build clean; lint 0 warnings; 76 unit tests, every file at 90% or more; 8 functional tests at desktop and mobile widths with axe.

### `WEB-2`, 2026-12-04

1. `backend/src/models/api/letterContent.ts` and `inkPalette.ts` define `LetterContent` version 1 and the eight inks, each at 4.5:1 or more on paper; the web app imports them through `@api-models`. They land in this leg because the renderer needs them before the letter routes.
2. `backend/data/fonts/` holds the 219 catalog families with their Google Fonts category. `npm run fonts:sync` fetches each family's regular style, or its italic when it has no upright one (`Molle`), limited to the Latin characters letters use through the CSS API's `text` parameter: 219 woff2 files (6 MB), 219 ttf files (16 MB) and 219 licenses (2 MB). Full character sets measured 99 MB of ttf. Bold text uses the browser's synthesized bold, because most families publish one weight.
3. `LetterSurface` lays a letter out on an 800 by 1036 unit page with the stationery's 1545 by 2000 proportions and scales the page as one surface to the available width. Stationery is a CSS background repeated per page; no stationery image is an `img` element. Legacy `body` text renders with its line breaks, and a legacy CSS font stack such as `Snell Roundhand, cursive` is passed to the browser unchanged.
4. Fonts load on demand through the FontFace API with `font-display: swap`. The Vite dev server serves `/stationery/*` from `cdk/assets/stationery/`, so memory mode shows real stationery.
5. `src/content/exampleLetters.ts` holds the home page's three example letters; the gallery renders them and a legacy plain-text letter.
6. Gates: `web-app` build clean, lint 0 warnings, 101 unit tests with every file at 90% or more, 10 functional tests at both widths with axe, including fonts loaded and stationery served; `backend` lint 0 warnings, 80 unit tests with every file at 90% or more.

### `WEB-3`, 2026-12-04

1. The nine marketing routes render inside the app shell. `src/routes/pageMeta.ts` holds each page's title and description; the app sets them with the Open Graph tags on navigation, and the build writes them into each prerendered page. The Open Graph image is absolute, `https://writenow.social/og/writenow.png`, because link previews require it and one build serves every stage.
2. The build ends with a server build of `src/prerender/entry.tsx` and `scripts/prerender.mjs`, which render each page with `prerenderToNodeStream` into `dist/<path>/index.html`, the home page into `dist/index.html`, and keep the empty shell as `dist/app.html`. Data sections render their loading state, and the browser fills them in.
3. The CloudFront viewer-request function serves a prerendered path from its `index.html` and every other path without a file extension from `/app.html`, so app pages never show home page markup. `PRERENDERED_PATHS` in `cdk/lib/content.ts` lists the paths; a unit test keeps it equal to the web app's list. Every HTML document uploads with `no-cache`, and each deploy invalidates `/*`.
4. The shared models `stationeryCatalog.ts`, `publicStats.ts` and `contactRequest.ts` define the three routes the marketing pages call. Their backend routes arrive with legs `BE-3` and `BE-13`; until then a deployed stage shows the stationery gallery's error state, hides the statistics, and reports a failed contact send. The functional tier runs the marketing pages against the memory-mode dev server on port 5174, which serves them in full.
5. The pricing content follows `docs/specs/05-premium-experience-with-transaction.md` sections 2.3 and 2.4: Premium is invitation-only during early access, with "Request Premium access" linking to `/contact?topic=premium`. The privacy policy and terms are written for the owner's review; the terms state that objectionable content and abusive users are not tolerated.
6. League Gothic is self-hosted from `public/fonts/brand/` by `fonts:sync`.
7. Gates: `web-app` build clean with 9 prerendered pages, lint 0 warnings, 133 unit tests with every file at 90% or more, 34 functional tests at both widths with axe on every page; `cdk` build clean, lint 0 warnings, 89 unit tests with every file at 90% or more, functional synth with zero cdk-nag findings; `backend` lint 0 warnings, 83 unit tests with every file at 90% or more.


### `WEB-4`, 2026-12-04

1. `config.json` carries `auth`: in Test and Prod the Cognito region, pool and `web` client, written by `WriteNowApp-<Stage>`; locally `{ "mode": "dev" }`. The Content Security Policy allows the stage's Cognito endpoint.
2. `AuthService` has an Amplify implementation (sign-in, sign-up with auto sign-in after verification, code resend, password reset, sign-out, the ID token as `Authorization: Bearer`) and a dev implementation for development and memory builds, which signs in a picked demo user or any typed email and sends `x-dev-caller`. A production build refuses `auth` mode `dev` and contains neither the dev users nor the dev header.
3. Sign-in outcomes route by Cognito's answer: an unconfirmed user goes to `/verify-email` with a fresh code, and a migrated user, whose password Cognito requires to be reset, goes to `/reset-password` with "We moved WriteNow to a new home. Check your email for a reset code." After sign-in the user returns to the page they came from, or `/library`.
4. `RequireUser` guards signed-in pages and shows the Terms screen to a user on an older version. Names entered at sign-up and the Terms accepted there are kept in session storage and applied with `PATCH /v1/me` once `GET /v1/me` has provisioned the account.
5. The header and the bottom tab bar follow the session; Sign out is in the user menu. `/library` shows its empty state until leg `WEB-5`.
6. Integration: in Test the suite creates an `itest-` user in the pool, signs in through the site with email and password, accepts the Terms, reaches the library, and deletes the user.
7. Gates: `web-app` build clean with 9 prerendered pages, lint 0 warnings, 154 unit tests with every file at 90% or more, 40 functional tests at both widths with axe; `cdk` build clean, lint 0 warnings, 96 unit tests with every file at 90% or more, functional synth with zero cdk-nag findings.

### `WEB-5`, 2026-12-05

1. `/library` lists the user's letters as cards on their stationery, with title, preview, the edited or created time and a share badge: Draft, Shared by link, Sealed with code and the code, QR code, or Scheduled for the send time. Filters All, Drafts and Shared and a sort by last edited or date created work on the loaded pages; more pages load on request. A scheduled letter counts as shared. The Opened badge waits for read receipts in leg `BE-8`.
2. Folders sit in a sidebar on wide screens and a select on small ones, with create, rename and delete (its letters become unfiled), and a "Move to" menu on each card. A move reads the letter for its revision and saves `folderId` with `PATCH /v1/letters/{id}`. Drag and drop is not built; the menu covers moving.
3. `/inbox` lists received letters newest first; a sealed one shows as an envelope with its author and "Enter the code to open", and links to `/letters/<id>`. The Block sender and Report menu joins with the safety routes (leg `BE-9`). `/scheduled` lists pending shares with the send time in the reader's time zone and a Cancel action after confirming; the library links to it.
4. The pages call `GET /v1/folders`, `GET /v1/inbox` and `GET /v1/scheduled-shares`, which legs `BE-10`, `BE-6` and `BE-11` serve. Their response models (`folder.ts`, `folderList.ts`, `folderRequest.ts`, `inbox.ts`, `scheduledShareList.ts`) are written first in `backend/src/models/api/` so both clients build against them. Until those legs deploy, the inbox and scheduled pages show their error state in Test, and the library shows no folders and no scheduled badges.
5. Memory mode serves sample letters, folders and a scheduled share to the demo author and a sealed and an open letter to the demo recipient, from `test-data/library.ts`.
6. Gates: `web-app` build clean with 9 prerendered pages, lint 0 warnings, 172 unit tests with every file at 90% or more, 52 functional tests at both widths with axe; `backend` lint 0 warnings, 186 unit tests with every file at 90% or more. Integration: an `itest-` user's letter written through the API appears in their library in Test.

### `WEB-6`, 2026-12-05

1. The editor is TipTap 3 with exactly the letter model's nodes and marks: paragraphs and headings with alignment, bulleted and numbered lists, the closing block, photos (`letterImage`, by `attachmentId`) and runs with bold, italic, underline, strike and a text style carrying size, ink and font as data attributes. Code, quotes, links, rules, hard breaks and the trailing empty paragraph are off. `components/editor/convert.ts` converts both ways; the only change a round trip makes is joining adjacent runs with the same marks (`runs.ts`), which unit tests prove for every node and mark, also through a live editor. Pasted HTML reduces to the schema: foreign colors, links, tables and images without an attachment id are dropped.
2. `/write` starts a letter, on `?stationery=<key>` when given, and `/write/<id>` edits one. The letter shows on its stationery at the page proportions in its font, through `LetterSurface`, which now hosts the editor. The toolbar has bold, italic, underline, strikethrough, text size, alignment, both lists, closing, ink, span font, insert photo, undo and redo; every action has a shortcut, listed in a dialog (`Mod+/`). The Stationery and font sheet picks stationery by category, Premium marked, with a spinner per thumbnail until it loads, and the letter font with its first line as a preview, loaded as it scrolls into view.
3. Autosave (`hooks/autosave.ts`) saves 2 seconds after the last change and on blur with `expectedRevision`, showing "Saving" and "Saved at" from the server's time. A network failure keeps the changes in IndexedDB `writenow-drafts` and shows "Offline, changes kept on this device"; they save when the browser is back online or on the next visit. A `REVISION_CONFLICT` opens both versions side by side, and the user keeps one. A new letter is created by its first save and keeps its editor when the address gains its id.
4. Word and character counts sit in the status bar. Distraction-free mode (button or `Ctrl+Shift+F`) hides the toolbar, the title row and the site header, footer and tabs. A sealed letter shows its code and lock state. Delete asks first and returns to the library.
5. Photos are decoded by the browser, downscaled to 2,048 pixels on the long edge and sent as JPEG unless a JPEG or PNG already fits, then uploaded with progress through `POST /v1/uploads`; the description and size are editable when the photo is selected. HEIC converts where the browser decodes it (Safari; iOS hands pages JPEG already); other browsers get a message to save the photo as JPEG or PNG, because the maintained HEIC decoders for the web are LGPL. The Content Security Policy allows the attachments bucket's S3 host for uploads and photos.
6. Not built here: the Free monthly limit notice comes with leg `PRM-1`, and Share with leg `WEB-7`.
7. Gates: `web-app` build clean with 9 prerendered pages, lint 0 warnings, 216 unit tests with every file at 90% or more, 66 functional tests at both widths with axe; `cdk` build clean, lint 0 warnings, 100 unit tests with every file at 90% or more, functional synth with zero cdk-nag findings. Integration: an `itest-` user writes a letter in Test, sees it autosave, and reads it back after a reload.

### `WEB-7`, 2026-12-05

1. The editor's Share button (once the letter is saved) and `/write/<id>?share=1` open the share flow: who (an email, or anyone with the link; a different recipient shows "<email> will no longer be able to open this letter"), how (link, secret code, QR code, one sentence each; a secret code needs an email), when (now, or a date and time 15 minutes to a year ahead in the user's time zone), and confirm (the summary and "Notify them by email"), with Back, Next and Cancel on every step. The result shows the link with Copy, the code, or the QR image with Download, and Done returns to the library. A later send calls `POST /v1/letters/{id}/schedule`, whose request model `scheduleShareRequest.ts` is written first for leg `BE-11`.
2. `/letters/<id>` shows a private letter to its author, with "Opened <time>" or "Not opened yet" and Edit, and to its recipient; a sealed letter shows the envelope and the code form, explains a wrong code and the hourly limit, and opens with a short reveal that is static under reduced motion. Signed-out visitors sign in and come back. `/view/<id>` shows a public letter to anyone with its author's name and an invitation to write.
3. Legacy addresses redirect: `/edit/<id>`, `/share/<id>`, `/profile`, `/profile/letters`, `/profile/inbox`, `/profile/scheduled-shares` and `/profile/stationery`. `/account` arrives with its page in leg `WEB-8`.
4. Not here yet: the recipient's Block sender and Report menu joins with the safety routes (leg `BE-9`), and the library's Opened badge needs read state on the list (a later leg). In memory mode letters are not shared across users, so the sealed-letter and public-letter pages answer as for a missing letter there.
5. The local web server proxies `/media/` to the local API server, so QR images load as they do through CloudFront.
6. Gates: `web-app` build clean with 9 prerendered pages, lint 0 warnings, every unit test passing with every file at 90% or more, 72 functional tests at both widths with axe; `backend` build clean, lint 0 warnings, every file at 90% or more. Integration in Test: an `itest-` user opens a sealed letter another sent them, through the site, with the code.

### `WEB-8`, 2026-12-05

1. `/account` shows the email and plan, saves first and last name, saves each email preference as its switch changes, lists blocked senders with Unblock (the user menu's Blocked senders links to `#blocked`), and deletes the account after the word `DELETE` is typed. Deletion signs out and loads the home page afresh, so nothing of the account stays in memory. Premium details arrive with leg `PRM-1` and push settings with `docs/specs/08-push-notifications.md`.
2. The account service gains `blocks`, `unblock` and `deleteAccount`. In memory mode each account starts with one blocked sender, so the list has something to unblock without letters from other people.
3. The dialog focus trap re-ran whenever its `onEscape` callback changed, which pulled focus out of a field after each keystroke in any dialog whose parent re-renders; it now reads the callback through `useEffectEvent` and re-runs only on open and close.
4. Gates: `web-app` build clean, lint 0 warnings, every file at 90% or more, 74 functional tests on desktop and mobile with axe on the account page, including preferences, unblock and deletion against the local server. Integration in Test: an `itest-` user turns a preference off through the page, the API returns it, and the user deletes their account.

### `WEB-9`, 2026-12-05

1. `/import`, linked as "Import a photo" from the library, takes a title and a photo (JPEG, PNG or HEIC), prepares it as the editor prepares photos, uploads it with purpose `IMPORT` behind a progress bar, then shows a reading status while `POST /v1/letters/import` runs. The result names the mean confidence and links to the new letter; below 80% the notice asks the writer to read the letter closely. A Free writer sees that photo import is part of Premium, with a link to `/pricing`; the upgrade screens arrive with `docs/specs/05-premium-experience-with-transaction.md`.
2. Uploads take a purpose, and the letter service gains `importPhoto`. In memory mode the import reads the same fixed text as the backend's fake OCR.
3. Gates: `web-app` build clean, lint 0 warnings, every file at 90% or more, 78 functional tests on desktop and mobile with axe, including a Premium import of `tests/support/fixtures/letter-photo.png` in memory mode and the Free notice. Integration in Test: an `itest-` user made Premium imports the same photo through the page and Textract and opens the letter.
