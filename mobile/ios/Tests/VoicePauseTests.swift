import XCTest
@testable import TideEnglishCore

final class VoicePauseTests: XCTestCase {
    func testEmptyRecognitionAfterFinalSegmentKeepsDeadlineAndCommitsOnlyOnce() {
        for failure in [NSError(domain: "kAFAssistantErrorDomain", code: 1110),
                        NSError(domain: "SFSpeechErrorDomain", code: 12)] {
            var buffer = VoicePauseBuffer(seconds: 30)
            var turn = VoiceTurnState()
            let generation = turn.begin()
            _ = buffer.update("hello", at: 1)
            _ = turn.update(buffer.text, generation: generation)
            XCTAssertTrue(buffer.finishRecognitionSegment(error: nil))
            XCTAssertTrue(buffer.finishRecognitionSegment(error: failure))
            _ = turn.update(buffer.text, generation: generation)
            XCTAssertTrue(buffer.hasPendingInput)
            XCTAssertEqual(buffer.remaining(at: 6), 25)
            XCTAssertEqual(buffer.remaining(at: 30), 1)
            XCTAssertEqual(buffer.remaining(at: 31), 0)
            XCTAssertEqual(turn.commit(generation: generation), "hello")
            XCTAssertNil(turn.commit(generation: generation))
        }
    }

    func testEmptyRecognitionDiscardsErroredPartialAndAcceptsNextSegment() {
        var buffer = VoicePauseBuffer(seconds: 20)
        _ = buffer.update("I would like", at: 1)
        XCTAssertTrue(buffer.finishRecognitionSegment(error: nil))
        _ = buffer.update("unreliable partial", at: 3)
        XCTAssertTrue(buffer.finishRecognitionSegment(error: NSError(domain: "kAFAssistantErrorDomain", code: 1110)))
        XCTAssertEqual(buffer.text, "I would like")
        _ = buffer.update("some coffee", at: 10)
        XCTAssertTrue(buffer.finishRecognitionSegment(error: nil))
        XCTAssertEqual(buffer.text, "I would like some coffee")
        XCTAssertEqual(buffer.remaining(at: 29), 1)
        XCTAssertEqual(buffer.remaining(at: 30), 0)
    }

    func testOtherRecognitionFailuresRemainFatalAndResetCancelsRecoveredSpeech() {
        var buffer = VoicePauseBuffer(seconds: 30)
        _ = buffer.update("hello", at: 1)
        XCTAssertTrue(buffer.finishRecognitionSegment(error: nil))
        for failure in [NSError(domain: "kAFAssistantErrorDomain", code: 1700),
                        NSError(domain: "unrelated", code: 1110),
                        NSError(domain: "SFSpeechErrorDomain", code: 2)] {
            XCTAssertFalse(buffer.finishRecognitionSegment(error: failure))
        }
        XCTAssertTrue(buffer.finishRecognitionSegment(error: NSError(domain: "kAFAssistantErrorDomain", code: 1110)))
        buffer.reset()
        XCTAssertFalse(buffer.hasPendingInput)
        XCTAssertNil(buffer.remaining(at: 31))
    }

    func testEmptyRecognitionWithOnlyAnErroredPartialCannotCommitIt() {
        var buffer = VoicePauseBuffer(seconds: 30)
        var turn = VoiceTurnState()
        let generation = turn.begin()
        _ = buffer.update("unreliable partial", at: 1)
        _ = turn.update(buffer.text, generation: generation)
        XCTAssertTrue(buffer.finishRecognitionSegment(error: NSError(domain: "kAFAssistantErrorDomain", code: 1110)))
        _ = turn.update(buffer.text, generation: generation)
        XCTAssertFalse(buffer.hasPendingInput)
        XCTAssertNil(buffer.remaining(at: 31))
        XCTAssertNil(turn.commit(generation: generation))
    }

    func testVoiceActivityRestartsWaitEvenWithoutNewRecognitionText() {
        var buffer = VoicePauseBuffer(seconds: 10)
        XCTAssertTrue(buffer.update("I would like", at: 0))
        buffer.speech(at: 9)
        XCTAssertEqual(buffer.remaining(at: 10), 9)
        XCTAssertEqual(buffer.remaining(at: 19), 0)
    }

    func testFinalSegmentsStayTogetherUntilTheSelectedPauseExpires() {
        for seconds in [5, 10, 20, 30] {
            var buffer = VoicePauseBuffer(seconds: seconds)
            _ = buffer.update("I would like", at: 0)
            buffer.finishSegment()
            XCTAssertGreaterThan(buffer.remaining(at: 1) ?? 0, 0)
            _ = buffer.update("some coffee", at: 3)
            buffer.finishSegment()
            XCTAssertEqual(buffer.text, "I would like some coffee")
            XCTAssertGreaterThan(buffer.remaining(at: Double(seconds) + 2.9) ?? 0, 0)
            XCTAssertEqual(buffer.remaining(at: Double(seconds) + 3), 0)
        }
    }

    func testDuplicateTextDoesNotExtendPauseAndResetDiscardsPendingSpeech() {
        var buffer = VoicePauseBuffer()
        _ = buffer.update("hello", at: 0)
        XCTAssertFalse(buffer.update("hello", at: 4))
        XCTAssertEqual(buffer.remaining(at: 5), 0)
        buffer.reset()
        XCTAssertEqual(buffer.text, "")
        XCTAssertNil(buffer.remaining(at: 100))
        buffer.speech(at: 101)
        XCTAssertNil(buffer.remaining(at: 110))
    }

    func testOlderBackupsUseFiveSecondWait() throws {
        XCTAssertEqual(try Archive.decode(backup(pause: nil)).preferences.effectiveVoicePauseSeconds, 5)
    }

    func testPendingThirtySecondReplySuppressesFifteenSecondCheckIn() {
        var buffer = VoicePauseBuffer(seconds: 30)
        var activity = ConversationActivity(now: 0)
        _ = buffer.update("I am thinking", at: 1)
        activity.learnerEngaged(now: 1)
        XCTAssertEqual(activity.tick(now: 16, busy: buffer.hasPendingInput), .wait)
        XCTAssertEqual(activity.tick(now: 30, busy: buffer.hasPendingInput), .wait)
        XCTAssertGreaterThan(buffer.remaining(at: 30) ?? 0, 0)
        XCTAssertEqual(buffer.remaining(at: 31), 0)
    }

    private func backup(pause: Any?) throws -> Data {
        var root = try XCTUnwrap(JSONSerialization.jsonObject(with: Archive().encoded()) as? [String: Any])
        var preferences = try XCTUnwrap(root["preferences"] as? [String: Any])
        preferences["voicePauseSeconds"] = pause
        root["preferences"] = preferences
        return try JSONSerialization.data(withJSONObject: root)
    }

    func testSelectedPauseSurvivesBackupRoundTrip() throws {
        for seconds in [5, 10, 20, 30] {
            let data = try Archive.decode(backup(pause: seconds)).encoded()
            let root = try XCTUnwrap(JSONSerialization.jsonObject(with: data) as? [String: Any])
            let prefs = try XCTUnwrap(root["preferences"] as? [String: Any])
            XCTAssertEqual(prefs["voicePauseSeconds"] as? Int, seconds)
        }
    }

    func testUnsupportedPauseIsRejectedWithoutLosingExistingArchive() throws {
        for value: Any in [0, 7, 31, "10", 10.5, true] {
            XCTAssertThrowsError(try Archive.decode(backup(pause: value)))
        }
        XCTAssertNoThrow(try Archive.decode(backup(pause: nil)))
    }
}
