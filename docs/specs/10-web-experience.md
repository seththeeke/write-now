# Web Experience

Status: Approved, 2026-12-05.

This spec gives the web app a warm visual identity and a fluid experience. The marketing site becomes an animated, illustrated story of writing and sending a letter, and the signed-in app becomes a workspace like a file manager: a persistent sidebar with folders, a library of letters shown on their stationery that the writer can search, select, drag into folders and act on from a menu, and an editor that opens inside the workspace. It replaces the blue design of `docs/specs/04-web-app.md` with the warm palette of the legacy site, refined for contrast, and its rigid layouts with soft, rounded, moving ones. Every page and behavior of spec 04 stays; this spec changes how they look and how the signed-in pages are arranged.

Related: `docs/brief.md` Clarifications "Clients" 3; `docs/specs/04-web-app.md` sections 2.1, 2.2, 2.4, 2.5 and 2.7, which this spec supersedes where they differ; `docs/specs/03-backend.md` section 4.

## 1. Scope

1. The design system: palette, typography, the wordmark, shape, elevation and motion tokens, and every component restyled to them.
2. The marketing site: the home page as an animated, illustrated scroll story, and the inner pages, stationery gallery and authentication pages in the same style.
3. The workspace: the sidebar, top bar, library as a file browser, inbox and scheduled pages in the same browser, and the editor inside the workspace.
4. Not in this spec: new backend routes. Search, selection and bulk actions use the routes of `docs/specs/03-backend.md` section 4.

## 2. Behavior

### 2.1 Design System

1. Color tokens, each meeting WCAG 2.2 AA where it carries text:

| Token | Value | Use |
|---|---|---|
| `paper` | `#FFF8F3` | Page background |
| `blush` | `#FCE4E1` | Surfaces: sidebar, cards on hover, bands |
| `rose` | `#F6C9C3` | Highlights, selection, illustration fills |
| `coral` | `#E5483F` | The wordmark, illustrations and display type of 24 pixels or more only |
| `primary` | `#B8322B` | Buttons, links, focus rings: 6.0:1 on white, 5.7:1 on `paper`, 4.9:1 on `blush` |
| `primary-strong` | `#9E2A24` | Pressed and hover states, text on `rose` (5.0:1) |
| `ink` | `#3B2228` | Body text, 13.8:1 on `paper` |
| `muted` | `#6E5257` | Secondary text, 6.6:1 on `paper` |
| `success` | `#2F7A55` | Success states |
| `warning` | `#8A5A12` | Warnings |
| `danger` | `#A8323C` | Destructive actions and errors |

2. Typography: the wordmark is "Write Now" in Moon Dance, the legacy logo face, in `coral`, served from `/fonts/moon-dance.woff2` and preloaded. Headings use Fraunces, a soft serif, and interface and body text use Inter; both are self-hosted variable `woff2` files in `public/fonts/brand/`, fetched by `fonts:sync` with their OFL licenses. League Gothic retires. Letters keep their own fonts from the catalog.
3. Shape and elevation: controls and cards have rounded corners (12 pixels for controls, 20 for cards, 28 for panels and dialogs), buttons are pills, and surfaces lift with soft, warm shadows rather than borders. No control has a square corner.
4. Motion: interactions animate with Framer Motion (`motion` package) on a shared set of springs and durations, from 150 milliseconds for hovers to 600 for page sections. Lists animate items in and out, dialogs and panels scale and fade, and routes cross-fade. With `prefers-reduced-motion: reduce`, every animation becomes an instant change and no element moves on scroll.
5. Every component of spec 04 section 2.2 rule 2 is restyled to these tokens and keeps its rules: keyboard operable, visible focus, 44 pixel targets, under 200 lines.

### 2.2 Marketing Home Page

1. The header floats over the page, transparent at the top and turning into a blurred `paper` bar with a soft shadow once the page scrolls; on small screens its links move into a drawer that slides in from the right.
2. The page tells the story of a letter, top to bottom, each section revealing as it scrolls into view:
   1. Hero: the headline "Write a letter worth keeping", the supporting line and "Start writing", beside a letter on stationery that types itself once. As the page scrolls, the letter folds into an envelope, which seals with a heart stamp, and a paper plane leaves it, drawing a dashed path that continues down the page between sections.
   2. Examples: three letters on different stationery and fonts fan out from a stack, with light parallax as the page scrolls.
   3. How it works: four steps (write, choose stationery and font, share by link, code or QR, they read and keep it) reveal one after another, each with a small animated illustration.
   4. Share your way: link, secret code and QR cards tilt in, and the secret code card plays the unlock: an envelope opens when its code is typed.
   5. Photo import: a photo of a paper letter scans with a moving light and becomes typed text.
   6. Statistics from `GET /v1/stats`, counting up when they scroll into view.
   7. Pricing summary, FAQ excerpt, and a closing band with "Start writing" over drifting hearts and envelopes.
   8. Footer on a wave-shaped `blush` band.
