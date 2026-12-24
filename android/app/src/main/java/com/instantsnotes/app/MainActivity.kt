package com.instantsnotes.app

import android.net.Uri
import android.os.Bundle
import androidx.activity.ComponentActivity
import androidx.activity.compose.rememberLauncherForActivityResult
import androidx.activity.compose.setContent
import androidx.activity.result.contract.ActivityResultContracts
import androidx.compose.foundation.background
import androidx.compose.foundation.border
import androidx.compose.foundation.clickable
import androidx.compose.foundation.isSystemInDarkTheme
import androidx.compose.foundation.layout.Arrangement
import androidx.compose.foundation.layout.Box
import androidx.compose.foundation.layout.Column
import androidx.compose.foundation.layout.Row
import androidx.compose.foundation.layout.fillMaxSize
import androidx.compose.foundation.layout.fillMaxWidth
import androidx.compose.foundation.layout.height
import androidx.compose.foundation.layout.padding
import androidx.compose.foundation.lazy.LazyColumn
import androidx.compose.foundation.lazy.items
import androidx.compose.foundation.rememberScrollState
import androidx.compose.foundation.shape.RoundedCornerShape
import androidx.compose.foundation.verticalScroll
import androidx.compose.material.icons.Icons
import androidx.compose.material.icons.filled.Add
import androidx.compose.material.icons.filled.Build
import androidx.compose.material.icons.filled.Create
import androidx.compose.material.icons.filled.Delete
import androidx.compose.material.icons.filled.Home
import androidx.compose.material.icons.filled.List
import androidx.compose.material3.AlertDialog
import androidx.compose.material3.Button
import androidx.compose.material3.ButtonDefaults
import androidx.compose.material3.Card
import androidx.compose.material3.Checkbox
import androidx.compose.material3.FilterChip
import androidx.compose.material3.Icon
import androidx.compose.material3.IconButton
import androidx.compose.material3.MaterialTheme
import androidx.compose.material3.NavigationBar
import androidx.compose.material3.NavigationBarItem
import androidx.compose.material3.OutlinedButton
import androidx.compose.material3.OutlinedTextField
import androidx.compose.material3.Scaffold
import androidx.compose.material3.Slider
import androidx.compose.material3.Switch
import androidx.compose.material3.Text
import androidx.compose.material3.TextButton
import androidx.compose.material3.darkColorScheme
import androidx.compose.material3.lightColorScheme
import androidx.compose.runtime.Composable
import androidx.compose.runtime.LaunchedEffect
import androidx.compose.runtime.collectAsState
import androidx.compose.runtime.getValue
import androidx.compose.runtime.mutableStateOf
import androidx.compose.runtime.remember
import androidx.compose.runtime.rememberCoroutineScope
import androidx.compose.runtime.setValue
import androidx.compose.ui.Alignment
import androidx.compose.ui.Modifier
import androidx.compose.ui.draw.clip
import androidx.compose.ui.draw.shadow
import androidx.compose.ui.graphics.Color
import androidx.compose.ui.graphics.vector.ImageVector
import androidx.compose.ui.platform.LocalContext
import androidx.compose.ui.text.style.TextDecoration
import androidx.compose.ui.unit.dp
import androidx.compose.ui.unit.sp
import com.instantsnotes.app.data.BackupManager
import com.instantsnotes.app.data.ConfigStore
import com.instantsnotes.app.data.NoteEntity
import com.instantsnotes.app.data.NoteWithItems
import com.instantsnotes.app.data.NotesRepository
import com.instantsnotes.app.data.WidgetConfigEntity
import com.instantsnotes.app.model.AppThemeMode
import com.instantsnotes.app.model.ContentMode
import com.instantsnotes.app.model.GlassStyle
import com.instantsnotes.app.ui.ColorWheelPaletteRow
import com.instantsnotes.app.ui.DrawingPad
import com.instantsnotes.app.ui.NoteAlarmButton
import com.instantsnotes.app.ui.formatAlarmLabelFr
import com.instantsnotes.app.widget.GlassWidgetRenderer
import com.instantsnotes.app.widget.NotesWidgetActions
import kotlinx.coroutines.launch
import java.text.SimpleDateFormat
import java.util.Date
import java.util.Locale

private val LightPalette = lightColorScheme(
    primary = Color(0xFF0F5CE0),
    onPrimary = Color.White,
    background = Color(0xFFF5F7FA),
    onBackground = Color(0xFF0F172A),
    surface = Color.White,
    onSurface = Color(0xFF0F172A),
    surfaceVariant = Color(0xFFEAF0F7),
    onSurfaceVariant = Color(0xFF475569)
)

private val DarkPalette = darkColorScheme(
    primary = Color(0xFF4C8DFF),
    onPrimary = Color(0xFF0B1018),
    background = Color(0xFF0B1018),
    onBackground = Color(0xFFE6EDF7),
    surface = Color(0xFF121926),
    onSurface = Color(0xFFE6EDF7),
    surfaceVariant = Color(0xFF1D273A),
    onSurfaceVariant = Color(0xFF94A3B8)
)

