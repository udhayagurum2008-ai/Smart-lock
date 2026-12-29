package com.safelock.app.ui.screens

import android.Manifest
import android.app.Activity
import android.content.Context
import android.os.Build
import androidx.activity.compose.rememberLauncherForActivityResult
import androidx.activity.result.contract.ActivityResultContracts
import androidx.compose.foundation.layout.Arrangement
import androidx.compose.foundation.layout.Column
import androidx.compose.foundation.layout.Row
import androidx.compose.foundation.layout.Spacer
import androidx.compose.foundation.layout.fillMaxSize
import androidx.compose.foundation.layout.fillMaxWidth
import androidx.compose.foundation.layout.height
import androidx.compose.foundation.layout.padding
import androidx.compose.foundation.rememberScrollState
import androidx.compose.foundation.shape.RoundedCornerShape
import androidx.compose.foundation.verticalScroll
import androidx.compose.material.icons.Icons
import androidx.compose.material.icons.rounded.CheckCircle
import androidx.compose.material.icons.rounded.Info
import androidx.compose.material3.Button
import androidx.compose.material3.Card
import androidx.compose.material3.CardDefaults
import androidx.compose.material3.FilledTonalButton
import androidx.compose.material3.Icon
import androidx.compose.material3.MaterialTheme
import androidx.compose.material3.OutlinedButton
import androidx.compose.material3.Scaffold
import androidx.compose.material3.Text
import androidx.compose.material3.TextButton
import androidx.compose.runtime.Composable
import androidx.compose.runtime.DisposableEffect
import androidx.compose.runtime.getValue
import androidx.compose.runtime.mutableStateOf
import androidx.compose.runtime.remember
import androidx.compose.runtime.setValue
import androidx.compose.ui.Alignment
import androidx.compose.ui.Modifier
import androidx.compose.ui.platform.LocalContext
import androidx.compose.ui.text.font.FontWeight
import androidx.compose.ui.unit.dp
import androidx.core.app.ActivityCompat
import androidx.lifecycle.Lifecycle
import androidx.lifecycle.LifecycleEventObserver
import androidx.lifecycle.compose.LocalLifecycleOwner
import com.safelock.app.system.PermissionChecker
import com.safelock.app.system.PermissionStatus

private const val PREFS_UI_FLAGS = "safelock_ui_flags"
private const val KEY_ASKED_NOTIFICATIONS = "asked_post_notifications"

