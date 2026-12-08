import type { AndroidSourceFile } from './types';

export const UI_CORE_FILES: AndroidSourceFile[] = [
  {
    path: 'app/src/main/java/com/safelock/app/ui/theme/Theme.kt',
    category: 'UI & Compose',
    language: 'kotlin',
    summary: 'Material 3 deep blue color palette supporting System, Light, and Dark themes.',
    content: `package com.safelock.app.ui.theme

import androidx.compose.foundation.isSystemInDarkTheme
import androidx.compose.material3.MaterialTheme
import androidx.compose.material3.Typography
import androidx.compose.material3.darkColorScheme
import androidx.compose.material3.lightColorScheme
import androidx.compose.runtime.Composable
import androidx.compose.ui.graphics.Color
import com.safelock.app.data.AppThemeMode

private val LightColors = lightColorScheme(
    primary = Color(0xFF1D4ED8),
    onPrimary = Color.White,
    primaryContainer = Color(0xFFDBEAFE),
    onPrimaryContainer = Color(0xFF1E3A8A),
    secondary = Color(0xFF1E40AF),
    onSecondary = Color.White,
    secondaryContainer = Color(0xFFE0E7FF),
    onSecondaryContainer = Color(0xFF1E3A8A),
    background = Color(0xFFF8FAFC),
    onBackground = Color(0xFF0F172A),
    surface = Color.White,
    onSurface = Color(0xFF0F172A),
    surfaceVariant = Color(0xFFF1F5F9),
    onSurfaceVariant = Color(0xFF475569),
    outline = Color(0xFFCBD5E1),
    error = Color(0xFFDC2626),
    onError = Color.White,
    errorContainer = Color(0xFFFEE2E2),
    onErrorContainer = Color(0xFF991B1B)
)

private val DarkColors = darkColorScheme(
    primary = Color(0xFF60A5FA),
    onPrimary = Color(0xFF0B1F4D),
    primaryContainer = Color(0xFF1E3A8A),
    onPrimaryContainer = Color(0xFFDBEAFE),
    secondary = Color(0xFF93C5FD),
    onSecondary = Color(0xFF0F172A),
    secondaryContainer = Color(0xFF1E293B),
    onSecondaryContainer = Color(0xFFE2E8F0),
    background = Color(0xFF0B1120),
    onBackground = Color(0xFFF8FAFC),
    surface = Color(0xFF111827),
    onSurface = Color(0xFFF8FAFC),
    surfaceVariant = Color(0xFF1E293B),
    onSurfaceVariant = Color(0xFF94A3B8),
    outline = Color(0xFF334155),
    error = Color(0xFFF87171),
    onError = Color(0xFF450A0A),
    errorContainer = Color(0xFF7F1D1D),
    onErrorContainer = Color(0xFFFECACA)
)

@Composable
fun SafeLockTheme(
    themeMode: AppThemeMode,
    content: @Composable () -> Unit
) {
    val useDark = when (themeMode) {
        AppThemeMode.SYSTEM -> isSystemInDarkTheme()
        AppThemeMode.LIGHT -> false
        AppThemeMode.DARK -> true
    }
    MaterialTheme(
        colorScheme = if (useDark) DarkColors else LightColors,
        typography = Typography(),
        content = content
    )
}
`,
  },
  {
    path: 'app/src/main/java/com/safelock/app/ui/SafeLockViewModel.kt',
    category: 'UI & Compose',
    language: 'kotlin',
    summary: 'Single-source-of-truth ViewModel for PIN/PBKDF2 auth, 30s persistent lockout, app list, permissions, and settings.',
    content: `package com.safelock.app.ui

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
`,
  },
  {
    path: 'app/src/main/java/com/safelock/app/MainActivity.kt',
    category: 'UI & Compose',
    language: 'kotlin',
    summary: 'Single FragmentActivity handling normal mode & strict lock mode, onNewIntent, FLAG_SECURE, rotation, and home-button redirect.',
    content: `package com.safelock.app

import android.content.Intent
import android.os.Bundle
import android.view.WindowManager
import androidx.activity.compose.BackHandler
import androidx.activity.compose.setContent
import androidx.activity.viewModels
import androidx.compose.foundation.layout.Box
import androidx.compose.foundation.layout.fillMaxSize
import androidx.compose.material3.CircularProgressIndicator
import androidx.compose.runtime.LaunchedEffect
import androidx.compose.runtime.getValue
import androidx.compose.runtime.mutableStateOf
import androidx.compose.runtime.setValue
import androidx.compose.ui.Alignment
import androidx.compose.ui.Modifier
import androidx.fragment.app.FragmentActivity
import androidx.lifecycle.compose.collectAsStateWithLifecycle
import com.safelock.app.service.LockSessionManager
import com.safelock.app.ui.AppDestination
import com.safelock.app.ui.SafeLockViewModel
import com.safelock.app.ui.screens.HomeScreen
import com.safelock.app.ui.screens.LockScreen
import com.safelock.app.ui.screens.PermissionsScreen
import com.safelock.app.ui.screens.PinSetupScreen
import com.safelock.app.ui.screens.SettingsScreen
import com.safelock.app.ui.screens.WelcomeScreen
import com.safelock.app.ui.theme.SafeLockTheme

class MainActivity : FragmentActivity() {

    private val viewModel: SafeLockViewModel by viewModels()

    // Lock mode state is isolated so Home and Settings can NEVER be exposed while locking an app
    private var lockTargetPackage by mutableStateOf<String?>(null)
    private var hasWindowFocusState by mutableStateOf(false)

    override fun onCreate(savedInstanceState: Bundle?) {
        super.onCreate(savedInstanceState)
        lockTargetPackage = savedInstanceState?.getString(STATE_LOCK_TARGET)
            ?: extractLockPackage(intent)

        setContent {
            val state by viewModel.uiState.collectAsStateWithLifecycle()
            val activeLockPackage = lockTargetPackage

            // Apply FLAG_SECURE on PIN setup, Settings PIN dialogs, Self Lock, and App Lock Mode
            val requireSecureWindow = activeLockPackage != null ||
                state.destination == AppDestination.PIN_SETUP ||
                state.destination == AppDestination.SELF_LOCK ||
                state.destination == AppDestination.SETTINGS

            LaunchedEffect(requireSecureWindow) {
                if (requireSecureWindow) {
                    window.addFlags(WindowManager.LayoutParams.FLAG_SECURE)
                } else {
                    window.clearFlags(WindowManager.LayoutParams.FLAG_SECURE)
                }
            }

            SafeLockTheme(themeMode = state.prefs.themeMode) {
                if (activeLockPackage != null) {
                    // STRICT LOCK MODE: Never exposes Home or Settings
                    BackHandler {
                        navigateToPhoneHome()
                    }
                    LockScreen(
                        activity = this@MainActivity,
                        viewModel = viewModel,
                        targetPackage = activeLockPackage,
                        isWindowFocused = hasWindowFocusState,
                        onUnlocked = {
                            LockSessionManager.markUnlocked(activeLockPackage)
                            lockTargetPackage = null
                            returnToUnlockedApp(activeLockPackage)
                        },
                        onBackToHome = { navigateToPhoneHome() }
                    )
                } else if (state.isLoadingPrefs) {
                    Box(
                        modifier = Modifier.fillMaxSize(),
                        contentAlignment = Alignment.Center
                    ) {
                        CircularProgressIndicator()
                    }
                } else {
                    when (state.destination) {
                        AppDestination.WELCOME -> WelcomeScreen(
                            onContinue = { viewModel.navigateTo(AppDestination.PIN_SETUP) }
                        )
                        AppDestination.PIN_SETUP -> PinSetupScreen(
                            biometricAvailability = state.biometricAvailability,
                            onOpenEnrollSettings = {
                                runCatching { startActivity(viewModel.biometricHelper.buildEnrollIntent()) }
                            },
                            onComplete = { pin, question, answer, enableFp ->
                                viewModel.completePinSetup(pin, question, answer, enableFp)
                            }
                        )
                        AppDestination.PERMISSIONS -> PermissionsScreen(
                            permissions = state.permissions,
                            isOnboarding = !state.prefs.onboardingCompleted,
                            onRefreshPermissions = { viewModel.refreshSystemStatus() },
                            onContinue = {
                                if (!state.prefs.onboardingCompleted) {
                                    viewModel.finishPermissionsOnboarding()
                                } else {
                                    viewModel.navigateTo(AppDestination.HOME)
                                }
                            }
                        )
                        AppDestination.SELF_LOCK -> {
                            BackHandler { navigateToPhoneHome() }
                            LockScreen(
                                activity = this@MainActivity,
                                viewModel = viewModel,
                                targetPackage = null,
                                isWindowFocused = hasWindowFocusState,
                                onUnlocked = { viewModel.markSelfAuthenticated() },
                                onBackToHome = { navigateToPhoneHome() }
                            )
                        }
                        AppDestination.HOME -> HomeScreen(
                            state = state,
                            onToggleProtection = { viewModel.setProtectionEnabled(it) },
                            onToggleAppLocked = { pkg, locked -> viewModel.toggleAppLocked(pkg, locked) },
                            onSearchChange = { viewModel.setSearchQuery(it) },
                            onFilterChange = { viewModel.setFilter(it) },
                            onOpenPermissions = { viewModel.navigateTo(AppDestination.PERMISSIONS) },
                            onOpenSettings = { viewModel.navigateTo(AppDestination.SETTINGS) }
                        )
                        AppDestination.SETTINGS -> SettingsScreen(
                            state = state,
                            viewModel = viewModel,
                            onOpenEnrollSettings = {
                                runCatching { startActivity(viewModel.biometricHelper.buildEnrollIntent()) }
                            },
                            onBack = { viewModel.navigateTo(AppDestination.HOME) }
                        )
                    }
                }
            }
        }
    }

    override fun onNewIntent(intent: Intent) {
        super.onNewIntent(intent)
        setIntent(intent)
        val pkg = extractLockPackage(intent)
        if (pkg != null) {
            lockTargetPackage = pkg
        }
    }

    override fun onSaveInstanceState(outState: Bundle) {
        super.onSaveInstanceState(outState)
        lockTargetPackage?.let { outState.putString(STATE_LOCK_TARGET, it) }
    }

    override fun onResume() {
        super.onResume()
        viewModel.refreshSystemStatus()
    }

    override fun onStop() {
        super.onStop()
        if (!isChangingConfigurations && lockTargetPackage == null) {
            viewModel.requireSelfAuthOnBackground()
        }
    }

    override fun onWindowFocusChanged(hasFocus: Boolean) {
        super.onWindowFocusChanged(hasFocus)
        hasWindowFocusState = hasFocus
    }

    private fun extractLockPackage(intent: Intent?): String? {
        if (intent?.action != ACTION_LOCK_APP) return null
        return intent.getStringExtra(EXTRA_LOCKED_PACKAGE)?.takeIf { it.isNotBlank() }
    }

    private fun returnToUnlockedApp(packageName: String) {
        val launchIntent = packageManager.getLaunchIntentForPackage(packageName)?.apply {
            addFlags(Intent.FLAG_ACTIVITY_NEW_TASK or Intent.FLAG_ACTIVITY_RESET_TASK_IF_NEEDED)
        }
        finishAndRemoveTask()
        if (launchIntent != null) {
            runCatching { startActivity(launchIntent) }
        }
    }

    private fun navigateToPhoneHome() {
        LockSessionManager.activeLockedPackage = null
        val homeIntent = Intent(Intent.ACTION_MAIN).apply {
            addCategory(Intent.CATEGORY_HOME)
            flags = Intent.FLAG_ACTIVITY_NEW_TASK
        }
        startActivity(homeIntent)
        if (lockTargetPackage != null) {
            lockTargetPackage = null
            finishAndRemoveTask()
        }
    }

    companion object {
        const val ACTION_LOCK_APP = "com.safelock.app.ACTION_LOCK_APP"
        const val EXTRA_LOCKED_PACKAGE = "extra_locked_package"
        private const val STATE_LOCK_TARGET = "state_lock_target"
    }
}
`,
  },
];
