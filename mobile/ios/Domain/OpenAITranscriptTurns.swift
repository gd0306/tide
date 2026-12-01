import Foundation

/// Gives the WebRTC transcript the same explicit turn boundary as the other native adapters.
public struct OpenAITranscriptTurns {
    public enum LimitError: Error { case tooLarge }
    public init() {}
    private struct Turn {
        var text = ""
        var start: Int
        var finished = false
    }

    private let started = ProcessInfo.processInfo.systemUptime
    private var starts: [String: Int] = [:]
    private var turns: [String: Turn] = [:]
    private var events = Set<String>()
    private var eventOrder: [String] = []

    private var elapsedMS: Int { Int(max(0, (ProcessInfo.processInfo.systemUptime - started) * 1000)) }

    public mutating func normalize(_ event: [String: Any]) throws -> [[String: Any]] {
        guard let type = event["type"] as? String else { return [event] }
        if type == "input_audio_buffer.speech_started", let item = event["item_id"] as? String {
            guard item.utf8.count <= 16_384, starts[item] != nil || starts.count < 8_192 else { throw LimitError.tooLarge }
            starts[item] = event["audio_start_ms"] as? Int ?? elapsedMS
        }
        if type == "response.created", let response = event["response"] as? [String: Any], let id = response["id"] as? String {
            guard id.utf8.count <= 16_384, starts[id] != nil || starts.count < 8_192 else { throw LimitError.tooLarge }
            starts[id] = elapsedMS
        }
        let speaker: Speaker
        switch type {
        case "session.input_transcript.delta", "session.input_transcript.completed", "session.input_transcript.done",
             "conversation.item.input_audio_transcription.delta", "conversation.item.input_audio_transcription.completed":
            speaker = .user
        case "session.output_transcript.delta", "session.output_transcript.completed", "session.output_transcript.done",
             "response.output_audio_transcript.delta", "response.output_audio_transcript.done",
             "response.audio_transcript.delta", "response.audio_transcript.done":
            speaker = .assistant
        default:
            return [event]
        }
        // Older providers without item identity keep their captions, but cannot ground a repair.
        let nativeID = event["turn_id"] as? String ?? event["item_id"] as? String ?? event["response_id"] as? String
        guard let nativeID, !nativeID.isEmpty, nativeID.unicodeScalars.count <= 3_900 else { return [event] }
        if let id = event["event_id"] as? String {
            guard id.utf8.count <= 16_384 else { throw LimitError.tooLarge }
            guard events.insert(id).inserted else { return [] }
            eventOrder.append(id)
            if eventOrder.count > 2_048 { events.remove(eventOrder.removeFirst()) }
        }
        let turnID = event["turn_id"] as? String ?? ("openai:" + speaker.rawValue + ":" + nativeID)
        guard turns[turnID] != nil || turns.count < 4_096 else { throw LimitError.tooLarge }
        var turn = turns[turnID] ?? Turn(start: event["start_ms"] as? Int ?? starts[nativeID]
            ?? (event["response_id"] as? String).flatMap { starts[$0] } ?? elapsedMS)
        guard !turn.finished, turn.start >= 0, turn.start < Int.max else { return [] }
        let final = !type.hasSuffix(".delta")
        var delta = event["delta"] as? String ?? ""
        if final {
            turn.finished = true
            if let full = event["transcript"] as? String, !full.isEmpty {
                guard full.utf8.count <= 32_768 else { throw LimitError.tooLarge }
                guard full.hasPrefix(turn.text) else {
                    turns[turnID] = turn
                    return [["type": "session.transcript.invalidated", "turn_id": turnID]]
                }
                delta = String(full.dropFirst(turn.text.count))
            }
        }
        guard turn.text.utf8.count + delta.utf8.count <= 32_768 else { throw LimitError.tooLarge }
        turn.text += delta
        turns[turnID] = turn
        var normalized: [[String: Any]] = []
        if !delta.isEmpty {
            normalized.append(["type": speaker == .user ? "session.input_transcript.delta" : "session.output_transcript.delta",
                               "delta": delta, "turn_id": turnID, "event_id": event["event_id"] ?? UUID().uuidString,
                               "start_ms": turn.start, "end_ms": max(turn.start + 1, event["end_ms"] as? Int ?? elapsedMS)])
        }
        if final { normalized.append(["type": "session.transcript.completed", "turn_id": turnID]) }
        return normalized
    }
}
