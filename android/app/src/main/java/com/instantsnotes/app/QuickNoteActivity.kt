package com.instantsnotes.app

import android.os.Bundle
import androidx.activity.ComponentActivity
import androidx.activity.compose.setContent
import androidx.compose.foundation.background
import androidx.compose.foundation.clickable
import androidx.compose.foundation.interaction.MutableInteractionSource
import androidx.compose.foundation.layout.Arrangement
import androidx.compose.foundation.layout.Box
import androidx.compose.foundation.layout.Column
import androidx.compose.foundation.layout.Row
import androidx.compose.foundation.layout.fillMaxSize
import androidx.compose.foundation.layout.fillMaxWidth
import androidx.compose.foundation.layout.heightIn
import androidx.compose.foundation.layout.padding
import androidx.compose.foundation.lazy.LazyColumn
import androidx.compose.foundation.lazy.items
import androidx.compose.foundation.shape.RoundedCornerShape
import androidx.compose.material3.Button
import androidx.compose.material3.Checkbox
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
import androidx.compose.ui.Alignment
import androidx.compose.ui.Modifier
import androidx.compose.ui.graphics.Color
import androidx.compose.ui.text.style.TextDecoration
import androidx.compose.ui.unit.dp
import com.instantsnotes.app.data.NoteWithItems
import com.instantsnotes.app.data.NotesRepository
import com.instantsnotes.app.model.ContentMode
import com.instantsnotes.app.widget.NotesWidgetActions
import kotlinx.coroutines.launch

/**
 * Popup translucide d'édition rapide déclenchée directement depuis un widget,
 * reprenant le pattern de DayDetailActivity.kt dans Somnambule17/Instants.
 */
class QuickNoteActivity : ComponentActivity() {
    override fun onCreate(savedInstanceState: Bundle?) {
        super.onCreate(savedInstanceState)
        val noteId = intent.getStringExtra(NotesWidgetActions.EXTRA_NOTE_ID)
        val repo = NotesRepository(this)

        setContent {
            val scope = rememberCoroutineScope()
            var loaded by remember { mutableStateOf<NoteWithItems?>(null) }
            var title by remember { mutableStateOf("") }
            var content by remember { mutableStateOf("") }
            var newTask by remember { mutableStateOf("") }

            suspend fun reload() {
                repo.ensureSeeded()
                val target = if (noteId != null) {
                    repo.getNoteWithItems(noteId)
                } else {
                    repo.getAllNotesSnapshot().firstOrNull()
                }
                loaded = target
                if (target != null) {
                    title = target.note.title
                    content = target.note.content
                }
            }

            LaunchedEffect(noteId) {
                reload()
            }

            MaterialTheme {
                Box(
                    modifier = Modifier
                        .fillMaxSize()
                        .background(Color.Transparent)
                        .clickable(
                            indication = null,
                            interactionSource = remember { MutableInteractionSource() }
                        ) { finish() }
                        .padding(20.dp),
                    contentAlignment = Alignment.Center
                ) {
                    Surface(
                        shape = RoundedCornerShape(26.dp),
                        tonalElevation = 8.dp,
                        shadowElevation = 16.dp,
                        modifier = Modifier
                            .fillMaxWidth()
                            .clickable(
                                indication = null,
                                interactionSource = remember { MutableInteractionSource() }
                            ) { /* Empêche la fermeture sur tap intérieur */ }
                    ) {
                        val current = loaded
                        Column(
                            modifier = Modifier.padding(20.dp),
                            verticalArrangement = Arrangement.spacedBy(12.dp)
                        ) {
                            Text(
                                text = current?.note?.title ?: "Édition rapide",
                                style = MaterialTheme.typography.titleLarge
                            )

                            if (current != null && current.note.mode == ContentMode.LIST) {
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
                                        label = { Text("Nouvelle tâche") }
                                    )
                                    Button(onClick = {
                                        val txt = newTask
                                        newTask = ""
                                        scope.launch {
                                            repo.addChecklistItem(
                                                current.note.id,
                                                txt,
                                                current.items.size
                                            )
                                            reload()
                                        }
                                    }) {
                                        Text("+")
                                    }
                                }

                                LazyColumn(
                                    modifier = Modifier
                                        .fillMaxWidth()
                                        .heightIn(max = 260.dp)
                                ) {
                                    items(current.sortedItems, key = { it.id }) { item ->
                                        Row(
                                            modifier = Modifier.fillMaxWidth(),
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
                                                        reload()
                                                    }
                                                }
                                            )
                                            Text(
                                                text = item.text,
                                                textDecoration = if (item.isDone) {
                                                    TextDecoration.LineThrough
                                                } else {
                                                    TextDecoration.None
                                                }
                                            )
                                        }
                                    }
                                }
                            } else if (current != null) {
                                OutlinedTextField(
                                    value = title,
                                    onValueChange = { title = it },
                                    modifier = Modifier.fillMaxWidth(),
                                    singleLine = true,
                                    label = { Text("Titre") }
                                )
                                OutlinedTextField(
                                    value = content,
                                    onValueChange = { content = it },
                                    modifier = Modifier.fillMaxWidth(),
                                    minLines = 4,
                                    maxLines = 8,
                                    label = { Text("Contenu") }
                                )
                            }

                            Row(
                                modifier = Modifier.fillMaxWidth(),
                                horizontalArrangement = Arrangement.End
                            ) {
                                TextButton(onClick = { finish() }) {
                                    Text("Fermer")
                                }
                                if (current != null && current.note.mode == ContentMode.NOTE) {
                                    Button(onClick = {
                                        scope.launch {
                                            repo.saveNote(
                                                current.note.copy(
                                                    title = title.ifBlank { "Sans titre" },
                                                    content = content
                                                )
                                            )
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
    }
}
