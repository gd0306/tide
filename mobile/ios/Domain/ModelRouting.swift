import Foundation
import CryptoKit
#if canImport(FoundationNetworking)
import FoundationNetworking
#endif

public enum ModelPurpose: String, CaseIterable, Sendable {
    case `default`, voice, vocabulary
}

public enum ModelVoiceMode: String, Codable, CaseIterable, Sendable {
    case automatic, device
}

public struct SavedModelProfile: Codable, Equatable, Identifiable, Sendable {
    public let id: UUID
    public let configuration: ProviderConfiguration
    public let voiceMode: ModelVoiceMode

    private enum CodingKeys: String, CodingKey { case id, configuration, voiceMode }

    init(id: UUID = UUID(), configuration: ProviderConfiguration, voiceMode: ModelVoiceMode = .automatic) {
        self.id = id
        self.configuration = configuration
        self.voiceMode = voiceMode
    }

    public init(from decoder: any Decoder) throws {
        let stored = try decoder.container(keyedBy: CodingKeys.self)
        id = try stored.decode(UUID.self, forKey: .id)
        configuration = try stored.decode(ProviderConfiguration.self, forKey: .configuration)
        voiceMode = try stored.decodeIfPresent(ModelVoiceMode.self, forKey: .voiceMode) ?? .automatic
    }
}

/// Devices save their model list independently of the user's learning archive.
public struct ModelRoutingSelection: Codable, Equatable, Sendable {
    public private(set) var profiles: [SavedModelProfile]
    public private(set) var defaultID: UUID?
    public private(set) var voiceID: UUID?
    public private(set) var vocabularyID: UUID?

    public static func restore(catalog: Data?, legacySelection: Data?,
                               previouslyConfigured: [ProviderConfiguration] = []) -> Self {
        if let catalog {
            guard let value = try? JSONDecoder().decode(Self.self, from: catalog),
                  Set(value.profiles.map(\.id)).count == value.profiles.count else { return Self(profiles: []) }
            return value
        }
        let selected = SavedModelProfile(configuration: ProviderConfiguration.restoreSelection(from: legacySelection))
        var migrated = Self(profiles: [selected], defaultID: selected.id)
        for previous in previouslyConfigured {
            guard let value = try? previous.validated(), !migrated.profiles.contains(where: { $0.configuration == value }) else { continue }
            migrated.profiles.append(SavedModelProfile(configuration: value))
        }
        return migrated
    }

    public func selectedID(for purpose: ModelPurpose) -> UUID? {
        switch purpose {
        case .default: defaultID
        case .voice: voiceID
        case .vocabulary: vocabularyID
        }
    }

    public func resolve(_ purpose: ModelPurpose) throws -> SavedModelProfile {
        guard let id = selectedID(for: purpose) ?? defaultID,
              let profile = profiles.first(where: { $0.id == id }) else { throw ModelRoutingError.unavailable }
        let value = try profile.configuration.validated()
        return SavedModelProfile(id: id, configuration: value, voiceMode: profile.voiceMode)
    }

    public mutating func select(_ id: UUID?, for purpose: ModelPurpose) throws {
        if let id {
            guard let profile = profiles.first(where: { $0.id == id }) else { throw ModelRoutingError.unavailable }
            _ = try profile.configuration.validated()
        }
        switch purpose {
        case .default:
            guard let id else { throw ModelRoutingError.unavailable }
            defaultID = id
        case .voice: voiceID = id
        case .vocabulary: vocabularyID = id
        }
    }

    @discardableResult public mutating func save(_ configuration: ProviderConfiguration, voiceMode: ModelVoiceMode,
                                                  editing id: UUID? = nil) throws -> UUID {
        let value = try configuration.validated()
        if let id {
            guard let index = profiles.firstIndex(where: { $0.id == id }) else { throw ModelRoutingError.unavailable }
            profiles[index] = SavedModelProfile(id: id, configuration: value, voiceMode: voiceMode)
            return id
        }
        let profile = SavedModelProfile(configuration: value, voiceMode: voiceMode)
        profiles.append(profile)
        if defaultID == nil { defaultID = profile.id }
        return profile.id
    }

