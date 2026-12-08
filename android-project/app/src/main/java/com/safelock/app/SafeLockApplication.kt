package com.safelock.app

import android.app.Application
import android.app.NotificationChannel
import android.app.NotificationManager

class SafeLockApplication : Application() {

    override fun onCreate() {
        super.onCreate()
        createProtectionNotificationChannel()
    }

    private fun createProtectionNotificationChannel() {
        val channel = NotificationChannel(
            PROTECTION_CHANNEL_ID,
            getString(R.string.channel_protection_name),
            NotificationManager.IMPORTANCE_LOW
        ).apply {
            description = getString(R.string.channel_protection_desc)
            setShowBadge(false)
            enableLights(false)
            enableVibration(false)
        }
        val manager = getSystemService(NotificationManager::class.java)
        manager.createNotificationChannel(channel)
    }

    companion object {
        const val PROTECTION_CHANNEL_ID = "safelock_protection_channel"
        const val PROTECTION_NOTIFICATION_ID = 1001
    }
}
