package com.safelock.app.service

/**
 * Pure JVM helper enforcing the explicit user policy:
 * - Installing and updating apps MUST NEVER be blocked.
 * - Settings App Info / Notifications / Restricted Settings screens MUST NEVER be blocked.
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

    // Never bounce the user out of Settings / App Info / Permission / Notification pages.
    private val SETTINGS_NON_DIALOG_PATTERNS = listOf(
        Regex("\\bapp info\\b"),
        Regex("\\bforce stop\\b"),
        Regex("\\bstorage & cache\\b"),
        Regex("\\bstorage and cache\\b"),
        Regex("\\bmobile data\\b"),
        Regex("\\bnotifications\\b"),
        Regex("\\bpermissions\\b"),
        Regex("\\ballow restricted settings\\b"),
        Regex("\\brestricted setting\\b"),
        Regex("\\bdisplay over other apps\\b"),
        Regex("\\busage access\\b"),
        Regex("\\bopen by default\\b")
    )

    // Word boundaries prevent "uninstall this app" from matching "install this app".
    private val INSTALL_OR_UPDATE_PATTERNS = listOf(
        Regex("\\bdo you want to install\\b"),
        Regex("\\binstall this app\\b"),
        Regex("\\binstall an update\\b"),
        Regex("\\bdo you want to update\\b"),
        Regex("\\bupdate this app\\b"),
        Regex("\\binstalling\\.\\.\\."),
        Regex("\\bapp installed\\b")
    )

    private val UNINSTALL_CONFIRM_PATTERNS = listOf(
        Regex("\\bdo you want to uninstall\\b"),
        Regex("\\buninstall this app\\b"),
        Regex("\\buninstall app\\b"),
        Regex("\\bdelete this app\\b"),
        Regex("\\bremove app\\b"),
        Regex("\\buninstall\\?"),
        Regex("\\bwant to uninstall\\b")
    )

    fun isUninstallConfirmation(packageName: String, visibleTextSamples: Collection<String>): Boolean {
        if (packageName.isBlank()) return false
        val isRelevantPackage = PACKAGE_INSTALLER_AND_SETTINGS_PACKAGES.any {
            packageName.equals(it, ignoreCase = true) || packageName.contains("packageinstaller", ignoreCase = true)
        }
        if (!isRelevantPackage) return false

        val joined = visibleTextSamples.joinToString(" ").lowercase()
        if (joined.isBlank()) return false

        // Safety first: never block Settings App Info / Notifications / Restricted Settings screens.
        if (SETTINGS_NON_DIALOG_PATTERNS.any { it.containsMatchIn(joined) }) {
            return false
        }
        // Safety first: explicitly never block install or update flows.
        if (INSTALL_OR_UPDATE_PATTERNS.any { it.containsMatchIn(joined) }) {
            return false
        }
        return UNINSTALL_CONFIRM_PATTERNS.any { it.containsMatchIn(joined) }
    }
}
