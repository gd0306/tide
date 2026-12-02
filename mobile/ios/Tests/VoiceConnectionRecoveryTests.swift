import XCTest
@testable import TideEnglishCore

@MainActor final class VoiceConnectionRecoveryTests: XCTestCase {
    func testGeminiRecoveryOnlyRetriesTransientConnectionFailures() {
        let closedSocket = NSError(domain: NSPOSIXErrorDomain, code: Int(POSIXErrorCode.ENOTCONN.rawValue))
        XCTAssertTrue(GeminiReconnectPolicy.isTransient(error: closedSocket, http: 101, close: nil))
        XCTAssertFalse(GeminiReconnectPolicy.isTransient(error: closedSocket, http: 101, close: 1008))
        let trustFailure = NSError(domain: NSURLErrorDomain, code: NSURLErrorServerCertificateUntrusted)
        XCTAssertFalse(GeminiReconnectPolicy.isTransient(error: trustFailure, http: nil, close: nil))
        XCTAssertTrue(GeminiReconnectPolicy.isTransient(http: 101, close: nil, interrupted: true))
        XCTAssertTrue(GeminiReconnectPolicy.isTransient(http: 101, close: 1012, interrupted: false))
        XCTAssertTrue(GeminiReconnectPolicy.isTransient(http: 503, close: nil, interrupted: false))
        XCTAssertFalse(GeminiReconnectPolicy.isTransient(http: 429, close: nil, interrupted: true))
        XCTAssertFalse(GeminiReconnectPolicy.isTransient(http: 403, close: nil, interrupted: true))
        XCTAssertFalse(GeminiReconnectPolicy.isTransient(http: 101, close: 1008, interrupted: true))
        XCTAssertFalse(GeminiReconnectPolicy.isTransient(http: 101, close: nil, interrupted: false))
    }

    func testGeminiRecoveryTriesAgainAfterTransientFailureOnly() async throws {
        enum Failure: Error { case transport, credentials }
        var delays: [Int] = []
        var calls = 0
        try await GeminiReconnectPolicy.recover(wait: { delays.append($0) }, isRetryable: { $0 as? Failure == .transport }) {
            calls += 1
            if calls == 1 { throw Failure.transport }
        }
        XCTAssertEqual(delays, [400, 2_000])
        XCTAssertEqual(calls, 2)

        delays = []
        do {
            try await GeminiReconnectPolicy.recover(wait: { delays.append($0) }, isRetryable: { $0 as? Failure == .transport }) {
                throw Failure.credentials
            }
            XCTFail("A credential failure must escape")
        } catch Failure.credentials {}
        XCTAssertEqual(delays, [400])

        delays = []
        do {
            try await GeminiReconnectPolicy.recover(wait: { delays.append($0) }, isRetryable: { _ in true }) {
                throw Failure.transport
            }
            XCTFail("Failed recovery must stop after the retry budget")
        } catch Failure.transport {}
        XCTAssertEqual(delays, [400, 2_000])
    }

    func testGeminiRecoveryCanBeCancelledBeforeSendingAnotherConnection() async {
        var calls = 0
        do {
            try await GeminiReconnectPolicy.recover(wait: { _ in throw CancellationError() }, isRetryable: { _ in true }) {
                calls += 1
            }
            XCTFail("Recovery should have been cancelled")
        } catch {
            XCTAssertTrue(error is CancellationError)
        }
        XCTAssertEqual(calls, 0)
    }

    func testGeminiRecoveryUsesTwoAttemptsAndSuppressesRapidReconnectLoops() {
        XCTAssertEqual(GeminiReconnectPolicy.retryDelaysMS, [400, 2_000])
        XCTAssertTrue(GeminiReconnectPolicy.canRecover(now: 1, previous: nil))
        XCTAssertFalse(GeminiReconnectPolicy.canRecover(now: 29, previous: 0))
        XCTAssertTrue(GeminiReconnectPolicy.canRecover(now: 30, previous: 0))
    }

    func testBriefHandoffRecoversAndLaterDisconnectFailsOnce() async throws {
        var failures = 0
        let lost = expectation(description: "Disconnected call expires")
        let recovery = VoiceConnectionRecovery(timeout: .milliseconds(40)) { failures += 1; lost.fulfill() }
        recovery.disconnected()
        recovery.connected()
        try await Task.sleep(for: .milliseconds(60))
        XCTAssertEqual(failures, 0)
        recovery.disconnected()
        await fulfillment(of: [lost], timeout: 1)
        XCTAssertEqual(failures, 1)
        recovery.disconnected()
        try await Task.sleep(for: .milliseconds(60))
        XCTAssertEqual(failures, 1)
    }

    func testRepeatedDisconnectDoesNotExtendDeadline() async throws {
        var failures = 0
        let lost = expectation(description: "Repeated disconnects keep the original deadline")
        let recovery = VoiceConnectionRecovery(timeout: .milliseconds(60)) { failures += 1; lost.fulfill() }
        recovery.disconnected()
        let repeats = Task { @MainActor in
            while !Task.isCancelled {
                recovery.disconnected()
                do { try await Task.sleep(for: .milliseconds(10)) } catch { return }
            }
        }
        defer { repeats.cancel() }
        await fulfillment(of: [lost], timeout: 1)
        XCTAssertEqual(failures, 1)
    }

    func testClosingAndStartingAnotherCallCancelsOldTimer() async throws {
        var failures = 0
        let recovery = VoiceConnectionRecovery(timeout: .milliseconds(40)) { failures += 1 }
        recovery.disconnected()
        recovery.connected() // close / disconnect
        recovery.disconnected() // next call
        recovery.connected()
        try await Task.sleep(for: .milliseconds(70))
        XCTAssertEqual(failures, 0)
    }
}
