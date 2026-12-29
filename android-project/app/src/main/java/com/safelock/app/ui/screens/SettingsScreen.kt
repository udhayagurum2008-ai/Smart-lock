package com.safelock.app.ui.screens

import androidx.compose.foundation.layout.Arrangement
import androidx.compose.foundation.layout.Column
import androidx.compose.foundation.layout.ExperimentalLayoutApi
import androidx.compose.foundation.layout.FlowRow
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
import androidx.compose.material.icons.automirrored.rounded.ArrowBack
import androidx.compose.material.icons.rounded.Close
import androidx.compose.material3.AlertDialog
import androidx.compose.material3.Card
import androidx.compose.material3.CardDefaults
import androidx.compose.material3.Checkbox
import androidx.compose.material3.ExperimentalMaterial3Api
import androidx.compose.material3.FilledTonalButton
import androidx.compose.material3.Icon
import androidx.compose.material3.IconButton
import androidx.compose.material3.InputChip
import androidx.compose.material3.MaterialTheme
import androidx.compose.material3.OutlinedButton
import androidx.compose.material3.OutlinedTextField
import androidx.compose.material3.RadioButton
import androidx.compose.material3.Scaffold
import androidx.compose.material3.SegmentedButton
import androidx.compose.material3.SegmentedButtonDefaults
import androidx.compose.material3.SingleChoiceSegmentedButtonRow
import androidx.compose.material3.Switch
import androidx.compose.material3.Text
import androidx.compose.material3.TextButton
import androidx.compose.material3.TopAppBar
import androidx.compose.runtime.Composable
import androidx.compose.runtime.getValue
import androidx.compose.runtime.mutableIntStateOf
import androidx.compose.runtime.mutableStateOf
import androidx.compose.runtime.remember
import androidx.compose.runtime.rememberCoroutineScope
import androidx.compose.runtime.setValue
import androidx.compose.ui.Alignment
import androidx.compose.ui.Modifier
import androidx.compose.ui.text.font.FontWeight
import androidx.compose.ui.text.input.PasswordVisualTransformation
import androidx.compose.ui.unit.dp
import com.safelock.app.data.AppThemeMode
import com.safelock.app.data.AuthMethod
import com.safelock.app.data.RelockTiming
import com.safelock.app.security.BiometricAvailability
import com.safelock.app.ui.SafeLockUiState
import com.safelock.app.ui.SafeLockViewModel
import com.safelock.app.ui.components.PatternLockGrid
import kotlinx.coroutines.launch

