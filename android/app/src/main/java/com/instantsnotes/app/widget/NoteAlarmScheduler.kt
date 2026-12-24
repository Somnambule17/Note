package com.instantsnotes.app.widget

import android.app.AlarmManager
import android.app.NotificationChannel
import android.app.NotificationManager
import android.app.PendingIntent
import android.content.BroadcastReceiver
import android.content.Context
import android.content.Intent
import android.os.Build
import androidx.core.app.NotificationCompat
import androidx.core.app.NotificationManagerCompat
import com.instantsnotes.app.QuickNoteActivity
import com.instantsnotes.app.data.NoteDatabase
import com.instantsnotes.app.model.ContentMode
import kotlinx.coroutines.CoroutineScope
import kotlinx.coroutines.Dispatchers
import kotlinx.coroutines.SupervisorJob
import kotlinx.coroutines.launch

object NoteAlarmScheduler {
    const val CHANNEL_ID = "instants_notes_alarms"
    const val ACTION_FIRE_ALARM = "com.instantsnotes.app.ACTION_FIRE_ALARM"
    const val EXTRA_ALARM_NOTE_ID = "extra_alarm_note_id"

    fun ensureChannel(context: Context) {
        if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.O) {
            val channel = NotificationChannel(
                CHANNEL_ID,
                "Rappels de notes",
                NotificationManager.IMPORTANCE_HIGH
            ).apply {
                description = "Notifications d'alarme programmées sur vos notes, listes et dessins."
                enableVibration(true)
            }
            val nm = context.getSystemService(NotificationManager::class.java)
            nm?.createNotificationChannel(channel)
        }
    }

    private fun buildPendingIntent(context: Context, noteId: String): PendingIntent {
        val intent = Intent(context, NoteAlarmReceiver::class.java).apply {
            action = ACTION_FIRE_ALARM
            putExtra(EXTRA_ALARM_NOTE_ID, noteId)
        }
        return PendingIntent.getBroadcast(
            context,
            noteId.hashCode(),
            intent,
            PendingIntent.FLAG_UPDATE_CURRENT or PendingIntent.FLAG_IMMUTABLE
        )
    }

    fun schedule(context: Context, noteId: String, triggerAtMillis: Long) {
        cancel(context, noteId)
        if (triggerAtMillis <= System.currentTimeMillis()) return

        ensureChannel(context)
        val alarmManager = context.getSystemService(AlarmManager::class.java) ?: return
        val pending = buildPendingIntent(context, noteId)

        runCatching {
            val canExact = Build.VERSION.SDK_INT < Build.VERSION_CODES.S ||
                alarmManager.canScheduleExactAlarms()
            if (canExact) {
                alarmManager.setExactAndAllowWhileIdle(
                    AlarmManager.RTC_WAKEUP,
                    triggerAtMillis,
                    pending
                )
            } else {
                alarmManager.setAndAllowWhileIdle(
                    AlarmManager.RTC_WAKEUP,
                    triggerAtMillis,
                    pending
                )
            }
        }.onFailure {
            runCatching {
                alarmManager.setAndAllowWhileIdle(
                    AlarmManager.RTC_WAKEUP,
                    triggerAtMillis,
                    pending
                )
            }
        }
    }

    fun cancel(context: Context, noteId: String) {
        val alarmManager = context.getSystemService(AlarmManager::class.java) ?: return
        val pending = buildPendingIntent(context, noteId)
        alarmManager.cancel(pending)
        pending.cancel()
    }

    fun rescheduleAll(context: Context) {
        val appContext = context.applicationContext
        CoroutineScope(SupervisorJob() + Dispatchers.IO).launch {
            val db = NoteDatabase.getInstance(appContext)
            val now = System.currentTimeMillis()
            db.noteDao().getScheduledAlarms(now).forEach { note ->
                val target = note.reminderAt ?: return@forEach
                schedule(appContext, note.id, target)
            }
        }
    }
}

class NoteAlarmReceiver : BroadcastReceiver() {
    override fun onReceive(context: Context, intent: Intent) {
        val noteId = intent.getStringExtra(NoteAlarmScheduler.EXTRA_ALARM_NOTE_ID) ?: return
        val pending = goAsync()
        CoroutineScope(SupervisorJob() + Dispatchers.IO).launch {
            try {
                NoteAlarmScheduler.ensureChannel(context)
                val db = NoteDatabase.getInstance(context)
                val noteWithItems = db.noteDao().getNoteWithItems(noteId)
                if (noteWithItems != null) {
                    val title = when (noteWithItems.note.mode) {
                        ContentMode.LIST -> "Rappel · Liste"
                        ContentMode.DRAWING -> "Rappel · Dessin"
                        ContentMode.NOTE -> "Rappel · Note"
                    }
                    val body = when (noteWithItems.note.mode) {
                        ContentMode.LIST -> {
                            val first = noteWithItems.sortedItems.firstOrNull { !it.isDone }?.text
                                ?: noteWithItems.sortedItems.firstOrNull()?.text
                            first ?: "${noteWithItems.remainingCount} tâche(s) restante(s)"
                        }
                        ContentMode.DRAWING -> "Appuyez pour ouvrir votre dessin."
                        ContentMode.NOTE -> noteWithItems.note.content.ifBlank { "Appuyez pour ouvrir votre note." }
                    }

                    val openIntent = Intent(context, QuickNoteActivity::class.java).apply {
                        flags = Intent.FLAG_ACTIVITY_NEW_TASK or Intent.FLAG_ACTIVITY_CLEAR_TOP
                        putExtra(NotesWidgetActions.EXTRA_NOTE_ID, noteId)
                    }
                    val openPending = PendingIntent.getActivity(
                        context,
                        noteId.hashCode() + 7,
                        openIntent,
                        PendingIntent.FLAG_UPDATE_CURRENT or PendingIntent.FLAG_IMMUTABLE
                    )

                    val notification = NotificationCompat.Builder(context, NoteAlarmScheduler.CHANNEL_ID)
                        .setSmallIcon(android.R.drawable.ic_lock_idle_alarm)
                        .setContentTitle(title)
                        .setContentText(body)
                        .setStyle(NotificationCompat.BigTextStyle().bigText(body))
                        .setPriority(NotificationCompat.PRIORITY_HIGH)
                        .setCategory(NotificationCompat.CATEGORY_ALARM)
                        .setAutoCancel(true)
                        .setContentIntent(openPending)
                        .build()

                    runCatching {
                        NotificationManagerCompat.from(context).notify(noteId.hashCode(), notification)
                    }
                    // Réinitialise l'alarme une fois déclenchée
                    db.noteDao().updateReminderAt(noteId, null)
                }
            } finally {
                pending.finish()
            }
        }
    }
}
