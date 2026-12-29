package com.safelock.app.data

import android.content.Context
import android.os.SystemClock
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

enum class AuthMethod(val label: String) {
    PIN("PIN"),
    PASSWORD("Password"),
    PATTERN("Pattern");

    companion object {
        fun fromName(name: String?): AuthMethod =
            entries.firstOrNull { it.name == name } ?: PIN
    }
}

enum class RelockTiming(val label: String, val durationMs: Long?) {
    IMMEDIATELY("Immediately on exit", 0L),
    AFTER_30_SECONDS("After 30 seconds", 30_000L),
    AFTER_1_MINUTE("After 1 minute", 60_000L),
    AFTER_5_MINUTES("After 5 minutes", 5 * 60_000L),
    AFTER_15_MINUTES("After 15 minutes", 15 * 60_000L),
    AFTER_SCREEN_OFF("Until screen off", null);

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
            entries.firstOrNull { it.name == name } ?: DARK
    }
}

data class SafeLockPreferences(
    val onboardingCompleted: Boolean = false,
    val authMethod: AuthMethod = AuthMethod.PIN,
    val pinHash: String = "",
    val pinSalt: String = "",
    val pinLength: Int = 4,
    val securityQuestion: String = "",
    val answerHash: String = "",
    val answerSalt: String = "",
    val secondaryQuestion: String = "",
    val secondaryAnswerHash: String = "",
    val secondaryAnswerSalt: String = "",
    val fingerprintEnabled: Boolean = false,
    val faceUnlockEnabled: Boolean = false,
    val allowWeakFaceBiometric: Boolean = true,
    val protectionEnabled: Boolean = false,
    val websiteBlockingEnabled: Boolean = true,
    val blockSearchKeywords: Boolean = false,
    val customBlockedDomains: Set<String> = emptySet(),
    val uninstallProtectionEnabled: Boolean = true,
    val lockedPackages: Set<String> = emptySet(),
    val relockTiming: RelockTiming = RelockTiming.IMMEDIATELY,
    val themeMode: AppThemeMode = AppThemeMode.DARK,
    val failedAttempts: Int = 0,
    val lockoutUntilEpochMs: Long = 0L,
    val lockoutUntilElapsedMs: Long = 0L
) {
    val hasPin: Boolean get() = pinHash.isNotBlank() && pinSalt.isNotBlank()
    val hasSecondaryQuestion: Boolean
        get() = secondaryAnswerHash.isNotBlank() && secondaryAnswerSalt.isNotBlank()
}

class SafeLockDataStore(private val context: Context) {

    private object Keys {
        val ONBOARDING_COMPLETED = booleanPreferencesKey("onboarding_completed")
        val AUTH_METHOD = stringPreferencesKey("auth_method")
        val PIN_HASH = stringPreferencesKey("pin_hash")
        val PIN_SALT = stringPreferencesKey("pin_salt")
        val PIN_LENGTH = intPreferencesKey("pin_length")
        val SECURITY_QUESTION = stringPreferencesKey("security_question")
        val ANSWER_HASH = stringPreferencesKey("answer_hash")
        val ANSWER_SALT = stringPreferencesKey("answer_salt")
        val SECONDARY_QUESTION = stringPreferencesKey("secondary_question")
        val SECONDARY_ANSWER_HASH = stringPreferencesKey("secondary_answer_hash")
        val SECONDARY_ANSWER_SALT = stringPreferencesKey("secondary_answer_salt")
        val FINGERPRINT_ENABLED = booleanPreferencesKey("fingerprint_enabled")
        val FACE_UNLOCK_ENABLED = booleanPreferencesKey("face_unlock_enabled")
        val ALLOW_WEAK_FACE = booleanPreferencesKey("allow_weak_face_biometric")
        val PROTECTION_ENABLED = booleanPreferencesKey("protection_enabled")
        val WEBSITE_BLOCKING_ENABLED = booleanPreferencesKey("website_blocking_enabled")
        val BLOCK_SEARCH_KEYWORDS = booleanPreferencesKey("block_search_keywords")
        val CUSTOM_BLOCKED_DOMAINS = stringSetPreferencesKey("custom_blocked_domains")
        val UNINSTALL_PROTECTION_ENABLED = booleanPreferencesKey("uninstall_protection_enabled")
        val LOCKED_PACKAGES = stringSetPreferencesKey("locked_packages")
        val RELOCK_TIMING = stringPreferencesKey("relock_timing")
        val THEME_MODE = stringPreferencesKey("theme_mode")
        val FAILED_ATTEMPTS = intPreferencesKey("failed_attempts")
        val LOCKOUT_UNTIL_MS = longPreferencesKey("lockout_until_ms")
        val LOCKOUT_UNTIL_ELAPSED_MS = longPreferencesKey("lockout_until_elapsed_ms")
    }