3. Illustrations are inline SVG drawn for this site in the palette: envelopes, stamps, paper planes, hearts, flowers and stationery sheets. None is a raster image, so each stays sharp at every size and adds no image request.
4. With reduced motion, the hero shows the letter, envelope and plane at rest and every section is visible without a reveal.
5. The content and routes of spec 04 section 2.1 stay; the page keeps its prerendered HTML, so a crawler reads every section without running scripts.

### 2.3 Inner Pages and Authentication

1. `/how-it-works`, `/pricing`, `/faq`, `/contact`, `/support`, `/privacy` and `/terms` use the same header, footer, type and reveals, with a soft illustrated band at the top of each.
2. `/stationery` shows the catalog as a masonry grid of rounded cards that lift on hover, with category chips that filter with an animated layout change.
3. The authentication pages are a two-panel layout on wide screens: the form on a rounded card on one side, an illustration of a letter in flight on the other; on small screens the illustration shrinks to a band above the form.

### 2.4 Workspace Shell

1. Every signed-in page sits in the workspace: a sidebar on the left and the page on the right under a top bar.
2. The sidebar holds, top to bottom: the wordmark; a "New letter" pill button; Library, Inbox with its unread count, Scheduled and Stationery; the folder tree with "New folder", where each folder shows its letter count and a menu with Rename and Delete; and the account at the bottom (avatar initials, name, and a menu with Account, Blocked senders, Admin for admins, and Sign out).
3. The sidebar collapses to a rail of icons with tooltips from a toggle or `Ctrl+B`, and the choice is kept in `localStorage`. The editor opens with it collapsed.
4. The top bar holds the page's breadcrumb (for example "Library / Family"), the search field on library pages, and the page's actions.
5. Below 1024 pixels wide the sidebar becomes a drawer opened from the top bar; below 640 pixels a bottom tab bar holds Library, Inbox, a raised "New letter" button, Scheduled and Account.
6. The header and bottom tabs of spec 04 section 2.4 are replaced by this shell; Sign out stays only in the account menu.

### 2.5 Library as a File Browser

1. `/library` shows "Recent" (the six letters edited last) above all letters, in a grid of thumbnails or a list, toggled in the top bar and kept in `localStorage`. A thumbnail is the letter's stationery with its title and first lines in its font, the share badge of spec 04 section 2.7 rule 1, and the last edited time. The list shows title, folder, badge, last edited and created times as sortable columns.
2. Filter chips (All, Drafts, Shared) and the sort (edited or created) sit above the letters. Choosing a folder in the sidebar shows its letters under the breadcrumb "Library / <folder>".
3. Search matches titles and previews as the writer types, across every letter: the first search loads the remaining pages of `GET /v1/letters`. Matches show their matched words highlighted.
4. Selection: a click selects a letter, a double click or Enter opens it, Shift extends and Ctrl or Cmd toggles a selection, `Ctrl+A` selects all shown, and Escape clears it. Each thumbnail also has a checkbox on hover and focus, so touch users select by tapping it. With letters selected, an action bar slides up with Move to, Delete and the count.
5. Moving: selected letters drag onto a folder in the sidebar, which highlights as a drop target; the move animates the letters away. "Move to" in the action bar or a letter's menu does the same from the keyboard and on touch. A move reads each letter for its revision and saves `folderId` with `PATCH /v1/letters/{id}`, as spec 04 does.
6. Each letter has a menu, from right-click or its "More" button: Open, Share, Rename, Move to, Delete. Rename edits the title in place and saves it with `PATCH`. Delete of one or more letters asks once for confirmation and deletes each with `DELETE /v1/letters/{id}`, reporting any that failed.
7. `/inbox` and `/scheduled` use the same browser: received letters as thumbnails, sealed ones as envelopes with their author, and scheduled shares with their send time; their menus hold the actions of spec 04 section 2.7.
8. Loading shows thumbnail skeletons that shimmer, empty states show an illustration and the next action, and errors keep the retry of spec 04.

### 2.6 Editor in the Workspace

1. `/write/<id>` opens in the workspace with the sidebar as a rail. The top bar holds the breadcrumb with the letter's title, editable in place, the save status of spec 04 section 2.5 rule 5, and Share.
2. The letter sits centered on its stationery on a soft `blush` canvas. The formatting toolbar is a rounded floating bar that stays at the top of the canvas as the letter scrolls, with grouped controls and tooltips naming each shortcut.
3. Stationery and font open from the toolbar as a panel that slides in from the right, with stationery thumbnails by category and fonts previewed in the letter's first line; on small screens it is a bottom sheet.
4. Distraction-free mode hides the rail, top bar and toolbar with a fade, leaving the letter and its status.
5. Every behavior of spec 04 section 2.5 stays: autosave, offline drafts, conflicts, counts, photos and the shortcuts dialog.
6. Letter views, the share dialog and the account page use the new tokens and motion with their behavior unchanged.

