import { memo, useState } from 'react';
import {
  Check,
  Code2,
  Copy,
  Moon,
  Plus,
  Sun,
  Trash2,
} from 'lucide-react';
import { WIDGET_FORMATS } from '../data/seedData';
import type {
  GlassSettings,
  Note,
  WallpaperTheme,
  WidgetConfig,
  WidgetContentMode,
  WidgetFormat,
} from '../types/instants';
import { countRemainingTasks, estimateGlassContrast } from '../utils/glass';
import { DrawingCanvas } from './DrawingCanvas';
import { GlassEffectsInspector } from './GlassEffectsInspector';
import { LiquidGlassWidgetCard } from './LiquidGlassWidgetCard';

interface WorkstationViewProps {
  notes: Note[];
  widgets: WidgetConfig[];
  selectedNoteId: string | null;
  selectedWidgetId: number | null;
  wallpaper: WallpaperTheme;
  wallpapers: WallpaperTheme[];
  renderMode: 'compose' | 'remoteviews';
  appTheme: 'light' | 'dark';
  onSetAppTheme: (theme: 'light' | 'dark') => void;
  onSetRenderMode: (mode: 'compose' | 'remoteviews') => void;
  onSelectWallpaper: (id: string) => void;
  onSelectNote: (noteId: string) => void;
  onSelectWidget: (widgetId: number) => void;
  onCreateNote: (mode: WidgetContentMode) => void;
  onUpdateNote: (noteId: string, patch: Partial<Note>) => void;
  onDeleteNote: (noteId: string) => void;
  onAddTask: (noteId: string, text: string) => void;
  onToggleTask: (noteId: string, itemId: string) => void;
  onDeleteTask: (noteId: string, itemId: string) => void;
  onCreateWidget: (format: WidgetFormat) => void;
  onDuplicateWidget: (widgetId: number) => void;
  onDeleteWidget: (widgetId: number) => void;
  onUpdateWidget: (widgetId: number, patch: Partial<WidgetConfig>) => void;
  onUpdateGlass: (widgetId: number, patch: Partial<GlassSettings>) => void;
  onApplyPreset: (widgetId: number, glass: GlassSettings) => void;
  onResetWidget: (widgetId: number) => void;
  onCopyJson: () => void;
  onOpenProjectTab: () => void;
  onSwitchWidgetNote: (widgetId: number, direction: 'prev' | 'next') => void;
  onOpenPopup: (noteId: string | null, widgetId: number) => void;
}

function getPhoneGridSpan(format: WidgetFormat): string {
  switch (format) {
    case '1x1':
      return 'col-span-1 min-h-[82px]';
    case '2x1':
      return 'col-span-2 min-h-[82px]';
    case '2x2':
      return 'col-span-2 min-h-[150px]';
    case '4x2':
      return 'col-span-4 min-h-[126px]';
    case '4x4':
      return 'col-span-4 min-h-[210px]';
  }
}

const FOCUS_BOX_SIZE: Record<WidgetFormat, string> = {
  '1x1': 'w-[146px] h-[146px]',
  '2x1': 'w-full max-w-[292px] h-[136px]',
  '2x2': 'w-full max-w-[264px] h-[242px]',
  '4x2': 'w-full max-w-[306px] h-[196px]',
  '4x4': 'w-full max-w-[306px] h-[326px]',
};

