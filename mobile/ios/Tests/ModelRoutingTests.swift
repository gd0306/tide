import Foundation
import XCTest
@testable import TideEnglishCore

final class ModelRoutingTests: XCTestCase {
    func testLegacySelectionAndPreviouslyConfiguredModelsMigrateWithBothRolesFollowing() throws {
        let voice = custom("https://voice.example.test/v1", "spoken")
        let selected = try JSONEncoder().encode(voice)
        let earlier = ProviderConfiguration(provider: .deepSeek)
        let routing = ModelRoutingSelection.restore(catalog: nil, legacySelection: selected, previouslyConfigured: [voice, earlier])
        let reloaded = ModelRoutingSelection.restore(catalog: try JSONEncoder().encode(routing), legacySelection: nil)

        XCTAssertEqual(reloaded.profiles.count, 2)
        XCTAssertEqual(try reloaded.resolve(.voice).configuration, voice)
        XCTAssertEqual(try reloaded.resolve(.vocabulary).configuration, voice)
        XCTAssertEqual(try reloaded.resolve(.voice).voiceMode, .automatic)
        XCTAssertEqual(reloaded.defaultID, routing.defaultID)
        XCTAssertNil(reloaded.voiceID)
        XCTAssertNil(reloaded.vocabularyID)
    }

    func testPinnedRolesSurviveDefaultChangesAndEditingPreservesProfileID() throws {
        var routing = ModelRoutingSelection.restore(catalog: nil, legacySelection: nil)
        let voice = try routing.save(custom("https://voice.example.test/v1", "spoken"), voiceMode: .device)
        let vocab = try routing.save(custom("https://words.example.test/v1", "spoken"), voiceMode: .automatic)
        let spokenVariant = try routing.save(custom("https://voice.example.test/v1", "short"), voiceMode: .device)
        XCTAssertEqual(routing.profiles.count, 4)
        XCTAssertEqual(try routing.resolve(.voice).configuration.provider, .openAI)
        try routing.select(voice, for: .voice)
        try routing.select(vocab, for: .vocabulary)
        try routing.select(spokenVariant, for: .default)
        let old = try routing.resolve(.vocabulary)
        let edited = try routing.save(custom("https://words.example.test/v2", "dictionary"), voiceMode: .automatic, editing: vocab)

        XCTAssertEqual(edited, vocab)
        XCTAssertEqual(try routing.resolve(.voice).configuration.model, "spoken")
        XCTAssertEqual(try routing.resolve(.vocabulary).configuration.model, "dictionary")
        XCTAssertEqual(try routing.resolve(.default).configuration.model, "short")
        XCTAssertNotEqual(try routing.resolve(.vocabulary), old)
    }

    func testRemovalReturnsOnlyAffectedRolesToDefault() throws {
        var routing = ModelRoutingSelection.restore(catalog: nil, legacySelection: nil)
        let original = try routing.resolve(.default)
        let voice = try routing.save(custom("https://voice.example.test/v1", "spoken"), voiceMode: .device)
        let vocab = try routing.save(custom("https://words.example.test/v1", "dictionary"), voiceMode: .automatic)
        try routing.select(voice, for: .voice)
        try routing.select(vocab, for: .vocabulary)

        XCTAssertEqual(routing.uses(of: voice), [.voice])
        try routing.remove(voice)
        XCTAssertNil(routing.voiceID)
        XCTAssertEqual(try routing.resolve(.voice), original)
        XCTAssertEqual(routing.vocabularyID, vocab)
    }