@Composable
fun PermissionsScreen(
    permissions: PermissionStatus,
    isOnboarding: Boolean,
    onLaunchingSystemSettings: () -> Unit,
    onRefreshPermissions: () -> Unit,
    onContinue: () -> Unit
) {
    val context = LocalContext.current
    val activity = context as? Activity
    val lifecycleOwner = LocalLifecycleOwner.current
    val uiPrefs = remember(context) {
        context.getSharedPreferences(PREFS_UI_FLAGS, Context.MODE_PRIVATE)
    }

    var askedNotifications by remember {
        mutableStateOf(uiPrefs.getBoolean(KEY_ASKED_NOTIFICATIONS, false))
    }
    var notifHint by remember { mutableStateOf<String?>(null) }

    val notificationLauncher = rememberLauncherForActivityResult(
        contract = ActivityResultContracts.RequestPermission()
    ) { granted ->
        if (!granted) {
            notifHint = "Android blocked or skipped the popup. Tap \"App Settings\" below to turn Notifications on manually."
        } else {
            notifHint = null
        }
        onRefreshPermissions()
    }

    val openSettings = { intent: android.content.Intent ->
        onLaunchingSystemSettings()
        PermissionChecker.openSettingsSafely(context, intent)
    }

    val notificationsHealthy = permissions.notificationsGranted && !permissions.notificationChannelBlocked

    DisposableEffect(lifecycleOwner) {
        val observer = LifecycleEventObserver { _, event ->
            if (event == Lifecycle.Event.ON_RESUME) {
                onRefreshPermissions()
            }
        }
        lifecycleOwner.lifecycle.addObserver(observer)
        onDispose { lifecycleOwner.lifecycle.removeObserver(observer) }
    }

    Scaffold { padding ->
        Column(
            modifier = Modifier
                .fillMaxSize()
                .padding(padding)
                .padding(horizontal = 20.dp, vertical = 16.dp)
                .verticalScroll(rememberScrollState()),
            verticalArrangement = Arrangement.SpaceBetween
        ) {
            Column(verticalArrangement = Arrangement.spacedBy(10.dp)) {
                Text(
                    text = "System Permissions",
                    style = MaterialTheme.typography.headlineSmall,
                    fontWeight = FontWeight.Bold
                )
                Text(
                    text = "Enable Usage Access and Display Over Other Apps to lock apps, plus Notifications, Accessibility, and Device Admin for full protection.",
                    style = MaterialTheme.typography.bodySmall,
                    color = MaterialTheme.colorScheme.onSurfaceVariant
                )

                PermissionCard(
                    title = "Usage Access (Required)",
                    reason = "Detects when a locked app opens.",
                    granted = permissions.usageAccessGranted,
                    onGrant = { openSettings(PermissionChecker.usageAccessIntent()) }
                )
                PermissionCard(
                    title = "Display Over Other Apps (Required)",
                    reason = "Opens the lock screen above locked apps on Android 10+.",
                    granted = permissions.overlayGranted,
                    onGrant = { openSettings(PermissionChecker.overlaySettingsIntent(context)) }
                )
                PermissionCard(
                    title = "Notifications (Recommended)",
                    reason = when {
                        permissions.notificationChannelBlocked ->
                            "The 'App Protection' notification channel is turned off. Tap Grant to re-enable it."
                        notifHint != null -> notifHint!!
                        else -> "Shows the persistent 'SafeLock Vault active' status notification."
                    },
                    granted = notificationsHealthy,
                    secondaryLabel = if (!notificationsHealthy) "App Settings" else null,
                    onSecondaryClick = {
                        openSettings(
                            if (permissions.notificationChannelBlocked) {
                                PermissionChecker.notificationChannelSettingsIntent(context)
                            } else {
                                PermissionChecker.notificationSettingsIntent(context)
                            }
                        )
                    },
                    onGrant = {
                        if (permissions.notificationChannelBlocked) {
                            openSettings(PermissionChecker.notificationChannelSettingsIntent(context))
                            return@PermissionCard
                        }
                        if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.TIRAMISU) {
                            val showRationale = activity?.let {
                                ActivityCompat.shouldShowRequestPermissionRationale(
                                    it,
                                    Manifest.permission.POST_NOTIFICATIONS
                                )
                            } ?: false
                            if (!askedNotifications || showRationale) {
                                askedNotifications = true
                                uiPrefs.edit().putBoolean(KEY_ASKED_NOTIFICATIONS, true).apply()
                                onLaunchingSystemSettings()
                                notificationLauncher.launch(Manifest.permission.POST_NOTIFICATIONS)
                            } else {
                                // Already denied permanently — open Android App Notification Settings directly.
                                openSettings(PermissionChecker.notificationSettingsIntent(context))
                            }
                        } else {
                            openSettings(PermissionChecker.notificationSettingsIntent(context))
                        }
                    }
                )
                PermissionCard(
                    title = "Ignore Battery Optimisation",
                    reason = "Prevents Android from killing background protection while idle.",
                    granted = permissions.batteryOptimizationIgnored,
                    onGrant = { openSettings(PermissionChecker.batteryOptimizationIntent(context)) }
                )
                PermissionCard(
                    title = "Accessibility Service (Web & Uninstall)",
                    reason = "100% offline guard that checks browser address bars for locked domains (e.g. instagram.com) and intercepts uninstall confirmations. Installs are never blocked.",
                    granted = permissions.accessibilityGranted,
                    onGrant = { openSettings(PermissionChecker.accessibilitySettingsIntent()) }
                )
                PermissionCard(
                    title = "Device Admin (Self-Uninstall Guard)",
                    reason = "Prevents removing SafeLock itself without authentication. Zero wipe policies requested.",
                    granted = permissions.deviceAdminGranted,
                    onGrant = { openSettings(PermissionChecker.deviceAdminIntent(context)) }
                )

                // Android 13-15 sideload Restricted Setting helper card
                Card(
                    shape = RoundedCornerShape(16.dp),
                    colors = CardDefaults.cardColors(containerColor = MaterialTheme.colorScheme.secondaryContainer)
                ) {
                    Column(
                        modifier = Modifier.fillMaxWidth().padding(14.dp),
                        verticalArrangement = Arrangement.spacedBy(6.dp)
                    ) {
                        Row(
                            verticalAlignment = Alignment.CenterVertically,
                            horizontalArrangement = Arrangement.spacedBy(8.dp)
                        ) {
                            Icon(
                                imageVector = Icons.Rounded.Info,
                                contentDescription = null,
                                tint = MaterialTheme.colorScheme.onSecondaryContainer
                            )
                            Text(
                                text = "Android 13–15: Toggle greyed out?",
                                style = MaterialTheme.typography.titleSmall,
                                fontWeight = FontWeight.Bold,
                                color = MaterialTheme.colorScheme.onSecondaryContainer
                            )
                        }
                        Text(
                            text = "If Android shows \"Restricted setting\" or blocks a toggle, tap Open App Info below, tap the top-right ⋮ menu, choose \"Allow restricted settings\", then return here.",
                            style = MaterialTheme.typography.bodySmall,
                            color = MaterialTheme.colorScheme.onSecondaryContainer
                        )
                        OutlinedButton(
                            onClick = { openSettings(PermissionChecker.appInfoIntent(context)) }
                        ) {
                            Text("Open App Info")
                        }
                    }
                }
            }

            Spacer(modifier = Modifier.height(18.dp))

            Button(
                onClick = onContinue,
                enabled = !isOnboarding || permissions.allRequiredGranted,
                modifier = Modifier
                    .fillMaxWidth()
                    .height(52.dp),
                shape = RoundedCornerShape(14.dp)
            ) {
                Text(if (isOnboarding) "Finish Setup" else "Back to SafeLock")
            }
        }
    }
}

