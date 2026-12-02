import SwiftUI
import TideEnglishCore

struct ModelProviderSettingsView: View {
    let coordinator: ConversationCoordinator
    @Environment(\.dismiss) private var dismiss
    @State private var configuration: ProviderConfiguration
    @State private var profileID: UUID?
    @State private var voiceMode: ModelVoiceMode
    @State private var removingProfile = false
    @State private var drafts: [ModelProvider: ProviderConfiguration] = [:]
    @State private var key = ""
    @State private var hasSavedKey = false
    @State private var message: String?
    @State private var removingKey = false

    init(coordinator: ConversationCoordinator) {
        self.coordinator = coordinator
        let focus = coordinator.modelEditorFocus ?? .default
        let id = coordinator.modelCatalog.selectedID(for: focus) ?? coordinator.modelCatalog.defaultID
        let profile = coordinator.modelCatalog.profiles.first { $0.id == id }
        _configuration = State(initialValue: profile?.configuration ?? ProviderConfiguration(provider: .openAI))
        _profileID = State(initialValue: profile?.id)
        _voiceMode = State(initialValue: profile?.voiceMode ?? .automatic)
    }

    private let policy = PublicInformation.modelPolicy

    var body: some View {
        Form {
            Section {
                if policy.restricted {
                    if policy.chatChoices.isEmpty {
                        Text(UI("No models are available in this release."))
                    } else if !policy.chatChoices.contains(coordinator.modelConfiguration) {
                        Text(UI("Your saved model is unavailable in this release. Choose an available model to update it."))
                    }
                    Menu {
                        ForEach(Array(policy.chatChoices.enumerated()), id: \.offset) { _, choice in
                            Button(choiceLabel(choice)) {
                                configuration = choice
                                key = ""
                                message = nil
                                refreshSavedStatus()
                            }
                        }
                    } label: {
                        LabeledContent(UI("Chat model"), value: policy.chatChoices.contains(configuration) ?
                            choiceLabel(configuration) : UI("Select model"))
                    }
                    .disabled(policy.chatChoices.isEmpty || coordinator.isRunning)
                    .accessibilityIdentifier("model-provider-picker")
                } else {
                    Picker(UI("Provider"), selection: Binding(get: { configuration.provider }, set: selectProvider)) {
                        ForEach(ModelProvider.allCases, id: \.self) { provider in
                            Text(UI(provider.displayName)).tag(provider)
                        }
                    }
                    .pickerStyle(.menu)
                    .disabled(coordinator.isRunning)
                    .accessibilityIdentifier("model-provider-picker")
                    TextField(UI("Chat model"), text: $configuration.model)
                        .textInputAutocapitalization(.never).autocorrectionDisabled()
                        .disabled(coordinator.isRunning)
                        .accessibilityIdentifier("model-chat-model")
                    if configuration.provider == .custom {
                        TextField(UI("HTTPS API base URL"), text: Binding(
                            get: { configuration.baseURL },
                            set: { value in
                                guard value != configuration.baseURL else { return }
                                configuration.baseURL = value
                                key = ""
                                message = nil
                                refreshSavedStatus()
                            }
                        ))
                        .textInputAutocapitalization(.never).autocorrectionDisabled()
                        .textContentType(.URL).keyboardType(.URL)
                        .disabled(coordinator.isRunning)
                        .accessibilityIdentifier("model-base-url")
                    }
                }
            } header: { Text(UI("Chat model")) } footer: {
                Text(UI("Custom endpoints must use HTTPS and support OpenAI-compatible chat completions."))
            }

            Section {
                LabeledContent(UI("API key"), value: UI(hasSavedKey ? "Saved on this iPhone" : "No key saved"))
                    .accessibilityIdentifier("model-key-status")
                SecureField(UI(hasSavedKey ? "Replacement key" : "New key"), text: $key)
                    .textInputAutocapitalization(.never).autocorrectionDisabled()
                    .privacySensitive()
                    .disabled(coordinator.isRunning)
                    .accessibilityIdentifier("api-key")
                if hasSavedKey {
                    Button(UI("Remove key"), role: .destructive) { removingKey = true }
                        .disabled(coordinator.isRunning)
                }
                if let failure = coordinator.personalKeyFailure,
                   configuration == coordinator.voiceConfiguration {
                    Text(UI(failureMessage(failure)))
                        .foregroundStyle(TideEnglishColor.secondary)
                    if hostedAvailable && coordinator.conversationProvider == .personalKey {
                        Button(UI("Use Tide minutes")) {
                            key = ""
                            dismiss()
                            coordinator.requestHostedSwitch = true
                        }
                    }
                }
            } footer: {
                Text(UI("Your key stays in this iPhone’s Keychain and is sent only to the selected provider. \(configuration.provider == .gemini ? "Google bills your Gemini account" : "\(configuration.provider.displayName) bills your account") for usage. Each provider and custom endpoint keeps its own key."))
            }

            Section(UI("Voice")) {
                Picker(UI("Voice mode"), selection: $voiceMode) {
                    Text(UI("Automatic")).tag(ModelVoiceMode.automatic)
                    Text(UI("Device recognition and reading")).tag(ModelVoiceMode.device)
                }.pickerStyle(.menu).disabled(coordinator.isRunning).accessibilityIdentifier("model-voice-mode")
                Text(UI(voiceDescription))
                    .accessibilityIdentifier("model-voice-description")
                Text(UI("Saving a key stores the credential on this iPhone. Start a conversation to use voice, or check a sentence to use the text model."))
                    .font(.footnote).foregroundStyle(TideEnglishColor.secondary)
                if voiceMode == .automatic && [.openAI, .glm, .gemini].contains(configuration.provider) && policy.permitsNative(configuration) {
                    Text(UI("The voice model is separate from the chat model above."))
                        .font(.footnote).foregroundStyle(TideEnglishColor.secondary)
                }
                if configuration.provider == .gemini {
                    Text(UI("Gemini Live connections may stop after about 10 minutes. If a connection drops, Tide tries to continue from your saved conversation."))
                        .font(.footnote).foregroundStyle(TideEnglishColor.secondary)
                    Text(UI("Live learning-plan updates apply at your next conversation."))
                        .font(.footnote).foregroundStyle(TideEnglishColor.secondary)
                    Text(UI("Current news search is unavailable with Gemini in \(AppBrand.name)."))
                        .font(.footnote).foregroundStyle(TideEnglishColor.secondary)
                }
            }

            if let message {
                Section { Text(UI(message)).foregroundStyle(TideEnglishColor.secondary) }
            }

            Section {
                Button(UI("Save model settings")) { save() }
                    .disabled(coordinator.isRunning || (policy.restricted && !policy.chatChoices.contains(configuration)))
                    .accessibilityIdentifier("model-save")
                if let console = consoleURL {
                    Link(UI(configuration.provider == .gemini ? "Google AI Studio" : "\(configuration.provider.displayName) console"), destination: console)
                }
            } footer: {
                Text(UI(coordinator.isRunning ? "End this conversation before changing model settings." : "Each model asks for AI processing permission before first use."))
            }

            Section(UI("Saved models")) {
                Menu {
                    ForEach(coordinator.modelCatalog.profiles) { profile in
                        Button {
                            loadProfile(profile)
                        } label: {
                            if profileID == profile.id { Label(choiceLabel(profile.configuration), systemImage: "checkmark") }
                            else { Text(choiceLabel(profile.configuration)) }
                        }
                    }
                    Button(UI("Add model"), systemImage: "plus") { newProfile() }
                        .accessibilityIdentifier("model-add-profile")
                } label: {
                    LabeledContent(UI("Editing model"), value: profileID == nil ? UI("New model") : choiceLabel(configuration))
                }.disabled(coordinator.isRunning).accessibilityIdentifier("model-saved-profiles")
                if let profileID {
                    if coordinator.modelCatalog.defaultID == profileID {
                        Text(UI("Current model")).foregroundStyle(TideEnglishColor.secondary)
                    } else {
                        Button(UI("Use as current model")) { useAsCurrent(profileID) }
                            .disabled(coordinator.isRunning).accessibilityIdentifier("model-set-default")
                    }
                    if coordinator.modelCatalog.profiles.count > 1 {
                        Button(UI("Remove model"), role: .destructive) { removingProfile = true }
                            .disabled(coordinator.isRunning).accessibilityIdentifier("model-remove-profile")
                    } else {
                        Text(UI("Add another model before removing this one.")).font(.footnote).foregroundStyle(TideEnglishColor.secondary)
                    }
                }
            }
        }
        .scrollContentBackground(.hidden).background(TideEnglishColor.cream)
        .navigationTitle(UI("Model provider")).navigationBarTitleDisplayMode(.inline)
        .toolbar { ToolbarItem(placement: .confirmationAction) { Button(UI("Done")) { key = ""; dismiss() } } }
        .onAppear { coordinator.modelEditorFocus = nil; refreshSavedStatus() }
        .onDisappear { key = "" }
        .confirmationDialog(UI("Remove the saved key?"), isPresented: $removingKey, titleVisibility: .visible) {
            Button(UI("Remove key"), role: .destructive) { removeKey() }
        } message: {
            Text(UI("Every saved model that uses this key will need a new key before sending requests."))
        }
        .confirmationDialog(UI("Remove this model?"), isPresented: $removingProfile, titleVisibility: .visible) {
            Button(UI("Remove model"), role: .destructive) { removeProfile() }
        } message: {
            VStack(alignment: .leading) {
                if let profileID {
                    let uses = coordinator.modelCatalog.uses(of: profileID)
                    if uses.contains(.default) { Text(UI("Another saved model becomes the current model.")) }
                    if uses.contains(.voice) { Text(UI("Voice call model will follow the current model.")) }
                    if uses.contains(.vocabulary) { Text(UI("Vocabulary meaning model will follow the current model.")) }
                }
                Text(UI("The API key stays saved."))
            }
        }
    }

