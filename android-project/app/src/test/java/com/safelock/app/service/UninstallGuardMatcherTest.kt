package com.safelock.app.service

import org.junit.Assert.assertFalse
import org.junit.Assert.assertTrue
import org.junit.Test

class UninstallGuardMatcherTest {

    @Test
    fun neverBlocksInstallOrUpdateDialogs() {
        assertFalse(
            UninstallGuardMatcher.isUninstallConfirmation(
                packageName = "com.google.android.packageinstaller",
                visibleTextSamples = listOf("Do you want to install this app?", "Install", "Cancel")
            )
        )
        assertFalse(
            UninstallGuardMatcher.isUninstallConfirmation(
                packageName = "com.android.packageinstaller",
                visibleTextSamples = listOf("Do you want to update this app?", "Update")
            )
        )
    }

    @Test
    fun neverBlocksSettingsAppInfoOrNotificationPages() {
        assertFalse(
            UninstallGuardMatcher.isUninstallConfirmation(
                packageName = "com.android.settings",
                visibleTextSamples = listOf("App info", "SafeLock", "Notifications", "Permissions", "Force stop", "Uninstall app")
            )
        )
        assertFalse(
            UninstallGuardMatcher.isUninstallConfirmation(
                packageName = "com.android.settings",
                visibleTextSamples = listOf("Restricted setting", "Allow restricted settings", "Uninstall?")
            )
        )
    }

    @Test
    fun blocksUninstallConfirmationDialogsInInstallerAndSettings() {
        assertTrue(
            UninstallGuardMatcher.isUninstallConfirmation(
                packageName = "com.google.android.packageinstaller",
                visibleTextSamples = listOf("Instagram", "Do you want to uninstall this app?", "OK", "Cancel")
            )
        )
        assertTrue(
            UninstallGuardMatcher.isUninstallConfirmation(
                packageName = "com.android.settings",
                visibleTextSamples = listOf("SafeLock", "Uninstall app", "OK", "Cancel")
            )
        )
    }

    @Test
    fun ignoresNonInstallerAppsMentioningUninstall() {
        assertFalse(
            UninstallGuardMatcher.isUninstallConfirmation(
                packageName = "com.android.chrome",
                visibleTextSamples = listOf("How to uninstall this app")
            )
        )
    }
}
