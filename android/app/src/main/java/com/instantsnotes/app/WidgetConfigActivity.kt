package com.instantsnotes.app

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
import com.instantsnotes.app.data.ConfigStore
import com.instantsnotes.app.data.NotesRepository
import com.instantsnotes.app.data.WidgetConfigEntity
import com.instantsnotes.app.model.ContentMode
import com.instantsnotes.app.model.WidgetConfig
import com.instantsnotes.app.model.WidgetFormat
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

        val repo = NotesRepository(this)

        setContent {
            val notes by repo.notes.collectAsState(initial = emptyList())
            val scope = rememberCoroutineScope()
            var config by remember {
                mutableStateOf(
                    WidgetConfigEntity.fromModel(
                        WidgetConfig(
                            id = appWidgetId,
                            name = "Widget Liquid Glass",
                            format = WidgetFormat.W2X2,
                            contentMode = ContentMode.NOTE
                        )
                    )
                )
            }

            LaunchedEffect(appWidgetId) {
                repo.ensureSeeded()
                val saved = repo.getWidgetConfig(appWidgetId)
                if (saved != null) {
                    config = saved
                } else {
                    val defaultGlass = ConfigStore.loadDefaultGlass(this@WidgetConfigActivity)
                    val firstNote = repo.getAllNotesSnapshot().firstOrNull()?.note
                    config = WidgetConfigEntity.fromModel(
                        WidgetConfig(
                            id = appWidgetId,
                            name = firstNote?.title ?: "Widget Liquid Glass",
                            format = WidgetFormat.W2X2,
                            noteId = firstNote?.id,
                            contentMode = firstNote?.mode ?: ContentMode.NOTE,
                            glass = defaultGlass
                        )
                    )
                }
            }

            InstantsNotesTheme {
                WidgetCustomizerScreen(
                    widgets = listOf(config),
                    notes = notes,
                    selectedWidgetId = appWidgetId,
                    onSelectWidget = {},
                    onSaveWidgetConfig = { updated ->
                        scope.launch {
                            repo.saveWidgetConfig(updated)
                            val result = Intent().putExtra(
                                AppWidgetManager.EXTRA_APPWIDGET_ID,
                                appWidgetId
                            )
                            setResult(RESULT_OK, result)
                            finish()
                        }
                    },
                    onImportJson = null
                )
            }
        }
    }
}
