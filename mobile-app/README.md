# mobile-app

Status: Package standard. Created by leg `SK-7` (`docs/playbooks/walking-skeleton.md`) when the brief puts a mobile app in scope. Remove it otherwise: `npm run configure -- --remove-package mobile-app` and `git rm -r mobile-app`.

A native iOS app in Swift and SwiftUI on the same API as the web app. Android is not covered by this blueprint; a spec that adds it states its package and follows the same three test tiers.

## 1. Layout

```
mobile-app/
  Makefile                    every command (section 3)
  project.yml                 XcodeGen spec: targets, schemes, Info.plist keys
  .swiftlint.yml
  Config/
    Base.xcconfig             team, bundle id prefix, versions; includes Local.xcconfig if present
    Debug.xcconfig            API_BASE_URL and Cognito ids of the Test stage
    Release.xcconfig          API_BASE_URL and Cognito ids of the Prod stage
    Local.xcconfig.example    copy to the git-ignored Local.xcconfig, for example API_BASE_URL = http:/$()/localhost:4000
  <Name>Kit/                  Swift package with every piece of non-UI logic, tested with swift test
    Package.swift
    Sources/<Name>Models/     Codable models matching backend/src/models/api
    Sources/<Name>Networking/ APIClient, endpoints, errors, retry
    Sources/<Name>Auth/       auth service protocol and token provider
    Sources/<Name>Features/   view models, one per feature
    Tests/                    Swift Testing suites per module; Fixtures/ from backend export:fixtures
  <Name>/                     the app target: App/, DesignSystem/, Features/ (views), Services/, Resources/
  <Name>UITests/              XCUITest flows: functional and integration
```

`<Name>` is `projectName` from `blueprint.config.json`. The generated `<Name>.xcodeproj` is git-ignored; edit `project.yml`, never the project file.

## 2. Rules

1. All logic lives in the Kit package, so the 90% coverage gate covers it. The app target holds views, app wiring and platform services.
2. MVVM with `@Observable` view models. A view model depends only on protocols (`AuthService`, repositories, `Clock`) passed through `init`.
3. Fakes live only in test targets, as hand-written types that record calls and return canned results. No mocking library. The app target ships no mock data, placeholder features or development toggles.
4. Time is injected. Tests never sleep.
5. Network fixtures are JSON files exported by `backend` (`npm run export:fixtures`), so a backend contract change fails a decoding test.
6. `xcconfig` files hold only public identifiers (API URLs, Cognito pool and client ids). In `xcconfig`, `//` starts a comment, so URLs are written `https:/$()/host`.
7. `SWIFT_STRICT_CONCURRENCY` is `complete`. SwiftLint runs in `make lint` with warnings as errors.
8. Logging uses `os.Logger` with subsystem `<bundle id>`, and never logs tokens, emails or user content.

## 3. Commands

| Command | Does |
|---|---|
| `make generate` | `xcodegen generate` from `project.yml` |
| `make open` | Generates and opens the project in Xcode |
| `make build` | Debug simulator build |
| `make lint` | SwiftLint, strict |
| `make test` | Kit tests with coverage, then `python3 ../scripts/check-swift-coverage.py <codecov> --min 90`, then app unit tests on a simulator erased for each run |
| `make test-kit` | Kit tests only, on macOS, no simulator |
| `make test-functional` | XCUITest flows against the local server started with the `ci` preset |
| `make test-integration` | XCUITest flows against the Test stage with the test account from environment variables; writes data, so it needs confirmation |
| `make archive` / `make export` | Release archive and App Store Connect export (`docs/runbooks/apple-developer.md`) |

Command-line builds pass `-skipPackagePluginValidation -skipMacroValidation`, because Xcode asks to trust package plugins only in its UI.

## 4. Setup

Requirements: Xcode (current release), `brew install xcodegen swiftlint`, and an Apple Developer team for device builds (`docs/runbooks/apple-developer.md`). Simulator builds and `swift test` need no Apple account.

Dependencies: Amplify Swift (`Amplify`, `AWSCognitoAuthPlugin`) once authentication exists, pinned to an exact version in `project.yml`.
