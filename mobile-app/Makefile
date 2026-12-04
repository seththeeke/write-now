SHELL := /bin/bash
SCHEME := WriteNow
PROJECT := WriteNow.xcodeproj
BUILD_DIR := build
# Simulator tests run on their own simulator, erased before each run, so every run starts signed out.
TEST_SIMULATOR := WriteNow Tests
TEST_DEVICE_TYPE := com.apple.CoreSimulator.SimDeviceType.iPhone-16-Pro
DESTINATION := platform=iOS Simulator,name=$(TEST_SIMULATOR)
# Command-line builds pass these because Xcode asks to trust package plugins only in its UI.
XCODE_FLAGS := -skipPackagePluginValidation -skipMacroValidation -quiet

.PHONY: generate open build lint test test-kit test-app test-functional test-integration simulator clean

generate:
	@command -v xcodegen >/dev/null || { echo "Install XcodeGen: brew install xcodegen"; exit 1; }
	xcodegen generate --quiet

open: generate
	open $(PROJECT)

simulator:
	@xcrun simctl list devices | grep -q "$(TEST_SIMULATOR) (" || xcrun simctl create "$(TEST_SIMULATOR)" $(TEST_DEVICE_TYPE) >/dev/null
	@xcrun simctl shutdown "$(TEST_SIMULATOR)" >/dev/null 2>&1 || true
	@xcrun simctl erase "$(TEST_SIMULATOR)"

build: generate simulator
	xcodebuild build -project $(PROJECT) -scheme $(SCHEME) -destination '$(DESTINATION)' $(XCODE_FLAGS)

lint:
	@command -v swiftlint >/dev/null || { echo "Install SwiftLint: brew install swiftlint"; exit 1; }
	swiftlint lint --strict --quiet

test: test-kit test-app

test-kit:
	cd WriteNowKit && swift test --enable-code-coverage
	python3 ../scripts/check-swift-coverage.py "$$(cd WriteNowKit && swift test --show-codecov-path)" --min 90

test-app: generate simulator
	xcodebuild test -project $(PROJECT) -scheme $(SCHEME) -destination '$(DESTINATION)' \
		-only-testing:WriteNowTests $(XCODE_FLAGS)

# Functional: the UI tests against the local server started with the ci preset.
test-functional: generate simulator
	./scripts/with-local-server.sh xcodebuild test -project $(PROJECT) -scheme $(SCHEME) \
		-destination '$(DESTINATION)' -only-testing:WriteNowUITests $(XCODE_FLAGS) \
		API_BASE_URL=http://localhost:4000 TEST_RUNNER_EXPECTED_STAGE=LOCAL

# Integration: the same UI tests against the Test stage. Reads only today; writes once features exist.
test-integration: generate simulator
	xcodebuild test -project $(PROJECT) -scheme $(SCHEME) -destination '$(DESTINATION)' \
		-only-testing:WriteNowUITests $(XCODE_FLAGS) \
		API_BASE_URL=https://api.test.writenow.social TEST_RUNNER_EXPECTED_STAGE=TEST

clean:
	rm -rf $(BUILD_DIR) $(PROJECT) WriteNowKit/.build
