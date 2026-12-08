package com.safelock.app.ui

import android.app.Application
import androidx.lifecycle.AndroidViewModel
import androidx.lifecycle.viewModelScope
import com.safelock.app.data.AppRepository
import com.safelock.app.data.AppThemeMode
import com.safelock.app.data.LaunchableApp
import com.safelock.app.data.RelockTiming
import com.safelock.app.data.SafeLockDataStore
import com.safelock.app.data.SafeLockPreferences
import com.safelock.app.security.BiometricAvailability
import com.safelock.app.security.BiometricHelper
import com.safelock.app.security.CryptoHelper
import com.safelock.app.service.AppLockService
import com.safelock.app.service.LockSessionManager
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
    val lockoutRemainingSeconds: Int = 0
) {
    val isLockedOut: Boolean get() = lockoutRemainingSeconds > 0
}

class SafeLockViewModel(application: Application) : AndroidViewModel(application) {

    private val appContext = application.applicationContext
    private val dataStore = SafeLockDataStore(appContext)
    private val appRepository = AppRepository(appContext)
    val biometricHelper = BiometricHelper()

    private val _uiState = MutableStateFlow(SafeLockUiState())
    val uiState: StateFlow<SafeLockUiState> = _uiState.asStateFlow()

    init {
        observePreferences()
        observePackageChanges()
        startLockoutTicker()
        refreshSystemStatus()
        refreshInstalledApps()
    }

    private fun observePreferences() {
        viewModelScope.launch {
            dataStore.preferencesFlow.collect { prefs ->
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
                        destination = nextDestination,
                        lockoutRemainingSeconds = computeRemainingSeconds(prefs.lockoutUntilEpochMs)
                    )
                }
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
                val until = _uiState.value.prefs.lockoutUntilEpochMs
                val remaining = computeRemainingSeconds(until)
                if (remaining != _uiState.value.lockoutRemainingSeconds) {
                    _uiState.update { it.copy(lockoutRemainingSeconds = remaining) }
                    if (remaining == 0 && until > 0L) {
                        dataStore.clearLockoutState()
                    }
                }
                delay(500L)
            }
        }
    }

    fun refreshSystemStatus() {
        val perms = PermissionChecker.checkAll(appContext)
        val bio = biometricHelper.checkAvailability(appContext)
        _uiState.update { it.copy(permissions = perms, biometricAvailability = bio) }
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

    fun completePinSetup(
        pin: String,
        question: String,
        answer: String,
        enableFingerprint: Boolean
    ) {
        viewModelScope.launch {
            val pinHash = withContext(Dispatchers.Default) { CryptoHelper.hashSecret(pin) }
            val answerHash = withContext(Dispatchers.Default) {
                CryptoHelper.hashSecret(CryptoHelper.normalizeSecurityAnswer(answer))
            }
            val bioAllowed = enableFingerprint &&
                _uiState.value.biometricAvailability == BiometricAvailability.AVAILABLE

            dataStore.savePinAndRecovery(
                pinHash = pinHash,
                pinLength = pin.length,
                question = question.trim(),
                answerHash = answerHash,
                fingerprintEnabled = bioAllowed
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
            if (perms.allRequiredGranted) {
                dataStore.setProtectionEnabled(true)
                AppLockService.start(appContext)
            }
            _uiState.update {
                it.copy(
                    permissions = perms,
                    isSelfAuthenticated = true,
                    destination = AppDestination.HOME
                )
            }
        }
    }

    suspend fun verifyPin(pin: String): Boolean {
        val prefs = dataStore.currentPreferences()
        val now = System.currentTimeMillis()
        if (prefs.lockoutUntilEpochMs > now) return false

        val matched = withContext(Dispatchers.Default) {
            CryptoHelper.verifySecret(pin, prefs.pinHash, prefs.pinSalt)
        }
        if (matched) {
            dataStore.clearLockoutState()
            return true
        }
        dataStore.recordFailedAttempt(now)
        return false
    }

    suspend fun verifySecurityAnswer(answer: String): Boolean {
        val prefs = dataStore.currentPreferences()
        val now = System.currentTimeMillis()
        if (prefs.lockoutUntilEpochMs > now) return false

        val matched = withContext(Dispatchers.Default) {
            CryptoHelper.verifySecret(
                CryptoHelper.normalizeSecurityAnswer(answer),
                prefs.answerHash,
                prefs.answerSalt
            )
        }
        if (matched) {
            dataStore.clearLockoutState()
            return true
        }
        dataStore.recordFailedAttempt(now)
        return false
    }

    fun updatePin(newPin: String) {
        viewModelScope.launch {
            val hash = withContext(Dispatchers.Default) { CryptoHelper.hashSecret(newPin) }
            dataStore.updatePin(hash, newPin.length)
        }
    }

    fun updateSecurityQuestion(question: String, answer: String) {
        viewModelScope.launch {
            val hash = withContext(Dispatchers.Default) {
                CryptoHelper.hashSecret(CryptoHelper.normalizeSecurityAnswer(answer))
            }
            dataStore.updateSecurityQuestion(question.trim(), hash)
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

    fun requireSelfAuthOnBackground() {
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
            dataStore.setProtectionEnabled(enabled)
            if (enabled) {
                AppLockService.start(appContext)
            } else {
                LockSessionManager.clearAll()
                AppLockService.stop(appContext)
            }
        }
    }

    fun toggleAppLocked(packageName: String, locked: Boolean) {
        viewModelScope.launch {
            dataStore.togglePackageLocked(packageName, locked)
        }
    }

    fun setSearchQuery(query: String) {
        _uiState.update { it.copy(searchQuery = query) }
    }

    fun setFilter(filter: AppFilter) {
        _uiState.update { it.copy(filter = filter) }
    }

    fun setFingerprintEnabled(enabled: Boolean) {
        viewModelScope.launch {
            dataStore.setFingerprintEnabled(enabled)
        }
    }

    fun setRelockTiming(timing: RelockTiming) {
        viewModelScope.launch {
            dataStore.setRelockTiming(timing)
        }
    }

    fun setThemeMode(mode: AppThemeMode) {
        viewModelScope.launch {
            dataStore.setThemeMode(mode)
        }
    }

    private fun computeRemainingSeconds(lockoutUntilEpochMs: Long): Int {
        val diff = lockoutUntilEpochMs - System.currentTimeMillis()
        if (diff <= 0L) return 0
        return ((diff + 999L) / 1000L).toInt()
    }
}
