import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  Code2,
  Download,
  Edit3,
  Home,
  LayoutGrid,
  Monitor,
} from 'lucide-react';
import {
  buildStudioExportJson,
  downloadAndroidProjectZip,
} from './androidProject/generateProject';
import { AndroidProjectView } from './components/AndroidProjectView';
import { CustomizationView } from './components/CustomizationView';
import { EditorView } from './components/EditorView';
import { HomeView } from './components/HomeView';
import { NotePopupModal } from './components/NotePopupModal';
import { WidgetsView } from './components/WidgetsView';
import { WorkstationView } from './components/WorkstationView';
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
  WidgetContentMode,
  WidgetFormat,
} from './types/instants';
import {
  downloadBackupFile,
  parseBackupJson,
  saveRestoredPopupBg,
} from './utils/backup';

const STORAGE_KEYS = {
  notes: 'instants_notes_v1_notes',
  widgets: 'instants_notes_v1_widgets',
  wallpaper: 'instants_notes_v1_wallpaper',
  theme: 'instants_notes_v2_theme',
};

const UNTOUCHED_SAMPLE_CONTENTS: Record<string, string> = {
  'note-courses': 'Passer au marché samedi matin avant 10h pour les produits frais.',
  'note-idees':
    'Prioriser la rapidité des widgets 2×2 et 4×2 dès la première version.\nConserver un stockage 100 % local avec Room sans aucun compte requis.\nTester les bordures lumineuses sur Android 12, 13, 14 et 15.',
  'note-routine': '',
  'note-voyage':
    'Départ gare de Lyon à 08h42 (voiture 14, place 32).\nCheck-in hébergement à partir de 15h00.\nPenser au chargeur USB-C et à la veste imperméable.',
};

function isUntouchedSampleNote(note: Note): boolean {
  if (!(note.id in UNTOUCHED_SAMPLE_CONTENTS)) return false;
  if (note.content !== UNTOUCHED_SAMPLE_CONTENTS[note.id]) return false;
  if (note.drawingDataUrl) return false;
  if (note.id === 'note-courses') {
    return (
      note.items.length === 5 &&
      note.items[0]?.text === 'Pain au levain et beurre demi-sel'
    );
  }
  if (note.id === 'note-routine') {
    return (
      note.items.length === 3 &&
      note.items[0]?.text === 'Préparer le sac et la gourde'
    );
  }
  return note.items.length === 0;
}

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
  { id: 'atelier', label: 'Atelier', shortLabel: 'Atelier', icon: Monitor },
  { id: 'accueil', label: 'Accueil', shortLabel: 'Accueil', icon: Home },
  { id: 'editeur', label: 'Éditeur', shortLabel: 'Éditeur', icon: Edit3 },
  { id: 'widgets', label: 'Mes widgets', shortLabel: 'Widgets', icon: LayoutGrid },
  { id: 'projet', label: 'Projet Android', shortLabel: 'APK', icon: Code2 },
];

