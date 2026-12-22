import { useEffect, useState } from 'react';
import {
  Code2,
  Download,
  Edit3,
  Home,
  LayoutGrid,
  SlidersHorizontal,
} from 'lucide-react';
import { downloadAndroidProjectZip } from './androidProject/generateProject';
import { AndroidProjectView } from './components/AndroidProjectView';
import { CustomizationView } from './components/CustomizationView';
import { EditorView } from './components/EditorView';
import { HomeView } from './components/HomeView';
import { WidgetsView } from './components/WidgetsView';
import {
  GLASS_PRESETS,
  INITIAL_NOTES,
  INITIAL_WIDGETS,
  WALLPAPER_THEMES,
} from './data/seedData';
import type {
  AppTab,
  GlassSettings,
  Note,
  WidgetConfig,
  WidgetFormat,
} from './types/instants';

const STORAGE_KEYS = {
  notes: 'instants_notes_v1_notes',
  widgets: 'instants_notes_v1_widgets',
  wallpaper: 'instants_notes_v1_wallpaper',
  theme: 'instants_notes_v1_theme',
};

function loadFromStorage<T>(key: string, fallback: T): T {
  try {
    const raw = localStorage.getItem(key);
    if (!raw) return fallback;
    return JSON.parse(raw) as T;
  } catch {
    return fallback;
  }
}

const NAV_ITEMS: Array<{ id: AppTab; label: string; shortLabel: string; icon: typeof Home }> = [
  { id: 'accueil', label: 'Accueil', shortLabel: 'Accueil', icon: Home },
  { id: 'editeur', label: 'Éditeur', shortLabel: 'Éditeur', icon: Edit3 },
  { id: 'widgets', label: 'Mes widgets', shortLabel: 'Widgets', icon: LayoutGrid },
  { id: 'personnalisation', label: 'Personnalisation', shortLabel: 'Verre', icon: SlidersHorizontal },
  { id: 'projet', label: 'Projet Android', shortLabel: 'APK', icon: Code2 },
];

