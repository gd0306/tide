package cn.gd306.tideenglish.core

import kotlinx.coroutines.CancellationException
import kotlinx.coroutines.runBlocking
import org.junit.Assert.assertEquals
import org.junit.Assert.assertFalse
import org.junit.Assert.fail
import org.junit.Assert.assertTrue
import org.junit.Test

class ConversationContinuationPolicyTest {
    @Test fun geminiRecoveryOnlyRetriesTransientErrorsAndPropagatesCancellation() = runBlocking {
        class Interrupted : Exception()
        val delays = mutableListOf<Long>()
        var calls = 0
        GeminiReconnectPolicy.recover(wait = { delays += it }, isRetryable = { it is Interrupted }) {
            if (++calls == 1) throw Interrupted()
        }
        assertEquals(listOf(400L, 2_000L), delays)
        assertEquals(2, calls)

        delays.clear()
        try {
            GeminiReconnectPolicy.recover(wait = { delays += it }, isRetryable = { it is Interrupted }) {
                throw IllegalStateException("credentials")
            }
            fail("Expected the credential failure")
        } catch (_: IllegalStateException) { }
        assertEquals(listOf(400L), delays)

        calls = 0
        try {
            GeminiReconnectPolicy.recover(wait = { throw CancellationException() }, isRetryable = { true }) { calls++ }
            fail("Expected cancellation")
        } catch (_: CancellationException) { }
        assertEquals(0, calls)
    }

    @Test fun geminiRetryOnlyAllowsTransientFailuresAndSuppressesRapidLoops() {
        assertTrue(GeminiReconnectPolicy.isTransient(http = 101, interrupted = true))
        assertTrue(GeminiReconnectPolicy.isTransient(close = 1012))
        assertTrue(GeminiReconnectPolicy.isTransient(http = 503))
        assertFalse(GeminiReconnectPolicy.isTransient(http = 429, interrupted = true))
        assertFalse(GeminiReconnectPolicy.isTransient(http = 403, interrupted = true))
        assertFalse(GeminiReconnectPolicy.isTransient(close = 1008, interrupted = true))
        assertFalse(GeminiReconnectPolicy.isTransient(http = 101))
        assertEquals(listOf(400L, 2_000L), GeminiReconnectPolicy.retryDelaysMS)
        assertTrue(GeminiReconnectPolicy.canRecover(1.0, null))
        assertFalse(GeminiReconnectPolicy.canRecover(29.0, 0.0))
        assertTrue(GeminiReconnectPolicy.canRecover(30.0, 0.0))
    }

    @Test fun onlySettledInsufficientFundingOffersMoreMinutes() {
        assertTrue(ConversationContinuationPolicy.needsMoreMinutes("settled", "insufficient_remaining_time"))
        listOf(null, "pending", "in_use").forEach {
            assertFalse(ConversationContinuationPolicy.needsMoreMinutes(it, "insufficient_remaining_time"))
        }
        listOf(null, "ready", "settling", "active_conversation", "account_action_needed", "service_unavailable").forEach {
            assertFalse(ConversationContinuationPolicy.needsMoreMinutes("settled", it))
        }
    }

    @Test fun providerDeadlineBeforeLocalTimerPreservesFreeContinuation() {
        assertTrue(ConversationContinuationPolicy.reachedFreeBoundary(true, null, true))
        assertFalse(ConversationContinuationPolicy.reachedFreeBoundary(true, null, false))
        assertFalse(ConversationContinuationPolicy.reachedFreeBoundary(false, null, true))
        listOf("Ended by you", "App moved to background", "Inactivity").forEach {
            assertFalse(ConversationContinuationPolicy.reachedFreeBoundary(true, it, true))
        }
        assertTrue(ConversationContinuationPolicy.reachedFreeBoundary(true, "Time limit", true))
        assertTrue(ConversationContinuationPolicy.reachedFreeBoundary(true, "Reserved conversation time ended", true))
    }
}
