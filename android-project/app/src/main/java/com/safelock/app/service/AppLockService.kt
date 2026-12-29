package com.safelock.app.service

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
        if (!startForegroundNotification()) {
            stopSelf()
            return
        }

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
        if (!startForegroundNotification()) {
            stopSelf()
            return START_NOT_STICKY
        }
        startPollingIfInteractive()
        return START_STICKY
    }

    override fun onDestroy() {
        stopPolling()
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

        if (foregroundPkg != lastObservedPackage) {
            LockSessionManager.onForegroundAppChanged(
                previousPackage = lastObservedPackage,
                newPackage = foregroundPkg,
                timing = prefs.relockTiming
            )
            // Clear stale lock target once user leaves the previously locked app.
            if (LockSessionManager.activeLockedPackage != null &&
                LockSessionManager.activeLockedPackage != foregroundPkg
            ) {
                LockSessionManager.clearActiveLockTarget()
            }
            lastObservedPackage = foregroundPkg
        }

        if (foregroundPkg in prefs.lockedPackages &&
            !LockSessionManager.isTemporarilyUnlocked(foregroundPkg, prefs.relockTiming) &&
            LockSessionManager.activeLockedPackage != foregroundPkg
        ) {
            if (!Settings.canDrawOverlays(this)) return
            LockSessionManager.activeLockedPackage = foregroundPkg
            launchLockScreen(foregroundPkg)
        }
    }

    private fun queryLatestForegroundPackage(): String? {
        return try {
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
            latestPkg
        } catch (_: SecurityException) {
            null
        } catch (_: Exception) {
            null
        }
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
            .onFailure { LockSessionManager.clearActiveLockTarget() }
    }

    companion object {
        private const val POLL_INTERVAL_MS = 300L
        private const val QUERY_WINDOW_MS = 2_500L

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
                context.stopService(Intent(context, AppLockService::class.java))
            }
        }
    }
}
