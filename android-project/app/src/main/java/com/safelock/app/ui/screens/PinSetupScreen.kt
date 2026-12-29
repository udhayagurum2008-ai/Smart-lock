package com.safelock.app.ui.screens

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
import androidx.compose.foundation.shape.RoundedCornerShape
import androidx.compose.foundation.verticalScroll
import androidx.compose.material.icons.Icons
import androidx.compose.material.icons.rounded.Face
import androidx.compose.material.icons.rounded.Fingerprint
import androidx.compose.material.icons.rounded.Visibility
import androidx.compose.material.icons.rounded.VisibilityOff
import androidx.compose.material3.Button
import androidx.compose.material3.Card
import androidx.compose.material3.CardDefaults
import androidx.compose.material3.DropdownMenuItem
import androidx.compose.material3.ExperimentalMaterial3Api
import androidx.compose.material3.ExposedDropdownMenuBox
import androidx.compose.material3.ExposedDropdownMenuDefaults
import androidx.compose.material3.Icon
import androidx.compose.material3.IconButton
import androidx.compose.material3.MaterialTheme
import androidx.compose.material3.MenuAnchorType
import androidx.compose.material3.OutlinedButton
import androidx.compose.material3.OutlinedTextField
import androidx.compose.material3.Scaffold
import androidx.compose.material3.SegmentedButton
import androidx.compose.material3.SegmentedButtonDefaults
import androidx.compose.material3.SingleChoiceSegmentedButtonRow
import androidx.compose.material3.Switch
import androidx.compose.material3.Text
import androidx.compose.runtime.Composable
import androidx.compose.runtime.getValue
import androidx.compose.runtime.mutableIntStateOf
import androidx.compose.runtime.mutableStateOf
import androidx.compose.runtime.remember
import androidx.compose.runtime.setValue
import androidx.compose.ui.Alignment
import androidx.compose.ui.Modifier
import androidx.compose.ui.text.font.FontWeight
import androidx.compose.ui.text.input.PasswordVisualTransformation
import androidx.compose.ui.text.input.VisualTransformation
import androidx.compose.ui.unit.dp
import com.safelock.app.data.AuthMethod
import com.safelock.app.security.BiometricAvailability
import com.safelock.app.ui.components.NumberPad
import com.safelock.app.ui.components.PatternLockGrid
import com.safelock.app.ui.components.PinDotsRow

private enum class SetupStep { METHOD, ENTER, CONFIRM, QUESTIONS, BIOMETRICS }

val DEFAULT_SECURITY_QUESTIONS = listOf(
    "What was your old school name?",
    "What is your best friend's name?",
    "What was the name of your first pet?",
    "What city were you born in?",
    "What is your favorite childhood book?",
    "What was the model of your first car?"
)

