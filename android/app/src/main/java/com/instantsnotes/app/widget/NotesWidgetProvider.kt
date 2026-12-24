package com.instantsnotes.app.widget

import android.app.PendingIntent
import android.appwidget.AppWidgetManager
import android.appwidget.AppWidgetProvider
import android.content.ComponentName
import android.content.Context
import android.content.Intent
import android.graphics.Bitmap
import android.graphics.Canvas
import android.graphics.Color
import android.graphics.Paint
import android.os.Bundle
import android.util.TypedValue
import android.view.View
import android.widget.RemoteViews
import androidx.core.graphics.ColorUtils
import com.instantsnotes.app.QuickNoteActivity
import com.instantsnotes.app.R
import com.instantsnotes.app.data.ConfigStore
import com.instantsnotes.app.data.NoteDatabase
import com.instantsnotes.app.data.NotesRepository
import com.instantsnotes.app.data.WidgetConfigEntity
import com.instantsnotes.app.model.ContentMode
import com.instantsnotes.app.model.WidgetFormat
import com.instantsnotes.app.ui.decodeDrawingBitmap
import kotlinx.coroutines.CoroutineScope
import kotlinx.coroutines.Dispatchers
import kotlinx.coroutines.SupervisorJob
import kotlinx.coroutines.delay
import kotlinx.coroutines.launch
import java.util.concurrent.ConcurrentHashMap

/**
 * Même architecture directe AppWidgetProvider + RemoteViews que CalendarWidgetProvider.kt
 * dans Somnambule17/Instants : fiable sur tous les lanceurs Android, sans surcouche Glance.
 */
object NotesWidgetActions {
    const val ACTION_TOGGLE_TASK = "com.instantsnotes.app.ACTION_TOGGLE_TASK"
    const val ACTION_PREV_NOTE = "com.instantsnotes.app.ACTION_PREV_NOTE"
    const val ACTION_NEXT_NOTE = "com.instantsnotes.app.ACTION_NEXT_NOTE"
    const val ACTION_REFRESH = "com.instantsnotes.app.ACTION_REFRESH"
    const val EXTRA_NOTE_ID = "extra_note_id"
    const val EXTRA_ITEM_ID = "extra_item_id"
    const val EXTRA_WIDGET_ID = "extra_widget_id"
}

object NotesWidgetUpdater {
    private val scope = CoroutineScope(SupervisorJob() + Dispatchers.IO)
    private const val NAV_HIDE_DELAY_MS = 1000L
    private val navVisibleUntil = ConcurrentHashMap<Int, Long>()

    private val providerClasses = listOf(
        NotesWidget1x1Provider::class.java,
        NotesWidget2x1Provider::class.java,
        NotesWidget2x2Provider::class.java,
        NotesWidget4x2Provider::class.java,
        NotesWidget4x4Provider::class.java
    )

    fun revealNavTemporarily(context: Context, appWidgetId: Int, fallbackFormat: WidgetFormat) {
        val appContext = context.applicationContext
        val deadline = System.currentTimeMillis() + NAV_HIDE_DELAY_MS
        navVisibleUntil[appWidgetId] = deadline
        scope.launch {
            delay(NAV_HIDE_DELAY_MS + 60L)
            val currentDeadline = navVisibleUntil[appWidgetId] ?: 0L
            if (System.currentTimeMillis() >= currentDeadline) {
                navVisibleUntil.remove(appWidgetId)
                val manager = AppWidgetManager.getInstance(appContext)
                renderWidgetBlocking(appContext, manager, appWidgetId, fallbackFormat)
            }
        }
    }

    fun isNavVisible(appWidgetId: Int): Boolean {
        val until = navVisibleUntil[appWidgetId] ?: return false
        return System.currentTimeMillis() < until
    }

    fun updateAll(context: Context) {
        val appContext = context.applicationContext
        val manager = AppWidgetManager.getInstance(appContext)
        scope.launch {
            providerClasses.forEach { clazz ->
                val ids = manager.getAppWidgetIds(ComponentName(appContext, clazz))
                ids.forEach { id ->
                    renderWidgetBlocking(appContext, manager, id, defaultFormatFor(clazz))
                }
            }
        }
    }

