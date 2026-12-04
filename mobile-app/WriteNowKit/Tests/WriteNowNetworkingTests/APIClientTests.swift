import Foundation
import Testing
@testable import WriteNowModels
@testable import WriteNowNetworking

/// A hand-written transport that records requests and replays a canned answer.
final class FakeTransport: HTTPTransport, @unchecked Sendable {
    enum Answer {
        case reply(status: Int, body: String)
        case fail(Error)
    }

    private let answer: Answer
    private(set) var requests: [URLRequest] = []

    init(_ answer: Answer) {
        self.answer = answer
    }

    func send(_ request: URLRequest) async throws -> (Data, HTTPURLResponse) {
        requests.append(request)
        switch answer {
        case let .reply(status, body):
            let url = try #require(request.url)
            let response = HTTPURLResponse(url: url, statusCode: status, httpVersion: nil, headerFields: nil)
            return (Data(body.utf8), try #require(response))
        case let .fail(error):
            throw error
        }
    }
}

struct Offline: Error {}

@Suite("APIClient")
struct APIClientTests {
    let base = URL(string: "https://api.test.writenow.social")!

    @Test("GETs /v1/health and decodes it")
    func health() async throws {
        let transport = FakeTransport(.reply(status: 200, body: #"{"status":"OK","stage":"TEST"}"#))
        let health = try await APIClient(baseURL: base, transport: transport).health()
        #expect(health == HealthResponse(status: .ok, stage: .test))
        let request = try #require(transport.requests.first)
        #expect(request.url?.absoluteString == "https://api.test.writenow.social/v1/health")
        #expect(request.httpMethod == "GET")
        #expect(request.value(forHTTPHeaderField: "Accept") == "application/json")
    }

    @Test("maps an API error body to its code and message")
    func apiError() async {
        let body = #"{"error":{"code":"NOT_FOUND","message":"Not found.","details":{}}}"#
        let client = APIClient(baseURL: base, transport: FakeTransport(.reply(status: 404, body: body)))
        await #expect(throws: APIError.http(status: 404, code: "NOT_FOUND", message: "Not found.")) {
            try await client.health()
        }
    }

    @Test("maps a body without an error object to a generic HTTP error")
    func genericError() async {
        let client = APIClient(baseURL: base, transport: FakeTransport(.reply(status: 502, body: "Bad gateway")))
        await #expect(throws: APIError.http(status: 502, code: "HTTP_ERROR", message: "Request failed with 502.")) {
            try await client.health()
        }
    }

    @Test("maps an undecodable body to a decoding error")
    func decodingError() async {
        let client = APIClient(baseURL: base, transport: FakeTransport(.reply(status: 200, body: "{}")))
        await #expect {
            try await client.health()
        } throws: { error in
            if case .decoding = error as? APIError { return true }
            return false
        }
    }

    @Test("maps transport failures, and passes API errors through")
    func transportErrors() async {
        let offline = APIClient(baseURL: base, transport: FakeTransport(.fail(Offline())))
        await #expect {
            try await offline.health()
        } throws: { error in
            if case .transport = error as? APIError { return true }
            return false
        }
        let invalid = APIClient(baseURL: base, transport: FakeTransport(.fail(APIError.invalidResponse)))
        await #expect(throws: APIError.invalidResponse) {
            try await invalid.health()
        }
    }

    @Test("gives each error a user message")
    func userMessages() {
        #expect(APIError.http(status: 404, code: "NOT_FOUND", message: "Not found.").userMessage == "Not found.")
        #expect(APIError.invalidResponse.userMessage.contains("could not read"))
        #expect(APIError.decoding("x").userMessage.contains("could not read"))
        #expect(APIError.transport("x").userMessage.contains("could not be reached"))
    }
}

@Suite("URLSessionTransport")
struct URLSessionTransportTests {
    @Test("returns the HTTP response of a real session")
    func fileURL() async throws {
        let transport = URLSessionTransport()
        let file = FileManager.default.temporaryDirectory.appending(path: "writenow-transport.json")
        try Data("{}".utf8).write(to: file)
        await #expect(throws: APIError.invalidResponse) {
            _ = try await transport.send(URLRequest(url: file))
        }
    }
}
