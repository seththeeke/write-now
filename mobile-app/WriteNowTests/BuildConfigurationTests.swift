import Foundation
import Testing
@testable import WriteNow
import WriteNowFeatures

/// The built app carries a valid API URL from its xcconfig, which the app reads at launch.
@Suite("Build configuration")
struct BuildConfigurationTests {
    @Test("the app's Info.plist has a valid API base URL")
    func apiBaseURL() throws {
        let info = try #require(Bundle(identifier: "social.writenow.app")?.infoDictionary)
        let config = try AppConfiguration.from(info: info)
        #expect(["http", "https"].contains(config.apiBaseURL.scheme ?? ""))
    }
}
