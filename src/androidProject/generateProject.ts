import JSZip from 'jszip';
import type { AndroidProjectFile, Note, WidgetConfig } from '../types/instants';

// Lecture directe des vrais fichiers du dépôt (source unique de vérité, identique à Somnambule17/Instants)
const rawAndroidFiles = import.meta.glob<string>(
  [
    '/android/README.md',
    '/android/build.gradle.kts',
    '/android/settings.gradle.kts',
    '/android/gradle.properties',
    '/android/app/build.gradle.kts',
    '/android/app/proguard-rules.pro',
    '/android/app/src/main/AndroidManifest.xml',
    '/android/app/src/main/java/**/*.kt',
    '/android/app/src/main/res/**/*.xml',
    '/.github/workflows/build-apk.yml',
  ],
  { query: '?raw', import: 'default', eager: true }
);

function categorizePath(path: string): AndroidProjectFile['category'] {
  if (path.startsWith('.github/') || path.endsWith('.gradle.kts') || path.endsWith('gradle.properties') || path.endsWith('proguard-rules.pro') || path.endsWith('README.md')) {
    return 'Gradle & CI';
  }
  if (path.includes('/model/') || path.includes('NoteDatabase.kt') || path.includes('NotesRepository.kt')) {
    return 'Base Room';
  }
  if (path.includes('ConfigStore.kt')) {
    return 'Préférences';
  }
  if (path.includes('GlassWidgetRenderer.kt')) {
    return 'Liquid Glass';
  }
  if (path.includes('/widget/')) {
    return 'Widgets Glance';
  }
  if (path.endsWith('Activity.kt')) {
    return 'Écrans Compose';
  }
  return 'Ressources XML';
}

function detectLanguage(path: string): AndroidProjectFile['language'] {
  if (path.endsWith('.kt') || path.endsWith('.kts')) return 'kotlin';
  if (path.endsWith('.xml')) return 'xml';
  if (path.endsWith('.yml') || path.endsWith('.yaml')) return 'yaml';
  if (path.endsWith('.properties')) return 'properties';
  if (path.endsWith('.md')) return 'markdown';
  if (path.endsWith('.pro')) return 'proguard';
  return 'kotlin';
}

function summarizeFile(path: string): string {
  const summaries: Record<string, string> = {
    '.github/workflows/build-apk.yml': 'Workflow GitHub Actions compilant app-debug.apk (ubuntu-24.04, JDK 17, API 35, Gradle 8.9).',
    'android/README.md': 'Documentation du projet Android et de la compilation APK automatique.',
    'android/build.gradle.kts': 'Plugins Gradle Kotlin DSL (AGP 8.7.3, Kotlin 2.0.21, Compose, Serialization, KSP).',
    'android/settings.gradle.kts': 'Dépôts Google Maven et miroir GCS Maven Central.',
    'android/gradle.properties': 'Options JVM et AndroidX.',
    'android/app/build.gradle.kts': 'Configuration du module :app (Compose, Room, DataStore, Serialization).',
    'android/app/proguard-rules.pro': 'Règles de conservation Room et kotlinx.serialization.',
    'android/app/src/main/AndroidManifest.xml': 'Activités, popup translucide, 5 AppWidgetProviders et BootReceiver.',
    'android/app/src/main/java/com/instantsnotes/app/model/WidgetConfig.kt': 'Modèles @Serializable identiques au JSON du studio web.',
    'android/app/src/main/java/com/instantsnotes/app/data/NoteDatabase.kt': 'Base locale Room (notes, checklist_items, widget_configs).',
    'android/app/src/main/java/com/instantsnotes/app/data/ConfigStore.kt': 'Préférences DataStore et import/export JSON (pattern Instants).',
    'android/app/src/main/java/com/instantsnotes/app/data/BackupManager.kt': 'Sauvegarde auto SAF et restauration JSON des notes, listes, dessins et réglages.',
    'android/app/src/main/java/com/instantsnotes/app/data/NotesRepository.kt': 'Source unique de vérité + rafraîchissement automatique des widgets.',
    'android/app/src/main/res/xml/backup_rules.xml': 'Règles Auto Backup Android ≤ 11 (base Room + DataStore).',
    'android/app/src/main/res/xml/data_extraction_rules.xml': 'Règles cloud-backup et transfert Android 12+ (base Room + DataStore).',
    'android/app/src/main/java/com/instantsnotes/app/widget/GlassWidgetRenderer.kt': 'Moteur Canvas haute densité Liquid Glass (même base que Instants).',
    'android/app/src/main/java/com/instantsnotes/app/widget/NotesWidgetProvider.kt': '5 widgets AppWidgetProvider + RemoteViews redimensionnables et interactifs.',
    'android/app/src/main/java/com/instantsnotes/app/widget/BootReceiver.kt': 'Resynchronisation des widgets et alarmes après redémarrage.',
    'android/app/src/main/java/com/instantsnotes/app/widget/NoteAlarmScheduler.kt': 'Planification AlarmManager et notifications barre Android sur une note.',
    'android/app/src/main/java/com/instantsnotes/app/ui/NoteAlarmControls.kt': 'Sélecteur date/heure Compose et demande de permission POST_NOTIFICATIONS.',
    'android/app/src/main/java/com/instantsnotes/app/QuickNoteActivity.kt': 'Popup translucide d’édition rapide depuis un widget (pattern DayDetailActivity).',
    'android/app/src/main/java/com/instantsnotes/app/WidgetConfigActivity.kt': 'Écran de configuration à l’ajout ou reconfiguration d’un widget.',
    'android/app/src/main/java/com/instantsnotes/app/MainActivity.kt': 'Application Compose Material 3 en français (4 onglets + sauvegarde/import JSON).',
  };
  return summaries[path] || 'Fichier source natif Android.';
}

