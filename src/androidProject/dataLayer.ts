import type { AndroidProjectFile, Note, WidgetConfig } from '../types/instants';

function escapeKotlinString(value: string): string {
  return value
    .replace(/\\/g, '\\\\')
    .replace(/"/g, '\\"')
    .replace(/\r?\n/g, '\\n');
}

function formatToKotlinEnum(format: WidgetConfig['format']): string {
  switch (format) {
    case '1x1':
      return 'WidgetFormat.W1X1';
    case '2x1':
      return 'WidgetFormat.W2X1';
    case '2x2':
      return 'WidgetFormat.W2X2';
    case '4x2':
      return 'WidgetFormat.W4X2';
    case '4x4':
      return 'WidgetFormat.W4X4';
  }
}

export function getDataLayerFiles(notes: Note[], widgets: WidgetConfig[]): AndroidProjectFile[] {
  const seedNotesBlock = notes
    .map((n) => {
      const itemsBlock = n.items
        .map(
          (i, idx) =>
            `            ChecklistItemEntity(id = "${escapeKotlinString(i.id)}", noteId = "${escapeKotlinString(n.id)}", text = "${escapeKotlinString(i.text)}", isDone = ${i.isDone}, sortOrder = ${idx})`
        )
        .join(',\n');
      return `        SeedNote(
            note = NoteEntity(
                id = "${escapeKotlinString(n.id)}",
                title = "${escapeKotlinString(n.title)}",
                content = "${escapeKotlinString(n.content)}",
                mode = ContentMode.${n.mode},
                isPinned = ${n.isPinned},
                createdAt = ${n.createdAt}L,
                updatedAt = ${n.updatedAt}L
            ),
            items = listOf(
${itemsBlock}
            )
        )`;
    })
    .join(',\n');

  const seedWidgetsBlock = widgets
    .map(
      (w) => `        GlassPresetSeed(
            label = "${escapeKotlinString(w.name)}",
            format = ${formatToKotlinEnum(w.format)},
            contentMode = ContentMode.${w.contentMode},
            linkedNoteId = ${w.noteId ? `"${escapeKotlinString(w.noteId)}"` : 'null'},
            transparency = ${w.glass.transparency},
            blur = ${w.glass.blur},
            glassStyle = GlassStyle.${w.glass.glassStyle},
            glassTintHex = "${escapeKotlinString(w.glass.glassTintHex)}",
            luminousBorder = ${w.glass.luminousBorder},
            borderIntensity = ${w.glass.borderIntensity},
            cornerRadiusDp = ${w.glass.cornerRadiusDp},
            shadowElevation = ${w.glass.shadowElevation},
            textColorHex = "${escapeKotlinString(w.glass.textColorHex)}",
            textSizeSp = ${w.glass.textSizeSp}
        )`
    )
    .join(',\n');

  return [
    {
      path: 'app/src/main/java/com/instantsnotes/app/domain/model/Models.kt',
      category: 'Base Room',
      language: 'kotlin',
      summary: 'Types métier : formats de widget, modes NOTE/LISTE, styles Liquid Glass.',
      content: `package com.instantsnotes.app.domain.model

enum class WidgetFormat(
    val label: String,
    val cols: Int,
    val rows: Int
) {
    W1X1("1 × 1", 1, 1),
    W2X1("2 × 1", 2, 1),
    W2X2("2 × 2", 2, 2),
    W4X2("4 × 2", 4, 2),
    W4X4("4 × 4", 4, 4);

    companion object {
        fun fromDp(widthDp: Float, heightDp: Float): WidgetFormat {
            val cols = when {
                widthDp >= 240f -> 4
                widthDp >= 110f -> 2
                else -> 1
            }
            val rows = when {
                heightDp >= 230f -> 4
                heightDp >= 100f -> 2
                else -> 1
            }
            return when {
                cols >= 4 && rows >= 4 -> W4X4
                cols >= 4 -> W4X2
                cols >= 2 && rows >= 2 -> W2X2
                cols >= 2 -> W2X1
                else -> W1X1
            }
        }
    }
}

enum class ContentMode {
    NOTE,
    LIST
}

enum class GlassStyle {
    LIGHT,
    DARK,
    TINTED
}

enum class AppThemeMode {
    SYSTEM,
    LIGHT,
    DARK
}

data class GlassSettings(
    val transparency: Int = 36,
    val blur: Int = 72,
    val glassStyle: GlassStyle = GlassStyle.DARK,
    val glassTintHex: String = "#0F172A",
    val luminousBorder: Boolean = true,
    val borderIntensity: Int = 62,
    val cornerRadiusDp: Int = 24,
    val shadowElevation: Int = 48,
    val textColorHex: String = "#F8FAFC",
    val textSizeSp: Int = 14
)
`,
    },
    {
      path: 'app/src/main/java/com/instantsnotes/app/data/local/Entities.kt',
      category: 'Base Room',
      language: 'kotlin',
      summary: 'Entités Room : notes, tâches à cocher en cascade et configuration indépendante par appWidgetId.',
      content: `package com.instantsnotes.app.data.local

import androidx.room.Embedded
import androidx.room.Entity
import androidx.room.ForeignKey
import androidx.room.Index
import androidx.room.PrimaryKey
import androidx.room.Relation
import com.instantsnotes.app.domain.model.ContentMode
import com.instantsnotes.app.domain.model.GlassSettings
import com.instantsnotes.app.domain.model.GlassStyle
import com.instantsnotes.app.domain.model.WidgetFormat

@Entity(tableName = "notes")
data class NoteEntity(
    @PrimaryKey val id: String,
    val title: String,
    val content: String,
    val mode: ContentMode,
    val isPinned: Boolean = false,
    val createdAt: Long = System.currentTimeMillis(),
    val updatedAt: Long = System.currentTimeMillis()
)

@Entity(
    tableName = "checklist_items",
    foreignKeys = [
        ForeignKey(
            entity = NoteEntity::class,
            parentColumns = ["id"],
            childColumns = ["noteId"],
            onDelete = ForeignKey.CASCADE
        )
    ],
    indices = [Index("noteId")]
)
data class ChecklistItemEntity(
    @PrimaryKey val id: String,
    val noteId: String,
    val text: String,
    val isDone: Boolean = false,
    val sortOrder: Int = 0
)

data class NoteWithItems(
    @Embedded val note: NoteEntity,
    @Relation(
        parentColumn = "id",
        entityColumn = "noteId"
    )
    val items: List<ChecklistItemEntity>
) {
    val sortedItems: List<ChecklistItemEntity>
        get() = items.sortedBy { it.sortOrder }

    val remainingCount: Int
        get() = items.count { !it.isDone }
}

@Entity(
    tableName = "widget_configs",
    foreignKeys = [
        ForeignKey(
            entity = NoteEntity::class,
            parentColumns = ["id"],
            childColumns = ["noteId"],
            onDelete = ForeignKey.SET_NULL
        )
    ],
    indices = [Index("noteId")]
)
data class WidgetConfigEntity(
    @PrimaryKey val appWidgetId: Int,
    val name: String,
    val format: WidgetFormat,
    val noteId: String?,
    val contentMode: ContentMode,
    val transparency: Int = 36,
    val blur: Int = 72,
    val glassStyle: GlassStyle = GlassStyle.DARK,
    val glassTintHex: String = "#0F172A",
    val luminousBorder: Boolean = true,
    val borderIntensity: Int = 62,
    val cornerRadiusDp: Int = 24,
    val shadowElevation: Int = 48,
    val textColorHex: String = "#F8FAFC",
    val textSizeSp: Int = 14,
    val updatedAt: Long = System.currentTimeMillis()
) {
    fun toGlassSettings(): GlassSettings = GlassSettings(
        transparency = transparency,
        blur = blur,
        glassStyle = glassStyle,
        glassTintHex = glassTintHex,
        luminousBorder = luminousBorder,
        borderIntensity = borderIntensity,
        cornerRadiusDp = cornerRadiusDp,
        shadowElevation = shadowElevation,
        textColorHex = textColorHex,
        textSizeSp = textSizeSp
    )

    fun withGlass(glass: GlassSettings): WidgetConfigEntity = copy(
        transparency = glass.transparency,
        blur = glass.blur,
        glassStyle = glass.glassStyle,
        glassTintHex = glass.glassTintHex,
        luminousBorder = glass.luminousBorder,
        borderIntensity = glass.borderIntensity,
        cornerRadiusDp = glass.cornerRadiusDp,
        shadowElevation = glass.shadowElevation,
        textColorHex = glass.textColorHex,
        textSizeSp = glass.textSizeSp,
        updatedAt = System.currentTimeMillis()
    )
}
`,
    },
    {
      path: 'app/src/main/java/com/instantsnotes/app/data/local/Converters.kt',
      category: 'Base Room',
      language: 'kotlin',
      summary: 'Convertisseurs Room pour les enums Kotlin.',
      content: `package com.instantsnotes.app.data.local

import androidx.room.TypeConverter
import com.instantsnotes.app.domain.model.ContentMode
import com.instantsnotes.app.domain.model.GlassStyle
import com.instantsnotes.app.domain.model.WidgetFormat

class Converters {
    @TypeConverter
    fun fromContentMode(value: ContentMode): String = value.name

    @TypeConverter
    fun toContentMode(value: String): ContentMode = runCatching {
        ContentMode.valueOf(value)
    }.getOrDefault(ContentMode.NOTE)

    @TypeConverter
    fun fromWidgetFormat(value: WidgetFormat): String = value.name

    @TypeConverter
    fun toWidgetFormat(value: String): WidgetFormat = runCatching {
        WidgetFormat.valueOf(value)
    }.getOrDefault(WidgetFormat.W2X2)

    @TypeConverter
    fun fromGlassStyle(value: GlassStyle): String = value.name

    @TypeConverter
    fun toGlassStyle(value: String): GlassStyle = runCatching {
        GlassStyle.valueOf(value)
    }.getOrDefault(GlassStyle.DARK)
}
`,
    },
    {
      path: 'app/src/main/java/com/instantsnotes/app/data/local/Daos.kt',
      category: 'Base Room',
      language: 'kotlin',
      summary: 'DAOs réactifs (Flow) et opérations atomiques pour les notes, tâches et widgets.',
      content: `package com.instantsnotes.app.data.local

import androidx.room.Dao
import androidx.room.Insert
import androidx.room.OnConflictStrategy
import androidx.room.Query
import androidx.room.Transaction
import kotlinx.coroutines.flow.Flow

@Dao
interface NoteDao {
    @Transaction
    @Query("SELECT * FROM notes ORDER BY isPinned DESC, updatedAt DESC")
    fun observeAllNotes(): Flow<List<NoteWithItems>>

    @Transaction
    @Query("SELECT * FROM notes WHERE id = :noteId LIMIT 1")
    suspend fun getNoteWithItems(noteId: String): NoteWithItems?

    @Transaction
    @Query("SELECT * FROM notes WHERE id = :noteId LIMIT 1")
    fun observeNoteWithItems(noteId: String): Flow<NoteWithItems?>

    @Insert(onConflict = OnConflictStrategy.REPLACE)
    suspend fun upsertNote(note: NoteEntity)

    @Query("DELETE FROM notes WHERE id = :noteId")
    suspend fun deleteNoteById(noteId: String)

    @Insert(onConflict = OnConflictStrategy.REPLACE)
    suspend fun upsertChecklistItem(item: ChecklistItemEntity)

    @Insert(onConflict = OnConflictStrategy.REPLACE)
    suspend fun upsertChecklistItems(items: List<ChecklistItemEntity>)

    @Query("DELETE FROM checklist_items WHERE id = :itemId")
    suspend fun deleteChecklistItem(itemId: String)

    @Query("UPDATE checklist_items SET isDone = NOT isDone WHERE id = :itemId")
    suspend fun toggleChecklistItem(itemId: String)

    @Query("UPDATE notes SET updatedAt = :timestamp WHERE id = :noteId")
    suspend fun touchNote(noteId: String, timestamp: Long = System.currentTimeMillis())

    @Query("SELECT COUNT(*) FROM checklist_items WHERE noteId = :noteId AND isDone = 0")
    suspend fun countRemainingTasks(noteId: String): Int

    @Query("SELECT COUNT(*) FROM notes")
    suspend fun countNotes(): Int
}

@Dao
interface WidgetConfigDao {
    @Query("SELECT * FROM widget_configs ORDER BY updatedAt DESC")
    fun observeAllWidgets(): Flow<List<WidgetConfigEntity>>

    @Query("SELECT * FROM widget_configs WHERE appWidgetId = :appWidgetId LIMIT 1")
    suspend fun getWidgetConfig(appWidgetId: Int): WidgetConfigEntity?

    @Query("SELECT * FROM widget_configs WHERE noteId = :noteId")
    suspend fun getWidgetsForNote(noteId: String): List<WidgetConfigEntity>

    @Query("SELECT * FROM widget_configs")
    suspend fun getAllWidgetsSnapshot(): List<WidgetConfigEntity>

    @Insert(onConflict = OnConflictStrategy.REPLACE)
    suspend fun upsertWidgetConfig(config: WidgetConfigEntity)

    @Query("DELETE FROM widget_configs WHERE appWidgetId = :appWidgetId")
    suspend fun deleteWidgetConfig(appWidgetId: Int)
}
`,
    },
    {
      path: 'app/src/main/java/com/instantsnotes/app/data/local/DefaultWidgets.kt',
      category: 'Base Room',
      language: 'kotlin',
      summary: 'Notes et préréglages Liquid Glass exportés en direct depuis votre studio.',
      content: `package com.instantsnotes.app.data.local

import com.instantsnotes.app.domain.model.ContentMode
import com.instantsnotes.app.domain.model.GlassSettings
import com.instantsnotes.app.domain.model.GlassStyle
import com.instantsnotes.app.domain.model.WidgetFormat

data class SeedNote(
    val note: NoteEntity,
    val items: List<ChecklistItemEntity>
)

data class GlassPresetSeed(
    val label: String,
    val format: WidgetFormat,
    val contentMode: ContentMode,
    val linkedNoteId: String?,
    val transparency: Int,
    val blur: Int,
    val glassStyle: GlassStyle,
    val glassTintHex: String,
    val luminousBorder: Boolean,
    val borderIntensity: Int,
    val cornerRadiusDp: Int,
    val shadowElevation: Int,
    val textColorHex: String,
    val textSizeSp: Int
) {
    fun toGlassSettings(): GlassSettings = GlassSettings(
        transparency = transparency,
        blur = blur,
        glassStyle = glassStyle,
        glassTintHex = glassTintHex,
        luminousBorder = luminousBorder,
        borderIntensity = borderIntensity,
        cornerRadiusDp = cornerRadiusDp,
        shadowElevation = shadowElevation,
        textColorHex = textColorHex,
        textSizeSp = textSizeSp
    )
}

/**
 * Données initiales synchronisées depuis votre configuration dans le studio Instants Notes.
 * Modifiées automatiquement lorsque vous personnalisez vos notes ou widgets avant l'export ZIP.
 */
object DefaultWidgets {
    val seedNotes: List<SeedNote> = listOf(
${seedNotesBlock}
    )

    val widgetPresets: List<GlassPresetSeed> = listOf(
${seedWidgetsBlock}
    )
}
`,
    },
    {
      path: 'app/src/main/java/com/instantsnotes/app/data/local/InstantsNotesDatabase.kt',
      category: 'Base Room',
      language: 'kotlin',
      summary: 'Singleton Room thread-safe avec initialisation des notes par défaut.',
      content: `package com.instantsnotes.app.data.local

import android.content.Context
import androidx.room.Database
import androidx.room.Room
import androidx.room.RoomDatabase
import androidx.room.TypeConverters

@Database(
    entities = [
        NoteEntity::class,
        ChecklistItemEntity::class,
        WidgetConfigEntity::class
    ],
    version = 1,
    exportSchema = true
)
@TypeConverters(Converters::class)
abstract class InstantsNotesDatabase : RoomDatabase() {
    abstract fun noteDao(): NoteDao
    abstract fun widgetConfigDao(): WidgetConfigDao

    suspend fun seedIfEmpty() {
        if (noteDao().countNotes() > 0) return
        DefaultWidgets.seedNotes.forEach { seed ->
            noteDao().upsertNote(seed.note)
            if (seed.items.isNotEmpty()) {
                noteDao().upsertChecklistItems(seed.items)
            }
        }
    }

    companion object {
        @Volatile
        private var INSTANCE: InstantsNotesDatabase? = null

        fun getInstance(context: Context): InstantsNotesDatabase {
            return INSTANCE ?: synchronized(this) {
                INSTANCE ?: Room.databaseBuilder(
                    context.applicationContext,
                    InstantsNotesDatabase::class.java,
                    "instants_notes.db"
                ).build().also { INSTANCE = it }
            }
        }
    }
}
`,
    },
    {
      path: 'app/src/main/java/com/instantsnotes/app/data/preferences/AppPreferences.kt',
      category: 'Préférences',
      language: 'kotlin',
      summary: 'Stockage DataStore des préférences globales (thème, sauvegarde auto, note par défaut).',
      content: `package com.instantsnotes.app.data.preferences

import android.content.Context
import androidx.datastore.core.DataStore
import androidx.datastore.preferences.core.Preferences
import androidx.datastore.preferences.core.booleanPreferencesKey
import androidx.datastore.preferences.core.edit
import androidx.datastore.preferences.core.stringPreferencesKey
import androidx.datastore.preferences.preferencesDataStore
import com.instantsnotes.app.domain.model.AppThemeMode
import kotlinx.coroutines.flow.Flow
import kotlinx.coroutines.flow.map

private val Context.dataStore: DataStore<Preferences> by preferencesDataStore(name = "instants_prefs")

class AppPreferences(private val context: Context) {
    private object Keys {
        val THEME_MODE = stringPreferencesKey("theme_mode")
        val AUTO_SAVE = booleanPreferencesKey("auto_save_enabled")
        val DEFAULT_WIDGET_STYLE = stringPreferencesKey("default_widget_style")
    }

    val themeMode: Flow<AppThemeMode> = context.dataStore.data.map { prefs ->
        val raw = prefs[Keys.THEME_MODE] ?: AppThemeMode.SYSTEM.name
        runCatching { AppThemeMode.valueOf(raw) }.getOrDefault(AppThemeMode.SYSTEM)
    }

    val autoSaveEnabled: Flow<Boolean> = context.dataStore.data.map { prefs ->
        prefs[Keys.AUTO_SAVE] ?: true
    }

    suspend fun setThemeMode(mode: AppThemeMode) {
        context.dataStore.edit { prefs ->
            prefs[Keys.THEME_MODE] = mode.name
        }
    }

    suspend fun setAutoSave(enabled: Boolean) {
        context.dataStore.edit { prefs ->
            prefs[Keys.AUTO_SAVE] = enabled
        }
    }
}
`,
    },
    {
      path: 'app/src/main/java/com/instantsnotes/app/data/repository/NotesRepository.kt',
      category: 'Base Room',
      language: 'kotlin',
      summary: 'Repository central qui persiste dans Room et synchronise automatiquement tous les widgets.',
      content: `package com.instantsnotes.app.data.repository

import android.content.Context
import com.instantsnotes.app.data.local.ChecklistItemEntity
import com.instantsnotes.app.data.local.InstantsNotesDatabase
import com.instantsnotes.app.data.local.NoteEntity
import com.instantsnotes.app.data.local.NoteWithItems
import com.instantsnotes.app.data.local.WidgetConfigEntity
import com.instantsnotes.app.widget.WidgetUpdater
import kotlinx.coroutines.flow.Flow
import java.util.UUID

class NotesRepository(
    private val context: Context,
    private val database: InstantsNotesDatabase
) {
    private val noteDao = database.noteDao()
    private val widgetDao = database.widgetConfigDao()

    val notes: Flow<List<NoteWithItems>> = noteDao.observeAllNotes()
    val widgets: Flow<List<WidgetConfigEntity>> = widgetDao.observeAllWidgets()

    suspend fun ensureSeeded() {
        database.seedIfEmpty()
    }

    suspend fun getNoteWithItems(noteId: String): NoteWithItems? =
        noteDao.getNoteWithItems(noteId)

    suspend fun saveNote(note: NoteEntity) {
        val updated = note.copy(updatedAt = System.currentTimeMillis())
        noteDao.upsertNote(updated)
        WidgetUpdater.updateWidgetsForNote(context, updated.id)
    }

    suspend fun createAndSaveNote(title: String, content: String, mode: com.instantsnotes.app.domain.model.ContentMode): NoteEntity {
        val note = NoteEntity(
            id = UUID.randomUUID().toString(),
            title = title.ifBlank { "Nouvelle note" },
            content = content,
            mode = mode
        )
        noteDao.upsertNote(note)
        return note
    }

    suspend fun deleteNote(noteId: String) {
        val impactedWidgets = widgetDao.getWidgetsForNote(noteId)
        noteDao.deleteNoteById(noteId)
        impactedWidgets.forEach {
            WidgetUpdater.updateWidgetById(context, it.appWidgetId)
        }
    }

    suspend fun addChecklistItem(noteId: String, text: String, sortOrder: Int) {
        if (text.isBlank()) return
        noteDao.upsertChecklistItem(
            ChecklistItemEntity(
                id = UUID.randomUUID().toString(),
                noteId = noteId,
                text = text.trim(),
                isDone = false,
                sortOrder = sortOrder
            )
        )
        noteDao.touchNote(noteId)
        WidgetUpdater.updateWidgetsForNote(context, noteId)
    }

    suspend fun toggleChecklistItem(noteId: String, itemId: String) {
        noteDao.toggleChecklistItem(itemId)
        noteDao.touchNote(noteId)
        WidgetUpdater.updateWidgetsForNote(context, noteId)
    }

    suspend fun deleteChecklistItem(noteId: String, itemId: String) {
        noteDao.deleteChecklistItem(itemId)
        noteDao.touchNote(noteId)
        WidgetUpdater.updateWidgetsForNote(context, noteId)
    }

    suspend fun saveWidgetConfig(config: WidgetConfigEntity) {
        widgetDao.upsertWidgetConfig(config.copy(updatedAt = System.currentTimeMillis()))
        WidgetUpdater.updateWidgetById(context, config.appWidgetId)
    }

    suspend fun getWidgetConfig(appWidgetId: Int): WidgetConfigEntity? =
        widgetDao.getWidgetConfig(appWidgetId)

    suspend fun deleteWidgetConfig(appWidgetId: Int) {
        widgetDao.deleteWidgetConfig(appWidgetId)
    }
}
`,
    },
  ];
}
