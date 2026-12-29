package com.safelock.app.ui.screens

import android.Manifest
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
import androidx.compose.material3.Button
import androidx.compose.material3.Card
import androidx.compose.material3.CardDefaults
import androidx.compose.material3.FilledTonalButton
import androidx.compose.material3.Icon
import androidx.compose.material3.MaterialTheme
import androidx.compose.material3.Scaffold
import androidx.compose.material3.Text
import androidx.compose.runtime.Composable
import androidx.compose.runtime.DisposableEffect
import androidx.compose.ui.Alignment
import androidx.compose.ui.Modifier
import androidx.compose.ui.platform.LocalContext
import androidx.compose.ui.text.font.FontWeight
import androidx.compose.ui.unit.dp
import androidx.lifecycle.Lifecycle
import androidx.lifecycle.LifecycleEventObserver
import androidx.lifecycle.compose.LocalLifecycleOwner
import com.safelock.app.system.PermissionChecker
import com.safelock.app.system.PermissionStatus

@Composable
fun PermissionsScreen(
    permissions: PermissionStatus,
    isOnboarding: Boolean,
    onRefreshPermissions: () -> Unit,
    onContinue: () -> Unit
) {
    val context = LocalContext.current
    val lifecycleOwner = LocalLifecycleOwner.current

    val notificationLauncher = rememberLauncherForActivityResult(
        contract = ActivityResultContracts.RequestPermission()
    ) {
        onRefreshPermissions()
    }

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
                    text = "Grant required permissions for app locking, plus optional Website/Uninstall Guard and Device Admin self-protection.",
                    style = MaterialTheme.typography.bodySmall,
                    color = MaterialTheme.colorScheme.onSurfaceVariant
                )

                PermissionCard(
                    title = "Usage Access (Required)",
                    reason = "Detects when a locked app opens.",
                    granted = permissions.usageAccessGranted,
                    onGrant = { runCatching { context.startActivity(PermissionChecker.usageAccessIntent()) } }
                )
                PermissionCard(
                    title = "Display Over Other Apps (Required)",
                    reason = "Opens the lock screen above locked apps on Android 10+.",
                    granted = permissions.overlayGranted,
                    onGrant = {
                        runCatching { context.startActivity(PermissionChecker.overlaySettingsIntent(context)) }
                    }
                )
                PermissionCard(
                    title = "Notifications (Required)",
                    reason = "Shows the persistent 'SafeLock Vault active' notification.",
                    granted = permissions.notificationsGranted,
                    onGrant = {
                        if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.TIRAMISU) {
                            notificationLauncher.launch(Manifest.permission.POST_NOTIFICATIONS)
                        } else {
                            runCatching {
                                context.startActivity(PermissionChecker.notificationSettingsIntent(context))
                            }
                        }
                    }
                )
                PermissionCard(
                    title = "Ignore Battery Optimisation",
                    reason = "Prevents Android from killing background protection while idle.",
                    granted = permissions.batteryOptimizationIgnored,
                    onGrant = {
                        runCatching {
                            context.startActivity(PermissionChecker.batteryOptimizationIntent(context))
                        }
                    }
                )
                PermissionCard(
                    title = "Accessibility Service (Web & Uninstall)",
                    reason = "100% offline guard that checks browser address bars for locked domains (e.g. instagram.com) and intercepts uninstall confirmations. Installs are never blocked.",
                    granted = permissions.accessibilityGranted,
                    onGrant = {
                        runCatching { context.startActivity(PermissionChecker.accessibilitySettingsIntent()) }
                    }
                )
                PermissionCard(
                    title = "Device Admin (Self-Uninstall Guard)",
                    reason = "Prevents removing SafeLock itself without authentication. Zero wipe policies requested.",
                    granted = permissions.deviceAdminGranted,
                    onGrant = {
                        runCatching { context.startActivity(PermissionChecker.deviceAdminIntent(context)) }
                    }
                )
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
    onGrant: () -> Unit
) {
    Card(
        shape = RoundedCornerShape(16.dp),
        colors = CardDefaults.cardColors(containerColor = MaterialTheme.colorScheme.surfaceVariant)
    ) {
        Row(
            modifier = Modifier
                .fillMaxWidth()
                .padding(14.dp),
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
    }
}
