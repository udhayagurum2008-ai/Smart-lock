package com.safelock.app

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
import com.safelock.app.service.LockOverlayManager
import com.safelock.app.service.LockSessionManager
import com.safelock.app.ui.AppDestination
import com.safelock.app.ui.LockContextKind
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

    private var lockContext by mutableStateOf<LockContextKind?>(null)
    private var lockTargetPackage by mutableStateOf<String?>(null)
    private var blockedDomain by mutableStateOf<String?>(null)
    private var isKeywordBlock by mutableStateOf(false)
    private var hasWindowFocusState by mutableStateOf(false)

    override fun onCreate(savedInstanceState: Bundle?) {
        super.onCreate(savedInstanceState)
        if (savedInstanceState != null) {
            val savedCtx = savedInstanceState.getString(STATE_LOCK_CONTEXT)
            lockContext = savedCtx?.let { runCatching { LockContextKind.valueOf(it) }.getOrNull() }
            lockTargetPackage = savedInstanceState.getString(STATE_LOCK_TARGET)
            blockedDomain = savedInstanceState.getString(STATE_BLOCKED_DOMAIN)
            isKeywordBlock = savedInstanceState.getBoolean(STATE_IS_KEYWORD, false)
        } else {
            applyLockIntent(intent)
        }

        setContent {
            val state by viewModel.uiState.collectAsStateWithLifecycle()
            val activeCtx = lockContext

            val requireSecureWindow = activeCtx != null ||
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
                if (activeCtx != null) {
                    BackHandler { navigateToPhoneHome() }
                    LockScreen(
                        activity = this@MainActivity,
                        viewModel = viewModel,
                        lockContext = activeCtx,
                        targetPackage = lockTargetPackage,
                        blockedDomain = blockedDomain,
                        isKeywordBlock = isKeywordBlock,
                        isWindowFocused = hasWindowFocusState,
                        onUnlocked = {
                            LockOverlayManager.hide(applicationContext)
                            when (activeCtx) {
                                LockContextKind.WEBSITE -> {
                                    blockedDomain?.let { LockSessionManager.markDomainUnlocked(it) }
                                    clearLockState()
                                    finishAndRemoveTask()
                                }
                                LockContextKind.UNINSTALL -> {
                                    LockSessionManager.grantUninstallGrace()
                                    clearLockState()
                                    finishAndRemoveTask()
                                }
                                LockContextKind.APP -> {
                                    val pkg = lockTargetPackage
                                    if (pkg != null) {
                                        LockSessionManager.markUnlocked(pkg)
                                    }
                                    clearLockState()
                                    if (pkg != null) {
                                        returnToUnlockedApp(pkg)
                                    } else {
                                        finishAndRemoveTask()
                                    }
                                }
                                LockContextKind.SELF -> {
                                    clearLockState()
                                    viewModel.markSelfAuthenticated()
                                }
                            }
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
                                viewModel.suppressNextSelfLock()
                                runCatching {
                                    startActivity(viewModel.biometricHelper.buildEnrollIntent(state.prefs.allowWeakFaceBiometric))
                                }
                            },
                            onComplete = { method, secret, pinLength, q1, a1, q2, a2, fp, face ->
                                viewModel.completeOnboardingSetup(method, secret, pinLength, q1, a1, q2, a2, fp, face)
                            }
                        )
                        AppDestination.PERMISSIONS -> PermissionsScreen(
                            permissions = state.permissions,
                            isOnboarding = !state.prefs.onboardingCompleted,
                            onLaunchingSystemSettings = { viewModel.suppressNextSelfLock() },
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
                                lockContext = LockContextKind.SELF,
                                targetPackage = null,
                                blockedDomain = null,
                                isKeywordBlock = false,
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
                                viewModel.suppressNextSelfLock()
                                runCatching {
                                    startActivity(viewModel.biometricHelper.buildEnrollIntent(state.prefs.allowWeakFaceBiometric))
                                }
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
        applyLockIntent(intent)
        if (lockContext != null) {
            LockOverlayManager.hide(applicationContext)
            LockSessionManager.markLockScreenVisibility(true, lockTargetPackage)
        }
    }

    override fun onSaveInstanceState(outState: Bundle) {
        super.onSaveInstanceState(outState)
        lockContext?.let { outState.putString(STATE_LOCK_CONTEXT, it.name) }
        lockTargetPackage?.let { outState.putString(STATE_LOCK_TARGET, it) }
        blockedDomain?.let { outState.putString(STATE_BLOCKED_DOMAIN, it) }
        outState.putBoolean(STATE_IS_KEYWORD, isKeywordBlock)
    }

    override fun onResume() {
        super.onResume()
        LockOverlayManager.hide(applicationContext)
        LockSessionManager.markLockScreenVisibility(lockContext != null, lockTargetPackage)
        viewModel.clearSelfLockSuppression()
        viewModel.refreshSystemStatus()
        viewModel.ensureServiceRunningIfNeeded()
    }

    override fun onPause() {
        super.onPause()
        LockSessionManager.markLockScreenVisibility(false)
    }

    override fun onStop() {
        super.onStop()
        if (!isChangingConfigurations) {
            LockSessionManager.markLockScreenVisibility(false)
            if (lockContext == null) {
                viewModel.requireSelfAuthOnBackground()
            }
        }
    }

    override fun onWindowFocusChanged(hasFocus: Boolean) {
        super.onWindowFocusChanged(hasFocus)
        hasWindowFocusState = hasFocus
    }

    private fun applyLockIntent(intent: Intent?) {
        when (intent?.action) {
            ACTION_LOCK_APP -> {
                val pkg = intent.getStringExtra(EXTRA_LOCKED_PACKAGE)?.takeIf { it.isNotBlank() }
                if (pkg != null) {
                    lockContext = LockContextKind.APP
                    lockTargetPackage = pkg
                    blockedDomain = null
                    isKeywordBlock = false
                }
            }
            ACTION_LOCK_WEBSITE -> {
                val domain = intent.getStringExtra(EXTRA_BLOCKED_DOMAIN)?.takeIf { it.isNotBlank() }
                if (domain != null) {
                    lockContext = LockContextKind.WEBSITE
                    lockTargetPackage = null
                    blockedDomain = domain
                    isKeywordBlock = intent.getBooleanExtra(EXTRA_IS_KEYWORD_BLOCK, false)
                }
            }
            ACTION_LOCK_UNINSTALL -> {
                lockContext = LockContextKind.UNINSTALL
                lockTargetPackage = intent.getStringExtra(EXTRA_LOCKED_PACKAGE)?.takeIf { it.isNotBlank() }
                blockedDomain = null
                isKeywordBlock = false
            }
        }
    }

    private fun clearLockState() {
        LockOverlayManager.hide(applicationContext)
        LockSessionManager.clearActiveLockTarget()
        lockContext = null
        lockTargetPackage = null
        blockedDomain = null
        isKeywordBlock = false
    }

    private fun returnToUnlockedApp(packageName: String) {
        val launchIntent = packageManager.getLaunchIntentForPackage(packageName)?.apply {
            addFlags(Intent.FLAG_ACTIVITY_NEW_TASK or Intent.FLAG_ACTIVITY_REORDER_TO_FRONT)
        }
        if (launchIntent != null) {
            runCatching { startActivity(launchIntent) }
        }
        finishAndRemoveTask()
    }

    private fun navigateToPhoneHome() {
        clearLockState()
        val homeIntent = Intent(Intent.ACTION_MAIN).apply {
            addCategory(Intent.CATEGORY_HOME)
            flags = Intent.FLAG_ACTIVITY_NEW_TASK
        }
        runCatching { startActivity(homeIntent) }
        finishAndRemoveTask()
    }

    companion object {
        const val ACTION_LOCK_APP = "com.safelock.app.ACTION_LOCK_APP"
        const val ACTION_LOCK_WEBSITE = "com.safelock.app.ACTION_LOCK_WEBSITE"
        const val ACTION_LOCK_UNINSTALL = "com.safelock.app.ACTION_LOCK_UNINSTALL"
        const val EXTRA_LOCKED_PACKAGE = "extra_locked_package"
        const val EXTRA_BLOCKED_DOMAIN = "extra_blocked_domain"
        const val EXTRA_IS_KEYWORD_BLOCK = "extra_is_keyword_block"

        private const val STATE_LOCK_CONTEXT = "state_lock_context"
        private const val STATE_LOCK_TARGET = "state_lock_target"
        private const val STATE_BLOCKED_DOMAIN = "state_blocked_domain"
        private const val STATE_IS_KEYWORD = "state_is_keyword"
    }
}
