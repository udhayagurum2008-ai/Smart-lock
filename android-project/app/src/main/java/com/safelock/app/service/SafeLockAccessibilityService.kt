package com.safelock.app.service

import android.accessibilityservice.AccessibilityService
import android.content.Intent
import android.os.SystemClock
import android.provider.Settings
import android.view.accessibility.AccessibilityEvent
import android.view.accessibility.AccessibilityNodeInfo
import com.safelock.app.MainActivity
import com.safelock.app.data.SafeLockDataStore
import com.safelock.app.data.SafeLockPreferences
import kotlinx.coroutines.CoroutineScope
import kotlinx.coroutines.Dispatchers
import kotlinx.coroutines.SupervisorJob
import kotlinx.coroutines.cancel
import kotlinx.coroutines.flow.MutableStateFlow
import kotlinx.coroutines.flow.StateFlow
import kotlinx.coroutines.flow.asStateFlow
import kotlinx.coroutines.launch

/**
 * 100% offline AccessibilityService (zero INTERNET permission):
 * 1. Instant (<15 ms) foreground app locking for user-selected locked apps.
 * 2. Offline browser URL / search bar blocking for domains belonging to locked apps (e.g. instagram.com).
 * 3. Intercepts uninstall/delete confirmation screens while NEVER blocking install, update, or Settings App Info.
 */
class SafeLockAccessibilityService : AccessibilityService() {

    private val serviceScope = CoroutineScope(SupervisorJob() + Dispatchers.Default)
    private val latestPrefs = MutableStateFlow(SafeLockPreferences())
    private var lastTriggerElapsedMs = 0L

    override fun onServiceConnected() {
        super.onServiceConnected()
        _isRunning.value = true
        val dataStore = SafeLockDataStore(applicationContext)
        serviceScope.launch {
            dataStore.preferencesFlow.collect { prefs ->
                latestPrefs.value = prefs
            }
        }
    }

    override fun onAccessibilityEvent(event: AccessibilityEvent?) {
        event ?: return
        val pkg = event.packageName?.toString() ?: return
        if (pkg == packageName) return

        val prefs = latestPrefs.value
        if (!prefs.protectionEnabled) return

        val nowElapsed = SystemClock.elapsedRealtime()

        // 1. Instant App Lock Engine on TYPE_WINDOW_STATE_CHANGED
        if (event.eventType == AccessibilityEvent.TYPE_WINDOW_STATE_CHANGED &&
            !LockDecisionEngine.isTransientPackage(pkg)
        ) {
            LockSessionManager.onForegroundAppChanged(
                newPackage = pkg,
                selfPackageName = packageName,
                timing = prefs.relockTiming
            )

            val isTempUnlocked = LockSessionManager.isTemporarilyUnlocked(
                pkg,
                prefs.relockTiming,
                nowElapsed
            )
            if (LockDecisionEngine.shouldLaunchLock(
                    foregroundPkg = pkg,
                    selfPackageName = packageName,
                    protectionEnabled = prefs.protectionEnabled,
                    lockedPackages = prefs.lockedPackages,
                    isTemporarilyUnlocked = isTempUnlocked,
                    isLockScreenVisible = LockSessionManager.isLockScreenVisible,
                    activeLockedPackage = LockSessionManager.activeLockedPackage,
                    lastLockLaunchElapsedMs = LockSessionManager.lastLockLaunchElapsedMs,
                    nowElapsedMs = nowElapsed
                )
            ) {
                LockSessionManager.markLockLaunched(pkg, nowElapsed)
                AppLockService.launchAppLockScreen(applicationContext, pkg)
                return
            }
        }

        if (nowElapsed - lastTriggerElapsedMs < TRIGGER_COOLDOWN_MS) return

        val root = rootInActiveWindow ?: return

        // 2. Offline Browser Website & Search Keyword Guard
        if (prefs.websiteBlockingEnabled && pkg in WebsiteDomainMatcher.BROWSER_PACKAGES) {
            val candidates = collectUrlBarCandidates(root)
            for (text in candidates) {
                val match = WebsiteDomainMatcher.match(
                    input = text,
                    lockedPackages = prefs.lockedPackages,
                    customDomains = prefs.customBlockedDomains,
                    websiteBlockingEnabled = true,
                    blockSearchKeywords = prefs.blockSearchKeywords
                )
                if (match.blocked && match.matchedDomain != null) {
                    if (!LockSessionManager.isDomainTemporarilyUnlocked(
                            match.matchedDomain,
                            prefs.relockTiming
                        )
                    ) {
                        lastTriggerElapsedMs = nowElapsed
                        performGlobalAction(GLOBAL_ACTION_BACK)
                        launchWebsiteLock(match.matchedDomain, match.isKeywordMatch)
                    }
                    return
                }
            }
        }

        // 3. Uninstall-Only Guard (NEVER blocks Install, Update, or Settings App Info screens)
        if (prefs.uninstallProtectionEnabled && !LockSessionManager.hasActiveUninstallGrace(nowElapsed)) {
            val texts = ArrayList<String>(40)
            collectVisibleText(root, texts, MAX_COLLECTED_NODES)
            if (UninstallGuardMatcher.isUninstallConfirmation(pkg, texts)) {
                lastTriggerElapsedMs = nowElapsed
                performGlobalAction(GLOBAL_ACTION_BACK)
                launchUninstallLock(pkg)
            }
        }
    }

