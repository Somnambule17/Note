package com.instantsnotes.app.ui

import android.Manifest
import android.app.DatePickerDialog
import android.app.TimePickerDialog
import android.content.Context
import android.content.pm.PackageManager
import android.os.Build
import androidx.activity.compose.rememberLauncherForActivityResult
import androidx.activity.result.contract.ActivityResultContracts
import androidx.compose.foundation.layout.Arrangement
import androidx.compose.foundation.layout.Row
import androidx.compose.material.icons.Icons
import androidx.compose.material.icons.filled.Close
import androidx.compose.material.icons.filled.Notifications
import androidx.compose.material3.AssistChip
import androidx.compose.material3.Icon
import androidx.compose.material3.IconButton
import androidx.compose.material3.MaterialTheme
import androidx.compose.material3.Text
import androidx.compose.runtime.Composable
import androidx.compose.ui.Alignment
import androidx.compose.ui.Modifier
import androidx.compose.ui.platform.LocalContext
import androidx.compose.ui.unit.dp
import androidx.core.content.ContextCompat
import java.text.SimpleDateFormat
import java.util.Calendar
import java.util.Date
import java.util.Locale

private fun openDateTimePicker(
    context: Context,
    initialMillis: Long?,
    onSelected: (Long) -> Unit
) {
    val cal = Calendar.getInstance()
    if (initialMillis != null && initialMillis > System.currentTimeMillis()) {
        cal.timeInMillis = initialMillis
    } else {
        cal.add(Calendar.HOUR_OF_DAY, 1)
        cal.set(Calendar.MINUTE, 0)
        cal.set(Calendar.SECOND, 0)
        cal.set(Calendar.MILLISECOND, 0)
    }

    DatePickerDialog(
        context,
        { _, year, month, dayOfMonth ->
            TimePickerDialog(
                context,
                { _, hourOfDay, minute ->
                    val chosen = Calendar.getInstance().apply {
                        set(Calendar.YEAR, year)
                        set(Calendar.MONTH, month)
                        set(Calendar.DAY_OF_MONTH, dayOfMonth)
                        set(Calendar.HOUR_OF_DAY, hourOfDay)
                        set(Calendar.MINUTE, minute)
                        set(Calendar.SECOND, 0)
                        set(Calendar.MILLISECOND, 0)
                    }
                    onSelected(chosen.timeInMillis)
                },
                cal.get(Calendar.HOUR_OF_DAY),
                cal.get(Calendar.MINUTE),
                true
            ).show()
        },
        cal.get(Calendar.YEAR),
        cal.get(Calendar.MONTH),
        cal.get(Calendar.DAY_OF_MONTH)
    ).show()
}

fun formatAlarmLabelFr(timestamp: Long): String =
    SimpleDateFormat("dd/MM HH:mm", Locale.FRANCE).format(Date(timestamp))

@Composable
fun NoteAlarmButton(
    reminderAt: Long?,
    onSetReminder: (Long?) -> Unit,
    modifier: Modifier = Modifier
) {
    val context = LocalContext.current
    val notifPermissionLauncher = rememberLauncherForActivityResult(
        contract = ActivityResultContracts.RequestPermission()
    ) {
        // Ouvre le sélecteur même si refusé ou accepté (l'alarme reste mémorisée).
        openDateTimePicker(context, reminderAt) { chosen -> onSetReminder(chosen) }
    }

    val launchPicker = {
        val needsPermission = Build.VERSION.SDK_INT >= Build.VERSION_CODES.TIRAMISU &&
            ContextCompat.checkSelfPermission(
                context,
                Manifest.permission.POST_NOTIFICATIONS
            ) != PackageManager.PERMISSION_GRANTED
        if (needsPermission) {
            notifPermissionLauncher.launch(Manifest.permission.POST_NOTIFICATIONS)
        } else {
            openDateTimePicker(context, reminderAt) { chosen -> onSetReminder(chosen) }
        }
    }

    Row(
        modifier = modifier,
        verticalAlignment = Alignment.CenterVertically,
        horizontalArrangement = Arrangement.spacedBy(2.dp)
    ) {
        if (reminderAt != null && reminderAt > System.currentTimeMillis()) {
            AssistChip(
                onClick = launchPicker,
                label = { Text(formatAlarmLabelFr(reminderAt)) },
                leadingIcon = {
                    Icon(
                        Icons.Default.Notifications,
                        contentDescription = "Alarme programmée",
                        tint = MaterialTheme.colorScheme.primary
                    )
                },
                trailingIcon = {
                    IconButton(onClick = { onSetReminder(null) }) {
                        Icon(
                            Icons.Default.Close,
                            contentDescription = "Supprimer l'alarme"
                        )
                    }
                }
            )
        } else {
            IconButton(onClick = launchPicker) {
                Icon(
                    Icons.Default.Notifications,
                    contentDescription = "Ajouter une alarme"
                )
            }
        }
    }
}
