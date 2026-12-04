import Foundation

/// Stage values the app reads from its Info.plist, which the build fills from Config/*.xcconfig.
public struct AppConfiguration: Equatable, Sendable {
    public static let apiBaseURLKey = "WriteNowAPIBaseURL"

    public let apiBaseURL: URL

    public enum Problem: Error, Equatable {
        case missing(String)
        case invalid(String)
    }

    /// Parses the Info.plist dictionary; the API URL must be an absolute http or https URL.
    public static func from(info: [String: Any]) throws -> AppConfiguration {
        guard let value = info[apiBaseURLKey] as? String, !value.isEmpty else {
            throw Problem.missing(apiBaseURLKey)
        }
        guard let url = URL(string: value), let scheme = url.scheme, ["http", "https"].contains(scheme), url.host() != nil
        else {
            throw Problem.invalid(apiBaseURLKey)
        }
        return AppConfiguration(apiBaseURL: url)
    }
}
