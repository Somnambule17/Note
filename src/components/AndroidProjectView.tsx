import { useMemo, useState } from 'react';
import { Check, Copy, Download, FileCode, Search } from 'lucide-react';
import { buildAndroidProjectFiles } from '../androidProject/generateProject';
import type { AndroidProjectFile, Note, WidgetConfig } from '../types/instants';

interface AndroidProjectViewProps {
  notes: Note[];
  widgets: WidgetConfig[];
  onDownloadZip: () => void;
}

const CATEGORIES: Array<'Tous' | AndroidProjectFile['category']> = [
  'Tous',
  'Gradle & CI',
  'Base Room',
  'Préférences',
  'Widgets Glance',
  'Liquid Glass',
  'Écrans Compose',
  'Ressources XML',
];

export function AndroidProjectView({
  notes,
  widgets,
  onDownloadZip,
}: AndroidProjectViewProps) {
  const files = useMemo(
    () => buildAndroidProjectFiles(notes, widgets),
    [notes, widgets]
  );

  const [category, setCategory] = useState<'Tous' | AndroidProjectFile['category']>('Tous');
  const [search, setSearch] = useState('');
  const [selectedPath, setSelectedPath] = useState<string>(
    'app/src/main/java/com/instantsnotes/app/widget/glass/LiquidGlassRenderer.kt'
  );
  const [copied, setCopied] = useState(false);

  const filteredFiles = files.filter((f) => {
    if (category !== 'Tous' && f.category !== category) return false;
    if (!search.trim()) return true;
    const q = search.toLowerCase();
    return (
      f.path.toLowerCase().includes(q) || f.summary.toLowerCase().includes(q)
    );
  });

  const activeFile =
    files.find((f) => f.path === selectedPath) || filteredFiles[0] || files[0];

  const handleCopy = async () => {
    if (!activeFile) return;
    await navigator.clipboard.writeText(activeFile.content);
    setCopied(true);
    window.setTimeout(() => setCopied(false), 1800);
  };

  const handleDownloadSingle = () => {
    if (!activeFile) return;
    const name = activeFile.path.split('/').pop() || 'file.txt';
    const blob = new Blob([activeFile.content], { type: 'text/plain;charset=utf-8' });
    const url = URL.createObjectURL(blob);
    const link = document.createElement('a');
    link.href = url;
    link.download = name;
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
    window.setTimeout(() => URL.revokeObjectURL(url), 800);
  };

  return (
    <div className="space-y-8 animate-panel-in">
      {/* Header + Honest APK build explanation */}
      <div className="flex flex-col md:flex-row md:items-end justify-between gap-4">
        <div className="space-y-2 max-w-2xl">
          <h1 className="text-2xl sm:text-3xl font-bold tracking-tight text-slate-900 dark:text-slate-100">
            Projet Android Kotlin complet ({files.length} fichiers)
          </h1>
          <p className="text-sm text-slate-600 dark:text-slate-400 leading-relaxed">
            Ce navigateur ne dispose pas du SDK Android ni de Gradle pour générer un binaire APK
            directement. En revanche, l’archive ZIP ci-dessous contient un vrai projet Android
            Studio (Kotlin 2.0, Jetpack Compose, Glance 1.1.1, Room, DataStore) incluant un
            workflow GitHub Actions prêt à compiler votre APK.
          </p>
        </div>

        <button
          type="button"
          onClick={onDownloadZip}
          className="inline-flex items-center gap-2 px-5 py-2.5 rounded-lg bg-[#0F5CE0] hover:bg-[#0D4EC2] dark:bg-[#4C8DFF] dark:text-[#0B1018] text-white text-sm font-semibold whitespace-nowrap shrink-0 self-start md:self-auto cursor-pointer"
        >
          <Download className="w-4 h-4" />
          Télécharger le ZIP Android
        </button>
      </div>

      {/* Build steps */}
      <section className="grid grid-cols-1 md:grid-cols-2 gap-6 border-y border-slate-200 dark:border-slate-800 py-6">
        <div className="space-y-2">
          <h2 className="text-base font-semibold text-slate-900 dark:text-slate-100">
            01. Compiler en local avec Android Studio
          </h2>
          <ol className="text-sm text-slate-600 dark:text-slate-400 space-y-1.5 list-decimal list-inside leading-relaxed">
            <li>Décompressez <code className="font-mono text-xs">InstantsNotes-Android-Kotlin.zip</code>.</li>
            <li>Ouvrez le dossier dans Android Studio Ladybug (2024.2+) avec JDK 17.</li>
            <li>Laissez Gradle synchroniser les dépendances (Room, Glance, Compose).</li>
            <li>Lancez <strong>Build → Build APK(s)</strong> pour récupérer l’APK installable.</li>
          </ol>
        </div>
        <div className="space-y-2">
          <h2 className="text-base font-semibold text-slate-900 dark:text-slate-100">
            02. Compiler sans Android Studio (GitHub Actions)
          </h2>
          <ol className="text-sm text-slate-600 dark:text-slate-400 space-y-1.5 list-decimal list-inside leading-relaxed">
            <li>Importez le dossier extrait dans un dépôt GitHub.</li>
            <li>Ouvrez l’onglet <strong>Actions</strong> et sélectionnez <strong>Compiler APK Instants Notes</strong>.</li>
            <li>Le workflow <code className="font-mono text-xs">build-apk.yml</code> exécute <code className="font-mono text-xs">gradle :app:assembleDebug</code>.</li>
            <li>Téléchargez l’artefact <code className="font-mono text-xs">instants-notes-debug-apk</code>.</li>
          </ol>
        </div>
      </section>

      {/* Honest Android Liquid Glass capability matrix */}
      <section className="space-y-3">
        <h2 className="text-lg font-bold text-slate-900 dark:text-slate-100">
          Réalité technique Liquid Glass sur Android
        </h2>
        <div className="overflow-x-auto rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#121926]">
          <table className="w-full text-sm">
            <thead>
              <tr className="border-b border-slate-200 dark:border-slate-800 text-left text-xs font-medium text-slate-500 dark:text-slate-400">
                <th className="py-3 px-4">Effet demandé</th>
                <th className="py-3 px-4">Application Compose</th>
                <th className="py-3 px-4">Widget natif (Glance / RemoteViews)</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100 dark:divide-slate-800/80 text-slate-700 dark:text-slate-300">
              <tr>
                <td className="py-3 px-4 font-medium">Transparence 0–100 %</td>
                <td className="py-3 px-4">Oui (canal alpha natif)</td>
                <td className="py-3 px-4">Oui (alpha réel dans le bitmap ARGB)</td>
              </tr>
              <tr>
                <td className="py-3 px-4 font-medium">Flou temps réel du fond d’écran</td>
                <td className="py-3 px-4">Oui sur Android 12+ (RenderEffect)</td>
                <td className="py-3 px-4">Non autorisé par Android pour les widgets tiers (remplacé par un reflet spéculaire doux)</td>
              </tr>
              <tr>
                <td className="py-3 px-4 font-medium">Bordure lumineuse &amp; arrondis</td>
                <td className="py-3 px-4">Oui (Brush.linearGradient)</td>
                <td className="py-3 px-4">Oui (LinearGradient + drawRoundRect haute densité)</td>
              </tr>
              <tr>
                <td className="py-3 px-4 font-medium">Cases à cocher interactives</td>
                <td className="py-3 px-4">Oui (Checkbox Compose + Room Flow)</td>
                <td className="py-3 px-4">Oui sans ouvrir l’app (ActionCallback Glance)</td>
              </tr>
              <tr>
                <td className="py-3 px-4 font-medium">Édition directe</td>
                <td className="py-3 px-4">Oui (éditeur complet)</td>
                <td className="py-3 px-4">Oui via dialogue transparent QuickEditActivity</td>
              </tr>
            </tbody>
          </table>
        </div>
      </section>

      {/* File explorer */}
      <section className="space-y-4">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
          <div className="flex flex-wrap items-center gap-1.5">
            {CATEGORIES.map((cat) => (
              <button
                key={cat}
                type="button"
                onClick={() => setCategory(cat)}
                className={`px-3 py-1.5 rounded-md text-xs font-medium transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                  category === cat
                    ? 'bg-slate-900 text-white dark:bg-slate-100 dark:text-slate-900'
                    : 'bg-slate-200/70 dark:bg-slate-800/70 text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-slate-100'
                }`}
              >
                {cat}
              </button>
            ))}
          </div>

          <div className="relative w-full sm:w-64">
            <Search className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" />
            <input
              type="text"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder="Filtrer les fichiers…"
              className="w-full pl-9 pr-3 py-1.5 text-xs rounded-lg bg-white dark:bg-[#121926] border border-slate-200 dark:border-slate-800 text-slate-900 dark:text-slate-100"
            />
          </div>
        </div>

        <div className="grid grid-cols-1 lg:grid-cols-12 rounded-2xl border border-slate-200 dark:border-slate-800 overflow-hidden bg-white dark:bg-[#121926]">
          {/* Sidebar list */}
          <div className="lg:col-span-4 border-b lg:border-b-0 lg:border-r border-slate-200 dark:border-slate-800 max-h-[520px] overflow-y-auto code-scroll divide-y divide-slate-100 dark:divide-slate-800/70">
            {filteredFiles.map((file) => {
              const fileName = file.path.split('/').pop();
              const isSelected = activeFile?.path === file.path;
              return (
                <button
                  key={file.path}
                  type="button"
                  onClick={() => setSelectedPath(file.path)}
                  className={`w-full text-left px-4 py-3 transition-colors cursor-pointer ${
                    isSelected
                      ? 'bg-blue-50/80 dark:bg-blue-950/30 text-[#0F5CE0] dark:text-[#4C8DFF]'
                      : 'hover:bg-slate-50 dark:hover:bg-slate-800/40 text-slate-700 dark:text-slate-300'
                  }`}
                >
                  <div className="flex items-center gap-2">
                    <FileCode className="w-3.5 h-3.5 shrink-0 opacity-75" />
                    <span className="font-mono text-xs font-medium truncate">
                      {fileName}
                    </span>
                  </div>
                  <p className="mt-1 text-[11px] text-slate-500 dark:text-slate-400 line-clamp-1">
                    {file.summary}
                  </p>
                </button>
              );
            })}
          </div>

          {/* Code pane */}
          <div className="lg:col-span-8 flex flex-col bg-[#0D131F] text-slate-100">
            {activeFile && (
              <>
                <div className="flex flex-wrap items-center justify-between gap-2 px-4 py-3 border-b border-slate-800">
                  <div className="min-w-0">
                    <p className="font-mono text-xs text-slate-200 truncate">
                      {activeFile.path}
                    </p>
                    <p className="text-[11px] text-slate-400 mt-0.5 truncate">
                      {activeFile.summary}
                    </p>
                  </div>
                  <div className="flex items-center gap-2 shrink-0">
                    <button
                      type="button"
                      onClick={handleCopy}
                      className="inline-flex items-center gap-1.5 px-2.5 py-1.5 rounded-md bg-slate-800 hover:bg-slate-700 text-xs text-slate-200 whitespace-nowrap cursor-pointer"
                    >
                      {copied ? (
                        <>
                          <Check className="w-3.5 h-3.5 text-emerald-400" />
                          Copié
                        </>
                      ) : (
                        <>
                          <Copy className="w-3.5 h-3.5" />
                          Copier
                        </>
                      )}
                    </button>
                    <button
                      type="button"
                      onClick={handleDownloadSingle}
                      className="inline-flex items-center gap-1.5 px-2.5 py-1.5 rounded-md bg-slate-800 hover:bg-slate-700 text-xs text-slate-200 whitespace-nowrap cursor-pointer"
                    >
                      <Download className="w-3.5 h-3.5" />
                      Fichier
                    </button>
                  </div>
                </div>
                <pre className="p-4 text-[12px] leading-relaxed font-mono overflow-auto max-h-[468px] code-scroll text-slate-200">
                  <code>{activeFile.content}</code>
                </pre>
              </>
            )}
          </div>
        </div>
      </section>
    </div>
  );
}
