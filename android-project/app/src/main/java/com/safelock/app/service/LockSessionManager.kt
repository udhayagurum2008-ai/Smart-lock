package com.safelock.app.service

import android.os.SystemClock
import com.safelock.app.data.RelockTiming
import java.util.concurrent.ConcurrentHashMap

object LockSessionManager {
    private const val THIRTY_SECONDS_MS = 30_000L
    private const val UNINSTALL_GRACE_MS = 30_000L

    private val unlockedAtElapsedMs = ConcurrentHashMap<String, Long>()
    private val unlockedDomainsElapsedMs = ConcurrentHashMap<String, Long>()

    @Volatile
    var activeLockedPackage: String? = null

    @Volatile
    var uninstallGraceUntilElapsedMs: Long = 0L

    fun markUnlocked(packageName: String) {
        unlockedAtElapsedMs[packageName] = SystemClock.elapsedRealtime()
        if (activeLockedPackage == packageName) {
            activeLockedPackage = null
        }
    }

    fun markDomainUnlocked(domain: String) {
        val normalized = WebsiteDomainMatcher.normalizeDomain(domain)
        unlockedDomainsElapsedMs[normalized] = SystemClock.elapsedRealtime()
    }

    fun grantUninstallGrace(durationMs: Long = UNINSTALL_GRACE_MS) {
        uninstallGraceUntilElapsedMs = SystemClock.elapsedRealtime() + durationMs
    }

    fun hasActiveUninstallGrace(nowElapsedMs: Long = SystemClock.elapsedRealtime()): Boolean {
        return uninstallGraceUntilElapsedMs > nowElapsedMs
    }

    fun isTemporarilyUnlocked(
        packageName: String,
        timing: RelockTiming,
        nowElapsedMs: Long = SystemClock.elapsedRealtime()
    ): Boolean {
        val unlockedAt = unlockedAtElapsedMs[packageName] ?: return false
        return isWithinWindow(unlockedAt, timing, nowElapsedMs).also { valid ->
            if (!valid) unlockedAtElapsedMs.remove(packageName)
        }
    }

    fun isDomainTemporarilyUnlocked(
        domain: String,
        timing: RelockTiming,
        nowElapsedMs: Long = SystemClock.elapsedRealtime()
    ): Boolean {
        val normalized = WebsiteDomainMatcher.normalizeDomain(domain)
        val unlockedAt = unlockedDomainsElapsedMs[normalized] ?: return false
        val effectiveValid = when (timing) {
            RelockTiming.IMMEDIATELY -> (nowElapsedMs - unlockedAt) < THIRTY_SECONDS_MS
            else -> isWithinWindow(unlockedAt, timing, nowElapsedMs)
        }
        if (!effectiveValid) unlockedDomainsElapsedMs.remove(normalized)
        return effectiveValid
    }

    fun isWithinWindow(
        unlockedAtElapsedMs: Long,
        timing: RelockTiming,
        nowElapsedMs: Long
    ): Boolean {
        val duration = timing.durationMs ?: return true // AFTER_SCREEN_OFF
        if (timing == RelockTiming.IMMEDIATELY) return true // Cleared on foreground change
        return (nowElapsedMs - unlockedAtElapsedMs) < duration
    }

    fun onForegroundAppChanged(previousPackage: String?, newPackage: String, timing: RelockTiming) {
        if (timing == RelockTiming.IMMEDIATELY && previousPackage != null && previousPackage != newPackage) {
            unlockedAtElapsedMs.remove(previousPackage)
        }
    }

    fun clearActiveLockTarget() {
        activeLockedPackage = null
    }

    fun onScreenOff() {
        unlockedAtElapsedMs.clear()
        unlockedDomainsElapsedMs.clear()
        uninstallGraceUntilElapsedMs = 0L
        activeLockedPackage = null
    }

    fun clearAll() {
        unlockedAtElapsedMs.clear()
        unlockedDomainsElapsedMs.clear()
        uninstallGraceUntilElapsedMs = 0L
        activeLockedPackage = null
    }
}
