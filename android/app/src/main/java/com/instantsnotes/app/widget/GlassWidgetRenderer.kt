package com.instantsnotes.app.widget

import android.content.Context
import android.graphics.Bitmap
import android.graphics.Canvas
import android.graphics.Color
import android.graphics.LinearGradient
import android.graphics.Paint
import android.graphics.RectF
import android.graphics.Shader
import com.instantsnotes.app.model.GlassConfig
import com.instantsnotes.app.model.GlassStyle
import kotlin.math.cos
import kotlin.math.max
import kotlin.math.roundToInt
import kotlin.math.sin
import kotlin.random.Random

/**
 * Moteur de rendu Liquid Glass haute densité basé sur Android Canvas,
 * aligné sur Somnambule17/Instants :
 * - Dégradé bi-couleur orientable (angle 0–360°) ou couleur unie.
 * - Opacité ARGB réelle de 0 à 100 %.
 * - Reflet spéculaire diagonal paramétrable.
 * - Lueur irisée sur la bordure prismatique.
 * - Texture micro-grain givré optionnelle.
 * - Coins arrondis exacts en dp, épaisseur de bordure et ombre douce.
 */
object GlassWidgetRenderer {

    private val COLOR_IRID_BLUE = Color.parseColor("#60A5FA")
    private val COLOR_IRID_VIOLET = Color.parseColor("#A78BFA")
    private val COLOR_IRID_TEAL = Color.parseColor("#2DD4BF")
    private val COLOR_HIGHLIGHT_ICE = Color.parseColor("#DCEBFF")
    private val DEFAULT_DARK_START = Color.parseColor("#152036")
    private val DEFAULT_DARK_END = Color.parseColor("#070B14")
    private val DEFAULT_TINT_START = Color.parseColor("#2563EB")
    private val DEFAULT_TINT_END = Color.parseColor("#0F2A5E")
    private val DEFAULT_LIGHT_END = Color.parseColor("#DCE8F8")

    fun parseHexColor(raw: String, fallback: Int): Int {
        return runCatching {
            Color.parseColor(if (raw.startsWith("#")) raw else "#$raw")
        }.getOrDefault(fallback)
    }

    private fun withAlpha(color: Int, alpha01: Float): Int {
        val a = (alpha01.coerceIn(0f, 1f) * 255f).roundToInt()
        return Color.argb(a, Color.red(color), Color.green(color), Color.blue(color))
    }

    fun resolveBaseColor(glass: GlassConfig): Int = when (glass.glassStyle) {
        GlassStyle.LIGHT -> Color.WHITE
        GlassStyle.DARK -> parseHexColor(glass.glassTintHex, DEFAULT_DARK_START)
        GlassStyle.TINTED -> parseHexColor(glass.glassTintHex, DEFAULT_TINT_START)
    }

    fun resolveEndColor(glass: GlassConfig): Int = when (glass.glassStyle) {
        GlassStyle.LIGHT -> parseHexColor(glass.glassTintEndHex, DEFAULT_LIGHT_END)
        GlassStyle.DARK -> parseHexColor(glass.glassTintEndHex, DEFAULT_DARK_END)
        GlassStyle.TINTED -> parseHexColor(glass.glassTintEndHex, DEFAULT_TINT_END)
    }