## 3. Data Model

None. The grid or list choice and the sidebar state live in `localStorage` under `writenow:view` and `writenow:sidebar`.

## 4. API

None. The library uses `GET /v1/letters`, `GET /v1/letters/{id}`, `PATCH /v1/letters/{id}`, `DELETE /v1/letters/{id}` and the folder routes of `docs/specs/03-backend.md` section 4.

## 5. Infrastructure

None. The web hosting of `docs/specs/01-baseline-infra.md` serves the new fonts and pages; the Content Security Policy needs no change, because illustrations are inline SVG.

## 6. Local Development

None. Memory mode and the local stack run every page of this spec.

## 7. Testing

| Tier | Tests |
|---|---|
| Unit | Every color token against `paper`, `blush` and white at the ratio its use needs; every restyled component; motion helpers return no animation with reduced motion; the sidebar, folder tree and collapse state; the library's selection model, search across pages, bulk move and delete with partial failures, rename, context menu and view toggle; the editor shell |
| Functional | Playwright in memory mode and against the local stack, at 1280 and 390 pixels wide, with axe on every page: the home page scrolls through every section and passes with reduced motion; a writer creates a folder, drags two selected letters into it, renames one from its menu, finds it by search, and deletes the other; the keyboard moves a letter with "Move to"; the editor opens in the workspace with the rail and the slide-in panel |
| Integration | The deployed home and inner pages are prerendered with every section and pass axe; an `itest-` user in Test moves letters into a folder through the library and opens one in the editor |

## 8. Cost

| Item | Estimated fixed monthly cost |
|---|---|
| Two brand font files and inline SVG illustrations in the web bucket (under 1 MB) | Under 0.01 US dollars |

## 9. Legs

| Leg | Scope | Packages | Tests |
|---|---|---|---|
| `WX-1` | Tokens, Fraunces, Inter and the Moon Dance wordmark, shape, elevation and motion, every component restyled, the gallery updated | `web-app` | Unit for tokens and components; functional: gallery with axe at both widths |
| `WX-2` | Marketing home page: floating header and drawer, the hero letter, envelope and paper plane, the scroll story and its illustrations, reduced motion | `web-app` | Unit for sections and motion; functional: home page scroll and reduced motion with axe; integration: prerendered home in Test |
| `WX-3` | Inner pages, stationery masonry and the authentication layout | `web-app` | Unit; functional: every inner page with axe; integration: inner pages in Test |
| `WX-4` | Workspace shell: sidebar with the folder tree, rail, drawer, bottom tabs and top bar | `web-app` | Unit; functional: navigation, collapse and folders at both widths; integration: signed-in shell in Test |
| `WX-5` | Library as a file browser: grid and list, search, selection, drag and drop, bulk actions, menus, rename; inbox and scheduled in the browser | `web-app` | Unit; functional: the folder, selection, search and keyboard flows; integration: moving letters in Test |
| `WX-6` | Editor in the workspace: rail, breadcrumb title, floating toolbar, slide-in panel; letter views, share dialog and account restyled | `web-app` | Unit; functional: editor flows and views with axe; integration: open and edit a letter in Test |

## Appendix: Implementation Progress

### `WX-1`, 2026-12-05

1. The palette, Fraunces and Inter as variable fonts fetched by `fonts:sync` with their licenses, the Moon Dance wordmark, the radius, shadow and motion tokens, and the `motion` package. League Gothic is removed. The three brand fonts are preloaded.
2. `primary` is `#B8322B` and `primary-strong` `#9E2A24`: the first value, `#C93A33`, reached only 4.2:1 on the pink tints of pressed and selected controls, which axe reported.
3. Every component is restyled: pill buttons, rounded fields with soft shadows, menus, dialogs, sheets and toasts that scale or slide in, and shimmering skeletons, all still under reduced motion. Empty states carry the envelope illustration. Page headings move from uppercase League Gothic to Fraunces.
4. The functional tier runs with reduced motion, so axe measures settled colors; tests of motion itself opt back in.
5. Gates: `web-app` build clean, lint 0 warnings, every file at 90% or more, 78 functional tests at both widths with axe, including the gallery with the brand board.

### `WX-2`, 2026-12-05

