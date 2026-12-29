package com.safelock.app.service

import com.safelock.app.data.RelockTiming
import org.junit.Assert.assertFalse
import org.junit.Assert.assertTrue
import org.junit.Test

class LockDecisionEngineTest {

    @Test
    fun doesNotStopServiceOnInitialStaleFalseEmission() {
        assertFalse(
            LockDecisionEngine.shouldStopServiceOnPreferenceChange(
                protectionEnabled = false,
                hasSeenProtectionEnabled = false,
                explicitStopRequested = false
            )
        )
        assertTrue(
            LockDecisionEngine.shouldStopServiceOnPreferenceChange(
                protectionEnabled = false,
                hasSeenProtectionEnabled = true,
                explicitStopRequested = false
            )
        )
        assertTrue(
            LockDecisionEngine.shouldStopServiceOnPreferenceChange(
                protectionEnabled = true,
                hasSeenProtectionEnabled = true,
                explicitStopRequested = true
            )
        )
    }

    @Test
    fun retriesLockLaunchAfterCooldownWhenActivityIsNotVisible() {
        val locked = setOf("com.instagram.android")
        // Initial trigger succeeds
        assertTrue(
            LockDecisionEngine.shouldLaunchLock(
                foregroundPkg = "com.instagram.android",
                selfPackageName = "com.safelock.app",
                protectionEnabled = true,
                lockedPackages = locked,
                isTemporarilyUnlocked = false,
                isLockScreenVisible = false,
                activeLockedPackage = null,
                lastLockLaunchElapsedMs = 0L,
                nowElapsedMs = 10_000L
            )
        )
        // Within cooldown: deduplicate
        assertFalse(
            LockDecisionEngine.shouldLaunchLock(
                foregroundPkg = "com.instagram.android",
                selfPackageName = "com.safelock.app",
                protectionEnabled = true,
                lockedPackages = locked,
                isTemporarilyUnlocked = false,
                isLockScreenVisible = false,
                activeLockedPackage = "com.instagram.android",
                lastLockLaunchElapsedMs = 10_000L,
                nowElapsedMs = 10_800L
            )
        )
        // After cooldown with lock screen STILL not visible (dropped BAL): retry!
        assertTrue(
            LockDecisionEngine.shouldLaunchLock(
                foregroundPkg = "com.instagram.android",
                selfPackageName = "com.safelock.app",
                protectionEnabled = true,
                lockedPackages = locked,
                isTemporarilyUnlocked = false,
                isLockScreenVisible = false,
                activeLockedPackage = "com.instagram.android",
                lastLockLaunchElapsedMs = 10_000L,
                nowElapsedMs = 11_600L
            )
        )
        // While lock screen IS visibly displayed: never loop
        assertFalse(
            LockDecisionEngine.shouldLaunchLock(
                foregroundPkg = "com.instagram.android",
                selfPackageName = "com.safelock.app",
                protectionEnabled = true,
                lockedPackages = locked,
                isTemporarilyUnlocked = false,
                isLockScreenVisible = true,
                activeLockedPackage = "com.instagram.android",
                lastLockLaunchElapsedMs = 10_000L,
                nowElapsedMs = 20_000L
            )
        )
    }

    @Test
    fun transientKeyboardsAndSystemUiDoNotResetImmediateRelock() {
        assertTrue(LockDecisionEngine.isTransientPackage("com.android.systemui"))
        assertTrue(LockDecisionEngine.isTransientPackage("com.google.android.inputmethod.latin"))
        assertTrue(LockDecisionEngine.isTransientPackage("com.google.android.permissioncontroller"))
        assertFalse(LockDecisionEngine.isTransientPackage("com.android.launcher"))

        assertFalse(
            LockDecisionEngine.shouldRelockPreviousOnForegroundChange(
                previousPackage = "com.instagram.android",
                newPackage = "com.google.android.inputmethod.latin",
                selfPackageName = "com.safelock.app",
                timing = RelockTiming.IMMEDIATELY
            )
        )
        assertTrue(
            LockDecisionEngine.shouldRelockPreviousOnForegroundChange(
                previousPackage = "com.instagram.android",
                newPackage = "com.android.launcher",
                selfPackageName = "com.safelock.app",
                timing = RelockTiming.IMMEDIATELY
            )
        )
    }

    @Test
    fun neverLocksSafeLockItselfOrUnlockedApps() {
        val locked = setOf("com.instagram.android")
        assertFalse(
            LockDecisionEngine.shouldLaunchLock(
                foregroundPkg = "com.safelock.app",
                selfPackageName = "com.safelock.app",
                protectionEnabled = true,
                lockedPackages = locked,
                isTemporarilyUnlocked = false,
                isLockScreenVisible = false,
                activeLockedPackage = null,
                lastLockLaunchElapsedMs = 0L,
                nowElapsedMs = 5_000L
            )
        )
        assertFalse(
            LockDecisionEngine.shouldLaunchLock(
                foregroundPkg = "com.android.chrome",
                selfPackageName = "com.safelock.app",
                protectionEnabled = true,
                lockedPackages = locked,
                isTemporarilyUnlocked = false,
                isLockScreenVisible = false,
                activeLockedPackage = null,
                lastLockLaunchElapsedMs = 0L,
                nowElapsedMs = 5_000L
            )
        )
    }
}