@OptIn(ExperimentalMaterial3Api::class, ExperimentalLayoutApi::class)
@Composable
fun SettingsScreen(
    state: SafeLockUiState,
    viewModel: SafeLockViewModel,
    onOpenEnrollSettings: () -> Unit,
    onBack: () -> Unit
) {
    var pendingBioToggle by remember { mutableStateOf<Pair<String, Boolean>?>(null) }
    var showChangeCredentialDialog by remember { mutableStateOf(false) }
    var showChangeQuestionsDialog by remember { mutableStateOf(false) }
    var customDomainInput by remember { mutableStateOf("") }

    Scaffold(
        topBar = {
            TopAppBar(
                title = { Text("Settings", fontWeight = FontWeight.Bold) },
                navigationIcon = {
                    IconButton(onClick = onBack) {
                        Icon(Icons.AutoMirrored.Rounded.ArrowBack, contentDescription = "Back")
                    }
                }
            )
        }
    ) { padding ->
        Column(
            modifier = Modifier
                .fillMaxSize()
                .padding(padding)
                .padding(horizontal = 16.dp)
                .verticalScroll(rememberScrollState()),
            verticalArrangement = Arrangement.spacedBy(14.dp)
        ) {
            SectionCard(title = "Security · ${state.prefs.authMethod.label}") {
                Row(
                    modifier = Modifier.fillMaxWidth(),
                    horizontalArrangement = Arrangement.spacedBy(10.dp)
                ) {
                    OutlinedButton(
                        onClick = { showChangeCredentialDialog = true },
                        modifier = Modifier.weight(1f)
                    ) {
                        Text("Change Lock")
                    }
                    OutlinedButton(
                        onClick = { showChangeQuestionsDialog = true },
                        modifier = Modifier.weight(1f)
                    ) {
                        Text("Recovery Q&A")
                    }
                }

                if (state.biometricAvailability != BiometricAvailability.NO_HARDWARE) {
                    Spacer(modifier = Modifier.height(12.dp))
                    if (state.biometricAvailability == BiometricAvailability.AVAILABLE) {
                        Row(
                            modifier = Modifier.fillMaxWidth(),
                            verticalAlignment = Alignment.CenterVertically,
                            horizontalArrangement = Arrangement.SpaceBetween
                        ) {
                            Column(modifier = Modifier.weight(1f)) {
                                Text("Fingerprint unlock", style = MaterialTheme.typography.titleSmall, fontWeight = FontWeight.Medium)
                                Text("Used on apps & uninstall prompts.", style = MaterialTheme.typography.bodySmall, color = MaterialTheme.colorScheme.onSurfaceVariant)
                            }
                            Switch(
                                checked = state.prefs.fingerprintEnabled,
                                onCheckedChange = { desired -> pendingBioToggle = "FP" to desired }
                            )
                        }
                        Spacer(modifier = Modifier.height(8.dp))
                        Row(
                            modifier = Modifier.fillMaxWidth(),
                            verticalAlignment = Alignment.CenterVertically,
                            horizontalArrangement = Arrangement.SpaceBetween
                        ) {
                            Column(modifier = Modifier.weight(1f)) {
                                Text("Face unlock (optional)", style = MaterialTheme.typography.titleSmall, fontWeight = FontWeight.Medium)
                                Text("Adds face prompt alongside fingerprint.", style = MaterialTheme.typography.bodySmall, color = MaterialTheme.colorScheme.onSurfaceVariant)
                            }
                            Switch(
                                checked = state.prefs.faceUnlockEnabled,
                                onCheckedChange = { desired -> pendingBioToggle = "FACE" to desired }
                            )
                        }
                        if (state.prefs.faceUnlockEnabled) {
                            Row(
                                modifier = Modifier.fillMaxWidth().padding(top = 4.dp),
                                verticalAlignment = Alignment.CenterVertically
                            ) {
                                Checkbox(
                                    checked = state.prefs.allowWeakFaceBiometric,
                                    onCheckedChange = { viewModel.setAllowWeakFaceBiometric(it) }
                                )
                                Text(
                                    text = "Allow Class 2 (BIOMETRIC_WEAK) face cameras",
                                    style = MaterialTheme.typography.bodySmall
                                )
                            }
                        }
                    } else {
                        Row(
                            modifier = Modifier.fillMaxWidth(),
                            verticalAlignment = Alignment.CenterVertically,
                            horizontalArrangement = Arrangement.SpaceBetween
                        ) {
                            Column(modifier = Modifier.weight(1f)) {
                                Text("No biometric enrolled", style = MaterialTheme.typography.titleSmall, fontWeight = FontWeight.Medium)
                                Text("Enroll fingerprint or face in Android settings.", style = MaterialTheme.typography.bodySmall, color = MaterialTheme.colorScheme.onSurfaceVariant)
                            }
                            FilledTonalButton(onClick = onOpenEnrollSettings) { Text("Enroll") }
                        }
                    }
                }
            }

            SectionCard(title = "Website Blocking (Offline)") {
                Row(
                    modifier = Modifier.fillMaxWidth(),
                    verticalAlignment = Alignment.CenterVertically,
                    horizontalArrangement = Arrangement.SpaceBetween
                ) {
                    Column(modifier = Modifier.weight(1f)) {
                        Text("Block locked app sites in browsers", style = MaterialTheme.typography.titleSmall)
                        Text("Blocks instagram.com when Instagram is locked.", style = MaterialTheme.typography.bodySmall, color = MaterialTheme.colorScheme.onSurfaceVariant)
                    }
                    Switch(
                        checked = state.prefs.websiteBlockingEnabled,
                        onCheckedChange = { viewModel.setWebsiteBlockingEnabled(it) }
                    )
                }
                Row(
                    modifier = Modifier.fillMaxWidth().padding(top = 4.dp),
                    verticalAlignment = Alignment.CenterVertically
                ) {
                    Checkbox(
                        checked = state.prefs.blockSearchKeywords,
                        enabled = state.prefs.websiteBlockingEnabled,
                        onCheckedChange = { viewModel.setBlockSearchKeywords(it) }
                    )
                    Text("Also block plain search queries (e.g. \"instagram\")", style = MaterialTheme.typography.bodySmall)
                }
                Row(
                    modifier = Modifier.fillMaxWidth().padding(top = 6.dp),
                    horizontalArrangement = Arrangement.spacedBy(8.dp),
                    verticalAlignment = Alignment.CenterVertically
                ) {
                    OutlinedTextField(
                        value = customDomainInput,
                        onValueChange = { customDomainInput = it },
                        placeholder = { Text("Add domain (e.g. threads.net)") },
                        singleLine = true,
                        modifier = Modifier.weight(1f)
                    )
                    FilledTonalButton(onClick = {
                        viewModel.addCustomBlockedDomain(customDomainInput)
                        customDomainInput = ""
                    }) {
                        Text("Add")
                    }
                }
                if (state.prefs.customBlockedDomains.isNotEmpty()) {
                    FlowRow(
                        modifier = Modifier.padding(top = 8.dp),
                        horizontalArrangement = Arrangement.spacedBy(6.dp)
                    ) {
                        state.prefs.customBlockedDomains.sorted().forEach { domain ->
                            InputChip(
                                selected = false,
                                onClick = { viewModel.removeCustomBlockedDomain(domain) },
                                label = { Text(domain) },
                                trailingIcon = { Icon(Icons.Rounded.Close, contentDescription = "Remove $domain") }
                            )
                        }
                    }
                }
            }

            SectionCard(title = "Uninstall-Only Protection") {
                Row(
                    modifier = Modifier.fillMaxWidth(),
                    verticalAlignment = Alignment.CenterVertically,
                    horizontalArrangement = Arrangement.SpaceBetween
                ) {
                    Column(modifier = Modifier.weight(1f)) {
                        Text("Lock app uninstallation", style = MaterialTheme.typography.titleSmall)
                        Text(
                            text = "Fingerprint or ${state.prefs.authMethod.label} required to delete apps. Installing & updating apps is never blocked.",
                            style = MaterialTheme.typography.bodySmall,
                            color = MaterialTheme.colorScheme.onSurfaceVariant
                        )
                    }
                    Switch(
                        checked = state.prefs.uninstallProtectionEnabled,
                        onCheckedChange = { viewModel.setUninstallProtectionEnabled(it) }
                    )
                }
            }

            SectionCard(title = "Relock timing") {
                RelockTiming.entries.forEach { timing ->
                    Row(
                        modifier = Modifier.fillMaxWidth(),
                        verticalAlignment = Alignment.CenterVertically
                    ) {
                        RadioButton(
                            selected = state.prefs.relockTiming == timing,
                            onClick = { viewModel.setRelockTiming(timing) }
                        )
                        Text(text = timing.label, style = MaterialTheme.typography.bodyMedium)
                    }
                }
            }

            SectionCard(title = "Theme") {
                AppThemeMode.entries.forEach { mode ->
                    Row(
                        modifier = Modifier.fillMaxWidth(),
                        verticalAlignment = Alignment.CenterVertically
                    ) {
                        RadioButton(
                            selected = state.prefs.themeMode == mode,
                            onClick = { viewModel.setThemeMode(mode) }
                        )
                        Text(text = mode.label, style = MaterialTheme.typography.bodyMedium)
                    }
                }
            }

            Spacer(modifier = Modifier.height(16.dp))
        }
    }

    pendingBioToggle?.let { (kind, targetEnabled) ->
        VerifySecretDialog(
            title = if (kind == "FACE") {
                if (targetEnabled) "Enable Face Unlock" else "Disable Face Unlock"
            } else {
                if (targetEnabled) "Enable Fingerprint" else "Disable Fingerprint"
            },
            method = state.prefs.authMethod,
            onVerify = { viewModel.verifySecret(it) },
            onVerified = {
                if (kind == "FACE") viewModel.setFaceUnlockEnabled(targetEnabled)
                else viewModel.setFingerprintEnabled(targetEnabled)
                pendingBioToggle = null
            },
            onDismiss = { pendingBioToggle = null }
        )
    }

    if (showChangeCredentialDialog) {
        ChangeCredentialDialog(
            currentMethod = state.prefs.authMethod,
            onVerifyCurrent = { viewModel.verifySecret(it) },
            onSave = { method, secret ->
                viewModel.updateCredential(method, secret)
                showChangeCredentialDialog = false
            },
            onDismiss = { showChangeCredentialDialog = false }
        )
    }

    if (showChangeQuestionsDialog) {
        ChangeQuestionsDialog(
            currentMethod = state.prefs.authMethod,
            currentQ1 = state.prefs.securityQuestion,
            currentQ2 = state.prefs.secondaryQuestion.ifBlank { DEFAULT_SECURITY_QUESTIONS[1] },
            onVerifyCurrent = { viewModel.verifySecret(it) },
            onSave = { q1, a1, q2, a2 ->
                viewModel.updateRecoveryQuestions(q1, a1, q2, a2)
                showChangeQuestionsDialog = false
            },
            onDismiss = { showChangeQuestionsDialog = false }
        )
    }
}