@Composable
fun InstantsNotesTheme(
    themeMode: AppThemeMode = AppThemeMode.SYSTEM,
    content: @Composable () -> Unit
) {
    val isDark = when (themeMode) {
        AppThemeMode.LIGHT -> false
        AppThemeMode.DARK -> true
        AppThemeMode.SYSTEM -> isSystemInDarkTheme()
    }
    MaterialTheme(
        colorScheme = if (isDark) DarkPalette else LightPalette,
        content = content
    )
}

private enum class AppSection(val label: String, val icon: ImageVector) {
    HOME("Accueil", Icons.Default.Home),
    EDITOR("Éditeur", Icons.Default.Create),
    WIDGETS("Mes widgets", Icons.Default.List),
    CUSTOMIZE("Personnalisation", Icons.Default.Build)
}

class MainActivity : ComponentActivity() {
    override fun onCreate(savedInstanceState: Bundle?) {
        super.onCreate(savedInstanceState)
        val repository = NotesRepository(this)
        val initialNoteId = intent.getStringExtra(NotesWidgetActions.EXTRA_NOTE_ID)
        val initialWidgetId =
            intent.getIntExtra(NotesWidgetActions.EXTRA_WIDGET_ID, -1).takeIf { it != -1 }

        setContent {
            val themeMode by ConfigStore.observeThemeMode(this)
                .collectAsState(initial = AppThemeMode.SYSTEM)
            InstantsNotesTheme(themeMode = themeMode) {
                InstantsNotesRoot(
                    repository = repository,
                    initialNoteId = initialNoteId,
                    initialWidgetId = initialWidgetId
                )
            }
        }
    }
}

@Composable
private fun InstantsNotesRoot(
    repository: NotesRepository,
    initialNoteId: String?,
    initialWidgetId: Int?
) {
    val notes by repository.notes.collectAsState(initial = emptyList())
    val widgets by repository.widgets.collectAsState(initial = emptyList())
    val scope = rememberCoroutineScope()

    var section by remember {
        mutableStateOf(
            when {
                initialNoteId != null -> AppSection.EDITOR
                initialWidgetId != null -> AppSection.CUSTOMIZE
                else -> AppSection.HOME
            }
        )
    }
    var selectedNoteId by remember { mutableStateOf(initialNoteId) }
    var selectedWidgetId by remember { mutableStateOf(initialWidgetId) }

    LaunchedEffect(Unit) {
        repository.ensureSeeded()
    }

    LaunchedEffect(notes) {
        if (selectedNoteId == null && notes.isNotEmpty()) {
            selectedNoteId = notes.first().note.id
        }
    }

    Scaffold(
        bottomBar = {
            NavigationBar {
                AppSection.entries.forEach { tab ->
                    NavigationBarItem(
                        selected = section == tab,
                        onClick = { section = tab },
                        icon = { Icon(tab.icon, contentDescription = tab.label) },
                        label = { Text(tab.label) }
                    )
                }
            }
        }
    ) { padding ->
        Box(
            modifier = Modifier
                .fillMaxSize()
                .padding(padding)
        ) {
            when (section) {
                AppSection.HOME -> HomeTab(
                    notes = notes,
                    widgets = widgets,
                    repository = repository,
                    onOpenNote = { id ->
                        selectedNoteId = id
                        section = AppSection.EDITOR
                    },
                    onCreateNote = { mode ->
                        scope.launch {
                            val created = repository.createNote("", "", mode)
                            selectedNoteId = created.id
                            section = AppSection.EDITOR
                        }
                    },
                    onDeleteNote = { id ->
                        scope.launch { repository.deleteNote(id) }
                    }
                )

                AppSection.EDITOR -> EditorTab(
                    noteWithItems = notes.find { it.note.id == selectedNoteId },
                    onSaveNote = { entity -> scope.launch { repository.saveNote(entity) } },
                    onDeleteNote = { id ->
                        scope.launch {
                            repository.deleteNote(id)
                            selectedNoteId = null
                            section = AppSection.HOME
                        }
                    },
                    onSetReminder = { noteId, ts ->
                        scope.launch { repository.setNoteReminder(noteId, ts) }
                    },
                    onAddTask = { noteId, text, order ->
                        scope.launch { repository.addChecklistItem(noteId, text, order) }
                    },
                    onToggleTask = { noteId, itemId ->
                        scope.launch { repository.toggleChecklistItem(noteId, itemId) }
                    },
                    onDeleteTask = { noteId, itemId ->
                        scope.launch { repository.deleteChecklistItem(noteId, itemId) }
                    }
                )

                AppSection.WIDGETS -> WidgetsTab(
                    widgets = widgets,
                    notes = notes,
                    onCustomize = { widgetId ->
                        selectedWidgetId = widgetId
                        section = AppSection.CUSTOMIZE
                    },
                    onOpenNote = { noteId ->
                        selectedNoteId = noteId
                        section = AppSection.EDITOR
                    }
                )

                AppSection.CUSTOMIZE -> WidgetCustomizerScreen(
                    widgets = widgets,
                    notes = notes,
                    selectedWidgetId = selectedWidgetId ?: widgets.firstOrNull()?.appWidgetId,
                    onSelectWidget = { selectedWidgetId = it },
                    onSaveWidgetConfig = { updated ->
                        scope.launch { repository.saveWidgetConfig(updated) }
                    },
                    onImportJson = { raw -> repository.importBundleJson(raw) }
                )
            }
        }
    }
}

