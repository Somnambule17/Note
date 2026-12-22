import type { AndroidProjectFile } from '../types/instants';

export function getWidgetsAndGlassFiles(): AndroidProjectFile[] {
  return [
    {
      path: 'app/src/main/java/com/instantsnotes/app/widget/glass/LiquidGlassRenderer.kt',
      category: 'Liquid Glass',
      language: 'kotlin',
      summary: 'Moteur Liquid Glass natif : Bitmap spéculaire ARGB adaptatif pour RemoteViews/Glance.',
      content: `package com.instantsnotes.app.widget.glass

import android.content.Context
import android.graphics.Bitmap
import android.graphics.Canvas
import android.graphics.Color
import android.graphics.LinearGradient
import android.graphics.Paint
import android.graphics.RectF
import android.graphics.Shader
import androidx.core.graphics.ColorUtils
import com.instantsnotes.app.domain.model.GlassSettings
import com.instantsnotes.app.domain.model.GlassStyle
import kotlin.math.roundToInt

/**
 * Moteur de rendu Liquid Glass adapté aux contraintes réelles des widgets Android natifs.
 *
 * Limite système Android :
 * Les widgets tiers (RemoteViews / Jetpack Glance) ne peuvent PAS échantillonner ni flouter
 * en temps réel le fond d'écran d'un lanceur tiers.
 *
 * Ce renderer génère donc un bitmap haute fidélité avec :
 * - Opacité réelle de 0 à 100 % selon le réglage de transparence.
 * - Teinte verre clair / sombre / teinté.
 * - Dégradé spéculaire interne pour simuler la réfraction douce de la lumière.
 * - Bordure lumineuse directionnelle paramétrable (0 à 100 %).
 * - Coins arrondis exacts en dp et ombre douce intégrée.
 *
 * L'effet de flou natif en temps réel (RenderEffect.createBlurEffect, API 31+)
 * est appliqué dans l'application Jetpack Compose (aperçus et écrans).
 */
object LiquidGlassRenderer {

    fun parseColorSafe(hex: String, fallback: Int): Int = runCatching {
        Color.parseColor(if (hex.startsWith("#")) hex else "#$hex")
    }.getOrDefault(fallback)

    fun resolveBaseColor(settings: GlassSettings): Int = when (settings.glassStyle) {
        GlassStyle.LIGHT -> Color.WHITE
        GlassStyle.DARK -> Color.parseColor("#0B1220")
        GlassStyle.TINTED -> parseColorSafe(settings.glassTintHex, Color.parseColor("#1D4ED8"))
    }

    fun renderWidgetBackground(
        context: Context,
        settings: GlassSettings,
        widthDp: Float,
        heightDp: Float
    ): Bitmap {
        val density = context.resources.displayMetrics.density
        val safeWidth = (widthDp.coerceIn(64f, 460f) * density).roundToInt().coerceAtLeast(120)
        val safeHeight = (heightDp.coerceIn(64f, 460f) * density).roundToInt().coerceAtLeast(120)

        val bitmap = Bitmap.createBitmap(safeWidth, safeHeight, Bitmap.Config.ARGB_8888)
        val canvas = Canvas(bitmap)

        val shadowRatio = settings.shadowElevation.coerceIn(0, 100) / 100f
        val insetPx = (shadowRatio * 8f * density).coerceAtLeast(2f * density)
        val radiusPx = settings.cornerRadiusDp.coerceIn(0, 32) * density
        val rect = RectF(insetPx, insetPx, safeWidth - insetPx, safeHeight - insetPx)

        // Ombre portée douce si demandée
        if (shadowRatio > 0.05f) {
            val shadowPaint = Paint(Paint.ANTI_ALIAS_FLAG).apply {
                color = ColorUtils.setAlphaComponent(Color.BLACK, (shadowRatio * 75).roundToInt())
                setShadowLayer(
                    shadowRatio * 10f * density,
                    0f,
                    shadowRatio * 4f * density,
                    ColorUtils.setAlphaComponent(Color.BLACK, (shadowRatio * 90).roundToInt())
                )
            }
            canvas.drawRoundRect(rect, radiusPx, radiusPx, shadowPaint)
        }

        // Corps translucide avec dégradé spéculaire
        val baseColor = resolveBaseColor(settings)
        val opacityFraction = (1f - settings.transparency.coerceIn(0, 100) / 100f).coerceIn(0.06f, 1f)
        val topAlpha = (opacityFraction * 255f + 18f).roundToInt().coerceIn(15, 255)
        val midAlpha = (opacityFraction * 255f).roundToInt().coerceIn(12, 255)
        val botAlpha = (opacityFraction * 255f + 8f).roundToInt().coerceIn(12, 255)

        val fillPaint = Paint(Paint.ANTI_ALIAS_FLAG).apply {
            shader = LinearGradient(
                rect.left, rect.top, rect.right, rect.bottom,
                intArrayOf(
                    ColorUtils.setAlphaComponent(baseColor, topAlpha),
                    ColorUtils.setAlphaComponent(baseColor, midAlpha),
                    ColorUtils.setAlphaComponent(baseColor, botAlpha)
                ),
                floatArrayOf(0f, 0.52f, 1f),
                Shader.TileMode.CLAMP
            )
        }
        canvas.drawRoundRect(rect, radiusPx, radiusPx, fillPaint)

        // Reflet supérieur discret pour accentuer le rendu verre
        val sheenAlpha = when (settings.glassStyle) {
            GlassStyle.LIGHT -> (settings.blur * 0.65f).roundToInt().coerceIn(10, 80)
            else -> (settings.blur * 0.38f).roundToInt().coerceIn(8, 52)
        }
        val sheenPaint = Paint(Paint.ANTI_ALIAS_FLAG).apply {
            shader = LinearGradient(
                rect.left, rect.top, rect.left, rect.top + rect.height() * 0.48f,
                intArrayOf(
                    ColorUtils.setAlphaComponent(Color.WHITE, sheenAlpha),
                    Color.TRANSPARENT
                ),
                null,
                Shader.TileMode.CLAMP
            )
        }
        canvas.drawRoundRect(rect, radiusPx, radiusPx, sheenPaint)

        // Bordure lumineuse directionnelle
        if (settings.luminousBorder && settings.borderIntensity > 0) {
            val intensity = settings.borderIntensity.coerceIn(0, 100) / 100f
            val strokeWidthPx = (1f + intensity * 0.8f) * density
            val strokeRect = RectF(
                rect.left + strokeWidthPx / 2f,
                rect.top + strokeWidthPx / 2f,
                rect.right - strokeWidthPx / 2f,
                rect.bottom - strokeWidthPx / 2f
            )
            val borderPaint = Paint(Paint.ANTI_ALIAS_FLAG).apply {
                style = Paint.Style.STROKE
                strokeWidth = strokeWidthPx
                shader = LinearGradient(
                    strokeRect.left, strokeRect.top, strokeRect.right, strokeRect.bottom,
                    intArrayOf(
                        ColorUtils.setAlphaComponent(Color.WHITE, (intensity * 215).roundToInt()),
                        ColorUtils.setAlphaComponent(
                            Color.parseColor("#DCEBFF"),
                            (intensity * 105).roundToInt()
                        ),
                        ColorUtils.setAlphaComponent(Color.WHITE, (intensity * 145).roundToInt())
                    ),
                    null,
                    Shader.TileMode.CLAMP
                )
            }
            canvas.drawRoundRect(strokeRect, radiusPx, radiusPx, borderPaint)
        }

        return bitmap
    }
}
`,
    },
    {
      path: 'app/src/main/java/com/instantsnotes/app/widget/WidgetUpdater.kt',
      category: 'Widgets Glance',
      language: 'kotlin',
      summary: 'Synchronisation ciblée ou globale de tous les widgets actifs après chaque écriture Room.',
      content: `package com.instantsnotes.app.widget

import android.content.Context
import androidx.glance.appwidget.GlanceAppWidgetManager
import androidx.glance.appwidget.updateAll
import com.instantsnotes.app.data.local.InstantsNotesDatabase
import kotlinx.coroutines.CoroutineScope
import kotlinx.coroutines.Dispatchers
import kotlinx.coroutines.SupervisorJob
import kotlinx.coroutines.launch

object WidgetUpdater {
    private val scope = CoroutineScope(SupervisorJob() + Dispatchers.IO)

    fun updateAllWidgets(context: Context) {
        val appContext = context.applicationContext
        scope.launch {
            runCatching { InstantsWidget1x1().updateAll(appContext) }
            runCatching { InstantsWidget2x1().updateAll(appContext) }
            runCatching { InstantsWidget2x2().updateAll(appContext) }
            runCatching { InstantsWidget4x2().updateAll(appContext) }
            runCatching { InstantsWidget4x4().updateAll(appContext) }
        }
    }

    fun updateWidgetById(context: Context, appWidgetId: Int) {
        val appContext = context.applicationContext
        scope.launch {
            val manager = GlanceAppWidgetManager(appContext)
            val glanceId = runCatching { manager.getGlanceIdBy(appWidgetId) }.getOrNull()
                ?: return@launch
            val providers = listOf(
                InstantsWidget1x1(),
                InstantsWidget2x1(),
                InstantsWidget2x2(),
                InstantsWidget4x2(),
                InstantsWidget4x4()
            )
            providers.forEach { widget ->
                runCatching { widget.update(appContext, glanceId) }
            }
        }
    }

    fun updateWidgetsForNote(context: Context, noteId: String) {
        val appContext = context.applicationContext
        scope.launch {
            val db = InstantsNotesDatabase.getInstance(appContext)
            val impacted = db.widgetConfigDao().getWidgetsForNote(noteId)
            if (impacted.isEmpty()) return@launch
            impacted.forEach { config ->
                updateWidgetById(appContext, config.appWidgetId)
            }
        }
    }
}
`,
    },
    {
      path: 'app/src/main/java/com/instantsnotes/app/widget/WidgetActions.kt',
      category: 'Widgets Glance',
      language: 'kotlin',
      summary: 'Actions interactives natives : cocher une tâche sans ouvrir l’app, ouvrir l’éditeur ou l’édition rapide.',
      content: `package com.instantsnotes.app.widget

import android.content.Context
import androidx.glance.GlanceId
import androidx.glance.action.ActionParameters
import androidx.glance.appwidget.action.ActionCallback
import com.instantsnotes.app.data.local.InstantsNotesDatabase
import com.instantsnotes.app.data.repository.NotesRepository

object WidgetActionKeys {
    val NOTE_ID = ActionParameters.Key<String>("note_id")
    val ITEM_ID = ActionParameters.Key<String>("item_id")
    val APP_WIDGET_ID = ActionParameters.Key<Int>("app_widget_id")
}

/**
 * Coche ou décoche une tâche directement depuis l'écran d'accueil Android,
 * met à jour Room et resynchronise immédiatement tous les widgets liés à la note.
 */
class ToggleChecklistItemAction : ActionCallback {
    override suspend fun onAction(
        context: Context,
        glanceId: GlanceId,
        parameters: ActionParameters
    ) {
        val noteId = parameters[WidgetActionKeys.NOTE_ID] ?: return
        val itemId = parameters[WidgetActionKeys.ITEM_ID] ?: return
        val repo = NotesRepository(context, InstantsNotesDatabase.getInstance(context))
        repo.toggleChecklistItem(noteId, itemId)
    }
}

class RefreshWidgetAction : ActionCallback {
    override suspend fun onAction(
        context: Context,
        glanceId: GlanceId,
        parameters: ActionParameters
    ) {
        val appWidgetId = parameters[WidgetActionKeys.APP_WIDGET_ID]
        if (appWidgetId != null) {
            WidgetUpdater.updateWidgetById(context, appWidgetId)
        } else {
            WidgetUpdater.updateAllWidgets(context)
        }
    }
}
`,
    },
    {
      path: 'app/src/main/java/com/instantsnotes/app/widget/BaseInstantsWidget.kt',
      category: 'Widgets Glance',
      language: 'kotlin',
      summary: 'Moteur Jetpack Glance partagé qui s’adapte aux 5 formats et aux modes NOTE / LISTE.',
      content: `package com.instantsnotes.app.widget

import android.content.Context
import android.content.Intent
import androidx.compose.runtime.Composable
import androidx.compose.ui.graphics.Color
import androidx.compose.ui.unit.dp
import androidx.compose.ui.unit.sp
import androidx.glance.GlanceId
import androidx.glance.GlanceModifier
import androidx.glance.ImageProvider
import androidx.glance.LocalSize
import androidx.glance.action.actionParametersOf
import androidx.glance.action.clickable
import androidx.glance.appwidget.GlanceAppWidget
import androidx.glance.appwidget.GlanceAppWidgetManager
import androidx.glance.appwidget.action.actionRunCallback
import androidx.glance.appwidget.action.actionStartActivity
import androidx.glance.appwidget.provideContent
import androidx.glance.background
import androidx.glance.layout.Alignment
import androidx.glance.layout.Box
import androidx.glance.layout.Column
import androidx.glance.layout.Row
import androidx.glance.layout.Spacer
import androidx.glance.layout.fillMaxSize
import androidx.glance.layout.fillMaxWidth
import androidx.glance.layout.height
import androidx.glance.layout.padding
import androidx.glance.layout.width
import androidx.glance.text.FontWeight
import androidx.glance.text.Text
import androidx.glance.text.TextDecoration
import androidx.glance.text.TextStyle
import androidx.glance.unit.ColorProvider
import com.instantsnotes.app.MainActivity
import com.instantsnotes.app.data.local.InstantsNotesDatabase
import com.instantsnotes.app.data.local.NoteWithItems
import com.instantsnotes.app.data.local.WidgetConfigEntity
import com.instantsnotes.app.domain.model.ContentMode
import com.instantsnotes.app.domain.model.WidgetFormat
import com.instantsnotes.app.widget.glass.LiquidGlassRenderer

abstract class BaseInstantsWidget(private val defaultFormat: WidgetFormat) : GlanceAppWidget() {

    override val sizeMode = androidx.glance.appwidget.SizeMode.Exact

    override suspend fun provideGlance(context: Context, id: GlanceId) {
        val db = InstantsNotesDatabase.getInstance(context)
        db.seedIfEmpty()

        val appWidgetId = runCatching {
            GlanceAppWidgetManager(context).getAppWidgetId(id)
        }.getOrDefault(-1)

        val config = if (appWidgetId != -1) {
            db.widgetConfigDao().getWidgetConfig(appWidgetId)
        } else null

        val effectiveConfig = config ?: WidgetConfigEntity(
            appWidgetId = appWidgetId,
            name = "Widget \${defaultFormat.label}",
            format = defaultFormat,
            noteId = null,
            contentMode = ContentMode.NOTE
        )

        val noteWithItems = effectiveConfig.noteId?.let { noteId ->
            db.noteDao().getNoteWithItems(noteId)
        } ?: db.noteDao().getNoteWithItems("note-courses")

        provideContent {
            val size = LocalSize.current
            val resolvedFormat = WidgetFormat.fromDp(size.width.value, size.height.value)
            val glass = effectiveConfig.toGlassSettings()
            val bgBitmap = LiquidGlassRenderer.renderWidgetBackground(
                context = context,
                settings = glass,
                widthDp = size.width.value.coerceAtLeast(80f),
                heightDp = size.height.value.coerceAtLeast(80f)
            )
            val textColorInt = LiquidGlassRenderer.parseColorSafe(glass.textColorHex, android.graphics.Color.WHITE)
            val primaryText = ColorProvider(Color(textColorInt))
            val mutedText = ColorProvider(Color(textColorInt).copy(alpha = 0.7f))

            val openAppIntent = Intent(context, MainActivity::class.java).apply {
                flags = Intent.FLAG_ACTIVITY_NEW_TASK or Intent.FLAG_ACTIVITY_CLEAR_TOP
                putExtra("extra_note_id", noteWithItems?.note?.id)
                putExtra("extra_widget_id", appWidgetId)
            }

            val quickEditIntent = Intent(context, QuickEditActivity::class.java).apply {
                flags = Intent.FLAG_ACTIVITY_NEW_TASK
                putExtra("extra_note_id", noteWithItems?.note?.id)
            }

            Box(
                modifier = GlanceModifier
                    .fillMaxSize()
                    .background(ImageProvider(bgBitmap))
                    .padding(14.dp)
                    .clickable(actionStartActivity(openAppIntent)),
                contentAlignment = Alignment.TopStart
            ) {
                WidgetContent(
                    format = resolvedFormat,
                    config = effectiveConfig,
                    noteWithItems = noteWithItems,
                    primaryText = primaryText,
                    mutedText = mutedText,
                    quickEditIntent = quickEditIntent
                )
            }
        }
    }

    @Composable
    private fun WidgetContent(
        format: WidgetFormat,
        config: WidgetConfigEntity,
        noteWithItems: NoteWithItems?,
        primaryText: ColorProvider,
        mutedText: ColorProvider,
        quickEditIntent: Intent
    ) {
        val baseSize = config.textSizeSp.coerceIn(10, 22)
        val title = noteWithItems?.note?.title ?: "Instants Notes"
        val items = noteWithItems?.sortedItems ?: emptyList()
        val remaining = items.count { !it.isDone }

        if (format == WidgetFormat.W1X1) {
            Column(
                modifier = GlanceModifier.fillMaxSize(),
                verticalAlignment = Alignment.Vertical.CenterVertically,
                horizontalAlignment = Alignment.Horizontal.CenterHorizontally
            ) {
                if (config.contentMode == ContentMode.LIST) {
                    Text(
                        text = remaining.toString(),
                        style = TextStyle(color = primaryText, fontSize = (baseSize + 10).sp, fontWeight = FontWeight.Bold)
                    )
                    Text(
                        text = if (remaining <= 1) "tâche" else "tâches",
                        style = TextStyle(color = mutedText, fontSize = 11.sp)
                    )
                } else {
                    Text(
                        text = title.take(16),
                        maxLines = 2,
                        style = TextStyle(color = primaryText, fontSize = baseSize.sp, fontWeight = FontWeight.Medium)
                    )
                }
            }
            return
        }

        val maxItems = when (format) {
            WidgetFormat.W2X1 -> 1
            WidgetFormat.W2X2 -> 3
            WidgetFormat.W4X2 -> 4
            WidgetFormat.W4X4 -> 9
            WidgetFormat.W1X1 -> 0
        }

        Column(modifier = GlanceModifier.fillMaxSize()) {
            Row(
                modifier = GlanceModifier.fillMaxWidth(),
                verticalAlignment = Alignment.Vertical.CenterVertically
            ) {
                Text(
                    text = title,
                    maxLines = 1,
                    modifier = GlanceModifier.defaultWeight(),
                    style = TextStyle(color = primaryText, fontSize = baseSize.sp, fontWeight = FontWeight.Bold)
                )
                if (config.contentMode == ContentMode.LIST) {
                    Text(
                        text = "\$remaining restante\${if (remaining > 1) "s" else ""}",
                        style = TextStyle(color = mutedText, fontSize = 11.sp)
                    )
                } else {
                    Text(
                        text = "Modifier",
                        modifier = GlanceModifier
                            .padding(horizontal = 4.dp)
                            .clickable(actionStartActivity(quickEditIntent)),
                        style = TextStyle(color = mutedText, fontSize = 11.sp)
                    )
                }
            }

            Spacer(modifier = GlanceModifier.height(6.dp))

            if (config.contentMode == ContentMode.NOTE) {
                val maxLines = when (format) {
                    WidgetFormat.W2X1 -> 1
                    WidgetFormat.W2X2 -> 4
                    WidgetFormat.W4X2 -> 4
                    WidgetFormat.W4X4 -> 12
                    WidgetFormat.W1X1 -> 1
                }
                Text(
                    text = noteWithItems?.note?.content?.ifBlank { "Touchez pour écrire votre note…" }
                        ?: "Aucune note associée.",
                    maxLines = maxLines,
                    style = TextStyle(color = mutedText, fontSize = (baseSize - 1).sp)
                )
            } else {
                val shownItems = items.take(maxItems)
                if (shownItems.isEmpty()) {
                    Text(
                        text = "Aucune tâche pour le moment.",
                        style = TextStyle(color = mutedText, fontSize = (baseSize - 1).sp)
                    )
                } else {
                    shownItems.forEach { item ->
                        val noteId = noteWithItems?.note?.id ?: return@forEach
                        Row(
                            modifier = GlanceModifier
                                .fillMaxWidth()
                                .padding(vertical = 3.dp)
                                .clickable(
                                    actionRunCallback<ToggleChecklistItemAction>(
                                        actionParametersOf(
                                            WidgetActionKeys.NOTE_ID to noteId,
                                            WidgetActionKeys.ITEM_ID to item.id
                                        )
                                    )
                                ),
                            verticalAlignment = Alignment.Vertical.CenterVertically
                        ) {
                            Text(
                                text = if (item.isDone) "☑" else "☐",
                                style = TextStyle(color = primaryText, fontSize = baseSize.sp)
                            )
                            Spacer(modifier = GlanceModifier.width(8.dp))
                            Text(
                                text = item.text,
                                maxLines = 1,
                                style = TextStyle(
                                    color = if (item.isDone) mutedText else primaryText,
                                    fontSize = (baseSize - 1).sp,
                                    textDecoration = if (item.isDone) TextDecoration.LineThrough else TextDecoration.None
                                )
                            )
                        }
                    }
                }
            }
        }
    }
}

class InstantsWidget1x1 : BaseInstantsWidget(WidgetFormat.W1X1)
class InstantsWidget2x1 : BaseInstantsWidget(WidgetFormat.W2X1)
class InstantsWidget2x2 : BaseInstantsWidget(WidgetFormat.W2X2)
class InstantsWidget4x2 : BaseInstantsWidget(WidgetFormat.W4X2)
class InstantsWidget4x4 : BaseInstantsWidget(WidgetFormat.W4X4)
`,
    },
    {
      path: 'app/src/main/java/com/instantsnotes/app/widget/WidgetReceivers.kt',
      category: 'Widgets Glance',
      language: 'kotlin',
      summary: 'Les 5 AppWidgetReceivers indépendants (1×1 à 4×4) avec nettoyage Room sur suppression.',
      content: `package com.instantsnotes.app.widget

import android.content.Context
import androidx.glance.appwidget.GlanceAppWidget
import androidx.glance.appwidget.GlanceAppWidgetReceiver
import com.instantsnotes.app.data.local.InstantsNotesDatabase
import kotlinx.coroutines.CoroutineScope
import kotlinx.coroutines.Dispatchers
import kotlinx.coroutines.launch

abstract class BaseInstantsWidgetReceiver : GlanceAppWidgetReceiver() {
    override fun onDeleted(context: Context, appWidgetIds: IntArray) {
        super.onDeleted(context, appWidgetIds)
        val db = InstantsNotesDatabase.getInstance(context)
        CoroutineScope(Dispatchers.IO).launch {
            appWidgetIds.forEach { widgetId ->
                db.widgetConfigDao().deleteWidgetConfig(widgetId)
            }
        }
    }
}

class InstantsWidget1x1Receiver : BaseInstantsWidgetReceiver() {
    override val glanceAppWidget: GlanceAppWidget = InstantsWidget1x1()
}

class InstantsWidget2x1Receiver : BaseInstantsWidgetReceiver() {
    override val glanceAppWidget: GlanceAppWidget = InstantsWidget2x1()
}

class InstantsWidget2x2Receiver : BaseInstantsWidgetReceiver() {
    override val glanceAppWidget: GlanceAppWidget = InstantsWidget2x2()
}

class InstantsWidget4x2Receiver : BaseInstantsWidgetReceiver() {
    override val glanceAppWidget: GlanceAppWidget = InstantsWidget4x2()
}

class InstantsWidget4x4Receiver : BaseInstantsWidgetReceiver() {
    override val glanceAppWidget: GlanceAppWidget = InstantsWidget4x4()
}
`,
    },
    {
      path: 'app/src/main/java/com/instantsnotes/app/widget/BootCompletedReceiver.kt',
      category: 'Widgets Glance',
      language: 'kotlin',
      summary: 'Ré-actualise automatiquement les widgets après le redémarrage du téléphone.',
      content: `package com.instantsnotes.app.widget

import android.content.BroadcastReceiver
import android.content.Context
import android.content.Intent

class BootCompletedReceiver : BroadcastReceiver() {
    override fun onReceive(context: Context, intent: Intent) {
        when (intent.action) {
            Intent.ACTION_BOOT_COMPLETED,
            Intent.ACTION_MY_PACKAGE_REPLACED -> {
                WidgetUpdater.updateAllWidgets(context)
            }
        }
    }
}
`,
    },
    {
      path: 'app/src/main/java/com/instantsnotes/app/widget/WidgetConfigActivity.kt',
      category: 'Widgets Glance',
      language: 'kotlin',
      summary: 'Écran Compose de configuration lancé à l’ajout ou reconfiguration d’un widget.',
      content: `package com.instantsnotes.app.widget

import android.appwidget.AppWidgetManager
import android.content.Intent
import android.os.Bundle
import androidx.activity.ComponentActivity
import androidx.activity.compose.setContent
import androidx.compose.runtime.LaunchedEffect
import androidx.compose.runtime.collectAsState
import androidx.compose.runtime.getValue
import androidx.compose.runtime.mutableStateOf
import androidx.compose.runtime.remember
import androidx.compose.runtime.rememberCoroutineScope
import androidx.compose.runtime.setValue
import com.instantsnotes.app.data.local.InstantsNotesDatabase
import com.instantsnotes.app.data.local.WidgetConfigEntity
import com.instantsnotes.app.data.repository.NotesRepository
import com.instantsnotes.app.domain.model.ContentMode
import com.instantsnotes.app.domain.model.WidgetFormat
import com.instantsnotes.app.ui.screens.CustomizationScreen
import com.instantsnotes.app.ui.theme.InstantsNotesTheme
import kotlinx.coroutines.launch

class WidgetConfigActivity : ComponentActivity() {
    override fun onCreate(savedInstanceState: Bundle?) {
        super.onCreate(savedInstanceState)

        val appWidgetId = intent?.extras?.getInt(
            AppWidgetManager.EXTRA_APPWIDGET_ID,
            AppWidgetManager.INVALID_APPWIDGET_ID
        ) ?: AppWidgetManager.INVALID_APPWIDGET_ID

        setResult(RESULT_CANCELED)
        if (appWidgetId == AppWidgetManager.INVALID_APPWIDGET_ID) {
            finish()
            return
        }

        val repo = NotesRepository(this, InstantsNotesDatabase.getInstance(this))

        setContent {
            val notes by repo.notes.collectAsState(initial = emptyList())
            val scope = rememberCoroutineScope()
            var config by remember {
                mutableStateOf(
                    WidgetConfigEntity(
                        appWidgetId = appWidgetId,
                        name = "Nouveau widget",
                        format = WidgetFormat.W2X2,
                        noteId = null,
                        contentMode = ContentMode.NOTE
                    )
                )
            }

            LaunchedEffect(appWidgetId) {
                repo.ensureSeeded()
                repo.getWidgetConfig(appWidgetId)?.let { existing ->
                    config = existing
                }
            }

            InstantsNotesTheme {
                CustomizationScreen(
                    widgets = listOf(config),
                    notes = notes,
                    selectedWidgetId = appWidgetId,
                    onSelectWidget = {},
                    onSaveWidgetConfig = { updated ->
                        scope.launch {
                            repo.saveWidgetConfig(updated)
                            val resultValue = Intent().putExtra(
                                AppWidgetManager.EXTRA_APPWIDGET_ID,
                                appWidgetId
                            )
                            setResult(RESULT_OK, resultValue)
                            finish()
                        }
                    }
                )
            }
        }
    }
}
`,
    },
    {
      path: 'app/src/main/java/com/instantsnotes/app/widget/QuickEditActivity.kt',
      category: 'Widgets Glance',
      language: 'kotlin',
      summary: 'Mini-fenêtre flottante d’édition rapide déclenchée directement depuis le widget.',
      content: `package com.instantsnotes.app.widget

import android.os.Bundle
import androidx.activity.ComponentActivity
import androidx.activity.compose.setContent
import androidx.compose.foundation.layout.Arrangement
import androidx.compose.foundation.layout.Column
import androidx.compose.foundation.layout.Row
import androidx.compose.foundation.layout.fillMaxWidth
import androidx.compose.foundation.layout.padding
import androidx.compose.foundation.shape.RoundedCornerShape
import androidx.compose.material3.Button
import androidx.compose.material3.MaterialTheme
import androidx.compose.material3.OutlinedTextField
import androidx.compose.material3.Surface
import androidx.compose.material3.Text
import androidx.compose.material3.TextButton
import androidx.compose.runtime.LaunchedEffect
import androidx.compose.runtime.getValue
import androidx.compose.runtime.mutableStateOf
import androidx.compose.runtime.remember
import androidx.compose.runtime.rememberCoroutineScope
import androidx.compose.runtime.setValue
import androidx.compose.ui.Modifier
import androidx.compose.ui.unit.dp
import com.instantsnotes.app.data.local.InstantsNotesDatabase
import com.instantsnotes.app.data.local.NoteEntity
import com.instantsnotes.app.data.repository.NotesRepository
import com.instantsnotes.app.ui.theme.InstantsNotesTheme
import kotlinx.coroutines.launch

class QuickEditActivity : ComponentActivity() {
    override fun onCreate(savedInstanceState: Bundle?) {
        super.onCreate(savedInstanceState)
        val noteId = intent.getStringExtra("extra_note_id") ?: run {
            finish()
            return
        }
        val repo = NotesRepository(this, InstantsNotesDatabase.getInstance(this))

        setContent {
            val scope = rememberCoroutineScope()
            var loaded by remember { mutableStateOf<NoteEntity?>(null) }
            var content by remember { mutableStateOf("") }

            LaunchedEffect(noteId) {
                repo.getNoteWithItems(noteId)?.note?.let {
                    loaded = it
                    content = it.content
                }
            }

            InstantsNotesTheme {
                Surface(
                    shape = RoundedCornerShape(24.dp),
                    tonalElevation = 6.dp,
                    modifier = Modifier.padding(20.dp)
                ) {
                    Column(
                        modifier = Modifier.padding(20.dp),
                        verticalArrangement = Arrangement.spacedBy(12.dp)
                    ) {
                        Text(
                            text = loaded?.title ?: "Édition rapide",
                            style = MaterialTheme.typography.titleMedium
                        )
                        OutlinedTextField(
                            value = content,
                            onValueChange = { content = it },
                            modifier = Modifier.fillMaxWidth(),
                            minLines = 3,
                            maxLines = 8,
                            label = { Text("Contenu de la note") }
                        )
                        Row(
                            modifier = Modifier.fillMaxWidth(),
                            horizontalArrangement = Arrangement.End
                        ) {
                            TextButton(onClick = { finish() }) {
                                Text("Annuler")
                            }
                            Button(onClick = {
                                val target = loaded ?: return@Button
                                scope.launch {
                                    repo.saveNote(target.copy(content = content))
                                    finish()
                                }
                            }) {
                                Text("Enregistrer")
                            }
                        }
                    }
                }
            }
        }
    }
}
`,
    },
  ];
}
