import { useState } from 'react';
import {
  Check,
  Pin,
  Plus,
  Trash2,
  SlidersHorizontal,
} from 'lucide-react';
import type {
  Note,
  WallpaperTheme,
  WidgetConfig,
  WidgetContentMode,
} from '../types/instants';
import { countRemainingTasks, formatRelativeTimeFr } from '../utils/glass';
import { DrawingCanvas } from './DrawingCanvas';
import { LiquidGlassWidgetCard } from './LiquidGlassWidgetCard';

interface EditorViewProps {
  notes: Note[];
  widgets: WidgetConfig[];
  selectedNoteId: string | null;
  wallpaper: WallpaperTheme;
  onSelectNote: (noteId: string) => void;
  onCreateNote: (mode: WidgetContentMode) => void;
  onUpdateNote: (noteId: string, patch: Partial<Note>) => void;
  onAddTask: (noteId: string, text: string) => void;
  onToggleTask: (noteId: string, itemId: string) => void;
  onDeleteTask: (noteId: string, itemId: string) => void;
  onDeleteNote: (noteId: string) => void;
  onOpenWidgetCustomizer: (widgetId: number) => void;
}

export function EditorView({
  notes,
  widgets,
  selectedNoteId,
  wallpaper,
  onSelectNote,
  onCreateNote,
  onUpdateNote,
  onAddTask,
  onToggleTask,
  onDeleteTask,
  onDeleteNote,
  onOpenWidgetCustomizer,
}: EditorViewProps) {
  const [newTaskText, setNewTaskText] = useState('');
  const activeNote = notes.find((n) => n.id === selectedNoteId) || notes[0] || null;
  const linkedWidgets = activeNote
    ? widgets.filter((w) => w.noteId === activeNote.id)
    : [];
  const previewWidget = linkedWidgets[0] || widgets[0] || null;

  const handleAddTask = (e: React.FormEvent) => {
    e.preventDefault();
    if (!activeNote || !newTaskText.trim()) return;
    onAddTask(activeNote.id, newTaskText.trim());
    setNewTaskText('');
  };

  return (
    <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start animate-panel-in">
      {/* Left sidebar: note switcher */}
      <aside className="lg:col-span-3 space-y-3">
        <div className="flex items-center justify-between gap-2">
          <h2 className="text-sm font-semibold text-slate-900 dark:text-slate-100">
            Toutes les notes
          </h2>
          <button
            type="button"
            onClick={() => onCreateNote('NOTE')}
            className="inline-flex items-center gap-1 text-xs font-medium text-[#0F5CE0] dark:text-[#4C8DFF] hover:underline cursor-pointer"
          >
            <Plus className="w-3.5 h-3.5" />
            Ajouter
          </button>
        </div>

        <div className="divide-y divide-slate-200 dark:divide-slate-800 border-y border-slate-200 dark:border-slate-800">
          {notes.map((n) => {
            const isActive = activeNote?.id === n.id;
            const rem = countRemainingTasks(n.items);
            return (
              <button
                key={n.id}
                type="button"
                onClick={() => onSelectNote(n.id)}
                className={`w-full text-left px-3 py-3 transition-colors cursor-pointer ${
                  isActive
                    ? 'bg-white dark:bg-[#121926] text-slate-900 dark:text-slate-100'
                    : 'text-slate-600 dark:text-slate-400 hover:bg-slate-100 dark:hover:bg-slate-800/50'
                }`}
              >
                <div className="flex items-center justify-between gap-2">
                  <span className="text-sm font-medium truncate">
                    {n.title || 'Sans titre'}
                  </span>
                  {n.isPinned && (
                    <Pin className="w-3 h-3 shrink-0 text-[#0F5CE0] dark:text-[#4C8DFF]" />
                  )}
                </div>
                <p className="mt-0.5 text-xs text-slate-500 dark:text-slate-400 tabular-nums">
                  {n.mode === 'LIST'
                    ? `Liste · ${rem} restante${rem > 1 ? 's' : ''}`
                    : n.mode === 'DRAWING'
                      ? 'Dessin'
                      : 'Note'}
                </p>
              </button>
            );
          })}
        </div>
      </aside>

      {/* Center: Full Editor */}
      <section className="lg:col-span-5 rounded-2xl bg-white dark:bg-[#121926] border border-slate-200 dark:border-slate-800 p-6 space-y-5">
        {!activeNote ? (
          <div className="py-12 text-center space-y-3">
            <p className="text-sm text-slate-600 dark:text-slate-400">
              Aucune note sélectionnée.
            </p>
            <button
              type="button"
              onClick={() => onCreateNote('NOTE')}
              className="px-4 py-2 rounded-lg bg-[#0F5CE0] text-white text-sm font-semibold cursor-pointer"
            >
              Créer ma première note
            </button>
          </div>
        ) : (
          <>
            <div className="flex flex-wrap items-center justify-between gap-3">
              <div className="inline-flex items-center gap-1 p-1 rounded-lg bg-slate-100 dark:bg-slate-800/80">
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
                    onClick={() => onUpdateNote(activeNote.id, { mode: m.id })}
                    className={`px-3 py-1.5 text-xs font-medium rounded-md transition-colors cursor-pointer ${
                      activeNote.mode === m.id
                        ? 'bg-white dark:bg-[#121926] text-slate-900 dark:text-slate-100 shadow-xs'
                        : 'text-slate-600 dark:text-slate-400'
                    }`}
                  >
                    {m.label}
                  </button>
                ))}
              </div>

              <div className="flex items-center gap-2 text-xs text-slate-500 dark:text-slate-400">
                <span>Sauvegarde auto · {formatRelativeTimeFr(activeNote.updatedAt)}</span>
                <button
                  type="button"
                  onClick={() =>
                    onUpdateNote(activeNote.id, { isPinned: !activeNote.isPinned })
                  }
                  aria-label="Épingler"
                  className={`p-1.5 rounded-md cursor-pointer ${
                    activeNote.isPinned
                      ? 'text-[#0F5CE0] dark:text-[#4C8DFF]'
                      : 'text-slate-400 hover:text-slate-700 dark:hover:text-slate-200'
                  }`}
                >
                  <Pin className="w-4 h-4" />
                </button>
                <button
                  type="button"
                  onClick={() => onDeleteNote(activeNote.id)}
                  aria-label="Supprimer cette note"
                  className="p-1.5 rounded-md text-slate-400 hover:text-red-600 dark:hover:text-red-400 cursor-pointer"
                >
                  <Trash2 className="w-4 h-4" />
                </button>
              </div>
            </div>

            <input
              type="text"
              value={activeNote.title}
              onChange={(e) =>
                onUpdateNote(activeNote.id, { title: e.target.value })
              }
              placeholder="Titre de la note"
              className="w-full bg-transparent text-2xl font-bold font-display text-slate-900 dark:text-slate-100 placeholder:text-slate-400 focus:outline-none border-b border-transparent focus:border-slate-200 dark:focus:border-slate-700 pb-2"
            />

            {activeNote.mode === 'DRAWING' ? (
              <DrawingCanvas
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
                rows={11}
                placeholder="Écrivez librement… vos widgets liés se mettent à jour instantanément."
                className="w-full rounded-xl bg-slate-50 dark:bg-[#0B1018] border border-slate-200 dark:border-slate-800 p-4 text-[15px] leading-relaxed text-slate-800 dark:text-slate-200 placeholder:text-slate-400 focus:outline-none focus:ring-2 focus:ring-[#0F5CE0]/25 resize-y"
              />
            ) : (
              <div className="space-y-4">
                <form onSubmit={handleAddTask} className="flex items-center gap-2">
                  <input
                    type="text"
                    value={newTaskText}
                    onChange={(e) => setNewTaskText(e.target.value)}
                    placeholder="Ajouter une nouvelle tâche…"
                    className="flex-1 px-3.5 py-2.5 text-sm rounded-lg bg-slate-50 dark:bg-[#0B1018] border border-slate-200 dark:border-slate-800 text-slate-900 dark:text-slate-100 placeholder:text-slate-400 focus:outline-none focus:ring-2 focus:ring-[#0F5CE0]/25"
                  />
                  <button
                    type="submit"
                    className="px-4 py-2.5 rounded-lg bg-[#0F5CE0] hover:bg-[#0D4EC2] dark:bg-[#4C8DFF] dark:text-[#0B1018] text-white text-sm font-semibold whitespace-nowrap shrink-0 cursor-pointer"
                  >
                    Ajouter
                  </button>
                </form>

                <div className="text-xs text-slate-500 dark:text-slate-400 tabular-nums">
                  {countRemainingTasks(activeNote.items)} tâche
                  {countRemainingTasks(activeNote.items) > 1 ? 's' : ''} restante
                  {countRemainingTasks(activeNote.items) > 1 ? 's' : ''} sur{' '}
                  {activeNote.items.length}
                </div>

                <ul className="divide-y divide-slate-100 dark:divide-slate-800/80">
                  {activeNote.items.map((item) => (
                    <li
                      key={item.id}
                      className="flex items-center gap-3 py-2.5 group"
                    >
                      <button
                        type="button"
                        onClick={() => onToggleTask(activeNote.id, item.id)}
                        aria-label={item.isDone ? 'Décocher' : 'Cocher'}
                        className={`w-5 h-5 rounded-md border flex items-center justify-center shrink-0 transition-colors cursor-pointer ${
                          item.isDone
                            ? 'bg-[#0F5CE0] border-[#0F5CE0] dark:bg-[#4C8DFF] dark:border-[#4C8DFF] text-white dark:text-[#0B1018]'
                            : 'border-slate-300 dark:border-slate-600 hover:border-[#0F5CE0]'
                        }`}
                      >
                        {item.isDone && <Check className="w-3.5 h-3.5 stroke-[3]" />}
                      </button>
                      <input
                        type="text"
                        value={item.text}
                        onChange={(e) => {
                          const updatedItems = activeNote.items.map((it) =>
                            it.id === item.id ? { ...it, text: e.target.value } : it
                          );
                          onUpdateNote(activeNote.id, { items: updatedItems });
                        }}
                        className={`flex-1 bg-transparent text-sm focus:outline-none ${
                          item.isDone
                            ? 'line-through text-slate-400 dark:text-slate-500'
                            : 'text-slate-800 dark:text-slate-200'
                        }`}
                      />
                      <button
                        type="button"
                        onClick={() => onDeleteTask(activeNote.id, item.id)}
                        aria-label="Supprimer la tâche"
                        className="p-1.5 text-slate-400 hover:text-red-600 dark:hover:text-red-400 opacity-70 group-hover:opacity-100 cursor-pointer"
                      >
                        <Trash2 className="w-3.5 h-3.5" />
                      </button>
                    </li>
                  ))}
                  {activeNote.items.length === 0 && (
                    <li className="py-6 text-sm text-slate-400 text-center">
                      Ajoutez votre première tâche ci-dessus.
                    </li>
                  )}
                </ul>
              </div>
            )}
          </>
        )}
      </section>

      {/* Right panel: Instant synchronized widget preview */}
      <aside className="lg:col-span-4 space-y-4">
        <h3 className="text-sm font-semibold text-slate-900 dark:text-slate-100">
          Synchronisation directe sur widget
        </h3>

        {previewWidget && activeNote && (
          <div
            className="rounded-2xl p-5 border border-slate-200 dark:border-slate-800"
            style={{ background: wallpaper.backgroundCss }}
          >
            <LiquidGlassWidgetCard
              widget={{
                ...previewWidget,
                contentMode: activeNote.mode,
                format: '4x2',
              }}
              note={activeNote}
              renderMode="compose"
              onToggleTask={onToggleTask}
              className="min-h-[164px]"
            />
          </div>
        )}

        <div className="space-y-2 pt-2">
          <p className="text-xs font-medium text-slate-500 dark:text-slate-400">
            Widgets liés à cette note ({linkedWidgets.length})
          </p>
          {linkedWidgets.length === 0 ? (
            <p className="text-xs text-slate-500 dark:text-slate-400 leading-relaxed">
              Aucun widget n’affiche encore cette note. Associez-la depuis l’onglet
              Personnalisation.
            </p>
          ) : (
            <div className="divide-y divide-slate-200 dark:divide-slate-800 border-y border-slate-200 dark:border-slate-800">
              {linkedWidgets.map((w) => (
                <div
                  key={w.id}
                  className="py-2.5 flex items-center justify-between gap-3"
                >
                  <div className="min-w-0">
                    <p className="text-sm font-medium text-slate-900 dark:text-slate-100 truncate">
                      {w.name}
                    </p>
                    <p className="text-xs text-slate-500 dark:text-slate-400 tabular-nums">
                      {w.format.replace('x', ' × ')} · ID #{w.id}
                    </p>
                  </div>
                  <button
                    type="button"
                    onClick={() => onOpenWidgetCustomizer(w.id)}
                    className="inline-flex items-center gap-1.5 text-xs font-medium text-[#0F5CE0] dark:text-[#4C8DFF] hover:underline whitespace-nowrap shrink-0 cursor-pointer"
                  >
                    <SlidersHorizontal className="w-3.5 h-3.5" />
                    Régler
                  </button>
                </div>
              ))}
            </div>
          )}
        </div>
      </aside>
    </div>
  );
}
