package com.safelock.app.ui.screens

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
import androidx.compose.material.icons.automirrored.rounded.ArrowBack
import androidx.compose.material3.AlertDialog
import androidx.compose.material3.Card
import androidx.compose.material3.CardDefaults
import androidx.compose.material3.ExperimentalMaterial3Api
import androidx.compose.material3.FilledTonalButton
import androidx.compose.material3.Icon
import androidx.compose.material3.IconButton
import androidx.compose.material3.MaterialTheme
import androidx.compose.material3.OutlinedButton
import androidx.compose.material3.OutlinedTextField
import androidx.compose.material3.RadioButton
import androidx.compose.material3.Scaffold
import androidx.compose.material3.Switch
import androidx.compose.material3.Text
import androidx.compose.material3.TextButton
import androidx.compose.material3.TopAppBar
import androidx.compose.runtime.Composable
import androidx.compose.runtime.getValue
import androidx.compose.runtime.mutableStateOf
import androidx.compose.runtime.remember
import androidx.compose.runtime.rememberCoroutineScope
import androidx.compose.runtime.setValue
import androidx.compose.ui.Alignment
import androidx.compose.ui.Modifier
import androidx.compose.ui.text.font.FontWeight
import androidx.compose.ui.unit.dp
import com.safelock.app.data.AppThemeMode
import com.safelock.app.data.RelockTiming
import com.safelock.app.security.BiometricAvailability
import com.safelock.app.ui.SafeLockUiState
import com.safelock.app.ui.SafeLockViewModel
import kotlinx.coroutines.launch

@OptIn(ExperimentalMaterial3Api::class)
@Composable
fun SettingsScreen(
    state: SafeLockUiState,
    viewModel: SafeLockViewModel,
    onOpenEnrollSettings: () -> Unit,
    onBack: () -> Unit
) {
    val scope = rememberCoroutineScope()
    var pendingFingerprintToggle by remember { mutableStateOf<Boolean?>(null) }
    var showChangePinDialog by remember { mutableStateOf(false) }
    var showChangeQuestionDialog by remember { mutableStateOf(false) }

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
            verticalArrangement = Arrangement.spacedBy(16.dp)
        ) {
            // Security section
            SectionCard(title = "Security") {
                Row(
                    modifier = Modifier.fillMaxWidth(),
                    horizontalArrangement = Arrangement.spacedBy(10.dp)
                ) {
                    OutlinedButton(
                        onClick = { showChangePinDialog = true },
                        modifier = Modifier.weight(1f)
                    ) {
                        Text("Change PIN")
                    }
                    OutlinedButton(
                        onClick = { showChangeQuestionDialog = true },
                        modifier = Modifier.weight(1f)
                    ) {
                        Text("Recovery Q&A")
                    }
                }

                // Hide all fingerprint options if device has no biometric hardware
                if (state.biometricAvailability != BiometricAvailability.NO_HARDWARE) {
                    Spacer(modifier = Modifier.height(12.dp))
                    if (state.biometricAvailability == BiometricAvailability.AVAILABLE) {
                        Row(
                            modifier = Modifier.fillMaxWidth(),
                            verticalAlignment = Alignment.CenterVertically,
                            horizontalArrangement = Arrangement.SpaceBetween
                        ) {
                            Column(modifier = Modifier.weight(1f)) {
                                Text(
                                    text = "Fingerprint unlock",
                                    style = MaterialTheme.typography.titleSmall,
                                    fontWeight = FontWeight.Medium
                                )
                                Text(
                                    text = "Requires PIN confirmation to change.",
                                    style = MaterialTheme.typography.bodySmall,
                                    color = MaterialTheme.colorScheme.onSurfaceVariant
                                )
                            }
                            Switch(
                                checked = state.prefs.fingerprintEnabled,
                                onCheckedChange = { desired -> pendingFingerprintToggle = desired }
                            )
                        }
                    } else {
                        Row(
                            modifier = Modifier.fillMaxWidth(),
                            verticalAlignment = Alignment.CenterVertically,
                            horizontalArrangement = Arrangement.SpaceBetween
                        ) {
                            Column(modifier = Modifier.weight(1f)) {
                                Text(
                                    text = "No fingerprint registered",
                                    style = MaterialTheme.typography.titleSmall,
                                    fontWeight = FontWeight.Medium
                                )
                                Text(
                                    text = "Enroll a fingerprint in Android security settings.",
                                    style = MaterialTheme.typography.bodySmall,
                                    color = MaterialTheme.colorScheme.onSurfaceVariant
                                )
                            }
                            FilledTonalButton(onClick = onOpenEnrollSettings) {
                                Text("Enroll")
                            }
                        }
                    }
                }
            }

            // Relock timing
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

            // Appearance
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

    // Require current PIN before enabling or disabling fingerprint
    pendingFingerprintToggle?.let { targetEnabled ->
        VerifyPinDialog(
            title = if (targetEnabled) "Enable Fingerprint" else "Disable Fingerprint",
            onVerify = { pin -> viewModel.verifyPin(pin) },
            onVerified = {
                viewModel.setFingerprintEnabled(targetEnabled)
                pendingFingerprintToggle = null
            },
            onDismiss = { pendingFingerprintToggle = null }
        )
    }

    if (showChangePinDialog) {
        ChangePinDialog(
            onVerifyCurrent = { viewModel.verifyPin(it) },
            onSaveNewPin = { newPin ->
                viewModel.updatePin(newPin)
                showChangePinDialog = false
            },
            onDismiss = { showChangePinDialog = false }
        )
    }

    if (showChangeQuestionDialog) {
        ChangeQuestionDialog(
            currentQuestion = state.prefs.securityQuestion,
            onVerifyCurrentPin = { viewModel.verifyPin(it) },
            onSave = { q, a ->
                viewModel.updateSecurityQuestion(q, a)
                showChangeQuestionDialog = false
            },
            onDismiss = { showChangeQuestionDialog = false }
        )
    }
}

