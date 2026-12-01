package cn.gd306.tideenglish.core

import org.junit.Assert.*
import org.junit.Test

class ModelRoutingTest {
    private val legacy = ProviderConfiguration(ModelProvider.DEEPSEEK, "original")
    private val voice = ProviderConfiguration(ModelProvider.CUSTOM, "chat", "https://voice.example/v1")
    private val vocabulary = ProviderConfiguration(ModelProvider.CUSTOM, "chat", "https://words.example/v1")

    @Test fun legacyConfigurationMigratesWithBothRolesFollowingDefault() {
        val catalog = ModelRoutingSelection.migrate(legacy)
        assertEquals(legacy, catalog.resolve(ModelPurpose.DEFAULT)?.configuration)
        assertEquals(catalog.defaultID, catalog.resolve(ModelPurpose.VOICE)?.id)
        assertEquals(catalog.defaultID, catalog.resolve(ModelPurpose.VOCABULARY)?.id)
        assertEquals(VoiceMode.AUTOMATIC, catalog.resolve(ModelPurpose.VOICE)?.voiceMode)
    }

    @Test fun pinnedRolesSurviveDefaultSwitchAndProfileEdit() {
        val catalog = ModelRoutingSelection.migrate(legacy)
            .save(SavedModelProfile("voice", voice, VoiceMode.DEVICE))
            .save(SavedModelProfile("vocabulary", vocabulary))
            .select(ModelPurpose.VOICE, "voice")
            .select(ModelPurpose.VOCABULARY, "vocabulary")
            .select(ModelPurpose.DEFAULT, "vocabulary")
        val edited = catalog.save(SavedModelProfile("voice", voice.copy(model = "updated"), VoiceMode.DEVICE))
        assertEquals("voice", edited.resolve(ModelPurpose.VOICE)?.id)
        assertEquals("updated", edited.resolve(ModelPurpose.VOICE)?.configuration?.model)
        assertEquals("https://words.example/v1", edited.resolve(ModelPurpose.VOCABULARY)?.configuration?.baseURL)
        assertEquals("original", edited.profiles.first().configuration.model)
    }

    @Test fun deletingReferencedProfileOnlyResetsItsReferences() {
        val initial = ModelRoutingSelection.migrate(legacy)
            .save(SavedModelProfile("voice", voice))
            .save(SavedModelProfile("vocabulary", vocabulary))
            .select(ModelPurpose.VOICE, "voice")
            .select(ModelPurpose.VOCABULARY, "vocabulary")
        val result = initial.remove("voice")
        assertNull(result.voiceID)
        assertEquals(legacy, result.resolve(ModelPurpose.VOICE)?.configuration)
        assertEquals("vocabulary", result.vocabularyID)
        assertEquals(vocabulary, result.resolve(ModelPurpose.VOCABULARY)?.configuration)
        assertEquals("vocabulary", result.remove(result.defaultID).defaultID)
        assertThrows(IllegalArgumentException::class.java) { result.remove("vocabulary").remove(result.defaultID) }
    }

    @Test fun switchingDefaultDoesNotReplaceAnAssessmentModelAfterRestart() {
        val initial = ModelRoutingSelection.migrate(legacy)
            .save(SavedModelProfile("voice", voice))
            .select(ModelPurpose.VOICE, "voice")
        val identity = initial.resolve(ModelPurpose.VOICE)!!.identity()
        val record = SessionRecord(fragments = mutableListOf(Fragment(
            speaker = Speaker.user, text = "A new example", startMS = 0, endMS = 1000)))
        val pending = FinalAssessmentRecovery.enqueue(record, emptyList(), identity)
        val restarted = kotlinx.serialization.json.Json.decodeFromString<List<FinalAssessmentTicket>>(
            kotlinx.serialization.json.Json.encodeToString(pending))
        record.endedAt = nowSeconds()
        val ticket = FinalAssessmentRecovery.enqueue(record, restarted).single()
        val changed = initial.select(ModelPurpose.VOICE, null)
        assertEquals(legacy, changed.resolve(ModelPurpose.VOICE)?.configuration)
        assertEquals(voice, changed.resolve(ticket.modelIdentity!!)?.configuration)
        assertNull(changed.remove("voice").resolve(ticket.modelIdentity))
        assertNull(changed.save(SavedModelProfile("voice", vocabulary)).resolve(ticket.modelIdentity))
    }

    @Test fun differentModelsShareTheProvidersKeyButRequireSeparateConsent() {
        val first = SavedModelProfile("a", legacy)
        val second = SavedModelProfile("b", legacy.copy(model = "another-model"))
        val accepted = ModelConsentTarget(ModelPurpose.VOICE, first, null).keys
        assertEquals(first.configuration.credentialScope(), second.configuration.credentialScope())
        assertFalse(accepted.containsAll(ModelConsentTarget(ModelPurpose.VOCABULARY, second, null).keys))
        assertTrue(accepted.containsAll(ModelConsentTarget(ModelPurpose.DEFAULT, first, null).keys))
    }

    @Test fun privateModelConsentCannotAuthorizeHostedProcessingOrAnotherHostedOrigin() {
        val model = SavedModelProfile("personal", voice)
        val personalOnly = ModelConsentTarget(ModelPurpose.VOICE, model, null).keys
        val hosted = HostedModelConsent("https://hosted.example/")
        val other = HostedModelConsent("https://other.example/")
        assertFalse(hosted.isAccepted(personalOnly))
        val accepted = personalOnly + hosted.key
        assertTrue(hosted.isAccepted(accepted))
        assertFalse(other.isAccepted(accepted))
        assertFalse(hosted.isAccepted(accepted - hosted.key))
    }

    @Test fun captionCacheKeepsRecipientSpecificLiveResultsAndAnOfflineHistoryTranslation() {
        val record = SessionRecord(fragments = mutableListOf(Fragment(
            speaker = Speaker.assistant, text = "An example", startMS = 0, endMS = 1000)))
        val passage = record.passages.single()
        val voiceCaption = MeaningRequest(record.id, passage, record.languageID, "English", ProviderConsentScope.key(voice))
        val wordsCaption = MeaningRequest(record.id, passage, record.languageID, "English", ProviderConsentScope.key(vocabulary))
        voiceCaption.storeTranslation(record.translations, "A saved translation")
        assertEquals("A saved translation", record.translations[MeaningRequest.cacheKey(passage.revisionKey, "English")])
        assertNull(record.translations[wordsCaption.cacheKey])
        assertFalse(wordsCaption.sharesContext(voiceCaption))
        assertEquals("A saved translation", record.cachedPracticeTranslation(passage, "English"))
        record.correctFragment(passage.fragments.first().id, "A revised example")
        assertTrue(record.translations.isEmpty())
    }

    @Test fun anInvalidReferenceDoesNotSilentlySubstituteDefaultRecipient() {
        val initial = ModelRoutingSelection.migrate(legacy)
        assertNull(initial.copy(voiceID = "missing").resolve(ModelPurpose.VOICE))
        assertNull(initial.copy(defaultID = "missing").resolve(ModelPurpose.VOCABULARY))
        assertThrows(IllegalArgumentException::class.java) { initial.select(ModelPurpose.VOCABULARY, "missing") }
    }
}
