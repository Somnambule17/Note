package com.instantsnotes.app

import android.os.Bundle
import androidx.activity.ComponentActivity
import androidx.activity.compose.setContent
import androidx.compose.foundation.background
import androidx.compose.foundation.clickable
import androidx.compose.foundation.horizontalScroll
import androidx.compose.foundation.interaction.MutableInteractionSource
import androidx.compose.foundation.layout.Arrangement
import androidx.compose.foundation.layout.Box
import androidx.compose.foundation.layout.Column
import androidx.compose.foundation.layout.Row
import androidx.compose.foundation.layout.Spacer
import androidx.compose.foundation.layout.fillMaxHeight
import androidx.compose.foundation.layout.fillMaxSize
import androidx.compose.foundation.layout.fillMaxWidth
import androidx.compose.foundation.layout.padding
import androidx.compose.foundation.layout.width
import androidx.compose.foundation.lazy.LazyColumn
import androidx.compose.foundation.lazy.items
import androidx.compose.foundation.rememberScrollState
import androidx.compose.foundation.shape.RoundedCornerShape
import androidx.compose.material.icons.Icons
import androidx.compose.material.icons.filled.Close
import androidx.compose.material.icons.filled.Delete
import androidx.compose.material3.AlertDialog
import androidx.compose.material3.Button
import androidx.compose.material3.ButtonDefaults
import androidx.compose.material3.Checkbox
import androidx.compose.material3.FilterChip
import androidx.compose.material3.HorizontalDivider
import androidx.compose.material3.Icon
import androidx.compose.material3.IconButton
import androidx.compose.material3.MaterialTheme
import androidx.compose.material3.OutlinedButton
import androidx.compose.material3.OutlinedTextField
import androidx.compose.material3.Surface
import androidx.compose.material3.Text
import androidx.compose.material3.TextButton
import androidx.compose.material3.darkColorScheme
import androidx.compose.material3.lightColorScheme
import androidx.compose.runtime.LaunchedEffect
import androidx.compose.runtime.getValue
import androidx.compose.runtime.mutableIntStateOf
import androidx.compose.runtime.mutableStateOf
import androidx.compose.runtime.remember
import androidx.compose.runtime.rememberCoroutineScope
import androidx.compose.runtime.setValue
import androidx.compose.ui.Alignment
import androidx.compose.ui.Modifier
import androidx.compose.ui.graphics.Color
import androidx.compose.ui.text.TextStyle
import androidx.compose.ui.text.font.FontWeight
import androidx.compose.ui.text.style.TextDecoration
import androidx.compose.ui.unit.dp
import androidx.compose.ui.unit.sp
import androidx.core.graphics.ColorUtils
import com.instantsnotes.app.data.BackupManager
import com.instantsnotes.app.data.ConfigStore
import com.instantsnotes.app.data.NoteWithItems
import com.instantsnotes.app.data.NotesRepository
import com.instantsnotes.app.model.ContentMode
import com.instantsnotes.app.ui.ColorWheelPaletteRow
import com.instantsnotes.app.ui.DrawingPad
import com.instantsnotes.app.ui.NoteAlarmButton
import com.instantsnotes.app.widget.NotesWidgetActions
import com.instantsnotes.app.widget.NotesWidgetUpdater
import kotlinx.coroutines.launch

/**
 * Grande fenêtre popup lisible ouverte directement au clic sur un widget :
 * - Navigation ‹ / › entre toutes les notes sans quitter la popup.
 * - Édition spacieuse en grand format (texte 16sp) sans champ titre.
 * - Bascule directe entre Texte libre et Liste cochable.
 * - Sauvegarde locale immédiate et synchronisation du widget.
 */
