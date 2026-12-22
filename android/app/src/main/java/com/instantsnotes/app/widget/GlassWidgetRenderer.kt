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
import kotlin.math.max
import kotlin.math.roundToInt

/**
 * Moteur de rendu Liquid Glass haute densité basé sur Android Canvas,
 * reprenant la même architecture que GlassWidgetRenderer.kt dans Somnambule17/Instants.
 *
 * Limite native Android : les widgets RemoteViews tiers ne peuvent pas flouter
 * en temps réel le fond d'écran d'un lanceur tiers. Le rendu repose donc sur :
 * - Opacité ARGB réelle de 0 à 100 % selon le réglage de transparence.
 * - Teinte verre clair, sombre ou teinté avec dégradé spéculaire directionnel.
 * - Reflet supérieur modulé par le curseur de flou.
 * - Bordure lumineuse paramétrable (0 à 100 %), arrondis exacts en dp et ombre douce.
 */
object GlassWidgetRenderer {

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
        GlassStyle.DARK -> Color.parseColor("#0B1220")
        GlassStyle.TINTED -> parseHexColor(glass.glassTintHex, Color.parseColor("#1D4ED8"))
    }

    fun computeColorLuminance(color: Int): Float {
        return (0.299f * Color.red(color) +
            0.587f * Color.green(color) +
            0.114f * Color.blue(color)) / 255f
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

        val shadowRatio = glass.shadowElevation.coerceIn(0, 100) / 100f
        val outerMargin = dp(max(2f, shadowRatio * 7f))
        val cardRect = RectF(outerMargin, outerMargin, w - outerMargin, h - outerMargin)
        val corner = dp(glass.cornerRadiusDp.coerceIn(0, 32).toFloat())

        // Ombre portée douce
        if (shadowRatio > 0.04f) {
            val shadowPaint = Paint(Paint.ANTI_ALIAS_FLAG).apply {
                color = withAlpha(Color.BLACK, shadowRatio * 0.28f)
                setShadowLayer(
                    dp(shadowRatio * 10f),
                    0f,
                    dp(shadowRatio * 3.5f),
                    withAlpha(Color.BLACK, shadowRatio * 0.34f)
                )
            }
            canvas.drawRoundRect(cardRect, corner, corner, shadowPaint)
        }

        // Corps translucide Liquid Glass
        val baseColor = resolveBaseColor(glass)
        val opacity = (1f - glass.transparency.coerceIn(0, 100) / 100f).coerceIn(0.06f, 1f)
        val topColor = withAlpha(baseColor, (opacity + 0.10f).coerceAtMost(1f))
        val midColor = withAlpha(baseColor, opacity)
        val botColor = withAlpha(baseColor, (opacity + 0.04f).coerceAtMost(1f))

        val fillPaint = Paint(Paint.ANTI_ALIAS_FLAG).apply {
            shader = LinearGradient(
                cardRect.left, cardRect.top, cardRect.right, cardRect.bottom,
                intArrayOf(topColor, midColor, botColor),
                floatArrayOf(0f, 0.52f, 1f),
                Shader.TileMode.CLAMP
            )
        }
        canvas.drawRoundRect(cardRect, corner, corner, fillPaint)

        // Reflet spéculaire supérieur proportionnel au réglage de flou
        val blurRatio = glass.blur.coerceIn(0, 100) / 100f
        val sheenMaxAlpha = if (glass.glassStyle == GlassStyle.LIGHT) {
            0.12f + blurRatio * 0.24f
        } else {
            0.05f + blurRatio * 0.16f
        }
        val sheenPaint = Paint(Paint.ANTI_ALIAS_FLAG).apply {
            shader = LinearGradient(
                cardRect.left, cardRect.top, cardRect.left, cardRect.top + cardRect.height() * 0.5f,
                intArrayOf(
                    withAlpha(Color.WHITE, sheenMaxAlpha),
                    Color.TRANSPARENT
                ),
                null,
                Shader.TileMode.CLAMP
            )
        }
        canvas.drawRoundRect(cardRect, corner, corner, sheenPaint)

        // Bordure lumineuse directionnelle
        if (glass.luminousBorder && glass.borderIntensity > 0) {
            val intensity = glass.borderIntensity.coerceIn(0, 100) / 100f
            val strokePx = dp(1f + intensity * 0.8f)
            val strokeRect = RectF(
                cardRect.left + strokePx / 2f,
                cardRect.top + strokePx / 2f,
                cardRect.right - strokePx / 2f,
                cardRect.bottom - strokePx / 2f
            )
            val borderPaint = Paint(Paint.ANTI_ALIAS_FLAG).apply {
                style = Paint.Style.STROKE
                strokeWidth = strokePx
                shader = LinearGradient(
                    strokeRect.left, strokeRect.top, strokeRect.right, strokeRect.bottom,
                    intArrayOf(
                        withAlpha(Color.WHITE, (intensity * 0.88f).coerceAtMost(0.95f)),
                        withAlpha(Color.parseColor("#DCEBFF"), intensity * 0.42f),
                        withAlpha(Color.WHITE, intensity * 0.58f)
                    ),
                    null,
                    Shader.TileMode.CLAMP
                )
            }
            canvas.drawRoundRect(strokeRect, corner, corner, borderPaint)
        }

        return bitmap
    }
}
