package com.safelock.app.ui.screens

import android.graphics.drawable.Drawable
import androidx.compose.foundation.Image
import androidx.compose.foundation.layout.Arrangement
import androidx.compose.foundation.layout.Box
import androidx.compose.foundation.layout.Column
import androidx.compose.foundation.layout.Row
import androidx.compose.foundation.layout.Spacer
import androidx.compose.foundation.layout.fillMaxSize
import androidx.compose.foundation.layout.fillMaxWidth
import androidx.compose.foundation.layout.height
import androidx.compose.foundation.layout.padding
import androidx.compose.foundation.layout.size
import androidx.compose.foundation.lazy.LazyColumn
import androidx.compose.foundation.lazy.items
import androidx.compose.foundation.shape.RoundedCornerShape
import androidx.compose.material.icons.Icons
import androidx.compose.material.icons.rounded.Lock
import androidx.compose.material.icons.rounded.Search
import androidx.compose.material.icons.rounded.Settings
import androidx.compose.material.icons.rounded.Warning
import androidx.compose.material3.AssistChip
import androidx.compose.material3.Card
import androidx.compose.material3.CardDefaults
import androidx.compose.material3.CircularProgressIndicator
import androidx.compose.material3.ExperimentalMaterial3Api
import androidx.compose.material3.FilledTonalButton
import androidx.compose.material3.Icon
import androidx.compose.material3.IconButton
import androidx.compose.material3.MaterialTheme
import androidx.compose.material3.OutlinedTextField
import androidx.compose.material3.Scaffold
import androidx.compose.material3.SegmentedButton
import androidx.compose.material3.SegmentedButtonDefaults
import androidx.compose.material3.SingleChoiceSegmentedButtonRow
import androidx.compose.material3.Switch
import androidx.compose.material3.Text
import androidx.compose.material3.TopAppBar
import androidx.compose.runtime.Composable
import androidx.compose.runtime.remember
import androidx.compose.ui.Alignment
import androidx.compose.ui.Modifier
import androidx.compose.ui.graphics.asImageBitmap
import androidx.compose.ui.text.font.FontWeight
import androidx.compose.ui.unit.dp
import androidx.core.graphics.drawable.toBitmap
import com.safelock.app.data.LaunchableApp
import com.safelock.app.service.WebsiteDomainMatcher
import com.safelock.app.ui.AppFilter
import com.safelock.app.ui.SafeLockUiState

