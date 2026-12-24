package com.instantsnotes.app.data

import android.content.Context
import com.instantsnotes.app.model.ChecklistItemRecord
import com.instantsnotes.app.model.ContentMode
import com.instantsnotes.app.model.NoteRecord
import com.instantsnotes.app.model.StudioExportBundle
import com.instantsnotes.app.model.WidgetConfig
import com.instantsnotes.app.widget.NoteAlarmScheduler
import com.instantsnotes.app.widget.NotesWidgetUpdater
import kotlinx.coroutines.flow.Flow
import java.util.UUID

class NotesRepository(
    private val context: Context,
    private val database: NoteDatabase = NoteDatabase.getInstance(context)
) {
    private val noteDao = database.noteDao()
    private val widgetDao = database.widgetConfigDao()

    val notes: Flow<List<NoteWithItems>> = noteDao.observeAllNotes()
    val widgets: Flow<List<WidgetConfigEntity>> = widgetDao.observeAllWidgets()

    suspend fun ensureSeeded() {
        database.seedIfEmpty()
    }

    suspend fun getAllNotesSnapshot(): List<NoteWithItems> = noteDao.getAllNotesSnapshot()

    suspend fun getNoteWithItems(noteId: String): NoteWithItems? =
        noteDao.getNoteWithItems(noteId)

    suspend fun saveNote(note: NoteEntity) {
        val updated = note.copy(updatedAt = System.currentTimeMillis())
        noteDao.upsertNote(updated)
        NotesWidgetUpdater.updateForNote(context, updated.id)
        BackupManager.scheduleAutoBackup(context, this)
    }

    suspend fun createNote(
        title: String,
        content: String,
        mode: ContentMode
    ): NoteEntity {
        val entity = NoteEntity(
            id = "note-${UUID.randomUUID()}",
            title = title,
            content = content,
            mode = mode
        )
        noteDao.upsertNote(entity)
        BackupManager.scheduleAutoBackup(context, this)
        return entity
    }

    suspend fun deleteNote(noteId: String) {
        val impacted = widgetDao.getWidgetsForNote(noteId)
        NoteAlarmScheduler.cancel(context, noteId)
        noteDao.deleteNoteById(noteId)
        impacted.forEach { NotesWidgetUpdater.updateWidget(context, it.appWidgetId) }
        BackupManager.scheduleAutoBackup(context, this)
    }

    suspend fun setNoteReminder(noteId: String, reminderAt: Long?) {
        noteDao.updateReminderAt(noteId, reminderAt)
        if (reminderAt != null && reminderAt > System.currentTimeMillis()) {
            NoteAlarmScheduler.schedule(context, noteId, reminderAt)
        } else {
            NoteAlarmScheduler.cancel(context, noteId)
        }
        NotesWidgetUpdater.updateForNote(context, noteId)
        BackupManager.scheduleAutoBackup(context, this)
    }

    suspend fun addChecklistItem(noteId: String, text: String, sortOrder: Int) {
        val clean = text.trim()
        if (clean.isEmpty()) return
        noteDao.upsertChecklistItem(
            ChecklistItemEntity(
                id = "t-${UUID.randomUUID()}",
                noteId = noteId,
                text = clean,
                isDone = false,
                sortOrder = sortOrder
            )
        )
        noteDao.touchNote(noteId)
        NotesWidgetUpdater.updateForNote(context, noteId)
        BackupManager.scheduleAutoBackup(context, this)
    }

    suspend fun toggleChecklistItem(noteId: String, itemId: String) {
        noteDao.toggleChecklistItem(itemId)
        noteDao.touchNote(noteId)
        NotesWidgetUpdater.updateForNote(context, noteId)
        BackupManager.scheduleAutoBackup(context, this)
    }

    suspend fun deleteChecklistItem(noteId: String, itemId: String) {
        noteDao.deleteChecklistItem(itemId)
        noteDao.touchNote(noteId)
        NotesWidgetUpdater.updateForNote(context, noteId)
        BackupManager.scheduleAutoBackup(context, this)
    }

    suspend fun saveWidgetConfig(config: WidgetConfigEntity) {
        widgetDao.upsertWidgetConfig(config.copy(updatedAt = System.currentTimeMillis()))
        NotesWidgetUpdater.updateWidget(context, config.appWidgetId)
        BackupManager.scheduleAutoBackup(context, this)
    }

    suspend fun getWidgetConfig(appWidgetId: Int): WidgetConfigEntity? =
        widgetDao.getWidgetConfig(appWidgetId)

    suspend fun deleteWidgetConfig(appWidgetId: Int) {
        widgetDao.deleteWidgetConfig(appWidgetId)
    }

    suspend fun cycleWidgetNote(
        appWidgetId: Int,
        fallbackFormat: com.instantsnotes.app.model.WidgetFormat,
        delta: Int
    ): String? {
        database.seedIfEmpty()
        val allNotes = noteDao.getAllNotesSnapshot()
        if (allNotes.isEmpty()) return null

        val existing = widgetDao.getWidgetConfig(appWidgetId)
        val currentIdx = existing?.noteId?.let { id ->
            allNotes.indexOfFirst { it.note.id == id }
        }?.takeIf { it >= 0 } ?: 0

        val nextIdx = (currentIdx + delta + allNotes.size) % allNotes.size
        val nextNote = allNotes[nextIdx].note
        val base = existing ?: WidgetConfigEntity.fromModel(
            WidgetConfig(
                id = appWidgetId,
                name = "Widget ${fallbackFormat.label}",
                format = fallbackFormat,
                noteId = nextNote.id,
                contentMode = nextNote.mode,
                glass = ConfigStore.loadDefaultGlass(context)
            )
        )
        widgetDao.upsertWidgetConfig(
            base.copy(
                noteId = nextNote.id,
                contentMode = nextNote.mode,
                updatedAt = System.currentTimeMillis()
            )
        )
        return nextNote.id
    }

    suspend fun exportBundleJson(): String {
        val allNotes = noteDao.getAllNotesSnapshot().map { nwi ->
            NoteRecord(
                id = nwi.note.id,
                title = nwi.note.title,
                content = nwi.note.content,
                mode = nwi.note.mode,
                drawingBase64 = nwi.note.drawingBase64,
                reminderAt = nwi.note.reminderAt,
                items = nwi.sortedItems.map { item ->
                    ChecklistItemRecord(
                        id = item.id,
                        text = item.text,
                        isDone = item.isDone,
                        sortOrder = item.sortOrder
                    )
                },
                isPinned = nwi.note.isPinned,
                createdAt = nwi.note.createdAt,
                updatedAt = nwi.note.updatedAt
            )
        }
        val allWidgets = widgetDao.getAllWidgetsSnapshot().map { it.toModel() }
        val popupBgHex = ConfigStore.loadPopupBgHex(context)
        return ConfigStore.encodeBundle(
            StudioExportBundle(
                exportedAt = System.currentTimeMillis(),
                popupBgHex = popupBgHex,
                notes = allNotes,
                widgets = allWidgets
            )
        )
    }

    suspend fun importBundleJson(jsonText: String): Result<Int> {
        val decoded = ConfigStore.decodeBundle(jsonText)
        return decoded.map { bundle ->
            var importedCount = 0
            bundle.notes.forEach { n ->
                noteDao.upsertNote(
                    NoteEntity(
                        id = n.id,
                        title = n.title,
                        content = n.content,
                        mode = n.mode,
                        drawingBase64 = n.drawingBase64,
                        reminderAt = n.reminderAt,
                        isPinned = n.isPinned,
                        createdAt = n.createdAt,
                        updatedAt = n.updatedAt
                    )
                )
                if (n.reminderAt != null && n.reminderAt > System.currentTimeMillis()) {
                    NoteAlarmScheduler.schedule(context, n.id, n.reminderAt)
                } else {
                    NoteAlarmScheduler.cancel(context, n.id)
                }
                if (n.items.isNotEmpty()) {
                    noteDao.upsertChecklistItems(
                        n.items.mapIndexed { idx, item ->
                            ChecklistItemEntity(
                                id = item.id,
                                noteId = n.id,
                                text = item.text,
                                isDone = item.isDone,
                                sortOrder = idx
                            )
                        }
                    )
                }
                importedCount++
            }
            // Applique aussi le premier préréglage de verre importé comme style par défaut
            bundle.widgets.firstOrNull()?.let { first ->
                ConfigStore.saveDefaultGlass(context, first.glass)
            }
            bundle.popupBgHex?.takeIf { it.isNotBlank() }?.let { hex ->
                ConfigStore.savePopupBgHex(context, hex)
            }
            NotesWidgetUpdater.updateAll(context)
            importedCount
        }
    }
}
