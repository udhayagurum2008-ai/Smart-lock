import type { AndroidSourceFile } from './types';

export const SCREEN_FILES: AndroidSourceFile[] = [
  {
    path: 'app/src/main/java/com/safelock/app/ui/components/PinKeypad.kt',
    category: 'UI & Compose',
    language: 'kotlin',
    summary: 'Reusable PIN dots with shake animation, haptic vibration, large circular keypad, and optional fingerprint trigger.',
    content: `package com.safelock.app.ui.components

import android.content.Context
import android.os.Build
import android.os.VibrationEffect
import android.os.Vibrator
import android.os.VibratorManager
import androidx.compose.animation.core.Animatable
import androidx.compose.animation.core.tween
import androidx.compose.foundation.background
import androidx.compose.foundation.border
import androidx.compose.foundation.layout.Arrangement
import androidx.compose.foundation.layout.Box
import androidx.compose.foundation.layout.Column
import androidx.compose.foundation.layout.Row
import androidx.compose.foundation.layout.Spacer
import androidx.compose.foundation.layout.height
import androidx.compose.foundation.layout.offset
import androidx.compose.foundation.layout.size
import androidx.compose.foundation.shape.CircleShape
import androidx.compose.material.icons.Icons
import androidx.compose.material.icons.automirrored.rounded.Backspace
import androidx.compose.material.icons.rounded.Fingerprint
import androidx.compose.material3.FilledTonalIconButton
import androidx.compose.material3.Icon
import androidx.compose.material3.MaterialTheme
import androidx.compose.material3.Surface
import androidx.compose.material3.Text
import androidx.compose.runtime.Composable
import androidx.compose.runtime.LaunchedEffect
import androidx.compose.runtime.remember
import androidx.compose.ui.Alignment
import androidx.compose.ui.Modifier
import androidx.compose.ui.draw.clip
import androidx.compose.ui.platform.LocalContext
import androidx.compose.ui.text.font.FontWeight
import androidx.compose.ui.unit.IntOffset
import androidx.compose.ui.unit.dp
import androidx.compose.ui.unit.sp
import kotlin.math.roundToInt

fun vibrateError(context: Context) {
    val vibrator = if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.S) {
        val manager = context.getSystemService(Context.VIBRATOR_MANAGER_SERVICE) as VibratorManager
        manager.defaultVibrator
    } else {
        @Suppress("DEPRECATION")
        context.getSystemService(Context.VIBRATOR_SERVICE) as Vibrator
    }
    vibrator.vibrate(VibrationEffect.createWaveform(longArrayOf(0, 60, 45, 80), -1))
}

@Composable
fun PinDotsRow(
    enteredCount: Int,
    maxDigits: Int,
    shakeTrigger: Int,
    isError: Boolean
) {
    val context = LocalContext.current
    val offsetX = remember { Animatable(0f) }

    LaunchedEffect(shakeTrigger) {
        if (shakeTrigger > 0) {
            vibrateError(context)
            val offsets = listOf(-18f, 18f, -14f, 14f, -8f, 8f, 0f)
            for (target in offsets) {
                offsetX.animateTo(target, animationSpec = tween(durationMillis = 42))
            }
        }
    }

    Row(
        modifier = Modifier.offset { IntOffset(offsetX.value.roundToInt(), 0) },
        horizontalArrangement = Arrangement.spacedBy(14.dp),
        verticalAlignment = Alignment.CenterVertically
    ) {
        repeat(maxDigits) { index ->
            val filled = index < enteredCount
            val dotColor = when {
                isError -> MaterialTheme.colorScheme.error
                filled -> MaterialTheme.colorScheme.primary
                else -> MaterialTheme.colorScheme.surfaceVariant
            }
            Box(
                modifier = Modifier
                    .size(16.dp)
                    .clip(CircleShape)
                    .background(dotColor)
                    .border(
                        width = 1.5.dp,
                        color = if (filled) dotColor else MaterialTheme.colorScheme.outline,
                        shape = CircleShape
                    )
            )
        }
    }
}

@Composable
fun NumberPad(
    enabled: Boolean,
    showFingerprintButton: Boolean,
    onDigit: (String) -> Unit,
    onBackspace: () -> Unit,
    onFingerprintClick: () -> Unit
) {
    val rows = listOf(
        listOf("1", "2", "3"),
        listOf("4", "5", "6"),
        listOf("7", "8", "9")
    )

    Column(
        horizontalAlignment = Alignment.CenterHorizontally,
        verticalArrangement = Arrangement.spacedBy(14.dp)
    ) {
        rows.forEach { row ->
            Row(horizontalArrangement = Arrangement.spacedBy(20.dp)) {
                row.forEach { digit ->
                    KeypadDigitButton(
                        digit = digit,
                        enabled = enabled,
                        onClick = { onDigit(digit) }
                    )
                }
            }
        }
        Row(
            horizontalArrangement = Arrangement.spacedBy(20.dp),
            verticalAlignment = Alignment.CenterVertically
        ) {
            if (showFingerprintButton) {
                FilledTonalIconButton(
                    onClick = onFingerprintClick,
                    enabled = enabled,
                    modifier = Modifier.size(72.dp)
                ) {
                    Icon(
                        imageVector = Icons.Rounded.Fingerprint,
                        contentDescription = "Unlock with fingerprint",
                        modifier = Modifier.size(30.dp)
                    )
                }
            } else {
                Spacer(modifier = Modifier.size(72.dp))
            }

            KeypadDigitButton(digit = "0", enabled = enabled, onClick = { onDigit("0") })

            FilledTonalIconButton(
                onClick = onBackspace,
                enabled = enabled,
                modifier = Modifier.size(72.dp)
            ) {
                Icon(
                    imageVector = Icons.AutoMirrored.Rounded.Backspace,
                    contentDescription = "Delete digit",
                    modifier = Modifier.size(26.dp)
                )
            }
        }
        Spacer(modifier = Modifier.height(4.dp))
    }
}

@Composable
private fun KeypadDigitButton(
    digit: String,
    enabled: Boolean,
    onClick: () -> Unit
) {
    Surface(
        onClick = onClick,
        enabled = enabled,
        shape = CircleShape,
        color = MaterialTheme.colorScheme.surfaceVariant,
        modifier = Modifier.size(72.dp)
    ) {
        Box(contentAlignment = Alignment.Center) {
            Text(
                text = digit,
                fontSize = 26.sp,
                fontWeight = FontWeight.SemiBold,
                color = if (enabled) MaterialTheme.colorScheme.onSurface
                else MaterialTheme.colorScheme.onSurfaceVariant.copy(alpha = 0.4f)
            )
        }
    }
}
`,
  },
  {
    path: 'app/src/main/java/com/safelock/app/ui/screens/WelcomeScreen.kt',
    category: 'UI & Compose',
    language: 'kotlin',
    summary: 'Onboarding welcome screen explaining offline privacy and why Android permissions are needed.',
    content: `package com.safelock.app.ui.screens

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
import androidx.compose.material.icons.rounded.Fingerprint
import androidx.compose.material.icons.rounded.Lock
import androidx.compose.material.icons.rounded.Shield
import androidx.compose.material.icons.rounded.WifiOff
import androidx.compose.material3.Button
import androidx.compose.material3.Card
import androidx.compose.material3.CardDefaults
import androidx.compose.material3.Icon
import androidx.compose.material3.MaterialTheme
import androidx.compose.material3.Scaffold
import androidx.compose.material3.Text
import androidx.compose.runtime.Composable
import androidx.compose.ui.Alignment
import androidx.compose.ui.Modifier
import androidx.compose.ui.graphics.vector.ImageVector
import androidx.compose.ui.text.font.FontWeight
import androidx.compose.ui.unit.dp

@Composable
fun WelcomeScreen(onContinue: () -> Unit) {
    Scaffold { padding ->
        Column(
            modifier = Modifier
                .fillMaxSize()
                .padding(padding)
                .padding(horizontal = 24.dp, vertical = 20.dp)
                .verticalScroll(rememberScrollState()),
            verticalArrangement = Arrangement.SpaceBetween
        ) {
            Column {
                Spacer(modifier = Modifier.height(16.dp))
                Icon(
                    imageVector = Icons.Rounded.Shield,
                    contentDescription = null,
                    tint = MaterialTheme.colorScheme.primary,
                    modifier = Modifier.size(56.dp)
                )
                Spacer(modifier = Modifier.height(16.dp))
                Text(
                    text = "Welcome to SafeLock",
                    style = MaterialTheme.typography.headlineMedium,
                    fontWeight = FontWeight.Bold
                )
                Spacer(modifier = Modifier.height(8.dp))
                Text(
                    text = "Protect your private apps with a salted PIN and strong biometric authentication—completely offline on your own device.",
                    style = MaterialTheme.typography.bodyLarge,
                    color = MaterialTheme.colorScheme.onSurfaceVariant
                )

                Spacer(modifier = Modifier.height(24.dp))

                FeatureCard(
                    icon = Icons.Rounded.Lock,
                    title = "Why permissions are required",
                    body = "Android requires Usage Access to detect when a protected app opens and Display Over Other Apps to immediately show the lock screen."
                )
                Spacer(modifier = Modifier.height(12.dp))
                FeatureCard(
                    icon = Icons.Rounded.Fingerprint,
                    title = "PIN + Fingerprint protection",
                    body = "Your PIN and recovery answer are stored only as salted PBKDF2 hashes. Strong biometrics unlock in one touch."
                )
                Spacer(modifier = Modifier.height(12.dp))
                FeatureCard(
                    icon = Icons.Rounded.WifiOff,
                    title = "100% Offline by design",
                    body = "SafeLock does not request internet permission, contains no ads or analytics, and never backs up secrets to the cloud."
                )
            }

            Spacer(modifier = Modifier.height(24.dp))

            Button(
                onClick = onContinue,
                modifier = Modifier
                    .fillMaxWidth()
                    .height(54.dp),
                shape = RoundedCornerShape(16.dp)
            ) {
                Text(
                    text = "Create Your PIN",
                    style = MaterialTheme.typography.titleMedium,
                    fontWeight = FontWeight.SemiBold
                )
            }
        }
    }
}

@Composable
private fun FeatureCard(
    icon: ImageVector,
    title: String,
    body: String
) {
    Card(
        shape = RoundedCornerShape(18.dp),
        colors = CardDefaults.cardColors(containerColor = MaterialTheme.colorScheme.surfaceVariant)
    ) {
        Row(
            modifier = Modifier
                .fillMaxWidth()
                .padding(16.dp),
            horizontalArrangement = Arrangement.spacedBy(14.dp),
            verticalAlignment = Alignment.Top
        ) {
            Icon(
                imageVector = icon,
                contentDescription = null,
                tint = MaterialTheme.colorScheme.primary,
                modifier = Modifier.size(24.dp)
            )
            Column(verticalArrangement = Arrangement.spacedBy(4.dp)) {
                Text(
                    text = title,
                    style = MaterialTheme.typography.titleSmall,
                    fontWeight = FontWeight.SemiBold
                )
                Text(
                    text = body,
                    style = MaterialTheme.typography.bodyMedium,
                    color = MaterialTheme.colorScheme.onSurfaceVariant
                )
            }
        }
    }
}
`,
  },
  {
    path: 'app/src/main/java/com/safelock/app/ui/screens/PinSetupScreen.kt',
    category: 'UI & Compose',
    language: 'kotlin',
    summary: '4-6 digit PIN creation, confirmation, security question setup, and conditional fingerprint opt-in.',
    content: `package com.safelock.app.ui.screens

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
`,
  },
  {
    path: 'app/src/main/java/com/safelock/app/ui/screens/PermissionsScreen.kt',
    category: 'UI & Compose',
    language: 'kotlin',
    summary: 'Permissions setup screen with Grant buttons, reasons, and live ON_RESUME ticks for all 4 Android permissions.',
    content: `package com.safelock.app.ui.screens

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
            Column(verticalArrangement = Arrangement.spacedBy(12.dp)) {
                Text(
                    text = "Required Permissions",
                    style = MaterialTheme.typography.headlineSmall,
                    fontWeight = FontWeight.Bold
                )
                Text(
                    text = "Grant these system permissions so SafeLock can reliably protect your chosen apps.",
                    style = MaterialTheme.typography.bodyMedium,
                    color = MaterialTheme.colorScheme.onSurfaceVariant
                )

                PermissionCard(
                    title = "Usage Access",
                    reason = "Detects when a locked app comes to the foreground.",
                    granted = permissions.usageAccessGranted,
                    onGrant = { runCatching { context.startActivity(PermissionChecker.usageAccessIntent()) } }
                )
                PermissionCard(
                    title = "Display Over Other Apps",
                    reason = "Allows SafeLock to open the lock screen above protected apps on Android 10+.",
                    granted = permissions.overlayGranted,
                    onGrant = {
                        runCatching { context.startActivity(PermissionChecker.overlaySettingsIntent(context)) }
                    }
                )
                PermissionCard(
                    title = "Notifications",
                    reason = "Displays the persistent 'Protection active' foreground service notification.",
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
                    reason = "Prevents Android from pausing background app protection while your phone is idle.",
                    granted = permissions.batteryOptimizationIgnored,
                    onGrant = {
                        runCatching {
                            context.startActivity(PermissionChecker.batteryOptimizationIntent(context))
                        }
                    }
                )
            }

            Spacer(modifier = Modifier.height(20.dp))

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
                .padding(16.dp),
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
`,
  },
  {
    path: 'app/src/main/java/com/safelock/app/ui/screens/HomeScreen.kt',
    category: 'UI & Compose',
    language: 'kotlin',
    summary: 'Home screen with protection switch, missing permission alert + Fix CTA, search, All/Locked filter, and launchable app list.',
    content: `package com.safelock.app.ui.screens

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
                title = { Text("SafeLock", fontWeight = FontWeight.Bold) },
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
            verticalArrangement = Arrangement.spacedBy(12.dp)
        ) {
            // Protection master switch
            Card(
                shape = RoundedCornerShape(18.dp),
                colors = CardDefaults.cardColors(containerColor = MaterialTheme.colorScheme.primaryContainer)
            ) {
                Row(
                    modifier = Modifier
                        .fillMaxWidth()
                        .padding(16.dp),
                    verticalAlignment = Alignment.CenterVertically,
                    horizontalArrangement = Arrangement.SpaceBetween
                ) {
                    Column(modifier = Modifier.weight(1f)) {
                        Text(
                            text = if (state.prefs.protectionEnabled) "Protection active" else "Protection paused",
                            style = MaterialTheme.typography.titleMedium,
                            fontWeight = FontWeight.Bold,
                            color = MaterialTheme.colorScheme.onPrimaryContainer
                        )
                        Text(
                            text = "\${state.prefs.lockedPackages.size} apps locked",
                            style = MaterialTheme.typography.bodySmall,
                            color = MaterialTheme.colorScheme.onPrimaryContainer.copy(alpha = 0.8f)
                        )
                    }
                    Switch(
                        checked = state.prefs.protectionEnabled,
                        onCheckedChange = onToggleProtection
                    )
                }
            }

            // Missing permission warning banner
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
                                text = "Grant required permissions so app locking keeps working.",
                                style = MaterialTheme.typography.bodySmall,
                                color = MaterialTheme.colorScheme.onErrorContainer
                            )
                        }
                        FilledTonalButton(onClick = onOpenPermissions) {
                            Text("Fix")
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
                    Text("All (\${state.apps.size})")
                }
                SegmentedButton(
                    selected = state.filter == AppFilter.LOCKED,
                    onClick = { onFilterChange(AppFilter.LOCKED) },
                    shape = SegmentedButtonDefaults.itemShape(index = 1, count = 2)
                ) {
                    Text("Locked (\${state.prefs.lockedPackages.size})")
                }
            }

            when {
                state.isLoadingApps -> {
                    Box(
                        modifier = Modifier
                            .fillMaxWidth()
                            .weight(1f),
                        contentAlignment = Alignment.Center
                    ) {
                        CircularProgressIndicator()
                    }
                }
                filteredApps.isEmpty() -> {
                    Box(
                        modifier = Modifier
                            .fillMaxWidth()
                            .weight(1f),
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
                                text = "Toggle any app switch to protect it with your PIN.",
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
                            AppRow(
                                app = app,
                                isLocked = isLocked,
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
                    text = if (isLocked) "Protected" else "Unlocked",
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
`,
  },
  {
    path: 'app/src/main/java/com/safelock/app/ui/screens/LockScreen.kt',
    category: 'UI & Compose',
    language: 'kotlin',
    summary: 'Lock screen showing target app icon/name, PIN dots, shake+vibration, 30s lockout, single auto BiometricPrompt, and Forgot PIN recovery.',
    content: `package com.safelock.app.ui.screens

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
                        "Too many attempts. Try again in \${state.lockoutRemainingSeconds}s"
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
                            text = "Try again in \${lockoutSeconds}s",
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
`,
  },
  {
    path: 'app/src/main/java/com/safelock/app/ui/screens/SettingsScreen.kt',
    category: 'UI & Compose',
    language: 'kotlin',
    summary: 'Settings screen with Change PIN, Change Security Question, PIN-gated Fingerprint toggle, Relock timing, and Theme mode.',
    content: `package com.safelock.app.ui.screens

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
`,
  },
];