    private func choiceLabel(_ value: ProviderConfiguration) -> String { modelChoiceLabel(value) }

    private func newProfile() {
        profileID = nil
        voiceMode = .automatic
        drafts = [:]
        configuration = policy.chatChoices.first ?? ProviderConfiguration(provider: configuration.provider)
        clearDraftKey()
    }

    private func loadProfile(_ profile: SavedModelProfile) {
        profileID = profile.id
        voiceMode = profile.voiceMode
        configuration = profile.configuration
        drafts = [:]
        clearDraftKey()
    }

    private func clearDraftKey() {
        key = ""
        message = nil
        refreshSavedStatus()
    }

    private func useAsCurrent(_ id: UUID) {
        do {
            try coordinator.selectModel(id, for: .default)
            message = "Current model updated."
        } catch { message = error.localizedDescription }
    }

    private func removeProfile() {
        guard let profileID else { return }
        do {
            try coordinator.removeModel(profileID)
            if let current = try? coordinator.modelCatalog.resolve(.default) { loadProfile(current) }
            else { newProfile() }
        } catch { message = error.localizedDescription }
    }

    private var isPreview: Bool {
        #if DEBUG && targetEnvironment(simulator)
        ProcessInfo.processInfo.arguments.contains("--preview")
        #else
        false
        #endif
    }