@Composable
private fun HomeTab(
    notes: List<NoteWithItems>,
    widgets: List<WidgetConfigEntity>,
    repository: NotesRepository,
    onOpenNote: (String) -> Unit,
    onCreateNote: (ContentMode) -> Unit,
    onDeleteNote: (String) -> Unit
) {
    val context = LocalContext.current
    val scope = rememberCoroutineScope()
    val backupUriString by ConfigStore.observeBackupFileUri(context)
        .collectAsState(initial = null)
    val backupLastSavedAt by ConfigStore.observeBackupLastSavedAt(context)
        .collectAsState(initial = null)

    var query by remember { mutableStateOf("") }
    var showBackupPanel by remember { mutableStateOf(false) }
    var backupMessage by remember { mutableStateOf<String?>(null) }

    val createBackupLauncher = rememberLauncherForActivityResult(
        contract = ActivityResultContracts.CreateDocument("application/json")
    ) { uri: Uri? ->
        if (uri == null) return@rememberLauncherForActivityResult
        BackupManager.takePersistablePermission(context, uri, writable = true)
        scope.launch {
            ConfigStore.saveBackupFileUri(context, uri.toString())
            val res = BackupManager.writeBackupToUri(context, uri, repository)
            backupMessage = res.fold(
                onSuccess = { "Sauvegarde auto activée et fichier enregistré." },
                onFailure = { err -> "Erreur d'écriture : ${err.message}" }
            )
        }
    }

    val openBackupLauncher = rememberLauncherForActivityResult(
        contract = ActivityResultContracts.OpenDocument()
    ) { uri: Uri? ->
        if (uri == null) return@rememberLauncherForActivityResult
        BackupManager.takePersistablePermission(context, uri, writable = false)
        scope.launch {
            val res = BackupManager.readBackupFromUri(context, uri, repository)
            backupMessage = res.fold(
                onSuccess = { count -> "$count note(s), liste(s) ou dessin(s) restauré(s)." },
                onFailure = { err -> "Fichier invalide : ${err.message}" }
            )
        }
    }

    val filtered = notes.filter { entry ->
        query.isBlank() ||
            entry.note.content.contains(query, ignoreCase = true) ||
            entry.items.any { it.text.contains(query, ignoreCase = true) }
    }

    Column(
        modifier = Modifier
            .fillMaxSize()
            .padding(16.dp),
        verticalArrangement = Arrangement.spacedBy(12.dp)
    ) {
        Row(
            modifier = Modifier.fillMaxWidth(),
            horizontalArrangement = Arrangement.SpaceBetween,
            verticalAlignment = Alignment.CenterVertically
        ) {
            Text("Instants Notes", style = MaterialTheme.typography.headlineMedium)
            FilterChip(
                selected = showBackupPanel || !backupUriString.isNullOrBlank(),
                onClick = { showBackupPanel = !showBackupPanel },
                label = {
                    Text(if (backupUriString.isNullOrBlank()) "Sauvegarde" else "Sauvegarde ✓")
                }
            )
        }

        if (showBackupPanel) {
            Card(modifier = Modifier.fillMaxWidth()) {
                Column(
                    modifier = Modifier.padding(14.dp),
                    verticalArrangement = Arrangement.spacedBy(10.dp)
                ) {
                    Text(
                        text = "Sauvegarde & restauration sur le téléphone",
                        style = MaterialTheme.typography.titleSmall
                    )
                    val statusText = if (backupUriString.isNullOrBlank()) {
                        "Choisissez un fichier JSON (Documents ou Téléchargements) pour sauvegarder automatiquement toutes vos notes, listes, dessins et réglages."
                    } else {
                        val dateLabel = backupLastSavedAt?.let { ts ->
                            SimpleDateFormat("dd/MM à HH:mm", Locale.FRANCE).format(Date(ts))
                        } ?: "en attente"
                        "Sauvegarde automatique active · Dernière : $dateLabel"
                    }
                    Text(
                        text = statusText,
                        style = MaterialTheme.typography.bodySmall,
                        color = MaterialTheme.colorScheme.onSurfaceVariant
                    )
                    Row(horizontalArrangement = Arrangement.spacedBy(8.dp)) {
                        Button(
                            onClick = {
                                createBackupLauncher.launch(BackupManager.DEFAULT_FILE_NAME)
                            }
                        ) {
                            Text(if (backupUriString.isNullOrBlank()) "Choisir fichier" else "Changer fichier")
                        }
                        OutlinedButton(
                            onClick = {
                                openBackupLauncher.launch(
                                    arrayOf("application/json", "text/plain", "*/*")
                                )
                            }
                        ) {
                            Text("Restaurer")
                        }
                    }
                    if (!backupUriString.isNullOrBlank()) {
                        Row(horizontalArrangement = Arrangement.spacedBy(8.dp)) {
                            TextButton(
                                onClick = {
                                    val uri = runCatching { Uri.parse(backupUriString) }.getOrNull()
                                    if (uri != null) {
                                        scope.launch {
                                            val res = BackupManager.writeBackupToUri(context, uri, repository)
                                            backupMessage = res.fold(
                                                onSuccess = { "Sauvegarde mise à jour." },
                                                onFailure = { err -> "Erreur : ${err.message}" }
                                            )
                                        }
                                    }
                                }
                            ) {
                                Text("Sauvegarder maintenant")
                            }
                            TextButton(
                                onClick = {
                                    scope.launch {
                                        ConfigStore.saveBackupFileUri(context, null)
                                        backupMessage = "Sauvegarde automatique désactivée (le fichier reste sur le téléphone)."
                                    }
                                }
                            ) {
                                Text("Dissocier")
                            }
                        }
                    }
                    backupMessage?.let { msg ->
                        Text(
                            text = msg,
                            style = MaterialTheme.typography.bodySmall,
                            color = MaterialTheme.colorScheme.primary
                        )
                    }
                }
            }
        }

        OutlinedTextField(
            value = query,
            onValueChange = { query = it },
            modifier = Modifier.fillMaxWidth(),
            singleLine = true,
            label = { Text("Rechercher une note ou une liste") }
        )

        Row(horizontalArrangement = Arrangement.spacedBy(8.dp)) {
            Button(onClick = { onCreateNote(ContentMode.NOTE) }) {
                Icon(Icons.Default.Add, contentDescription = null)
                Text("  Note")
            }
            OutlinedButton(onClick = { onCreateNote(ContentMode.LIST) }) {
                Text("Liste")
            }
            OutlinedButton(onClick = { onCreateNote(ContentMode.DRAWING) }) {
                Text("Dessin")
            }
        }

        LazyColumn(verticalArrangement = Arrangement.spacedBy(10.dp)) {
            items(filtered, key = { it.note.id }) { entry ->
                val linked = widgets.count { it.noteId == entry.note.id }
                Card(
                    modifier = Modifier
                        .fillMaxWidth()
                        .clickable { onOpenNote(entry.note.id) }
                ) {
                    Row(
                        modifier = Modifier
                            .fillMaxWidth()
                            .padding(16.dp),
                        horizontalArrangement = Arrangement.SpaceBetween,
                        verticalAlignment = Alignment.CenterVertically
                    ) {
                        Column(
                            modifier = Modifier.weight(1f),
                            verticalArrangement = Arrangement.spacedBy(4.dp)
                        ) {
                            val primaryText = when (entry.note.mode) {
                                ContentMode.LIST -> entry.sortedItems.firstOrNull { !it.isDone }?.text
                                    ?: entry.sortedItems.firstOrNull()?.text
                                    ?: "Liste vide"
                                ContentMode.DRAWING -> "Dessin au doigt"
                                ContentMode.NOTE -> entry.note.content.ifBlank { "Note vide" }
                            }
                            Text(
                                text = primaryText,
                                maxLines = 2,
                                style = MaterialTheme.typography.titleSmall
                            )
                            val alarmText = entry.note.reminderAt
                                ?.takeIf { it > System.currentTimeMillis() }
                                ?.let { " · 🔔 ${formatAlarmLabelFr(it)}" }
                                ?: ""
                            val subtitle = when (entry.note.mode) {
                                ContentMode.LIST -> "Liste · ${entry.remainingCount} tâche(s) restante(s) · $linked widget(s)$alarmText"
                                ContentMode.DRAWING -> "Dessin · $linked widget(s)$alarmText"
                                ContentMode.NOTE -> "Note · $linked widget(s)$alarmText"
                            }
                            Text(
                                text = subtitle,
                                maxLines = 1,
                                style = MaterialTheme.typography.bodySmall,
                                color = MaterialTheme.colorScheme.onSurfaceVariant
                            )
                        }
                        IconButton(onClick = { onDeleteNote(entry.note.id) }) {
                            Icon(Icons.Default.Delete, contentDescription = "Supprimer")
                        }
                    }
                }
            }
        }
    }
}