    func testCorruptionAndMissingReferencesDoNotResolveToAnotherProvider() throws {
        let corrupt = ModelRoutingSelection.restore(catalog: Data("bad".utf8), legacySelection: nil)
        XCTAssertThrowsError(try corrupt.resolve(.voice))
        let invalidLegacy = ModelRoutingSelection.restore(catalog: nil, legacySelection: Data("bad".utf8))
        XCTAssertThrowsError(try invalidLegacy.resolve(.vocabulary))
        let defaultID = UUID(uuidString: "32BB81E4-A91E-41B7-894F-10DC8927B2B3")!
        let missing = Data("""
            {"profiles":[{"id":"\(defaultID)","configuration":{"provider":"openAI","model":"gpt-6-luna","baseURL":"https://api.openai.com/v1"},"voiceMode":"automatic"}],"defaultID":"\(defaultID)","voiceID":"B9888AD9-028C-4851-86A1-80B3FB546108"}
            """.utf8)
        let routing = ModelRoutingSelection.restore(catalog: missing, legacySelection: nil)
        XCTAssertThrowsError(try routing.resolve(.voice))
        XCTAssertEqual(try routing.resolve(.vocabulary).configuration.provider, .openAI)
    }

    func testLegacyConsentBindsExactConfigurationAndTextGrantDoesNotAuthorizeMicrophone() throws {
        let selected = ProviderConfiguration(provider: .openAI)
        var variant = selected
        variant.model = "different-model"
        var grants = ModelConsentGrants.legacy(configuration: selected, acceptedIdentity: nil)
        XCTAssertTrue(grants.allows(selected, nativeAudio: true))
        XCTAssertFalse(grants.allows(variant, nativeAudio: false))

        try grants.accept(variant, nativeAudio: false)
        XCTAssertTrue(grants.allows(variant, nativeAudio: false))
        XCTAssertFalse(grants.allows(variant, nativeAudio: true))
        try grants.withdraw(selected)
        XCTAssertFalse(grants.allows(selected, nativeAudio: true))
        XCTAssertTrue(grants.allows(variant, nativeAudio: false))
    }

    @MainActor func testConcurrentRequestsUseTheirOwnRecipientModelKeyAndConsent() async throws {
        var routing = ModelRoutingSelection.restore(catalog: nil, legacySelection: nil)
        let voice = try routing.save(custom("https://voice.example.test/v1", "spoken"), voiceMode: .device)
        let vocab = try routing.save(custom("https://words.example.test/api", "dictionary"), voiceMode: .automatic)
        try routing.select(voice, for: .voice)
        try routing.select(vocab, for: .vocabulary)
        let voiceRoute = ModelRequestRoute(purpose: .voice, configuration: try routing.resolve(.voice).configuration)
        let vocabRoute = ModelRequestRoute(purpose: .vocabulary, configuration: try routing.resolve(.vocabulary).configuration)
        let policy = ReleaseModelPolicy(source: nil, debug: true)
        var grants = ModelConsentGrants()
        try grants.accept(voiceRoute.configuration, nativeAudio: false)

        func request(_ route: ModelRequestRoute) throws -> URLRequest {
            let body = try ChatCompletion.payload(configuration: route.configuration, instructions: "Fixture", input: "text")
            return try route.request("chat/completions", body: body, policy: policy,
                                     consent: { grants.allows(route.configuration, nativeAudio: false) }) { config in
                switch config.baseURL {
                case "https://voice.example.test/v1": return "synthetic-voice-key"
                case "https://words.example.test/api": return "synthetic-words-key"
                default: XCTFail("Unexpected credential scope"); return ""
                }
            }
        }

        XCTAssertThrowsError(try request(vocabRoute))
        try grants.accept(vocabRoute.configuration, nativeAudio: false)
        let voiceRequest = try request(voiceRoute), vocabRequest = try request(vocabRoute)
        let config = URLSessionConfiguration.ephemeral
        config.protocolClasses = [RoutingFixtureProtocol.self]
        let session = URLSession(configuration: config, delegate: ProviderNoRedirect(), delegateQueue: nil)
        defer { session.invalidateAndCancel() }
        async let voiceReply = session.data(for: voiceRequest)
        async let vocabReply = session.data(for: vocabRequest)
        voiceRoute.invalidate()
        let ((voiceData, _), (vocabData, _)) = try await (voiceReply, vocabReply)

        XCTAssertEqual(String(decoding: voiceData, as: UTF8.self), "https://voice.example.test/v1/chat/completions|Bearer synthetic-voice-key|spoken")
        XCTAssertEqual(String(decoding: vocabData, as: UTF8.self), "https://words.example.test/api/chat/completions|Bearer synthetic-words-key|dictionary")
        XCTAssertThrowsError(try voiceRoute.check(consent: { true })) { XCTAssertTrue($0 is CancellationError) }
        XCTAssertNoThrow(try vocabRoute.check(consent: { true }))
    }

