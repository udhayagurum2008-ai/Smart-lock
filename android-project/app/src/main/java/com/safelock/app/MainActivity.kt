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