@Composable
private fun EditorTab(
    noteWithItems: NoteWithItems?,
    onSaveNote: (NoteEntity) -> Unit,
    onDeleteNote: (String) -> Unit,
    onSetReminder: (String, Long?) -> Unit,
    onAddTask: (String, String, Int) -> Unit,
    onToggleTask: (String, String) -> Unit,
    onDeleteTask: (String, String) -> Unit
) {
    if (noteWithItems == null) {
        Box(modifier = Modifier.fillMaxSize(), contentAlignment = Alignment.Center) {
            Text("Sélectionnez ou créez une note depuis l'Accueil.")
        }
        return
    }

    val note = noteWithItems.note
    var content by remember(note.id) { mutableStateOf(note.content) }
    var newTask by remember(note.id) { mutableStateOf("") }
    var showDeleteConfirm by remember(note.id) { mutableStateOf(false) }

    LaunchedEffect(note.content) {
        content = note.content
    }

    Column(
        modifier = Modifier
            .fillMaxSize()
            .padding(16.dp),
        verticalArrangement = Arrangement.spacedBy(12.dp)
    ) {
        Row(
            modifier = Modifier.fillMaxWidth(),
            horizontalArrangement = Arrangement.SpaceBetween,
            verticalAlignment = Alignment.CenterVertically
        ) {
            Row(horizontalArrangement = Arrangement.spacedBy(8.dp)) {
                FilterChip(
                    selected = note.mode == ContentMode.NOTE,
                    onClick = { onSaveNote(note.copy(content = content, mode = ContentMode.NOTE)) },
                    label = { Text("Note") }
                )
                FilterChip(
                    selected = note.mode == ContentMode.LIST,
                    onClick = { onSaveNote(note.copy(content = content, mode = ContentMode.LIST)) },
                    label = { Text("Liste (${noteWithItems.remainingCount})") }
                )
                FilterChip(
                    selected = note.mode == ContentMode.DRAWING,
                    onClick = { onSaveNote(note.copy(content = content, mode = ContentMode.DRAWING)) },
                    label = { Text("Dessin") }
                )
            }
            Row(verticalAlignment = Alignment.CenterVertically) {
                NoteAlarmButton(
                    reminderAt = note.reminderAt,
                    onSetReminder = { ts -> onSetReminder(note.id, ts) }
                )
                IconButton(onClick = { showDeleteConfirm = true }) {
                    Icon(
                        Icons.Default.Delete,
                        contentDescription = "Supprimer",
                        tint = Color(0xFFEF4444)
                    )
                }
            }
        }

        if (showDeleteConfirm) {
            val kindLabel = when (note.mode) {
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
                            showDeleteConfirm = false
                            onDeleteNote(note.id)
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

        if (note.mode == ContentMode.NOTE) {
            OutlinedTextField(
                value = content,
                onValueChange = {
                    content = it
                    onSaveNote(note.copy(content = it))
                },
                modifier = Modifier
                    .fillMaxWidth()
                    .weight(1f),
                label = { Text("Texte libre (sauvegarde automatique)") }
            )
        } else if (note.mode == ContentMode.DRAWING) {
            DrawingPad(
                noteId = note.id,
                initialBase64 = note.drawingBase64,
                onDrawingChange = { encoded ->
                    onSaveNote(note.copy(content = content, drawingBase64 = encoded))
                },
                modifier = Modifier.weight(1f)
            )
        } else {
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
                    label = { Text("Ajouter une tâche") }
                )
                Button(onClick = {
                    onAddTask(note.id, newTask, noteWithItems.items.size)
                    newTask = ""
                }) {
                    Text("Ajouter")
                }
            }

            LazyColumn(
                modifier = Modifier.weight(1f),
                verticalArrangement = Arrangement.spacedBy(4.dp)
            ) {
                items(noteWithItems.sortedItems, key = { it.id }) { item ->
                    Row(
                        modifier = Modifier.fillMaxWidth(),
                        verticalAlignment = Alignment.CenterVertically
                    ) {
                        Checkbox(
                            checked = item.isDone,
                            onCheckedChange = { onToggleTask(note.id, item.id) }
                        )
                        Text(
                            text = item.text,
                            modifier = Modifier.weight(1f),
                            textDecoration = if (item.isDone) TextDecoration.LineThrough else TextDecoration.None
                        )
                        TextButton(onClick = { onDeleteTask(note.id, item.id) }) {
                            Text("Retirer")
                        }
                    }
                }
            }
        }
    }
}

