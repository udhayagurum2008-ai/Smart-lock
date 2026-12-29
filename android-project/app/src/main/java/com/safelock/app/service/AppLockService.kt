package com.safelock.app.service

import android.app.ActivityOptions
import android.app.ForegroundServiceStartNotAllowedException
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
import android.os.SystemClock
import android.provider.Settings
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
import kotlinx.coroutines.flow.StateFlow
import kotlinx.coroutines.flow.asStateFlow
import kotlinx.coroutines.isActive
import kotlinx.coroutines.launch

class AppLockService : Service() {

    private val serviceScope = CoroutineScope(SupervisorJob() + Dispatchers.Default)
    private lateinit var dataStore: SafeLockDataStore
    private lateinit var usageStatsManager: UsageStatsManager
    private lateinit var powerManager: PowerManager

    private val latestPrefs = MutableStateFlow(SafeLockPreferences())
    private var monitorJob: Job? = null
    private var hasSeenProtectionEnabled = false
    private var explicitStopRequested = false

    private val screenReceiver = object : BroadcastReceiver() {
        override fun onReceive(context: Context?, intent: Intent?) {
            when (intent?.action) {
                Intent.ACTION_SCREEN_OFF -> {
                    stopPolling()
                    LockOverlayManager.hide(applicationContext)
                    LockSessionManager.onScreenOff()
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
        if (!startForegroundNotification()) {
            _isRunning.value = false
            stopSelf()
            return
        }

        _isRunning.value = true

        serviceScope.launch {
            dataStore.preferencesFlow.collect { prefs ->
                latestPrefs.value = prefs
                if (prefs.protectionEnabled) {
                    hasSeenProtectionEnabled = true
                }
                if (LockDecisionEngine.shouldStopServiceOnPreferenceChange(
                        protectionEnabled = prefs.protectionEnabled,
                        hasSeenProtectionEnabled = hasSeenProtectionEnabled,
                        explicitStopRequested = explicitStopRequested
                    )
                ) {
                    LockOverlayManager.hide(applicationContext)
                    LockSessionManager.clearAll()
                    _isRunning.value = false
                    stopSelf()
                }
            }
        }
        startPollingIfInteractive()
    }

    override fun onStartCommand(intent: Intent?, flags: Int, startId: Int): Int {
        if (intent?.action == ACTION_STOP) {
            explicitStopRequested = true
            LockOverlayManager.hide(applicationContext)
            LockSessionManager.clearAll()
            _isRunning.value = false
            stopSelf()
            return START_NOT_STICKY
        }

        explicitStopRequested = false
        if (!startForegroundNotification()) {
            _isRunning.value = false
            stopSelf()
            return START_NOT_STICKY
        }
        _isRunning.value = true
        startPollingIfInteractive()
        return START_STICKY
    }

    override fun onTaskRemoved(rootIntent: Intent?) {
        super.onTaskRemoved(rootIntent)
        if (latestPrefs.value.protectionEnabled && !explicitStopRequested) {
            start(applicationContext)
        }
    }

    override fun onDestroy() {
        stopPolling()
        _isRunning.value = false
        LockOverlayManager.hide(applicationContext)
        LockSessionManager.clearActiveLockTarget()
        runCatching { unregisterReceiver(screenReceiver) }
        serviceScope.cancel()
        super.onDestroy()
    }

    override fun onBind(intent: Intent?): IBinder? = null

    private fun startForegroundNotification(): Boolean {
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

        return try {
            if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.UPSIDE_DOWN_CAKE) {
                startForeground(
                    SafeLockApplication.PROTECTION_NOTIFICATION_ID,
                    notification,
                    ServiceInfo.FOREGROUND_SERVICE_TYPE_SPECIAL_USE
                )
            } else {
                startForeground(SafeLockApplication.PROTECTION_NOTIFICATION_ID, notification)
            }
            true
        } catch (_: SecurityException) {
            false
        } catch (e: Exception) {
            if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.S && e is ForegroundServiceStartNotAllowedException) {
                false
            } else {
                false
            }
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
        if (foregroundPkg == applicationContext.packageName) return

        LockSessionManager.onForegroundAppChanged(
            newPackage = foregroundPkg,
            selfPackageName = applicationContext.packageName,
            timing = prefs.relockTiming
        )

        val nowElapsed = SystemClock.elapsedRealtime()
        val isTempUnlocked = LockSessionManager.isTemporarilyUnlocked(
            foregroundPkg,
            prefs.relockTiming,
            nowElapsed
        )

        if (LockDecisionEngine.shouldLaunchLock(
                foregroundPkg = foregroundPkg,
                selfPackageName = applicationContext.packageName,
                protectionEnabled = prefs.protectionEnabled,
                lockedPackages = prefs.lockedPackages,
                isTemporarilyUnlocked = isTempUnlocked,
                isLockScreenVisible = LockSessionManager.isLockScreenVisible,
                activeLockedPackage = LockSessionManager.activeLockedPackage,
                lastLockLaunchElapsedMs = LockSessionManager.lastLockLaunchElapsedMs,
                nowElapsedMs = nowElapsed
            )
        ) {
            if (!Settings.canDrawOverlays(this)) return
            LockSessionManager.markLockLaunched(foregroundPkg, nowElapsed)
            launchAppLockScreen(applicationContext, foregroundPkg)
        }
    }

    private fun queryLatestForegroundPackage(): String? {
        val now = System.currentTimeMillis()
        // Primary: queryEvents with generous 60s lookback so slow OEM events are never missed.
        val fromEvents = runCatching {
            val events = usageStatsManager.queryEvents(now - QUERY_WINDOW_MS, now) ?: return@runCatching null
            val event = UsageEvents.Event()
            var latestPkg: String? = null
            var latestTime = 0L
            while (events.hasNextEvent()) {
                events.getNextEvent(event)
                val isResumed = event.eventType == UsageEvents.Event.ACTIVITY_RESUMED ||
                    @Suppress("DEPRECATION")
                    (event.eventType == UsageEvents.Event.MOVE_TO_FOREGROUND)
                if (isResumed && !event.packageName.isNullOrBlank() && event.timeStamp >= latestTime) {
                    latestTime = event.timeStamp
                    latestPkg = event.packageName
                }
            }
            latestPkg
        }.getOrNull()

        if (!fromEvents.isNullOrBlank()) return fromEvents

        // Fallback: queryUsageStats picks the most recently used app if queryEvents returned empty.
        return runCatching {
            val stats = usageStatsManager.queryUsageStats(
                UsageStatsManager.INTERVAL_DAILY,
                now - QUERY_WINDOW_MS,
                now
            )
            stats?.maxByOrNull { it.lastTimeUsed }
                ?.takeIf { now - it.lastTimeUsed <= QUERY_WINDOW_MS }
                ?.packageName
        }.getOrNull()
    }

    companion object {
        const val ACTION_STOP = "com.safelock.app.ACTION_STOP_SERVICE"
        private const val POLL_INTERVAL_MS = 250L
        private const val QUERY_WINDOW_MS = 60_000L

        private val _isRunning = MutableStateFlow(false)
        val isRunning: StateFlow<Boolean> = _isRunning.asStateFlow()

        fun start(context: Context): Boolean {
            return try {
                val intent = Intent(context, AppLockService::class.java)
                ContextCompat.startForegroundService(context, intent)
                true
            } catch (_: SecurityException) {
                false
            } catch (_: Exception) {
                false
            }
        }

        fun stop(context: Context) {
            runCatching {
                val stopIntent = Intent(context, AppLockService::class.java).apply {
                    action = ACTION_STOP
                }
                context.startService(stopIntent)
            }.onFailure {
                runCatching { context.stopService(Intent(context, AppLockService::class.java)) }
            }
        }

        /**
         * Dual-mechanism lock trigger shared by AppLockService & SafeLockAccessibilityService:
         * 1. Places an instant full-screen overlay shield so the locked app is immediately hidden
         *    even on OEM ROMs (Xiaomi/Vivo/Oppo/Realme) that block background startActivity().
         * 2. Launches MainActivity directly on top with Android 14+ BAL options for BiometricPrompt.
         */
        fun launchAppLockScreen(context: Context, targetPackage: String) {
            val appContext = context.applicationContext
            val lockIntent = Intent(appContext, MainActivity::class.java).apply {
                action = MainActivity.ACTION_LOCK_APP
                putExtra(MainActivity.EXTRA_LOCKED_PACKAGE, targetPackage)
                addFlags(
                    Intent.FLAG_ACTIVITY_NEW_TASK or
                        Intent.FLAG_ACTIVITY_SINGLE_TOP or
                        Intent.FLAG_ACTIVITY_CLEAR_TOP or
                        Intent.FLAG_ACTIVITY_NO_ANIMATION
                )
            }

            if (Settings.canDrawOverlays(appContext)) {
                val label = LockOverlayManager.resolveLabel(appContext, targetPackage)
                LockOverlayManager.show(appContext, targetPackage, label, lockIntent)
            }

            try {
                if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.UPSIDE_DOWN_CAKE) {
                    val options = ActivityOptions.makeBasic()
                        .setPendingIntentBackgroundActivityStartMode(
                            ActivityOptions.MODE_BACKGROUND_ACTIVITY_START_ALLOWED
                        )
                    val pendingIntent = PendingIntent.getActivity(
                        appContext,
                        targetPackage.hashCode(),
                        lockIntent,
                        PendingIntent.FLAG_UPDATE_CURRENT or PendingIntent.FLAG_IMMUTABLE
                    )
                    pendingIntent.send(appContext, 0, null, null, null, null, options.toBundle())
                } else {
                    appContext.startActivity(lockIntent)
                }
            } catch (_: Exception) {
                // Fallback direct start; if blocked by OEM ROM, LockOverlayManager stays visible.
                runCatching { appContext.startActivity(lockIntent) }
            }
        }
    }
}