@Composable
private fun SectionCard(title: String, content: @Composable () -> Unit) {
    Card(
        shape = RoundedCornerShape(18.dp),
        colors = CardDefaults.cardColors(containerColor = MaterialTheme.colorScheme.surfaceVariant)
    ) {
        Column(modifier = Modifier.fillMaxWidth().padding(16.dp)) {
            Text(text = title, style = MaterialTheme.typography.titleMedium, fontWeight = FontWeight.Bold)
            Spacer(modifier = Modifier.height(10.dp))
            content()
        }
    }
}

@Composable
private fun VerifySecretDialog(
    title: String,
    method: AuthMethod,
    onVerify: suspend (String) -> Boolean,
    onVerified: () -> Unit,
    onDismiss: () -> Unit
) {
    val scope = rememberCoroutineScope()
    var input by remember { mutableStateOf("") }
    var error by remember { mutableStateOf<String?>(null) }

    AlertDialog(
        onDismissRequest = onDismiss,
        title = { Text(title) },
        text = {
            Column(verticalArrangement = Arrangement.spacedBy(8.dp)) {
                if (method == AuthMethod.PATTERN) {
                    Text("Draw current pattern to confirm.")
                    PatternLockGrid(actionLabel = "Confirm", onPatternComplete = { serialized ->
                        scope.launch {
                            if (onVerify(serialized)) onVerified() else error = "Incorrect pattern"
                        }
                    })
                } else {
                    Text("Enter your current ${method.label} to confirm.")
                    OutlinedTextField(
                        value = input,
                        onValueChange = {
                            input = if (method == AuthMethod.PIN) it.filter(Char::isDigit).take(6) else it
                            error = null
                        },
                        label = { Text("Current ${method.label}") },
                        visualTransformation = PasswordVisualTransformation(),
                        singleLine = true
                    )
                }
                error?.let { Text(it, color = MaterialTheme.colorScheme.error) }
            }
        },
        confirmButton = {
            if (method != AuthMethod.PATTERN) {
                TextButton(onClick = {
                    scope.launch {
                        if (onVerify(input)) onVerified() else error = "Incorrect ${method.label}"
                    }
                }) { Text("Confirm") }
            }
        },
        dismissButton = { TextButton(onClick = onDismiss) { Text("Cancel") } }
    )
}

