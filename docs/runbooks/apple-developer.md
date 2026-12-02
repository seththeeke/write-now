# Runbook: Apple Developer and TestFlight

Status: Runbook. Owner steps for `mobile-app/`. Simulator builds and `swift test` need none of this; device builds and TestFlight do.

## 1. One-Time Setup

1. Enroll in the Apple Developer Program (`https://developer.apple.com/programs/`), an annual fee.
2. Xcode, Settings, Accounts: sign in with the developer Apple ID.
3. Copy the Team ID from the developer account's Membership details into `mobile-app/Config/Base.xcconfig` as `DEVELOPMENT_TEAM`. The Team ID is not a secret.
4. Choose the bundle id prefix (reverse domain, for example `com.example`) and set it in `project.yml`. With automatic signing, Xcode registers the App IDs on the first device build.
5. App Store Connect, Apps, New App: the app's name, the bundle id, and a SKU. Create an internal TestFlight group and add testers.

## 2. Each Build

```
cd mobile-app
make test                       # must pass
# bump CURRENT_PROJECT_VERSION in Config/Base.xcconfig
make archive                    # Release archive
make export                     # App Store Connect export with ExportOptions.plist
```

Upload with Xcode, Window, Organizer, Distribute App, TestFlight, or with `xcrun altool --upload-app -f build/<Name>.ipa -t ios --apiKey <key id> --apiIssuer <issuer id>` using an App Store Connect API key kept outside the repository.

## 3. Sign in with Apple (when the brief includes it)

1. Certificates, Identifiers and Profiles: enable Sign in with Apple on the App ID, create a Services ID whose return URL is the stage's Cognito domain followed by `/oauth2/idpresponse`, and create a key with Sign in with Apple enabled.
2. The stateful stack creates a Secrets Manager secret per stage for the Services ID, Team ID, Key ID and the private key. Open each in the Secrets Manager console, Retrieve secret value, Edit, and paste the values; the key is the whole downloaded `.p8` file.

## 4. Review Requirements

1. `Resources/PrivacyInfo.xcprivacy` lists every required-reason API the app uses.
2. An app with sign-in offers account deletion inside the app.
3. `ITSAppUsesNonExemptEncryption` is `false` when the app uses only standard HTTPS.
