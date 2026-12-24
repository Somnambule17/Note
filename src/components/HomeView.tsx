import { useRef, useState } from 'react';
import {
  Bell,
  CheckSquare,
  PenTool,
  Pin,
  Plus,
  Search,
  Trash2,
  ArrowRight,
  Download,
  Upload,
} from 'lucide-react';
import type { Note, WallpaperTheme, WidgetConfig, WidgetContentMode } from '../types/instants';
import { countRemainingTasks, formatAlarmTimeFr, formatRelativeTimeFr } from '../utils/glass';
import { LiquidGlassWidgetCard } from './LiquidGlassWidgetCard';

interface HomeViewProps {
  notes: Note[];
  widgets: WidgetConfig[];
  wallpaper: WallpaperTheme;
  onSelectWallpaper: (id: string) => void;
  wallpapers: WallpaperTheme[];
  onCreateNote: (mode: WidgetContentMode) => void;
  onOpenNote: (noteId: string) => void;
  onTogglePin: (noteId: string) => void;
  onDeleteNote: (noteId: string) => void;
  onToggleTask: (noteId: string, itemId: string) => void;
  onOpenWidgetCustomizer: (widgetId: number) => void;
  onOpenProjectTab: () => void;
  onDownloadZip: () => void;
  onExportBackup: () => void;
  onImportBackup: (file: File) => void;
}