    func testCannotRemoveOnlyRemainingModel() throws {
        var routing = ModelRoutingSelection.restore(catalog: nil, legacySelection: nil)
        let defaultID = try routing.resolve(.default).id
        XCTAssertThrowsError(try routing.remove(defaultID))
        XCTAssertEqual(try routing.resolve(.default).id, defaultID)
    }

    @MainActor func testVocabularyCacheDoesNotReuseResultsAcrossModelsOrLegacyUnscopedEntries() throws {
        let configA = custom("https://words.example.test/v1", "dict-a")
        let configB = custom("https://words.example.test/v1", "dict-b")
        let scopeA = try XCTUnwrap(ModelRequestRoute.cacheScope(for: configA))
        let scopeB = try XCTUnwrap(ModelRequestRoute.cacheScope(for: configB))
        let word = WordState(id: "en/hello", lemma: "hello", meaning: "greeting", form: "hello", example: "Hello there.",
                             bars: 1, understandingCount: 1, independentCount: 0, lastSeen: .distantPast, dueAt: .distantFuture)
        let first = VocabularyRequest(word: word, learningLanguageID: "en", meaningLanguage: "French", modelScope: scopeA)
        let second = VocabularyRequest(word: word, learningLanguageID: "en", meaningLanguage: "French", modelScope: scopeB)
        let legacy = VocabularyRequest(word: word, learningLanguageID: "en", meaningLanguage: "French")
        let definition = VocabularyDefinition(learningDefinition: "A greeting.", meaningDefinition: "Bonjour.")
        var cached = VocabularyCache()
        cached.store(definition, for: first)
        let restored = try VocabularyCache.decode(cached.encoded())

        XCTAssertEqual(restored.value(for: first), definition)
        XCTAssertNil(restored.value(for: second))
        XCTAssertNil(restored.value(for: legacy))
        XCTAssertFalse(try VocabularyBatch(requests: [first]).input.contains(scopeA))
    }

    private func custom(_ endpoint: String, _ model: String) -> ProviderConfiguration {
        var configuration = ProviderConfiguration(provider: .custom)
        configuration.baseURL = endpoint
        configuration.model = model
        return configuration
    }
}

private final class RoutingFixtureProtocol: URLProtocol, @unchecked Sendable {
    override class func canInit(with request: URLRequest) -> Bool { true }
    override class func canonicalRequest(for request: URLRequest) -> URLRequest { request }
    override func startLoading() {
        var body = request.httpBody ?? Data()
        if let stream = request.httpBodyStream {
            stream.open()
            defer { stream.close() }
            var buffer = [UInt8](repeating: 0, count: 2048)
            while true {
                let count = stream.read(&buffer, maxLength: buffer.count)
                guard count > 0 else { break }
                body.append(contentsOf: buffer.prefix(count))
            }
        }
        let json = (try? JSONSerialization.jsonObject(with: body)) as? [String: Any]
        let result = [request.url?.absoluteString, request.value(forHTTPHeaderField: "Authorization"), json?["model"] as? String]
            .map { $0 ?? "" }.joined(separator: "|")
        let response = HTTPURLResponse(url: request.url!, statusCode: 200, httpVersion: nil, headerFields: nil)!
        client?.urlProtocol(self, didReceive: response, cacheStoragePolicy: .notAllowed)
        client?.urlProtocol(self, didLoad: Data(result.utf8))
        client?.urlProtocolDidFinishLoading(self)
    }
    override func stopLoading() {}
}
