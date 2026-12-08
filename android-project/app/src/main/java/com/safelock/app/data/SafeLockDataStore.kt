package com.safelock.app.data

import android.content.Context
import androidx.datastore.core.DataStore
import androidx.datastore.preferences.core.Preferences
import androidx.datastore.preferences.core.booleanPreferencesKey
import androidx.datastore.preferences.core.edit
import androidx.datastore.preferences.core.intPreferencesKey
import androidx.datastore.preferences.core.longPreferencesKey
import androidx.datastore.preferences.core.stringPreferencesKey
import androidx.datastore.preferences.core.stringSetPreferencesKey
import androidx.datastore.preferences.preferencesDataStore
import com.safelock.app.security.SaltedHash
import kotlinx.coroutines.flow.Flow
import kotlinx.coroutines.flow.first
import kotlinx.coroutines.flow.map

private val Context.safeLockDataStore: DataStore<Preferences> by preferencesDataStore(
    name = "safelock_prefs"
)

enum class RelockTiming(val label: String) {
    IMMEDIATELY("Immediately"),
    AFTER_1_MINUTE("After 1 minute"),
    AFTER_SCREEN_OFF("After screen off");

    companion object {
        fun fromName(name: String?): RelockTiming =
            entries.firstOrNull { it.name == name } ?: IMMEDIATELY
    }
}

enum class AppThemeMode(val label: String) {
    SYSTEM("System"),
    LIGHT("Light"),
    DARK("Dark");

    companion object {
        fun fromName(name: String?): AppThemeMode =
            entries.firstOrNull { it.name == name } ?: SYSTEM
    }
}

data class SafeLockPreferences(
    val onboardingCompleted: Boolean = false,
    val pinHash: String = "",
    val pinSalt: String = "",
    val pinLength: Int = 4,
    val securityQuestion: String = "",
    val answerHash: String = "",
    val answerSalt: String = "",
    val fingerprintEnabled: Boolean = false,
    val protectionEnabled: Boolean = false,
    val lockedPackages: Set<String> = emptySet(),
    val relockTiming: RelockTiming = RelockTiming.IMMEDIATELY,
    val themeMode: AppThemeMode = AppThemeMode.SYSTEM,
    val failedAttempts: Int = 0,
    val lockoutUntilEpochMs: Long = 0L
) {
    val hasPin: Boolean get() = pinHash.isNotBlank() && pinSalt.isNotBlank()
}

class SafeLockDataStore(private val context: Context) {

    private object Keys {
        val ONBOARDING_COMPLETED = booleanPreferencesKey("onboarding_completed")
        val PIN_HASH = stringPreferencesKey("pin_hash")
        val PIN_SALT = stringPreferencesKey("pin_salt")
        val PIN_LENGTH = intPreferencesKey("pin_length")
        val SECURITY_QUESTION = stringPreferencesKey("security_question")
        val ANSWER_HASH = stringPreferencesKey("answer_hash")
        val ANSWER_SALT = stringPreferencesKey("answer_salt")
        val FINGERPRINT_ENABLED = booleanPreferencesKey("fingerprint_enabled")
        val PROTECTION_ENABLED = booleanPreferencesKey("protection_enabled")
        val LOCKED_PACKAGES = stringSetPreferencesKey("locked_packages")
        val RELOCK_TIMING = stringPreferencesKey("relock_timing")
        val THEME_MODE = stringPreferencesKey("theme_mode")
        val FAILED_ATTEMPTS = intPreferencesKey("failed_attempts")
        val LOCKOUT_UNTIL_MS = longPreferencesKey("lockout_until_ms")
    }

    val preferencesFlow: Flow<SafeLockPreferences> = context.safeLockDataStore.data.map { prefs ->
        SafeLockPreferences(
            onboardingCompleted = prefs[Keys.ONBOARDING_COMPLETED] ?: false,
            pinHash = prefs[Keys.PIN_HASH] ?: "",
            pinSalt = prefs[Keys.PIN_SALT] ?: "",
            pinLength = prefs[Keys.PIN_LENGTH] ?: 4,
            securityQuestion = prefs[Keys.SECURITY_QUESTION] ?: "",
            answerHash = prefs[Keys.ANSWER_HASH] ?: "",
            answerSalt = prefs[Keys.ANSWER_SALT] ?: "",
            fingerprintEnabled = prefs[Keys.FINGERPRINT_ENABLED] ?: false,
            protectionEnabled = prefs[Keys.PROTECTION_ENABLED] ?: false,
            lockedPackages = prefs[Keys.LOCKED_PACKAGES] ?: emptySet(),
            relockTiming = RelockTiming.fromName(prefs[Keys.RELOCK_TIMING]),
            themeMode = AppThemeMode.fromName(prefs[Keys.THEME_MODE]),
            failedAttempts = prefs[Keys.FAILED_ATTEMPTS] ?: 0,
            lockoutUntilEpochMs = prefs[Keys.LOCKOUT_UNTIL_MS] ?: 0L
        )
    }