    fun updateWidget(context: Context, appWidgetId: Int) {
        val appContext = context.applicationContext
        val manager = AppWidgetManager.getInstance(appContext)
        val info = manager.getAppWidgetInfo(appWidgetId) ?: return
        val format = when {
            info.provider.className.contains("1x1") -> WidgetFormat.W1X1
            info.provider.className.contains("2x1") -> WidgetFormat.W2X1
            info.provider.className.contains("4x2") -> WidgetFormat.W4X2
            info.provider.className.contains("4x4") -> WidgetFormat.W4X4
            else -> WidgetFormat.W2X2
        }
        scope.launch {
            renderWidgetBlocking(appContext, manager, appWidgetId, format)
        }
    }

    fun updateForNote(context: Context, noteId: String) {
        val appContext = context.applicationContext
        scope.launch {
            val db = NoteDatabase.getInstance(appContext)
            db.widgetConfigDao().getWidgetsForNote(noteId).forEach { cfg ->
                updateWidget(appContext, cfg.appWidgetId)
            }
        }
    }

    private fun defaultFormatFor(clazz: Class<out AppWidgetProvider>): WidgetFormat = when (clazz) {
        NotesWidget1x1Provider::class.java -> WidgetFormat.W1X1
        NotesWidget2x1Provider::class.java -> WidgetFormat.W2X1
        NotesWidget4x2Provider::class.java -> WidgetFormat.W4X2
        NotesWidget4x4Provider::class.java -> WidgetFormat.W4X4
        else -> WidgetFormat.W2X2
    }

    private fun renderEmptyPlusBitmap(color: Int, sizePx: Int, fillCircle: Boolean = true): Bitmap {
        val safeSize = sizePx.coerceIn(64, 240)
        val bitmap = Bitmap.createBitmap(safeSize, safeSize, Bitmap.Config.ARGB_8888)
        val canvas = Canvas(bitmap)
        val cx = safeSize / 2f
        val cy = safeSize / 2f
        val strokeWidth = (safeSize * 0.055f).coerceAtLeast(3f)
        val radius = (safeSize / 2f) - strokeWidth

        if (fillCircle) {
            val fillPaint = Paint(Paint.ANTI_ALIAS_FLAG).apply {
                style = Paint.Style.FILL
                this.color = ColorUtils.setAlphaComponent(color, 26)
            }
            canvas.drawCircle(cx, cy, radius, fillPaint)
        }

        val ringPaint = Paint(Paint.ANTI_ALIAS_FLAG).apply {
            style = Paint.Style.STROKE
            this.strokeWidth = strokeWidth
            this.color = ColorUtils.setAlphaComponent(color, 185)
        }
        canvas.drawCircle(cx, cy, radius, ringPaint)

        val plusPaint = Paint(Paint.ANTI_ALIAS_FLAG).apply {
            style = Paint.Style.STROKE
            this.strokeWidth = (safeSize * 0.07f).coerceAtLeast(4f)
            strokeCap = Paint.Cap.ROUND
            this.color = ColorUtils.setAlphaComponent(color, 235)
        }
        val arm = radius * 0.46f
        canvas.drawLine(cx - arm, cy, cx + arm, cy, plusPaint)
        canvas.drawLine(cx, cy - arm, cx, cy + arm, plusPaint)
        return bitmap
    }

