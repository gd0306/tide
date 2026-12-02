#if DEBUG
import Foundation
import UIKit
import TideEnglishCore

/// Explicit physical-device check using synthetic text and the saved, consented routes.
/// Learning stays in the verification store; the report contains no text or credentials.
@MainActor enum ConversationRepairVerification {
    struct Report: Codable {
        var status = "running"
        var voiceProvider = ""
        var vocabularyProvider = ""
        var sameProfile = false
        var spokenReplyRequests = 0
        var extractionRequests = 0
        var judgmentRequests = 0
        var savedCorrections = 0
        var contextRetained = false
        var acceptedEquivalentReply = false
        var assistedEvidence = false
        var vocabularyResult = false
        var archiveRoundTrip = false
        var failureStage: String?
        var failureType: String?
        var failureCode: Int?
    }

    static func run(_ coordinator: ConversationCoordinator) async {
        var report = Report()
        let destination = URL.documentsDirectory.appendingPathComponent("conversation-repair-verification.json")
        func write() {
            if let data = try? JSONEncoder().encode(report) { try? data.write(to: destination, options: [.atomic, .completeFileProtection]) }
        }
        let tracing = ProcessInfo.processInfo.arguments.contains("--verify-conversation-repair-trace")
        let traceURL = URL.documentsDirectory.appendingPathComponent("conversation-repair-synthetic-trace.json")
        var trace: [String: String] = [:]
        func recordTrace(_ key: String, _ text: String) {
            guard tracing else { return }
            trace[key] = text
            if let data = try? JSONEncoder().encode(trace) { try? data.write(to: traceURL, options: [.atomic, .completeFileProtection]) }
        }
        var stage = "preflight"
        func failed(_ error: Error, at requestStage: String? = nil) {
            report.failureStage = requestStage ?? stage
            report.failureType = String(reflecting: type(of: error))
            report.failureCode = (error as NSError).code
            write()
        }
        write()
        let idle = UIApplication.shared.isIdleTimerDisabled
        UIApplication.shared.isIdleTimerDisabled = true
        defer { UIApplication.shared.isIdleTimerDisabled = idle }
        do {
            guard coordinator.store.isStoredInMemoryOnly else { report.status = "temporary_store_required"; write(); return }
            guard coordinator.conversationProvider == .personalKey else { report.status = "personal_route_required"; write(); return }
            let catalog = coordinator.modelCatalog
            let voiceProfile = try catalog.resolve(.voice), vocabularyProfile = try catalog.resolve(.vocabulary)
            report.voiceProvider = voiceProfile.configuration.provider.rawValue
            report.vocabularyProvider = vocabularyProfile.configuration.provider.rawValue
            report.sameProfile = voiceProfile.id == vocabularyProfile.id
            guard coordinator.hasConsent(for: voiceProfile.configuration), coordinator.hasConsent(for: vocabularyProfile.configuration) else {
                report.status = "consent_required"; write(); return
            }
            let voice = APIClient(configuration: voiceProfile.configuration, purpose: .voice)
            let vocabulary = APIClient(configuration: vocabularyProfile.configuration, purpose: .vocabulary)
            voice.canProcessAI = { AudioVerification.repairRequested && coordinator.conversationProvider == .personalKey && coordinator.hasConsent(for: voiceProfile.configuration) && (try? coordinator.modelCatalog.resolve(.voice)) == voiceProfile && UIApplication.shared.isProtectedDataAvailable }
            vocabulary.canProcessAI = { AudioVerification.repairRequested && coordinator.conversationProvider == .personalKey && coordinator.hasConsent(for: vocabularyProfile.configuration) && (try? coordinator.modelCatalog.resolve(.vocabulary)) == vocabularyProfile && UIApplication.shared.isProtectedDataAvailable }
            write()
            let store = coordinator.store
            store.selectLanguage("en")
            var record = SessionRecord(languageID: "en", title: "Memory practice check")
            func append(_ id: String, _ speaker: Speaker, _ text: String, _ offset: Int) {
                record.append(Fragment(id: id, speaker: speaker, text: text, startMS: offset, endMS: offset + 100,
                                       conversationTurnID: id))
                store.save(record)
            }
            append("check-context", .assistant, "What did you do yesterday?", 0)
            append("check-original", .user, "Yesterday I go to the market.", 200)
            let instructions = "You are a friendly English conversation tutor. The learner is describing yesterday. Correct the one clear past-tense error in their reply, give the corrected whole sentence, and invite them to say it again. Return only a short speakable reply."
            stage = "reply"
            let answer = try await voice.respond(instructions: instructions, input: "Yesterday I go to the market.", purpose: "conversation")
            recordTrace("reply", answer.text)
            report.spokenReplyRequests += 1
            write()
            append("check-correction", .assistant, answer.text, 400)
            let repair = ConversationRepairController(context: {
                .init(session: record, modelIdentity: voiceProfile.id.uuidString, client: voice,
                      languageName: "English", meaningLanguage: "English", topic: "Yesterday")
            }, save: { value in
                do { record = try store.saveActiveRepair(value, session: record); return true }
                catch { return false }
            }, use: { _ in }, respond: { query, context in
                switch query {
                case .correction: report.extractionRequests += 1
                case .attempt: report.judgmentRequests += 1
                }
                let requestStage = report.judgmentRequests > 0 ? "judgment" : "extraction"
                stage = requestStage
                write()
                do {
                    let result = try await context.client.respond(instructions: query.instructions(context), input: query.input,
                                                                  schema: query.schema, purpose: "assessment")
                    recordTrace(requestStage, result.text)
                    return result
                } catch { failed(error, at: requestStage); throw error }
            })
            defer { repair.reset(); voice.invalidate(); vocabulary.invalidate() }
            repair.complete(turnID: "check-original")
            repair.complete(turnID: "check-correction")
            let extractionDeadline = Date().addingTimeInterval(12)
            while repair.pending == nil, Date() < extractionDeadline { try await Task.sleep(for: .milliseconds(100)) }
            guard repair.pending != nil else { report.status = "extraction_failed"; write(); return }
            append("check-repeat", .user, "I went to the market yesterday.", 600)
            repair.complete(turnID: "check-repeat")
            let guidance = await repair.guidanceForReply(to: "check-repeat")
            stage = "feedback"
            let feedback = try await voice.respond(instructions: "Reply briefly to the learner and continue naturally. " + (guidance ?? ""),
                                                  input: "I went to the market yesterday.", purpose: "conversation")
            report.spokenReplyRequests += 1
            append("check-feedback", .assistant, feedback.text, 800)
            stage = "vocabulary"
            let translation = try await vocabulary.respond(instructions: "Translate the supplied English sentence into Simplified Chinese. Return only the translation.",
                                                          input: "I went to the market yesterday.", purpose: "meaning")
            report.vocabularyResult = !translation.text.trimmingCharacters(in: .whitespacesAndNewlines).isEmpty
            record.endedAt = .now
            store.save(record)
            let restored = try Archive.decode(store.exportData())
            let saved = restored.practice?.corrections.filter { $0.sourceSessionID == record.id } ?? []
            report.savedCorrections = saved.count
            report.contextRetained = saved.first?.context?.contains("What did you do yesterday?") == true
            report.acceptedEquivalentReply = saved.first?.attempts?.first?.result == .accepted
            report.assistedEvidence = restored.sessions.first { $0.id == record.id }?.fragments.first { $0.id == "check-repeat" }?.repairAssisted == true
            report.archiveRoundTrip = saved.first?.status == .practiced && restored.sessions.contains { $0.id == record.id }
            report.status = report.savedCorrections == 1 && report.contextRetained && report.acceptedEquivalentReply &&
                report.assistedEvidence && report.vocabularyResult && report.archiveRoundTrip &&
                report.spokenReplyRequests == 2 && report.extractionRequests == 1 && report.judgmentRequests == 1 ? "passed" : "failed_checks"
        } catch { failed(error); report.status = "request_failed" }
        write()
    }
}
#endif
