package com.safelock.app.ui.screens

import androidx.compose.foundation.Image
import androidx.compose.foundation.layout.Arrangement
import androidx.compose.foundation.layout.Column
import androidx.compose.foundation.layout.Spacer
import androidx.compose.foundation.layout.fillMaxSize
import androidx.compose.foundation.layout.fillMaxWidth
import androidx.compose.foundation.layout.height
import androidx.compose.foundation.layout.padding
import androidx.compose.foundation.layout.size
import androidx.compose.material.icons.Icons
import androidx.compose.material.icons.rounded.Shield
import androidx.compose.material3.AlertDialog
import androidx.compose.material3.Icon
import androidx.compose.material3.MaterialTheme
import androidx.compose.material3.OutlinedTextField
import androidx.compose.material3.Scaffold
import androidx.compose.material3.Text
import androidx.compose.material3.TextButton
import androidx.compose.runtime.Composable
import androidx.compose.runtime.LaunchedEffect
import androidx.compose.runtime.getValue
import androidx.compose.runtime.mutableIntStateOf
import androidx.compose.runtime.mutableStateOf
import androidx.compose.runtime.remember
import androidx.compose.runtime.rememberCoroutineScope
import androidx.compose.runtime.setValue
import androidx.compose.ui.Alignment
import androidx.compose.ui.Modifier
import androidx.compose.ui.graphics.asImageBitmap
import androidx.compose.ui.text.font.FontWeight
import androidx.compose.ui.unit.dp
import androidx.core.graphics.drawable.toBitmap
import androidx.fragment.app.FragmentActivity
import androidx.lifecycle.compose.collectAsStateWithLifecycle
import com.safelock.app.security.BiometricAvailability
import com.safelock.app.ui.SafeLockViewModel
import com.safelock.app.ui.components.NumberPad
import com.safelock.app.ui.components.PinDotsRow
import kotlinx.coroutines.launch

@Composable
fun LockScreen(
    activity: FragmentActivity,
    viewModel: SafeLockViewModel,
    targetPackage: String?,
    isWindowFocused: Boolean,
    onUnlocked: () -> Unit,
    onBackToHome: () -> Unit
) {
    val state by viewModel.uiState.collectAsStateWithLifecycle()
    val scope = rememberCoroutineScope()

    val targetApp = remember(targetPackage) {
        targetPackage?.let { viewModel.resolveApp(it) }
    }
    val appTitle = targetApp?.label ?: "SafeLock"

    var enteredPin by remember(targetPackage) { mutableStateOf("") }
    var statusMessage by remember(targetPackage) { mutableStateOf<String?>(null) }
    var shakeTrigger by remember { mutableIntStateOf(0) }
    var hasAutoPrompted by remember(targetPackage) { mutableStateOf(false) }
    var showForgotDialog by remember { mutableStateOf(false) }

    val canUseBiometrics = state.prefs.fingerprintEnabled &&
        state.biometricAvailability == BiometricAvailability.AVAILABLE &&
        !state.isLockedOut

    fun triggerBiometric() {
        if (!canUseBiometrics) return
        viewModel.biometricHelper.showPrompt(
            activity = activity,
            title = "Unlock $appTitle",
            subtitle = "Confirm your fingerprint to continue",
            onSuccess = { onUnlocked() },
            onFallbackOrError = { msg ->
                if (!msg.isNullOrBlank()) statusMessage = msg
            }
        )
    }

    // Automatically show BiometricPrompt once the lock screen is fully visible & focused
    LaunchedEffect(isWindowFocused, canUseBiometrics, targetPackage) {
        if (isWindowFocused && canUseBiometrics && !hasAutoPrompted) {
            hasAutoPrompted = true
            triggerBiometric()
        }
    }

    Scaffold { padding ->
        Column(
            modifier = Modifier
                .fillMaxSize()
                .padding(padding)
                .padding(horizontal = 24.dp, vertical = 20.dp),
            horizontalAlignment = Alignment.CenterHorizontally,
            verticalArrangement = Arrangement.SpaceBetween
        ) {
            Column(
                horizontalAlignment = Alignment.CenterHorizontally,
                verticalArrangement = Arrangement.spacedBy(10.dp)
            ) {
                Spacer(modifier = Modifier.height(16.dp))
                if (targetApp != null) {
                    val bitmap = remember(targetApp.packageName) {
                        targetApp.icon.toBitmap(128, 128).asImageBitmap()
                    }
                    Image(
                        bitmap = bitmap,
                        contentDescription = appTitle,
                        modifier = Modifier.size(64.dp)
                    )
                } else {
                    Icon(
                        imageVector = Icons.Rounded.Shield,
                        contentDescription = "SafeLock",
                        tint = MaterialTheme.colorScheme.primary,
                        modifier = Modifier.size(64.dp)
                    )
                }

                Text(
                    text = appTitle,
                    style = MaterialTheme.typography.headlineSmall,
                    fontWeight = FontWeight.Bold
                )
                Text(
                    text = if (state.isLockedOut) {
                        "Too many attempts. Try again in ${state.lockoutRemainingSeconds}s"
                    } else {
                        "Enter your PIN to unlock"
                    },
                    style = MaterialTheme.typography.bodyMedium,
                    color = if (state.isLockedOut) MaterialTheme.colorScheme.error
                    else MaterialTheme.colorScheme.onSurfaceVariant
                )

                Spacer(modifier = Modifier.height(16.dp))

                PinDotsRow(
                    enteredCount = enteredPin.length,
                    maxDigits = state.prefs.pinLength.coerceIn(4, 6),
                    shakeTrigger = shakeTrigger,
                    isError = statusMessage != null || state.isLockedOut
                )

                Text(
                    text = statusMessage ?: " ",
                    style = MaterialTheme.typography.bodySmall,
                    color = MaterialTheme.colorScheme.error
                )
            }

            NumberPad(
                enabled = !state.isLockedOut,
                showFingerprintButton = state.biometricAvailability == BiometricAvailability.AVAILABLE &&
                    state.prefs.fingerprintEnabled,
                onDigit = { digit ->
                    if (state.isLockedOut) return@NumberPad
                    statusMessage = null
                    val expectedLength = state.prefs.pinLength.coerceIn(4, 6)
                    if (enteredPin.length < expectedLength) {
                        val candidate = enteredPin + digit
                        enteredPin = candidate
                        if (candidate.length == expectedLength) {
                            scope.launch {
                                val ok = viewModel.verifyPin(candidate)
                                if (ok) {
                                    enteredPin = ""
                                    onUnlocked()
                                } else {
                                    enteredPin = ""
                                    shakeTrigger++
                                    statusMessage = if (viewModel.uiState.value.isLockedOut) {
                                        "Locked out for 30 seconds."
                                    } else {
                                        "Incorrect PIN"
                                    }
                                }
                            }
                        }
                    }
                },
                onBackspace = {
                    if (enteredPin.isNotEmpty()) {
                        enteredPin = enteredPin.dropLast(1)
                    }
                },
                onFingerprintClick = { triggerBiometric() }
            )

            TextButton(onClick = { showForgotDialog = true }) {
                Text("Forgot PIN?")
            }
        }
    }

    if (showForgotDialog) {
        ForgotPinDialog(
            question = state.prefs.securityQuestion,
            isLockedOut = state.isLockedOut,
            lockoutSeconds = state.lockoutRemainingSeconds,
            onVerifyAnswer = { viewModel.verifySecurityAnswer(it) },
            onPinReset = { newPin ->
                viewModel.updatePin(newPin)
                showForgotDialog = false
                onUnlocked()
            },
            onDismiss = { showForgotDialog = false }
        )
    }
}

