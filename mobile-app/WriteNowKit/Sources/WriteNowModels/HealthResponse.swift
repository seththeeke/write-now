import Foundation

/// The stage an API response came from (backend/src/models/api/health.ts).
public enum Stage: String, Codable, Sendable, Equatable {
    case local = "LOCAL"
    case test = "TEST"
    case prod = "PROD"
}

/// The only health status the API reports.
public enum HealthStatus: String, Codable, Sendable, Equatable {
    case ok = "OK"
}

/// `GET /v1/health` (docs/specs/01-baseline-infra.md section 2.2).
public struct HealthResponse: Codable, Sendable, Equatable {
    public let status: HealthStatus
    public let stage: Stage

    public init(status: HealthStatus, stage: Stage) {
        self.status = status
        self.stage = stage
    }
}