1. The home page tells the story of a letter. The hero letter types itself on blossom-tree stationery; as the page scrolls it shrinks into an envelope that rises to meet it, a heart stamp seals it, and a paper plane flies off. A dashed flight path is drawn down the page with the scroll on wide screens. The example letters fan out with parallax, the four steps reveal along a dashed line with their own illustrations, the share cards tilt in with a link, a live unlock and a QR code, the photo demo scans a handwritten page into typed lines, the statistics count up, and a closing band of drifting hearts and envelopes leads to the wave footer.
2. Reveals are CSS driven: elements carry `data-reveal`, and only an `html.can-animate` class, added by script when motion is allowed, hides them until they enter the viewport. The prerendered HTML stays readable without scripts, and with reduced motion nothing hides or moves. Elements that render after their data arrives are observed as they appear.
3. The header is sticky: transparent at the top and a blurred `paper` bar once the page scrolls. Its links move into a drawer on small screens.
4. Every illustration is inline SVG in the palette (`components/art/`).
5. Gates: `web-app` build clean, lint 0 warnings, every file at 90% or more, 80 functional tests at both widths with axe, including the home page with motion on, revealing every section as it scrolls and passing axe once settled. Integration runs when the owner pushes.

### `WX-3`, 2026-12-05

1. Every inner page opens on an illustrated blush band with its title, and reveals its sections as they scroll in. How it works uses the home page's illustrated steps and share cards. FAQ answers open from rounded cards with a turning plus, legal pages show their effective date as a pill, and the contact form sits on a raised card.
2. `/stationery` filters by collection from chips (All and each collection), and its cards lift on hover and animate in and out as the filter changes. Every design has the same proportions, so the grid is even rather than masonry. Search by name stays.
3. The sign-in pages place the form on a raised card beside a blush panel of a letter in flight on wide screens, and below a small band of it on narrow ones.
4. Gates: `web-app` build clean, lint 0 warnings, every file at 90% or more, 80 functional tests at both widths with axe on every inner page. Integration runs when the owner pushes.

### `WX-4`, 2026-12-05

1. Signed-in pages render in the workspace, a route branch of their own beside the marketing layout. The sidebar holds the wordmark, "New letter", Library, Inbox with its unread count, Scheduled, Stationery, the folder tree and the account menu, which opens upward and alone holds Sign out. It collapses to a rail with tooltips from its toggle or `Ctrl+B`, kept under `writenow:sidebar`, and the editor opens with the rail.
2. The folder tree replaces the library's folder panel: Unfiled and each folder link to `/library?folder=<id>`, so a folder is a place in the address, and each shows its letter count once the whole library has loaded. "New folder" and each folder's Rename and Delete live there.
3. Each page renders its own top bar with the sidebar toggles, a breadcrumb ending in the page heading (for example "Library / Family"), and its actions.
4. Below 1024 pixels the sidebar is a drawer, tied to the location it opened at, so any navigation closes it. Below 640 pixels a floating tab bar holds Library, Inbox, a raised "New letter", Scheduled and Account.
5. Gates: `web-app` build clean, lint 0 warnings, every file at 90% or more, 80 functional tests at both widths with axe, including signing out from the account menu and filing letters through the sidebar's folders on both widths. Integration runs when the owner pushes.

### `WX-5`, 2026-12-05

1. `/library` is a file browser: "Recent" holds the six letters edited last above every letter, shown as a grid of thumbnails (stationery with the first lines in the letter's font, title, time, badge and "More" menu) or as a list with Title, Folder, Status, Last edited and Created columns, of which Title, Last edited and Created sort. The choice lives in the top bar and is kept under `writenow:view`.
2. Search sits beside the filter chips and the sort (Last edited, Date created, Title); it matches every word against titles and previews, loads the remaining pages of the whole library, and marks the matched words.
3. Selection follows rule 4, with each tile's checkbox in its top corner. The action bar slides up with the count, Move to, Delete and Clear. A selection belongs to its folder and clears after a move.
4. Letters drag onto the sidebar's folders, Unfiled included, which highlight as drop targets; a move or delete shrinks the letters away, and a toast reports what moved or was deleted, or how many failed and why. Each letter's menu, from "More" or a right-click, holds Open, Share (the editor with its share sheet), Rename in place, Move to (a dialog of folders, for the keyboard and touch) and Delete, which asks once.
5. `/inbox` shows received letters as thumbnails and sealed ones as envelopes with their author; `/scheduled` shows each share as a card with its send time and Cancel. Loading shows shimmering thumbnail skeletons.
6. Dialogs render at the end of the page above every other layer, so a dialog opened from the sidebar or its drawer sits above the letters.
7. Gates: `web-app` build clean, lint 0 warnings, every file at 90% or more, 84 functional tests at both widths with axe, including a writer filing two selected letters into a new folder (by drag on desktop, through the action bar on touch), renaming one, finding it by search and deleting the other, and the keyboard moving a letter with "Move to". The integration test moves an `itest-` user's letter into a new folder through the library and opens it in the editor; it runs when the owner pushes.