@OptIn(ExperimentalMaterial3Api::class)
@Composable
fun HomeScreen(
    state: SafeLockUiState,
    onToggleProtection: (Boolean) -> Unit,
    onToggleAppLocked: (String, Boolean) -> Unit,
    onSearchChange: (String) -> Unit,
    onFilterChange: (AppFilter) -> Unit,
    onOpenPermissions: () -> Unit,
    onOpenSettings: () -> Unit
) {
    val filteredApps = remember(state.apps, state.searchQuery, state.filter, state.prefs.lockedPackages) {
        state.apps.filter { app ->
            val matchesFilter = state.filter == AppFilter.ALL ||
                app.packageName in state.prefs.lockedPackages
            val matchesSearch = state.searchQuery.isBlank() ||
                app.label.contains(state.searchQuery.trim(), ignoreCase = true)
            matchesFilter && matchesSearch
        }
    }

    Scaffold(
        topBar = {
            TopAppBar(
                title = { Text("SafeLock Vault", fontWeight = FontWeight.Bold) },
                actions = {
                    IconButton(onClick = onOpenSettings) {
                        Icon(Icons.Rounded.Settings, contentDescription = "Settings")
                    }
                }
            )
        }
    ) { padding ->
        Column(
            modifier = Modifier
                .fillMaxSize()
                .padding(padding)
                .padding(horizontal = 16.dp),
            verticalArrangement = Arrangement.spacedBy(10.dp)
        ) {
            val engineSummary = when {
                !state.prefs.protectionEnabled -> "Protection Paused"
                state.isAppLockServiceRunning && state.isAccessibilityServiceRunning ->
                    "Locked & Active (Instant + Service)"
                state.isAccessibilityServiceRunning ->
                    "Locked & Active (Instant Guard)"
                state.isAppLockServiceRunning ->
                    "Locked & Active (Foreground Service)"
                else -> "Engine Stopped — Tap Restart"
            }

            Card(
                shape = RoundedCornerShape(18.dp),
                colors = CardDefaults.cardColors(
                    containerColor = when {
                        state.prefs.protectionEnabled && state.isAnyLockEngineActive ->
                            MaterialTheme.colorScheme.primaryContainer
                        state.prefs.protectionEnabled ->
                            MaterialTheme.colorScheme.errorContainer
                        else -> MaterialTheme.colorScheme.surfaceVariant
                    }
                )
            ) {
                Column(modifier = Modifier.fillMaxWidth().padding(14.dp)) {
                    Row(
                        modifier = Modifier.fillMaxWidth(),
                        verticalAlignment = Alignment.CenterVertically,
                        horizontalArrangement = Arrangement.SpaceBetween
                    ) {
                        Column(modifier = Modifier.weight(1f)) {
                            Text(
                                text = engineSummary,
                                style = MaterialTheme.typography.titleMedium,
                                fontWeight = FontWeight.Bold,
                                color = when {
                                    state.prefs.protectionEnabled && !state.isAnyLockEngineActive ->
                                        MaterialTheme.colorScheme.onErrorContainer
                                    state.prefs.protectionEnabled ->
                                        MaterialTheme.colorScheme.onPrimaryContainer
                                    else -> MaterialTheme.colorScheme.onSurface
                                }
                            )
                            Text(
                                text = "${state.prefs.lockedPackages.size} locked · ${state.prefs.authMethod.label} mode",
                                style = MaterialTheme.typography.bodySmall,
                                color = when {
                                    state.prefs.protectionEnabled && !state.isAnyLockEngineActive ->
                                        MaterialTheme.colorScheme.onErrorContainer.copy(alpha = 0.85f)
                                    state.prefs.protectionEnabled ->
                                        MaterialTheme.colorScheme.onPrimaryContainer.copy(alpha = 0.85f)
                                    else -> MaterialTheme.colorScheme.onSurfaceVariant
                                }
                            )
                        }
                        Switch(
                            checked = state.prefs.protectionEnabled,
                            onCheckedChange = onToggleProtection
                        )
                    }
                    if (state.prefs.protectionEnabled && !state.isAnyLockEngineActive) {
                        Spacer(modifier = Modifier.height(8.dp))
                        FilledTonalButton(onClick = { onToggleProtection(true) }) {
                            Text("Restart Lock Engine")
                        }
                    }
                    state.serviceStatusError?.let { err ->
                        Spacer(modifier = Modifier.height(6.dp))
                        Text(
                            text = err,
                            style = MaterialTheme.typography.bodySmall,
                            color = MaterialTheme.colorScheme.error
                        )
                    }
                    Row(
                        modifier = Modifier.padding(top = 8.dp),
                        horizontalArrangement = Arrangement.spacedBy(6.dp)
                    ) {
                        AssistChip(
                            onClick = onOpenSettings,
                            label = { Text(if (state.prefs.websiteBlockingEnabled) "Web ON" else "Web OFF") }
                        )
                        AssistChip(
                            onClick = onOpenSettings,
                            label = { Text(if (state.prefs.uninstallProtectionEnabled) "Uninstall Locked" else "Uninstall Off") }
                        )
                    }
                }
            }

            if (!state.permissions.allRequiredGranted) {
                Card(
                    shape = RoundedCornerShape(16.dp),
                    colors = CardDefaults.cardColors(containerColor = MaterialTheme.colorScheme.errorContainer)
                ) {
                    Row(
                        modifier = Modifier
                            .fillMaxWidth()
                            .padding(14.dp),
                        verticalAlignment = Alignment.CenterVertically,
                        horizontalArrangement = Arrangement.spacedBy(12.dp)
                    ) {
                        Icon(
                            imageVector = Icons.Rounded.Warning,
                            contentDescription = null,
                            tint = MaterialTheme.colorScheme.onErrorContainer
                        )
                        Column(modifier = Modifier.weight(1f)) {
                            Text(
                                text = "Permission missing",
                                style = MaterialTheme.typography.titleSmall,
                                fontWeight = FontWeight.Bold,
                                color = MaterialTheme.colorScheme.onErrorContainer
                            )
                            Text(
                                text = "Restore Usage Access & Display Over Other Apps to lock apps.",
                                style = MaterialTheme.typography.bodySmall,
                                color = MaterialTheme.colorScheme.onErrorContainer
                            )
                        }
                        FilledTonalButton(onClick = onOpenPermissions) {
                            Text("Fix")
                        }
                    }
                }
            } else if (!state.permissions.accessibilityGranted && state.prefs.lockedPackages.isNotEmpty()) {
                Card(
                    shape = RoundedCornerShape(16.dp),
                    colors = CardDefaults.cardColors(containerColor = MaterialTheme.colorScheme.secondaryContainer)
                ) {
                    Row(
                        modifier = Modifier
                            .fillMaxWidth()
                            .padding(12.dp),
                        verticalAlignment = Alignment.CenterVertically,
                        horizontalArrangement = Arrangement.spacedBy(10.dp)
                    ) {
                        Column(modifier = Modifier.weight(1f)) {
                            Text(
                                text = "Enable Instant Guard (Recommended)",
                                style = MaterialTheme.typography.titleSmall,
                                fontWeight = FontWeight.SemiBold,
                                color = MaterialTheme.colorScheme.onSecondaryContainer
                            )
                            Text(
                                text = "Turn on SafeLock Accessibility for instant locking, website blocking, and uninstall guard.",
                                style = MaterialTheme.typography.bodySmall,
                                color = MaterialTheme.colorScheme.onSecondaryContainer
                            )
                        }
                        FilledTonalButton(onClick = onOpenPermissions) {
                            Text("Enable")
                        }
                    }
                }
            }

            OutlinedTextField(
                value = state.searchQuery,
                onValueChange = onSearchChange,
                placeholder = { Text("Search apps") },
                leadingIcon = { Icon(Icons.Rounded.Search, contentDescription = null) },
                singleLine = true,
                shape = RoundedCornerShape(14.dp),
                modifier = Modifier.fillMaxWidth()
            )

            SingleChoiceSegmentedButtonRow(modifier = Modifier.fillMaxWidth()) {
                SegmentedButton(
                    selected = state.filter == AppFilter.ALL,
                    onClick = { onFilterChange(AppFilter.ALL) },
                    shape = SegmentedButtonDefaults.itemShape(index = 0, count = 2)
                ) {
                    Text("All (${state.apps.size})")
                }
                SegmentedButton(
                    selected = state.filter == AppFilter.LOCKED,
                    onClick = { onFilterChange(AppFilter.LOCKED) },
                    shape = SegmentedButtonDefaults.itemShape(index = 1, count = 2)
                ) {
                    Text("Locked (${state.prefs.lockedPackages.size})")
                }
            }

            when {
                state.isLoadingApps -> {
                    Box(
                        modifier = Modifier.fillMaxWidth().weight(1f),
                        contentAlignment = Alignment.Center
                    ) {
                        CircularProgressIndicator()
                    }
                }
                filteredApps.isEmpty() -> {
                    Box(
                        modifier = Modifier.fillMaxWidth().weight(1f),
                        contentAlignment = Alignment.Center
                    ) {
                        Column(
                            horizontalAlignment = Alignment.CenterHorizontally,
                            verticalArrangement = Arrangement.spacedBy(8.dp)
                        ) {
                            Icon(
                                imageVector = Icons.Rounded.Lock,
                                contentDescription = null,
                                tint = MaterialTheme.colorScheme.onSurfaceVariant,
                                modifier = Modifier.size(40.dp)
                            )
                            Text(
                                text = if (state.filter == AppFilter.LOCKED && state.searchQuery.isBlank()) {
                                    "No apps locked yet"
                                } else {
                                    "No matching apps found"
                                },
                                style = MaterialTheme.typography.titleSmall,
                                fontWeight = FontWeight.SemiBold
                            )
                            Text(
                                text = "Toggle any app switch to protect it and its website.",
                                style = MaterialTheme.typography.bodySmall,
                                color = MaterialTheme.colorScheme.onSurfaceVariant
                            )
                        }
                    }
                }
                else -> {
                    LazyColumn(
                        modifier = Modifier.weight(1f),
                        verticalArrangement = Arrangement.spacedBy(8.dp)
                    ) {
                        items(filteredApps, key = { it.packageName }) { app ->
                            val isLocked = app.packageName in state.prefs.lockedPackages
                            val domainHint = WebsiteDomainMatcher.APP_DOMAIN_MAP[app.packageName]?.domains?.firstOrNull()
                            AppRow(
                                app = app,
                                isLocked = isLocked,
                                domainHint = if (state.prefs.websiteBlockingEnabled) domainHint else null,
                                onToggle = { onToggleAppLocked(app.packageName, it) }
                            )
                        }
                        item { Spacer(modifier = Modifier.height(16.dp)) }
                    }
                }
            }
        }
    }
}

