package com.safelock.app.security

import android.content.Context
import android.content.Intent
import android.os.Build
import android.provider.Settings
import androidx.biometric.BiometricManager
import androidx.biometric.BiometricPrompt
import androidx.core.content.ContextCompat
import androidx.fragment.app.FragmentActivity
import java.util.concurrent.atomic.AtomicBoolean

enum class BiometricAvailability {
    AVAILABLE,
    NONE_ENROLLED,
    NO_HARDWARE
}

class BiometricHelper {

    private val isPromptActive = AtomicBoolean(false)

    private fun authenticators(allowWeakFace: Boolean): Int {
        return if (allowWeakFace) {
            BiometricManager.Authenticators.BIOMETRIC_STRONG or
                BiometricManager.Authenticators.BIOMETRIC_WEAK
        } else {
            BiometricManager.Authenticators.BIOMETRIC_STRONG
        }
    }

    fun checkAvailability(context: Context, allowWeakFace: Boolean = true): BiometricAvailability {
        val manager = BiometricManager.from(context)
        val allowed = authenticators(allowWeakFace)
        return when (manager.canAuthenticate(allowed)) {
            BiometricManager.BIOMETRIC_SUCCESS -> BiometricAvailability.AVAILABLE
            BiometricManager.BIOMETRIC_ERROR_NONE_ENROLLED -> BiometricAvailability.NONE_ENROLLED
            else -> BiometricAvailability.NO_HARDWARE
        }
    }

    fun showPrompt(
        activity: FragmentActivity,
        title: String,
        subtitle: String,
        negativeButtonText: String = "Use PIN",
        allowWeakFace: Boolean = false,
        onSuccess: () -> Unit,
        onFallbackOrError: (message: String?) -> Unit
    ) {
        if (checkAvailability(activity, allowWeakFace) != BiometricAvailability.AVAILABLE) return
        if (!isPromptActive.compareAndSet(false, true)) return

        val executor = ContextCompat.getMainExecutor(activity)
        val callback = object : BiometricPrompt.AuthenticationCallback() {
            override fun onAuthenticationSucceeded(result: BiometricPrompt.AuthenticationResult) {
                isPromptActive.set(false)
                onSuccess()
            }

            override fun onAuthenticationError(errorCode: Int, errString: CharSequence) {
                isPromptActive.set(false)
                val userMessage = when (errorCode) {
                    BiometricPrompt.ERROR_NEGATIVE_BUTTON,
                    BiometricPrompt.ERROR_USER_CANCELED,
                    BiometricPrompt.ERROR_CANCELED -> null
                    BiometricPrompt.ERROR_LOCKOUT,
                    BiometricPrompt.ERROR_LOCKOUT_PERMANENT ->
                        "Biometric temporarily locked by Android. Use your fallback credential."
                    else -> errString.toString()
                }
                onFallbackOrError(userMessage)
            }

            override fun onAuthenticationFailed() {
                // Keep prompt open for retry; resource stays locked.
            }
        }

        val promptInfo = BiometricPrompt.PromptInfo.Builder()
            .setTitle(title)
            .setSubtitle(subtitle)
            .setAllowedAuthenticators(authenticators(allowWeakFace))
            .setNegativeButtonText(negativeButtonText)
            .setConfirmationRequired(false)
            .build()

        try {
            BiometricPrompt(activity, executor, callback).authenticate(promptInfo)
        } catch (_: Exception) {
            isPromptActive.set(false)
            onFallbackOrError("Biometric prompt unavailable. Enter your fallback credential.")
        }
    }

    fun buildEnrollIntent(allowWeakFace: Boolean = true): Intent {
        return if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.R) {
            Intent(Settings.ACTION_BIOMETRIC_ENROLL).apply {
                putExtra(
                    Settings.EXTRA_BIOMETRIC_AUTHENTICATORS_ALLOWED,
                    authenticators(allowWeakFace)
                )
            }
        } else {
            Intent(Settings.ACTION_SECURITY_SETTINGS)
        }
    }
}
