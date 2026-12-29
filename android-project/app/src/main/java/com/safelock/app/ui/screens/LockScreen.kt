package com.safelock.app.ui.screens

import androidx.compose.foundation.Image
import androidx.compose.foundation.layout.Arrangement
import androidx.compose.foundation.layout.Column
import androidx.compose.foundation.layout.Row
import androidx.compose.foundation.layout.Spacer
import androidx.compose.foundation.layout.fillMaxSize
import androidx.compose.foundation.layout.fillMaxWidth
import androidx.compose.foundation.layout.height
import androidx.compose.foundation.layout.padding
import androidx.compose.foundation.layout.size
import androidx.compose.foundation.rememberScrollState
import androidx.compose.foundation.verticalScroll
import androidx.compose.material.icons.Icons
import androidx.compose.material.icons.rounded.DeleteOutline
import androidx.compose.material.icons.rounded.Face
import androidx.compose.material.icons.rounded.Fingerprint
import androidx.compose.material.icons.rounded.Public
import androidx.compose.material.icons.rounded.Shield
import androidx.compose.material.icons.rounded.Visibility
import androidx.compose.material.icons.rounded.VisibilityOff
import androidx.compose.material3.AlertDialog
import androidx.compose.material3.Button
import androidx.compose.material3.FilledTonalButton
import androidx.compose.material3.Icon
import androidx.compose.material3.IconButton
import androidx.compose.material3.MaterialTheme
import androidx.compose.material3.OutlinedTextField
import androidx.compose.material3.Scaffold
import androidx.compose.material3.SegmentedButton
import androidx.compose.material3.SegmentedButtonDefaults
import androidx.compose.material3.SingleChoiceSegmentedButtonRow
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
import androidx.compose.ui.text.input.PasswordVisualTransformation
import androidx.compose.ui.text.input.VisualTransformation
import androidx.compose.ui.unit.dp
import androidx.core.graphics.drawable.toBitmap
import androidx.fragment.app.FragmentActivity
import androidx.lifecycle.compose.collectAsStateWithLifecycle
import com.safelock.app.data.AuthMethod
import com.safelock.app.security.BiometricAvailability
import com.safelock.app.ui.LockContextKind
import com.safelock.app.ui.SafeLockViewModel
import com.safelock.app.ui.components.NumberPad
import com.safelock.app.ui.components.PatternLockGrid
import com.safelock.app.ui.components.PinDotsRow
import kotlinx.coroutines.launch

