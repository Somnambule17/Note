import type { AndroidProjectFile } from '../types/instants';

export function getComposeUiFiles(): AndroidProjectFile[] {
  return [
    {
      path: 'app/src/main/java/com/instantsnotes/app/InstantsNotesApplication.kt',
      category: 'Écrans Compose',
      language: 'kotlin',
      summary: 'Point d’entrée Application initialisant la base Room et les préférences DataStore.',
      content: `package com.instantsnotes.app

import android.app.Application
import com.instantsnotes.app.data.local.InstantsNotesDatabase
import com.instantsnotes.app.data.preferences.AppPreferences
import com.instantsnotes.app.data.repository.NotesRepository

class InstantsNotesApplication : Application() {
    val database: InstantsNotesDatabase by lazy {
        InstantsNotesDatabase.getInstance(this)
    }

    val repository: NotesRepository by lazy {
        NotesRepository(this, database)
    }

    val preferences: AppPreferences by lazy {
        AppPreferences(this)
    }
}
`,
    },
    {
      path: 'app/src/main/java/com/instantsnotes/app/MainActivity.kt',
      category: 'Écrans Compose',
      language: 'kotlin',
      summary: 'Activité principale hébergeant InstantsNotesApp et la navigation par deep-link widget.',
      content: `package com.instantsnotes.app

import android.os.Bundle
import androidx.activity.ComponentActivity
import androidx.activity.compose.setContent
import androidx.activity.enableEdgeToEdge
import androidx.compose.runtime.collectAsState
import androidx.compose.runtime.getValue
import com.instantsnotes.app.domain.model.AppThemeMode
import com.instantsnotes.app.ui.InstantsNotesApp
import com.instantsnotes.app.ui.theme.InstantsNotesTheme

class MainActivity : ComponentActivity() {
    override fun onCreate(savedInstanceState: Bundle?) {
        super.onCreate(savedInstanceState)
        enableEdgeToEdge()

        val app = application as InstantsNotesApplication
        val initialNoteId = intent.getStringExtra("extra_note_id")
        val initialWidgetId = intent.getIntExtra("extra_widget_id", -1).takeIf { it != -1 }

        setContent {
            val themeMode by app.preferences.themeMode.collectAsState(initial = AppThemeMode.SYSTEM)
            InstantsNotesTheme(themeMode = themeMode) {
                InstantsNotesApp(
                    repository = app.repository,
                    preferences = app.preferences,
                    initialNoteId = initialNoteId,
                    initialWidgetId = initialWidgetId
                )
            }
        }
    }
}
`,
    },
    {
      path: 'app/src/main/java/com/instantsnotes/app/ui/theme/Theme.kt',
      category: 'Écrans Compose',
      language: 'kotlin',
      summary: 'Thème Material 3 clair/sombre cohérent avec la palette Liquid Glass.',
      content: `package com.instantsnotes.app.ui.theme

import androidx.compose.foundation.isSystemInDarkTheme
import androidx.compose.material3.MaterialTheme
import androidx.compose.material3.darkColorScheme
import androidx.compose.material3.lightColorScheme
import androidx.compose.runtime.Composable
import androidx.compose.ui.graphics.Color
import com.instantsnotes.app.domain.model.AppThemeMode

private val LightColors = lightColorScheme(
    primary = Color(0xFF0F5CE0),
    onPrimary = Color.White,
    background = Color(0xFFF5F7FA),
    onBackground = Color(0xFF0F172A),
    surface = Color.White,
    onSurface = Color(0xFF0F172A),
    surfaceVariant = Color(0xFFEAF0F7),
    onSurfaceVariant = Color(0xFF475569)
)

private val DarkColors = darkColorScheme(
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
        colorScheme = if (isDark) DarkColors else LightColors,
        content = content
    )
}
`,
    },
    {
      path: 'app/src/main/java/com/instantsnotes/app/ui/InstantsNotesApp.kt',
      category: 'Écrans Compose',
      language: 'kotlin',
      summary: 'Coquille principale avec les 4 onglets en français : Accueil, Éditeur, Mes widgets, Personnalisation.',
      content: `package com.instantsnotes.app.ui

import androidx.compose.foundation.layout.Box
import androidx.compose.foundation.layout.fillMaxSize
import androidx.compose.foundation.layout.padding
import androidx.compose.material.icons.Icons
import androidx.compose.material.icons.outlined.EditNote
import androidx.compose.material.icons.outlined.Home
import androidx.compose.material.icons.outlined.Tune
import androidx.compose.material.icons.outlined.Widgets
import androidx.compose.material3.Icon
import androidx.compose.material3.NavigationBar
import androidx.compose.material3.NavigationBarItem
import androidx.compose.material3.Scaffold
import androidx.compose.material3.Text
import androidx.compose.runtime.Composable
import androidx.compose.runtime.LaunchedEffect
import androidx.compose.runtime.collectAsState
import androidx.compose.runtime.getValue
import androidx.compose.runtime.mutableStateOf
import androidx.compose.runtime.remember
import androidx.compose.runtime.rememberCoroutineScope
import androidx.compose.runtime.setValue
import androidx.compose.ui.Modifier
import androidx.compose.ui.graphics.vector.ImageVector
import com.instantsnotes.app.data.preferences.AppPreferences
import com.instantsnotes.app.data.repository.NotesRepository
import com.instantsnotes.app.domain.model.ContentMode
import com.instantsnotes.app.ui.screens.CustomizationScreen
import com.instantsnotes.app.ui.screens.EditorScreen
import com.instantsnotes.app.ui.screens.HomeScreen
import com.instantsnotes.app.ui.screens.WidgetsScreen
import kotlinx.coroutines.launch

enum class AppSection(val label: String, val icon: ImageVector) {
    HOME("Accueil", Icons.Outlined.Home),
    EDITOR("Éditeur", Icons.Outlined.EditNote),
    WIDGETS("Mes widgets", Icons.Outlined.Widgets),
    CUSTOMIZE("Personnalisation", Icons.Outlined.Tune)
}

@Composable
fun InstantsNotesApp(
    repository: NotesRepository,
    preferences: AppPreferences,
    initialNoteId: String? = null,
    initialWidgetId: Int? = null
) {
    val notes by repository.notes.collectAsState(initial = emptyList())
    val widgets by repository.widgets.collectAsState(initial = emptyList())
    val scope = rememberCoroutineScope()

    var currentSection by remember {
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
                AppSection.entries.forEach { section ->
                    NavigationBarItem(
                        selected = currentSection == section,
                        onClick = { currentSection = section },
                        icon = { Icon(section.icon, contentDescription = section.label) },
                        label = { Text(section.label) }
                    )
                }
            }
        }
    ) { innerPadding ->
        Box(
            modifier = Modifier
                .fillMaxSize()
                .padding(innerPadding)
        ) {
            when (currentSection) {
                AppSection.HOME -> HomeScreen(
                    notes = notes,
                    widgets = widgets,
                    onOpenNote = { noteId ->
                        selectedNoteId = noteId
                        currentSection = AppSection.EDITOR
                    },
                    onCreateNote = { mode ->
                        scope.launch {
                            val created = repository.createAndSaveNote(
                                title = if (mode == ContentMode.LIST) "Nouvelle liste" else "Nouvelle note",
                                content = "",
                                mode = mode
                            )
                            selectedNoteId = created.id
                            currentSection = AppSection.EDITOR
                        }
                    },
                    onDeleteNote = { noteId ->
                        scope.launch { repository.deleteNote(noteId) }
                    }
                )

                AppSection.EDITOR -> EditorScreen(
                    noteWithItems = notes.find { it.note.id == selectedNoteId },
                    onSaveNote = { scope.launch { repository.saveNote(it) } },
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

                AppSection.WIDGETS -> WidgetsScreen(
                    widgets = widgets,
                    notes = notes,
                    onCustomizeWidget = { widgetId ->
                        selectedWidgetId = widgetId
                        currentSection = AppSection.CUSTOMIZE
                    },
                    onOpenNote = { noteId ->
                        selectedNoteId = noteId
                        currentSection = AppSection.EDITOR
                    }
                )

                AppSection.CUSTOMIZE -> CustomizationScreen(
                    widgets = widgets,
                    notes = notes,
                    selectedWidgetId = selectedWidgetId ?: widgets.firstOrNull()?.appWidgetId,
                    onSelectWidget = { selectedWidgetId = it },
                    onSaveWidgetConfig = { updated ->
                        scope.launch { repository.saveWidgetConfig(updated) }
                    }
                )
            }
        }
    }
}
`,
    },
    {
      path: 'app/src/main/java/com/instantsnotes/app/ui/screens/HomeScreen.kt',
      category: 'Écrans Compose',
      language: 'kotlin',
      summary: 'Écran Accueil : recherche en direct, création Note/Liste et liste des notes synchronisées.',
      content: `package com.instantsnotes.app.ui.screens

import androidx.compose.foundation.clickable
import androidx.compose.foundation.layout.Arrangement
import androidx.compose.foundation.layout.Column
import androidx.compose.foundation.layout.Row
import androidx.compose.foundation.layout.fillMaxSize
import androidx.compose.foundation.layout.fillMaxWidth
import androidx.compose.foundation.layout.padding
import androidx.compose.foundation.lazy.LazyColumn
import androidx.compose.foundation.lazy.items
import androidx.compose.material3.Button
import androidx.compose.material3.Card
import androidx.compose.material3.MaterialTheme
import androidx.compose.material3.OutlinedButton
import androidx.compose.material3.OutlinedTextField
import androidx.compose.material3.Text
import androidx.compose.runtime.Composable
import androidx.compose.runtime.getValue
import androidx.compose.runtime.mutableStateOf
import androidx.compose.runtime.remember
import androidx.compose.runtime.setValue
import androidx.compose.ui.Modifier
import androidx.compose.ui.unit.dp
import com.instantsnotes.app.data.local.NoteWithItems
import com.instantsnotes.app.data.local.WidgetConfigEntity
import com.instantsnotes.app.domain.model.ContentMode

@Composable
fun HomeScreen(
    notes: List<NoteWithItems>,
    widgets: List<WidgetConfigEntity>,
    onOpenNote: (String) -> Unit,
    onCreateNote: (ContentMode) -> Unit,
    onDeleteNote: (String) -> Unit
) {
    var query by remember { mutableStateOf("") }
    val filtered = notes.filter { item ->
        query.isBlank() ||
            item.note.title.contains(query, ignoreCase = true) ||
            item.note.content.contains(query, ignoreCase = true)
    }

    Column(
        modifier = Modifier
            .fillMaxSize()
            .padding(16.dp),
        verticalArrangement = Arrangement.spacedBy(12.dp)
    ) {
        Text(text = "Instants Notes", style = MaterialTheme.typography.headlineMedium)

        OutlinedTextField(
            value = query,
            onValueChange = { query = it },
            modifier = Modifier.fillMaxWidth(),
            singleLine = true,
            label = { Text("Rechercher une note ou une liste") }
        )

        Row(horizontalArrangement = Arrangement.spacedBy(8.dp)) {
            Button(onClick = { onCreateNote(ContentMode.NOTE) }) {
                Text("Nouvelle note")
            }
            OutlinedButton(onClick = { onCreateNote(ContentMode.LIST) }) {
                Text("Nouvelle liste")
            }
        }

        LazyColumn(verticalArrangement = Arrangement.spacedBy(10.dp)) {
            items(filtered, key = { it.note.id }) { entry ->
                val linkedCount = widgets.count { it.noteId == entry.note.id }
                Card(
                    modifier = Modifier
                        .fillMaxWidth()
                        .clickable { onOpenNote(entry.note.id) }
                ) {
                    Column(
                        modifier = Modifier.padding(16.dp),
                        verticalArrangement = Arrangement.spacedBy(6.dp)
                    ) {
                        Text(entry.note.title, style = MaterialTheme.typography.titleMedium)
                        Text(
                            text = if (entry.note.mode == ContentMode.LIST) {
                                "\${entry.remainingCount} tâche(s) restante(s) · \$linkedCount widget(s)"
                            } else {
                                entry.note.content.ifBlank { "Note vide" }
                            },
                            maxLines = 2,
                            style = MaterialTheme.typography.bodyMedium,
                            color = MaterialTheme.colorScheme.onSurfaceVariant
                        )
                    }
                }
            }
        }
    }
}
`,
    },
    {
      path: 'app/src/main/java/com/instantsnotes/app/ui/screens/EditorScreen.kt',
      category: 'Écrans Compose',
      language: 'kotlin',
      summary: 'Éditeur complet NOTE / LISTE avec sauvegarde automatique et tâches barrées.',
      content: `package com.instantsnotes.app.ui.screens

import androidx.compose.foundation.layout.Arrangement
import androidx.compose.foundation.layout.Column
import androidx.compose.foundation.layout.Row
import androidx.compose.foundation.layout.fillMaxSize
import androidx.compose.foundation.layout.fillMaxWidth
import androidx.compose.foundation.layout.padding
import androidx.compose.foundation.lazy.LazyColumn
import androidx.compose.foundation.lazy.items
import androidx.compose.material3.Button
import androidx.compose.material3.Checkbox
import androidx.compose.material3.FilterChip
import androidx.compose.material3.MaterialTheme
import androidx.compose.material3.OutlinedTextField
import androidx.compose.material3.Text
import androidx.compose.material3.TextButton
import androidx.compose.runtime.Composable
import androidx.compose.runtime.LaunchedEffect
import androidx.compose.runtime.getValue
import androidx.compose.runtime.mutableStateOf
import androidx.compose.runtime.remember
import androidx.compose.runtime.setValue
import androidx.compose.ui.Alignment
import androidx.compose.ui.Modifier
import androidx.compose.ui.text.style.TextDecoration
import androidx.compose.ui.unit.dp
import com.instantsnotes.app.data.local.NoteEntity
import com.instantsnotes.app.data.local.NoteWithItems
import com.instantsnotes.app.domain.model.ContentMode

@Composable
fun EditorScreen(
    noteWithItems: NoteWithItems?,
    onSaveNote: (NoteEntity) -> Unit,
    onAddTask: (String, String, Int) -> Unit,
    onToggleTask: (String, String) -> Unit,
    onDeleteTask: (String, String) -> Unit
) {
    if (noteWithItems == null) {
        Column(
            modifier = Modifier
                .fillMaxSize()
                .padding(24.dp),
            verticalArrangement = Arrangement.Center
        ) {
            Text("Sélectionnez ou créez une note depuis l'Accueil.")
        }
        return
    }

    val note = noteWithItems.note
    var title by remember(note.id) { mutableStateOf(note.title) }
    var content by remember(note.id) { mutableStateOf(note.content) }
    var newTaskText by remember(note.id) { mutableStateOf("") }

    LaunchedEffect(note.title, note.content) {
        title = note.title
        content = note.content
    }

    Column(
        modifier = Modifier
            .fillMaxSize()
            .padding(16.dp),
        verticalArrangement = Arrangement.spacedBy(12.dp)
    ) {
        Row(horizontalArrangement = Arrangement.spacedBy(8.dp)) {
            FilterChip(
                selected = note.mode == ContentMode.NOTE,
                onClick = { onSaveNote(note.copy(title = title, content = content, mode = ContentMode.NOTE)) },
                label = { Text("Note") }
            )
            FilterChip(
                selected = note.mode == ContentMode.LIST,
                onClick = { onSaveNote(note.copy(title = title, content = content, mode = ContentMode.LIST)) },
                label = { Text("Liste (\${noteWithItems.remainingCount})") }
            )
        }

        OutlinedTextField(
            value = title,
            onValueChange = {
                title = it
                onSaveNote(note.copy(title = it, content = content))
            },
            modifier = Modifier.fillMaxWidth(),
            singleLine = true,
            label = { Text("Titre") }
        )

        if (note.mode == ContentMode.NOTE) {
            OutlinedTextField(
                value = content,
                onValueChange = {
                    content = it
                    onSaveNote(note.copy(title = title, content = it))
                },
                modifier = Modifier
                    .fillMaxWidth()
                    .weight(1f),
                label = { Text("Votre texte (sauvegarde automatique)") }
            )
        } else {
            Row(
                modifier = Modifier.fillMaxWidth(),
                horizontalArrangement = Arrangement.spacedBy(8.dp),
                verticalAlignment = Alignment.CenterVertically
            ) {
                OutlinedTextField(
                    value = newTaskText,
                    onValueChange = { newTaskText = it },
                    modifier = Modifier.weight(1f),
                    singleLine = true,
                    label = { Text("Ajouter une tâche") }
                )
                Button(onClick = {
                    onAddTask(note.id, newTaskText, noteWithItems.items.size)
                    newTaskText = ""
                }) {
                    Text("Ajouter")
                }
            }

            LazyColumn(
                modifier = Modifier.weight(1f),
                verticalArrangement = Arrangement.spacedBy(6.dp)
            ) {
                items(noteWithItems.sortedItems, key = { it.id }) { task ->
                    Row(
                        modifier = Modifier.fillMaxWidth(),
                        verticalAlignment = Alignment.CenterVertically
                    ) {
                        Checkbox(
                            checked = task.isDone,
                            onCheckedChange = { onToggleTask(note.id, task.id) }
                        )
                        Text(
                            text = task.text,
                            modifier = Modifier.weight(1f),
                            textDecoration = if (task.isDone) TextDecoration.LineThrough else TextDecoration.None
                        )
                        TextButton(onClick = { onDeleteTask(note.id, task.id) }) {
                            Text("Retirer")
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
      path: 'app/src/main/java/com/instantsnotes/app/ui/screens/WidgetsScreen.kt',
      category: 'Écrans Compose',
      language: 'kotlin',
      summary: 'Écran Mes widgets affichant chaque instance indépendante et son format.',
      content: `package com.instantsnotes.app.ui.screens

import androidx.compose.foundation.layout.Arrangement
import androidx.compose.foundation.layout.Column
import androidx.compose.foundation.layout.Row
import androidx.compose.foundation.layout.fillMaxSize
import androidx.compose.foundation.layout.fillMaxWidth
import androidx.compose.foundation.layout.padding
import androidx.compose.foundation.lazy.LazyColumn
import androidx.compose.foundation.lazy.items
import androidx.compose.material3.Button
import androidx.compose.material3.Card
import androidx.compose.material3.MaterialTheme
import androidx.compose.material3.OutlinedButton
import androidx.compose.material3.Text
import androidx.compose.runtime.Composable
import androidx.compose.ui.Modifier
import androidx.compose.ui.unit.dp
import com.instantsnotes.app.data.local.NoteWithItems
import com.instantsnotes.app.data.local.WidgetConfigEntity

@Composable
fun WidgetsScreen(
    widgets: List<WidgetConfigEntity>,
    notes: List<NoteWithItems>,
    onCustomizeWidget: (Int) -> Unit,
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
            items(widgets, key = { it.appWidgetId }) { widget ->
                val linkedNote = notes.find { it.note.id == widget.noteId }
                Card(modifier = Modifier.fillMaxWidth()) {
                    Column(
                        modifier = Modifier.padding(16.dp),
                        verticalArrangement = Arrangement.spacedBy(8.dp)
                    ) {
                        Text(widget.name, style = MaterialTheme.typography.titleMedium)
                        Text(
                            text = "Format \${widget.format.label} · \${widget.contentMode.name} · ID #\${widget.appWidgetId}",
                            style = MaterialTheme.typography.bodySmall,
                            color = MaterialTheme.colorScheme.onSurfaceVariant
                        )
                        Row(horizontalArrangement = Arrangement.spacedBy(8.dp)) {
                            Button(onClick = { onCustomizeWidget(widget.appWidgetId) }) {
                                Text("Personnaliser")
                            }
                            if (linkedNote != null) {
                                OutlinedButton(onClick = { onOpenNote(linkedNote.note.id) }) {
                                    Text("Ouvrir la note")
                                }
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
    {
      path: 'app/src/main/java/com/instantsnotes/app/ui/screens/CustomizationScreen.kt',
      category: 'Écrans Compose',
      language: 'kotlin',
      summary: 'Réglages Liquid Glass indépendants avec aperçu temps réel avant validation.',
      content: `package com.instantsnotes.app.ui.screens

import androidx.compose.foundation.background
import androidx.compose.foundation.border
import androidx.compose.foundation.layout.Arrangement
import androidx.compose.foundation.layout.Box
import androidx.compose.foundation.layout.Column
import androidx.compose.foundation.layout.Row
import androidx.compose.foundation.layout.fillMaxSize
import androidx.compose.foundation.layout.fillMaxWidth
import androidx.compose.foundation.layout.height
import androidx.compose.foundation.layout.padding
import androidx.compose.foundation.rememberScrollState
import androidx.compose.foundation.shape.RoundedCornerShape
import androidx.compose.foundation.verticalScroll
import androidx.compose.material3.Button
import androidx.compose.material3.FilterChip
import androidx.compose.material3.MaterialTheme
import androidx.compose.material3.Slider
import androidx.compose.material3.Switch
import androidx.compose.material3.Text
import androidx.compose.runtime.Composable
import androidx.compose.runtime.getValue
import androidx.compose.runtime.mutableStateOf
import androidx.compose.runtime.remember
import androidx.compose.runtime.setValue
import androidx.compose.ui.Alignment
import androidx.compose.ui.Modifier
import androidx.compose.ui.draw.clip
import androidx.compose.ui.draw.shadow
import androidx.compose.ui.graphics.Color
import androidx.compose.ui.unit.dp
import androidx.compose.ui.unit.sp
import com.instantsnotes.app.data.local.NoteWithItems
import com.instantsnotes.app.data.local.WidgetConfigEntity
import com.instantsnotes.app.domain.model.GlassStyle
import com.instantsnotes.app.widget.glass.LiquidGlassRenderer

@Composable
fun CustomizationScreen(
    widgets: List<WidgetConfigEntity>,
    notes: List<NoteWithItems>,
    selectedWidgetId: Int?,
    onSelectWidget: (Int) -> Unit,
    onSaveWidgetConfig: (WidgetConfigEntity) -> Unit
) {
    val active = widgets.find { it.appWidgetId == selectedWidgetId } ?: widgets.firstOrNull()
    if (active == null) {
        Box(modifier = Modifier.fillMaxSize(), contentAlignment = Alignment.Center) {
            Text("Placez d'abord un widget pour personnaliser son verre.")
        }
        return
    }

    var draft by remember(active.appWidgetId) { mutableStateOf(active) }
    val previewColor = Color(LiquidGlassRenderer.resolveBaseColor(draft.toGlassSettings()))
    val textColor = Color(LiquidGlassRenderer.parseColorSafe(draft.textColorHex, android.graphics.Color.WHITE))
    val opacity = (1f - draft.transparency / 100f).coerceIn(0.08f, 1f)

    Column(
        modifier = Modifier
            .fillMaxSize()
            .verticalScroll(rememberScrollState())
            .padding(16.dp),
        verticalArrangement = Arrangement.spacedBy(14.dp)
    ) {
        Text("Personnalisation Liquid Glass", style = MaterialTheme.typography.headlineSmall)

        // Aperçu temps réel
        Box(
            modifier = Modifier
                .fillMaxWidth()
                .height(148.dp)
                .shadow((draft.shadowElevation / 6f).dp, RoundedCornerShape(draft.cornerRadiusDp.dp))
                .clip(RoundedCornerShape(draft.cornerRadiusDp.dp))
                .background(previewColor.copy(alpha = opacity))
                .then(
                    if (draft.luminousBorder) {
                        Modifier.border(
                            1.dp,
                            Color.White.copy(alpha = (draft.borderIntensity / 100f).coerceIn(0.1f, 0.9f)),
                            RoundedCornerShape(draft.cornerRadiusDp.dp)
                        )
                    } else Modifier
                )
                .padding(16.dp)
        ) {
            Column(verticalArrangement = Arrangement.spacedBy(6.dp)) {
                Text(
                    text = notes.find { it.note.id == draft.noteId }?.note?.title ?: draft.name,
                    color = textColor,
                    fontSize = draft.textSizeSp.sp
                )
                Text(
                    text = "Transparence \${draft.transparency}% · Flou \${draft.blur}% · Rayon \${draft.cornerRadiusDp}dp",
                    color = textColor.copy(alpha = 0.78f),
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

        LabeledSlider("Transparence", draft.transparency, 0f..100f, "%") {
            draft = draft.copy(transparency = it)
        }
        LabeledSlider("Flou (API 31+ / spéculaire)", draft.blur, 0f..100f, "%") {
            draft = draft.copy(blur = it)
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
        LabeledSlider("Intensité de la bordure", draft.borderIntensity, 0f..100f, "%") {
            draft = draft.copy(borderIntensity = it)
        }
        LabeledSlider("Arrondis", draft.cornerRadiusDp, 0f..32f, "dp") {
            draft = draft.copy(cornerRadiusDp = it)
        }
        LabeledSlider("Ombre", draft.shadowElevation, 0f..100f, "%") {
            draft = draft.copy(shadowElevation = it)
        }
        LabeledSlider("Taille du texte", draft.textSizeSp, 10f..22f, "sp") {
            draft = draft.copy(textSizeSp = it)
        }

        Button(
            onClick = { onSaveWidgetConfig(draft) },
            modifier = Modifier.fillMaxWidth()
        ) {
            Text("Valider et mettre à jour le widget")
        }
    }
}

@Composable
private fun LabeledSlider(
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
            Text("\$value\$unit", style = MaterialTheme.typography.bodySmall)
        }
        Slider(
            value = value.toFloat(),
            onValueChange = { onChange(it.toInt()) },
            valueRange = range
        )
    }
}
`,
    },
  ];
}
