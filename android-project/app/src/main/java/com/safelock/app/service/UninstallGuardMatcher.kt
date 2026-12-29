package com.safelock.app.service

/**
 * Pure JVM helper enforcing the explicit user policy:
 * - Installing and updating apps MUST NEVER be blocked.
 * - Only Uninstall / Delete confirmation prompts are intercepted.
 */
object UninstallGuardMatcher {

    val PACKAGE_INSTALLER_AND_SETTINGS_PACKAGES: Set<String> = setOf(
        "com.google.android.packageinstaller",
        "com.android.packageinstaller",
        "com.samsung.android.packageinstaller",
        "com.miui.packageinstaller",
        "com.android.settings",
        "com.google.android.apps.nexuslauncher",
        "com.sec.android.app.launcher"
    )

    private val INSTALL_OR_UPDATE_TERMS = listOf(
        "do you want to install",
        "install this app",
        "install an update",
        "do you want to update",
        "update this app",
        "installing...",
        "app installed"
    )

    private val UNINSTALL_CONFIRM_TERMS = listOf(
        "do you want to uninstall",
        "uninstall this app",
        "uninstall app",
        "delete this app",
        "remove app",
        "uninstall?",
        "want to uninstall"
    )

    fun isUninstallConfirmation(packageName: String, visibleTextSamples: Collection<String>): Boolean {
        if (packageName.isBlank()) return false
        val isRelevantPackage = PACKAGE_INSTALLER_AND_SETTINGS_PACKAGES.any {
            packageName.equals(it, ignoreCase = true) || packageName.contains("packageinstaller", ignoreCase = true)
        }
        if (!isRelevantPackage) return false

        val joined = visibleTextSamples.joinToString(" ").lowercase()
        if (joined.isBlank()) return false

        // Safety first: explicitly never block install or update flows.
        if (INSTALL_OR_UPDATE_TERMS.any { joined.contains(it) }) {
            return false
        }
        return UNINSTALL_CONFIRM_TERMS.any { joined.contains(it) }
    }
}
