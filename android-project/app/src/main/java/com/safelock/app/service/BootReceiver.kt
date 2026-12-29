package com.safelock.app.service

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
                    PermissionChecker.hasUsageAccess(context.applicationContext) &&
                    PermissionChecker.hasNotificationPermission(context.applicationContext)
                ) {
                    AppLockService.start(context.applicationContext)
                }
            } catch (_: Exception) {
                // Swallow OS background-start restrictions cleanly after reboot.
            } finally {
                pendingResult.finish()
            }
        }
    }
}
