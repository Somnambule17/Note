package com.instantsnotes.app.data

import android.content.Context
import androidx.room.Dao
import androidx.room.Database
import androidx.room.Embedded
import androidx.room.Entity
import androidx.room.ForeignKey
import androidx.room.Index
import androidx.room.Insert
import androidx.room.OnConflictStrategy
import androidx.room.PrimaryKey
import androidx.room.Query
import androidx.room.Relation
import androidx.room.Room
import androidx.room.RoomDatabase
import androidx.room.Transaction
import androidx.room.TypeConverter
import androidx.room.TypeConverters
import com.instantsnotes.app.model.ContentMode
import com.instantsnotes.app.model.GlassConfig
import com.instantsnotes.app.model.GlassStyle
import com.instantsnotes.app.model.WidgetConfig
import com.instantsnotes.app.model.WidgetFormat
import kotlinx.coroutines.flow.Flow

@Entity(tableName = "notes")
data class NoteEntity(
    @PrimaryKey val id: String,
    val title: String,
    val content: String,
    val mode: ContentMode,
    val drawingBase64: String? = null,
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
    val blurSaturation: Int = 160,
    val glassStyle: GlassStyle = GlassStyle.DARK,
    val colorMode: String = "GRADIENT",
    val glassTintHex: String = "#152036",
    val glassTintEndHex: String = "#070B14",
    val gradientAngle: Int = 140,
    val luminousBorder: Boolean = true,
    val borderIntensity: Int = 62,
    val borderWidthDp: Float = 1.2f,
    val iridescent: Boolean = true,
    val iridescentIntensity: Int = 38,
    val reflectionEnabled: Boolean = true,
    val reflectionIntensity: Int = 54,
    val grainEnabled: Boolean = false,
    val grainIntensity: Int = 20,
    val cornerRadiusDp: Int = 24,
    val shadowElevation: Int = 48,
    val textColorHex: String = "#F8FAFC",
    val textSizeSp: Int = 14,
    val updatedAt: Long = System.currentTimeMillis()
) {
    fun toModel(): WidgetConfig = WidgetConfig(
        id = appWidgetId,
        name = name,
        format = format,
        noteId = noteId,
        contentMode = contentMode,
        glass = GlassConfig(
            transparency = transparency,
            blur = blur,
            blurSaturation = blurSaturation,
            glassStyle = glassStyle,
            colorMode = colorMode,
            glassTintHex = glassTintHex,
            glassTintEndHex = glassTintEndHex,
            gradientAngle = gradientAngle,
            luminousBorder = luminousBorder,
            borderIntensity = borderIntensity,
            borderWidthDp = borderWidthDp,
            iridescent = iridescent,
            iridescentIntensity = iridescentIntensity,
            reflectionEnabled = reflectionEnabled,
            reflectionIntensity = reflectionIntensity,
            grainEnabled = grainEnabled,
            grainIntensity = grainIntensity,
            cornerRadiusDp = cornerRadiusDp,
            shadowElevation = shadowElevation,
            textColorHex = textColorHex,
            textSizeSp = textSizeSp
        ),
        updatedAt = updatedAt
    )

    companion object {
        fun fromModel(model: WidgetConfig): WidgetConfigEntity = WidgetConfigEntity(
            appWidgetId = model.id,
            name = model.name,
            format = model.format,
            noteId = model.noteId,
            contentMode = model.contentMode,
            transparency = model.glass.transparency,
            blur = model.glass.blur,
            blurSaturation = model.glass.blurSaturation,
            glassStyle = model.glass.glassStyle,
            colorMode = model.glass.colorMode,
            glassTintHex = model.glass.glassTintHex,
            glassTintEndHex = model.glass.glassTintEndHex,
            gradientAngle = model.glass.gradientAngle,
            luminousBorder = model.glass.luminousBorder,
            borderIntensity = model.glass.borderIntensity,
            borderWidthDp = model.glass.borderWidthDp,
            iridescent = model.glass.iridescent,
            iridescentIntensity = model.glass.iridescentIntensity,
            reflectionEnabled = model.glass.reflectionEnabled,
            reflectionIntensity = model.glass.reflectionIntensity,
            grainEnabled = model.glass.grainEnabled,
            grainIntensity = model.glass.grainIntensity,
            cornerRadiusDp = model.glass.cornerRadiusDp,
            shadowElevation = model.glass.shadowElevation,
            textColorHex = model.glass.textColorHex,
            textSizeSp = model.glass.textSizeSp,
            updatedAt = model.updatedAt
        )
    }
}

