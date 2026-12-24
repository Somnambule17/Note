package com.instantsnotes.app.data

import android.content.Context
import androidx.datastore.core.DataStore
import androidx.datastore.preferences.core.Preferences
import androidx.datastore.preferences.core.booleanPreferencesKey
import androidx.datastore.preferences.core.edit
import androidx.datastore.preferences.core.longPreferencesKey
import androidx.datastore.preferences.core.stringPreferencesKey
import androidx.datastore.preferences.preferencesDataStore
import com.instantsnotes.app.model.AppThemeMode
import com.instantsnotes.app.model.GlassConfig
import com.instantsnotes.app.model.StudioExportBundle
import com.instantsnotes.app.model.WidgetConfig
import kotlinx.coroutines.flow.Flow
import kotlinx.coroutines.flow.first
import kotlinx.coroutines.flow.map
import kotlinx.serialization.encodeToString
import kotlinx.serialization.json.Json

private val Context.instantsDataStore: DataStore<Preferences> by preferencesDataStore(
    name = "instants_notes_prefs"
)

/**
 * Même philosophie que ConfigStore.kt dans Somnambule17/Instants :
 * stockage local persistant (DataStore Preferences) + import/export JSON direct depuis le studio web.
 */
object ConfigStore {
    private object Keys {
        val THEME_MODE = stringPreferencesKey("theme_mode")
        val AUTO_SAVE = booleanPreferencesKey("auto_save_enabled")
        val DEFAULT_GLASS_JSON = stringPreferencesKey("default_glass_json")
        val POPUP_BG_HEX = stringPreferencesKey("popup_bg_hex")
        val BACKUP_FILE_URI = stringPreferencesKey("backup_file_uri")
        val BACKUP_LAST_SAVED_AT = longPreferencesKey("backup_last_saved_at")
    }

    val json = Json {
        ignoreUnknownKeys = true
        encodeDefaults = true
        prettyPrint = true
    }

    fun observeThemeMode(context: Context): Flow<AppThemeMode> =
        context.instantsDataStore.data.map { prefs ->
            val raw = prefs[Keys.THEME_MODE] ?: AppThemeMode.SYSTEM.name
            runCatching { AppThemeMode.valueOf(raw) }.getOrDefault(AppThemeMode.SYSTEM)
        }

    suspend fun setThemeMode(context: Context, mode: AppThemeMode) {
        context.instantsDataStore.edit { prefs ->
            prefs[Keys.THEME_MODE] = mode.name
        }
    }

    fun observeAutoSave(context: Context): Flow<Boolean> =
        context.instantsDataStore.data.map { prefs -> prefs[Keys.AUTO_SAVE] ?: true }

    suspend fun setAutoSave(context: Context, enabled: Boolean) {
        context.instantsDataStore.edit { prefs ->
            prefs[Keys.AUTO_SAVE] = enabled
        }
    }

    suspend fun saveDefaultGlass(context: Context, glass: GlassConfig) {
        context.instantsDataStore.edit { prefs ->
            prefs[Keys.DEFAULT_GLASS_JSON] = json.encodeToString(glass)
        }
    }

    suspend fun loadDefaultGlass(context: Context): GlassConfig {
        val raw = context.instantsDataStore.data.first()[Keys.DEFAULT_GLASS_JSON]
            ?: return GlassConfig()
        return runCatching { json.decodeFromString<GlassConfig>(raw) }
            .getOrDefault(GlassConfig())
    }

    suspend fun savePopupBgHex(context: Context, hex: String) {
        context.instantsDataStore.edit { prefs ->
            prefs[Keys.POPUP_BG_HEX] = hex.uppercase()
        }
    }

    suspend fun loadPopupBgHex(context: Context): String {
        return context.instantsDataStore.data.first()[Keys.POPUP_BG_HEX] ?: "#101724"
    }

    fun observeBackupFileUri(context: Context): Flow<String?> =
        context.instantsDataStore.data.map { prefs -> prefs[Keys.BACKUP_FILE_URI] }

    suspend fun saveBackupFileUri(context: Context, uri: String?) {
        context.instantsDataStore.edit { prefs ->
            if (uri.isNullOrBlank()) {
                prefs.remove(Keys.BACKUP_FILE_URI)
            } else {
                prefs[Keys.BACKUP_FILE_URI] = uri
            }
        }
    }

    suspend fun loadBackupFileUri(context: Context): String? =
        context.instantsDataStore.data.first()[Keys.BACKUP_FILE_URI]

    fun observeBackupLastSavedAt(context: Context): Flow<Long?> =
        context.instantsDataStore.data.map { prefs -> prefs[Keys.BACKUP_LAST_SAVED_AT] }

    suspend fun saveBackupLastSavedAt(context: Context, timestamp: Long) {
        context.instantsDataStore.edit { prefs ->
            prefs[Keys.BACKUP_LAST_SAVED_AT] = timestamp
        }
    }

    fun decodeBundle(jsonText: String): Result<StudioExportBundle> = runCatching {
        json.decodeFromString<StudioExportBundle>(jsonText)
    }

    fun encodeBundle(bundle: StudioExportBundle): String = json.encodeToString(bundle)

    fun decodeWidgetConfig(jsonText: String): Result<WidgetConfig> = runCatching {
        json.decodeFromString<WidgetConfig>(jsonText)
    }
}