    internal suspend fun renderWidgetBlocking(
        context: Context,
        appWidgetManager: AppWidgetManager,
        appWidgetId: Int,
        fallbackFormat: WidgetFormat
    ) {
        val db = NoteDatabase.getInstance(context)
        db.seedIfEmpty()

        val saved = db.widgetConfigDao().getWidgetConfig(appWidgetId)
        val defaultGlass = ConfigStore.loadDefaultGlass(context)
        val configEntity = saved ?: WidgetConfigEntity.fromModel(
            com.instantsnotes.app.model.WidgetConfig(
                id = appWidgetId,
                name = "Widget ${fallbackFormat.label}",
                format = fallbackFormat,
                noteId = db.noteDao().getAllNotesSnapshot().firstOrNull()?.note?.id,
                contentMode = db.noteDao().getAllNotesSnapshot().firstOrNull()?.note?.mode
                    ?: ContentMode.NOTE,
                glass = defaultGlass
            )
        )

        val options = appWidgetManager.getAppWidgetOptions(appWidgetId)
        val minW = options.getInt(AppWidgetManager.OPTION_APPWIDGET_MIN_WIDTH, 160).coerceAtLeast(60)
        val minH = options.getInt(AppWidgetManager.OPTION_APPWIDGET_MIN_HEIGHT, 120).coerceAtLeast(60)
        val resolvedFormat = WidgetFormat.fromDp(minW.toFloat(), minH.toFloat())
        val density = context.resources.displayMetrics.density

        val glass = configEntity.toModel().glass
        val bgBitmap = GlassWidgetRenderer.renderBackground(
            context = context,
            glass = glass,
            widthPx = (minW * density).toInt().coerceIn(140, 1200),
            heightPx = (minH * density).toInt().coerceIn(120, 1200),
            renderDensity = density
        )

        val allNotes = db.noteDao().getAllNotesSnapshot()
        val currentIdx = configEntity.noteId?.let { id ->
            allNotes.indexOfFirst { it.note.id == id }
        }?.takeIf { it >= 0 } ?: 0
        val noteWithItems = allNotes.getOrNull(currentIdx)
        val hasMultipleNotes = allNotes.size > 1
        val showNav = hasMultipleNotes && isNavVisible(appWidgetId)
        val indexLabel = "${currentIdx + 1} / ${allNotes.size}"

        val views = RemoteViews(context.packageName, R.layout.widget_note)
        views.setImageViewBitmap(R.id.widget_bg_image, bgBitmap)

        val primaryColor = GlassWidgetRenderer.parseHexColor(glass.textColorHex, Color.WHITE)
        val mutedColor = ColorUtils.setAlphaComponent(primaryColor, 185)
        val titleSize = glass.textSizeSp.coerceIn(10, 22).toFloat()
        val bodySize = (titleSize - 1f).coerceAtLeast(10f)

        val items = noteWithItems?.sortedItems ?: emptyList()
        val remaining = items.count { !it.isDone }
        val notePreview = noteWithItems?.note?.content
            ?.lineSequence()
            ?.map { it.trim() }
            ?.firstOrNull { it.isNotEmpty() }
            ?.take(14)
            ?: "Note"

        // Clic global sur le widget ou icône ⤢ : ouvre la grande popup lisible d'édition
        val openPopupIntent = Intent(context, QuickNoteActivity::class.java).apply {
            flags = Intent.FLAG_ACTIVITY_NEW_TASK or Intent.FLAG_ACTIVITY_CLEAR_TOP
            putExtra(NotesWidgetActions.EXTRA_NOTE_ID, noteWithItems?.note?.id)
            putExtra(NotesWidgetActions.EXTRA_WIDGET_ID, appWidgetId)
        }
        val openPopupPending = PendingIntent.getActivity(
            context,
            appWidgetId * 100 + 1,
            openPopupIntent,
            PendingIntent.FLAG_UPDATE_CURRENT or PendingIntent.FLAG_IMMUTABLE
        )
        views.setOnClickPendingIntent(R.id.widget_root, openPopupPending)
        views.setOnClickPendingIntent(R.id.widget_action_edit, openPopupPending)

        // Broadcasts ‹ / › pour changer de note gauche/droite sans ouvrir l'app
        val prevIntent = Intent(context, NotesWidgetProviderRelay.receiverFor(fallbackFormat)).apply {
            action = NotesWidgetActions.ACTION_PREV_NOTE
            putExtra(NotesWidgetActions.EXTRA_WIDGET_ID, appWidgetId)
        }
        val prevPending = PendingIntent.getBroadcast(
            context,
            appWidgetId * 100 + 3,
            prevIntent,
            PendingIntent.FLAG_UPDATE_CURRENT or PendingIntent.FLAG_IMMUTABLE
        )
        val nextIntent = Intent(context, NotesWidgetProviderRelay.receiverFor(fallbackFormat)).apply {
            action = NotesWidgetActions.ACTION_NEXT_NOTE
            putExtra(NotesWidgetActions.EXTRA_WIDGET_ID, appWidgetId)
        }
        val nextPending = PendingIntent.getBroadcast(
            context,
            appWidgetId * 100 + 4,
            nextIntent,
            PendingIntent.FLAG_UPDATE_CURRENT or PendingIntent.FLAG_IMMUTABLE
        )

        if (hasMultipleNotes) {
            views.setViewVisibility(R.id.widget_edge_prev, View.VISIBLE)
            views.setViewVisibility(R.id.widget_edge_next, View.VISIBLE)
            views.setOnClickPendingIntent(R.id.widget_edge_prev, prevPending)
            views.setOnClickPendingIntent(R.id.widget_edge_next, nextPending)
        } else {
            views.setViewVisibility(R.id.widget_edge_prev, View.GONE)
            views.setViewVisibility(R.id.widget_edge_next, View.GONE)
        }

        val taskRowIds = listOf(
            R.id.task_row_0, R.id.task_row_1, R.id.task_row_2, R.id.task_row_3,
            R.id.task_row_4, R.id.task_row_5, R.id.task_row_6, R.id.task_row_7
        )

        // Format 1 × 1 compact centré
        if (resolvedFormat == WidgetFormat.W1X1) {
            views.setViewVisibility(R.id.widget_full_container, View.GONE)
            views.setViewVisibility(R.id.widget_compact_container, View.VISIBLE)

            val effectiveMode = noteWithItems?.note?.mode ?: configEntity.contentMode
            val drawingBitmap = if (effectiveMode == ContentMode.DRAWING) {
                decodeDrawingBitmap(noteWithItems?.note?.drawingBase64)
            } else {
                null
            }
            val isNoteEmpty = effectiveMode == ContentMode.NOTE &&
                noteWithItems?.note?.content.isNullOrBlank()
            val isListEmpty = effectiveMode == ContentMode.LIST && items.isEmpty()
            val isDrawingEmpty = effectiveMode == ContentMode.DRAWING && drawingBitmap == null

            if (effectiveMode == ContentMode.DRAWING && drawingBitmap != null) {
                views.setViewVisibility(R.id.widget_compact_drawing, View.VISIBLE)
                views.setViewVisibility(R.id.widget_compact_plus, View.GONE)
                views.setImageViewBitmap(R.id.widget_compact_drawing, drawingBitmap)
                views.setViewVisibility(R.id.widget_compact_primary, View.GONE)
                views.setViewVisibility(R.id.widget_compact_secondary, View.GONE)
            } else if (isNoteEmpty || isListEmpty || isDrawingEmpty) {
                views.setViewVisibility(R.id.widget_compact_drawing, View.GONE)
                views.setViewVisibility(R.id.widget_compact_primary, View.GONE)
                views.setViewVisibility(R.id.widget_compact_secondary, View.GONE)
                views.setViewVisibility(R.id.widget_compact_plus, View.VISIBLE)
                val plusBmp = renderEmptyPlusBitmap(primaryColor, (48 * density).toInt(), !glass.fullTransparent)
                views.setImageViewBitmap(R.id.widget_compact_plus, plusBmp)
            } else {
                views.setViewVisibility(R.id.widget_compact_drawing, View.GONE)
                views.setViewVisibility(R.id.widget_compact_plus, View.GONE)
                views.setViewVisibility(R.id.widget_compact_primary, View.VISIBLE)
                views.setViewVisibility(R.id.widget_compact_secondary, View.VISIBLE)
                if (effectiveMode == ContentMode.LIST) {
                    views.setTextViewText(R.id.widget_compact_primary, remaining.toString())
                    views.setTextViewText(
                        R.id.widget_compact_secondary,
                        if (remaining <= 1) "tâche" else "tâches"
                    )
                } else {
                    views.setTextViewText(R.id.widget_compact_primary, notePreview)
                    views.setTextViewText(R.id.widget_compact_secondary, "Note")
                }
                views.setTextColor(R.id.widget_compact_primary, primaryColor)
                views.setTextColor(R.id.widget_compact_secondary, mutedColor)
                views.setTextViewTextSize(
                    R.id.widget_compact_primary,
                    TypedValue.COMPLEX_UNIT_SP,
                    if (effectiveMode == ContentMode.LIST) titleSize + 8f else titleSize
                )
            }

            if (showNav) {
                views.setViewVisibility(R.id.widget_compact_nav_row, View.VISIBLE)
                views.setTextViewText(R.id.widget_compact_index, "${currentIdx + 1}/${allNotes.size}")
                views.setTextColor(R.id.widget_compact_index, mutedColor)
                views.setTextColor(R.id.widget_compact_prev, primaryColor)
                views.setTextColor(R.id.widget_compact_next, primaryColor)
                views.setOnClickPendingIntent(R.id.widget_compact_prev, prevPending)
                views.setOnClickPendingIntent(R.id.widget_compact_next, nextPending)
            } else {
                views.setViewVisibility(R.id.widget_compact_nav_row, View.GONE)
            }

            appWidgetManager.updateAppWidget(appWidgetId, views)
            return
        }

        views.setViewVisibility(R.id.widget_compact_container, View.GONE)
        views.setViewVisibility(R.id.widget_full_container, View.VISIBLE)
        views.setViewVisibility(R.id.widget_header_row, View.VISIBLE)
        views.setTextViewText(R.id.widget_title, "")
        views.setViewVisibility(R.id.widget_title, View.INVISIBLE)
        views.setTextColor(R.id.widget_counter, mutedColor)
        views.setTextColor(R.id.widget_action_edit, mutedColor)

        if (showNav) {
            views.setViewVisibility(R.id.widget_nav_row, View.VISIBLE)
            views.setTextViewText(R.id.widget_nav_index, indexLabel)
            views.setTextColor(R.id.widget_nav_index, mutedColor)
            views.setTextColor(R.id.widget_nav_prev, primaryColor)
            views.setTextColor(R.id.widget_nav_next, primaryColor)
            views.setOnClickPendingIntent(R.id.widget_nav_prev, prevPending)
            views.setOnClickPendingIntent(R.id.widget_nav_next, nextPending)
        } else {
            views.setViewVisibility(R.id.widget_nav_row, View.GONE)
        }

        val activeMode = noteWithItems?.note?.mode ?: configEntity.contentMode
        val emptyPlusDp = if (resolvedFormat == WidgetFormat.W2X1) 42 else 62
        if (activeMode == ContentMode.DRAWING) {
            views.setViewVisibility(R.id.widget_tasks_container, View.GONE)
            views.setViewVisibility(R.id.widget_counter, View.GONE)
            val drawingBitmap = decodeDrawingBitmap(noteWithItems?.note?.drawingBase64)
            if (drawingBitmap != null) {
                views.setViewVisibility(R.id.widget_body_note, View.GONE)
                views.setViewVisibility(R.id.widget_empty_plus, View.GONE)
                views.setViewVisibility(R.id.widget_drawing_image, View.VISIBLE)
                views.setImageViewBitmap(R.id.widget_drawing_image, drawingBitmap)
            } else {
                views.setViewVisibility(R.id.widget_drawing_image, View.GONE)
                views.setViewVisibility(R.id.widget_body_note, View.GONE)
                views.setViewVisibility(R.id.widget_empty_plus, View.VISIBLE)
                views.setImageViewBitmap(
                    R.id.widget_empty_plus,
                    renderEmptyPlusBitmap(primaryColor, (emptyPlusDp * density).toInt(), !glass.fullTransparent)
                )
            }
        } else if (activeMode == ContentMode.NOTE) {
            views.setViewVisibility(R.id.widget_drawing_image, View.GONE)
            views.setViewVisibility(R.id.widget_tasks_container, View.GONE)
            views.setViewVisibility(R.id.widget_counter, View.GONE)
            val text = noteWithItems?.note?.content?.trim().orEmpty()
            if (text.isEmpty()) {
                views.setViewVisibility(R.id.widget_body_note, View.GONE)
                views.setViewVisibility(R.id.widget_empty_plus, View.VISIBLE)
                views.setImageViewBitmap(
                    R.id.widget_empty_plus,
                    renderEmptyPlusBitmap(primaryColor, (emptyPlusDp * density).toInt(), !glass.fullTransparent)
                )
            } else {
                views.setViewVisibility(R.id.widget_empty_plus, View.GONE)
                views.setViewVisibility(R.id.widget_body_note, View.VISIBLE)
                views.setTextViewText(R.id.widget_body_note, text)
                views.setTextColor(R.id.widget_body_note, mutedColor)
                views.setTextViewTextSize(R.id.widget_body_note, TypedValue.COMPLEX_UNIT_SP, bodySize)
                val maxLines = when (resolvedFormat) {
                    WidgetFormat.W2X1 -> 1
                    WidgetFormat.W2X2 -> 4
                    WidgetFormat.W4X2 -> 4
                    else -> 12
                }
                views.setInt(R.id.widget_body_note, "setMaxLines", maxLines)
            }
        } else {
            views.setViewVisibility(R.id.widget_drawing_image, View.GONE)
            views.setViewVisibility(R.id.widget_body_note, View.GONE)
            if (items.isEmpty()) {
                views.setViewVisibility(R.id.widget_tasks_container, View.GONE)
                views.setViewVisibility(R.id.widget_counter, View.GONE)
                views.setViewVisibility(R.id.widget_empty_plus, View.VISIBLE)
                views.setImageViewBitmap(
                    R.id.widget_empty_plus,
                    renderEmptyPlusBitmap(primaryColor, (emptyPlusDp * density).toInt(), !glass.fullTransparent)
                )
            } else {
                views.setViewVisibility(R.id.widget_empty_plus, View.GONE)
                views.setViewVisibility(R.id.widget_tasks_container, View.VISIBLE)
                views.setViewVisibility(R.id.widget_counter, View.VISIBLE)
                views.setTextViewText(
                    R.id.widget_counter,
                    if (remaining == 0) "Tout fait" else "$remaining rest."
                )
            }

            val maxTasks = when (resolvedFormat) {
                WidgetFormat.W2X1 -> 1
                WidgetFormat.W2X2 -> 3
                WidgetFormat.W4X2 -> 4
                else -> 8
            }

            taskRowIds.forEachIndexed { index, rowId ->
                val item = items.getOrNull(index)
                if (item != null && index < maxTasks && noteWithItems != null) {
                    views.setViewVisibility(rowId, View.VISIBLE)
                    val label = if (item.isDone) "☑  ${item.text}" else "☐  ${item.text}"
                    val spannable = android.text.SpannableString(label)
                    if (item.isDone) {
                        spannable.setSpan(
                            android.text.style.StrikethroughSpan(),
                            0,
                            label.length,
                            android.text.Spanned.SPAN_EXCLUSIVE_EXCLUSIVE
                        )
                    }
                    views.setTextViewText(rowId, spannable)
                    views.setTextColor(rowId, if (item.isDone) mutedColor else primaryColor)
                    views.setTextViewTextSize(rowId, TypedValue.COMPLEX_UNIT_SP, bodySize)

                    val toggleIntent = Intent(context, NotesWidgetProviderRelay.receiverFor(fallbackFormat)).apply {
                        action = NotesWidgetActions.ACTION_TOGGLE_TASK
                        putExtra(NotesWidgetActions.EXTRA_NOTE_ID, noteWithItems.note.id)
                        putExtra(NotesWidgetActions.EXTRA_ITEM_ID, item.id)
                        putExtra(NotesWidgetActions.EXTRA_WIDGET_ID, appWidgetId)
                    }
                    val togglePending = PendingIntent.getBroadcast(
                        context,
                        appWidgetId * 100 + 20 + index,
                        toggleIntent,
                        PendingIntent.FLAG_UPDATE_CURRENT or PendingIntent.FLAG_IMMUTABLE
                    )
                    views.setOnClickPendingIntent(rowId, togglePending)
                } else {
                    views.setViewVisibility(rowId, View.GONE)
                }
            }
        }

        appWidgetManager.updateAppWidget(appWidgetId, views)
    }
}

