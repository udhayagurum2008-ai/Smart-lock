package com.safelock.app.ui.screens

import androidx.compose.foundation.layout.Arrangement
import androidx.compose.foundation.layout.Column
import androidx.compose.foundation.layout.Spacer
import androidx.compose.foundation.layout.fillMaxSize
import androidx.compose.foundation.layout.fillMaxWidth
import androidx.compose.foundation.layout.height
import androidx.compose.foundation.layout.padding
import androidx.compose.foundation.layout.size
import androidx.compose.foundation.shape.RoundedCornerShape
import androidx.compose.material.icons.Icons
import androidx.compose.material.icons.rounded.Fingerprint
import androidx.compose.material3.Button
import androidx.compose.material3.DropdownMenuItem
import androidx.compose.material3.ExperimentalMaterial3Api
import androidx.compose.material3.ExposedDropdownMenuBox
import androidx.compose.material3.ExposedDropdownMenuDefaults
import androidx.compose.material3.Icon
import androidx.compose.material3.MaterialTheme
import androidx.compose.material3.OutlinedButton
import androidx.compose.material3.OutlinedTextField
import androidx.compose.material3.Scaffold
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
import androidx.compose.ui.unit.dp
import com.safelock.app.security.BiometricAvailability
import com.safelock.app.ui.components.NumberPad
import com.safelock.app.ui.components.PinDotsRow

private enum class SetupStep { ENTER_PIN, CONFIRM_PIN, SECURITY_QUESTION, FINGERPRINT }