    private var hostedAvailable: Bool {
        if isPreview {
            return !ProcessInfo.processInfo.arguments.contains("--preview-personal") &&
                !ProcessInfo.processInfo.arguments.contains(where: { $0.hasPrefix("--preview-provider=") })
        }
        return ManagedAccountConfiguration.load() != nil
    }

    private var voiceDescription: String {
        if voiceMode == .device {
            return "Device recognition sends text to the chat model above and reads its replies aloud."
        }
        if policy.restricted && !policy.permitsNative(configuration) {
            return "Native realtime voice is unavailable for this model in this release. The device reads the selected chat model’s replies."
        }
        return switch configuration.provider {
        case .openAI: "Native live voice uses gpt-live-1."
        case .glm: "GLM native realtime voice selects its model on the provider’s server. If realtime access is unavailable, voice uses on-device recognition and system reading."
        case .gemini: "Gemini native live voice uses gemini-3.8-live. If realtime access is unavailable, voice uses on-device recognition and system reading."
        case .deepSeek, .custom: "Turn-based voice uses on-device recognition and system reading."
        }
    }

    private var consoleURL: URL? {
        switch configuration.provider {
        case .openAI: URL(string: "https://platform.openai.com/api-keys")
        case .deepSeek: URL(string: "https://platform.deepseek.com/")
        case .glm: URL(string: "https://open.bigmodel.cn/")
        case .gemini: URL(string: "https://aistudio.google.com/api-keys")
        case .custom: nil
        }
    }

