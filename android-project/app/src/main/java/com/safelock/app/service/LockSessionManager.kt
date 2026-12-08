package com.safelock.app.service

import android.os.SystemClock
import com.safelock.app.data.RelockTiming
import java.util.concurrent.ConcurrentHashMap

object LockSessionManager {
    private const val ONE_MINUTE_MS = 60_000L

    private val unlockedAtElapsedMs = ConcurrentHashMap<String, Long>()
    @Volatile
    var activeLockedPackage: String? = null

    fun markUnlocked(packageName: String) {
        unlockedAtElapsedMs[packageName] = SystemClock.elapsedRealtime()
        if (activeLockedPackage == packageName) {
            activeLockedPackage = null
        }
    }

    fun isTemporarilyUnlocked(packageName: String, timing: RelockTiming): Boolean {
        val unlockedAt = unlockedAtElapsedMs[packageName] ?: return false
        return when (timing) {
            RelockTiming.IMMEDIATELY -> true
            RelockTiming.AFTER_1_MINUTE -> {
                val stillValid = (SystemClock.elapsedRealtime() - unlockedAt) < ONE_MINUTE_MS
                if (!stillValid) unlockedAtElapsedMs.remove(packageName)
                stillValid
            }
            RelockTiming.AFTER_SCREEN_OFF -> true
        }
    }

    fun onForegroundAppChanged(previousPackage: String?, newPackage: String, timing: RelockTiming) {
        if (timing == RelockTiming.IMMEDIATELY && previousPackage != null && previousPackage != newPackage) {
            unlockedAtElapsedMs.remove(previousPackage)
        }
    }

    fun onScreenOff() {
        unlockedAtElapsedMs.clear()
        activeLockedPackage = null
    }

    fun clearAll() {
        unlockedAtElapsedMs.clear()
        activeLockedPackage = null
    }
}
