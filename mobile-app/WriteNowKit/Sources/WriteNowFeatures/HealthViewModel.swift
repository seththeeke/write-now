import Foundation
import Observation
import WriteNowModels
import WriteNowNetworking

/// State for the health screen: the stage's health check, kept after the skeleton.
@MainActor
@Observable
public final class HealthViewModel {
    public enum State: Equatable, Sendable {
        case idle
        case loading
        case loaded(HealthResponse)
        case failed(String)
    }

    public private(set) var state: State = .idle
    private let checker: HealthChecking

    public init(checker: HealthChecking) {
        self.checker = checker
    }

    /// Loads the health answer; a failure becomes a message for the screen.
    public func load() async {
        state = .loading
        do {
            state = .loaded(try await checker.health())
        } catch let error as APIError {
            state = .failed(error.userMessage)
        } catch {
            state = .failed(APIError.transport(error.localizedDescription).userMessage)
        }
    }
}