    private func failureMessage(_ failure: ProviderFailure) -> String {
        let name = configuration.provider.displayName
        let detail: String = switch failure.kind {
        case .authentication: "Your \(name) key wasn’t accepted. Check or replace it here."
        case .modelAccess: "This key may not have access to the selected \(name) model. Check its console."
        case .creditExhausted: configuration.provider == .gemini && failure.status == 402
            ? "Gemini returned HTTP 402: prepaid credits are unavailable. Check this key’s project and billing balance in Google AI Studio before starting again."
            : "\(name) credits are used up. Check its console before starting again."
        case .spendLimit, .usageLimit, .quota: "\(name) billing or usage limits need attention. Check its console."
        case .rateLimit: "\(name) is limiting requests. Wait briefly and check its console if this continues."
        case .unavailable: "\(name) is temporarily unavailable. Please try again shortly."
        case .invalidRequest: "\(name) could not accept this request. Check the model and endpoint."
        case .unknown: "\(name) could not complete this request. Please try again later."
        }
        return failure.reference.map { detail + "\n\nReference: " + $0 } ?? detail
    }

    private func selectProvider(_ provider: ModelProvider) {
        guard !coordinator.isRunning, provider != configuration.provider else { return }
        drafts[configuration.provider] = configuration
        configuration = drafts[provider] ?? (isPreview ? ProviderConfiguration(provider: provider) : ModelSettings.configuration(for: provider))
        key = ""
        message = nil
        refreshSavedStatus()
    }

    private func refreshSavedStatus() {
        guard let value = try? configuration.validated() else { hasSavedKey = false; return }
        hasSavedKey = coordinator.hasModelKey(value)
    }

    private func save() {
        guard !coordinator.isRunning else { message = "End this conversation before changing model settings."; return }
        defer { key = "" }
        do {
            let value = try policy.requireChat(configuration)
            let replacement = key.isEmpty ? nil : try ProviderConfiguration.validatedCredential(key)
            if let replacement, !isPreview { try CredentialStore.save(replacement, configuration: value) }
            profileID = try coordinator.saveModel(value, voiceMode: voiceMode, editing: profileID)
            if replacement != nil && value == coordinator.voiceConfiguration { coordinator.selectConversationProvider(.personalKey) }
            configuration = value
            drafts[value.provider] = value
            if replacement != nil { coordinator.modelKeySaved(true, for: value) }
            refreshSavedStatus()
            message = replacement == nil ? "Model settings saved." : "Key saved on this iPhone. It will be checked when you start a conversation."
        } catch {
            message = error.localizedDescription
        }
    }

    private func removeKey() {
        guard !coordinator.isRunning else { return }
        do {
            let value = try configuration.validated()
            if !isPreview { try CredentialStore.delete(configuration: value) }
            key = ""
            coordinator.modelKeySaved(false, for: value)
            refreshSavedStatus()
            message = "Key removed. Add a key before talking with \(value.provider.displayName)."
        } catch { message = error.localizedDescription }
    }
}

@MainActor func modelChoiceLabel(_ value: ProviderConfiguration) -> String {
    let model = value.model.isEmpty ? UI("Select model") : value.model
    return UI(value.provider.displayName) + " · " + model + (value.provider == .custom && !value.baseURL.isEmpty ? " · " + value.baseURL : "")
}
