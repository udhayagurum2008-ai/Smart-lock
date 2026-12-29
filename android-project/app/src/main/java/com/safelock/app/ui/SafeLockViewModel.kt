package com.safelock.app.ui

import android.app.Application
import android.os.SystemClock
import androidx.lifecycle.AndroidViewModel
import androidx.lifecycle.viewModelScope
import com.safelock.app.data.AppRepository
import com.safelock.app.data.AppThemeMode
import com.safelock.app.data.AuthMethod
import com.safelock.app.data.LaunchableApp
import com.safelock.app.data.RelockTiming
import com.safelock.app.data.SafeLockDataStore
import com.safelock.app.data.SafeLockPreferences
import com.safelock.app.security.BiometricAvailability
import com.safelock.app.security.BiometricHelper
import com.safelock.app.security.CryptoHelper
import com.safelock.app.service.AppLockService
import com.safelock.app.service.LockOverlayManager
import com.safelock.app.service.LockSessionManager
import com.safelock.app.service.SafeLockAccessibilityService
import com.safelock.app.service.WebsiteDomainMatcher
import com.safelock.app.system.PermissionChecker
import com.safelock.app.system.PermissionStatus
import kotlinx.coroutines.Dispatchers
import kotlinx.coroutines.delay
import kotlinx.coroutines.flow.MutableStateFlow
import kotlinx.coroutines.flow.StateFlow
import kotlinx.coroutines.flow.asStateFlow
import kotlinx.coroutines.flow.update
import kotlinx.coroutines.isActive
import kotlinx.coroutines.launch
import kotlinx.coroutines.withContext

enum class AppFilter { ALL, LOCKED }

enum class LockContextKind { APP, SELF, WEBSITE, UNINSTALL }

enum class AppDestination {
    WELCOME,
    PIN_SETUP,
    PERMISSIONS,
    SELF_LOCK,
    HOME,
    SETTINGS
}

data class SafeLockUiState(
    val isLoadingPrefs: Boolean = true,
    val prefs: SafeLockPreferences = SafeLockPreferences(),
    val permissions: PermissionStatus = PermissionStatus(),
    val biometricAvailability: BiometricAvailability = BiometricAvailability.NO_HARDWARE,
    val apps: List<LaunchableApp> = emptyList(),
    val isLoadingApps: Boolean = true,
    val searchQuery: String = "",
    val filter: AppFilter = AppFilter.ALL,
    val destination: AppDestination = AppDestination.WELCOME,
    val isSelfAuthenticated: Boolean = false,
    val lockoutRemainingSeconds: Int = 0,
    val isAppLockServiceRunning: Boolean = false,
    val isAccessibilityServiceRunning: Boolean = false,
    val serviceStatusError: String? = null
) {
    val isLockedOut: Boolean get() = lockoutRemainingSeconds > 0
    val isAnyLockEngineActive: Boolean
        get() = isAppLockServiceRunning || isAccessibilityServiceRunning
}

class SafeLockViewModel(application: Application) : AndroidViewModel(application) {

    private val appContext = application.applicationContext
    private val dataStore = SafeLockDataStore(appContext)
    private val appRepository = AppRepository(appContext)
    val biometricHelper = BiometricHelper()

    private val _uiState = MutableStateFlow(SafeLockUiState())
    val uiState: StateFlow<SafeLockUiState> = _uiState.asStateFlow()

    @Volatile
    private var suppressSelfLockUntilElapsedMs: Long = 0L

    init {
        observePreferences()
        observeEngineStatus()
        observePackageChanges()
        startLockoutTicker()
        refreshSystemStatus()
        refreshInstalledApps()
    }

    private fun observePreferences() {
        viewModelScope.launch {
            dataStore.preferencesFlow.collect { prefs ->
                val bio = biometricHelper.checkAvailability(appContext, prefs.allowWeakFaceBiometric)
                _uiState.update { state ->
                    val nextDestination = when {
                        state.isLoadingPrefs && !prefs.hasPin -> AppDestination.WELCOME
                        state.isLoadingPrefs && prefs.hasPin && !prefs.onboardingCompleted ->
                            AppDestination.PERMISSIONS
                        state.isLoadingPrefs && prefs.hasPin -> AppDestination.SELF_LOCK
                        else -> state.destination
                    }
                    state.copy(
                        isLoadingPrefs = false,
                        prefs = prefs,
                        biometricAvailability = bio,
                        destination = nextDestination,
                        lockoutRemainingSeconds = computeRemainingSeconds(prefs)
                    )
                }
            }
        }
    }