private object NotesWidgetProviderRelay {
    fun receiverFor(format: WidgetFormat): Class<out AppWidgetProvider> = when (format) {
        WidgetFormat.W1X1 -> NotesWidget1x1Provider::class.java
        WidgetFormat.W2X1 -> NotesWidget2x1Provider::class.java
        WidgetFormat.W2X2 -> NotesWidget2x2Provider::class.java
        WidgetFormat.W4X2 -> NotesWidget4x2Provider::class.java
        WidgetFormat.W4X4 -> NotesWidget4x4Provider::class.java
    }
}

abstract class BaseNotesWidgetProvider(private val format: WidgetFormat) : AppWidgetProvider() {

    override fun onUpdate(
        context: Context,
        appWidgetManager: AppWidgetManager,
        appWidgetIds: IntArray
    ) {
        val pending = goAsync()
        CoroutineScope(SupervisorJob() + Dispatchers.IO).launch {
            try {
                appWidgetIds.forEach { id ->
                    NotesWidgetUpdater.renderWidgetBlocking(context, appWidgetManager, id, format)
                }
            } finally {
                pending.finish()
            }
        }
    }

    override fun onAppWidgetOptionsChanged(
        context: Context,
        appWidgetManager: AppWidgetManager,
        appWidgetId: Int,
        newOptions: Bundle
    ) {
        val pending = goAsync()
        CoroutineScope(SupervisorJob() + Dispatchers.IO).launch {
            try {
                NotesWidgetUpdater.renderWidgetBlocking(context, appWidgetManager, appWidgetId, format)
            } finally {
                pending.finish()
            }
        }
    }