    val preferencesFlow: Flow<SafeLockPreferences> = context.safeLockDataStore.data.map { prefs ->
        SafeLockPreferences(
            onboardingCompleted = prefs[Keys.ONBOARDING_COMPLETED] ?: false,
            authMethod = AuthMethod.fromName(prefs[Keys.AUTH_METHOD]),
            pinHash = prefs[Keys.PIN_HASH] ?: "",
            pinSalt = prefs[Keys.PIN_SALT] ?: "",
            pinLength = prefs[Keys.PIN_LENGTH] ?: 4,
            securityQuestion = prefs[Keys.SECURITY_QUESTION] ?: "",
            answerHash = prefs[Keys.ANSWER_HASH] ?: "",
            answerSalt = prefs[Keys.ANSWER_SALT] ?: "",
            secondaryQuestion = prefs[Keys.SECONDARY_QUESTION] ?: "",
            secondaryAnswerHash = prefs[Keys.SECONDARY_ANSWER_HASH] ?: "",
            secondaryAnswerSalt = prefs[Keys.SECONDARY_ANSWER_SALT] ?: "",
            fingerprintEnabled = prefs[Keys.FINGERPRINT_ENABLED] ?: false,
            faceUnlockEnabled = prefs[Keys.FACE_UNLOCK_ENABLED] ?: false,
            allowWeakFaceBiometric = prefs[Keys.ALLOW_WEAK_FACE] ?: true,
            protectionEnabled = prefs[Keys.PROTECTION_ENABLED] ?: false,
            websiteBlockingEnabled = prefs[Keys.WEBSITE_BLOCKING_ENABLED] ?: true,
            blockSearchKeywords = prefs[Keys.BLOCK_SEARCH_KEYWORDS] ?: false,
            customBlockedDomains = prefs[Keys.CUSTOM_BLOCKED_DOMAINS] ?: emptySet(),
            uninstallProtectionEnabled = prefs[Keys.UNINSTALL_PROTECTION_ENABLED] ?: true,
            lockedPackages = prefs[Keys.LOCKED_PACKAGES] ?: emptySet(),
            relockTiming = RelockTiming.fromName(prefs[Keys.RELOCK_TIMING]),
            themeMode = AppThemeMode.fromName(prefs[Keys.THEME_MODE]),
            failedAttempts = prefs[Keys.FAILED_ATTEMPTS] ?: 0,
            lockoutUntilEpochMs = prefs[Keys.LOCKOUT_UNTIL_MS] ?: 0L,
            lockoutUntilElapsedMs = prefs[Keys.LOCKOUT_UNTIL_ELAPSED_MS] ?: 0L
        )
    }

    suspend fun currentPreferences(): SafeLockPreferences = preferencesFlow.first()

    suspend fun saveSetupAndRecovery(
        authMethod: AuthMethod,
        secretHash: SaltedHash,
        pinLength: Int,
        question1: String,
        answer1Hash: SaltedHash,
        question2: String,
        answer2Hash: SaltedHash,
        fingerprintEnabled: Boolean,
        faceUnlockEnabled: Boolean
    ) {
        context.safeLockDataStore.edit { prefs ->
            prefs[Keys.AUTH_METHOD] = authMethod.name
            prefs[Keys.PIN_HASH] = secretHash.hashBase64
            prefs[Keys.PIN_SALT] = secretHash.saltBase64
            prefs[Keys.PIN_LENGTH] = pinLength
            prefs[Keys.SECURITY_QUESTION] = question1
            prefs[Keys.ANSWER_HASH] = answer1Hash.hashBase64
            prefs[Keys.ANSWER_SALT] = answer1Hash.saltBase64
            prefs[Keys.SECONDARY_QUESTION] = question2
            prefs[Keys.SECONDARY_ANSWER_HASH] = answer2Hash.hashBase64
            prefs[Keys.SECONDARY_ANSWER_SALT] = answer2Hash.saltBase64
            prefs[Keys.FINGERPRINT_ENABLED] = fingerprintEnabled
            prefs[Keys.FACE_UNLOCK_ENABLED] = faceUnlockEnabled
            prefs[Keys.FAILED_ATTEMPTS] = 0
            prefs[Keys.LOCKOUT_UNTIL_MS] = 0L
            prefs[Keys.LOCKOUT_UNTIL_ELAPSED_MS] = 0L
        }
    }

    suspend fun updateCredential(authMethod: AuthMethod, secretHash: SaltedHash, pinLength: Int) {
        context.safeLockDataStore.edit { prefs ->
            prefs[Keys.AUTH_METHOD] = authMethod.name
            prefs[Keys.PIN_HASH] = secretHash.hashBase64
            prefs[Keys.PIN_SALT] = secretHash.saltBase64
            prefs[Keys.PIN_LENGTH] = pinLength
            prefs[Keys.FAILED_ATTEMPTS] = 0
            prefs[Keys.LOCKOUT_UNTIL_MS] = 0L
            prefs[Keys.LOCKOUT_UNTIL_ELAPSED_MS] = 0L
        }
    }