class QuickNoteActivity : ComponentActivity() {
    override fun onCreate(savedInstanceState: Bundle?) {
        super.onCreate(savedInstanceState)
        val initialNoteId = intent.getStringExtra(NotesWidgetActions.EXTRA_NOTE_ID)
        val widgetId = intent.getIntExtra(NotesWidgetActions.EXTRA_WIDGET_ID, -1)
        val repo = NotesRepository(this)

        setContent {
            val scope = rememberCoroutineScope()
            var allNotes by remember { mutableStateOf<List<NoteWithItems>>(emptyList()) }
            var currentIndex by remember { mutableIntStateOf(0) }
            var content by remember { mutableStateOf("") }
            var drawingBase64 by remember { mutableStateOf<String?>(null) }
            var newTask by remember { mutableStateOf("") }
            var popupBgHex by remember { mutableStateOf("#101724") }
            var showBgPicker by remember { mutableStateOf(false) }
            var showDeleteConfirm by remember { mutableStateOf(false) }

            fun applyNote(target: NoteWithItems?) {
                if (target != null) {
                    content = target.note.content
                    drawingBase64 = target.note.drawingBase64
                }
            }

            suspend fun reload(keepNoteId: String? = null) {
                repo.ensureSeeded()
                var list = repo.getAllNotesSnapshot()
                if (list.isEmpty()) {
                    val existingWidget = if (widgetId != -1) repo.getWidgetConfig(widgetId) else null
                    val created = repo.createNote(
                        title = "",
                        content = "",
                        mode = existingWidget?.contentMode ?: ContentMode.NOTE
                    )
                    if (existingWidget != null) {
                        repo.saveWidgetConfig(existingWidget.copy(noteId = created.id))
                    }
                    list = repo.getAllNotesSnapshot()
                }
                allNotes = list
                if (list.isEmpty()) return
                val lookupId = keepNoteId ?: initialNoteId
                val idx = lookupId?.let { id ->
                    list.indexOfFirst { it.note.id == id }
                }?.takeIf { it >= 0 } ?: 0
                currentIndex = idx
                applyNote(list[idx])
            }

            suspend fun syncWidgetToNote(note: NoteWithItems) {
                if (widgetId != -1) {
                    val existing = repo.getWidgetConfig(widgetId)
                    val fmt = existing?.format ?: com.instantsnotes.app.model.WidgetFormat.W2X2
                    NotesWidgetUpdater.revealNavTemporarily(this@QuickNoteActivity, widgetId, fmt)
                    if (existing != null) {
                        repo.saveWidgetConfig(
                            existing.copy(
                                noteId = note.note.id,
                                contentMode = note.note.mode
                            )
                        )
                    } else {
                        NotesWidgetUpdater.updateWidget(this@QuickNoteActivity, widgetId)
                    }
                }
            }

            LaunchedEffect(Unit) {
                popupBgHex = ConfigStore.loadPopupBgHex(this@QuickNoteActivity)
                reload()
            }

            val current = allNotes.getOrNull(currentIndex)
            val parsedBgInt = remember(popupBgHex) {
                runCatching { android.graphics.Color.parseColor(popupBgHex) }
                    .getOrDefault(android.graphics.Color.parseColor("#101724"))
            }
            val isLightBg = ColorUtils.calculateLuminance(parsedBgInt) > 0.45
            val surfaceColor = Color(parsedBgInt).copy(alpha = 0.96f)
            val dividerColor = if (isLightBg) Color(0x1F0F172A) else Color(0xFF1F2B3F)

            val popupColors = if (isLightBg) {
                lightColorScheme(
                    primary = Color(0xFF0F5CE0),
                    onPrimary = Color.White,
                    surface = surfaceColor,
                    onSurface = Color(0xFF0F172A),
                    surfaceVariant = Color(0x140F172A),
                    onSurfaceVariant = Color(0xFF475569)
                )
            } else {
                darkColorScheme(
                    primary = Color(0xFF60A5FA),
                    onPrimary = Color(0xFF0B1018),
                    surface = surfaceColor,
                    onSurface = Color(0xFFF1F5F9),
                    surfaceVariant = Color(0xFF1A2436),
                    onSurfaceVariant = Color(0xFF94A3B8)
                )
            }

            MaterialTheme(colorScheme = popupColors) {
                val isDrawing = current?.note?.mode == ContentMode.DRAWING
                Box(
                    modifier = Modifier
                        .fillMaxSize()
                        .background(Color.Transparent)
                        .clickable(
                            indication = null,
                            interactionSource = remember { MutableInteractionSource() }
                        ) { finish() }
                        .padding(
                            horizontal = if (isDrawing) 6.dp else 12.dp,
                            vertical = if (isDrawing) 12.dp else 24.dp
                        ),
                    contentAlignment = Alignment.Center
                ) {
                    Surface(
                        shape = RoundedCornerShape(28.dp),
                        tonalElevation = 10.dp,
                        shadowElevation = 24.dp,
                        color = surfaceColor,
                        modifier = Modifier
                            .fillMaxWidth(if (isDrawing) 0.98f else 0.96f)
                            .fillMaxHeight(if (isDrawing) 0.92f else 0.80f)
                            .clickable(
                                indication = null,
                                interactionSource = remember { MutableInteractionSource() }
                            ) { /* Garde la popup ouverte sur tap intérieur */ }
                    ) {
                        Column(modifier = Modifier.fillMaxSize()) {
                            // Barre supérieure : navigation + suppression / fermeture
                            Column(
                                modifier = Modifier
                                    .fillMaxWidth()
                                    .padding(horizontal = 16.dp, vertical = 10.dp),
                                verticalArrangement = Arrangement.spacedBy(8.dp)
                            ) {
                                Row(
                                    modifier = Modifier.fillMaxWidth(),
                                    verticalAlignment = Alignment.CenterVertically,
                                    horizontalArrangement = Arrangement.SpaceBetween
                                ) {
                                    if (allNotes.size > 1) {
                                        Row(verticalAlignment = Alignment.CenterVertically) {
                                            TextButton(onClick = {
                                                val nextIdx = (currentIndex - 1 + allNotes.size) % allNotes.size
                                                currentIndex = nextIdx
                                                val target = allNotes[nextIdx]
                                                applyNote(target)
                                                scope.launch { syncWidgetToNote(target) }
                                            }) {
                                                Text("‹", fontSize = 22.sp, fontWeight = FontWeight.Bold)
                                            }
                                            Text(
                                                text = "${currentIndex + 1}/${allNotes.size}",
                                                fontSize = 13.sp,
                                                color = MaterialTheme.colorScheme.onSurfaceVariant
                                            )
                                            TextButton(onClick = {
                                                val nextIdx = (currentIndex + 1) % allNotes.size
                                                currentIndex = nextIdx
                                                val target = allNotes[nextIdx]
                                                applyNote(target)
                                                scope.launch { syncWidgetToNote(target) }
                                            }) {
                                                Text("›", fontSize = 22.sp, fontWeight = FontWeight.Bold)
                                            }
                                        }
                                    } else {
                                        Text(
                                            text = "Instants Notes",
                                            style = MaterialTheme.typography.titleMedium
                                        )
                                    }

                                    Row(verticalAlignment = Alignment.CenterVertically) {
                                        if (current != null) {
                                            Button(
                                                onClick = {
                                                    scope.launch {
                                                        repo.saveNote(
                                                            current.note.copy(
                                                                content = content,
                                                                drawingBase64 = drawingBase64
                                                            )
                                                        )
                                                        syncWidgetToNote(current)
                                                        finish()
                                                    }
                                                }
                                            ) {
                                                Text("Enregistrer")
                                            }
                                            Spacer(Modifier.width(4.dp))
                                            IconButton(onClick = { showDeleteConfirm = true }) {
                                                Icon(
                                                    Icons.Default.Delete,
                                                    contentDescription = "Supprimer",
                                                    tint = Color(0xFFEF4444)
                                                )
                                            }
                                        }
                                        IconButton(onClick = { finish() }) {
                                            Icon(Icons.Default.Close, contentDescription = "Fermer")
                                        }
                                    }
                                }

                                Row(
                                    modifier = Modifier
                                        .fillMaxWidth()
                                        .horizontalScroll(rememberScrollState()),
                                    verticalAlignment = Alignment.CenterVertically
                                ) {
                                    if (current != null) {
                                        FilterChip(
                                            selected = current.note.mode == ContentMode.NOTE,
                                            onClick = {
                                                scope.launch {
                                                    repo.saveNote(
                                                        current.note.copy(
                                                            content = content,
                                                            mode = ContentMode.NOTE
                                                        )
                                                    )
                                                    reload(current.note.id)
                                                }
                                            },
                                            label = { Text("Note") }
                                        )
                                        Spacer(Modifier.width(6.dp))
                                        FilterChip(
                                            selected = current.note.mode == ContentMode.LIST,
                                            onClick = {
                                                scope.launch {
                                                    repo.saveNote(
                                                        current.note.copy(
                                                            content = content,
                                                            drawingBase64 = drawingBase64,
                                                            mode = ContentMode.LIST
                                                        )
                                                    )
                                                    reload(current.note.id)
                                                }
                                            },
                                            label = { Text("Liste") }
                                        )
                                        Spacer(Modifier.width(6.dp))
                                        FilterChip(
                                            selected = current.note.mode == ContentMode.DRAWING,
                                            onClick = {
                                                scope.launch {
                                                    repo.saveNote(
                                                        current.note.copy(
                                                            content = content,
                                                            drawingBase64 = drawingBase64,
                                                            mode = ContentMode.DRAWING
                                                        )
                                                    )
                                                    reload(current.note.id)
                                                }
                                            },
                                            label = { Text("Dessin") }
                                        )
                                    }
                                    Spacer(Modifier.width(6.dp))
                                    FilterChip(
                                        selected = showBgPicker,
                                        onClick = { showBgPicker = !showBgPicker },
                                        label = { Text("Fond", fontSize = 11.sp) }
                                    )
                                    if (current != null) {
                                        Spacer(Modifier.width(4.dp))
                                        NoteAlarmButton(
                                            reminderAt = current.note.reminderAt,
                                            onSetReminder = { ts ->
                                                scope.launch {
                                                    repo.setNoteReminder(current.note.id, ts)
                                                    reload(current.note.id)
                                                }
                                            }
                                        )
                                    }
                                }
                            }

                            if (showBgPicker) {
                                HorizontalDivider(color = dividerColor)
                                ColorWheelPaletteRow(
                                    label = "Couleur d'arrière-plan de la fenêtre",
                                    hexValue = popupBgHex,
                                    swatches = listOf(
                                        "#101724", "#1E293B", "#0F2A5E", "#0B3B3A",
                                        "#312E81", "#4C0519", "#FEFCE8", "#FFFFFF"
                                    ),
                                    onColorChange = { hex ->
                                        popupBgHex = hex
                                        scope.launch {
                                            ConfigStore.savePopupBgHex(this@QuickNoteActivity, hex)
                                            BackupManager.scheduleAutoBackup(this@QuickNoteActivity, repo)
                                        }
                                    },
                                    modifier = Modifier.padding(horizontal = 18.dp, vertical = 10.dp)
                                )
                            }

                            HorizontalDivider(color = dividerColor)

                            // Corps spacieux et très lisible
                            Column(
                                modifier = Modifier
                                    .weight(1f)
                                    .fillMaxWidth()
                                    .padding(horizontal = 20.dp, vertical = 16.dp),
                                verticalArrangement = Arrangement.spacedBy(14.dp)
                            ) {
                                if (current != null) {
                                    if (current.note.mode == ContentMode.LIST) {
                                        Row(
                                            modifier = Modifier.fillMaxWidth(),
                                            horizontalArrangement = Arrangement.spacedBy(8.dp),
                                            verticalAlignment = Alignment.CenterVertically
                                        ) {
                                            OutlinedTextField(
                                                value = newTask,
                                                onValueChange = { newTask = it },
                                                modifier = Modifier.weight(1f),
                                                singleLine = true,
                                                textStyle = TextStyle(fontSize = 15.sp),
                                                label = { Text("Ajouter une tâche") }
                                            )
                                            Button(onClick = {
                                                val txt = newTask.trim()
                                                if (txt.isNotEmpty()) {
                                                    newTask = ""
                                                    scope.launch {
                                                        repo.addChecklistItem(
                                                            current.note.id,
                                                            txt,
                                                            current.items.size
                                                        )
                                                        reload(current.note.id)
                                                    }
                                                }
                                            }) {
                                                Text("+", fontSize = 18.sp)
                                            }
                                        }

                                        LazyColumn(
                                            modifier = Modifier
                                                .fillMaxWidth()
                                                .weight(1f),
                                            verticalArrangement = Arrangement.spacedBy(4.dp)
                                        ) {
                                            items(current.sortedItems, key = { it.id }) { item ->
                                                Row(
                                                    modifier = Modifier
                                                        .fillMaxWidth()
                                                        .padding(vertical = 4.dp),
                                                    verticalAlignment = Alignment.CenterVertically
                                                ) {
                                                    Checkbox(
                                                        checked = item.isDone,
                                                        onCheckedChange = {
                                                            scope.launch {
                                                                repo.toggleChecklistItem(
                                                                    current.note.id,
                                                                    item.id
                                                                )
                                                                reload(current.note.id)
                                                            }
                                                        }
                                                    )
                                                    Text(
                                                        text = item.text,
                                                        fontSize = 16.sp,
                                                        modifier = Modifier.weight(1f),
                                                        color = if (item.isDone) {
                                                            MaterialTheme.colorScheme.onSurfaceVariant
                                                        } else {
                                                            MaterialTheme.colorScheme.onSurface
                                                        },
                                                        textDecoration = if (item.isDone) {
                                                            TextDecoration.LineThrough
                                                        } else {
                                                            TextDecoration.None
                                                        }
                                                    )
                                                    IconButton(onClick = {
                                                        scope.launch {
                                                            repo.deleteChecklistItem(
                                                                current.note.id,
                                                                item.id
                                                            )
                                                            reload(current.note.id)
                                                        }
                                                    }) {
                                                        Icon(
                                                            Icons.Default.Delete,
                                                            contentDescription = "Retirer",
                                                            tint = MaterialTheme.colorScheme.onSurfaceVariant
                                                        )
                                                    }
                                                }
                                            }
                                        }
                                    } else if (current.note.mode == ContentMode.DRAWING) {
                                        DrawingPad(
                                            noteId = current.note.id,
                                            initialBase64 = drawingBase64,
                                            onDrawingChange = { encoded ->
                                                drawingBase64 = encoded
                                                scope.launch {
                                                    repo.saveNote(
                                                        current.note.copy(
                                                            content = content,
                                                            drawingBase64 = encoded
                                                        )
                                                    )
                                                }
                                            },
                                            modifier = Modifier.weight(1f)
                                        )
                                    } else {
                                        OutlinedTextField(
                                            value = content,
                                            onValueChange = { content = it },
                                            modifier = Modifier
                                                .fillMaxWidth()
                                                .weight(1f),
                                            textStyle = TextStyle(
                                                fontSize = 16.sp,
                                                lineHeight = 25.sp,
                                                color = MaterialTheme.colorScheme.onSurface
                                            ),
                                            label = { Text("Contenu de la note") }
                                        )
                                    }
                                }
                            }
                        }
                    }

                    if (showDeleteConfirm && current != null) {
                        val kindLabel = when (current.note.mode) {
                            ContentMode.LIST -> "cette liste"
                            ContentMode.DRAWING -> "ce dessin"
                            ContentMode.NOTE -> "cette note"
                        }
                        AlertDialog(
                            onDismissRequest = { showDeleteConfirm = false },
                            title = { Text("Supprimer $kindLabel ?") },
                            text = { Text("Cette action supprimera définitivement $kindLabel.") },
                            confirmButton = {
                                Button(
                                    onClick = {
                                        val targetId = current.note.id
                                        showDeleteConfirm = false
                                        scope.launch {
                                            repo.deleteNote(targetId)
                                            val updated = repo.getAllNotesSnapshot()
                                            allNotes = updated
                                            if (updated.isEmpty()) {
                                                finish()
                                            } else {
                                                val nextIdx = currentIndex.coerceAtMost(updated.lastIndex)
                                                currentIndex = nextIdx
                                                val nextNote = updated[nextIdx]
                                                applyNote(nextNote)
                                                syncWidgetToNote(nextNote)
                                            }
                                        }
                                    },
                                    colors = ButtonDefaults.buttonColors(
                                        containerColor = Color(0xFFDC2626),
                                        contentColor = Color.White
                                    )
                                ) {
                                    Text("Oui")
                                }
                            },
                            dismissButton = {
                                OutlinedButton(
                                    onClick = { showDeleteConfirm = false },
                                    colors = ButtonDefaults.outlinedButtonColors(
                                        containerColor = Color.White,
                                        contentColor = Color(0xFF0F172A)
                                    )
                                ) {
                                    Text("Non")
                                }
                            }
                        )
                    }
                }
            }
        }
    }
}
