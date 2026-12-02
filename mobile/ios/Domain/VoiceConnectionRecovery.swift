import Foundation

/// Gives a brief network handoff time to recover without leaving a dead call active.
@MainActor public final class VoiceConnectionRecovery {
    private let timeout: Duration
    private let onLost: () -> Void
    private var timer: Task<Void, Never>?

    public init(timeout: Duration = .seconds(8), onLost: @escaping () -> Void) {
        self.timeout = timeout; self.onLost = onLost
    }
    deinit { timer?.cancel() }

    public func disconnected() {
        guard timer == nil else { return }
        timer = Task { [weak self, timeout] in
            do { try await Task.sleep(for: timeout) } catch { return }
            guard !Task.isCancelled else { return }
            self?.onLost()
        }
    }
    /// Also used when the call closes, so its timer cannot affect a later call.
    public func connected() {
        timer?.cancel(); timer = nil
    }
}

public enum GeminiReconnectPolicy {
    public static let retryDelaysMS = [400, 2_000]
    public static let attemptTimeoutMS = 10_000

    @MainActor public static func recover(
        wait: (Int) async throws -> Void = { try await Task.sleep(for: .milliseconds($0)) },
        isRetryable: (Error) -> Bool,
        connect: () async throws -> Void
    ) async throws {
        for (index, delay) in retryDelaysMS.enumerated() {
            try await wait(delay)
            try Task.checkCancellation()
            do {
                try await connect()
                return
            } catch is CancellationError {
                throw CancellationError()
            } catch {
                if index == retryDelaysMS.count - 1 || !isRetryable(error) { throw error }
            }
        }
    }

    public static func canRecover(now: Double, previous: Double?) -> Bool {
        previous.map { now - $0 >= 30 } ?? true
    }

    public static func isTransient(error: Error, http: Int?, close: Int?) -> Bool {
        let network = error as NSError
        let interrupted: Bool
        switch network.domain {
        case NSURLErrorDomain:
            interrupted = [NSURLErrorNetworkConnectionLost, NSURLErrorTimedOut, NSURLErrorNotConnectedToInternet,
                           NSURLErrorCannotConnectToHost, NSURLErrorCannotFindHost, NSURLErrorDNSLookupFailed].contains(network.code)
        case NSPOSIXErrorDomain:
            let codes: [POSIXErrorCode] = [.ENOTCONN, .ECONNRESET, .ECONNABORTED, .ETIMEDOUT, .EPIPE, .ENETDOWN, .ENETUNREACH,
                                           .EHOSTUNREACH, .ECONNREFUSED]
            interrupted = codes.contains { $0.rawValue == network.code }
        default: interrupted = false
        }
        return isTransient(http: http, close: close, interrupted: interrupted)
    }

    public static func isTransient(http: Int? = nil, close: Int? = nil, interrupted: Bool = false) -> Bool {
        if let http, http >= 400 { return [408, 500, 502, 503, 504].contains(http) }
        if let close, close != 0 { return [1000, 1001, 1005, 1006, 1011, 1012, 1013, 1014].contains(close) }
        return interrupted
    }
}
