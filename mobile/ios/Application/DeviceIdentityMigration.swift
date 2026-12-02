#if DEBUG
import Foundation
import LocalAuthentication
import Security
import TideEnglishCore

/// Temporary, explicitly invoked bridge. Never removes or replaces a Keychain item.
@MainActor enum DeviceIdentityMigration {
    private struct Report: Encodable {
        var status = "running"
        var copied = 0
        var unchanged = 0
        var verified = 0
        var skippedUnrelated = 0
        var requiredRolesReady = false
        var osStatus: OSStatus?
    }

    private struct Failure: Error {
        let status: String
        var osStatus: OSStatus?
    }

    private struct Item {
        let service: String
        let account: String
        let accessible: String
        let accessControl: SecAccessControl?
    }

    static func run() {
        let destination = URL.documentsDirectory.appendingPathComponent("device-identity-migration.json")
        var report = Report()
        func writeReport() -> Bool {
            do {
                try JSONEncoder().encode(report).write(to: destination, options: [.atomic, .completeFileProtection])
                return true
            } catch { return false }
        }
        // Do not mutate the Keychain if even a sanitized report cannot be recorded.
        guard writeReport() else { return }
        do {
            let environment = ProcessInfo.processInfo.environment
            guard let source = environment["TIDE_IDENTITY_SOURCE_GROUP"],
                  let target = environment["TIDE_IDENTITY_TARGET_GROUP"],
                  let bundleID = Bundle.main.bundleIdentifier,
                  validGroup(source), validGroup(target), source != target,
                  source.split(separator: ".").first == target.split(separator: ".").first,
                  target == String(target.prefix(while: { $0 != "." })) + "." + bundleID else {
                throw Failure(status: "invalidConfiguration")
            }

            let catalog = ModelSettings.loadCatalog()
            let catalogServices = Set(catalog.profiles.compactMap { try? $0.configuration.credentialService() })
            let requiredServices = try Set([ModelPurpose.voice, .vocabulary].map { purpose in
                guard let profile = try? catalog.resolve(purpose),
                      let service = try? profile.configuration.credentialService() else {
                    throw Failure(status: "requiredRolesUnavailable")
                }
                return service
            })
            // Inspect metadata for every item before requesting any secret bytes.
            let inventory = try sourceItems(group: source, catalogServices: catalogServices)
            let items = inventory.items
            report.skippedUnrelated = inventory.skipped
            let sourceOwnerServices = Set(items.filter { $0.account == "owner" }.map(\.service))
            guard requiredServices.isSubset(of: sourceOwnerServices) else {
                throw Failure(status: "requiredRolesUnavailable")
            }
            var verifiedOwnerServices = Set<String>()
            for item in items {
                guard let sourceData = try read(itemQuery(service: item.service, account: item.account, group: source)) else {
                    throw Failure(status: "sourceItemMissing")
                }
                if item.account == "owner", requiredServices.contains(item.service), sourceData.isEmpty {
                    throw Failure(status: "requiredRolesUnavailable")
                }
                let query = itemQuery(service: item.service, account: item.account, group: target)
                if let existing = try read(query) {
                    guard existing == sourceData else { throw Failure(status: "conflict") }
                    report.unchanged += 1
                } else {
                    var insertion = query
                    insertion[kSecValueData as String] = sourceData
                    if let accessControl = item.accessControl {
                        insertion[kSecAttrAccessControl as String] = accessControl
                    } else {
                        insertion[kSecAttrAccessible as String] = item.accessible
                    }
                    let status = SecItemAdd(insertion as CFDictionary, nil)
                    guard status == errSecSuccess else { throw Failure(status: "copyFailed", osStatus: status) }
                    report.copied += 1
                }
                guard try read(query) == sourceData else { throw Failure(status: "verificationFailed") }
                try verifyProtection(query, matches: item)
                report.verified += 1
                if item.account == "owner" { verifiedOwnerServices.insert(item.service) }
            }
            guard requiredServices.isSubset(of: verifiedOwnerServices) else {
                throw Failure(status: "requiredRolesUnavailable")
            }
            report.requiredRolesReady = true
            report.status = "complete"
        } catch let failure as Failure {
            report.status = failure.status
            report.osStatus = failure.osStatus
        } catch {
            report.status = "failed"
        }
        _ = writeReport()
    }

    private static func validGroup(_ group: String) -> Bool {
        !group.isEmpty && group.utf8.count <= 255 &&
        group.utf8.allSatisfy {
            (48...57).contains($0) || (65...90).contains($0) || (97...122).contains($0) || $0 == 45 || $0 == 46
        } && group.split(separator: ".", omittingEmptySubsequences: false).count >= 2 &&
        group.split(separator: ".", omittingEmptySubsequences: false).allSatisfy { !$0.isEmpty }
    }

    private static func recognizedService(_ service: String) -> Bool {
        ["openai", "deepseek", "glm", "gemini"].contains { service == "no.william.tideenglish." + $0 } ||
        service.hasPrefix("no.william.tideenglish.custom.") ||
        ["cn.gd306.tideenglish.ios.guest", "cn.gd306.tideenglish.managed-account",
         "cn.gd306.tideenglish.hosted-close"].contains(service) ||
        service.hasPrefix("cn.gd306.tideenglish.ios.email-account.v1.")
    }