@Composable
private fun AppRow(
    app: LaunchableApp,
    isLocked: Boolean,
    domainHint: String?,
    onToggle: (Boolean) -> Unit
) {
    val bitmap = remember(app.packageName) { drawableToImageBitmap(app.icon) }
    Card(
        shape = RoundedCornerShape(16.dp),
        colors = CardDefaults.cardColors(containerColor = MaterialTheme.colorScheme.surfaceVariant)
    ) {
        Row(
            modifier = Modifier
                .fillMaxWidth()
                .padding(horizontal = 14.dp, vertical = 12.dp),
            verticalAlignment = Alignment.CenterVertically,
            horizontalArrangement = Arrangement.spacedBy(12.dp)
        ) {
            Image(
                bitmap = bitmap,
                contentDescription = app.label,
                modifier = Modifier.size(40.dp)
            )
            Column(modifier = Modifier.weight(1f)) {
                Text(
                    text = app.label,
                    style = MaterialTheme.typography.titleSmall,
                    fontWeight = FontWeight.Medium
                )
                Text(
                    text = when {
                        isLocked && domainHint != null -> "Protected · blocks $domainHint"
                        isLocked -> "Protected"
                        domainHint != null -> "Unlocked · $domainHint"
                        else -> "Unlocked"
                    },
                    style = MaterialTheme.typography.bodySmall,
                    color = if (isLocked) MaterialTheme.colorScheme.primary
                    else MaterialTheme.colorScheme.onSurfaceVariant
                )
            }
            Switch(checked = isLocked, onCheckedChange = onToggle)
        }
    }
}

private fun drawableToImageBitmap(drawable: Drawable) =
    drawable.toBitmap(width = 96, height = 96).asImageBitmap()