@Composable
fun LockScreen(
    activity: FragmentActivity,
    viewModel: SafeLockViewModel,
    lockContext: LockContextKind,
    targetPackage: String?,
    blockedDomain: String?,
    isKeywordBlock: Boolean,
    isWindowFocused: Boolean,
    onUnlocked: () -> Unit,
    onBackToHome: () -> Unit
) {
    val state by viewModel.uiState.collectAsStateWithLifecycle()
    val scope = rememberCoroutineScope()

    val targetApp = remember(targetPackage, lockContext) {
        if (lockContext == LockContextKind.APP && targetPackage != null) {
            viewModel.resolveApp(targetPackage)
        } else null
    }

    val headerTitle = when (lockContext) {
        LockContextKind.WEBSITE -> if (blockedDomain != null) "Blocked: $blockedDomain" else "Website Locked"
        LockContextKind.UNINSTALL -> "Uninstall Protected"
        LockContextKind.SELF -> "SafeLock Vault"
        LockContextKind.APP -> targetApp?.label ?: "Protected App"
    }
    val method = state.prefs.authMethod
    val subtitle = when {
        state.isLockedOut -> "Too many attempts. Try again in ${state.lockoutRemainingSeconds}s"
        lockContext == LockContextKind.WEBSITE && isKeywordBlock ->
            "Search matched a locked app · Unlock with ${method.label}"
        lockContext == LockContextKind.WEBSITE ->
            "Locked app site · Unlock with ${method.label}"
        lockContext == LockContextKind.UNINSTALL ->
            "Fingerprint or ${method.label} required to uninstall"
        else -> "Enter your ${method.label} to unlock"
    }

    val lockKey = "$lockContext:$targetPackage:$blockedDomain"
    var enteredPin by remember(lockKey) { mutableStateOf("") }
    var passwordInput by remember(lockKey) { mutableStateOf("") }
    var showPassword by remember { mutableStateOf(false) }
    var statusMessage by remember(lockKey) { mutableStateOf<String?>(null) }
    var shakeTrigger by remember { mutableIntStateOf(0) }
    var hasAutoPrompted by remember(lockKey) { mutableStateOf(false) }
    var showForgotDialog by remember { mutableStateOf(false) }

    val anyBioEnabled = state.prefs.fingerprintEnabled || state.prefs.faceUnlockEnabled
    val canUseBiometrics = anyBioEnabled &&
        state.biometricAvailability == BiometricAvailability.AVAILABLE &&
        !state.isLockedOut

    fun triggerBiometric() {
        if (!canUseBiometrics) return
        viewModel.biometricHelper.showPrompt(
            activity = activity,
            title = if (lockContext == LockContextKind.UNINSTALL) "Confirm Uninstall" else "Unlock $headerTitle",
            subtitle = if (state.prefs.faceUnlockEnabled) {
                "Verify fingerprint or face to continue"
            } else {
                "Confirm your fingerprint to continue"
            },
            negativeButtonText = "Use ${method.label}",
            allowWeakFace = state.prefs.faceUnlockEnabled && state.prefs.allowWeakFaceBiometric,
            onSuccess = { onUnlocked() },
            onFallbackOrError = { msg ->
                if (!msg.isNullOrBlank()) statusMessage = msg
            }
        )
    }

    // Automatically trigger BiometricPrompt once focused (including for UNINSTALL!).
    LaunchedEffect(isWindowFocused, canUseBiometrics, lockKey) {
        if (isWindowFocused && canUseBiometrics && !hasAutoPrompted) {
            hasAutoPrompted = true
            triggerBiometric()
        }
    }

    fun submitSecret(secret: String) {
        scope.launch {
            val ok = viewModel.verifySecret(secret)
            if (ok) {
                enteredPin = ""
                passwordInput = ""
                onUnlocked()
            } else {
                enteredPin = ""
                shakeTrigger++
                statusMessage = if (viewModel.uiState.value.isLockedOut) {
                    "Locked out for 30 seconds."
                } else {
                    "Incorrect ${method.label}"
                }
            }
        }
    }

    Scaffold { padding ->
        Column(
            modifier = Modifier
                .fillMaxSize()
                .padding(padding)
                .padding(horizontal = 24.dp, vertical = 18.dp),
            horizontalAlignment = Alignment.CenterHorizontally,
            verticalArrangement = Arrangement.SpaceBetween
        ) {
            Column(
                horizontalAlignment = Alignment.CenterHorizontally,
                verticalArrangement = Arrangement.spacedBy(8.dp)
            ) {
                Spacer(modifier = Modifier.height(10.dp))
                when {
                    lockContext == LockContextKind.WEBSITE -> Icon(
                        imageVector = Icons.Rounded.Public,
                        contentDescription = headerTitle,
                        tint = MaterialTheme.colorScheme.secondary,
                        modifier = Modifier.size(60.dp)
                    )
                    lockContext == LockContextKind.UNINSTALL -> Icon(
                        imageVector = Icons.Rounded.DeleteOutline,
                        contentDescription = headerTitle,
                        tint = MaterialTheme.colorScheme.tertiary,
                        modifier = Modifier.size(60.dp)
                    )
                    targetApp != null -> {
                        val bitmap = remember(targetApp.packageName) {
                            targetApp.icon.toBitmap(128, 128).asImageBitmap()
                        }
                        Image(
                            bitmap = bitmap,
                            contentDescription = headerTitle,
                            modifier = Modifier.size(60.dp)
                        )
                    }
                    else -> Icon(
                        imageVector = Icons.Rounded.Shield,
                        contentDescription = "SafeLock",
                        tint = MaterialTheme.colorScheme.primary,
                        modifier = Modifier.size(60.dp)
                    )
                }

                Text(
                    text = headerTitle,
                    style = MaterialTheme.typography.headlineSmall,
                    fontWeight = FontWeight.Bold
                )
                Text(
                    text = subtitle,
                    style = MaterialTheme.typography.bodyMedium,
                    color = if (state.isLockedOut) MaterialTheme.colorScheme.error
                    else MaterialTheme.colorScheme.onSurfaceVariant
                )

                if (lockContext == LockContextKind.UNINSTALL) {
                    Text(
                        text = "Installing & updating apps is never blocked.",
                        style = MaterialTheme.typography.labelSmall,
                        color = MaterialTheme.colorScheme.primary
                    )
                }

                if (method == AuthMethod.PIN) {
                    Spacer(modifier = Modifier.height(10.dp))
                    PinDotsRow(
                        enteredCount = enteredPin.length,
                        maxDigits = state.prefs.pinLength.coerceIn(4, 6),
                        shakeTrigger = shakeTrigger,
                        isError = statusMessage != null || state.isLockedOut
                    )
                }

                Text(
                    text = statusMessage ?: " ",
                    style = MaterialTheme.typography.bodySmall,
                    color = MaterialTheme.colorScheme.error
                )
            }

            when (method) {
                AuthMethod.PIN -> NumberPad(
                    enabled = !state.isLockedOut,
                    showFingerprintButton = canUseBiometrics,
                    onDigit = { digit ->
                        if (state.isLockedOut) return@NumberPad
                        statusMessage = null
                        val expectedLength = state.prefs.pinLength.coerceIn(4, 6)
                        if (enteredPin.length < expectedLength) {
                            val candidate = enteredPin + digit
                            enteredPin = candidate
                            if (candidate.length == expectedLength) {
                                submitSecret(candidate)
                            }
                        }
                    },
                    onBackspace = {
                        if (enteredPin.isNotEmpty()) enteredPin = enteredPin.dropLast(1)
                    },
                    onFingerprintClick = { triggerBiometric() }
                )

                AuthMethod.PASSWORD -> Column(
                    modifier = Modifier.fillMaxWidth(),
                    verticalArrangement = Arrangement.spacedBy(12.dp),
                    horizontalAlignment = Alignment.CenterHorizontally
                ) {
                    OutlinedTextField(
                        value = passwordInput,
                        onValueChange = { passwordInput = it; statusMessage = null },
                        label = { Text("Password") },
                        enabled = !state.isLockedOut,
                        singleLine = true,
                        visualTransformation = if (showPassword) VisualTransformation.None else PasswordVisualTransformation(),
                        trailingIcon = {
                            IconButton(onClick = { showPassword = !showPassword }) {
                                Icon(
                                    imageVector = if (showPassword) Icons.Rounded.VisibilityOff else Icons.Rounded.Visibility,
                                    contentDescription = "Toggle password visibility"
                                )
                            }
                        },
                        modifier = Modifier.fillMaxWidth()
                    )
                    Button(
                        enabled = !state.isLockedOut && passwordInput.isNotBlank(),
                        onClick = { submitSecret(passwordInput) },
                        modifier = Modifier.fillMaxWidth().height(50.dp)
                    ) {
                        Text("Unlock")
                    }
                    if (canUseBiometrics) {
                        FilledTonalButton(onClick = { triggerBiometric() }) {
                            Icon(
                                imageVector = if (!state.prefs.fingerprintEnabled && state.prefs.faceUnlockEnabled) {
                                    Icons.Rounded.Face
                                } else {
                                    Icons.Rounded.Fingerprint
                                },
                                contentDescription = null
                            )
                            Spacer(modifier = Modifier.size(6.dp))
                            Text(if (state.prefs.faceUnlockEnabled) "Use Fingerprint / Face" else "Use Fingerprint")
                        }
                    }
                }

                AuthMethod.PATTERN -> Column(
                    horizontalAlignment = Alignment.CenterHorizontally,
                    verticalArrangement = Arrangement.spacedBy(10.dp)
                ) {
                    PatternLockGrid(
                        enabled = !state.isLockedOut,
                        isError = statusMessage != null || state.isLockedOut,
                        actionLabel = "Unlock",
                        onPatternComplete = { serialized -> submitSecret(serialized) }
                    )
                    if (canUseBiometrics) {
                        FilledTonalButton(onClick = { triggerBiometric() }) {
                            Icon(Icons.Rounded.Fingerprint, contentDescription = null)
                            Spacer(modifier = Modifier.size(6.dp))
                            Text(if (state.prefs.faceUnlockEnabled) "Fingerprint / Face" else "Fingerprint")
                        }
                    }
                }
            }

            Row(horizontalArrangement = Arrangement.spacedBy(16.dp)) {
                TextButton(onClick = { showForgotDialog = true }) {
                    Text("Forgot ${method.label}?")
                }
                TextButton(onClick = onBackToHome) {
                    Text("Cancel")
                }
            }
        }
    }

    if (showForgotDialog) {
        EmergencyRecoveryDialog(
            currentMethod = method,
            question1 = state.prefs.securityQuestion,
            question2 = state.prefs.secondaryQuestion,
            hasSecondary = state.prefs.hasSecondaryQuestion,
            isLockedOut = state.isLockedOut,
            lockoutSeconds = state.lockoutRemainingSeconds,
            onVerifyAnswers = { a1, a2 -> viewModel.verifySecurityAnswers(a1, a2) },
            onResetCredential = { newMethod, newSecret ->
                viewModel.updateCredential(newMethod, newSecret)
                showForgotDialog = false
                onUnlocked()
            },
            onDismiss = { showForgotDialog = false }
        )
    }
}

