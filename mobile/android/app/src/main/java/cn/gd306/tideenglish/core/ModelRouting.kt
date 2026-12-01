package cn.gd306.tideenglish.core

import kotlinx.serialization.Serializable

enum class ModelPurpose { DEFAULT, VOICE, VOCABULARY }

@Serializable
enum class VoiceMode { AUTOMATIC, DEVICE }

@Serializable
data class SavedModelProfile(
    val id: String,
    val configuration: ProviderConfiguration,
    val voiceMode: VoiceMode = VoiceMode.AUTOMATIC,
) {
    val label: String get() = "${configuration.provider.displayName} · ${configuration.model}" +
        if (configuration.provider == ModelProvider.CUSTOM) " · ${configuration.baseURL}" else ""

    fun identity() = ModelIdentity(id, ProviderConsentScope.key(configuration))
}

@Serializable
data class ModelIdentity(val profileID: String, val recipient: String)

@Serializable
data class ModelRoutingSelection(
    val profiles: List<SavedModelProfile>,
    val defaultID: String,
    val voiceID: String? = null,
    val vocabularyID: String? = null,
) {
    fun selectedID(purpose: ModelPurpose): String? = when (purpose) {
        ModelPurpose.DEFAULT -> defaultID
        ModelPurpose.VOICE -> voiceID
        ModelPurpose.VOCABULARY -> vocabularyID
    }

    fun resolve(purpose: ModelPurpose): SavedModelProfile? =
        profiles.singleOrNull { it.id == (selectedID(purpose) ?: defaultID) }

    fun resolve(identity: ModelIdentity): SavedModelProfile? =
        profiles.singleOrNull { it.id == identity.profileID }?.takeIf {
            runCatching { it.identity() }.getOrNull() == identity
        }

    fun save(profile: SavedModelProfile): ModelRoutingSelection {
        require(profile.id.isNotBlank())
        val valid = profile.copy(configuration = profile.configuration.validated())
        return if (profiles.any { it.id == profile.id }) copy(profiles = profiles.map { if (it.id == profile.id) valid else it })
        else copy(profiles = profiles + valid, defaultID = if (profiles.isEmpty()) valid.id else defaultID)
    }

    fun select(purpose: ModelPurpose, id: String?): ModelRoutingSelection {
        require(id == null || profiles.count { it.id == id } == 1)
        return when (purpose) {
            ModelPurpose.DEFAULT -> copy(defaultID = requireNotNull(id))
            ModelPurpose.VOICE -> copy(voiceID = id)
            ModelPurpose.VOCABULARY -> copy(vocabularyID = id)
        }
    }

    fun remove(id: String): ModelRoutingSelection {
        val remaining = profiles.filterNot { it.id == id }
        require(remaining.isNotEmpty())
        return copy(profiles = remaining, defaultID = if (defaultID == id) remaining.first().id else defaultID,
            voiceID = voiceID.takeUnless { it == id }, vocabularyID = vocabularyID.takeUnless { it == id })
    }

    companion object {
        fun migrate(configuration: ProviderConfiguration): ModelRoutingSelection =
            ModelRoutingSelection(listOf(SavedModelProfile("legacy", configuration)), "legacy")
    }
}

/** A voice profile may use a fixed live model in addition to its configured chat model. */
data class NativeVoiceRecipient(val endpoint: String, val model: String?) {
    fun permissionKey(profile: SavedModelProfile): String = "native:${profile.identity().recipient}:$endpoint:${model.orEmpty()}"
}

internal fun SavedModelProfile.nativeVoiceRecipient(policy: ReleaseModelPolicy): NativeVoiceRecipient? {
    if (voiceMode != VoiceMode.AUTOMATIC || !policy.permitsNative(configuration)) return null
    return when (configuration.provider) {
        ModelProvider.OPENAI -> NativeVoiceRecipient(ModelProvider.OPENAI.defaultBaseURL + "/live/sessions", OPENAI_LIVE_MODEL)
        ModelProvider.GEMINI -> NativeVoiceRecipient(GEMINI_LIVE_BASE, GEMINI_LIVE_MODEL)
        ModelProvider.GLM -> NativeVoiceRecipient(ModelProvider.GLM.defaultBaseURL + "/realtime", null)
        else -> null
    }
}

/** Hosted audio/text permission is separate from every direct provider permission. */
internal data class HostedModelConsent(val origin: String) {
    val key: String get() = "hosted/v1/" + java.security.MessageDigest.getInstance("SHA-256")
        .digest(origin.trimEnd('/').toByteArray(Charsets.UTF_8)).joinToString("") { "%02x".format(it) }
    fun isAccepted(grants: Set<String>): Boolean = key in grants
}

internal data class ModelConsentTarget(val purpose: ModelPurpose, val profile: SavedModelProfile,
    val native: NativeVoiceRecipient?, val hosted: HostedModelConsent? = null) {
    val keys: Set<String> get() = hosted?.let { setOf(it.key) }
        ?: setOfNotNull(profile.identity().recipient, native?.permissionKey(profile))
    val label: String get() = hosted?.let { "Tide minutes · ${it.origin}" } ?: profile.label
}

internal data class ModelRoute(val profile: SavedModelProfile, val purpose: ModelPurpose, val revision: Long, val credentialRevision: Long) {
    val configuration get() = profile.configuration
}
