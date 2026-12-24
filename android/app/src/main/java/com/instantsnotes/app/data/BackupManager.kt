package com.instantsnotes.app.data

import android.content.Context
import android.content.Intent
import android.net.Uri
import kotlinx.coroutines.CoroutineScope
import kotlinx.coroutines.Dispatchers
import kotlinx.coroutines.Job
import kotlinx.coroutines.SupervisorJob
import kotlinx.coroutines.delay
import kotlinx.coroutines.launch
import kotlinx.coroutines.withContext

/**
 * Gère la sauvegarde automatique et la restauration manuelle via Storage Access Framework (SAF)
 * dans un fichier JSON unique contenant toutes les notes, listes, dessins et réglages.
 */
object BackupManager {
    const val DEFAULT_FILE_NAME = "instants_notes_sauvegarde.json"
    private val autoBackupScope = CoroutineScope(SupervisorJob() + Dispatchers.IO)
    @Volatile
    private var pendingAutoBackupJob: Job? = null

    fun takePersistablePermission(context: Context, uri: Uri, writable: Boolean) {
        val flags = Intent.FLAG_GRANT_READ_URI_PERMISSION or
            if (writable) Intent.FLAG_GRANT_WRITE_URI_PERMISSION else 0
        runCatching {
            context.contentResolver.takePersistableUriPermission(uri, flags)
        }
    }

    suspend fun writeBackupToUri(
        context: Context,
        uri: Uri,
        repository: NotesRepository
    ): Result<Long> = withContext(Dispatchers.IO) {
        runCatching {
            val payload = repository.exportBundleJson()
            val out = context.contentResolver.openOutputStream(uri, "wt")
                ?: error("Impossible d'ouvrir le fichier sélectionné en écriture.")
            out.use { stream ->
                stream.write(payload.toByteArray(Charsets.UTF_8))
                stream.flush()
            }
            val now = System.currentTimeMillis()
            ConfigStore.saveBackupLastSavedAt(context, now)
            now
        }
    }

    suspend fun readBackupFromUri(
        context: Context,
        uri: Uri,
        repository: NotesRepository
    ): Result<Int> = withContext(Dispatchers.IO) {
        val readResult = runCatching {
            val input = context.contentResolver.openInputStream(uri)
                ?: error("Impossible de lire le fichier sélectionné.")
            input.use { stream ->
                stream.bufferedReader(Charsets.UTF_8).readText()
            }
        }
        readResult.fold(
            onSuccess = { jsonText -> repository.importBundleJson(jsonText) },
            onFailure = { err -> Result.failure(err) }
        )
    }

    suspend fun autoBackupIfConfigured(
        context: Context,
        repository: NotesRepository
    ) {
        val rawUri = ConfigStore.loadBackupFileUri(context) ?: return
        val uri = runCatching { Uri.parse(rawUri) }.getOrNull() ?: return
        writeBackupToUri(context, uri, repository)
    }

    fun scheduleAutoBackup(context: Context, repository: NotesRepository) {
        val appContext = context.applicationContext
        pendingAutoBackupJob?.cancel()
        pendingAutoBackupJob = autoBackupScope.launch {
            delay(1_500L)
            autoBackupIfConfigured(appContext, repository)
        }
    }
}