    private fun observeEngineStatus() {
        viewModelScope.launch {
            AppLockService.isRunning.collect { running ->
                _uiState.update { it.copy(isAppLockServiceRunning = running) }
            }
        }
        viewModelScope.launch {
            SafeLockAccessibilityService.isRunning.collect { running ->
                _uiState.update { it.copy(isAccessibilityServiceRunning = running) }
            }
        }
    }

    private fun observePackageChanges() {
        viewModelScope.launch {
            appRepository.packageChangesFlow().collect {
                refreshInstalledApps()
            }
        }
    }

    private fun startLockoutTicker() {
        viewModelScope.launch {
            while (isActive) {
                val prefs = _uiState.value.prefs
                val remaining = computeRemainingSeconds(prefs)
                if (remaining != _uiState.value.lockoutRemainingSeconds) {
                    _uiState.update { it.copy(lockoutRemainingSeconds = remaining) }
                    if (remaining == 0 && (prefs.lockoutUntilEpochMs > 0L || prefs.lockoutUntilElapsedMs > 0L)) {
                        dataStore.clearLockoutState()
                    }
                }
                delay(500L)
            }
        }
    }

    fun refreshSystemStatus() {
        val perms = PermissionChecker.checkAll(appContext)
        val bio = biometricHelper.checkAvailability(appContext, _uiState.value.prefs.allowWeakFaceBiometric)
        _uiState.update {
            it.copy(
                permissions = perms,
                biometricAvailability = bio,
                isAccessibilityServiceRunning = SafeLockAccessibilityService.isRunning.value || perms.accessibilityGranted,
                isAppLockServiceRunning = AppLockService.isRunning.value
            )
        }
    }

    fun ensureServiceRunningIfNeeded() {
        viewModelScope.launch {
            val prefs = dataStore.currentPreferences()
            val perms = PermissionChecker.checkAll(appContext)
            if (prefs.protectionEnabled && perms.allRequiredGranted && !AppLockService.isRunning.value) {
                val started = AppLockService.start(appContext)
                _uiState.update {
                    it.copy(
                        serviceStatusError = if (started) null else "Android prevented background service start. Tap Restart or enable Accessibility."
                    )
                }
            }
        }
    }

    fun refreshInstalledApps() {
        viewModelScope.launch {
            _uiState.update { it.copy(isLoadingApps = true) }
            val loaded = appRepository.loadLaunchableApps()
            dataStore.pruneUninstalledPackages(loaded.map { it.packageName }.toSet())
            _uiState.update { it.copy(apps = loaded, isLoadingApps = false) }
        }
    }

    fun resolveApp(packageName: String): LaunchableApp? = appRepository.resolveApp(packageName)

    fun navigateTo(destination: AppDestination) {
        _uiState.update { it.copy(destination = destination) }
    }

    fun completeOnboardingSetup(
        authMethod: AuthMethod,
        secret: String,
        pinLength: Int,
        question1: String,
        answer1: String,
        question2: String,
        answer2: String,
        enableFingerprint: Boolean,
        enableFace: Boolean
    ) {
        viewModelScope.launch {
            val secretHash = withContext(Dispatchers.Default) { CryptoHelper.hashSecret(secret) }
            val a1Hash = withContext(Dispatchers.Default) {
                CryptoHelper.hashSecret(CryptoHelper.normalizeSecurityAnswer(answer1))
            }
            val a2Hash = withContext(Dispatchers.Default) {
                CryptoHelper.hashSecret(CryptoHelper.normalizeSecurityAnswer(answer2))
            }
            val bioOk = _uiState.value.biometricAvailability == BiometricAvailability.AVAILABLE

            dataStore.saveSetupAndRecovery(
                authMethod = authMethod,
                secretHash = secretHash,
                pinLength = if (authMethod == AuthMethod.PIN) pinLength else 4,
                question1 = question1.trim(),
                answer1Hash = a1Hash,
                question2 = question2.trim(),
                answer2Hash = a2Hash,
                fingerprintEnabled = enableFingerprint && bioOk,
                faceUnlockEnabled = enableFace && bioOk
            )
            _uiState.update {
                it.copy(
                    isSelfAuthenticated = true,
                    destination = AppDestination.PERMISSIONS
                )
            }
        }
    }

