import Foundation
import Testing
@testable import WriteNowModels

@Suite("Health model")
struct HealthResponseTests {
    @Test("decodes the backend contract fixture")
    func decodesFixture() throws {
        let url = try #require(Bundle.module.url(forResource: "health", withExtension: "json", subdirectory: "Fixtures"))
        let health = try JSONDecoder().decode(HealthResponse.self, from: Data(contentsOf: url))
        #expect(health == HealthResponse(status: .ok, stage: .test))
    }

    @Test("decodes every stage", arguments: [("LOCAL", Stage.local), ("TEST", .test), ("PROD", .prod)])
    func decodesStages(raw: String, stage: Stage) throws {
        let data = Data(#"{"status":"OK","stage":"\#(raw)"}"#.utf8)
        #expect(try JSONDecoder().decode(HealthResponse.self, from: data).stage == stage)
    }

    @Test("rejects an unknown stage or status")
    func rejectsUnknownValues() {
        #expect(throws: DecodingError.self) {
            try JSONDecoder().decode(HealthResponse.self, from: Data(#"{"status":"OK","stage":"Test"}"#.utf8))
        }
        #expect(throws: DecodingError.self) {
            try JSONDecoder().decode(HealthResponse.self, from: Data(#"{"status":"DOWN","stage":"TEST"}"#.utf8))
        }
    }

    @Test("decodes the API error body")
    func decodesErrorBody() throws {
        let data = Data(#"{"error":{"code":"NOT_FOUND","message":"Not found.","details":{}}}"#.utf8)
        let body = try JSONDecoder().decode(APIErrorBody.self, from: data)
        #expect(body.error == APIErrorBody.Detail(code: "NOT_FOUND", message: "Not found."))
    }
}