@OptIn(ExperimentalMaterial3Api::class)
@Composable
fun PinSetupScreen(
    biometricAvailability: BiometricAvailability,
    onOpenEnrollSettings: () -> Unit,
    onComplete: (
        authMethod: AuthMethod,
        secret: String,
        pinLength: Int,
        question1: String,
        answer1: String,
        question2: String,
        answer2: String,
        enableFingerprint: Boolean,
        enableFace: Boolean
    ) -> Unit
) {
    var step by remember { mutableStateOf(SetupStep.METHOD) }
    var method by remember { mutableStateOf(AuthMethod.PIN) }
    var firstSecret by remember { mutableStateOf("") }
    var confirmSecret by remember { mutableStateOf("") }
    var showPassword by remember { mutableStateOf(false) }
    var errorMessage by remember { mutableStateOf<String?>(null) }
    var shakeTrigger by remember { mutableIntStateOf(0) }

    var q1 by remember { mutableStateOf(DEFAULT_SECURITY_QUESTIONS[0]) }
    var q1Expanded by remember { mutableStateOf(false) }
    var a1 by remember { mutableStateOf("") }
    var q2 by remember { mutableStateOf(DEFAULT_SECURITY_QUESTIONS[1]) }
    var q2Expanded by remember { mutableStateOf(false) }
    var a2 by remember { mutableStateOf("") }

    var enableFp by remember { mutableStateOf(biometricAvailability == BiometricAvailability.AVAILABLE) }
    var enableFace by remember { mutableStateOf(false) }

    Scaffold { padding ->
        Column(
            modifier = Modifier
                .fillMaxSize()
                .padding(padding)
                .padding(horizontal = 24.dp, vertical = 18.dp)
                .verticalScroll(rememberScrollState()),
            horizontalAlignment = Alignment.CenterHorizontally,
            verticalArrangement = Arrangement.SpaceBetween
        ) {
            when (step) {
                SetupStep.METHOD -> {
                    Column(
                        modifier = Modifier.fillMaxWidth(),
                        verticalArrangement = Arrangement.spacedBy(14.dp)
                    ) {
                        Spacer(modifier = Modifier.height(12.dp))
                        Text(
                            text = "Choose your lock method",
                            style = MaterialTheme.typography.headlineSmall,
                            fontWeight = FontWeight.Bold
                        )
                        Text(
                            text = "Fingerprint and Face unlock work alongside whichever fallback lock you create here.",
                            style = MaterialTheme.typography.bodyMedium,
                            color = MaterialTheme.colorScheme.onSurfaceVariant
                        )
                        SingleChoiceSegmentedButtonRow(modifier = Modifier.fillMaxWidth()) {
                            AuthMethod.entries.forEachIndexed { idx, entry ->
                                SegmentedButton(
                                    selected = method == entry,
                                    onClick = {
                                        method = entry
                                        firstSecret = ""
                                        confirmSecret = ""
                                        errorMessage = null
                                    },
                                    shape = SegmentedButtonDefaults.itemShape(
                                        index = idx,
                                        count = AuthMethod.entries.size
                                    )
                                ) {
                                    Text(entry.label)
                                }
                            }
                        }
                        Card(
                            shape = RoundedCornerShape(16.dp),
                            colors = CardDefaults.cardColors(containerColor = MaterialTheme.colorScheme.surfaceVariant)
                        ) {
                            Text(
                                text = when (method) {
                                    AuthMethod.PIN -> "Fast 4–6 digit numeric PIN hashed with PBKDF2-SHA256."
                                    AuthMethod.PASSWORD -> "Strong alphanumeric password (4+ characters) for maximum security."
                                    AuthMethod.PATTERN -> "Connect at least 4 dots on a 3×3 grid for quick one-hand unlocking."
                                },
                                modifier = Modifier.padding(14.dp),
                                style = MaterialTheme.typography.bodySmall,
                                color = MaterialTheme.colorScheme.onSurfaceVariant
                            )
                        }
                    }

                    Spacer(modifier = Modifier.height(24.dp))
                    Button(
                        onClick = { step = SetupStep.ENTER },
                        modifier = Modifier.fillMaxWidth().height(52.dp),
                        shape = RoundedCornerShape(14.dp)
                    ) {
                        Text("Continue with ${method.label}")
                    }
                }

                SetupStep.ENTER, SetupStep.CONFIRM -> {
                    val isConfirm = step == SetupStep.CONFIRM
                    val activeVal = if (isConfirm) confirmSecret else firstSecret

                    Column(horizontalAlignment = Alignment.CenterHorizontally) {
                        Text(
                            text = if (isConfirm) "Confirm your ${method.label}" else "Create your ${method.label}",
                            style = MaterialTheme.typography.headlineSmall,
                            fontWeight = FontWeight.Bold
                        )
                        Spacer(modifier = Modifier.height(6.dp))
                        Text(
                            text = when (method) {
                                AuthMethod.PIN -> if (isConfirm) "Re-enter the same PIN." else "Choose 4 to 6 digits."
                                AuthMethod.PASSWORD -> if (isConfirm) "Re-enter the same password." else "At least 4 characters."
                                AuthMethod.PATTERN -> if (isConfirm) "Draw the same pattern again." else "Connect 4 or more dots."
                            },
                            style = MaterialTheme.typography.bodyMedium,
                            color = MaterialTheme.colorScheme.onSurfaceVariant
                        )
                        if (method == AuthMethod.PIN) {
                            Spacer(modifier = Modifier.height(18.dp))
                            PinDotsRow(
                                enteredCount = activeVal.length,
                                maxDigits = if (isConfirm) firstSecret.length else 6,
                                shakeTrigger = shakeTrigger,
                                isError = errorMessage != null
                            )
                        }
                        Spacer(modifier = Modifier.height(8.dp))
                        Text(
                            text = errorMessage ?: " ",
                            style = MaterialTheme.typography.bodySmall,
                            color = MaterialTheme.colorScheme.error
                        )
                    }

                    when (method) {
                        AuthMethod.PIN -> {
                            NumberPad(
                                enabled = true,
                                showFingerprintButton = false,
                                onDigit = { digit ->
                                    errorMessage = null
                                    if (!isConfirm && firstSecret.length < 6) {
                                        firstSecret += digit
                                    } else if (isConfirm && confirmSecret.length < firstSecret.length) {
                                        confirmSecret += digit
                                        if (confirmSecret.length == firstSecret.length) {
                                            if (confirmSecret == firstSecret) {
                                                step = SetupStep.QUESTIONS
                                            } else {
                                                errorMessage = "PINs do not match. Try again."
                                                confirmSecret = ""
                                                shakeTrigger++
                                            }
                                        }
                                    }
                                },
                                onBackspace = {
                                    errorMessage = null
                                    if (!isConfirm && firstSecret.isNotEmpty()) {
                                        firstSecret = firstSecret.dropLast(1)
                                    } else if (isConfirm && confirmSecret.isNotEmpty()) {
                                        confirmSecret = confirmSecret.dropLast(1)
                                    }
                                },
                                onFingerprintClick = {}
                            )
                            Spacer(modifier = Modifier.height(12.dp))
                            if (!isConfirm) {
                                Button(
                                    onClick = {
                                        if (firstSecret.length in 4..6) step = SetupStep.CONFIRM
                                        else {
                                            errorMessage = "Enter 4 to 6 digits."
                                            shakeTrigger++
                                        }
                                    },
                                    enabled = firstSecret.length >= 4,
                                    modifier = Modifier.fillMaxWidth().height(52.dp),
                                    shape = RoundedCornerShape(14.dp)
                                ) {
                                    Text("Continue")
                                }
                            } else {
                                OutlinedButton(
                                    onClick = {
                                        firstSecret = ""
                                        confirmSecret = ""
                                        step = SetupStep.ENTER
                                    },
                                    modifier = Modifier.fillMaxWidth().height(52.dp),
                                    shape = RoundedCornerShape(14.dp)
                                ) {
                                    Text("Start Over")
                                }
                            }
                        }

                        AuthMethod.PASSWORD -> {
                            Column(
                                modifier = Modifier.fillMaxWidth(),
                                verticalArrangement = Arrangement.spacedBy(12.dp)
                            ) {
                                OutlinedTextField(
                                    value = activeVal,
                                    onValueChange = {
                                        if (isConfirm) confirmSecret = it else firstSecret = it
                                        errorMessage = null
                                    },
                                    label = { Text(if (isConfirm) "Confirm password" else "Password") },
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
                                    onClick = {
                                        if (!isConfirm) {
                                            if (firstSecret.trim().length < 4) {
                                                errorMessage = "Password must be at least 4 characters."
                                            } else {
                                                step = SetupStep.CONFIRM
                                            }
                                        } else {
                                            if (confirmSecret == firstSecret) {
                                                step = SetupStep.QUESTIONS
                                            } else {
                                                errorMessage = "Passwords do not match."
                                                confirmSecret = ""
                                            }
                                        }
                                    },
                                    modifier = Modifier.fillMaxWidth().height(52.dp),
                                    shape = RoundedCornerShape(14.dp)
                                ) {
                                    Text(if (isConfirm) "Confirm Password" else "Continue")
                                }
                                OutlinedButton(
                                    onClick = {
                                        firstSecret = ""
                                        confirmSecret = ""
                                        step = SetupStep.METHOD
                                    },
                                    modifier = Modifier.fillMaxWidth()
                                ) {
                                    Text("Change Method")
                                }
                            }
                        }

                        AuthMethod.PATTERN -> {
                            PatternLockGrid(
                                isError = errorMessage != null,
                                actionLabel = if (isConfirm) "Confirm" else "Next",
                                onPatternComplete = { serialized ->
                                    if (!isConfirm) {
                                        firstSecret = serialized
                                        errorMessage = null
                                        step = SetupStep.CONFIRM
                                    } else if (serialized == firstSecret) {
                                        errorMessage = null
                                        step = SetupStep.QUESTIONS
                                    } else {
                                        errorMessage = "Patterns do not match. Draw again."
                                        firstSecret = ""
                                        step = SetupStep.ENTER
                                    }
                                }
                            )
                            Spacer(modifier = Modifier.height(8.dp))
                            OutlinedButton(
                                onClick = {
                                    firstSecret = ""
                                    step = SetupStep.METHOD
                                },
                                modifier = Modifier.fillMaxWidth()
                            ) {
                                Text("Change Method")
                            }
                        }
                    }
                }

                SetupStep.QUESTIONS -> {
                    Column(
                        modifier = Modifier.fillMaxWidth(),
                        verticalArrangement = Arrangement.spacedBy(12.dp)
                    ) {
                        Text(
                            text = "Emergency recovery (2 questions)",
                            style = MaterialTheme.typography.headlineSmall,
                            fontWeight = FontWeight.Bold
                        )
                        Text(
                            text = "Used if you ever forget your ${method.label}. Answers are hashed locally with PBKDF2.",
                            style = MaterialTheme.typography.bodySmall,
                            color = MaterialTheme.colorScheme.onSurfaceVariant
                        )

                        ExposedDropdownMenuBox(
                            expanded = q1Expanded,
                            onExpandedChange = { q1Expanded = !q1Expanded }
                        ) {
                            OutlinedTextField(
                                value = q1,
                                onValueChange = {},
                                readOnly = true,
                                label = { Text("Question 1") },
                                trailingIcon = { ExposedDropdownMenuDefaults.TrailingIcon(expanded = q1Expanded) },
                                modifier = Modifier.menuAnchor(MenuAnchorType.PrimaryNotEditable).fillMaxWidth()
                            )
                            ExposedDropdownMenu(
                                expanded = q1Expanded,
                                onDismissRequest = { q1Expanded = false }
                            ) {
                                DEFAULT_SECURITY_QUESTIONS.forEach { q ->
                                    DropdownMenuItem(text = { Text(q) }, onClick = { q1 = q; q1Expanded = false })
                                }
                            }
                        }
                        OutlinedTextField(
                            value = a1,
                            onValueChange = { a1 = it; errorMessage = null },
                            label = { Text("Answer 1") },
                            singleLine = true,
                            modifier = Modifier.fillMaxWidth()
                        )

                        ExposedDropdownMenuBox(
                            expanded = q2Expanded,
                            onExpandedChange = { q2Expanded = !q2Expanded }
                        ) {
                            OutlinedTextField(
                                value = q2,
                                onValueChange = {},
                                readOnly = true,
                                label = { Text("Question 2") },
                                trailingIcon = { ExposedDropdownMenuDefaults.TrailingIcon(expanded = q2Expanded) },
                                modifier = Modifier.menuAnchor(MenuAnchorType.PrimaryNotEditable).fillMaxWidth()
                            )
                            ExposedDropdownMenu(
                                expanded = q2Expanded,
                                onDismissRequest = { q2Expanded = false }
                            ) {
                                DEFAULT_SECURITY_QUESTIONS.forEach { q ->
                                    DropdownMenuItem(text = { Text(q) }, onClick = { q2 = q; q2Expanded = false })
                                }
                            }
                        }
                        OutlinedTextField(
                            value = a2,
                            onValueChange = { a2 = it; errorMessage = null },
                            label = { Text("Answer 2") },
                            singleLine = true,
                            modifier = Modifier.fillMaxWidth()
                        )

                        errorMessage?.let {
                            Text(it, color = MaterialTheme.colorScheme.error, style = MaterialTheme.typography.bodySmall)
                        }
                    }

                    Spacer(modifier = Modifier.height(16.dp))
                    Button(
                        onClick = {
                            when {
                                a1.trim().length < 2 || a2.trim().length < 2 ->
                                    errorMessage = "Please answer both recovery questions (2+ characters)."
                                q1 == q2 ->
                                    errorMessage = "Please pick two different recovery questions."
                                biometricAvailability == BiometricAvailability.NO_HARDWARE ->
                                    onComplete(method, firstSecret, firstSecret.length, q1, a1, q2, a2, false, false)
                                else -> step = SetupStep.BIOMETRICS
                            }
                        },
                        modifier = Modifier.fillMaxWidth().height(52.dp),
                        shape = RoundedCornerShape(14.dp)
                    ) {
                        Text("Continue")
                    }
                }

                SetupStep.BIOMETRICS -> {
                    Column(
                        modifier = Modifier.fillMaxWidth(),
                        horizontalAlignment = Alignment.CenterHorizontally,
                        verticalArrangement = Arrangement.spacedBy(12.dp)
                    ) {
                        Spacer(modifier = Modifier.height(18.dp))
                        Icon(
                            imageVector = Icons.Rounded.Fingerprint,
                            contentDescription = null,
                            tint = MaterialTheme.colorScheme.primary,
                            modifier = Modifier.size(64.dp)
                        )
                        Text(
                            text = "Biometric Unlock",
                            style = MaterialTheme.typography.headlineSmall,
                            fontWeight = FontWeight.Bold
                        )
                        Text(
                            text = if (biometricAvailability == BiometricAvailability.AVAILABLE) {
                                "Fingerprint is shown first for apps & uninstall prompts, with your ${method.label} always available as fallback."
                            } else {
                                "No biometric enrolled yet. Enroll in Android settings or continue with ${method.label}."
                            },
                            style = MaterialTheme.typography.bodyMedium,
                            color = MaterialTheme.colorScheme.onSurfaceVariant
                        )

                        if (biometricAvailability == BiometricAvailability.AVAILABLE) {
                            Card(
                                shape = RoundedCornerShape(16.dp),
                                colors = CardDefaults.cardColors(containerColor = MaterialTheme.colorScheme.surfaceVariant),
                                modifier = Modifier.fillMaxWidth()
                            ) {
                                Row(
                                    modifier = Modifier.fillMaxWidth().padding(14.dp),
                                    verticalAlignment = Alignment.CenterVertically,
                                    horizontalArrangement = Arrangement.SpaceBetween
                                ) {
                                    Row(verticalAlignment = Alignment.CenterVertically, horizontalArrangement = Arrangement.spacedBy(10.dp)) {
                                        Icon(Icons.Rounded.Fingerprint, contentDescription = null, tint = MaterialTheme.colorScheme.primary)
                                        Text("Fingerprint Unlock", fontWeight = FontWeight.Medium)
                                    }
                                    Switch(checked = enableFp, onCheckedChange = { enableFp = it })
                                }
                            }
                            Card(
                                shape = RoundedCornerShape(16.dp),
                                colors = CardDefaults.cardColors(containerColor = MaterialTheme.colorScheme.surfaceVariant),
                                modifier = Modifier.fillMaxWidth()
                            ) {
                                Row(
                                    modifier = Modifier.fillMaxWidth().padding(14.dp),
                                    verticalAlignment = Alignment.CenterVertically,
                                    horizontalArrangement = Arrangement.SpaceBetween
                                ) {
                                    Row(verticalAlignment = Alignment.CenterVertically, horizontalArrangement = Arrangement.spacedBy(10.dp)) {
                                        Icon(Icons.Rounded.Face, contentDescription = null, tint = MaterialTheme.colorScheme.secondary)
                                        Text("Face Unlock (Optional)", fontWeight = FontWeight.Medium)
                                    }
                                    Switch(checked = enableFace, onCheckedChange = { enableFace = it })
                                }
                            }
                        }
                    }

                    Spacer(modifier = Modifier.height(16.dp))
                    Column(
                        modifier = Modifier.fillMaxWidth(),
                        verticalArrangement = Arrangement.spacedBy(10.dp)
                    ) {
                        if (biometricAvailability == BiometricAvailability.AVAILABLE) {
                            Button(
                                onClick = {
                                    onComplete(method, firstSecret, firstSecret.length, q1, a1, q2, a2, enableFp, enableFace)
                                },
                                modifier = Modifier.fillMaxWidth().height(52.dp),
                                shape = RoundedCornerShape(14.dp)
                            ) {
                                Text("Continue to Permissions")
                            }
                        } else {
                            Button(
                                onClick = onOpenEnrollSettings,
                                modifier = Modifier.fillMaxWidth().height(52.dp),
                                shape = RoundedCornerShape(14.dp)
                            ) {
                                Text("Open Biometric Settings")
                            }
                        }
                        OutlinedButton(
                            onClick = {
                                onComplete(method, firstSecret, firstSecret.length, q1, a1, q2, a2, false, false)
                            },
                            modifier = Modifier.fillMaxWidth().height(52.dp),
                            shape = RoundedCornerShape(14.dp)
                        ) {
                            Text("Use ${method.label} Only")
                        }
                    }
                }
            }
        }
    }
}