export const WorkstationView = memo(function WorkstationView({
  notes,
  widgets,
  selectedNoteId,
  selectedWidgetId,
  wallpaper,
  wallpapers,
  renderMode,
  appTheme,
  onSetAppTheme,
  onSetRenderMode,
  onSelectWallpaper,
  onSelectNote,
  onSelectWidget,
  onCreateNote,
  onUpdateNote,
  onDeleteNote,
  onAddTask,
  onToggleTask,
  onDeleteTask,
  onCreateWidget,
  onDuplicateWidget,
  onDeleteWidget,
  onUpdateWidget,
  onUpdateGlass,
  onApplyPreset,
  onResetWidget,
  onCopyJson,
  onOpenProjectTab,
  onSwitchWidgetNote,
  onOpenPopup,
}: WorkstationViewProps) {
  const [leftTab, setLeftTab] = useState<'widgets' | 'notes'>('widgets');
  const [rightTab, setRightTab] = useState<'apparence' | 'contenu'>('apparence');
  const [previewMode, setPreviewMode] = useState<'focus' | 'screen'>('focus');
  const [newTaskText, setNewTaskText] = useState('');
  const [copiedLocal, setCopiedLocal] = useState(false);

  const activeWidget =
    widgets.find((w) => w.id === selectedWidgetId) || widgets[0] || null;
  const activeNote =
    (activeWidget && notes.find((n) => n.id === activeWidget.noteId)) ||
    notes.find((n) => n.id === selectedNoteId) ||
    notes[0] ||
    null;

  const contrastRatio = activeWidget
    ? estimateGlassContrast(activeWidget.glass, wallpaper.isDark)
    : 0;
  const contrastOk = contrastRatio >= 4.5;

  const handleTaskSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!activeNote || !newTaskText.trim()) return;
    onAddTask(activeNote.id, newTaskText.trim());
    setNewTaskText('');
  };

  const handleCopyJsonClick = () => {
    onCopyJson();
    setCopiedLocal(true);
    window.setTimeout(() => setCopiedLocal(false), 1800);
  };

  const activeFormatMeta = activeWidget
    ? WIDGET_FORMATS.find((f) => f.id === activeWidget.format)
    : null;

  return (
    <div className="flex flex-col lg:flex-row min-h-[calc(100vh-4rem)] animate-panel-in border-t border-slate-200 dark:border-[#1E293B]">
      {/* COLONNE GAUCHE : Mes widgets & Notes */}
      <aside className="w-full lg:w-[276px] shrink-0 bg-white dark:bg-[#0E141E] border-b lg:border-b-0 lg:border-r border-slate-200 dark:border-[#1E293B] flex flex-col">
        <div className="p-3 border-b border-slate-200 dark:border-[#1E293B]">
          <div className="grid grid-cols-2 gap-1 p-1 rounded-lg bg-slate-100 dark:bg-[#161E2C]">
            <button
              type="button"
              onClick={() => setLeftTab('widgets')}
              className={`py-1.5 text-xs font-semibold rounded-md transition-colors whitespace-nowrap cursor-pointer ${
                leftTab === 'widgets'
                  ? 'bg-white dark:bg-[#232F44] text-slate-900 dark:text-slate-100 shadow-xs'
                  : 'text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-slate-200'
              }`}
            >
              Widgets ({widgets.length})
            </button>
            <button
              type="button"
              onClick={() => setLeftTab('notes')}
              className={`py-1.5 text-xs font-semibold rounded-md transition-colors whitespace-nowrap cursor-pointer ${
                leftTab === 'notes'
                  ? 'bg-white dark:bg-[#232F44] text-slate-900 dark:text-slate-100 shadow-xs'
                  : 'text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-slate-200'
              }`}
            >
              Notes ({notes.length})
            </button>
          </div>
        </div>

        <div className="flex-1 overflow-y-auto code-scroll p-3 space-y-2 max-h-[340px] lg:max-h-[calc(100vh-11rem)]">
          {leftTab === 'widgets' ? (
            <>
              <p className="px-1 pt-0.5 text-[11px] font-medium text-slate-500 dark:text-slate-400">
                Cliquez sur un widget pour le régler
              </p>

              <div className="space-y-1.5">
                {widgets.map((w) => {
                  const isActive = activeWidget?.id === w.id;
                  const linked = notes.find((n) => n.id === w.noteId);
                  return (
                    <div
                      key={w.id}
                      onClick={() => onSelectWidget(w.id)}
                      role="button"
                      tabIndex={0}
                      onKeyDown={(e) => {
                        if (e.key === 'Enter' || e.key === ' ') {
                          e.preventDefault();
                          onSelectWidget(w.id);
                        }
                      }}
                      className={`group rounded-xl p-3 border transition-colors cursor-pointer ${
                        isActive
                          ? 'bg-blue-50 dark:bg-[#172338] border-[#0F5CE0]/60 dark:border-[#60A5FA]/70'
                          : 'bg-slate-50/70 dark:bg-[#131B27] border-transparent hover:border-slate-200 dark:hover:border-[#283548]'
                      }`}
                    >
                      <div className="flex items-start justify-between gap-2">
                        <div className="min-w-0">
                          <p className="text-sm font-semibold text-slate-900 dark:text-slate-100 truncate">
                            {w.name}
                          </p>
                          <p className="mt-0.5 text-xs text-slate-500 dark:text-slate-400 truncate tabular-nums">
                            {w.format.replace('x', ' × ')} ·{' '}
                            {w.contentMode === 'LIST'
                              ? 'Liste'
                              : w.contentMode === 'DRAWING'
                                ? 'Dessin'
                                : 'Note'}{' '}
                            · {linked ? linked.title : 'Sans note'}
                          </p>
                        </div>
                        <div className="flex items-center gap-0.5 opacity-60 group-hover:opacity-100 shrink-0">
                          <button
                            type="button"
                            onClick={(e) => {
                              e.stopPropagation();
                              onDuplicateWidget(w.id);
                            }}
                            aria-label="Dupliquer"
                            className="p-1 rounded hover:bg-slate-200 dark:hover:bg-[#232F44] text-slate-500 dark:text-slate-300 cursor-pointer"
                          >
                            <Copy className="w-3.5 h-3.5" />
                          </button>
                          <button
                            type="button"
                            onClick={(e) => {
                              e.stopPropagation();
                              onDeleteWidget(w.id);
                            }}
                            aria-label="Supprimer"
                            className="p-1 rounded hover:bg-red-100 dark:hover:bg-red-950/60 text-slate-500 hover:text-red-500 dark:text-slate-300 cursor-pointer"
                          >
                            <Trash2 className="w-3.5 h-3.5" />
                          </button>
                        </div>
                      </div>
                    </div>
                  );
                })}
              </div>

              <div className="pt-3 mt-2 border-t border-slate-200 dark:border-[#1E293B] space-y-2">
                <p className="px-1 text-[11px] font-medium text-slate-500 dark:text-slate-400">
                  Ajouter un widget
                </p>
                <div className="grid grid-cols-5 gap-1">
                  {WIDGET_FORMATS.map((f) => (
                    <button
                      key={f.id}
                      type="button"
                      onClick={() => onCreateWidget(f.id)}
                      className="py-1.5 rounded-md bg-slate-100 dark:bg-[#161E2C] hover:bg-slate-200 dark:hover:bg-[#232F44] border border-slate-200 dark:border-[#243044] text-[11px] font-mono font-medium text-slate-800 dark:text-slate-200 cursor-pointer"
                    >
                      {f.id.replace('x', '×')}
                    </button>
                  ))}
                </div>
              </div>
            </>
          ) : (
            <>
              <div className="grid grid-cols-3 gap-1.5 pb-1">
                <button
                  type="button"
                  onClick={() => {
                    onCreateNote('NOTE');
                    setRightTab('contenu');
                  }}
                  className="inline-flex items-center justify-center gap-1 py-2 rounded-lg bg-[#0F5CE0] dark:bg-[#60A5FA] text-white dark:text-[#0B1018] text-[11px] font-semibold cursor-pointer"
                >
                  <Plus className="w-3 h-3" />
                  Note
                </button>
                <button
                  type="button"
                  onClick={() => {
                    onCreateNote('LIST');
                    setRightTab('contenu');
                  }}
                  className="inline-flex items-center justify-center gap-1 py-2 rounded-lg border border-slate-300 dark:border-[#283548] bg-slate-50 dark:bg-[#161E2C] text-slate-800 dark:text-slate-200 text-[11px] font-semibold cursor-pointer"
                >
                  <Plus className="w-3 h-3" />
                  Liste
                </button>
                <button
                  type="button"
                  onClick={() => {
                    onCreateNote('DRAWING');
                    setRightTab('contenu');
                  }}
                  className="inline-flex items-center justify-center gap-1 py-2 rounded-lg border border-slate-300 dark:border-[#283548] bg-slate-50 dark:bg-[#161E2C] text-slate-800 dark:text-slate-200 text-[11px] font-semibold cursor-pointer"
                >
                  <Plus className="w-3 h-3" />
                  Dessin
                </button>
              </div>

              <div className="space-y-1.5">
                {notes.map((n) => {
                  const isActive = activeNote?.id === n.id;
                  const rem = countRemainingTasks(n.items);
                  return (
                    <div
                      key={n.id}
                      onClick={() => {
                        onSelectNote(n.id);
                        if (activeWidget) {
                          onUpdateWidget(activeWidget.id, {
                            noteId: n.id,
                            contentMode: n.mode,
                          });
                        }
                        setRightTab('contenu');
                      }}
                      role="button"
                      tabIndex={0}
                      onKeyDown={(e) => {
                        if (e.key === 'Enter' || e.key === ' ') {
                          e.preventDefault();
                          onSelectNote(n.id);
                          setRightTab('contenu');
                        }
                      }}
                      className={`group rounded-xl p-3 border transition-colors cursor-pointer ${
                        isActive
                          ? 'bg-blue-50 dark:bg-[#172338] border-[#0F5CE0]/60 dark:border-[#60A5FA]/70'
                          : 'bg-slate-50/70 dark:bg-[#131B27] border-transparent hover:border-slate-200 dark:hover:border-[#283548]'
                      }`}
                    >
                      <div className="flex items-start justify-between gap-2">
                        <div className="min-w-0">
                          <p className="text-sm font-semibold text-slate-900 dark:text-slate-100 truncate">
                            {n.title || 'Sans titre'}
                          </p>
                          <p className="mt-0.5 text-xs text-slate-500 dark:text-slate-400 tabular-nums">
                            {n.mode === 'LIST'
                              ? `Liste · ${rem} restante${rem > 1 ? 's' : ''}`
                              : n.mode === 'DRAWING'
                                ? 'Dessin au doigt'
                                : 'Note libre'}
                          </p>
                        </div>
                        <button
                          type="button"
                          onClick={(e) => {
                            e.stopPropagation();
                            onDeleteNote(n.id);
                          }}
                          aria-label="Supprimer la note"
                          className="p-1 rounded opacity-60 group-hover:opacity-100 text-slate-500 hover:text-red-500 dark:text-slate-300 cursor-pointer shrink-0"
                        >
                          <Trash2 className="w-3.5 h-3.5" />
                        </button>
                      </div>
                    </div>
                  );
                })}
              </div>
            </>
          )}
        </div>
      </aside>

      {/* ZONE CENTRALE : Aperçu réaliste Android sombre */}
      <section className="flex-1 min-w-0 studio-canvas-bg flex flex-col">
        {/* Barre d'outils compacte */}
        <div className="px-4 py-3 border-b border-slate-200/80 dark:border-[#1E293B] bg-white/80 dark:bg-[#0B1018]/85 backdrop-blur-sm flex flex-wrap items-center justify-between gap-3">
          <div className="flex flex-wrap items-center gap-2">
            <div className="inline-flex p-0.5 rounded-lg bg-slate-100 dark:bg-[#161E2C] border border-slate-200 dark:border-[#243044]">
              <button
                type="button"
                onClick={() => setPreviewMode('focus')}
                className={`px-3 py-1.5 text-xs font-medium rounded-md transition-colors whitespace-nowrap cursor-pointer ${
                  previewMode === 'focus'
                    ? 'bg-white dark:bg-[#232F44] text-slate-900 dark:text-slate-100 shadow-xs'
                    : 'text-slate-600 dark:text-slate-400'
                }`}
              >
                Widget actif
              </button>
              <button
                type="button"
                onClick={() => setPreviewMode('screen')}
                className={`px-3 py-1.5 text-xs font-medium rounded-md transition-colors whitespace-nowrap cursor-pointer ${
                  previewMode === 'screen'
                    ? 'bg-white dark:bg-[#232F44] text-slate-900 dark:text-slate-100 shadow-xs'
                    : 'text-slate-600 dark:text-slate-400'
                }`}
              >
                Écran complet
              </button>
            </div>

            <div className="inline-flex p-0.5 rounded-lg bg-slate-100 dark:bg-[#161E2C] border border-slate-200 dark:border-[#243044]">
              <button
                type="button"
                onClick={() => onSetRenderMode('compose')}
                className={`px-3 py-1.5 text-xs font-medium rounded-md transition-colors whitespace-nowrap cursor-pointer ${
                  renderMode === 'compose'
                    ? 'bg-white dark:bg-[#232F44] text-slate-900 dark:text-slate-100 shadow-xs'
                    : 'text-slate-600 dark:text-slate-400'
                }`}
              >
                Aperçu Compose
              </button>
              <button
                type="button"
                onClick={() => onSetRenderMode('remoteviews')}
                className={`px-3 py-1.5 text-xs font-medium rounded-md transition-colors whitespace-nowrap cursor-pointer ${
                  renderMode === 'remoteviews'
                    ? 'bg-white dark:bg-[#232F44] text-slate-900 dark:text-slate-100 shadow-xs'
                    : 'text-slate-600 dark:text-slate-400'
                }`}
              >
                Rendu APK natif
              </button>
            </div>
          </div>

          <div className="flex items-center gap-3">
            <div className="flex items-center gap-1.5" aria-label="Fonds d’écran">
              {wallpapers.map((wp) => (
                <button
                  key={wp.id}
                  type="button"
                  onClick={() => onSelectWallpaper(wp.id)}
                  title={wp.name}
                  aria-label={`Fond ${wp.name}`}
                  className={`w-5 h-5 rounded-full transition-transform cursor-pointer ${
                    wp.id === wallpaper.id
                      ? 'ring-2 ring-[#60A5FA] ring-offset-2 ring-offset-white dark:ring-offset-[#0B1018] scale-110'
                      : 'opacity-80 hover:opacity-100'
                  }`}
                  style={{ background: wp.backgroundCss }}
                />
              ))}
            </div>

            <button
              type="button"
              onClick={() => onSetAppTheme(appTheme === 'dark' ? 'light' : 'dark')}
              aria-label={appTheme === 'dark' ? 'Passer en mode clair' : 'Passer en mode sombre'}
              className="p-1.5 rounded-lg border border-slate-200 dark:border-[#243044] bg-white dark:bg-[#161E2C] text-slate-700 dark:text-slate-300 hover:text-slate-900 dark:hover:text-white cursor-pointer"
            >
              {appTheme === 'dark' ? (
                <Sun className="w-4 h-4" />
              ) : (
                <Moon className="w-4 h-4" />
              )}
            </button>
          </div>
        </div>

        {/* Cadre Smartphone Android */}
        <div className="flex-1 flex flex-col items-center justify-center p-5 sm:p-8 gap-4">
          <div className="w-full max-w-[356px] rounded-[40px] p-2.5 bg-[#121824] border border-[#2A364B] shadow-[0_28px_70px_rgba(0,0,0,0.55)]">
            <div
              className="relative rounded-[32px] min-h-[600px] px-4 pt-3 pb-5 flex flex-col justify-between overflow-hidden"
              style={{ background: wallpaper.backgroundCss }}
            >
              {/* Status bar Android */}
              <div className="space-y-4">
                <div
                  className={`flex items-center justify-between px-2 text-[11px] font-medium tabular-nums ${
                    wallpaper.isDark ? 'text-white/90' : 'text-slate-900/90'
                  }`}
                >
                  <span>09:41</span>
                  <span className="w-16 h-4 rounded-full bg-black/55" aria-hidden="true" />
                  <span>5G · 88%</span>
                </div>

                {/* Horloge sobre écran d'accueil */}
                <div
                  className={`text-center pt-1 ${
                    wallpaper.isDark ? 'text-white' : 'text-slate-900'
                  }`}
                >
                  <p className="font-display text-4xl font-semibold tracking-tight tabular-nums leading-none">
                    09:41
                  </p>
                  <p
                    className={`mt-1.5 text-xs ${
                      wallpaper.isDark ? 'text-white/75' : 'text-slate-900/70'
                    }`}
                  >
                    Mardi 22 décembre
                  </p>
                </div>
              </div>

              {/* Zone des widgets */}
              <div className="flex-1 flex flex-col justify-center py-6">
                {previewMode === 'focus' && activeWidget ? (
                  <div className="flex flex-col items-center justify-center gap-3">
                    <LiquidGlassWidgetCard
                      widget={activeWidget}
                      note={activeNote}
                      renderMode={renderMode}
                      noteIndex={Math.max(0, notes.findIndex((n) => n.id === activeNote?.id))}
                      noteCount={notes.length}
                      onSwitchNote={(dir) => onSwitchWidgetNote(activeWidget.id, dir)}
                      onToggleTask={onToggleTask}
                      onOpenPopup={onOpenPopup}
                      className={FOCUS_BOX_SIZE[activeWidget.format]}
                    />
                    <p
                      className={`text-[11px] font-medium text-center px-3 ${
                        wallpaper.isDark ? 'text-white/72' : 'text-slate-900/70'
                      }`}
                    >
                      Glissez gauche/droite pour changer de note · Touchez pour ouvrir en grand
                    </p>
                  </div>
                ) : (
                  <div className="grid grid-cols-4 gap-2.5">
                    {widgets.slice(0, 5).map((w) => {
                      const isSelected = activeWidget?.id === w.id;
                      const wNote = notes.find((n) => n.id === w.noteId) || null;
                      const wNoteIndex = Math.max(0, notes.findIndex((n) => n.id === wNote?.id));
                      return (
                        <div
                          key={w.id}
                          className={`${getPhoneGridSpan(w.format)} flex rounded-[24px] ${
                            isSelected ? 'ring-2 ring-white/85 ring-offset-2 ring-offset-black/20' : ''
                          }`}
                        >
                          <LiquidGlassWidgetCard
                            widget={w}
                            note={wNote}
                            renderMode={renderMode}
                            noteIndex={wNoteIndex}
                            noteCount={notes.length}
                            onSwitchNote={(dir) => onSwitchWidgetNote(w.id, dir)}
                            onToggleTask={onToggleTask}
                            onSelectWidget={(id) => onSelectWidget(id)}
                            onOpenPopup={
                              isSelected ? (noteId, wid) => onOpenPopup(noteId, wid) : undefined
                            }
                            className="w-full h-full"
                          />
                        </div>
                      );
                    })}
                  </div>
                )}
              </div>

              {/* Barre de geste / dock discret */}
              <div className="flex flex-col items-center gap-3">
                <div className="w-full px-3 flex items-center justify-between opacity-90">
                  {(['Tél', 'Msg', 'App', 'Web'] as const).map((slot) =>
                    slot === 'App' ? (
                      <img
                        key={slot}
                        src="/src/assets/images/instants_notes_logo_1797952534596.jpg"
                        alt="Instants Notes"
                        className="w-11 h-11 rounded-2xl object-cover shadow-md border border-white/30"
                      />
                    ) : (
                      <div
                        key={slot}
                        className="w-11 h-11 rounded-2xl bg-white/18 border border-white/25 backdrop-blur-sm flex items-center justify-center text-[10px] font-medium text-white"
                      >
                        {slot}
                      </div>
                    )
                  )}
                </div>
                <span className="w-24 h-1 rounded-full bg-white/55" aria-hidden="true" />
              </div>
            </div>
          </div>

          {/* Ligne d'information concise sous le téléphone */}
          {activeWidget && (
            <div className="flex flex-wrap items-center justify-center gap-x-2.5 gap-y-1 text-xs text-slate-500 dark:text-slate-400 tabular-nums">
              <span className="font-medium text-slate-800 dark:text-slate-200">
                {activeWidget.name}
              </span>
              <span aria-hidden="true">·</span>
              <span>{activeFormatMeta?.label || activeWidget.format}</span>
              <span aria-hidden="true">·</span>
              <span
                className={
                  contrastOk
                    ? 'text-emerald-700 dark:text-emerald-400'
                    : 'text-amber-700 dark:text-amber-400'
                }
              >
                Contraste {contrastRatio}:1 ({contrastOk ? 'lisible' : 'faible'})
              </span>
              <span aria-hidden="true">·</span>
              <span>
                {renderMode === 'compose'
                  ? 'Flou Compose actif'
                  : 'Rendu Canvas sans flou fond tiers'}
              </span>
            </div>
          )}
        </div>
      </section>

      {/* COLONNE DROITE : Inspecteur Apparence / Contenu */}
      <aside className="w-full lg:w-[348px] shrink-0 bg-white dark:bg-[#0E141E] border-t lg:border-t-0 lg:border-l border-slate-200 dark:border-[#1E293B] flex flex-col">
        <div className="p-3 border-b border-slate-200 dark:border-[#1E293B]">
          <div className="grid grid-cols-2 gap-1 p-1 rounded-lg bg-slate-100 dark:bg-[#161E2C]">
            <button
              type="button"
              onClick={() => setRightTab('apparence')}
              className={`py-1.5 text-xs font-semibold rounded-md transition-colors whitespace-nowrap cursor-pointer ${
                rightTab === 'apparence'
                  ? 'bg-white dark:bg-[#232F44] text-slate-900 dark:text-slate-100 shadow-xs'
                  : 'text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-slate-200'
              }`}
            >
              Apparence
            </button>
            <button
              type="button"
              onClick={() => setRightTab('contenu')}
              className={`py-1.5 text-xs font-semibold rounded-md transition-colors whitespace-nowrap cursor-pointer ${
                rightTab === 'contenu'
                  ? 'bg-white dark:bg-[#232F44] text-slate-900 dark:text-slate-100 shadow-xs'
                  : 'text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-slate-200'
              }`}
            >
              Contenu
            </button>
          </div>
        </div>

        <div className="flex-1 overflow-y-auto code-scroll p-4 space-y-5 lg:max-h-[calc(100vh-14rem)]">
          {!activeWidget ? (
            <p className="text-sm text-slate-500 dark:text-slate-400">
              Ajoutez un widget dans la colonne de gauche pour commencer.
            </p>
          ) : rightTab === 'apparence' ? (
            <GlassEffectsInspector
              widget={activeWidget}
              onUpdateWidget={onUpdateWidget}
              onUpdateGlass={onUpdateGlass}
              onApplyPreset={onApplyPreset}
              onResetWidget={onResetWidget}
            />
          ) : (
            <div className="space-y-4">
              <label className="block space-y-1.5">
                <span className="text-xs font-medium text-slate-600 dark:text-slate-400">
                  Nom du widget
                </span>
                <input
                  type="text"
                  value={activeWidget.name}
                  onChange={(e) =>
                    onUpdateWidget(activeWidget.id, { name: e.target.value })
                  }
                  className="w-full px-3 py-2 text-sm rounded-lg bg-slate-50 dark:bg-[#161E2C] border border-slate-200 dark:border-[#243044] text-slate-900 dark:text-slate-100 focus:outline-none focus:ring-2 focus:ring-[#60A5FA]/40"
                />
              </label>

              <label className="block space-y-1.5">
                <span className="text-xs font-medium text-slate-600 dark:text-slate-400">
                  Note affichée
                </span>
                <select
                  value={activeWidget.noteId || ''}
                  onChange={(e) => {
                    const id = e.target.value || null;
                    const found = notes.find((n) => n.id === id);
                    onUpdateWidget(activeWidget.id, {
                      noteId: id,
                      contentMode: found ? found.mode : activeWidget.contentMode,
                    });
                    if (id) onSelectNote(id);
                  }}
                  className="w-full px-3 py-2 text-sm rounded-lg bg-slate-50 dark:bg-[#161E2C] border border-slate-200 dark:border-[#243044] text-slate-900 dark:text-slate-100"
                >
                  <option value="">Aucune note</option>
                  {notes.map((n) => (
                    <option key={n.id} value={n.id}>
                      {n.title} ({n.mode === 'LIST' ? 'Liste' : n.mode === 'DRAWING' ? 'Dessin' : 'Note'})
                    </option>
                  ))}
                </select>
              </label>

              {activeNote && (
                <div className="space-y-3 pt-3 border-t border-slate-200 dark:border-[#1E293B]">
                  <div className="grid grid-cols-3 gap-1 p-1 rounded-lg bg-slate-100 dark:bg-[#161E2C]">
                    {(
                      [
                        { id: 'NOTE', label: 'Note' },
                        { id: 'LIST', label: 'Liste' },
                        { id: 'DRAWING', label: 'Dessin' },
                      ] as { id: WidgetContentMode; label: string }[]
                    ).map((m) => (
                      <button
                        key={m.id}
                        type="button"
                        onClick={() => {
                          onUpdateNote(activeNote.id, { mode: m.id });
                          onUpdateWidget(activeWidget.id, { contentMode: m.id });
                        }}
                        className={`py-1.5 text-xs font-medium rounded-md cursor-pointer ${
                          activeNote.mode === m.id
                            ? 'bg-white dark:bg-[#232F44] text-slate-900 dark:text-slate-100 shadow-xs'
                            : 'text-slate-500 dark:text-slate-400'
                        }`}
                      >
                        {m.label}
                      </button>
                    ))}
                  </div>

                  <input
                    type="text"
                    value={activeNote.title}
                    onChange={(e) =>
                      onUpdateNote(activeNote.id, { title: e.target.value })
                    }
                    placeholder="Titre de la note"
                    className="w-full px-3 py-2 text-sm font-semibold rounded-lg bg-slate-50 dark:bg-[#161E2C] border border-slate-200 dark:border-[#243044] text-slate-900 dark:text-slate-100"
                  />

                  {activeNote.mode === 'DRAWING' ? (
                    <DrawingCanvas
                      compact
                      value={activeNote.drawingDataUrl}
                      onChange={(drawingDataUrl) =>
                        onUpdateNote(activeNote.id, { drawingDataUrl })
                      }
                    />
                  ) : activeNote.mode === 'NOTE' ? (
                    <textarea
                      value={activeNote.content}
                      onChange={(e) =>
                        onUpdateNote(activeNote.id, { content: e.target.value })
                      }
                      rows={6}
                      placeholder="Écrivez directement ici…"
                      className="w-full px-3 py-2 text-sm leading-relaxed rounded-lg bg-slate-50 dark:bg-[#161E2C] border border-slate-200 dark:border-[#243044] text-slate-900 dark:text-slate-100 resize-y"
                    />
                  ) : (
                    <div className="space-y-2.5">
                      <form onSubmit={handleTaskSubmit} className="flex gap-1.5">
                        <input
                          type="text"
                          value={newTaskText}
                          onChange={(e) => setNewTaskText(e.target.value)}
                          placeholder="Nouvelle tâche…"
                          className="flex-1 min-w-0 px-3 py-2 text-xs rounded-lg bg-slate-50 dark:bg-[#161E2C] border border-slate-200 dark:border-[#243044] text-slate-900 dark:text-slate-100"
                        />
                        <button
                          type="submit"
                          className="px-3 py-2 rounded-lg bg-[#0F5CE0] dark:bg-[#60A5FA] text-white dark:text-[#0B1018] text-xs font-semibold cursor-pointer shrink-0"
                        >
                          Ajouter
                        </button>
                      </form>

                      <ul className="divide-y divide-slate-100 dark:divide-[#1E293B]">
                        {activeNote.items.map((item) => (
                          <li
                            key={item.id}
                            className="flex items-center gap-2 py-2"
                          >
                            <button
                              type="button"
                              onClick={() => onToggleTask(activeNote.id, item.id)}
                              className={`w-4 h-4 rounded border flex items-center justify-center shrink-0 cursor-pointer ${
                                item.isDone
                                  ? 'bg-[#0F5CE0] border-[#0F5CE0] dark:bg-[#60A5FA] dark:border-[#60A5FA] text-white dark:text-[#0B1018]'
                                  : 'border-slate-400 dark:border-slate-600'
                              }`}
                            >
                              {item.isDone && <Check className="w-3 h-3 stroke-[3]" />}
                            </button>
                            <span
                              className={`flex-1 min-w-0 text-xs truncate ${
                                item.isDone
                                  ? 'line-through text-slate-400 dark:text-slate-500'
                                  : 'text-slate-800 dark:text-slate-200'
                              }`}
                            >
                              {item.text}
                            </span>
                            <button
                              type="button"
                              onClick={() => onDeleteTask(activeNote.id, item.id)}
                              aria-label="Retirer"
                              className="p-1 text-slate-400 hover:text-red-500 cursor-pointer"
                            >
                              <Trash2 className="w-3.5 h-3.5" />
                            </button>
                          </li>
                        ))}
                      </ul>
                    </div>
                  )}
                </div>
              )}
            </div>
          )}
        </div>

        {/* Actions rapides Android en pied d'inspecteur */}
        <div className="p-3 border-t border-slate-200 dark:border-[#1E293B] grid grid-cols-2 gap-2">
          <button
            type="button"
            onClick={handleCopyJsonClick}
            className="inline-flex items-center justify-center gap-1.5 py-2 rounded-lg border border-slate-300 dark:border-[#283548] bg-slate-50 dark:bg-[#161E2C] hover:bg-slate-100 dark:hover:bg-[#232F44] text-xs font-medium text-slate-800 dark:text-slate-200 whitespace-nowrap cursor-pointer"
          >
            {copiedLocal ? (
              <>
                <Check className="w-3.5 h-3.5 text-emerald-500" />
                JSON copié
              </>
            ) : (
              <>
                <Copy className="w-3.5 h-3.5" />
                Copier JSON
              </>
            )}
          </button>
          <button
            type="button"
            onClick={onOpenProjectTab}
            className="inline-flex items-center justify-center gap-1.5 py-2 rounded-lg bg-[#0F5CE0] hover:bg-[#0D4EC2] dark:bg-[#60A5FA] dark:hover:bg-[#3B82F6] text-white dark:text-[#0B1018] text-xs font-semibold whitespace-nowrap cursor-pointer"
          >
            <Code2 className="w-3.5 h-3.5" />
            Code Android
          </button>
        </div>
      </aside>
    </div>
  );
});