export function buildStudioExportJson(
  notes: Note[],
  widgets: WidgetConfig[],
  popupBgHex?: string | null
): string {
  const bundle = {
    version: 1,
    exportedAt: Date.now(),
    ...(popupBgHex ? { popupBgHex } : {}),
    notes: notes.map((n) => ({
      id: n.id,
      title: n.title,
      content: n.content,
      mode: n.mode,
      drawingBase64: n.drawingDataUrl
        ? n.drawingDataUrl.replace(/^data:image\/png;base64,/, '')
        : null,
      reminderAt: n.reminderAt ?? null,
      items: n.items.map((item, idx) => ({
        id: item.id,
        text: item.text,
        isDone: item.isDone,
        sortOrder: idx,
      })),
      isPinned: n.isPinned,
      createdAt: n.createdAt,
      updatedAt: n.updatedAt,
    })),
    widgets: widgets.map((w) => ({
      id: w.id,
      name: w.name,
      format: w.format,
      noteId: w.noteId,
      contentMode: w.contentMode,
      glass: {
        fullTransparent: w.glass.fullTransparent ?? false,
        transparency: w.glass.transparency,
        blur: w.glass.blur,
        blurSaturation: w.glass.blurSaturation ?? 0,
        glassStyle: w.glass.glassStyle,
        colorMode: w.glass.colorMode ?? 'GRADIENT',
        glassTintHex: w.glass.glassTintHex,
        glassTintEndHex: w.glass.glassTintEndHex ?? '#FFFFFF',
        gradientAngle: w.glass.gradientAngle ?? 180,
        luminousBorder: w.glass.luminousBorder,
        borderIntensity: w.glass.borderIntensity,
        borderWidthDp: w.glass.borderWidthDp ?? 1.2,
        iridescent: w.glass.iridescent ?? false,
        iridescentIntensity: w.glass.iridescentIntensity ?? 38,
        reflectionEnabled: w.glass.reflectionEnabled ?? false,
        reflectionIntensity: w.glass.reflectionIntensity ?? 54,
        grainEnabled: w.glass.grainEnabled ?? false,
        grainIntensity: w.glass.grainIntensity ?? 20,
        cornerRadiusDp: w.glass.cornerRadiusDp,
        shadowElevation: w.glass.shadowElevation,
        textColorHex: w.glass.textColorHex,
        textSizeSp: w.glass.textSizeSp,
      },
      updatedAt: w.updatedAt,
    })),
  };
  return JSON.stringify(bundle, null, 2);
}

export function downloadStudioConfigJson(notes: Note[], widgets: WidgetConfig[]): void {
  const content = buildStudioExportJson(notes, widgets);
  const blob = new Blob([content], { type: 'application/json;charset=utf-8' });
  const url = URL.createObjectURL(blob);
  const link = document.createElement('a');
  link.href = url;
  link.download = 'instants_notes_config.json';
  document.body.appendChild(link);
  link.click();
  document.body.removeChild(link);
  window.setTimeout(() => URL.revokeObjectURL(url), 1000);
}

export function buildAndroidProjectFiles(
  notes: Note[],
  widgets: WidgetConfig[]
): AndroidProjectFile[] {
  const repoFiles: AndroidProjectFile[] = Object.entries(rawAndroidFiles)
    .map(([rawPath, content]) => {
      const normalized = rawPath.replace(/^\/+/, '');
      return {
        path: normalized,
        category: categorizePath(normalized),
        language: detectLanguage(normalized),
        summary: summarizeFile(normalized),
        content,
      };
    })
    .sort((a, b) => a.path.localeCompare(b.path));

  // Ajoute le JSON de synchronisation live généré depuis l'état actuel du studio
  repoFiles.push({
    path: 'instants_notes_config.json',
    category: 'Préférences',
    language: 'markdown',
    summary: 'Bundle JSON synchronisé en direct à importer dans l’app Android (Personnalisation → Importer JSON).',
    content: buildStudioExportJson(notes, widgets),
  });

  return repoFiles;
}

export async function downloadAndroidProjectZip(
  notes: Note[],
  widgets: WidgetConfig[]
): Promise<{ fileName: string; fileCount: number }> {
  const files = buildAndroidProjectFiles(notes, widgets);
  const zip = new JSZip();

  for (const file of files) {
    zip.file(file.path, file.content);
  }

  const blob = await zip.generateAsync({ type: 'blob' });
  const fileName = 'InstantsNotes-Android-Kotlin.zip';
  const url = URL.createObjectURL(blob);
  const link = document.createElement('a');
  link.href = url;
  link.download = fileName;
  document.body.appendChild(link);
  link.click();
  document.body.removeChild(link);
  window.setTimeout(() => URL.revokeObjectURL(url), 1000);

  return { fileName, fileCount: files.length };
}