    fun finishPermissionsOnboarding() {
        viewModelScope.launch {
            dataStore.setOnboardingCompleted(true)
            val perms = PermissionChecker.checkAll(appContext)
            var errorMsg: String? = null
            if (perms.allRequiredGranted) {
                // CRITICAL: persist protectionEnabled = true BEFORE starting AppLockService
                // so onCreate() never reads stale false and stops itself!
                dataStore.setProtectionEnabled(true)
                val started = AppLockService.start(appContext)
                if (!started) {
                    dataStore.setProtectionEnabled(false)
                    errorMsg = "Could not start AppLockService. Please check battery & permissions."
                }
            }
            _uiState.update {
                it.copy(
                    permissions = perms,
                    isSelfAuthenticated = true,
                    destination = AppDestination.HOME,
                    serviceStatusError = errorMsg
                )
            }
        }
    }

    suspend fun verifySecret(secret: String): Boolean {
        val prefs = dataStore.currentPreferences()
        val nowEpoch = System.currentTimeMillis()
        val nowElapsed = SystemClock.elapsedRealtime()
        if (computeRemainingSeconds(prefs, nowEpoch, nowElapsed) > 0) return false

        val matched = withContext(Dispatchers.Default) {
            CryptoHelper.verifySecret(secret, prefs.pinHash, prefs.pinSalt)
        }
        if (matched) {
            dataStore.clearLockoutState()
            return true
        }
        dataStore.recordFailedAttempt(nowEpoch, nowElapsed)
        return false
    }

    suspend fun verifySecurityAnswers(answer1: String, answer2: String): Boolean {
        val prefs = dataStore.currentPreferences()
        val nowEpoch = System.currentTimeMillis()
        val nowElapsed = SystemClock.elapsedRealtime()
        if (computeRemainingSeconds(prefs, nowEpoch, nowElapsed) > 0) return false

        val ok1 = withContext(Dispatchers.Default) {
            CryptoHelper.verifySecret(
                CryptoHelper.normalizeSecurityAnswer(answer1),
                prefs.answerHash,
                prefs.answerSalt
            )
        }
        val ok2 = if (prefs.hasSecondaryQuestion) {
            withContext(Dispatchers.Default) {
                CryptoHelper.verifySecret(
                    CryptoHelper.normalizeSecurityAnswer(answer2),
                    prefs.secondaryAnswerHash,
                    prefs.secondaryAnswerSalt
                )
            }
        } else {
            true
        }

        if (ok1 && ok2) {
            dataStore.clearLockoutState()
            return true
        }
        dataStore.recordFailedAttempt(nowEpoch, nowElapsed)
        return false
    }

    fun updateCredential(authMethod: AuthMethod, newSecret: String) {
        viewModelScope.launch {
            val hash = withContext(Dispatchers.Default) { CryptoHelper.hashSecret(newSecret) }
            val nextLen = if (authMethod == AuthMethod.PIN) newSecret.length else _uiState.value.prefs.pinLength
            dataStore.updateCredential(authMethod, hash, nextLen)
        }
    }

    fun updateRecoveryQuestions(q1: String, a1: String, q2: String, a2: String) {
        viewModelScope.launch {
            val h1 = withContext(Dispatchers.Default) {
                CryptoHelper.hashSecret(CryptoHelper.normalizeSecurityAnswer(a1))
            }
            val h2 = withContext(Dispatchers.Default) {
                CryptoHelper.hashSecret(CryptoHelper.normalizeSecurityAnswer(a2))
            }
            dataStore.updateRecoveryQuestions(q1.trim(), h1, q2.trim(), h2)
        }
    }

    fun markSelfAuthenticated() {
        _uiState.update {
            it.copy(
                isSelfAuthenticated = true,
                destination = AppDestination.HOME
            )
        }
    }

    fun suppressNextSelfLock(durationMs: Long = 60_000L) {
        suppressSelfLockUntilElapsedMs = SystemClock.elapsedRealtime() + durationMs
    }

    fun clearSelfLockSuppression() {
        suppressSelfLockUntilElapsedMs = 0L
    }

    fun requireSelfAuthOnBackground() {
        val now = SystemClock.elapsedRealtime()
        if (now < suppressSelfLockUntilElapsedMs) {
            return
        }
        val prefs = _uiState.value.prefs
        if (prefs.hasPin && prefs.onboardingCompleted) {
            _uiState.update {
                it.copy(
                    isSelfAuthenticated = false,
                    destination = AppDestination.SELF_LOCK
                )
            }
        }
    }