@Composable
private fun ForgotPinDialog(
    question: String,
    isLockedOut: Boolean,
    lockoutSeconds: Int,
    onVerifyAnswer: suspend (String) -> Boolean,
    onPinReset: (String) -> Unit,
    onDismiss: () -> Unit
) {
    val scope = rememberCoroutineScope()
    var answer by remember { mutableStateOf("") }
    var answerVerified by remember { mutableStateOf(false) }
    var newPin by remember { mutableStateOf("") }
    var confirmNewPin by remember { mutableStateOf("") }
    var error by remember { mutableStateOf<String?>(null) }

    AlertDialog(
        onDismissRequest = onDismiss,
        title = { Text(if (answerVerified) "Set New PIN" else "Forgot PIN") },
        text = {
            Column(verticalArrangement = Arrangement.spacedBy(10.dp)) {
                if (!answerVerified) {
                    Text(
                        text = question.ifBlank { "Enter your security answer" },
                        style = MaterialTheme.typography.bodyMedium,
                        fontWeight = FontWeight.Medium
                    )
                    OutlinedTextField(
                        value = answer,
                        onValueChange = { answer = it; error = null },
                        label = { Text("Security answer") },
                        enabled = !isLockedOut,
                        singleLine = true,
                        modifier = Modifier.fillMaxWidth()
                    )
                    if (isLockedOut) {
                        Text(
                            text = "Try again in ${lockoutSeconds}s",
                            color = MaterialTheme.colorScheme.error,
                            style = MaterialTheme.typography.bodySmall
                        )
                    }
                } else {
                    OutlinedTextField(
                        value = newPin,
                        onValueChange = {
                            if (it.length <= 6 && it.all(Char::isDigit)) {
                                newPin = it
                                error = null
                            }
                        },
                        label = { Text("New PIN (4–6 digits)") },
                        singleLine = true,
                        modifier = Modifier.fillMaxWidth()
                    )
                    OutlinedTextField(
                        value = confirmNewPin,
                        onValueChange = {
                            if (it.length <= 6 && it.all(Char::isDigit)) {
                                confirmNewPin = it
                                error = null
                            }
                        },
                        label = { Text("Confirm new PIN") },
                        singleLine = true,
                        modifier = Modifier.fillMaxWidth()
                    )
                }
                error?.let {
                    Text(it, color = MaterialTheme.colorScheme.error, style = MaterialTheme.typography.bodySmall)
                }
            }
        },
        confirmButton = {
            TextButton(
                enabled = !isLockedOut || answerVerified,
                onClick = {
                    if (!answerVerified) {
                        scope.launch {
                            val ok = onVerifyAnswer(answer)
                            if (ok) {
                                answerVerified = true
                                error = null
                            } else {
                                error = "Incorrect security answer."
                            }
                        }
                    } else {
                        when {
                            newPin.length !in 4..6 -> error = "PIN must be 4–6 digits."
                            newPin != confirmNewPin -> error = "PINs do not match."
                            else -> onPinReset(newPin)
                        }
                    }
                }
            ) {
                Text(if (answerVerified) "Save PIN" else "Verify")
            }
        },
        dismissButton = {
            TextButton(onClick = onDismiss) { Text("Cancel") }
        }
    )
}