    suspend fun updateRecoveryQuestions(
        question1: String,
        answer1Hash: SaltedHash,
        question2: String,
        answer2Hash: SaltedHash
    ) {
        context.safeLockDataStore.edit { prefs ->
            prefs[Keys.SECURITY_QUESTION] = question1
            prefs[Keys.ANSWER_HASH] = answer1Hash.hashBase64
            prefs[Keys.ANSWER_SALT] = answer1Hash.saltBase64
            prefs[Keys.SECONDARY_QUESTION] = question2
            prefs[Keys.SECONDARY_ANSWER_HASH] = answer2Hash.hashBase64
            prefs[Keys.SECONDARY_ANSWER_SALT] = answer2Hash.saltBase64
        }
    }

    suspend fun setOnboardingCompleted(completed: Boolean) {
        context.safeLockDataStore.edit { it[Keys.ONBOARDING_COMPLETED] = completed }
    }

    suspend fun setFingerprintEnabled(enabled: Boolean) {
        context.safeLockDataStore.edit { it[Keys.FINGERPRINT_ENABLED] = enabled }
    }

    suspend fun setFaceUnlockEnabled(enabled: Boolean) {
        context.safeLockDataStore.edit { it[Keys.FACE_UNLOCK_ENABLED] = enabled }
    }

    suspend fun setAllowWeakFaceBiometric(enabled: Boolean) {
        context.safeLockDataStore.edit { it[Keys.ALLOW_WEAK_FACE] = enabled }
    }

    suspend fun setProtectionEnabled(enabled: Boolean) {
        context.safeLockDataStore.edit { it[Keys.PROTECTION_ENABLED] = enabled }
    }

    suspend fun setWebsiteBlockingEnabled(enabled: Boolean) {
        context.safeLockDataStore.edit { it[Keys.WEBSITE_BLOCKING_ENABLED] = enabled }
    }

    suspend fun setBlockSearchKeywords(enabled: Boolean) {
        context.safeLockDataStore.edit { it[Keys.BLOCK_SEARCH_KEYWORDS] = enabled }
    }

    suspend fun setCustomBlockedDomains(domains: Set<String>) {
        context.safeLockDataStore.edit { it[Keys.CUSTOM_BLOCKED_DOMAINS] = domains }
    }

    suspend fun setUninstallProtectionEnabled(enabled: Boolean) {
        context.safeLockDataStore.edit { it[Keys.UNINSTALL_PROTECTION_ENABLED] = enabled }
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

    suspend fun recordFailedAttempt(nowEpochMs: Long, nowElapsedMs: Long = SystemClock.elapsedRealtime()): Long {
        var resultingLockout = 0L
        context.safeLockDataStore.edit { prefs ->
            val nextCount = (prefs[Keys.FAILED_ATTEMPTS] ?: 0) + 1
            if (nextCount >= MAX_FAILED_ATTEMPTS) {
                resultingLockout = nowEpochMs + LOCKOUT_DURATION_MS
                prefs[Keys.FAILED_ATTEMPTS] = 0
                prefs[Keys.LOCKOUT_UNTIL_MS] = resultingLockout
                prefs[Keys.LOCKOUT_UNTIL_ELAPSED_MS] = nowElapsedMs + LOCKOUT_DURATION_MS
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
            prefs[Keys.LOCKOUT_UNTIL_ELAPSED_MS] = 0L
        }
    }

    companion object {
        const val MAX_FAILED_ATTEMPTS = 5
        const val LOCKOUT_DURATION_MS = 30_000L

        /**
         * Pure JVM helper computing remaining lockout seconds using the stricter of wall-clock
         * and monotonic elapsed-realtime clocks (ignoring impossible stale elapsed values after reboot).
         */
        fun computeRemainingSeconds(
            lockoutUntilEpochMs: Long,
            nowEpochMs: Long,
            lockoutUntilElapsedMs: Long,
            nowElapsedMs: Long
        ): Int {
            val epochDiff = lockoutUntilEpochMs - nowEpochMs
            val monoRawDiff = lockoutUntilElapsedMs - nowElapsedMs
            val validMonoDiff = if (lockoutUntilElapsedMs > 0L && monoRawDiff in 1L..LOCKOUT_DURATION_MS) {
                monoRawDiff
            } else {
                0L
            }
            val diff = maxOf(epochDiff, validMonoDiff)
            if (diff <= 0L) return 0
            return ((diff + 999L) / 1000L).toInt()
        }
    }
}
