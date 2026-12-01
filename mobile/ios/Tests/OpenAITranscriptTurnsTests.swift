import XCTest
@testable import TideEnglishCore

final class OpenAITranscriptTurnsTests: XCTestCase {
    func testFinalWithoutNewTextCompletesExactlyOnceAndKeepsFastTurnsDistinct() throws {
        var state = OpenAITranscriptTurns()
        let first = try state.normalize(["type": "response.audio_transcript.delta", "item_id": "a1", "delta": "Try again.", "start_ms": 20])
        XCTAssertEqual(first.first?["turn_id"] as? String, "openai:assistant:a1")
        let final: [String: Any] = ["type": "response.audio_transcript.done", "item_id": "a1", "transcript": "Try again."]
        let done = try state.normalize(final)
        XCTAssertEqual(done.count, 1)
        XCTAssertEqual(done.first?["type"] as? String, "session.transcript.completed")
        XCTAssertTrue(try state.normalize(final).isEmpty)
        let reply = try state.normalize(["type": "conversation.item.input_audio_transcription.completed", "item_id": "u2", "transcript": "I went.", "start_ms": 30])
        XCTAssertEqual(reply.first?["turn_id"] as? String, "openai:user:u2")
    }

    func testDivergentFinalInvalidatesPartialInsteadOfInventingAnotherUtterance() throws {
        var state = OpenAITranscriptTurns()
        _ = try state.normalize(["type": "conversation.item.input_audio_transcription.delta", "item_id": "u", "delta": "I go"])
        let result = try state.normalize(["type": "conversation.item.input_audio_transcription.completed", "item_id": "u", "transcript": "I went"])
        XCTAssertEqual(result.count, 1)
        XCTAssertEqual(result.first?["type"] as? String, "session.transcript.invalidated")
    }

    func testLegacyCaptionsWithoutStableIdentityCannotInventRepairCompletion() throws {
        var state = OpenAITranscriptTurns()
        let legacy: [String: Any] = ["type": "session.output_transcript.delta", "delta": "Hello", "start_ms": 1, "end_ms": 2]
        let result = try state.normalize(legacy)
        XCTAssertEqual(result.count, 1)
        XCTAssertEqual(result.first?["delta"] as? String, "Hello")
        XCTAssertNil(result.first?["turn_id"])
    }

    func testAlreadyNormalizedProviderTurnIDsRemainCompatibleWithItsCompletion() throws {
        var state = OpenAITranscriptTurns()
        let delta = try state.normalize(["type": "session.output_transcript.delta", "turn_id": "provider-turn", "delta": "Hello."])
        let completed = try state.normalize(["type": "session.transcript.completed", "turn_id": "provider-turn"])
        XCTAssertEqual(delta.first?["turn_id"] as? String, completed.first?["turn_id"] as? String)
    }

    func testTranscriptAndTurnHistoryAreBounded() throws {
        var long = OpenAITranscriptTurns()
        XCTAssertThrowsError(try long.normalize(["type": "response.audio_transcript.delta", "item_id": "a", "delta": String(repeating: "a", count: 32_769)]))
        var history = OpenAITranscriptTurns()
        for index in 0..<4_096 {
            _ = try history.normalize(["type": "response.audio_transcript.done", "item_id": "a-\(index)", "transcript": "Yes."])
        }
        XCTAssertThrowsError(try history.normalize(["type": "response.audio_transcript.done", "item_id": "overflow", "transcript": "Yes."]))
    }
}
