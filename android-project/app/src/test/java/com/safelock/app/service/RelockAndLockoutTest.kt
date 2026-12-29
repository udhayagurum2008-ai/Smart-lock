package com.safelock.app.service

import com.safelock.app.data.RelockTiming
import com.safelock.app.data.SafeLockDataStore
import org.junit.Assert.assertEquals
import org.junit.Assert.assertFalse
import org.junit.Assert.assertTrue
import org.junit.Test

class RelockAndLockoutTest {

    @Test
    fun allSixRelockTimersHonorElapsedWindows() {
        val unlockedAt = 10_000L
        assertTrue(LockSessionManager.isWithinWindow(unlockedAt, RelockTiming.AFTER_30_SECONDS, 39_999L))
        assertFalse(LockSessionManager.isWithinWindow(unlockedAt, RelockTiming.AFTER_30_SECONDS, 40_000L))

        assertTrue(LockSessionManager.isWithinWindow(unlockedAt, RelockTiming.AFTER_1_MINUTE, 69_999L))
        assertFalse(LockSessionManager.isWithinWindow(unlockedAt, RelockTiming.AFTER_1_MINUTE, 70_000L))

        assertTrue(LockSessionManager.isWithinWindow(unlockedAt, RelockTiming.AFTER_5_MINUTES, 309_999L))
        assertFalse(LockSessionManager.isWithinWindow(unlockedAt, RelockTiming.AFTER_5_MINUTES, 310_000L))

        assertTrue(LockSessionManager.isWithinWindow(unlockedAt, RelockTiming.AFTER_15_MINUTES, 909_999L))
        assertFalse(LockSessionManager.isWithinWindow(unlockedAt, RelockTiming.AFTER_15_MINUTES, 910_000L))

        assertTrue(LockSessionManager.isWithinWindow(unlockedAt, RelockTiming.AFTER_SCREEN_OFF, 99_999_999L))
        assertTrue(LockSessionManager.isWithinWindow(unlockedAt, RelockTiming.IMMEDIATELY, 10_001L))
    }

    @Test
    fun monotonicLockoutResistsWallClockJumpForward() {
        val remaining = SafeLockDataStore.computeRemainingSeconds(
            lockoutUntilEpochMs = 1_030_000L,
            nowEpochMs = 5_000_000L, // Simulated user jumping system clock forward
            lockoutUntilElapsedMs = 35_000L,
            nowElapsedMs = 10_000L
        )
        assertEquals(25, remaining)
    }

    @Test
    fun ignoresStaleElapsedLockoutLargerThanDurationAfterReboot() {
        val remaining = SafeLockDataStore.computeRemainingSeconds(
            lockoutUntilEpochMs = 1_000_000L,
            nowEpochMs = 1_010_000L,
            lockoutUntilElapsedMs = 500_000L,
            nowElapsedMs = 1_000L
        )
        assertEquals(0, remaining)
    }
}
