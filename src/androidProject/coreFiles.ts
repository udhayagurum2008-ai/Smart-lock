import type { AndroidSourceFile } from './types';

export const CORE_AND_SERVICE_FILES: AndroidSourceFile[] = [
  {
    path: 'app/src/main/java/com/safelock/app/SafeLockApplication.kt',
    category: 'Locking Service',
    language: 'kotlin',
    summary: 'Application subclass that initializes the low-priority notification channel for the foreground service.',
    content: `package com.safelock.app

import android.app.Application
import android.app.NotificationChannel
import android.app.NotificationManager

class SafeLockApplication : Application() {

    override fun onCreate() {
        super.onCreate()
        createProtectionNotificationChannel()
    }

    private fun createProtectionNotificationChannel() {
        val channel = NotificationChannel(
            PROTECTION_CHANNEL_ID,
            getString(R.string.channel_protection_name),
            NotificationManager.IMPORTANCE_LOW
        ).apply {
            description = getString(R.string.channel_protection_desc)
            setShowBadge(false)
            enableLights(false)
            enableVibration(false)
        }
        val manager = getSystemService(NotificationManager::class.java)
        manager.createNotificationChannel(channel)
    }

    companion object {
        const val PROTECTION_CHANNEL_ID = "safelock_protection_channel"
        const val PROTECTION_NOTIFICATION_ID = 1001
    }
}
`,
  },
  {
    path: 'app/src/main/java/com/safelock/app/security/CryptoHelper.kt',
    category: 'Security & Data',
    language: 'kotlin',
    summary: 'PBKDF2WithHmacSHA256 salted hashing (120,000 iterations) with constant-time verification.',
    content: `package com.safelock.app.security

import android.util.Base64
import java.security.MessageDigest
import java.security.SecureRandom
import javax.crypto.SecretKeyFactory
import javax.crypto.spec.PBEKeySpec

data class SaltedHash(
    val hashBase64: String,
    val saltBase64: String
)

object CryptoHelper {
    private const val ALGORITHM = "PBKDF2WithHmacSHA256"
    private const val ITERATIONS = 120_000
    private const val KEY_LENGTH_BITS = 256
    private const val SALT_BYTES = 16

    fun hashSecret(secret: String): SaltedHash {
        val salt = ByteArray(SALT_BYTES)
        SecureRandom().nextBytes(salt)
        val derived = deriveKey(secret, salt)
        return SaltedHash(
            hashBase64 = Base64.encodeToString(derived, Base64.NO_WRAP),
            saltBase64 = Base64.encodeToString(salt, Base64.NO_WRAP)
        )
    }

    fun verifySecret(secret: String, expectedHashBase64: String, saltBase64: String): Boolean {
        if (expectedHashBase64.isBlank() || saltBase64.isBlank()) return false
        return try {
            val salt = Base64.decode(saltBase64, Base64.NO_WRAP)
            val expectedHash = Base64.decode(expectedHashBase64, Base64.NO_WRAP)
            val actualHash = deriveKey(secret, salt)
            MessageDigest.isEqual(actualHash, expectedHash)
        } catch (_: IllegalArgumentException) {
            false
        }
    }

    fun normalizeSecurityAnswer(answer: String): String {
        return answer.trim().lowercase()
    }

    private fun deriveKey(secret: String, salt: ByteArray): ByteArray {
        val chars = secret.toCharArray()
        val spec = PBEKeySpec(chars, salt, ITERATIONS, KEY_LENGTH_BITS)
        return try {
            SecretKeyFactory.getInstance(ALGORITHM).generateSecret(spec).encoded
        } finally {
            spec.clearPassword()
            chars.fill('\\u0000')
        }
    }
}
`,
  },
  {
    path: 'app/src/main/java/com/safelock/app/data/SafeLockDataStore.kt',
    category: 'Security & Data',
    language: 'kotlin',
    summary: 'Preferences DataStore persisting salted PIN/answer hashes, locked packages, persistent 30s lockout, relock timing, and theme.',
    content: `package com.safelock.app.data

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
`,
  },
  {
    path: 'app/src/main/java/com/safelock/app/security/BiometricHelper.kt',
    category: 'Security & Data',
    language: 'kotlin',
    summary: 'BiometricPrompt wrapper enforcing BIOMETRIC_STRONG, Use PIN fallback, single-prompt guard, and enrolment settings intent.',
    content: `package com.safelock.app.security

import android.content.Context
import android.content.Intent
import android.os.Build
import android.provider.Settings
import androidx.biometric.BiometricManager
import androidx.biometric.BiometricPrompt
import androidx.core.content.ContextCompat
import androidx.fragment.app.FragmentActivity
import java.util.concurrent.atomic.AtomicBoolean

enum class BiometricAvailability {
    AVAILABLE,
    NONE_ENROLLED,
    NO_HARDWARE
}

class BiometricHelper {

    private val isPromptActive = AtomicBoolean(false)

    fun checkAvailability(context: Context): BiometricAvailability {
        val manager = BiometricManager.from(context)
        return when (manager.canAuthenticate(BiometricManager.Authenticators.BIOMETRIC_STRONG)) {
            BiometricManager.BIOMETRIC_SUCCESS -> BiometricAvailability.AVAILABLE
            BiometricManager.BIOMETRIC_ERROR_NONE_ENROLLED -> BiometricAvailability.NONE_ENROLLED
            else -> BiometricAvailability.NO_HARDWARE
        }
    }

    fun showPrompt(
        activity: FragmentActivity,
        title: String,
        subtitle: String,
        onSuccess: () -> Unit,
        onFallbackOrError: (message: String?) -> Unit
    ) {
        if (checkAvailability(activity) != BiometricAvailability.AVAILABLE) return
        if (!isPromptActive.compareAndSet(false, true)) return

        val executor = ContextCompat.getMainExecutor(activity)
        val callback = object : BiometricPrompt.AuthenticationCallback() {
            override fun onAuthenticationSucceeded(result: BiometricPrompt.AuthenticationResult) {
                isPromptActive.set(false)
                onSuccess()
            }

            override fun onAuthenticationError(errorCode: Int, errString: CharSequence) {
                isPromptActive.set(false)
                val userMessage = when (errorCode) {
                    BiometricPrompt.ERROR_NEGATIVE_BUTTON,
                    BiometricPrompt.ERROR_USER_CANCELED,
                    BiometricPrompt.ERROR_CANCELED -> null
                    BiometricPrompt.ERROR_LOCKOUT,
                    BiometricPrompt.ERROR_LOCKOUT_PERMANENT ->
                        "Fingerprint temporarily locked by Android. Use your PIN."
                    else -> errString.toString()
                }
                onFallbackOrError(userMessage)
            }

            override fun onAuthenticationFailed() {
                // Keep prompt open for retry; app remains locked
            }
        }

        val promptInfo = BiometricPrompt.PromptInfo.Builder()
            .setTitle(title)
            .setSubtitle(subtitle)
            .setAllowedAuthenticators(BiometricManager.Authenticators.BIOMETRIC_STRONG)
            .setNegativeButtonText("Use PIN")
            .setConfirmationRequired(false)
            .build()

        try {
            BiometricPrompt(activity, executor, callback).authenticate(promptInfo)
        } catch (_: Exception) {
            isPromptActive.set(false)
            onFallbackOrError("Biometric prompt unavailable. Enter your PIN.")
        }
    }

    fun buildEnrollIntent(): Intent {
        return if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.R) {
            Intent(Settings.ACTION_BIOMETRIC_ENROLL).apply {
                putExtra(
                    Settings.EXTRA_BIOMETRIC_AUTHENTICATORS_ALLOWED,
                    BiometricManager.Authenticators.BIOMETRIC_STRONG
                )
            }
        } else {
            Intent(Settings.ACTION_SECURITY_SETTINGS)
        }
    }
}
`,
  },
  {
    path: 'app/src/main/java/com/safelock/app/system/PermissionChecker.kt',
    category: 'Locking Service',
    language: 'kotlin',
    summary: 'Live runtime checks and Settings intents for Usage Access, Display Over Other Apps, Notifications, and Battery Optimisation.',
    content: `package com.safelock.app.system

import android.Manifest
import android.app.AppOpsManager
import android.content.Context
import android.content.Intent
import android.content.pm.PackageManager
import android.net.Uri
import android.os.Build
import android.os.PowerManager
import android.os.Process
import android.provider.Settings
import androidx.core.content.ContextCompat

data class PermissionStatus(
    val usageAccessGranted: Boolean = false,
    val overlayGranted: Boolean = false,
    val notificationsGranted: Boolean = true,
    val batteryOptimizationIgnored: Boolean = false
) {
    val allRequiredGranted: Boolean
        get() = usageAccessGranted && overlayGranted && notificationsGranted
    val allRecommendedGranted: Boolean
        get() = allRequiredGranted && batteryOptimizationIgnored
}

object PermissionChecker {

    fun checkAll(context: Context): PermissionStatus {
        return PermissionStatus(
            usageAccessGranted = hasUsageAccess(context),
            overlayGranted = Settings.canDrawOverlays(context),
            notificationsGranted = hasNotificationPermission(context),
            batteryOptimizationIgnored = isIgnoringBatteryOptimizations(context)
        )
    }

    fun hasUsageAccess(context: Context): Boolean {
        val appOps = context.getSystemService(Context.APP_OPS_SERVICE) as AppOpsManager
        val mode = if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.Q) {
            appOps.unsafeCheckOpNoThrow(
                AppOpsManager.OPSTR_GET_USAGE_STATS,
                Process.myUid(),
                context.packageName
            )
        } else {
            @Suppress("DEPRECATION")
            appOps.checkOpNoThrow(
                AppOpsManager.OPSTR_GET_USAGE_STATS,
                Process.myUid(),
                context.packageName
            )
        }
        return mode == AppOpsManager.MODE_ALLOWED
    }

    fun hasNotificationPermission(context: Context): Boolean {
        return if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.TIRAMISU) {
            ContextCompat.checkSelfPermission(
                context,
                Manifest.permission.POST_NOTIFICATIONS
            ) == PackageManager.PERMISSION_GRANTED
        } else {
            true
        }
    }

    fun isIgnoringBatteryOptimizations(context: Context): Boolean {
        val pm = context.getSystemService(Context.POWER_SERVICE) as PowerManager
        return pm.isIgnoringBatteryOptimizations(context.packageName)
    }

    fun usageAccessIntent(): Intent = Intent(Settings.ACTION_USAGE_ACCESS_SETTINGS)

    fun overlaySettingsIntent(context: Context): Intent = Intent(
        Settings.ACTION_MANAGE_OVERLAY_PERMISSION,
        Uri.parse("package:\${context.packageName}")
    )

    fun notificationSettingsIntent(context: Context): Intent = Intent(Settings.ACTION_APP_NOTIFICATION_SETTINGS).apply {
        putExtra(Settings.EXTRA_APP_PACKAGE, context.packageName)
    }

    fun batteryOptimizationIntent(context: Context): Intent = Intent(
        Settings.ACTION_REQUEST_IGNORE_BATTERY_OPTIMIZATIONS,
        Uri.parse("package:\${context.packageName}")
    )
}
`,
  },
  {
    path: 'app/src/main/java/com/safelock/app/data/AppRepository.kt',
    category: 'Security & Data',
    language: 'kotlin',
    summary: 'Queries launchable apps using MAIN/LAUNCHER intent filter (excluding SafeLock) and emits live updates on install/uninstall.',
    content: `package com.safelock.app.data

import android.content.BroadcastReceiver
import android.content.Context
import android.content.Intent
import android.content.IntentFilter
import android.content.pm.PackageManager
import android.graphics.drawable.Drawable
import android.os.Build
import kotlinx.coroutines.Dispatchers
import kotlinx.coroutines.channels.awaitClose
import kotlinx.coroutines.flow.Flow
import kotlinx.coroutines.flow.callbackFlow
import kotlinx.coroutines.withContext

data class LaunchableApp(
    val packageName: String,
    val label: String,
    val icon: Drawable
)

class AppRepository(private val context: Context) {

    suspend fun loadLaunchableApps(): List<LaunchableApp> = withContext(Dispatchers.IO) {
        val pm = context.packageManager
        val launcherIntent = Intent(Intent.ACTION_MAIN, null).apply {
            addCategory(Intent.CATEGORY_LAUNCHER)
        }
        val resolveInfos = if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.TIRAMISU) {
            pm.queryIntentActivities(
                launcherIntent,
                PackageManager.ResolveInfoFlags.of(PackageManager.MATCH_ALL.toLong())
            )
        } else {
            @Suppress("DEPRECATION")
            pm.queryIntentActivities(launcherIntent, PackageManager.MATCH_ALL)
        }

        val seenPackages = HashSet<String>()
        resolveInfos.mapNotNull { info ->
            val pkg = info.activityInfo?.packageName ?: return@mapNotNull null
            if (pkg == context.packageName || !seenPackages.add(pkg)) return@mapNotNull null
            LaunchableApp(
                packageName = pkg,
                label = info.loadLabel(pm).toString(),
                icon = info.loadIcon(pm)
            )
        }.sortedBy { it.label.lowercase() }
    }

    fun resolveApp(packageName: String): LaunchableApp? {
        return try {
            val pm = context.packageManager
            val appInfo = pm.getApplicationInfo(packageName, 0)
            LaunchableApp(
                packageName = packageName,
                label = pm.getApplicationLabel(appInfo).toString(),
                icon = pm.getApplicationIcon(appInfo)
            )
        } catch (_: PackageManager.NameNotFoundException) {
            null
        }
    }

    fun packageChangesFlow(): Flow<Unit> = callbackFlow {
        val receiver = object : BroadcastReceiver() {
            override fun onReceive(ctx: Context?, intent: Intent?) {
                trySend(Unit)
            }
        }
        val filter = IntentFilter().apply {
            addAction(Intent.ACTION_PACKAGE_ADDED)
            addAction(Intent.ACTION_PACKAGE_REMOVED)
            addAction(Intent.ACTION_PACKAGE_REPLACED)
            addDataScheme("package")
        }
        if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.TIRAMISU) {
            context.registerReceiver(receiver, filter, Context.RECEIVER_NOT_EXPORTED)
        } else {
            @Suppress("UnspecifiedRegisterReceiverFlag")
            context.registerReceiver(receiver, filter)
        }
        awaitClose {
            runCatching { context.unregisterReceiver(receiver) }
        }
    }
}
`,
  },
  {
    path: 'app/src/main/java/com/safelock/app/service/LockSessionManager.kt',
    category: 'Locking Service',
    language: 'kotlin',
    summary: 'Thread-safe process state tracking unlocked packages, active lock prompt, and relock timing expiry.',
    content: `package com.safelock.app.service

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
`,
  },
  {
    path: 'app/src/main/java/com/safelock/app/service/AppLockService.kt',
    category: 'Locking Service',
    language: 'kotlin',
    summary: 'specialUse Foreground Service polling UsageStatsManager.queryEvents every 300ms while screen is on.',
    content: `package com.safelock.app.service

import android.app.Notification
import android.app.PendingIntent
import android.app.Service
import android.app.usage.UsageEvents
import android.app.usage.UsageStatsManager
import android.content.BroadcastReceiver
import android.content.Context
import android.content.Intent
import android.content.IntentFilter
import android.content.pm.ServiceInfo
import android.os.Build
import android.os.IBinder
import android.os.PowerManager
import androidx.core.app.NotificationCompat
import androidx.core.content.ContextCompat
import com.safelock.app.MainActivity
import com.safelock.app.R
import com.safelock.app.SafeLockApplication
import com.safelock.app.data.SafeLockDataStore
import com.safelock.app.data.SafeLockPreferences
import com.safelock.app.system.PermissionChecker
import kotlinx.coroutines.CoroutineScope
import kotlinx.coroutines.Dispatchers
import kotlinx.coroutines.Job
import kotlinx.coroutines.SupervisorJob
import kotlinx.coroutines.cancel
import kotlinx.coroutines.delay
import kotlinx.coroutines.flow.MutableStateFlow
import kotlinx.coroutines.isActive
import kotlinx.coroutines.launch

class AppLockService : Service() {

    private val serviceScope = CoroutineScope(SupervisorJob() + Dispatchers.Default)
    private lateinit var dataStore: SafeLockDataStore
    private lateinit var usageStatsManager: UsageStatsManager
    private lateinit var powerManager: PowerManager

    private val latestPrefs = MutableStateFlow(SafeLockPreferences())
    private var monitorJob: Job? = null
    private var lastObservedPackage: String? = null

    private val screenReceiver = object : BroadcastReceiver() {
        override fun onReceive(context: Context?, intent: Intent?) {
            when (intent?.action) {
                Intent.ACTION_SCREEN_OFF -> {
                    stopPolling()
                    LockSessionManager.onScreenOff()
                    lastObservedPackage = null
                }
                Intent.ACTION_SCREEN_ON -> {
                    startPollingIfInteractive()
                }
            }
        }
    }

    override fun onCreate() {
        super.onCreate()
        dataStore = SafeLockDataStore(applicationContext)
        usageStatsManager = getSystemService(Context.USAGE_STATS_SERVICE) as UsageStatsManager
        powerManager = getSystemService(Context.POWER_SERVICE) as PowerManager

        registerScreenReceiver()
        startForegroundNotification()

        serviceScope.launch {
            dataStore.preferencesFlow.collect { prefs ->
                latestPrefs.value = prefs
                if (!prefs.protectionEnabled) {
                    LockSessionManager.clearAll()
                    stopSelf()
                }
            }
        }
        startPollingIfInteractive()
    }

    override fun onStartCommand(intent: Intent?, flags: Int, startId: Int): Int {
        startForegroundNotification()
        startPollingIfInteractive()
        return START_STICKY
    }

    override fun onDestroy() {
        stopPolling()
        runCatching { unregisterReceiver(screenReceiver) }
        serviceScope.cancel()
        super.onDestroy()
    }

    override fun onBind(intent: Intent?): IBinder? = null

    private fun startForegroundNotification() {
        val openIntent = Intent(this, MainActivity::class.java).apply {
            flags = Intent.FLAG_ACTIVITY_NEW_TASK or Intent.FLAG_ACTIVITY_SINGLE_TOP
        }
        val pendingIntent = PendingIntent.getActivity(
            this,
            0,
            openIntent,
            PendingIntent.FLAG_UPDATE_CURRENT or PendingIntent.FLAG_IMMUTABLE
        )
        val notification: Notification = NotificationCompat.Builder(
            this,
            SafeLockApplication.PROTECTION_CHANNEL_ID
        )
            .setSmallIcon(android.R.drawable.ic_lock_lock)
            .setContentTitle(getString(R.string.notification_protection_title))
            .setContentText(getString(R.string.notification_protection_body))
            .setOngoing(true)
            .setPriority(NotificationCompat.PRIORITY_LOW)
            .setCategory(NotificationCompat.CATEGORY_SERVICE)
            .setContentIntent(pendingIntent)
            .build()

        if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.UPSIDE_DOWN_CAKE) {
            startForeground(
                SafeLockApplication.PROTECTION_NOTIFICATION_ID,
                notification,
                ServiceInfo.FOREGROUND_SERVICE_TYPE_SPECIAL_USE
            )
        } else {
            startForeground(SafeLockApplication.PROTECTION_NOTIFICATION_ID, notification)
        }
    }

    private fun registerScreenReceiver() {
        val filter = IntentFilter().apply {
            addAction(Intent.ACTION_SCREEN_ON)
            addAction(Intent.ACTION_SCREEN_OFF)
        }
        if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.TIRAMISU) {
            registerReceiver(screenReceiver, filter, Context.RECEIVER_NOT_EXPORTED)
        } else {
            @Suppress("UnspecifiedRegisterReceiverFlag")
            registerReceiver(screenReceiver, filter)
        }
    }

    private fun startPollingIfInteractive() {
        if (!powerManager.isInteractive) return
        if (monitorJob?.isActive == true) return

        monitorJob = serviceScope.launch {
            while (isActive && powerManager.isInteractive) {
                pollForegroundApp()
                delay(POLL_INTERVAL_MS)
            }
        }
    }

    private fun stopPolling() {
        monitorJob?.cancel()
        monitorJob = null
    }

    private fun pollForegroundApp() {
        val prefs = latestPrefs.value
        if (!prefs.protectionEnabled || prefs.lockedPackages.isEmpty()) return
        if (!PermissionChecker.hasUsageAccess(applicationContext)) return

        val foregroundPkg = queryLatestForegroundPackage() ?: return

        // Ignore SafeLock's own package to prevent lock loops
        if (foregroundPkg == applicationContext.packageName) return

        if (foregroundPkg != lastObservedPackage) {
            LockSessionManager.onForegroundAppChanged(
                previousPackage = lastObservedPackage,
                newPackage = foregroundPkg,
                timing = prefs.relockTiming
            )
            lastObservedPackage = foregroundPkg
        }

        if (foregroundPkg in prefs.lockedPackages &&
            !LockSessionManager.isTemporarilyUnlocked(foregroundPkg, prefs.relockTiming) &&
            LockSessionManager.activeLockedPackage != foregroundPkg
        ) {
            LockSessionManager.activeLockedPackage = foregroundPkg
            launchLockScreen(foregroundPkg)
        }
    }

    private fun queryLatestForegroundPackage(): String? {
        val now = System.currentTimeMillis()
        val events = usageStatsManager.queryEvents(now - QUERY_WINDOW_MS, now) ?: return null
        val event = UsageEvents.Event()
        var latestPkg: String? = null
        while (events.hasNextEvent()) {
            events.getNextEvent(event)
            val isResumed = event.eventType == UsageEvents.Event.ACTIVITY_RESUMED ||
                @Suppress("DEPRECATION")
                (event.eventType == UsageEvents.Event.MOVE_TO_FOREGROUND)
            if (isResumed && !event.packageName.isNullOrBlank()) {
                latestPkg = event.packageName
            }
        }
        return latestPkg
    }

    private fun launchLockScreen(targetPackage: String) {
        val lockIntent = Intent(this, MainActivity::class.java).apply {
            action = MainActivity.ACTION_LOCK_APP
            putExtra(MainActivity.EXTRA_LOCKED_PACKAGE, targetPackage)
            addFlags(
                Intent.FLAG_ACTIVITY_NEW_TASK or
                    Intent.FLAG_ACTIVITY_SINGLE_TOP or
                    Intent.FLAG_ACTIVITY_CLEAR_TOP or
                    Intent.FLAG_ACTIVITY_NO_ANIMATION
            )
        }
        runCatching { startActivity(lockIntent) }
    }

    companion object {
        private const val POLL_INTERVAL_MS = 300L
        private const val QUERY_WINDOW_MS = 2_500L

        fun start(context: Context) {
            val intent = Intent(context, AppLockService::class.java)
            ContextCompat.startForegroundService(context, intent)
        }

        fun stop(context: Context) {
            context.stopService(Intent(context, AppLockService::class.java))
        }
    }
}
`,
  },
  {
    path: 'app/src/main/java/com/safelock/app/service/BootReceiver.kt',
    category: 'Locking Service',
    language: 'kotlin',
    summary: 'Restarts AppLockService automatically after device reboot or app update if protection was enabled.',
    content: `package com.safelock.app.service

import android.content.BroadcastReceiver
import android.content.Context
import android.content.Intent
import com.safelock.app.data.SafeLockDataStore
import com.safelock.app.system.PermissionChecker
import kotlinx.coroutines.CoroutineScope
import kotlinx.coroutines.Dispatchers
import kotlinx.coroutines.launch

class BootReceiver : BroadcastReceiver() {

    override fun onReceive(context: Context, intent: Intent?) {
        val action = intent?.action ?: return
        if (action != Intent.ACTION_BOOT_COMPLETED && action != Intent.ACTION_MY_PACKAGE_REPLACED) {
            return
        }

        val pendingResult = goAsync()
        CoroutineScope(Dispatchers.IO).launch {
            try {
                val prefs = SafeLockDataStore(context.applicationContext).currentPreferences()
                if (prefs.protectionEnabled &&
                    prefs.hasPin &&
                    PermissionChecker.hasUsageAccess(context.applicationContext)
                ) {
                    AppLockService.start(context.applicationContext)
                }
            } finally {
                pendingResult.finish()
            }
        }
    }
}
`,
  },
];