    fun setProtectionEnabled(enabled: Boolean) {
        viewModelScope.launch {
            val perms = PermissionChecker.checkAll(appContext)
            if (enabled && !perms.allRequiredGranted) {
                _uiState.update {
                    it.copy(permissions = perms, destination = AppDestination.PERMISSIONS)
                }
                return@launch
            }
            if (enabled) {
                // CRITICAL: persist protectionEnabled = true BEFORE starting AppLockService!
                dataStore.setProtectionEnabled(true)
                val started = AppLockService.start(appContext)
                if (!started) {
                    dataStore.setProtectionEnabled(false)
                    _uiState.update {
                        it.copy(serviceStatusError = "Android blocked starting AppLockService. Enable Unrestricted Battery and Accessibility.")
                    }
                } else {
                    _uiState.update { it.copy(serviceStatusError = null) }
                }
            } else {
                dataStore.setProtectionEnabled(false)
                LockOverlayManager.hide(appContext)
                LockSessionManager.clearAll()
                AppLockService.stop(appContext)
                _uiState.update { it.copy(serviceStatusError = null) }
            }
        }
    }

    fun toggleAppLocked(packageName: String, locked: Boolean) {
        viewModelScope.launch {
            dataStore.togglePackageLocked(packageName, locked)
            if (locked) {
                // Immediately ensure locking engine is running if user enables protection.
                val prefs = dataStore.currentPreferences()
                val perms = PermissionChecker.checkAll(appContext)
                if (prefs.protectionEnabled && perms.allRequiredGranted && !AppLockService.isRunning.value) {
                    AppLockService.start(appContext)
                }
            }
        }
    }

    fun setSearchQuery(query: String) {
        _uiState.update { it.copy(searchQuery = query) }
    }

    fun setFilter(filter: AppFilter) {
        _uiState.update { it.copy(filter = filter) }
    }

    fun setFingerprintEnabled(enabled: Boolean) {
        viewModelScope.launch { dataStore.setFingerprintEnabled(enabled) }
    }

    fun setFaceUnlockEnabled(enabled: Boolean) {
        viewModelScope.launch { dataStore.setFaceUnlockEnabled(enabled) }
    }

    fun setAllowWeakFaceBiometric(enabled: Boolean) {
        viewModelScope.launch {
            dataStore.setAllowWeakFaceBiometric(enabled)
            refreshSystemStatus()
        }
    }

    fun setWebsiteBlockingEnabled(enabled: Boolean) {
        viewModelScope.launch { dataStore.setWebsiteBlockingEnabled(enabled) }
    }

    fun setBlockSearchKeywords(enabled: Boolean) {
        viewModelScope.launch { dataStore.setBlockSearchKeywords(enabled) }
    }

    fun addCustomBlockedDomain(domain: String) {
        val cleaned = WebsiteDomainMatcher.normalizeDomain(domain)
        if (!cleaned.contains('.') || cleaned.length < 4) return
        viewModelScope.launch {
            val next = _uiState.value.prefs.customBlockedDomains + cleaned
            dataStore.setCustomBlockedDomains(next)
        }
    }

    fun removeCustomBlockedDomain(domain: String) {
        viewModelScope.launch {
            val next = _uiState.value.prefs.customBlockedDomains - domain
            dataStore.setCustomBlockedDomains(next)
        }
    }

    fun setUninstallProtectionEnabled(enabled: Boolean) {
        viewModelScope.launch { dataStore.setUninstallProtectionEnabled(enabled) }
    }

    fun setRelockTiming(timing: RelockTiming) {
        viewModelScope.launch { dataStore.setRelockTiming(timing) }
    }

    fun setThemeMode(mode: AppThemeMode) {
        viewModelScope.launch { dataStore.setThemeMode(mode) }
    }

    private fun computeRemainingSeconds(
        prefs: SafeLockPreferences,
        nowEpochMs: Long = System.currentTimeMillis(),
        nowElapsedMs: Long = SystemClock.elapsedRealtime()
    ): Int {
        return SafeLockDataStore.computeRemainingSeconds(
            lockoutUntilEpochMs = prefs.lockoutUntilEpochMs,
            nowEpochMs = nowEpochMs,
            lockoutUntilElapsedMs = prefs.lockoutUntilElapsedMs,
            nowElapsedMs = nowElapsedMs
        )
    }
}