@Composable
private fun ChangeCredentialDialog(
    currentMethod: AuthMethod,
    onVerifyCurrent: suspend (String) -> Boolean,
    onSave: (AuthMethod, String) -> Unit,
    onDismiss: () -> Unit
) {
    val scope = rememberCoroutineScope()
    var verifiedCurrent by remember { mutableStateOf(false) }
    var currentInput by remember { mutableStateOf("") }
    var newMethod by remember { mutableStateOf(currentMethod) }
    var newSecret by remember { mutableStateOf("") }
    var confirmSecret by remember { mutableStateOf("") }
    var patternStep by remember { mutableIntStateOf(0) }
    var firstPattern by remember { mutableStateOf("") }
    var error by remember { mutableStateOf<String?>(null) }

    AlertDialog(
        onDismissRequest = onDismiss,
        title = { Text(if (verifiedCurrent) "Set New Credential" else "Verify Current ${currentMethod.label}") },
        text = {
            Column(
                modifier = Modifier.verticalScroll(rememberScrollState()),
                verticalArrangement = Arrangement.spacedBy(8.dp)
            ) {
                if (!verifiedCurrent) {
                    if (currentMethod == AuthMethod.PATTERN) {
                        PatternLockGrid(actionLabel = "Verify", onPatternComplete = { s ->
                            scope.launch {
                                if (onVerifyCurrent(s)) { verifiedCurrent = true; error = null }
                                else error = "Incorrect current pattern."
                            }
                        })
                    } else {
                        OutlinedTextField(
                            value = currentInput,
                            onValueChange = {
                                currentInput = if (currentMethod == AuthMethod.PIN) it.filter(Char::isDigit).take(6) else it
                                error = null
                            },
                            label = { Text("Current ${currentMethod.label}") },
                            visualTransformation = PasswordVisualTransformation(),
                            singleLine = true
                        )
                    }
                } else {
                    SingleChoiceSegmentedButtonRow(modifier = Modifier.fillMaxWidth()) {
                        AuthMethod.entries.forEachIndexed { idx, entry ->
                            SegmentedButton(
                                selected = newMethod == entry,
                                onClick = {
                                    newMethod = entry
                                    newSecret = ""
                                    confirmSecret = ""
                                    patternStep = 0
                                    firstPattern = ""
                                    error = null
                                },
                                shape = SegmentedButtonDefaults.itemShape(idx, AuthMethod.entries.size)
                            ) { Text(entry.label) }
                        }
                    }
                    when (newMethod) {
                        AuthMethod.PIN -> {
                            OutlinedTextField(
                                value = newSecret,
                                onValueChange = { newSecret = it.filter(Char::isDigit).take(6); error = null },
                                label = { Text("New PIN (4–6 digits)") },
                                singleLine = true
                            )
                            OutlinedTextField(
                                value = confirmSecret,
                                onValueChange = { confirmSecret = it.filter(Char::isDigit).take(6); error = null },
                                label = { Text("Confirm new PIN") },
                                singleLine = true
                            )
                        }
                        AuthMethod.PASSWORD -> {
                            OutlinedTextField(
                                value = newSecret,
                                onValueChange = { newSecret = it; error = null },
                                label = { Text("New password (4+ chars)") },
                                visualTransformation = PasswordVisualTransformation(),
                                singleLine = true
                            )
                            OutlinedTextField(
                                value = confirmSecret,
                                onValueChange = { confirmSecret = it; error = null },
                                label = { Text("Confirm password") },
                                visualTransformation = PasswordVisualTransformation(),
                                singleLine = true
                            )
                        }
                        AuthMethod.PATTERN -> {
                            PatternLockGrid(
                                actionLabel = if (patternStep == 0) "Next" else "Save",
                                onPatternComplete = { s ->
                                    if (patternStep == 0) {
                                        firstPattern = s; patternStep = 1; error = null
                                    } else if (s == firstPattern) {
                                        onSave(AuthMethod.PATTERN, s)
                                    } else {
                                        error = "Patterns did not match."; patternStep = 0; firstPattern = ""
                                    }
                                }
                            )
                        }
                    }
                }
                error?.let { Text(it, color = MaterialTheme.colorScheme.error) }
            }
        },
        confirmButton = {
            if (!verifiedCurrent && currentMethod != AuthMethod.PATTERN) {
                TextButton(onClick = {
                    scope.launch {
                        if (onVerifyCurrent(currentInput)) { verifiedCurrent = true; error = null }
                        else error = "Incorrect current ${currentMethod.label}."
                    }
                }) { Text("Next") }
            } else if (verifiedCurrent && newMethod != AuthMethod.PATTERN) {
                TextButton(onClick = {
                    when {
                        newMethod == AuthMethod.PIN && newSecret.length !in 4..6 -> error = "PIN must be 4–6 digits."
                        newMethod == AuthMethod.PASSWORD && newSecret.trim().length < 4 -> error = "Password must be 4+ characters."
                        newSecret != confirmSecret -> error = "Entries do not match."
                        else -> onSave(newMethod, newSecret)
                    }
                }) { Text("Save") }
            }
        },
        dismissButton = { TextButton(onClick = onDismiss) { Text("Cancel") } }
    )
}