    public func uses(of id: UUID) -> Set<ModelPurpose> {
        Set(ModelPurpose.allCases.filter { (selectedID(for: $0) ?? defaultID) == id })
    }

    public mutating func remove(_ id: UUID) throws {
        guard profiles.count > 1 else { throw ModelRoutingError.lastProfile }
        guard let index = profiles.firstIndex(where: { $0.id == id }) else { throw ModelRoutingError.unavailable }
        profiles.remove(at: index)
        if defaultID == id { defaultID = profiles.first(where: { (try? $0.configuration.validated()) != nil })?.id }
        if voiceID == id { voiceID = nil }
        if vocabularyID == id { vocabularyID = nil }
    }

    public func configuration(matching identity: String) -> ProviderConfiguration? {
        profiles.map(\.configuration).first { (try? ProviderConsent.identity(for: $0)) == identity }
    }
}

public enum ModelRoutingError: LocalizedError {
    case unavailable, consentRequired, lastProfile
    public var errorDescription: String? {
        switch self {
        case .unavailable: "The selected model is unavailable. Choose a saved model in Settings."
        case .consentRequired: "Allow AI processing for this model before sending text or audio."
        case .lastProfile: "Add another model before removing this one."
        }
    }
}

public struct ModelConsentGrants: Codable, Sendable {
    private var text: Set<String> = []
    private var audio: Set<String> = []
    public var hosted = false
    public init() {}
    public var any: Bool { hosted || !text.isEmpty }

    /// Prior personal-key consent named the saved model (or legacy OpenAI) and described its voice path.
    public static func legacy(configuration: ProviderConfiguration, acceptedIdentity: String?) -> Self {
        var grants = Self()
        if ProviderConsent.isAllowed(configuration: configuration, version: 1, requiredVersion: 1,
                                     acceptedIdentity: acceptedIdentity) {
            try? grants.accept(configuration, nativeAudio: true)
        }
        return grants
    }

    public func allows(_ configuration: ProviderConfiguration, nativeAudio: Bool) -> Bool {
        guard let identity = try? ProviderConsent.identity(for: configuration) else { return false }
        return text.contains(identity) && (!nativeAudio || audio.contains(identity))
    }

    public mutating func accept(_ configuration: ProviderConfiguration, nativeAudio: Bool) throws {
        let identity = try ProviderConsent.identity(for: configuration)
        text.insert(identity)
        if nativeAudio { audio.insert(identity) }
    }

    public mutating func withdraw(_ configuration: ProviderConfiguration) throws {
        let identity = try ProviderConsent.identity(for: configuration)
        text.remove(identity)
        audio.remove(identity)
    }
}

/// The request configuration and purpose are immutable, including while awaiting a provider.
@MainActor public final class ModelRequestRoute {
    public let purpose: ModelPurpose
    public let configuration: ProviderConfiguration
    public private(set) var isCurrent = true

    public init(purpose: ModelPurpose, configuration: ProviderConfiguration) {
        self.purpose = purpose
        self.configuration = configuration
    }

    public func invalidate() { isCurrent = false }

    public func check(consent: () -> Bool) throws {
        try Task.checkCancellation()
        guard isCurrent else { throw CancellationError() }
        guard consent() else { throw ModelRoutingError.consentRequired }
    }

    public func request(_ path: String, body: [String: Any], policy: ReleaseModelPolicy, stream: Bool = false,
                        consent: () -> Bool, credential: (ProviderConfiguration) throws -> String) throws -> URLRequest {
        try check(consent: consent)
        let validated = try policy.requireChat(configuration)
        return try policy.request(path, body: body, configuration: validated, stream: stream) { try credential(validated) }
    }

    public static func cacheScope(for configuration: ProviderConfiguration) -> String? {
        guard let identity = try? ProviderConsent.identity(for: configuration) else { return nil }
        return SHA256.hash(data: Data(identity.utf8)).map { String(format: "%02x", $0) }.joined()
    }
}
