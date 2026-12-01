import Foundation
import TideEnglishCore

/// Device-only settings, deliberately outside the learning archive and exports.
enum ModelSettings {
    private static let selectedKey = "tideenglish.model-provider.configuration.v1"
    private static let catalogKey = "tideenglish.model-catalog.v1"
    private static let consentKey = "tideenglish.ai-recipient-consents.v1"
    private static let legacyConsentKey = "tideenglish.ai-provider-consent.v1"

    static func loadCatalog() -> ModelRoutingSelection {
        let defaults = UserDefaults.standard
        let legacy = defaults.object(forKey: selectedKey).map { $0 as? Data ?? Data() }
        let stored = defaults.object(forKey: catalogKey).map { $0 as? Data ?? Data() }
        let previous = ModelProvider.allCases.compactMap { provider -> ProviderConfiguration? in
            guard let data = defaults.data(forKey: selectedKey + "." + provider.rawValue) else { return nil }
            return try? JSONDecoder().decode(ProviderConfiguration.self, from: data)
        }
        let catalog = ModelRoutingSelection.restore(catalog: stored, legacySelection: legacy, previouslyConfigured: previous)
        if stored == nil { try? save(catalog) }
        return catalog
    }

    static func load() -> ProviderConfiguration {
        (try? loadCatalog().resolve(.default).configuration) ?? ProviderConfiguration(provider: .custom)
    }

    static func configuration(for provider: ModelProvider) -> ProviderConfiguration {
        let catalog = loadCatalog()
        if let selected = try? catalog.resolve(.default).configuration, selected.provider == provider { return selected }
        return catalog.profiles.reversed().first(where: { $0.configuration.provider == provider })?.configuration
            ?? ProviderConfiguration(provider: provider)
    }

    static func save(_ catalog: ModelRoutingSelection) throws {
        UserDefaults.standard.set(try JSONEncoder().encode(catalog), forKey: catalogKey)
    }

    static func loadConsents(legacyVersion: Int?) -> ModelConsentGrants {
        let defaults = UserDefaults.standard
        if let stored = defaults.object(forKey: consentKey) {
            guard let data = stored as? Data else { return ModelConsentGrants() }
            return (try? JSONDecoder().decode(ModelConsentGrants.self, from: data)) ?? ModelConsentGrants()
        }
        guard legacyVersion == AIProcessingConsent.version else { return ModelConsentGrants() }
        let legacy = defaults.object(forKey: selectedKey).map { $0 as? Data ?? Data() }
        let accepted = defaults.object(forKey: legacyConsentKey).map { $0 as? String ?? "revoked" }
        var grants = ModelConsentGrants.legacy(configuration: ProviderConfiguration.restoreSelection(from: legacy),
                                               acceptedIdentity: accepted)
        // Onboarding named both Tide's hosted route and the direct OpenAI route.
        grants.hosted = accepted == nil
        saveConsents(grants)
        return grants
    }

    static func saveConsents(_ grants: ModelConsentGrants) {
        if let data = try? JSONEncoder().encode(grants) {
            UserDefaults.standard.set(data, forKey: consentKey)
        }
    }
}
