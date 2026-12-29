package com.safelock.app.service

import com.safelock.app.data.RelockTiming

/**
 * Pure JVM decision engine (zero android.* dependencies) shared by AppLockService
 * and SafeLockAccessibilityService so both engines obey identical locking rules.
 */
object LockDecisionEngine {

    const val LAUNCH_RETRY_COOLDOWN_MS = 1_500L

    private val TRANSIENT_PACKAGES = setOf(
        "com.android.systemui",
        "android",
        "com.google.android.permissioncontroller",
        "com.android.permissioncontroller",
        "com.google.android.inputmethod.latin",
        "com.samsung.android.honeyboard",
        "com.touchtype.swiftkey",
        "com.miui.securitycore",
        "com.google.android.gms"
    )

    fun isTransientPackage(packageName: String): Boolean {
        if (packageName.isBlank()) return true
        val lower = packageName.lowercase()
        if (lower in TRANSIENT_PACKAGES) return true
        return lower.contains("inputmethod") ||
            lower.contains("keyboard") ||
            lower.contains("biometric") ||
            lower.contains("permissioncontroller")
    }

    /**
     * Returns true when SafeLock should trigger the lock screen / overlay for [foregroundPkg].
     * Uses a retry cooldown instead of a permanent latch so a silently dropped background
     * startActivity() never permanently unlocks a protected app.
     */
    fun shouldLaunchLock(
        foregroundPkg: String,
        selfPackageName: String,
        protectionEnabled: Boolean,
        lockedPackages: Set<String>,
        isTemporarilyUnlocked: Boolean,
        isLockScreenVisible: Boolean,
        activeLockedPackage: String?,
        lastLockLaunchElapsedMs: Long,
        nowElapsedMs: Long
    ): Boolean {
        if (!protectionEnabled) return false
        if (foregroundPkg.isBlank() || foregroundPkg == selfPackageName) return false
        if (isTransientPackage(foregroundPkg)) return false
        if (foregroundPkg !in lockedPackages) return false
        if (isTemporarilyUnlocked) return false
        if (isLockScreenVisible && activeLockedPackage == foregroundPkg) return false

        val elapsedSinceLastLaunch = nowElapsedMs - lastLockLaunchElapsedMs
        if (activeLockedPackage == foregroundPkg &&
            lastLockLaunchElapsedMs > 0L &&
            elapsedSinceLastLaunch in 0L until LAUNCH_RETRY_COOLDOWN_MS
        ) {
            return false
        }
        return true
    }

    /**
     * Prevents AppLockService from committing suicide during initial startup when DataStore
     * still emits the previous `protectionEnabled = false` value before the async disk write finishes.
     */
    fun shouldStopServiceOnPreferenceChange(
        protectionEnabled: Boolean,
        hasSeenProtectionEnabled: Boolean,
        explicitStopRequested: Boolean
    ): Boolean {
        if (explicitStopRequested) return true
        if (protectionEnabled) return false
        return hasSeenProtectionEnabled
    }

    fun shouldRelockPreviousOnForegroundChange(
        previousPackage: String?,
        newPackage: String,
        selfPackageName: String,
        timing: RelockTiming
    ): Boolean {
        if (timing != RelockTiming.IMMEDIATELY) return false
        if (previousPackage.isNullOrBlank() || previousPackage == newPackage) return false
        if (newPackage == selfPackageName || isTransientPackage(newPackage)) return false
        return true
    }
}
