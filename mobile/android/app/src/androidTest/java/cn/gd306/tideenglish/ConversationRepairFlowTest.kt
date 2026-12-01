package cn.gd306.tideenglish

import androidx.compose.ui.test.*
import androidx.compose.ui.test.junit4.createAndroidComposeRule
import androidx.test.ext.junit.runners.AndroidJUnit4
import cn.gd306.tideenglish.core.*
import cn.gd306.tideenglish.network.APIResult
import cn.gd306.tideenglish.network.APIUsage
import kotlinx.coroutines.Dispatchers
import kotlinx.coroutines.runBlocking
import org.junit.After
import org.junit.Assert.*
import org.junit.Rule
import org.junit.Test
import org.junit.runner.RunWith

/** Drives the same transcript entry point and persistence used by a real call without a microphone or provider. */
@RunWith(AndroidJUnit4::class)
class ConversationRepairFlowTest {
    @get:Rule val compose = createAndroidComposeRule<MainActivity>()
    private lateinit var vm: TideEnglishViewModel
    private var testSessionID: String? = null
    private var originalModel: ProviderConfiguration? = null
    private var originalPrefs: Preferences? = null

    @After fun cleanUp() {
        if (!::vm.isInitialized) return
        compose.runOnIdle {
            if (vm.isRunning) vm.end()
            vm.resetConversation()
        }
        testSessionID?.let { id -> runBlocking(Dispatchers.Main) { vm.deleteSession(id) } }
        compose.runOnIdle {
            vm.deleteKey()
            originalModel?.let(vm::updateModelConfiguration)
            originalPrefs?.let(vm::updatePreferences)
        }
    }

    @Test fun skipPersistsContextAndTheNotebookCanRevealAndOpenTheSource() {
        vm = compose.awaitHistoryLoaded()
        assertEquals("cn.gd306.tideenglish.android.uitest", compose.activity.packageName)
        var requests = 0
        compose.runOnIdle {
            originalModel = vm.modelConfiguration
            originalPrefs = vm.archive.preferences.copy()
            assertTrue(vm.updateModelConfiguration(ProviderConfiguration(ModelProvider.CUSTOM, "repair-fixture", "https://repair.example/v1")))
            vm.saveKey("synthetic-repair-key")
            vm.updatePreferences(vm.archive.preferences.copy(learningLanguageID = "es", hasOnboarded = true, meaningVisible = false))
            assertTrue(vm.acceptModelConsent(requireNotNull(vm.consentTarget(ModelPurpose.VOICE))))
            vm.installOfflinePracticeFixture { error("Historical model should not be called by live repair") }
            vm.installOfflineRepairFixture {
                requests++
                APIResult("""{"kind":"correction","originalQuote":"gusto café","correctedQuote":"Me gusta el café","corrected":"Me gusta el café.","explanation":"Use «me gusta»."}""",
                    emptyList(), APIUsage(1, 1))
            }
            vm.start()
            assertTrue(vm.isRunning)
            testSessionID = vm.session!!.id
            vm.emitOfflineRepairTurn("opening-assistant", Speaker.assistant, "¿Qué prefieres?", 0, completed = true)
            vm.emitOfflineRepairTurn("user-1", Speaker.user, "Yo gusto café.", 100, completed = true)
            vm.emitOfflineRepairTurn("assistant-1", Speaker.assistant, "Di «Me gusta el café». ¿Puedes repetir?", 200, completed = true)
        }
        compose.waitUntil(5_000) { compose.onAllNodesWithTag("active-conversation-repair").fetchSemanticsNodes().isNotEmpty() }
        compose.onNodeWithTag("skip-conversation-repair").performClick()
        val correctionID = compose.runOnIdle {
            val saved = vm.archive.practice!!.corrections.single { it.sourceSessionID == testSessionID }
            assertEquals(CorrectionRepairStatus.skipped, saved.status)
            assertTrue(saved.attempts.isNullOrEmpty())
            assertTrue(saved.context.orEmpty().contains("¿Qué prefieres?"))
            assertEquals(1, requests)
            vm.end()
            saved.id
        }
        compose.onNodeWithTag("tab-words").performClick()
        compose.onNodeWithTag("open-correction-notebook").performClick()
        compose.onNodeWithTag("correction-$correctionID").performClick()
        compose.onNodeWithText("Me gusta el café.", substring = false).assertDoesNotExist()
        compose.onNodeWithTag("reveal-correction-answer").performScrollTo().performClick()
        compose.onNodeWithText("Me gusta el café.", substring = false).assertExists()
        compose.onNodeWithTag("open-correction-source").performScrollTo().performClick()
        compose.onNodeWithTag("history-transcript").assertExists()
        compose.onNodeWithText("Yo gusto café.").assertExists()
    }
}