@Composable
private fun ChangeQuestionsDialog(
    currentMethod: AuthMethod,
    currentQ1: String,
    currentQ2: String,
    onVerifyCurrent: suspend (String) -> Boolean,
    onSave: (String, String, String, String) -> Unit,
    onDismiss: () -> Unit
) {
    val scope = rememberCoroutineScope()
    var verifiedCurrent by remember { mutableStateOf(false) }
    var currentInput by remember { mutableStateOf("") }
    var q1 by remember { mutableStateOf(currentQ1) }
    var a1 by remember { mutableStateOf("") }
    var q2 by remember { mutableStateOf(currentQ2) }
    var a2 by remember { mutableStateOf("") }
    var error by remember { mutableStateOf<String?>(null) }

    AlertDialog(
        onDismissRequest = onDismiss,
        title = { Text("Update Recovery Questions") },
        text = {
            Column(
                modifier = Modifier.verticalScroll(rememberScrollState()),
                verticalArrangement = Arrangement.spacedBy(8.dp)
            ) {
                if (!verifiedCurrent) {
                    if (currentMethod == AuthMethod.PATTERN) {
                        PatternLockGrid(actionLabel = "Verify", onPatternComplete = { s ->
                            scope.launch {
                                if (onVerifyCurrent(s)) { verifiedCurrent = true; error = null }
                                else error = "Incorrect pattern."
                            }
                        })
                    } else {
                        OutlinedTextField(
                            value = currentInput,
                            onValueChange = {
                                currentInput = if (currentMethod == AuthMethod.PIN) it.filter(Char::isDigit).take(6) else it
                                error = null
                            },
                            label = { Text("Current ${currentMethod.label}") },
                            visualTransformation = PasswordVisualTransformation(),
                            singleLine = true
                        )
                    }
                } else {
                    OutlinedTextField(value = q1, onValueChange = { q1 = it; error = null }, label = { Text("Question 1") }, singleLine = true)
                    OutlinedTextField(value = a1, onValueChange = { a1 = it; error = null }, label = { Text("Answer 1") }, singleLine = true)
                    OutlinedTextField(value = q2, onValueChange = { q2 = it; error = null }, label = { Text("Question 2") }, singleLine = true)
                    OutlinedTextField(value = a2, onValueChange = { a2 = it; error = null }, label = { Text("Answer 2") }, singleLine = true)
                }
                error?.let { Text(it, color = MaterialTheme.colorScheme.error) }
            }
        },
        confirmButton = {
            if (!verifiedCurrent && currentMethod != AuthMethod.PATTERN) {
                TextButton(onClick = {
                    scope.launch {
                        if (onVerifyCurrent(currentInput)) { verifiedCurrent = true; error = null }
                        else error = "Incorrect current ${currentMethod.label}."
                    }
                }) { Text("Next") }
            } else if (verifiedCurrent) {
                TextButton(onClick = {
                    when {
                        q1.trim().length < 5 || q2.trim().length < 5 -> error = "Enter two valid questions."
                        a1.trim().length < 2 || a2.trim().length < 2 -> error = "Answers must be 2+ characters."
                        else -> onSave(q1, a1, q2, a2)
                    }
                }) { Text("Save") }
            }
        },
        dismissButton = { TextButton(onClick = onDismiss) { Text("Cancel") } }
    )
}