@Composable
private fun SectionCard(
    title: String,
    content: @Composable () -> Unit
) {
    Card(
        shape = RoundedCornerShape(18.dp),
        colors = CardDefaults.cardColors(containerColor = MaterialTheme.colorScheme.surfaceVariant)
    ) {
        Column(
            modifier = Modifier
                .fillMaxWidth()
                .padding(16.dp)
        ) {
            Text(
                text = title,
                style = MaterialTheme.typography.titleMedium,
                fontWeight = FontWeight.Bold
            )
            Spacer(modifier = Modifier.height(10.dp))
            content()
        }
    }
}

@Composable
private fun VerifyPinDialog(
    title: String,
    onVerify: suspend (String) -> Boolean,
    onVerified: () -> Unit,
    onDismiss: () -> Unit
) {
    val scope = rememberCoroutineScope()
    var pin by remember { mutableStateOf("") }
    var error by remember { mutableStateOf<String?>(null) }

    AlertDialog(
        onDismissRequest = onDismiss,
        title = { Text(title) },
        text = {
            Column(verticalArrangement = Arrangement.spacedBy(8.dp)) {
                Text("Enter your current PIN to confirm.")
                OutlinedTextField(
                    value = pin,
                    onValueChange = { if (it.length <= 6 && it.all(Char::isDigit)) { pin = it; error = null } },
                    label = { Text("Current PIN") },
                    singleLine = true
                )
                error?.let { Text(it, color = MaterialTheme.colorScheme.error) }
            }
        },
        confirmButton = {
            TextButton(onClick = {
                scope.launch {
                    if (onVerify(pin)) onVerified() else error = "Incorrect PIN"
                }
            }) { Text("Confirm") }
        },
        dismissButton = { TextButton(onClick = onDismiss) { Text("Cancel") } }
    )
}