    override fun onInterrupt() {
        // No continuous feedback held.
    }

    override fun onUnbind(intent: Intent?): Boolean {
        _isRunning.value = false
        return super.onUnbind(intent)
    }

    override fun onDestroy() {
        _isRunning.value = false
        serviceScope.cancel()
        super.onDestroy()
    }

    private fun collectUrlBarCandidates(root: AccessibilityNodeInfo): List<String> {
        val candidates = ArrayList<String>(8)
        for (viewId in URL_BAR_VIEW_IDS) {
            val nodes = runCatching { root.findAccessibilityNodeInfosByViewId(viewId) }
                .getOrDefault(emptyList())
            for (node in nodes) {
                val value = node.text?.toString()?.trim()
                if (!value.isNullOrEmpty() && value.length <= 320) {
                    candidates.add(value)
                }
            }
        }
        return candidates
    }

    private fun collectVisibleText(
        node: AccessibilityNodeInfo?,
        out: MutableList<String>,
        remainingBudget: Int
    ) {
        if (node == null || out.size >= remainingBudget) return
        val text = node.text?.toString()?.trim()
        if (!text.isNullOrEmpty() && text.length <= 160) {
            out.add(text)
        }
        val childCount = node.childCount
        for (i in 0 until childCount) {
            if (out.size >= remainingBudget) break
            collectVisibleText(node.getChild(i), out, remainingBudget)
        }
    }

    private fun launchWebsiteLock(domain: String, isKeyword: Boolean) {
        val intent = Intent(this, MainActivity::class.java).apply {
            action = MainActivity.ACTION_LOCK_WEBSITE
            putExtra(MainActivity.EXTRA_BLOCKED_DOMAIN, domain)
            putExtra(MainActivity.EXTRA_IS_KEYWORD_BLOCK, isKeyword)
            addFlags(
                Intent.FLAG_ACTIVITY_NEW_TASK or
                    Intent.FLAG_ACTIVITY_SINGLE_TOP or
                    Intent.FLAG_ACTIVITY_CLEAR_TOP or
                    Intent.FLAG_ACTIVITY_NO_ANIMATION
            )
        }
        if (Settings.canDrawOverlays(this)) {
            LockOverlayManager.show(this, "website:$domain", domain, intent)
        }
        runCatching { startActivity(intent) }
    }

    private fun launchUninstallLock(installerPackage: String) {
        val intent = Intent(this, MainActivity::class.java).apply {
            action = MainActivity.ACTION_LOCK_UNINSTALL
            putExtra(MainActivity.EXTRA_LOCKED_PACKAGE, installerPackage)
            addFlags(
                Intent.FLAG_ACTIVITY_NEW_TASK or
                    Intent.FLAG_ACTIVITY_SINGLE_TOP or
                    Intent.FLAG_ACTIVITY_CLEAR_TOP or
                    Intent.FLAG_ACTIVITY_NO_ANIMATION
            )
        }
        if (Settings.canDrawOverlays(this)) {
            LockOverlayManager.show(this, "uninstall:$installerPackage", "Uninstall Guard", intent)
        }
        runCatching { startActivity(intent) }
    }

    companion object {
        private const val TRIGGER_COOLDOWN_MS = 1_200L
        private const val MAX_COLLECTED_NODES = 60

        private val _isRunning = MutableStateFlow(false)
        val isRunning: StateFlow<Boolean> = _isRunning.asStateFlow()

        private val URL_BAR_VIEW_IDS = listOf(
            "com.android.chrome:id/url_bar",
            "com.android.chrome:id/search_box_text",
            "com.brave.browser:id/url_bar",
            "org.mozilla.firefox:id/mozac_browser_toolbar_url_view",
            "com.microsoft.emmx:id/url_bar",
            "com.sec.android.app.sbrowser:id/location_bar_edit_text",
            "com.opera.browser:id/url_field",
            "com.duckduckgo.mobile.android:id/omnibarTextInput",
            "com.google.android.googlequicksearchbox:id/search_plate",
            "com.google.android.googlequicksearchbox:id/googleapp_search_box"
        )
    }
}
