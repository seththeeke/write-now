import Foundation

/// Every API error body: `{ "error": { "code", "message", "details" } }` (docs/standards/coding-conventions.md section 3.4).
public struct APIErrorBody: Decodable, Sendable, Equatable {
    public struct Detail: Decodable, Sendable, Equatable {
        public let code: String
        public let message: String
    }

    public let error: Detail
}
