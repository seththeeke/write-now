import Foundation
import WriteNowModels

/// Calls the WriteNow API at `baseURL` and decodes every response into a model.
public struct APIClient: Sendable {
    public let baseURL: URL
    private let transport: HTTPTransport

    public init(baseURL: URL, transport: HTTPTransport = URLSessionTransport()) {
        self.baseURL = baseURL
        self.transport = transport
    }

    /// GETs `path` under the base URL and decodes the body as `T`.
    public func get<T: Decodable & Sendable>(_ path: String, as type: T.Type) async throws -> T {
        var request = URLRequest(url: baseURL.appending(path: path))
        request.httpMethod = "GET"
        request.setValue("application/json", forHTTPHeaderField: "Accept")
        let data: Data
        let response: HTTPURLResponse
        do {
            (data, response) = try await transport.send(request)
        } catch let error as APIError {
            throw error
        } catch {
            throw APIError.transport(error.localizedDescription)
        }
        guard (200..<300).contains(response.statusCode) else {
            throw Self.httpError(status: response.statusCode, data: data)
        }
        do {
            return try JSONDecoder().decode(type, from: data)
        } catch {
            throw APIError.decoding(String(describing: error))
        }
    }

    static func httpError(status: Int, data: Data) -> APIError {
        if let body = try? JSONDecoder().decode(APIErrorBody.self, from: data) {
            return .http(status: status, code: body.error.code, message: body.error.message)
        }
        return .http(status: status, code: "HTTP_ERROR", message: "Request failed with \(status).")
    }
}

/// Reads the API's health; the health view model depends on this, not on `APIClient`.
public protocol HealthChecking: Sendable {
    func health() async throws -> HealthResponse
}

extension APIClient: HealthChecking {
    public func health() async throws -> HealthResponse {
        try await get("/v1/health", as: HealthResponse.self)
    }
}
