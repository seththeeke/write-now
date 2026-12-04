import Foundation

/// A failed API call, in terms the app can show or act on.
public enum APIError: Error, Equatable, Sendable {
    /// The API answered with an error status; `code` is the API error code when the body had one.
    case http(status: Int, code: String, message: String)
    /// The response was not HTTP.
    case invalidResponse
    /// The body did not match the expected model.
    case decoding(String)
    /// The request never got an answer: offline, timed out, DNS failure.
    case transport(String)

    /// A sentence the app can show the user.
    public var userMessage: String {
        switch self {
        case let .http(_, _, message):
            return message
        case .invalidResponse, .decoding:
            return "WriteNow sent an answer the app could not read. Please try again."
        case .transport:
            return "WriteNow could not be reached. Check your connection and try again."
        }
    }
}