    override fun onDeleted(context: Context, appWidgetIds: IntArray) {
        val pending = goAsync()
        CoroutineScope(SupervisorJob() + Dispatchers.IO).launch {
            try {
                val repo = NotesRepository(context)
                appWidgetIds.forEach { repo.deleteWidgetConfig(it) }
            } finally {
                pending.finish()
            }
        }
    }

    override fun onReceive(context: Context, intent: Intent) {
        super.onReceive(context, intent)
        when (intent.action) {
            NotesWidgetActions.ACTION_TOGGLE_TASK -> {
                val noteId = intent.getStringExtra(NotesWidgetActions.EXTRA_NOTE_ID) ?: return
                val itemId = intent.getStringExtra(NotesWidgetActions.EXTRA_ITEM_ID) ?: return
                val widgetId = intent.getIntExtra(NotesWidgetActions.EXTRA_WIDGET_ID, -1)
                val pending = goAsync()
                CoroutineScope(SupervisorJob() + Dispatchers.IO).launch {
                    try {
                        if (widgetId != -1) {
                            NotesWidgetUpdater.revealNavTemporarily(context, widgetId, format)
                        }
                        val repo = NotesRepository(context)
                        repo.toggleChecklistItem(noteId, itemId)
                    } finally {
                        pending.finish()
                    }
                }
            }
            NotesWidgetActions.ACTION_PREV_NOTE,
            NotesWidgetActions.ACTION_NEXT_NOTE -> {
                val widgetId = intent.getIntExtra(NotesWidgetActions.EXTRA_WIDGET_ID, -1)
                if (widgetId == -1) return
                val delta = if (intent.action == NotesWidgetActions.ACTION_NEXT_NOTE) 1 else -1
                val pending = goAsync()
                CoroutineScope(SupervisorJob() + Dispatchers.IO).launch {
                    try {
                        NotesWidgetUpdater.revealNavTemporarily(context, widgetId, format)
                        val repo = NotesRepository(context)
                        repo.cycleWidgetNote(widgetId, format, delta)
                        val manager = AppWidgetManager.getInstance(context)
                        NotesWidgetUpdater.renderWidgetBlocking(context, manager, widgetId, format)
                    } finally {
                        pending.finish()
                    }
                }
            }
            NotesWidgetActions.ACTION_REFRESH -> {
                NotesWidgetUpdater.updateAll(context)
            }
        }
    }
}

class NotesWidget1x1Provider : BaseNotesWidgetProvider(WidgetFormat.W1X1)
class NotesWidget2x1Provider : BaseNotesWidgetProvider(WidgetFormat.W2X1)
class NotesWidget2x2Provider : BaseNotesWidgetProvider(WidgetFormat.W2X2)
class NotesWidget4x2Provider : BaseNotesWidgetProvider(WidgetFormat.W4X2)
class NotesWidget4x4Provider : BaseNotesWidgetProvider(WidgetFormat.W4X4)