@Composable
private fun ChangePinDialog(
    onVerifyCurrent: suspend (String) -> Boolean,
    onSaveNewPin: (String) -> Unit,
    onDismiss: () -> Unit
) {
    val scope = rememberCoroutineScope()
    var currentPin by remember { mutableStateOf("") }
    var newPin by remember { mutableStateOf("") }
    var confirmPin by remember { mutableStateOf("") }
    var error by remember { mutableStateOf<String?>(null) }

    AlertDialog(
        onDismissRequest = onDismiss,
        title = { Text("Change PIN") },
        text = {
            Column(verticalArrangement = Arrangement.spacedBy(8.dp)) {
                OutlinedTextField(
                    value = currentPin,
                    onValueChange = { if (it.length <= 6 && it.all(Char::isDigit)) { currentPin = it; error = null } },
                    label = { Text("Current PIN") },
                    singleLine = true
                )
                OutlinedTextField(
                    value = newPin,
                    onValueChange = { if (it.length <= 6 && it.all(Char::isDigit)) { newPin = it; error = null } },
                    label = { Text("New PIN (4–6 digits)") },
                    singleLine = true
                )
                OutlinedTextField(
                    value = confirmPin,
                    onValueChange = { if (it.length <= 6 && it.all(Char::isDigit)) { confirmPin = it; error = null } },
                    label = { Text("Confirm new PIN") },
                    singleLine = true
                )
                error?.let { Text(it, color = MaterialTheme.colorScheme.error) }
            }
        },
        confirmButton = {
            TextButton(onClick = {
                scope.launch {
                    when {
                        !onVerifyCurrent(currentPin) -> error = "Current PIN is incorrect."
                        newPin.length !in 4..6 -> error = "New PIN must be 4–6 digits."
                        newPin != confirmPin -> error = "New PINs do not match."
                        else -> onSaveNewPin(newPin)
                    }
                }
            }) { Text("Save") }
        },
        dismissButton = { TextButton(onClick = onDismiss) { Text("Cancel") } }
    )
}

@Composable
private fun ChangeQuestionDialog(
    currentQuestion: String,
    onVerifyCurrentPin: suspend (String) -> Boolean,
    onSave: (String, String) -> Unit,
    onDismiss: () -> Unit
) {
    val scope = rememberCoroutineScope()
    var currentPin by remember { mutableStateOf("") }
    var question by remember { mutableStateOf(currentQuestion) }
    var answer by remember { mutableStateOf("") }
    var error by remember { mutableStateOf<String?>(null) }

    AlertDialog(
        onDismissRequest = onDismiss,
        title = { Text("Change Security Question") },
        text = {
            Column(verticalArrangement = Arrangement.spacedBy(8.dp)) {
                OutlinedTextField(
                    value = currentPin,
                    onValueChange = { if (it.length <= 6 && it.all(Char::isDigit)) { currentPin = it; error = null } },
                    label = { Text("Current PIN") },
                    singleLine = true
                )
                OutlinedTextField(
                    value = question,
                    onValueChange = { question = it; error = null },
                    label = { Text("Security question") },
                    singleLine = true
                )
                OutlinedTextField(
                    value = answer,
                    onValueChange = { answer = it; error = null },
                    label = { Text("New answer") },
                    singleLine = true
                )
                error?.let { Text(it, color = MaterialTheme.colorScheme.error) }
            }
        },
        confirmButton = {
            TextButton(onClick = {
                scope.launch {
                    when {
                        !onVerifyCurrentPin(currentPin) -> error = "Current PIN is incorrect."
                        question.trim().length < 5 -> error = "Enter a valid question."
                        answer.trim().length < 2 -> error = "Enter an answer (2+ characters)."
                        else -> onSave(question, answer)
                    }
                }
            }) { Text("Save") }
        },
        dismissButton = { TextButton(onClick = onDismiss) { Text("Cancel") } }
    )
}