@Composable
private fun PermissionCard(
    title: String,
    reason: String,
    granted: Boolean,
    secondaryLabel: String? = null,
    onSecondaryClick: (() -> Unit)? = null,
    onGrant: () -> Unit
) {
    Card(
        shape = RoundedCornerShape(16.dp),
        colors = CardDefaults.cardColors(containerColor = MaterialTheme.colorScheme.surfaceVariant)
    ) {
        Column(modifier = Modifier.fillMaxWidth().padding(14.dp)) {
            Row(
                modifier = Modifier.fillMaxWidth(),
                verticalAlignment = Alignment.CenterVertically,
                horizontalArrangement = Arrangement.spacedBy(12.dp)
            ) {
                Column(modifier = Modifier.weight(1f)) {
                    Text(
                        text = title,
                        style = MaterialTheme.typography.titleSmall,
                        fontWeight = FontWeight.SemiBold
                    )
                    Spacer(modifier = Modifier.height(2.dp))
                    Text(
                        text = reason,
                        style = MaterialTheme.typography.bodySmall,
                        color = MaterialTheme.colorScheme.onSurfaceVariant
                    )
                }
                if (granted) {
                    Icon(
                        imageVector = Icons.Rounded.CheckCircle,
                        contentDescription = "$title granted",
                        tint = MaterialTheme.colorScheme.primary
                    )
                } else {
                    FilledTonalButton(onClick = onGrant) {
                        Text("Grant")
                    }
                }
            }
            if (secondaryLabel != null && onSecondaryClick != null) {
                TextButton(
                    onClick = onSecondaryClick,
                    modifier = Modifier.align(Alignment.End)
                ) {
                    Text(secondaryLabel)
                }
            }
        }
    }
}