class Converters {
    @TypeConverter
    fun fromContentMode(value: ContentMode): String = value.name

    @TypeConverter
    fun toContentMode(value: String): ContentMode =
        runCatching { ContentMode.valueOf(value) }.getOrDefault(ContentMode.NOTE)

    @TypeConverter
    fun fromWidgetFormat(value: WidgetFormat): String = value.name

    @TypeConverter
    fun toWidgetFormat(value: String): WidgetFormat =
        runCatching { WidgetFormat.valueOf(value) }.getOrDefault(WidgetFormat.W2X2)

    @TypeConverter
    fun fromGlassStyle(value: GlassStyle): String = value.name

    @TypeConverter
    fun toGlassStyle(value: String): GlassStyle =
        runCatching { GlassStyle.valueOf(value) }.getOrDefault(GlassStyle.DARK)
}

@Dao
interface NoteDao {
    @Transaction
    @Query("SELECT * FROM notes ORDER BY isPinned DESC, updatedAt DESC")
    fun observeAllNotes(): Flow<List<NoteWithItems>>

    @Transaction
    @Query("SELECT * FROM notes ORDER BY isPinned DESC, updatedAt DESC")
    suspend fun getAllNotesSnapshot(): List<NoteWithItems>

    @Transaction
    @Query("SELECT * FROM notes WHERE id = :noteId LIMIT 1")
    suspend fun getNoteWithItems(noteId: String): NoteWithItems?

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
abstract class NoteDatabase : RoomDatabase() {
    abstract fun noteDao(): NoteDao
    abstract fun widgetConfigDao(): WidgetConfigDao

    suspend fun seedIfEmpty() {
        if (noteDao().countNotes() > 0) return
        val now = System.currentTimeMillis()
        noteDao().upsertNote(
            NoteEntity(
                id = "note-courses",
                title = "Courses de la semaine",
                content = "Passer au marché samedi matin.",
                mode = ContentMode.LIST,
                isPinned = true,
                createdAt = now,
                updatedAt = now
            )
        )
        noteDao().upsertChecklistItems(
            listOf(
                ChecklistItemEntity("c1", "note-courses", "Pain au levain", true, 0),
                ChecklistItemEntity("c2", "note-courses", "Tomates grappes et basilic", false, 1),
                ChecklistItemEntity("c3", "note-courses", "Café en grains", false, 2),
                ChecklistItemEntity("c4", "note-courses", "Citrons bio", false, 3)
            )
        )
        noteDao().upsertNote(
            NoteEntity(
                id = "note-idees",
                title = "Mémo rapide",
                content = "Toutes vos notes et réglages Liquid Glass restent stockés localement sur votre téléphone.",
                mode = ContentMode.NOTE,
                isPinned = false,
                createdAt = now - 60_000L,
                updatedAt = now - 60_000L
            )
        )
    }

    companion object {
        @Volatile
        private var INSTANCE: NoteDatabase? = null

        fun getInstance(context: Context): NoteDatabase {
            return INSTANCE ?: synchronized(this) {
                INSTANCE ?: Room.databaseBuilder(
                    context.applicationContext,
                    NoteDatabase::class.java,
                    "instants_notes.db"
                ).build().also { INSTANCE = it }
            }
        }
    }
}