export default function App() {
  const [notes, setNotes] = useState<Note[]>(() =>
    loadFromStorage(STORAGE_KEYS.notes, INITIAL_NOTES).filter(
      (n) => !isUntouchedSampleNote(n)
    )
  );
  const [widgets, setWidgets] = useState<WidgetConfig[]>(() =>
    loadFromStorage(STORAGE_KEYS.widgets, INITIAL_WIDGETS)
  );
  const [wallpaperId, setWallpaperId] = useState<string>(() =>
    loadFromStorage(STORAGE_KEYS.wallpaper, WALLPAPER_THEMES[1].id)
  );
  const [appTheme, setAppTheme] = useState<'light' | 'dark'>(() =>
    loadFromStorage(STORAGE_KEYS.theme, 'dark')
  );
  const [activeTab, setActiveTab] = useState<AppTab>('atelier');
  const [selectedNoteId, setSelectedNoteId] = useState<string | null>(
    () => INITIAL_NOTES[0]?.id ?? null
  );
  const [selectedWidgetId, setSelectedWidgetId] = useState<number | null>(
    () => INITIAL_WIDGETS[0]?.id ?? null
  );
  const [renderMode, setRenderMode] = useState<'compose' | 'remoteviews'>('compose');
  const [popupWidgetId, setPopupWidgetId] = useState<number | null>(null);
  const [isDownloading, setIsDownloading] = useState(false);
  const [toast, setToast] = useState<string | null>(null);

  const notesRef = useRef(notes);
  notesRef.current = notes;
  const widgetsRef = useRef(widgets);
  widgetsRef.current = widgets;

  // Debounce localStorage serialization so 60fps slider drags never stall the main thread
  useEffect(() => {
    const timer = window.setTimeout(() => {
      try {
        localStorage.setItem(STORAGE_KEYS.notes, JSON.stringify(notes));
      } catch {
        // Ignore quota errors
      }
    }, 250);
    return () => window.clearTimeout(timer);
  }, [notes]);

  useEffect(() => {
    const timer = window.setTimeout(() => {
      try {
        localStorage.setItem(STORAGE_KEYS.widgets, JSON.stringify(widgets));
      } catch {
        // Ignore quota errors
      }
    }, 250);
    return () => window.clearTimeout(timer);
  }, [widgets]);

  useEffect(() => {
    const flush = () => {
      try {
        localStorage.setItem(STORAGE_KEYS.notes, JSON.stringify(notesRef.current));
        localStorage.setItem(STORAGE_KEYS.widgets, JSON.stringify(widgetsRef.current));
      } catch {
        // Ignore quota errors
      }
    };
    window.addEventListener('beforeunload', flush);
    return () => window.removeEventListener('beforeunload', flush);
  }, []);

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

  const showToast = useCallback((message: string) => {
    setToast(message);
    window.setTimeout(() => {
      setToast((current) => (current === message ? null : current));
    }, 3400);
  }, []);

  // Vérifie les alarmes de notes côté web (notification navigateur + alerte in-app)
  useEffect(() => {
    const checkAlarms = () => {
      const now = Date.now();
      const due = notesRef.current.filter(
        (n) => typeof n.reminderAt === 'number' && n.reminderAt <= now
      );
      if (due.length === 0) return;

      for (const n of due) {
        const label =
          n.mode === 'LIST'
            ? n.items.find((i) => !i.isDone)?.text || 'Liste à consulter'
            : n.mode === 'DRAWING'
              ? 'Dessin à consulter'
              : n.content.trim().slice(0, 80) || 'Note à consulter';
        showToast(`Rappel : ${label}`);
        if (typeof Notification !== 'undefined' && Notification.permission === 'granted') {
          try {
            new Notification(
              n.mode === 'LIST'
                ? 'Rappel · Liste'
                : n.mode === 'DRAWING'
                  ? 'Rappel · Dessin'
                  : 'Rappel · Note',
              { body: label }
            );
          } catch {
            // Ignore notification errors in restricted iframes
          }
        }
      }

      const dueIds = new Set(due.map((n) => n.id));
      setNotes((prev) =>
        prev.map((n) => (dueIds.has(n.id) ? { ...n, reminderAt: null } : n))
      );
    };

    const timer = window.setInterval(checkAlarms, 15000);
    return () => window.clearInterval(timer);
  }, [showToast]);

  const wallpaper = useMemo(
    () => WALLPAPER_THEMES.find((w) => w.id === wallpaperId) || WALLPAPER_THEMES[0],
    [wallpaperId]
  );

  const handleCreateNote = (mode: WidgetContentMode, stayInAtelier = false) => {
    const now = Date.now();
    const newNote: Note = {
      id: `note-${now}`,
      title: '',
      content: '',
      mode,
      items: [],
      isPinned: false,
      createdAt: now,
      updatedAt: now,
    };
    setNotes((prev) => [newNote, ...prev]);
    setSelectedNoteId(newNote.id);
    if (!stayInAtelier) {
      setActiveTab('editeur');
    }
    showToast(
      mode === 'LIST'
        ? 'Nouvelle liste créée'
        : mode === 'DRAWING'
          ? 'Nouveau dessin créé'
          : 'Nouvelle note créée'
    );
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
      glass: { ...GLASS_PRESETS[0].glass },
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

  const handleUpdateWidget = useCallback((widgetId: number, patch: Partial<WidgetConfig>) => {
    setWidgets((prev) =>
      prev.map((w) =>
        w.id === widgetId ? { ...w, ...patch, updatedAt: Date.now() } : w
      )
    );
  }, []);

  const handleUpdateGlass = useCallback((widgetId: number, patch: Partial<GlassSettings>) => {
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
  }, []);

  const handleApplyPreset = useCallback(
    (widgetId: number, glass: GlassSettings) => {
      setWidgets((prev) =>
        prev.map((w) =>
          w.id === widgetId
            ? { ...w, glass: { ...glass }, updatedAt: Date.now() }
            : w
        )
      );
      showToast('Style Liquid Glass appliqué');
    },
    [showToast]
  );

  const handleResetWidget = useCallback(
    (widgetId: number) => {
      handleApplyPreset(widgetId, GLASS_PRESETS[0].glass);
    },
    [handleApplyPreset]
  );

  const handleSwitchWidgetNote = useCallback(
    (widgetId: number, direction: 'prev' | 'next') => {
      const currentNotes = notesRef.current;
      if (currentNotes.length <= 1) return;
      const delta = direction === 'next' ? 1 : -1;
      setWidgets((prev) =>
        prev.map((w) => {
          if (w.id !== widgetId) return w;
          const idx = currentNotes.findIndex((n) => n.id === w.noteId);
          const safeIdx = idx >= 0 ? idx : 0;
          const nextNote =
            currentNotes[(safeIdx + delta + currentNotes.length) % currentNotes.length];
          setSelectedNoteId(nextNote.id);
          return {
            ...w,
            noteId: nextNote.id,
            contentMode: nextNote.mode,
            updatedAt: Date.now(),
          };
        })
      );
    },
    []
  );

  const handleOpenPopup = useCallback((noteId: string | null, widgetId: number) => {
    setSelectedWidgetId(widgetId);
    if (noteId) {
      setSelectedNoteId(noteId);
    } else if (notesRef.current[0]) {
      const fallback = notesRef.current[0];
      setSelectedNoteId(fallback.id);
      setWidgets((prev) =>
        prev.map((w) =>
          w.id === widgetId ? { ...w, noteId: fallback.id, contentMode: fallback.mode } : w
        )
      );
    } else {
      const targetWidget = widgetsRef.current.find((w) => w.id === widgetId);
      const now = Date.now();
      const created: Note = {
        id: `note-${now}`,
        title: '',
        content: '',
        mode: targetWidget?.contentMode || 'NOTE',
        items: [],
        isPinned: false,
        createdAt: now,
        updatedAt: now,
      };
      setNotes([created]);
      setSelectedNoteId(created.id);
      setWidgets((prev) =>
        prev.map((w) =>
          w.id === widgetId ? { ...w, noteId: created.id, contentMode: created.mode } : w
        )
      );
    }
    setPopupWidgetId(widgetId);
  }, []);

  const handleChangePopupMode = useCallback(
    (noteId: string, mode: WidgetContentMode) => {
      handleUpdateNote(noteId, { mode });
      setWidgets((prev) =>
        prev.map((w) => (w.noteId === noteId ? { ...w, contentMode: mode } : w))
      );
    },
    []
  );

  const handleOpenNote = (noteId: string) => {
    setSelectedNoteId(noteId);
    setActiveTab('editeur');
  };

  const handleOpenWidgetCustomizer = (widgetId: number) => {
    setSelectedWidgetId(widgetId);
    setActiveTab('atelier');
  };

  const handleCopyJson = async () => {
    try {
      const json = buildStudioExportJson(notes, widgets);
      await navigator.clipboard.writeText(json);
      showToast('Configuration JSON copiée pour l’APK');
    } catch {
      showToast('Impossible de copier le JSON dans ce navigateur.');
    }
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

  const handleExportBackup = () => {
    try {
      downloadBackupFile(notes, widgets);
      showToast('Sauvegarde enregistrée (instants_notes_sauvegarde.json)');
    } catch {
      showToast('Impossible de créer le fichier de sauvegarde.');
    }
  };

  const handleImportBackup = async (file: File) => {
    try {
      const text = await file.text();
      const restored = parseBackupJson(text);
      setNotes((prev) => {
        const byId = new Map<string, Note>();
        for (const n of prev) byId.set(n.id, n);
        for (const n of restored.notes) byId.set(n.id, n);
        return Array.from(byId.values()).sort((a, b) => {
          if (a.isPinned !== b.isPinned) return a.isPinned ? -1 : 1;
          return b.updatedAt - a.updatedAt;
        });
      });
      if (restored.notes.length > 0) {
        setSelectedNoteId(restored.notes[0].id);
      }
      if (restored.widgets.length > 0) {
        setWidgets((prev) => {
          const byId = new Map<number, WidgetConfig>();
          for (const w of prev) byId.set(w.id, w);
          for (const w of restored.widgets) byId.set(w.id, w);
          return Array.from(byId.values());
        });
      }
      saveRestoredPopupBg(restored.popupBgHex);
      showToast(`${restored.notes.length} note(s), liste(s) ou dessin(s) restauré(s)`);
    } catch {
      showToast('Fichier de sauvegarde invalide.');
    }
  };

  return (
    <div className="min-h-screen flex flex-col bg-[#F5F7FA] dark:bg-[#080B10] text-slate-900 dark:text-slate-100">
      {/* Strict 3-zone Top Bar Contract */}
      <header className="sticky top-0 z-30 h-16 bg-[#F5F7FA]/95 dark:bg-[#0B1018]/95 backdrop-blur-md border-b border-slate-200 dark:border-[#1E293B]">
        <div className="max-w-[1600px] mx-auto h-full px-4 sm:px-6 flex items-center justify-between gap-8">
          {/* Zone 1: Brand icon + single-line Wordmark */}
          <button
            type="button"
            onClick={() => setActiveTab('atelier')}
            className="inline-flex items-center gap-2.5 font-display text-lg font-bold tracking-tight text-slate-900 dark:text-slate-100 whitespace-nowrap shrink-0 cursor-pointer"
          >
            <img
              src="/src/assets/images/instants_notes_logo_1797952534596.jpg"
              alt="Logo Instants Notes"
              width={30}
              height={30}
              className="w-[30px] h-[30px] rounded-[9px] object-cover shadow-xs ring-1 ring-white/20 shrink-0"
            />
            <span>Instants Notes</span>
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
                      ? 'text-[#0F5CE0] dark:text-[#60A5FA] border-[#0F5CE0] dark:border-[#60A5FA]'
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
              className="inline-flex items-center gap-1.5 px-4 py-2 rounded-lg bg-[#0F5CE0] hover:bg-[#0D4EC2] dark:bg-[#60A5FA] dark:hover:bg-[#3B82F6] dark:text-[#0B1018] text-white text-xs font-semibold transition-colors whitespace-nowrap shrink-0 cursor-pointer disabled:opacity-60"
            >
              <Download className="w-3.5 h-3.5" />
              {isDownloading ? 'Export…' : 'Exporter APK source'}
            </button>
          </div>
        </div>
      </header>

      {/* Main Content */}
      {activeTab === 'atelier' ? (
        <main className="flex-1 w-full pb-14 md:pb-0">
          <WorkstationView
            notes={notes}
            widgets={widgets}
            selectedNoteId={selectedNoteId}
            selectedWidgetId={selectedWidgetId}
            wallpaper={wallpaper}
            wallpapers={WALLPAPER_THEMES}
            renderMode={renderMode}
            appTheme={appTheme}
            onSetAppTheme={setAppTheme}
            onSetRenderMode={setRenderMode}
            onSelectWallpaper={setWallpaperId}
            onSelectNote={setSelectedNoteId}
            onSelectWidget={setSelectedWidgetId}
            onCreateNote={(mode) => handleCreateNote(mode, true)}
            onUpdateNote={handleUpdateNote}
            onDeleteNote={handleDeleteNote}
            onAddTask={handleAddTask}
            onToggleTask={handleToggleTask}
            onDeleteTask={handleDeleteTask}
            onCreateWidget={handleCreateWidget}
            onDuplicateWidget={handleDuplicateWidget}
            onDeleteWidget={handleDeleteWidget}
            onUpdateWidget={handleUpdateWidget}
            onUpdateGlass={handleUpdateGlass}
            onApplyPreset={handleApplyPreset}
            onResetWidget={handleResetWidget}
            onCopyJson={handleCopyJson}
            onOpenProjectTab={() => setActiveTab('projet')}
            onSwitchWidgetNote={handleSwitchWidgetNote}
            onOpenPopup={handleOpenPopup}
          />
        </main>
      ) : (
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
            onExportBackup={handleExportBackup}
            onImportBackup={handleImportBackup}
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
            onSwitchWidgetNote={handleSwitchWidgetNote}
            onOpenPopup={handleOpenPopup}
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
      )}

      {/* Quiet Footer (hidden inside full-height Atelier workstation) */}
      {activeTab !== 'atelier' && (
        <footer className="hidden md:block border-t border-slate-200 dark:border-[#1E293B] py-5">
          <div className="max-w-7xl mx-auto px-6 flex items-center justify-between text-xs text-slate-500 dark:text-slate-400">
            <span>Instants Notes — Stockage 100 % local · Sans compte · Sans publicité</span>
            <span>Kotlin · Compose · AppWidgetProvider Canvas · Room · DataStore</span>
          </div>
        </footer>
      )}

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

      {/* Grande fenêtre popup d'édition rapide déclenchée depuis un widget */}
      {popupWidgetId !== null && (() => {
        const activePopupWidget = widgets.find((w) => w.id === popupWidgetId) || null;
        const popupNote =
          (activePopupWidget && notes.find((n) => n.id === activePopupWidget.noteId)) ||
          notes.find((n) => n.id === selectedNoteId) ||
          notes[0] ||
          null;
        const popupIndex = popupNote
          ? Math.max(0, notes.findIndex((n) => n.id === popupNote.id))
          : 0;
        return (
          <NotePopupModal
            note={popupNote}
            noteIndex={popupIndex}
            noteCount={notes.length}
            widgetName={activePopupWidget?.name}
            onClose={() => setPopupWidgetId(null)}
            onSwitchNote={(dir) => handleSwitchWidgetNote(popupWidgetId, dir)}
            onUpdateNote={handleUpdateNote}
            onTogglePin={handleTogglePin}
            onAddTask={handleAddTask}
            onToggleTask={handleToggleTask}
            onDeleteTask={handleDeleteTask}
            onDeleteNote={handleDeleteNote}
            onChangeMode={handleChangePopupMode}
          />
        );
      })()}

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