export default function App() {
  const [notes, setNotes] = useState<Note[]>(() =>
    loadFromStorage(STORAGE_KEYS.notes, INITIAL_NOTES)
  );
  const [widgets, setWidgets] = useState<WidgetConfig[]>(() =>
    loadFromStorage(STORAGE_KEYS.widgets, INITIAL_WIDGETS)
  );
  const [wallpaperId, setWallpaperId] = useState<string>(() =>
    loadFromStorage(STORAGE_KEYS.wallpaper, WALLPAPER_THEMES[0].id)
  );
  const [appTheme, setAppTheme] = useState<'light' | 'dark'>(() =>
    loadFromStorage(STORAGE_KEYS.theme, 'light')
  );
  const [activeTab, setActiveTab] = useState<AppTab>('accueil');
  const [selectedNoteId, setSelectedNoteId] = useState<string | null>(
    () => INITIAL_NOTES[0].id
  );
  const [selectedWidgetId, setSelectedWidgetId] = useState<number | null>(
    () => INITIAL_WIDGETS[0].id
  );
  const [renderMode, setRenderMode] = useState<'compose' | 'remoteviews'>('compose');
  const [isDownloading, setIsDownloading] = useState(false);
  const [toast, setToast] = useState<string | null>(null);

  useEffect(() => {
    try {
      localStorage.setItem(STORAGE_KEYS.notes, JSON.stringify(notes));
    } catch {
      // Ignore quota errors
    }
  }, [notes]);

  useEffect(() => {
    try {
      localStorage.setItem(STORAGE_KEYS.widgets, JSON.stringify(widgets));
    } catch {
      // Ignore quota errors
    }
  }, [widgets]);

  useEffect(() => {
    try {
      localStorage.setItem(STORAGE_KEYS.wallpaper, JSON.stringify(wallpaperId));
    } catch {
      // Ignore quota errors
    }
  }, [wallpaperId]);

  useEffect(() => {
    try {
      localStorage.setItem(STORAGE_KEYS.theme, JSON.stringify(appTheme));
    } catch {
      // Ignore quota errors
    }
    const root = document.documentElement;
    if (appTheme === 'dark') {
      root.classList.add('dark');
    } else {
      root.classList.remove('dark');
    }
  }, [appTheme]);

  const showToast = (message: string) => {
    setToast(message);
    window.setTimeout(() => {
      setToast((current) => (current === message ? null : current));
    }, 2800);
  };

  const wallpaper =
    WALLPAPER_THEMES.find((w) => w.id === wallpaperId) || WALLPAPER_THEMES[0];

  const handleCreateNote = (mode: 'NOTE' | 'LIST') => {
    const now = Date.now();
    const newNote: Note = {
      id: `note-${now}`,
      title: mode === 'LIST' ? 'Nouvelle liste' : 'Nouvelle note',
      content: '',
      mode,
      items: [],
      isPinned: false,
      createdAt: now,
      updatedAt: now,
    };
    setNotes((prev) => [newNote, ...prev]);
    setSelectedNoteId(newNote.id);
    setActiveTab('editeur');
    showToast(mode === 'LIST' ? 'Nouvelle liste créée' : 'Nouvelle note créée');
  };

  const handleUpdateNote = (noteId: string, patch: Partial<Note>) => {
    setNotes((prev) =>
      prev.map((n) =>
        n.id === noteId ? { ...n, ...patch, updatedAt: Date.now() } : n
      )
    );
  };

  const handleTogglePin = (noteId: string) => {
    setNotes((prev) =>
      prev.map((n) =>
        n.id === noteId ? { ...n, isPinned: !n.isPinned, updatedAt: Date.now() } : n
      )
    );
  };

  const handleDeleteNote = (noteId: string) => {
    setNotes((prev) => {
      const remaining = prev.filter((n) => n.id !== noteId);
      if (selectedNoteId === noteId) {
        setSelectedNoteId(remaining[0]?.id || null);
      }
      return remaining;
    });
    setWidgets((prev) =>
      prev.map((w) => (w.noteId === noteId ? { ...w, noteId: null } : w))
    );
    showToast('Note supprimée');
  };

  const handleAddTask = (noteId: string, text: string) => {
    setNotes((prev) =>
      prev.map((n) => {
        if (n.id !== noteId) return n;
        const newItem = {
          id: `t-${Date.now()}-${Math.floor(Math.random() * 1000)}`,
          text,
          isDone: false,
          sortOrder: n.items.length,
        };
        return { ...n, items: [...n.items, newItem], updatedAt: Date.now() };
      })
    );
  };

  const handleToggleTask = (noteId: string, itemId: string) => {
    setNotes((prev) =>
      prev.map((n) => {
        if (n.id !== noteId) return n;
        return {
          ...n,
          items: n.items.map((it) =>
            it.id === itemId ? { ...it, isDone: !it.isDone } : it
          ),
          updatedAt: Date.now(),
        };
      })
    );
  };

  const handleDeleteTask = (noteId: string, itemId: string) => {
    setNotes((prev) =>
      prev.map((n) => {
        if (n.id !== noteId) return n;
        return {
          ...n,
          items: n.items.filter((it) => it.id !== itemId),
          updatedAt: Date.now(),
        };
      })
    );
  };

  const handleCreateWidget = (format: WidgetFormat) => {
    const nextId =
      widgets.reduce((max, w) => Math.max(max, w.id), 100) + 1;
    const defaultNote = notes[0] || null;
    const newWidget: WidgetConfig = {
      id: nextId,
      name: `Widget ${format.replace('x', ' × ')}`,
      format,
      noteId: defaultNote?.id || null,
      contentMode: defaultNote?.mode || 'NOTE',
      glass: { ...GLASS_PRESETS[1].glass },
      updatedAt: Date.now(),
    };
    setWidgets((prev) => [...prev, newWidget]);
    setSelectedWidgetId(newWidget.id);
    showToast(`Widget #${nextId} ajouté (${format.replace('x', ' × ')})`);
  };

  const handleDuplicateWidget = (widgetId: number) => {
    const source = widgets.find((w) => w.id === widgetId);
    if (!source) return;
    const nextId = widgets.reduce((max, w) => Math.max(max, w.id), 100) + 1;
    const copy: WidgetConfig = {
      ...source,
      id: nextId,
      name: `${source.name} (copie)`,
      glass: { ...source.glass },
      updatedAt: Date.now(),
    };
    setWidgets((prev) => [...prev, copy]);
    showToast(`Widget dupliqué (#${nextId})`);
  };

  const handleDeleteWidget = (widgetId: number) => {
    setWidgets((prev) => {
      const remaining = prev.filter((w) => w.id !== widgetId);
      if (selectedWidgetId === widgetId) {
        setSelectedWidgetId(remaining[0]?.id || null);
      }
      return remaining;
    });
    showToast('Widget supprimé');
  };

  const handleUpdateWidget = (widgetId: number, patch: Partial<WidgetConfig>) => {
    setWidgets((prev) =>
      prev.map((w) =>
        w.id === widgetId ? { ...w, ...patch, updatedAt: Date.now() } : w
      )
    );
  };

  const handleUpdateGlass = (widgetId: number, patch: Partial<GlassSettings>) => {
    setWidgets((prev) =>
      prev.map((w) =>
        w.id === widgetId
          ? {
              ...w,
              glass: { ...w.glass, ...patch },
              updatedAt: Date.now(),
            }
          : w
      )
    );
  };

  const handleApplyPreset = (widgetId: number, glass: GlassSettings) => {
    setWidgets((prev) =>
      prev.map((w) =>
        w.id === widgetId
          ? { ...w, glass: { ...glass }, updatedAt: Date.now() }
          : w
      )
    );
    showToast('Style Liquid Glass appliqué');
  };

  const handleResetWidget = (widgetId: number) => {
    handleApplyPreset(widgetId, GLASS_PRESETS[0].glass);
  };

  const handleOpenNote = (noteId: string) => {
    setSelectedNoteId(noteId);
    setActiveTab('editeur');
  };

  const handleOpenWidgetCustomizer = (widgetId: number) => {
    setSelectedWidgetId(widgetId);
    setActiveTab('personnalisation');
  };

  const handleDownloadZip = async () => {
    if (isDownloading) return;
    setIsDownloading(true);
    try {
      const result = await downloadAndroidProjectZip(notes, widgets);
      showToast(`${result.fileName} téléchargé (${result.fileCount} fichiers)`);
    } catch {
      showToast('Erreur lors de la création de l’archive ZIP.');
    } finally {
      setIsDownloading(false);
    }
  };

  return (
    <div className="min-h-screen flex flex-col bg-[#F5F7FA] dark:bg-[#0B1018] text-slate-900 dark:text-slate-100">
      {/* Strict 3-zone Top Bar Contract */}
      <header className="sticky top-0 z-30 h-16 bg-[#F5F7FA]/90 dark:bg-[#0B1018]/90 backdrop-blur-md border-b border-slate-200 dark:border-slate-800">
        <div className="max-w-7xl mx-auto h-full px-4 sm:px-6 flex items-center justify-between gap-8">
          {/* Zone 1: Single-line Brand Wordmark */}
          <button
            type="button"
            onClick={() => setActiveTab('accueil')}
            className="font-display text-lg font-bold tracking-tight text-slate-900 dark:text-slate-100 whitespace-nowrap shrink-0 cursor-pointer"
          >
            Instants Notes
          </button>

          {/* Zone 2: 5 concise single-line nav links */}
          <nav className="hidden md:flex items-center gap-6">
            {NAV_ITEMS.map((item) => {
              const active = activeTab === item.id;
              return (
                <button
                  key={item.id}
                  type="button"
                  onClick={() => setActiveTab(item.id)}
                  className={`text-sm font-medium py-1 border-b-2 transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                    active
                      ? 'text-[#0F5CE0] dark:text-[#4C8DFF] border-[#0F5CE0] dark:border-[#4C8DFF]'
                      : 'text-slate-600 dark:text-slate-400 border-transparent hover:text-slate-900 dark:hover:text-slate-100'
                  }`}
                >
                  {item.label}
                </button>
              );
            })}
          </nav>

          {/* Zone 3: 1 primary CTA */}
          <div className="flex items-center shrink-0">
            <button
              type="button"
              onClick={handleDownloadZip}
              disabled={isDownloading}
              className="inline-flex items-center gap-1.5 px-4 py-2 rounded-lg bg-[#0F5CE0] hover:bg-[#0D4EC2] dark:bg-[#4C8DFF] dark:hover:bg-[#3A7DF0] dark:text-[#0B1018] text-white text-xs font-semibold transition-colors whitespace-nowrap shrink-0 cursor-pointer disabled:opacity-60"
            >
              <Download className="w-3.5 h-3.5" />
              {isDownloading ? 'Export…' : 'Exporter APK source'}
            </button>
          </div>
        </div>
      </header>

      {/* Main Content */}
      <main className="flex-1 max-w-7xl w-full mx-auto px-4 sm:px-6 pt-8 pb-24 md:pb-16">
        {activeTab === 'accueil' && (
          <HomeView
            notes={notes}
            widgets={widgets}
            wallpaper={wallpaper}
            wallpapers={WALLPAPER_THEMES}
            onSelectWallpaper={setWallpaperId}
            onCreateNote={handleCreateNote}
            onOpenNote={handleOpenNote}
            onTogglePin={handleTogglePin}
            onDeleteNote={handleDeleteNote}
            onToggleTask={handleToggleTask}
            onOpenWidgetCustomizer={handleOpenWidgetCustomizer}
            onOpenProjectTab={() => setActiveTab('projet')}
            onDownloadZip={handleDownloadZip}
          />
        )}

        {activeTab === 'editeur' && (
          <EditorView
            notes={notes}
            widgets={widgets}
            selectedNoteId={selectedNoteId}
            wallpaper={wallpaper}
            onSelectNote={setSelectedNoteId}
            onCreateNote={handleCreateNote}
            onUpdateNote={handleUpdateNote}
            onAddTask={handleAddTask}
            onToggleTask={handleToggleTask}
            onDeleteTask={handleDeleteTask}
            onDeleteNote={handleDeleteNote}
            onOpenWidgetCustomizer={handleOpenWidgetCustomizer}
          />
        )}

        {activeTab === 'widgets' && (
          <WidgetsView
            widgets={widgets}
            notes={notes}
            wallpaper={wallpaper}
            wallpapers={WALLPAPER_THEMES}
            renderMode={renderMode}
            onSetRenderMode={setRenderMode}
            onSelectWallpaper={setWallpaperId}
            onCreateWidget={handleCreateWidget}
            onDuplicateWidget={handleDuplicateWidget}
            onDeleteWidget={handleDeleteWidget}
            onCustomizeWidget={handleOpenWidgetCustomizer}
            onOpenEditor={handleOpenNote}
            onToggleTask={handleToggleTask}
          />
        )}

        {activeTab === 'personnalisation' && (
          <CustomizationView
            widgets={widgets}
            notes={notes}
            selectedWidgetId={selectedWidgetId}
            wallpaper={wallpaper}
            wallpapers={WALLPAPER_THEMES}
            renderMode={renderMode}
            appTheme={appTheme}
            onSetAppTheme={setAppTheme}
            onSetRenderMode={setRenderMode}
            onSelectWallpaper={setWallpaperId}
            onSelectWidget={setSelectedWidgetId}
            onUpdateWidget={handleUpdateWidget}
            onUpdateGlass={handleUpdateGlass}
            onApplyPreset={handleApplyPreset}
            onResetWidget={handleResetWidget}
            onToggleTask={handleToggleTask}
          />
        )}

        {activeTab === 'projet' && (
          <AndroidProjectView
            notes={notes}
            widgets={widgets}
            onDownloadZip={handleDownloadZip}
          />
        )}
      </main>

      {/* Quiet Footer */}
      <footer className="hidden md:block border-t border-slate-200 dark:border-slate-800 py-5">
        <div className="max-w-7xl mx-auto px-6 flex items-center justify-between text-xs text-slate-500 dark:text-slate-400">
          <span>Instants Notes — Stockage 100 % local · Sans compte · Sans publicité</span>
          <span>Kotlin · Compose · AppWidgetProvider Canvas · Room · DataStore</span>
        </div>
      </footer>

      {/* Mobile Bottom Tab Bar (under 15% viewport cap combined with header) */}
      <nav className="md:hidden fixed bottom-0 left-0 right-0 z-40 h-14 bg-white/95 dark:bg-[#121926]/95 backdrop-blur-md border-t border-slate-200 dark:border-slate-800 grid grid-cols-5">
        {NAV_ITEMS.map((item) => {
          const Icon = item.icon;
          const active = activeTab === item.id;
          return (
            <button
              key={item.id}
              type="button"
              onClick={() => setActiveTab(item.id)}
              className={`flex flex-col items-center justify-center gap-0.5 text-[10px] font-medium whitespace-nowrap cursor-pointer ${
                active
                  ? 'text-[#0F5CE0] dark:text-[#4C8DFF]'
                  : 'text-slate-500 dark:text-slate-400'
              }`}
            >
              <Icon className="w-4 h-4" />
              <span>{item.shortLabel}</span>
            </button>
          );
        })}
      </nav>

      {/* Subtle Toast */}
      {toast && (
        <div
          role="status"
          className="fixed bottom-18 md:bottom-6 right-4 z-50 px-4 py-2.5 rounded-lg bg-slate-900 dark:bg-slate-100 text-white dark:text-slate-900 text-xs font-medium shadow-lg"
        >
          {toast}
        </div>
      )}
    </div>
  );
}