    private static func allowedItem(service: String, account: String, catalogServices: Set<String>) -> Bool {
        let providerPrefix = "no.william.tideenglish."
        if ["openai", "deepseek", "glm", "gemini"].contains(where: { service == providerPrefix + $0 }) {
            return account == "owner"
        }
        let customPrefix = providerPrefix + "custom."
        if service.hasPrefix(customPrefix) {
            return account == "owner" && lowerHexDigest(String(service.dropFirst(customPrefix.count))) &&
                catalogServices.contains(service)
        }
        if service == "cn.gd306.tideenglish.ios.guest" { return account == "installation" }
        if ["cn.gd306.tideenglish.managed-account", "cn.gd306.tideenglish.hosted-close"].contains(service) {
            guard let digest = Data(base64Encoded: account), digest.count == 32 else { return false }
            return digest.base64EncodedString() == account
        }
        let emailPrefix = "cn.gd306.tideenglish.ios.email-account.v1."
        return service.hasPrefix(emailPrefix) && account == "session" &&
            lowerHexDigest(String(service.dropFirst(emailPrefix.count)))
    }

    private static func lowerHexDigest(_ value: String) -> Bool {
        value.utf8.count == 64 && value.utf8.allSatisfy { (48...57).contains($0) || (97...102).contains($0) }
    }

    private static func itemQuery(service: String, account: String, group: String) -> [String: Any] {
        let context = LAContext()
        context.interactionNotAllowed = true
        return [kSecClass as String: kSecClassGenericPassword,
                kSecAttrAccessGroup as String: group,
                kSecAttrService as String: service,
                kSecAttrAccount as String: account,
                kSecAttrSynchronizable as String: false,
                kSecUseAuthenticationContext as String: context]
    }

    private static func read(_ query: [String: Any]) throws -> Data? {
        var query = query
        query[kSecReturnData as String] = true
        query[kSecMatchLimit as String] = kSecMatchLimitOne
        var result: CFTypeRef?
        let status = SecItemCopyMatching(query as CFDictionary, &result)
        if status == errSecItemNotFound { return nil }
        guard status == errSecSuccess else { throw Failure(status: "readFailed", osStatus: status) }
        guard let data = result as? Data else { throw Failure(status: "invalidItem") }
        return data
    }

    /// Preserve the exact system policy instead of rebuilding it from accessibility alone.
    private static func protection(_ attributes: [String: Any]) throws -> SecAccessControl? {
        guard let value = attributes[kSecAttrAccessControl as String] else { return nil }
        guard CFGetTypeID(value as CFTypeRef) == SecAccessControlGetTypeID() else {
            throw Failure(status: "invalidProtection")
        }
        return (value as! SecAccessControl)
    }

    private static func verifyProtection(_ query: [String: Any], matches item: Item) throws {
        var query = query
        query[kSecReturnAttributes as String] = true
        query[kSecMatchLimit as String] = kSecMatchLimitOne
        var result: CFTypeRef?
        let status = SecItemCopyMatching(query as CFDictionary, &result)
        guard status == errSecSuccess else { throw Failure(status: "protectionReadFailed", osStatus: status) }
        guard let attributes = result as? [String: Any],
              attributes[kSecAttrAccessible as String] as? String == item.accessible else {
            throw Failure(status: "protectionMismatch")
        }
        let actual = try protection(attributes)
        switch (item.accessControl, actual) {
        case (nil, nil): break
        case let (expected?, actual?) where CFEqual(expected, actual): break
        default: throw Failure(status: "protectionMismatch")
        }
    }

    private static func sourceItems(group: String, catalogServices: Set<String>) throws -> (items: [Item], skipped: Int) {
        let context = LAContext()
        context.interactionNotAllowed = true
        let query: [String: Any] = [
            kSecClass as String: kSecClassGenericPassword,
            kSecAttrAccessGroup as String: group,
            kSecAttrSynchronizable as String: false,
            kSecUseAuthenticationContext as String: context,
            kSecReturnAttributes as String: true,
            kSecMatchLimit as String: kSecMatchLimitAll
        ]
        var result: CFTypeRef?
        let status = SecItemCopyMatching(query as CFDictionary, &result)
        if status == errSecItemNotFound { return ([], 0) }
        guard status == errSecSuccess else { throw Failure(status: "enumerationFailed", osStatus: status) }
        guard let attributes = result as? [[String: Any]] else { throw Failure(status: "invalidMetadataResult") }
        var skipped = 0
        let items: [Item] = try attributes.compactMap { value in
            guard let itemGroup = value[kSecAttrAccessGroup as String] as? String, itemGroup == group,
                  let service = value[kSecAttrService as String] as? String,
                  let account = value[kSecAttrAccount as String] as? String,
                  let accessible = value[kSecAttrAccessible as String] as? String else { throw Failure(status: "incompleteMetadata") }
            // Unrelated historical services are never read or copied.
            guard recognizedService(service) else {
                skipped += 1
                return nil
            }
            let accessControl = try protection(value)
            guard allowedItem(service: service, account: account, catalogServices: catalogServices) else {
                let category: String
                if service.hasPrefix("no.william.tideenglish.custom.") {
                    category = catalogServices.contains(service) ? "customContractMismatch" : "customOutsideCatalog"
                } else if service.hasPrefix("no.william.tideenglish.") {
                    category = "providerContractMismatch"
                } else if service.hasPrefix("cn.gd306.tideenglish.") {
                    category = "accountContractMismatch"
                } else { category = "unrecognizedService" }
                throw Failure(status: category)
            }
            return Item(service: service, account: account, accessible: accessible, accessControl: accessControl)
        }
        return (items, skipped)
    }
}
#endif