@Composable
private fun WidgetsTab(
    widgets: List<WidgetConfigEntity>,
    notes: List<NoteWithItems>,
    onCustomize: (Int) -> Unit,
    onOpenNote: (String) -> Unit
) {
    Column(
        modifier = Modifier
            .fillMaxSize()
            .padding(16.dp),
        verticalArrangement = Arrangement.spacedBy(12.dp)
    ) {
        Text("Mes widgets", style = MaterialTheme.typography.headlineMedium)

        if (widgets.isEmpty()) {
            Text(
                text = "Ajoutez un widget Instants Notes (1×1, 2×1, 2×2, 4×2 ou 4×4) depuis l'écran d'accueil Android.",
                style = MaterialTheme.typography.bodyMedium,
                color = MaterialTheme.colorScheme.onSurfaceVariant
            )
            return
        }

        LazyColumn(verticalArrangement = Arrangement.spacedBy(10.dp)) {
            items(widgets, key = { it.appWidgetId }) { w ->
                val note = notes.find { it.note.id == w.noteId }
                Card(modifier = Modifier.fillMaxWidth()) {
                    Column(
                        modifier = Modifier.padding(16.dp),
                        verticalArrangement = Arrangement.spacedBy(8.dp)
                    ) {
                        Text(w.name, style = MaterialTheme.typography.titleMedium)
                        Text(
                            text = "Format ${w.format.label} · ${w.contentMode.name} · ID #${w.appWidgetId}",
                            style = MaterialTheme.typography.bodySmall,
                            color = MaterialTheme.colorScheme.onSurfaceVariant
                        )
                        Row(horizontalArrangement = Arrangement.spacedBy(8.dp)) {
                            Button(onClick = { onCustomize(w.appWidgetId) }) {
                                Text("Personnaliser")
                            }
                            if (note != null) {
                                OutlinedButton(onClick = { onOpenNote(note.note.id) }) {
                                    Text("Éditer la note")
                                }
                            }
                        }
                    }
                }
            }
        }
    }
}

