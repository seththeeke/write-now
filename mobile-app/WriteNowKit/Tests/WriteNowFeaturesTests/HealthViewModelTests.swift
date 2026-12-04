import Foundation
import Testing
@testable import WriteNowFeatures
@testable import WriteNowModels
@testable import WriteNowNetworking

/// A hand-written health checker returning a canned result.
struct FakeChecker: HealthChecking {
    let result: Result<HealthResponse, Error>

    func health() async throws -> HealthResponse {
        try result.get()
    }
}

struct Unexpected: Error {}

@MainActor
@Suite("HealthViewModel")
struct HealthViewModelTests {
    @Test("starts idle and loads the health answer")
    func loads() async {
        let model = HealthViewModel(checker: FakeChecker(result: .success(HealthResponse(status: .ok, stage: .prod))))
        #expect(model.state == .idle)
        await model.load()
        #expect(model.state == .loaded(HealthResponse(status: .ok, stage: .prod)))
    }

    @Test("shows the API error's message")
    func apiFailure() async {
        let model = HealthViewModel(checker: FakeChecker(result: .failure(APIError.transport("offline"))))
        await model.load()
        #expect(model.state == .failed(APIError.transport("offline").userMessage))
    }

    @Test("treats any other error as unreachable")
    func otherFailure() async {
        let model = HealthViewModel(checker: FakeChecker(result: .failure(Unexpected())))
        await model.load()
        #expect(model.state == .failed(APIError.transport("").userMessage))
    }
}

@Suite("AppConfiguration")
struct AppConfigurationTests {
    @Test("reads an absolute API URL")
    func reads() throws {
        let config = try AppConfiguration.from(info: ["WriteNowAPIBaseURL": "https://api.test.writenow.social"])
        #expect(config.apiBaseURL.absoluteString == "https://api.test.writenow.social")
        #expect(try AppConfiguration.from(info: ["WriteNowAPIBaseURL": "http://localhost:4000"]).apiBaseURL.port == 4000)
    }

    @Test("rejects a missing, empty or invalid API URL")
    func rejects() {
        #expect(throws: AppConfiguration.Problem.missing("WriteNowAPIBaseURL")) { try AppConfiguration.from(info: [:]) }
        #expect(throws: AppConfiguration.Problem.missing("WriteNowAPIBaseURL")) {
            try AppConfiguration.from(info: ["WriteNowAPIBaseURL": ""])
        }
        #expect(throws: AppConfiguration.Problem.invalid("WriteNowAPIBaseURL")) {
            try AppConfiguration.from(info: ["WriteNowAPIBaseURL": "ftp://example.com"])
        }
        #expect(throws: AppConfiguration.Problem.invalid("WriteNowAPIBaseURL")) {
            try AppConfiguration.from(info: ["WriteNowAPIBaseURL": "not a url"])
        }
    }
}
