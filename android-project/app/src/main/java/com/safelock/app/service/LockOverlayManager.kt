package com.safelock.app.service

import android.content.Context
import android.content.Intent
import android.graphics.Color
import android.graphics.PixelFormat
import android.graphics.Typeface
import android.graphics.drawable.GradientDrawable
import android.os.Handler
import android.os.Looper
import android.provider.Settings
import android.util.TypedValue
import android.view.Gravity
import android.view.View
import android.view.WindowManager
import android.widget.Button
import android.widget.LinearLayout
import android.widget.TextView
import com.safelock.app.MainActivity

/**
 * Full-screen SYSTEM_ALERT_WINDOW shield placed immediately over a locked app.
 *
 * Why this matters on real Android 10-15 devices (Xiaomi/HyperOS, Vivo, Oppo, Realme, OnePlus):
 * Some OEM ROMs silently drop background `startActivity()` calls unless a special "Background pop-up"
 * toggle is enabled. Drawing a TYPE_APPLICATION_OVERLAY shield guarantees the locked app is IMMEDIATELY
 * hidden and untouchable, and tapping "Unlock Now" triggers a user-initiated activity launch that
 * Android always allows (opening Fingerprint / Face / PIN / Password / Pattern).
 */
object LockOverlayManager {

    private val mainHandler = Handler(Looper.getMainLooper())
    private var overlayView: View? = null
    private var currentOverlayPackage: String? = null

    fun show(context: Context, lockedPackage: String, appLabel: String, lockIntent: Intent) {
        val appContext = context.applicationContext
        if (!Settings.canDrawOverlays(appContext)) return

        mainHandler.post {
            if (LockSessionManager.isLockScreenVisible) return@post
            if (overlayView != null && currentOverlayPackage == lockedPackage) return@post
            removeImmediate(appContext)

            val wm = appContext.getSystemService(Context.WINDOW_SERVICE) as? WindowManager ?: return@post
            val density = appContext.resources.displayMetrics.density
            fun dp(v: Int): Int = (v * density).toInt()

            val container = LinearLayout(appContext).apply {
                orientation = LinearLayout.VERTICAL
                gravity = Gravity.CENTER
                setPadding(dp(28), dp(48), dp(28), dp(48))
                setBackgroundColor(Color.parseColor("#FF060B13"))
                isClickable = true
                isFocusable = true
            }

            val badge = TextView(appContext).apply {
                text = "SAFELOCK VAULT"
                setTextColor(Color.parseColor("#FF34D399"))
                setTextSize(TypedValue.COMPLEX_UNIT_SP, 12f)
                typeface = Typeface.DEFAULT_BOLD
                letterSpacing = 0.14f
                setPadding(dp(14), dp(6), dp(14), dp(6))
                background = GradientDrawable().apply {
                    setColor(Color.parseColor("#2610B981"))
                    cornerRadius = dp(999).toFloat()
                    setStroke(dp(1), Color.parseColor("#6610B981"))
                }
            }

            val title = TextView(appContext).apply {
                text = "$appLabel is Locked"
                setTextColor(Color.WHITE)
                setTextSize(TypedValue.COMPLEX_UNIT_SP, 24f)
                typeface = Typeface.DEFAULT_BOLD
                gravity = Gravity.CENTER
                setPadding(0, dp(20), 0, dp(8))
            }

            val subtitle = TextView(appContext).apply {
                text = "Verify with Fingerprint, Face, or your fallback lock to open this app."
                setTextColor(Color.parseColor("#FF94A3B8"))
                setTextSize(TypedValue.COMPLEX_UNIT_SP, 14f)
                gravity = Gravity.CENTER
                setPadding(0, 0, 0, dp(32))
            }

            val unlockButton = Button(appContext).apply {
                text = "Unlock $appLabel"
                isAllCaps = false
                setTextColor(Color.WHITE)
                setTextSize(TypedValue.COMPLEX_UNIT_SP, 16f)
                typeface = Typeface.DEFAULT_BOLD
                setPadding(dp(28), dp(14), dp(28), dp(14))
                background = GradientDrawable().apply {
                    setColor(Color.parseColor("#FF059669"))
                    cornerRadius = dp(16).toFloat()
                }
                setOnClickListener {
                    hide(appContext)
                    val launch = Intent(lockIntent).apply {
                        addFlags(
                            Intent.FLAG_ACTIVITY_NEW_TASK or
                                Intent.FLAG_ACTIVITY_SINGLE_TOP or
                                Intent.FLAG_ACTIVITY_CLEAR_TOP or
                                Intent.FLAG_ACTIVITY_NO_ANIMATION
                        )
                    }
                    runCatching { appContext.startActivity(launch) }
                }
            }

            val homeButton = Button(appContext).apply {
                text = "Go Home"
                isAllCaps = false
                setTextColor(Color.parseColor("#FFCBD5E1"))
                setTextSize(TypedValue.COMPLEX_UNIT_SP, 14f)
                background = GradientDrawable().apply {
                    setColor(Color.TRANSPARENT)
                    cornerRadius = dp(14).toFloat()
                    setStroke(dp(1), Color.parseColor("#FF334155"))
                }
                setOnClickListener {
                    hide(appContext)
                    LockSessionManager.clearActiveLockTarget()
                    val home = Intent(Intent.ACTION_MAIN).apply {
                        addCategory(Intent.CATEGORY_HOME)
                        flags = Intent.FLAG_ACTIVITY_NEW_TASK
                    }
                    runCatching { appContext.startActivity(home) }
                }
            }

            val buttonLp = LinearLayout.LayoutParams(
                LinearLayout.LayoutParams.MATCH_PARENT,
                LinearLayout.LayoutParams.WRAP_CONTENT
            ).apply {
                bottomMargin = dp(12)
            }

            container.addView(badge)
            container.addView(title)
            container.addView(subtitle)
            container.addView(unlockButton, buttonLp)
            container.addView(
                homeButton,
                LinearLayout.LayoutParams(
                    LinearLayout.LayoutParams.MATCH_PARENT,
                    LinearLayout.LayoutParams.WRAP_CONTENT
                )
            )

            val params = WindowManager.LayoutParams(
                WindowManager.LayoutParams.MATCH_PARENT,
                WindowManager.LayoutParams.MATCH_PARENT,
                WindowManager.LayoutParams.TYPE_APPLICATION_OVERLAY,
                WindowManager.LayoutParams.FLAG_LAYOUT_IN_SCREEN or
                    WindowManager.LayoutParams.FLAG_SECURE,
                PixelFormat.TRANSLUCENT
            ).apply {
                gravity = Gravity.CENTER
            }

            val added = runCatching {
                wm.addView(container, params)
                true
            }.getOrDefault(false)

            if (added) {
                overlayView = container
                currentOverlayPackage = lockedPackage
            }
        }
    }

    fun hide(context: Context) {
        val appContext = context.applicationContext
        mainHandler.post { removeImmediate(appContext) }
    }

    private fun removeImmediate(appContext: Context) {
        val existing = overlayView ?: return
        val wm = appContext.getSystemService(Context.WINDOW_SERVICE) as? WindowManager
        runCatching { wm?.removeViewImmediate(existing) }
        overlayView = null
        currentOverlayPackage = null
    }

    fun resolveLabel(context: Context, packageName: String): String {
        return runCatching {
            val pm = context.packageManager
            val info = pm.getApplicationInfo(packageName, 0)
            pm.getApplicationLabel(info).toString()
        }.getOrDefault("Protected App")
    }
}