val DEFAULT_SECURITY_QUESTIONS = listOf(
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
    onComplete: (pin: String, question: String, answer: String, enableFingerprint: Boolean) -> Unit
) {
    var step by remember { mutableStateOf(SetupStep.ENTER_PIN) }
    var firstPin by remember { mutableStateOf("") }
    var confirmPin by remember { mutableStateOf("") }
    var errorMessage by remember { mutableStateOf<String?>(null) }
    var shakeTrigger by remember { mutableIntStateOf(0) }

    var selectedQuestion by remember { mutableStateOf(DEFAULT_SECURITY_QUESTIONS.first()) }
    var dropdownExpanded by remember { mutableStateOf(false) }
    var securityAnswer by remember { mutableStateOf("") }

    Scaffold { padding ->
        Column(
            modifier = Modifier
                .fillMaxSize()
                .padding(padding)
                .padding(horizontal = 24.dp, vertical = 20.dp),
            horizontalAlignment = Alignment.CenterHorizontally,
            verticalArrangement = Arrangement.SpaceBetween
        ) {
            when (step) {
                SetupStep.ENTER_PIN, SetupStep.CONFIRM_PIN -> {
                    val isConfirm = step == SetupStep.CONFIRM_PIN
                    val activePin = if (isConfirm) confirmPin else firstPin

                    Column(horizontalAlignment = Alignment.CenterHorizontally) {
                        Spacer(modifier = Modifier.height(16.dp))
                        Text(
                            text = if (isConfirm) "Confirm your PIN" else "Create a 4–6 digit PIN",
                            style = MaterialTheme.typography.headlineSmall,
                            fontWeight = FontWeight.Bold
                        )
                        Spacer(modifier = Modifier.height(8.dp))
                        Text(
                            text = if (isConfirm) "Re-enter the same PIN to confirm."
                            else "Choose between 4 and 6 digits.",
                            style = MaterialTheme.typography.bodyMedium,
                            color = MaterialTheme.colorScheme.onSurfaceVariant
                        )
                        Spacer(modifier = Modifier.height(28.dp))
                        PinDotsRow(
                            enteredCount = activePin.length,
                            maxDigits = if (isConfirm) firstPin.length else 6,
                            shakeTrigger = shakeTrigger,
                            isError = errorMessage != null
                        )
                        Spacer(modifier = Modifier.height(12.dp))
                        Text(
                            text = errorMessage ?: " ",
                            style = MaterialTheme.typography.bodySmall,
                            color = MaterialTheme.colorScheme.error
                        )
                    }

                    NumberPad(
                        enabled = true,
                        showFingerprintButton = false,
                        onDigit = { digit ->
                            errorMessage = null
                            if (!isConfirm && firstPin.length < 6) {
                                firstPin += digit
                            } else if (isConfirm && confirmPin.length < firstPin.length) {
                                confirmPin += digit
                                if (confirmPin.length == firstPin.length) {
                                    if (confirmPin == firstPin) {
                                        step = SetupStep.SECURITY_QUESTION
                                    } else {
                                        errorMessage = "PINs do not match. Try again."
                                        confirmPin = ""
                                        shakeTrigger++
                                    }
                                }
                            }
                        },
                        onBackspace = {
                            errorMessage = null
                            if (!isConfirm && firstPin.isNotEmpty()) {
                                firstPin = firstPin.dropLast(1)
                            } else if (isConfirm && confirmPin.isNotEmpty()) {
                                confirmPin = confirmPin.dropLast(1)
                            }
                        },
                        onFingerprintClick = {}
                    )

                    if (!isConfirm) {
                        Button(
                            onClick = {
                                if (firstPin.length in 4..6) {
                                    step = SetupStep.CONFIRM_PIN
                                    errorMessage = null
                                } else {
                                    errorMessage = "Enter at least 4 digits."
                                    shakeTrigger++
                                }
                            },
                            enabled = firstPin.length >= 4,
                            modifier = Modifier
                                .fillMaxWidth()
                                .height(52.dp),
                            shape = RoundedCornerShape(14.dp)
                        ) {
                            Text("Continue")
                        }
                    } else {
                        OutlinedButton(
                            onClick = {
                                firstPin = ""
                                confirmPin = ""
                                errorMessage = null
                                step = SetupStep.ENTER_PIN
                            },
                            modifier = Modifier
                                .fillMaxWidth()
                                .height(52.dp),
                            shape = RoundedCornerShape(14.dp)
                        ) {
                            Text("Start Over")
                        }
                    }
                }

                SetupStep.SECURITY_QUESTION -> {
                    Column(
                        modifier = Modifier.fillMaxWidth(),
                        verticalArrangement = Arrangement.spacedBy(16.dp)
                    ) {
                        Spacer(modifier = Modifier.height(12.dp))
                        Text(
                            text = "Set recovery question",
                            style = MaterialTheme.typography.headlineSmall,
                            fontWeight = FontWeight.Bold
                        )
                        Text(
                            text = "Used only if you forget your PIN. Stored locally as a salted hash.",
                            style = MaterialTheme.typography.bodyMedium,
                            color = MaterialTheme.colorScheme.onSurfaceVariant
                        )

                        ExposedDropdownMenuBox(
                            expanded = dropdownExpanded,
                            onExpandedChange = { dropdownExpanded = !dropdownExpanded }
                        ) {
                            OutlinedTextField(
                                value = selectedQuestion,
                                onValueChange = {},
                                readOnly = true,
                                label = { Text("Security question") },
                                trailingIcon = {
                                    ExposedDropdownMenuDefaults.TrailingIcon(expanded = dropdownExpanded)
                                },
                                modifier = Modifier
                                    .menuAnchor()
                                    .fillMaxWidth()
                            )
                            ExposedDropdownMenu(
                                expanded = dropdownExpanded,
                                onDismissRequest = { dropdownExpanded = false }
                            ) {
                                DEFAULT_SECURITY_QUESTIONS.forEach { q ->
                                    DropdownMenuItem(
                                        text = { Text(q) },
                                        onClick = {
                                            selectedQuestion = q
                                            dropdownExpanded = false
                                        }
                                    )
                                }
                            }
                        }

                        OutlinedTextField(
                            value = securityAnswer,
                            onValueChange = {
                                securityAnswer = it
                                errorMessage = null
                            },
                            label = { Text("Your answer") },
                            singleLine = true,
                            isError = errorMessage != null,
                            supportingText = { errorMessage?.let { Text(it) } },
                            modifier = Modifier.fillMaxWidth()
                        )
                    }

                    Button(
                        onClick = {
                            if (securityAnswer.trim().length < 2) {
                                errorMessage = "Enter at least 2 characters."
                                return@Button
                            }
                            if (biometricAvailability == BiometricAvailability.NO_HARDWARE) {
                                onComplete(firstPin, selectedQuestion, securityAnswer, false)
                            } else {
                                step = SetupStep.FINGERPRINT
                            }
                        },
                        modifier = Modifier
                            .fillMaxWidth()
                            .height(52.dp),
                        shape = RoundedCornerShape(14.dp)
                    ) {
                        Text("Continue")
                    }
                }

                SetupStep.FINGERPRINT -> {
                    Column(
                        horizontalAlignment = Alignment.CenterHorizontally,
                        verticalArrangement = Arrangement.spacedBy(12.dp)
                    ) {
                        Spacer(modifier = Modifier.height(48.dp))
                        Icon(
                            imageVector = Icons.Rounded.Fingerprint,
                            contentDescription = null,
                            tint = MaterialTheme.colorScheme.primary,
                            modifier = Modifier.size(68.dp)
                        )
                        Text(
                            text = "Enable fingerprint unlock?",
                            style = MaterialTheme.typography.headlineSmall,
                            fontWeight = FontWeight.Bold
                        )
                        Text(
                            text = if (biometricAvailability == BiometricAvailability.AVAILABLE) {
                                "Unlock protected apps quickly using your registered fingerprint. Your PIN remains available as a fallback."
                            } else {
                                "No fingerprint is registered on this phone yet. You can enroll one in Android security settings now or continue with PIN only."
                            },
                            style = MaterialTheme.typography.bodyMedium,
                            color = MaterialTheme.colorScheme.onSurfaceVariant
                        )
                    }

                    Column(
                        modifier = Modifier.fillMaxWidth(),
                        verticalArrangement = Arrangement.spacedBy(12.dp)
                    ) {
                        if (biometricAvailability == BiometricAvailability.AVAILABLE) {
                            Button(
                                onClick = {
                                    onComplete(firstPin, selectedQuestion, securityAnswer, true)
                                },
                                modifier = Modifier
                                    .fillMaxWidth()
                                    .height(52.dp),
                                shape = RoundedCornerShape(14.dp)
                            ) {
                                Text("Enable Fingerprint")
                            }
                        } else {
                            Button(
                                onClick = onOpenEnrollSettings,
                                modifier = Modifier
                                    .fillMaxWidth()
                                    .height(52.dp),
                                shape = RoundedCornerShape(14.dp)
                            ) {
                                Text("Open Fingerprint Settings")
                            }
                        }

                        OutlinedButton(
                            onClick = {
                                onComplete(firstPin, selectedQuestion, securityAnswer, false)
                            },
                            modifier = Modifier
                                .fillMaxWidth()
                                .height(52.dp),
                            shape = RoundedCornerShape(14.dp)
                        ) {
                            Text("Use PIN Only")
                        }
                    }
                }
            }
        }
    }
}
