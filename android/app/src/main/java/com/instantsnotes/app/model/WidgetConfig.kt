package com.instantsnotes.app.model

import kotlinx.serialization.SerialName
import kotlinx.serialization.Serializable

@Serializable
enum class WidgetFormat(val label: String, val cols: Int, val rows: Int) {
    @SerialName("1x1") W1X1("1 × 1", 1, 1),
    @SerialName("2x1") W2X1("2 × 1", 2, 1),
    @SerialName("2x2") W2X2("2 × 2", 2, 2),
    @SerialName("4x2") W4X2("4 × 2", 4, 2),
    @SerialName("4x4") W4X4("4 × 4", 4, 4);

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

@Serializable
enum class ContentMode {
    NOTE,
    LIST
}

@Serializable
enum class GlassStyle {
    LIGHT,
    DARK,
    TINTED
}

@Serializable
enum class AppThemeMode {
    SYSTEM,
    LIGHT,
    DARK
}

@Serializable
data class GlassConfig(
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

@Serializable
data class ChecklistItemRecord(
    val id: String,
    val text: String,
    val isDone: Boolean = false,
    val sortOrder: Int = 0
)

@Serializable
data class NoteRecord(
    val id: String,
    val title: String,
    val content: String = "",
    val mode: ContentMode = ContentMode.NOTE,
    val items: List<ChecklistItemRecord> = emptyList(),
    val isPinned: Boolean = false,
    val createdAt: Long = System.currentTimeMillis(),
    val updatedAt: Long = System.currentTimeMillis()
)

@Serializable
data class WidgetConfig(
    val id: Int = 0,
    val name: String = "Widget Note",
    val format: WidgetFormat = WidgetFormat.W2X2,
    val noteId: String? = null,
    val contentMode: ContentMode = ContentMode.NOTE,
    val glass: GlassConfig = GlassConfig(),
    val updatedAt: Long = System.currentTimeMillis()
)

@Serializable
data class StudioExportBundle(
    val version: Int = 1,
    val notes: List<NoteRecord> = emptyList(),
    val widgets: List<WidgetConfig> = emptyList()
)