export function HomeView({
  notes,
  widgets,
  wallpaper,
  wallpapers,
  onSelectWallpaper,
  onCreateNote,
  onOpenNote,
  onTogglePin,
  onDeleteNote,
  onToggleTask,
  onOpenWidgetCustomizer,
  onOpenProjectTab,
  onDownloadZip,
  onExportBackup,
  onImportBackup,
}: HomeViewProps) {
  const [query, setQuery] = useState('');
  const restoreInputRef = useRef<HTMLInputElement | null>(null);
  const [filter, setFilter] = useState<'all' | 'NOTE' | 'LIST' | 'DRAWING' | 'pinned'>('all');

  const filteredNotes = notes
    .filter((note) => {
      if (filter === 'NOTE' && note.mode !== 'NOTE') return false;
      if (filter === 'LIST' && note.mode !== 'LIST') return false;
      if (filter === 'DRAWING' && note.mode !== 'DRAWING') return false;
      if (filter === 'pinned' && !note.isPinned) return false;
      if (!query.trim()) return true;
      const q = query.toLowerCase();
      return (
        note.content.toLowerCase().includes(q) ||
        note.items.some((i) => i.text.toLowerCase().includes(q))
      );
    })
    .sort((a, b) => {
      if (a.isPinned !== b.isPinned) return a.isPinned ? -1 : 1;
      return b.updatedAt - a.updatedAt;
    });

  const totalRemainingTasks = notes.reduce(
    (sum, n) => sum + (n.mode === 'LIST' ? countRemainingTasks(n.items) : 0),
    0
  );

  const featuredWidgets = widgets.slice(0, 3);

  return (
    <div className="space-y-10 animate-panel-in">
      {/* Split Hero: Honest Android Project Studio + Live Liquid Glass Showcase */}
      <section className="grid grid-cols-1 lg:grid-cols-12 gap-8 items-stretch">
        <div className="lg:col-span-5 flex flex-col justify-between gap-6 py-2">
          <div className="space-y-4">
            <p className="text-sm font-medium text-[#0F5CE0] dark:text-[#4C8DFF]">
              Base Android Kotlin · même architecture que Somnambule17/Instants
            </p>
            <h1 className="text-3xl sm:text-4xl font-bold tracking-tight text-slate-900 dark:text-slate-100 leading-[1.12] [text-wrap:balance]">
              Vos notes en verre liquide sur l’écran d’accueil Android
            </h1>
            <p className="text-[15px] leading-relaxed text-slate-600 dark:text-slate-300 max-w-[54ch]">
              Le projet natif <code className="font-mono text-xs">android/</code> et le workflow{' '}
              <code className="font-mono text-xs">build-apk.yml</code> sont directement intégrés
              à ce dépôt : poussez sur GitHub pour compiler l’APK automatiquement, puis synchronisez
              vos notes et réglages Liquid Glass en JSON.
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-3">
            <button
              type="button"
              onClick={onDownloadZip}
              className="inline-flex items-center gap-2 px-5 py-2.5 rounded-lg bg-[#0F5CE0] hover:bg-[#0D4EC2] dark:bg-[#4C8DFF] dark:hover:bg-[#3A7DF0] dark:text-[#0B1018] text-white text-sm font-semibold transition-colors whitespace-nowrap shrink-0 cursor-pointer"
            >
              <Download className="w-4 h-4" />
              Télécharger le projet (.zip)
            </button>
            <button
              type="button"
              onClick={onOpenProjectTab}
              className="inline-flex items-center gap-1.5 px-4 py-2.5 rounded-lg text-sm font-medium text-slate-700 dark:text-slate-200 hover:bg-slate-200/70 dark:hover:bg-slate-800/80 transition-colors whitespace-nowrap shrink-0 cursor-pointer"
            >
              Explorer le code Kotlin
              <ArrowRight className="w-4 h-4" />
            </button>
          </div>
        </div>

        {/* Live Wallpaper Preview */}
        <div
          className="lg:col-span-7 relative rounded-2xl p-5 sm:p-6 flex flex-col justify-between min-h-[290px] overflow-hidden border border-slate-200/80 dark:border-slate-800"
          style={{ background: wallpaper.backgroundCss }}
        >
          <div className="flex items-center justify-between gap-4 mb-5">
            <span
              className={`text-xs font-medium ${wallpaper.isDark ? 'text-white/80' : 'text-slate-800/80'}`}
            >
              Aperçu interactif · cochez directement une tâche
            </span>
            <div className="flex items-center gap-1.5">
              {wallpapers.slice(0, 5).map((wp) => (
                <button
                  key={wp.id}
                  type="button"
                  onClick={() => onSelectWallpaper(wp.id)}
                  title={wp.name}
                  aria-label={`Fond ${wp.name}`}
                  className={`w-5 h-5 rounded-full transition-transform cursor-pointer ${
                    wp.id === wallpaper.id
                      ? 'ring-2 ring-white ring-offset-2 ring-offset-slate-900/40 scale-110'
                      : 'opacity-80 hover:opacity-100'
                  }`}
                  style={{ background: wp.backgroundCss }}
                />
              ))}
            </div>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-12 gap-4 items-stretch flex-1">
            {featuredWidgets[0] && (
              <div className="sm:col-span-3 flex">
                <LiquidGlassWidgetCard
                  widget={featuredWidgets[0]}
                  note={notes.find((n) => n.id === featuredWidgets[0].noteId) || null}
                  renderMode="compose"
                  onToggleTask={onToggleTask}
                  onOpenEditor={onOpenNote}
                  onSelectWidget={onOpenWidgetCustomizer}
                  className="w-full min-h-[120px]"
                />
              </div>
            )}
            {featuredWidgets[1] && (
              <div className="sm:col-span-4 flex">
                <LiquidGlassWidgetCard
                  widget={featuredWidgets[1]}
                  note={notes.find((n) => n.id === featuredWidgets[1].noteId) || null}
                  renderMode="compose"
                  onToggleTask={onToggleTask}
                  onOpenEditor={onOpenNote}
                  onSelectWidget={onOpenWidgetCustomizer}
                  className="w-full min-h-[120px]"
                />
              </div>
            )}
            {featuredWidgets[2] && (
              <div className="sm:col-span-5 flex">
                <LiquidGlassWidgetCard
                  widget={featuredWidgets[2]}
                  note={notes.find((n) => n.id === featuredWidgets[2].noteId) || null}
                  renderMode="compose"
                  onToggleTask={onToggleTask}
                  onOpenEditor={onOpenNote}
                  onSelectWidget={onOpenWidgetCustomizer}
                  className="w-full min-h-[168px]"
                />
              </div>
            )}
          </div>
        </div>
      </section>

      {/* Clean horizontal summary row separated by hairlines (zero nested cards) */}
      <section className="grid grid-cols-2 lg:grid-cols-4 border-y border-slate-200 dark:border-slate-800 divide-y lg:divide-y-0 lg:divide-x divide-slate-200 dark:divide-slate-800">
        <div className="py-5 pr-4 lg:pr-6">
          <p className="text-xs text-slate-500 dark:text-slate-400">Notes enregistrées</p>
          <p className="mt-1 text-2xl font-bold font-display tabular-nums text-slate-900 dark:text-slate-100">
            {notes.length}
          </p>
        </div>
        <div className="py-5 pl-4 lg:px-6">
          <p className="text-xs text-slate-500 dark:text-slate-400">Tâches restantes</p>
          <p className="mt-1 text-2xl font-bold font-display tabular-nums text-slate-900 dark:text-slate-100">
            {totalRemainingTasks}
          </p>
        </div>
        <div className="py-5 pr-4 lg:px-6">
          <p className="text-xs text-slate-500 dark:text-slate-400">Widgets indépendants</p>
          <p className="mt-1 text-2xl font-bold font-display tabular-nums text-slate-900 dark:text-slate-100">
            {widgets.length}
          </p>
        </div>
        <div className="py-5 pl-4 lg:pl-6">
          <p className="text-xs text-slate-500 dark:text-slate-400">Formats Android natifs</p>
          <p className="mt-1 text-2xl font-bold font-display tabular-nums text-slate-900 dark:text-slate-100">
            5 formats
          </p>
        </div>
      </section>

      {/* Notes & Lists section */}
      <section className="space-y-5">
        <div className="flex flex-col md:flex-row md:items-center justify-between gap-4">
          <h2 className="text-xl font-bold tracking-tight text-slate-900 dark:text-slate-100">
            Vos notes, listes et dessins locaux
          </h2>
          <div className="flex flex-wrap items-center gap-2">
            <button
              type="button"
              onClick={() => onCreateNote('NOTE')}
              className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-lg bg-slate-900 hover:bg-slate-800 dark:bg-slate-100 dark:hover:bg-white dark:text-slate-900 text-white text-xs font-semibold transition-colors whitespace-nowrap shrink-0 cursor-pointer"
            >
              <Plus className="w-3.5 h-3.5" />
              Nouvelle note
            </button>
            <button
              type="button"
              onClick={() => onCreateNote('LIST')}
              className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-lg border border-slate-300 dark:border-slate-700 text-slate-800 dark:text-slate-200 hover:bg-slate-100 dark:hover:bg-slate-800/70 text-xs font-semibold transition-colors whitespace-nowrap shrink-0 cursor-pointer"
            >
              <CheckSquare className="w-3.5 h-3.5" />
              Nouvelle liste
            </button>
            <button
              type="button"
              onClick={() => onCreateNote('DRAWING')}
              className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-lg border border-slate-300 dark:border-slate-700 text-slate-800 dark:text-slate-200 hover:bg-slate-100 dark:hover:bg-slate-800/70 text-xs font-semibold transition-colors whitespace-nowrap shrink-0 cursor-pointer"
            >
              <PenTool className="w-3.5 h-3.5" />
              Nouveau dessin
            </button>
            <button
              type="button"
              onClick={onExportBackup}
              className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-lg border border-slate-300 dark:border-slate-700 text-slate-700 dark:text-slate-200 hover:bg-slate-100 dark:hover:bg-slate-800/70 text-xs font-medium transition-colors whitespace-nowrap shrink-0 cursor-pointer"
            >
              <Download className="w-3.5 h-3.5" />
              Sauvegarder
            </button>
            <button
              type="button"
              onClick={() => restoreInputRef.current?.click()}
              className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-lg border border-slate-300 dark:border-slate-700 text-slate-700 dark:text-slate-200 hover:bg-slate-100 dark:hover:bg-slate-800/70 text-xs font-medium transition-colors whitespace-nowrap shrink-0 cursor-pointer"
            >
              <Upload className="w-3.5 h-3.5" />
              Restaurer
            </button>
            <input
              ref={restoreInputRef}
              type="file"
              accept=".json,application/json"
              className="hidden"
              onChange={(e) => {
                const file = e.target.files?.[0];
                if (file) {
                  onImportBackup(file);
                }
                e.target.value = '';
              }}
            />
          </div>
        </div>

        {/* Search + Segmented filter */}
        <div className="flex flex-col sm:flex-row sm:items-center gap-3 justify-between">
          <div className="relative flex-1 max-w-md">
            <Search className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" />
            <input
              type="text"
              value={query}
              onChange={(e) => setQuery(e.target.value)}
              placeholder="Rechercher un texte ou une tâche…"
              className="w-full pl-9 pr-3 py-2 text-sm rounded-lg bg-white dark:bg-[#121926] border border-slate-200 dark:border-slate-800 text-slate-900 dark:text-slate-100 placeholder:text-slate-400 focus:outline-none focus:ring-2 focus:ring-[#0F5CE0]/30 dark:focus:ring-[#4C8DFF]/30"
            />
          </div>

          <div className="inline-flex items-center gap-1 p-1 rounded-lg bg-slate-200/70 dark:bg-slate-800/70 self-start">
            {(
              [
                { id: 'all', label: 'Tout' },
                { id: 'NOTE', label: 'Notes' },
                { id: 'LIST', label: 'Listes' },
                { id: 'DRAWING', label: 'Dessins' },
                { id: 'pinned', label: 'Épinglées' },
              ] as const
            ).map((tab) => (
              <button
                key={tab.id}
                type="button"
                onClick={() => setFilter(tab.id)}
                className={`px-3 py-1.5 text-xs font-medium rounded-md transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                  filter === tab.id
                    ? 'bg-white dark:bg-[#121926] text-slate-900 dark:text-slate-100 shadow-xs'
                    : 'text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-slate-200'
                }`}
              >
                {tab.label}
              </button>
            ))}
          </div>
        </div>

        {/* Note Grid */}
        {filteredNotes.length === 0 ? (
          <div className="rounded-xl border border-dashed border-slate-300 dark:border-slate-700 py-12 px-6 text-center space-y-3">
            <p className="text-sm font-medium text-slate-700 dark:text-slate-300">
              Aucune note ne correspond à votre recherche.
            </p>
            <button
              type="button"
              onClick={() => {
                setQuery('');
                setFilter('all');
              }}
              className="text-xs font-semibold text-[#0F5CE0] dark:text-[#4C8DFF] hover:underline cursor-pointer"
            >
              Réinitialiser les filtres
            </button>
          </div>
        ) : (
          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            {filteredNotes.map((note) => {
              const linkedCount = widgets.filter((w) => w.noteId === note.id).length;
              const remaining = countRemainingTasks(note.items);
              return (
                <article
                  key={note.id}
                  onClick={() => onOpenNote(note.id)}
                  className="group rounded-xl bg-white dark:bg-[#121926] border border-slate-200 dark:border-slate-800 p-5 flex flex-col justify-between gap-4 cursor-pointer hover:border-slate-300 dark:hover:border-slate-700 transition-colors"
                >
                  <div className="flex items-start justify-between gap-3">
                    <div className="min-w-0 flex-1">
                      {note.mode === 'NOTE' ? (
                        <p className="text-sm text-slate-700 dark:text-slate-200 line-clamp-3 leading-relaxed">
                          {note.content.trim() || 'Note vide — cliquez pour écrire.'}
                        </p>
                      ) : note.mode === 'DRAWING' ? (
                        note.drawingDataUrl ? (
                          <div className="h-24 w-full rounded-lg bg-slate-950/60 border border-slate-200/60 dark:border-slate-800 flex items-center justify-center overflow-hidden p-2">
                            <img
                              src={note.drawingDataUrl}
                              alt="Dessin"
                              className="max-h-full max-w-full object-contain"
                            />
                          </div>
                        ) : (
                          <p className="text-sm text-slate-400">
                            Dessin vide — cliquez pour dessiner au doigt.
                          </p>
                        )
                      ) : (
                        <div className="space-y-1">
                          {note.items.slice(0, 3).map((item) => (
                            <div
                              key={item.id}
                              className="flex items-center gap-2 text-sm text-slate-700 dark:text-slate-200"
                            >
                              <span
                                className={`truncate ${item.isDone ? 'line-through opacity-60' : ''}`}
                              >
                                {item.isDone ? '✓' : '○'} {item.text}
                              </span>
                            </div>
                          ))}
                          {note.items.length === 0 && (
                            <p className="text-sm text-slate-400">Liste vide — cliquez pour ajouter des tâches.</p>
                          )}
                        </div>
                      )}
                    </div>
                    <div className="flex items-center gap-1 shrink-0">
                      <button
                        type="button"
                        onClick={(e) => {
                          e.stopPropagation();
                          onTogglePin(note.id);
                        }}
                        aria-label={note.isPinned ? 'Désépingler' : 'Épingler'}
                        className={`p-1.5 rounded-md transition-colors cursor-pointer ${
                          note.isPinned
                            ? 'text-[#0F5CE0] dark:text-[#4C8DFF] bg-blue-50 dark:bg-blue-950/40'
                            : 'text-slate-400 hover:text-slate-700 dark:hover:text-slate-200'
                        }`}
                      >
                        <Pin className="w-4 h-4" />
                      </button>
                      <button
                        type="button"
                        onClick={(e) => {
                          e.stopPropagation();
                          onDeleteNote(note.id);
                        }}
                        aria-label="Supprimer"
                        className="p-1.5 rounded-md text-slate-400 hover:text-red-600 dark:hover:text-red-400 transition-colors cursor-pointer"
                      >
                        <Trash2 className="w-4 h-4" />
                      </button>
                    </div>
                  </div>

                  {/* Unboxed quiet metadata row */}
                  <div className="flex flex-wrap items-center gap-2 text-xs text-slate-500 dark:text-slate-400 pt-3 border-t border-slate-100 dark:border-slate-800/80">
                    <span>
                      {note.mode === 'LIST' ? 'Liste' : note.mode === 'DRAWING' ? 'Dessin' : 'Note'}
                    </span>
                    <span aria-hidden="true">·</span>
                    {note.mode === 'LIST' && (
                      <>
                        <span className="tabular-nums">
                          {remaining} restante{remaining > 1 ? 's' : ''}
                        </span>
                        <span aria-hidden="true">·</span>
                      </>
                    )}
                    <span className="tabular-nums">
                      {linkedCount} widget{linkedCount > 1 ? 's' : ''}
                    </span>
                    {note.reminderAt && note.reminderAt > Date.now() && (
                      <>
                        <span aria-hidden="true">·</span>
                        <span className="inline-flex items-center gap-1 text-[#0F5CE0] dark:text-[#4C8DFF] tabular-nums">
                          <Bell className="w-3 h-3" />
                          {formatAlarmTimeFr(note.reminderAt)}
                        </span>
                      </>
                    )}
                    <span aria-hidden="true">·</span>
                    <span>{formatRelativeTimeFr(note.updatedAt)}</span>
                  </div>
                </article>
              );
            })}
          </div>
        )}
      </section>
    </div>
  );
}
