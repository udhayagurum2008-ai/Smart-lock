package com.safelock.app.service

import android.app.admin.DeviceAdminReceiver
import android.content.Context
import android.content.Intent

/**
 * Minimal DeviceAdminReceiver solely to prevent unauthenticated direct uninstallation
 * of SafeLock itself. Declares zero wipe, camera, or password policies.
 */
class SafeLockDeviceAdminReceiver : DeviceAdminReceiver() {
    override fun onDisableRequested(context: Context, intent: Intent): CharSequence {
        return "Disabling SafeLock Uninstall Protection allows SafeLock to be removed without authentication."
    }
}
