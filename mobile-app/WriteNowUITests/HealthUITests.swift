import XCTest

/// The health screen against a running API. `EXPECTED_STAGE` (passed as TEST_RUNNER_EXPECTED_STAGE)
/// names the stage the build points at: LOCAL for the functional tier, TEST for integration.
final class HealthUITests: XCTestCase {
    override func setUp() {
        continueAfterFailure = false
    }

    @MainActor
    func testHealthScreenShowsOkAndStage() throws {
        let app = XCUIApplication()
        app.launch()
        XCTAssertTrue(app.staticTexts["WriteNow health"].waitForExistence(timeout: 10))
        let status = app.staticTexts["health-status"]
        XCTAssertTrue(status.waitForExistence(timeout: 20), "health-status never appeared")
        XCTAssertEqual(status.label, "OK")
        let expected = ProcessInfo.processInfo.environment["EXPECTED_STAGE"] ?? "TEST"
        XCTAssertEqual(app.staticTexts["health-stage"].label, expected)
        try app.performAccessibilityAudit()
    }
}