@Composable
fun WidgetCustomizerScreen(
    widgets: List<WidgetConfigEntity>,
    notes: List<NoteWithItems>,
    selectedWidgetId: Int?,
    onSelectWidget: (Int) -> Unit,
    onSaveWidgetConfig: (WidgetConfigEntity) -> Unit,
    onImportJson: (suspend (String) -> Result<Int>)?
) {
    val active = widgets.find { it.appWidgetId == selectedWidgetId } ?: widgets.firstOrNull()
    val scope = rememberCoroutineScope()
    var jsonInput by remember { mutableStateOf("") }
    var importFeedback by remember { mutableStateOf<String?>(null) }

    Column(
        modifier = Modifier
            .fillMaxSize()
            .verticalScroll(rememberScrollState())
            .padding(16.dp),
        verticalArrangement = Arrangement.spacedBy(14.dp)
    ) {
        Text("Personnalisation Liquid Glass", style = MaterialTheme.typography.headlineSmall)

        if (active != null) {
            var draft by remember(active.appWidgetId) { mutableStateOf(active) }
            val glass = draft.toModel().glass
            val startColor = Color(GlassWidgetRenderer.resolveBaseColor(glass))
            val endColor = Color(
                if (glass.colorMode.equals("GRADIENT", ignoreCase = true)) {
                    GlassWidgetRenderer.resolveEndColor(glass)
                } else {
                    GlassWidgetRenderer.resolveBaseColor(glass)
                }
            )
            val fgColor = Color(
                GlassWidgetRenderer.parseHexColor(glass.textColorHex, android.graphics.Color.WHITE)
            )
            val alpha = (1f - glass.transparency / 100f).coerceIn(0.08f, 1f)
            val shape = RoundedCornerShape(glass.cornerRadiusDp.dp)

            Box(
                modifier = Modifier
                    .fillMaxWidth()
                    .height(148.dp)
                    .then(
                        if (glass.fullTransparent) {
                            Modifier
                        } else {
                            Modifier.shadow((glass.shadowElevation / 6f).dp, shape)
                        }
                    )
                    .clip(shape)
                    .then(
                        if (glass.fullTransparent) {
                            Modifier.background(Color.Transparent)
                        } else {
                            Modifier.background(
                                androidx.compose.ui.graphics.Brush.linearGradient(
                                    colors = listOf(
                                        startColor.copy(alpha = (alpha + 0.08f).coerceAtMost(1f)),
                                        endColor.copy(alpha = (alpha - 0.02f).coerceAtLeast(0.08f))
                                    )
                                )
                            )
                        }
                    )
                    .then(
                        if (glass.fullTransparent || glass.luminousBorder) {
                            val rawBorder = glass.borderIntensity / 100f
                            val borderIntensity = (if (glass.fullTransparent && rawBorder <= 0f) 0.62f else rawBorder).coerceIn(0.1f, 0.95f)
                            val borderBrush = if (glass.iridescent && glass.iridescentIntensity > 0) {
                                val ir = (glass.iridescentIntensity / 100f).coerceIn(0f, 1f)
                                androidx.compose.ui.graphics.Brush.linearGradient(
                                    colors = listOf(
                                        Color.White.copy(alpha = borderIntensity),
                                        Color(0xFF60A5FA).copy(alpha = borderIntensity * ir),
                                        Color(0xFFA78BFA).copy(alpha = borderIntensity * ir * 0.9f),
                                        Color(0xFF2DD4BF).copy(alpha = borderIntensity * ir * 0.85f),
                                        Color.White.copy(alpha = borderIntensity * 0.65f)
                                    )
                                )
                            } else {
                                androidx.compose.ui.graphics.Brush.linearGradient(
                                    colors = listOf(
                                        Color.White.copy(alpha = borderIntensity),
                                        Color.White.copy(alpha = borderIntensity * 0.45f)
                                    )
                                )
                            }
                            Modifier.border(glass.borderWidthDp.coerceIn(0.5f, 3f).dp, borderBrush, shape)
                        } else {
                            Modifier
                        }
                    )
            ) {
                if (!glass.fullTransparent && glass.reflectionEnabled && glass.reflectionIntensity > 0) {
                    val sheenAlpha = (glass.reflectionIntensity / 100f) *
                        if (glass.glassStyle == GlassStyle.LIGHT) 0.42f else 0.22f
                    Box(
                        modifier = Modifier
                            .fillMaxSize()
                            .background(
                                androidx.compose.ui.graphics.Brush.linearGradient(
                                    colors = listOf(
                                        Color.White.copy(alpha = sheenAlpha),
                                        Color.White.copy(alpha = sheenAlpha * 0.25f),
                                        Color.Transparent
                                    )
                                )
                            )
                    )
                }

                Column(
                    modifier = Modifier.padding(16.dp),
                    verticalArrangement = Arrangement.spacedBy(6.dp)
                ) {
                    val previewEntry = notes.find { it.note.id == draft.noteId }
                    val previewText = when (previewEntry?.note?.mode) {
                        ContentMode.LIST -> "${previewEntry.remainingCount} tâche(s) restante(s)"
                        ContentMode.DRAWING -> "Dessin au doigt"
                        ContentMode.NOTE -> previewEntry.note.content.ifBlank { "Aperçu de votre note" }
                        null -> draft.name
                    }
                    Text(
                        text = previewText,
                        maxLines = 2,
                        color = fgColor,
                        fontSize = glass.textSizeSp.sp
                    )
                    Text(
                        text = if (draft.fullTransparent) {
                            "Fond 100 % transparent (cadre seul) · Rayon ${draft.cornerRadiusDp}dp"
                        } else {
                            "Transparence ${draft.transparency}% · Saturation ${draft.blurSaturation}% · Rayon ${draft.cornerRadiusDp}dp"
                        },
                        color = fgColor.copy(alpha = 0.78f),
                        fontSize = 12.sp
                    )
                }
            }

            Row(horizontalArrangement = Arrangement.spacedBy(8.dp)) {
                GlassStyle.entries.forEach { style ->
                    FilterChip(
                        selected = draft.glassStyle == style,
                        onClick = { draft = draft.copy(glassStyle = style) },
                        label = {
                            Text(
                                when (style) {
                                    GlassStyle.LIGHT -> "Clair"
                                    GlassStyle.DARK -> "Sombre"
                                    GlassStyle.TINTED -> "Teinté"
                                }
                            )
                        }
                    )
                }
            }

            Row(horizontalArrangement = Arrangement.spacedBy(8.dp)) {
                FilterChip(
                    selected = !draft.colorMode.equals("GRADIENT", ignoreCase = true),
                    onClick = { draft = draft.copy(colorMode = "SOLID") },
                    label = { Text("Unie") }
                )
                FilterChip(
                    selected = draft.colorMode.equals("GRADIENT", ignoreCase = true),
                    onClick = { draft = draft.copy(colorMode = "GRADIENT") },
                    label = { Text("Dégradé") }
                )
            }

            ColorWheelPaletteRow(
                label = if (draft.colorMode.equals("GRADIENT", ignoreCase = true)) {
                    "Couleur départ (arrière-plan)"
                } else {
                    "Couleur d'arrière-plan"
                },
                hexValue = if (draft.glassStyle == GlassStyle.LIGHT) "#FFFFFF" else draft.glassTintHex,
                swatches = listOf("#FFFFFF", "#0F172A", "#1D4ED8", "#0D9488", "#4F46E5", "#BE123C", "#B45309"),
                onColorChange = { hex ->
                    draft = draft.copy(
                        glassTintHex = hex,
                        glassStyle = if (draft.glassStyle == GlassStyle.LIGHT && !hex.equals("#FFFFFF", true)) {
                            GlassStyle.TINTED
                        } else {
                            draft.glassStyle
                        }
                    )
                }
            )
            if (draft.colorMode.equals("GRADIENT", ignoreCase = true)) {
                ColorWheelPaletteRow(
                    label = "Couleur d'arrivée",
                    hexValue = draft.glassTintEndHex,
                    swatches = listOf("#070B14", "#0F2A5E", "#0B3B3A", "#312E81", "#4C0519", "#1E293B", "#DCE8F8"),
                    onColorChange = { hex ->
                        draft = draft.copy(
                            glassTintEndHex = hex,
                            glassStyle = if (draft.glassStyle == GlassStyle.LIGHT) GlassStyle.TINTED else draft.glassStyle
                        )
                    }
                )
            }

            if (draft.fullTransparent) {
                Button(
                    onClick = { draft = draft.copy(fullTransparent = false) },
                    modifier = Modifier.fillMaxWidth()
                ) {
                    Text("Fond 100 % transparent (cadre seul) · Actif")
                }
            } else {
                OutlinedButton(
                    onClick = {
                        draft = draft.copy(
                            fullTransparent = true,
                            luminousBorder = true
                        )
                    },
                    modifier = Modifier.fillMaxWidth()
                ) {
                    Text("Fond 100 % transparent (cadre seul)")
                }
            }

            GlassSliderRow("Transparence", draft.transparency, 0f..100f, "%") {
                draft = draft.copy(transparency = it)
            }
            GlassSliderRow("Flou optique", draft.blur, 0f..100f, "%") {
                draft = draft.copy(blur = it)
            }
            GlassSliderRow("Saturation du verre", draft.blurSaturation, 0f..220f, "%") {
                draft = draft.copy(blurSaturation = it)
            }
            if (draft.colorMode.equals("GRADIENT", ignoreCase = true)) {
                GlassSliderRow("Angle du dégradé", draft.gradientAngle, 0f..360f, "°") {
                    draft = draft.copy(gradientAngle = it)
                }
            }

            Row(
                modifier = Modifier.fillMaxWidth(),
                horizontalArrangement = Arrangement.SpaceBetween,
                verticalAlignment = Alignment.CenterVertically
            ) {
                Text("Reflet spéculaire")
                Switch(
                    checked = draft.reflectionEnabled,
                    onCheckedChange = { draft = draft.copy(reflectionEnabled = it) }
                )
            }
            if (draft.reflectionEnabled) {
                GlassSliderRow("Intensité du reflet", draft.reflectionIntensity, 0f..100f, "%") {
                    draft = draft.copy(reflectionIntensity = it)
                }
            }

            Row(
                modifier = Modifier.fillMaxWidth(),
                horizontalArrangement = Arrangement.SpaceBetween,
                verticalAlignment = Alignment.CenterVertically
            ) {
                Text("Lueur irisée (prisme)")
                Switch(
                    checked = draft.iridescent,
                    onCheckedChange = { draft = draft.copy(iridescent = it) }
                )
            }
            if (draft.iridescent) {
                GlassSliderRow("Intensité irisée", draft.iridescentIntensity, 0f..100f, "%") {
                    draft = draft.copy(iridescentIntensity = it)
                }
            }

            Row(
                modifier = Modifier.fillMaxWidth(),
                horizontalArrangement = Arrangement.SpaceBetween,
                verticalAlignment = Alignment.CenterVertically
            ) {
                Text("Micro-grain givré")
                Switch(
                    checked = draft.grainEnabled,
                    onCheckedChange = { draft = draft.copy(grainEnabled = it) }
                )
            }
            if (draft.grainEnabled) {
                GlassSliderRow("Finesse du grain", draft.grainIntensity, 0f..100f, "%") {
                    draft = draft.copy(grainIntensity = it)
                }
            }

            Row(
                modifier = Modifier.fillMaxWidth(),
                horizontalArrangement = Arrangement.SpaceBetween,
                verticalAlignment = Alignment.CenterVertically
            ) {
                Text("Bordure lumineuse")
                Switch(
                    checked = draft.luminousBorder,
                    onCheckedChange = { draft = draft.copy(luminousBorder = it) }
                )
            }
            if (draft.luminousBorder) {
                GlassSliderRow("Intensité bordure", draft.borderIntensity, 0f..100f, "%") {
                    draft = draft.copy(borderIntensity = it)
                }
            }
            GlassSliderRow("Arrondis", draft.cornerRadiusDp, 0f..32f, "dp") {
                draft = draft.copy(cornerRadiusDp = it)
            }
            GlassSliderRow("Ombre portée", draft.shadowElevation, 0f..100f, "%") {
                draft = draft.copy(shadowElevation = it)
            }
            GlassSliderRow("Taille du texte", draft.textSizeSp, 10f..22f, "sp") {
                draft = draft.copy(textSizeSp = it)
            }

            Button(
                onClick = { onSaveWidgetConfig(draft) },
                modifier = Modifier.fillMaxWidth()
            ) {
                Text("Valider et mettre à jour le widget")
            }
        } else {
            Text(
                text = "Placez un widget sur l'écran d'accueil pour ajuster ses paramètres individuels.",
                style = MaterialTheme.typography.bodyMedium,
                color = MaterialTheme.colorScheme.onSurfaceVariant
            )
        }

        // Import JSON depuis le studio web (même workflow que Somnambule17/Instants)
        if (onImportJson != null) {
            Card(modifier = Modifier.fillMaxWidth()) {
                Column(
                    modifier = Modifier.padding(16.dp),
                    verticalArrangement = Arrangement.spacedBy(10.dp)
                ) {
                    Text(
                        text = "Importer instants_notes_config.json",
                        style = MaterialTheme.typography.titleMedium
                    )
                    OutlinedTextField(
                        value = jsonInput,
                        onValueChange = { jsonInput = it },
                        modifier = Modifier.fillMaxWidth(),
                        minLines = 3,
                        maxLines = 6,
                        label = { Text("Collez le JSON exporté depuis le studio web") }
                    )
                    Button(
                        onClick = {
                            scope.launch {
                                val res = onImportJson(jsonInput)
                                importFeedback = res.fold(
                                    onSuccess = { count -> "$count note(s) importée(s) et widgets actualisés." },
                                    onFailure = { err -> "Erreur JSON : ${err.message}" }
                                )
                            }
                        },
                        modifier = Modifier.fillMaxWidth()
                    ) {
                        Text("Importer la configuration JSON")
                    }
                    importFeedback?.let { msg ->
                        Text(msg, style = MaterialTheme.typography.bodySmall)
                    }
                }
            }
        }
    }
}

@Composable
private fun GlassSliderRow(
    label: String,
    value: Int,
    range: ClosedFloatingPointRange<Float>,
    unit: String,
    onChange: (Int) -> Unit
) {
    Column {
        Row(
            modifier = Modifier.fillMaxWidth(),
            horizontalArrangement = Arrangement.SpaceBetween
        ) {
            Text(label, style = MaterialTheme.typography.bodyMedium)
            Text("$value $unit", style = MaterialTheme.typography.bodySmall)
        }
        Slider(
            value = value.toFloat(),
            onValueChange = { onChange(it.toInt()) },
            valueRange = range
        )
    }
}