    fun renderBackground(
        context: Context,
        glass: GlassConfig,
        widthPx: Int,
        heightPx: Int,
        renderDensity: Float = context.resources.displayMetrics.density
    ): Bitmap {
        val w = max(120, widthPx)
        val h = max(100, heightPx)
        val dp = { v: Float -> v * renderDensity }

        val bitmap = Bitmap.createBitmap(w, h, Bitmap.Config.ARGB_8888)
        val canvas = Canvas(bitmap)

        val shadowRatio = if (glass.fullTransparent) 0f else glass.shadowElevation.coerceIn(0, 100) / 100f
        val outerMargin = dp(if (glass.fullTransparent) 2f else max(2f, shadowRatio * 7f))
        val cardRect = RectF(outerMargin, outerMargin, w - outerMargin, h - outerMargin)
        val corner = dp(glass.cornerRadiusDp.coerceIn(0, 32).toFloat())

        // 1. Ombre portée douce
        if (!glass.fullTransparent && shadowRatio > 0.04f) {
            val shadowPaint = Paint(Paint.ANTI_ALIAS_FLAG).apply {
                color = withAlpha(Color.BLACK, shadowRatio * 0.28f)
                setShadowLayer(
                    dp(shadowRatio * 10f),
                    0f,
                    dp(shadowRatio * 3.5f),
                    withAlpha(Color.BLACK, shadowRatio * 0.36f)
                )
            }
            canvas.drawRoundRect(cardRect, corner, corner, shadowPaint)
        }

        if (!glass.fullTransparent) {
            // 2. Corps translucide (dégradé orientable ou uni)
            val startBase = resolveBaseColor(glass)
        val endBase = if (glass.colorMode.equals("GRADIENT", ignoreCase = true)) {
            resolveEndColor(glass)
        } else {
            startBase
        }
        val opacity = (1f - glass.transparency.coerceIn(0, 100) / 100f).coerceIn(0.06f, 1f)
        val angleRad = Math.toRadians(glass.gradientAngle.toDouble())
        val cx = cardRect.centerX()
        val cy = cardRect.centerY()
        val rx = cardRect.width() / 2f
        val ry = cardRect.height() / 2f
        val dx = (cos(angleRad) * rx).toFloat()
        val dy = (sin(angleRad) * ry).toFloat()

        val fillPaint = Paint(Paint.ANTI_ALIAS_FLAG).apply {
            shader = LinearGradient(
                cx - dx, cy - dy, cx + dx, cy + dy,
                intArrayOf(
                    withAlpha(startBase, (opacity + 0.09f).coerceAtMost(1f)),
                    withAlpha(endBase, (opacity - 0.02f).coerceAtLeast(0.06f))
                ),
                floatArrayOf(0f, 1f),
                Shader.TileMode.CLAMP
            )
        }
        canvas.drawRoundRect(cardRect, corner, corner, fillPaint)

        // 3. Reflet spéculaire diagonal
        if (glass.reflectionEnabled && glass.reflectionIntensity > 0) {
            val refRatio = glass.reflectionIntensity.coerceIn(0, 100) / 100f
            val sheenMax = if (glass.glassStyle == GlassStyle.LIGHT) {
                refRatio * 0.42f
            } else {
                refRatio * 0.22f
            }
            val sheenPaint = Paint(Paint.ANTI_ALIAS_FLAG).apply {
                shader = LinearGradient(
                    cardRect.left, cardRect.top,
                    cardRect.left + cardRect.width() * 0.65f,
                    cardRect.top + cardRect.height() * 0.58f,
                    intArrayOf(
                        withAlpha(Color.WHITE, sheenMax),
                        withAlpha(Color.WHITE, sheenMax * 0.3f),
                        Color.TRANSPARENT
                    ),
                    floatArrayOf(0f, 0.32f, 1f),
                    Shader.TileMode.CLAMP
                )
            }
            canvas.drawRoundRect(cardRect, corner, corner, sheenPaint)
        }

        // 4. Micro-grain givré léger (clippé dans les coins arrondis)
        if (glass.grainEnabled && glass.grainIntensity > 0) {
            val grainRatio = glass.grainIntensity.coerceIn(0, 100) / 100f
            val dotCount = (180 + grainRatio * 520).roundToInt()
            val dotPaint = Paint().apply {
                color = withAlpha(
                    if (glass.glassStyle == GlassStyle.LIGHT) Color.BLACK else Color.WHITE,
                    grainRatio * 0.065f
                )
                strokeWidth = max(1f, dp(0.75f))
            }
            val clipPath = android.graphics.Path().apply {
                addRoundRect(cardRect, corner, corner, android.graphics.Path.Direction.CW)
            }
            canvas.save()
            canvas.clipPath(clipPath)
            val rng = Random(42)
            repeat(dotCount) {
                val px = cardRect.left + rng.nextFloat() * cardRect.width()
                val py = cardRect.top + rng.nextFloat() * cardRect.height()
                canvas.drawPoint(px, py, dotPaint)
            }
            canvas.restore()
        }
        }

        // 5. Bordure lumineuse (standard ou irisée) — toujours tracée en mode cadre seul
        if (glass.fullTransparent || (glass.luminousBorder && glass.borderIntensity > 0)) {
            val intensity = if (glass.fullTransparent) {
                (glass.borderIntensity.coerceIn(0, 100) / 100f).let { if (it > 0f) it else 0.62f }
            } else {
                glass.borderIntensity.coerceIn(0, 100) / 100f
            }
            val strokePx = dp(glass.borderWidthDp.coerceIn(0.5f, 3.0f))
            val strokeRect = RectF(
                cardRect.left + strokePx / 2f,
                cardRect.top + strokePx / 2f,
                cardRect.right - strokePx / 2f,
                cardRect.bottom - strokePx / 2f
            )
            val colors = if (glass.iridescent && glass.iridescentIntensity > 0) {
                val ir = glass.iridescentIntensity.coerceIn(0, 100) / 100f
                intArrayOf(
                    withAlpha(Color.WHITE, (intensity * 0.90f).coerceAtMost(0.95f)),
                    withAlpha(COLOR_IRID_BLUE, (intensity * ir * 0.78f).coerceAtMost(0.85f)),
                    withAlpha(COLOR_IRID_VIOLET, (intensity * ir * 0.68f).coerceAtMost(0.80f)),
                    withAlpha(COLOR_IRID_TEAL, (intensity * ir * 0.62f).coerceAtMost(0.75f)),
                    withAlpha(Color.WHITE, intensity * 0.58f)
                )
            } else {
                intArrayOf(
                    withAlpha(Color.WHITE, (intensity * 0.88f).coerceAtMost(0.95f)),
                    withAlpha(COLOR_HIGHLIGHT_ICE, intensity * 0.42f),
                    withAlpha(Color.WHITE, intensity * 0.58f)
                )
            }
            val borderPaint = Paint(Paint.ANTI_ALIAS_FLAG).apply {
                style = Paint.Style.STROKE
                strokeWidth = strokePx
                shader = LinearGradient(
                    strokeRect.left, strokeRect.top, strokeRect.right, strokeRect.bottom,
                    colors,
                    null,
                    Shader.TileMode.CLAMP
                )
            }
            canvas.drawRoundRect(strokeRect, corner, corner, borderPaint)
        }

        return bitmap
    }
}