    suspend fun currentPreferences(): SafeLockPreferences = preferencesFlow.first()

    suspend fun savePinAndRecovery(
        pinHash: SaltedHash,
        pinLength: Int,
        question: String,
        answerHash: SaltedHash,
        fingerprintEnabled: Boolean
    ) {
        context.safeLockDataStore.edit { prefs ->
            prefs[Keys.PIN_HASH] = pinHash.hashBase64
            prefs[Keys.PIN_SALT] = pinHash.saltBase64
            prefs[Keys.PIN_LENGTH] = pinLength
            prefs[Keys.SECURITY_QUESTION] = question
            prefs[Keys.ANSWER_HASH] = answerHash.hashBase64
            prefs[Keys.ANSWER_SALT] = answerHash.saltBase64
            prefs[Keys.FINGERPRINT_ENABLED] = fingerprintEnabled
            prefs[Keys.FAILED_ATTEMPTS] = 0
            prefs[Keys.LOCKOUT_UNTIL_MS] = 0L
        }
    }

    suspend fun updatePin(pinHash: SaltedHash, pinLength: Int) {
        context.safeLockDataStore.edit { prefs ->
            prefs[Keys.PIN_HASH] = pinHash.hashBase64
            prefs[Keys.PIN_SALT] = pinHash.saltBase64
            prefs[Keys.PIN_LENGTH] = pinLength
            prefs[Keys.FAILED_ATTEMPTS] = 0
            prefs[Keys.LOCKOUT_UNTIL_MS] = 0L
        }
    }

    suspend fun updateSecurityQuestion(question: String, answerHash: SaltedHash) {
        context.safeLockDataStore.edit { prefs ->
            prefs[Keys.SECURITY_QUESTION] = question
            prefs[Keys.ANSWER_HASH] = answerHash.hashBase64
            prefs[Keys.ANSWER_SALT] = answerHash.saltBase64
        }
    }

    suspend fun setOnboardingCompleted(completed: Boolean) {
        context.safeLockDataStore.edit { it[Keys.ONBOARDING_COMPLETED] = completed }
    }

    suspend fun setFingerprintEnabled(enabled: Boolean) {
        context.safeLockDataStore.edit { it[Keys.FINGERPRINT_ENABLED] = enabled }
    }

    suspend fun setProtectionEnabled(enabled: Boolean) {
        context.safeLockDataStore.edit { it[Keys.PROTECTION_ENABLED] = enabled }
    }

    suspend fun togglePackageLocked(packageName: String, locked: Boolean) {
        context.safeLockDataStore.edit { prefs ->
            val current = prefs[Keys.LOCKED_PACKAGES]?.toMutableSet() ?: mutableSetOf()
            if (locked) current.add(packageName) else current.remove(packageName)
            prefs[Keys.LOCKED_PACKAGES] = current
        }
    }

    suspend fun pruneUninstalledPackages(installedPackages: Set<String>) {
        context.safeLockDataStore.edit { prefs ->
            val current = prefs[Keys.LOCKED_PACKAGES] ?: return@edit
            val pruned = current.intersect(installedPackages)
            if (pruned.size != current.size) {
                prefs[Keys.LOCKED_PACKAGES] = pruned
            }
        }
    }

    suspend fun setRelockTiming(timing: RelockTiming) {
        context.safeLockDataStore.edit { it[Keys.RELOCK_TIMING] = timing.name }
    }

    suspend fun setThemeMode(mode: AppThemeMode) {
        context.safeLockDataStore.edit { it[Keys.THEME_MODE] = mode.name }
    }

    suspend fun recordFailedAttempt(nowEpochMs: Long): Long {
        var resultingLockout = 0L
        context.safeLockDataStore.edit { prefs ->
            val nextCount = (prefs[Keys.FAILED_ATTEMPTS] ?: 0) + 1
            if (nextCount >= MAX_FAILED_ATTEMPTS) {
                resultingLockout = nowEpochMs + LOCKOUT_DURATION_MS
                prefs[Keys.FAILED_ATTEMPTS] = 0
                prefs[Keys.LOCKOUT_UNTIL_MS] = resultingLockout
            } else {
                prefs[Keys.FAILED_ATTEMPTS] = nextCount
            }
        }
        return resultingLockout
    }

    suspend fun clearLockoutState() {
        context.safeLockDataStore.edit { prefs ->
            prefs[Keys.FAILED_ATTEMPTS] = 0
            prefs[Keys.LOCKOUT_UNTIL_MS] = 0L
        }
    }

    companion object {
        const val MAX_FAILED_ATTEMPTS = 5
        const val LOCKOUT_DURATION_MS = 30_000L
    }
}