@Composable
private fun EmergencyRecoveryDialog(
    currentMethod: AuthMethod,
    question1: String,
    question2: String,
    hasSecondary: Boolean,
    isLockedOut: Boolean,
    lockoutSeconds: Int,
    onVerifyAnswers: suspend (String, String) -> Boolean,
    onResetCredential: (AuthMethod, String) -> Unit,
    onDismiss: () -> Unit
) {
    val scope = rememberCoroutineScope()
    var answer1 by remember { mutableStateOf("") }
    var answer2 by remember { mutableStateOf("") }
    var verified by remember { mutableStateOf(false) }
    var newMethod by remember { mutableStateOf(currentMethod) }
    var newSecret by remember { mutableStateOf("") }
    var confirmSecret by remember { mutableStateOf("") }
    var patternStep by remember { mutableIntStateOf(0) }
    var firstPattern by remember { mutableStateOf("") }
    var error by remember { mutableStateOf<String?>(null) }

    AlertDialog(
        onDismissRequest = onDismiss,
        title = { Text(if (verified) "Create New Lock Credential" else "Emergency Recovery") },
        text = {
            Column(
                modifier = Modifier.verticalScroll(rememberScrollState()),
                verticalArrangement = Arrangement.spacedBy(10.dp)
            ) {
                if (!verified) {
                    Text(
                        text = question1.ifBlank { "Security question 1" },
                        style = MaterialTheme.typography.bodySmall,
                        fontWeight = FontWeight.SemiBold
                    )
                    OutlinedTextField(
                        value = answer1,
                        onValueChange = { answer1 = it; error = null },
                        label = { Text("Answer 1") },
                        enabled = !isLockedOut,
                        singleLine = true,
                        modifier = Modifier.fillMaxWidth()
                    )
                    if (hasSecondary) {
                        Text(
                            text = question2.ifBlank { "Security question 2" },
                            style = MaterialTheme.typography.bodySmall,
                            fontWeight = FontWeight.SemiBold
                        )
                        OutlinedTextField(
                            value = answer2,
                            onValueChange = { answer2 = it; error = null },
                            label = { Text("Answer 2") },
                            enabled = !isLockedOut,
                            singleLine = true,
                            modifier = Modifier.fillMaxWidth()
                        )
                    }
                    if (isLockedOut) {
                        Text(
                            text = "Locked out for ${lockoutSeconds}s",
                            color = MaterialTheme.colorScheme.error,
                            style = MaterialTheme.typography.bodySmall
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
                            ) {
                                Text(entry.label)
                            }
                        }
                    }

                    when (newMethod) {
                        AuthMethod.PIN -> {
                            OutlinedTextField(
                                value = newSecret,
                                onValueChange = { if (it.length <= 6 && it.all(Char::isDigit)) { newSecret = it; error = null } },
                                label = { Text("New PIN (4–6 digits)") },
                                singleLine = true,
                                modifier = Modifier.fillMaxWidth()
                            )
                            OutlinedTextField(
                                value = confirmSecret,
                                onValueChange = { if (it.length <= 6 && it.all(Char::isDigit)) { confirmSecret = it; error = null } },
                                label = { Text("Confirm new PIN") },
                                singleLine = true,
                                modifier = Modifier.fillMaxWidth()
                            )
                        }
                        AuthMethod.PASSWORD -> {
                            OutlinedTextField(
                                value = newSecret,
                                onValueChange = { newSecret = it; error = null },
                                label = { Text("New password (4+ chars)") },
                                singleLine = true,
                                visualTransformation = PasswordVisualTransformation(),
                                modifier = Modifier.fillMaxWidth()
                            )
                            OutlinedTextField(
                                value = confirmSecret,
                                onValueChange = { confirmSecret = it; error = null },
                                label = { Text("Confirm password") },
                                singleLine = true,
                                visualTransformation = PasswordVisualTransformation(),
                                modifier = Modifier.fillMaxWidth()
                            )
                        }
                        AuthMethod.PATTERN -> {
                            Text(
                                text = if (patternStep == 0) "Draw new pattern" else "Draw again to confirm",
                                style = MaterialTheme.typography.bodySmall
                            )
                            PatternLockGrid(
                                actionLabel = if (patternStep == 0) "Next" else "Save",
                                onPatternComplete = { serialized ->
                                    if (patternStep == 0) {
                                        firstPattern = serialized
                                        patternStep = 1
                                        error = null
                                    } else if (serialized == firstPattern) {
                                        onResetCredential(AuthMethod.PATTERN, serialized)
                                    } else {
                                        error = "Patterns did not match. Draw again."
                                        patternStep = 0
                                        firstPattern = ""
                                    }
                                }
                            )
                        }
                    }
                }
                error?.let {
                    Text(it, color = MaterialTheme.colorScheme.error, style = MaterialTheme.typography.bodySmall)
                }
            }
        },
        confirmButton = {
            if (!verified || newMethod != AuthMethod.PATTERN) {
                TextButton(
                    enabled = !isLockedOut || verified,
                    onClick = {
                        if (!verified) {
                            scope.launch {
                                val ok = onVerifyAnswers(answer1, answer2)
                                if (ok) {
                                    verified = true
                                    error = null
                                } else {
                                    error = if (hasSecondary) {
                                        "One or both answers do not match."
                                    } else {
                                        "Incorrect security answer."
                                    }
                                }
                            }
                        } else {
                            when {
                                newMethod == AuthMethod.PIN && newSecret.length !in 4..6 ->
                                    error = "PIN must be 4–6 digits."
                                newMethod == AuthMethod.PASSWORD && newSecret.trim().length < 4 ->
                                    error = "Password must be at least 4 characters."
                                newSecret != confirmSecret ->
                                    error = "Entries do not match."
                                else -> onResetCredential(newMethod, newSecret)
                            }
                        }
                    }
                ) {
                    Text(if (verified) "Save ${newMethod.label}" else "Verify")
                }
            }
        },
        dismissButton = {
            TextButton(onClick = onDismiss) { Text("Cancel") }
        }
    )
}
