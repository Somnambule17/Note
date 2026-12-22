import { useEffect, useState } from 'react';
import {
  Check,
  ChevronLeft,
  ChevronRight,
  Pin,
  Plus,
  Trash2,
  X,
} from 'lucide-react';
import type { Note, WidgetContentMode } from '../types/instants';
import { countRemainingTasks } from '../utils/glass';
import { DrawingCanvas } from './DrawingCanvas';

interface NotePopupModalProps {
  note: Note | null;
  noteIndex: number;
  noteCount: number;
  widgetName?: string;
  onClose: () => void;
  onSwitchNote: (direction: 'prev' | 'next') => void;
  onUpdateNote: (noteId: string, patch: Partial<Note>) => void;
  onTogglePin: (noteId: string) => void;
  onAddTask: (noteId: string, text: string) => void;
  onToggleTask: (noteId: string, itemId: string) => void;
  onDeleteTask: (noteId: string, itemId: string) => void;
  onChangeMode: (noteId: string, mode: WidgetContentMode) => void;
}

export function NotePopupModal({
  note,
  noteIndex,
  noteCount,
  widgetName,
  onClose,
  onSwitchNote,
  onUpdateNote,
  onTogglePin,
  onAddTask,
  onToggleTask,
  onDeleteTask,
  onChangeMode,
}: NotePopupModalProps) {
  const [newTaskText, setNewTaskText] = useState('');

  useEffect(() => {
    setNewTaskText('');
  }, [note?.id]);

  useEffect(() => {
    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        onClose();
      }
    };
    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [onClose]);

  if (!note) return null;

  const sortedItems = [...note.items].sort((a, b) => a.sortOrder - b.sortOrder);
  const remaining = countRemainingTasks(sortedItems);

  const handleTaskSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    const clean = newTaskText.trim();
    if (!clean) return;
    onAddTask(note.id, clean);
    setNewTaskText('');
  };

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center p-4 sm:p-6 bg-black/65 backdrop-blur-sm animate-panel-in"
      role="dialog"
      aria-modal="true"
      aria-label={`Modifier la note ${note.title || 'Sans titre'}`}
      onClick={onClose}
    >
      <div
        className={`w-full ${note.mode === 'DRAWING' ? 'max-w-3xl' : 'max-w-2xl'} min-h-[62vh] max-h-[90vh] flex flex-col rounded-3xl bg-white/95 dark:bg-[#0F1623]/96 border border-slate-200 dark:border-[#2A374E] shadow-[0_32px_90px_rgba(0,0,0,0.62)] overflow-hidden transition-all`}
        onClick={(e) => e.stopPropagation()}
      >
        {/* Barre supérieure : navigation gauche/droite entre notes + actions */}
        <header className="px-5 sm:px-6 py-4 border-b border-slate-200 dark:border-[#1F2B3F] flex flex-wrap items-center justify-between gap-3 shrink-0">
          <div className="flex items-center gap-2 min-w-0">
            {noteCount > 1 && (
              <div className="inline-flex items-center gap-1 p-0.5 rounded-xl bg-slate-100 dark:bg-[#182233] border border-slate-200 dark:border-[#26344B]">
                <button
                  type="button"
                  onClick={() => onSwitchNote('prev')}
                  aria-label="Note précédente"
                  className="p-1.5 rounded-lg text-slate-700 dark:text-slate-200 hover:bg-white dark:hover:bg-[#25334B] transition-colors cursor-pointer"
                >
                  <ChevronLeft className="w-4 h-4" />
                </button>
                <span className="px-1.5 text-xs font-mono tabular-nums text-slate-600 dark:text-slate-300">
                  {noteIndex + 1}/{noteCount}
                </span>
                <button
                  type="button"
                  onClick={() => onSwitchNote('next')}
                  aria-label="Note suivante"
                  className="p-1.5 rounded-lg text-slate-700 dark:text-slate-200 hover:bg-white dark:hover:bg-[#25334B] transition-colors cursor-pointer"
                >
                  <ChevronRight className="w-4 h-4" />
                </button>
              </div>
            )}
            {widgetName && (
              <span className="text-xs font-medium text-slate-500 dark:text-slate-400 truncate max-w-[180px]">
                {widgetName}
              </span>
            )}
          </div>

          <div className="flex items-center gap-2 shrink-0">
            <div className="inline-flex p-0.5 rounded-lg bg-slate-100 dark:bg-[#182233] border border-slate-200 dark:border-[#26344B]">
              {(
                [
                  { id: 'NOTE', label: 'Note' },
                  { id: 'LIST', label: 'Liste' },
                  { id: 'DRAWING', label: 'Dessin' },
                ] as { id: WidgetContentMode; label: string }[]
              ).map((tab) => (
                <button
                  key={tab.id}
                  type="button"
                  onClick={() => onChangeMode(note.id, tab.id)}
                  className={`px-3 py-1 text-xs font-semibold rounded-md transition-colors cursor-pointer ${
                    note.mode === tab.id
                      ? 'bg-white dark:bg-[#26354E] text-slate-900 dark:text-white shadow-xs'
                      : 'text-slate-500 dark:text-slate-400'
                  }`}
                >
                  {tab.label}
                </button>
              ))}
            </div>

            <button
              type="button"
              onClick={() => onTogglePin(note.id)}
              aria-label={note.isPinned ? 'Désépingler' : 'Épingler'}
              className={`p-2 rounded-xl border transition-colors cursor-pointer ${
                note.isPinned
                  ? 'bg-blue-50 dark:bg-[#1B2B47] border-[#0F5CE0]/50 dark:border-[#60A5FA]/60 text-[#0F5CE0] dark:text-[#60A5FA]'
                  : 'border-slate-200 dark:border-[#26344B] text-slate-500 dark:text-slate-400 hover:text-slate-900 dark:hover:text-white'
              }`}
            >
              <Pin className="w-4 h-4" />
            </button>

            <button
              type="button"
              onClick={onClose}
              aria-label="Fermer la fenêtre"
              className="p-2 rounded-xl border border-slate-200 dark:border-[#26344B] text-slate-600 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-[#1C283B] transition-colors cursor-pointer"
            >
              <X className="w-4 h-4" />
            </button>
          </div>
        </header>

        {/* Corps spacieux et très lisible */}
        <div
          key={note.id}
          className="flex-1 min-h-0 overflow-y-auto code-scroll p-5 sm:p-7 flex flex-col gap-5 animate-note-switch"
        >
          <input
            type="text"
            value={note.title}
            onChange={(e) => onUpdateNote(note.id, { title: e.target.value })}
            placeholder="Titre de la note"
            className="w-full bg-transparent text-2xl sm:text-[26px] font-display font-bold tracking-tight text-slate-900 dark:text-slate-50 placeholder:text-slate-400 dark:placeholder:text-slate-500 focus:outline-none"
          />

          {note.mode === 'DRAWING' ? (
            <div className="flex-1 min-h-0 flex flex-col">
              <DrawingCanvas
                value={note.drawingDataUrl}
                onChange={(drawingDataUrl) =>
                  onUpdateNote(note.id, { drawingDataUrl })
                }
              />
            </div>
          ) : note.mode === 'NOTE' ? (
            <textarea
              value={note.content}
              onChange={(e) => onUpdateNote(note.id, { content: e.target.value })}
              placeholder="Rédigez votre note ici en grand format…"
              className="flex-1 min-h-[260px] w-full bg-transparent text-base sm:text-[17px] leading-[1.7] text-slate-800 dark:text-slate-100 placeholder:text-slate-400 dark:placeholder:text-slate-500 resize-none focus:outline-none"
            />
          ) : (
            <div className="flex flex-col gap-4 flex-1">
              <form onSubmit={handleTaskSubmit} className="flex gap-2">
                <input
                  type="text"
                  value={newTaskText}
                  onChange={(e) => setNewTaskText(e.target.value)}
                  placeholder="Ajouter une tâche…"
                  className="flex-1 min-w-0 px-4 py-3 text-sm sm:text-base rounded-xl bg-slate-100 dark:bg-[#172132] border border-slate-200 dark:border-[#28364F] text-slate-900 dark:text-slate-100 placeholder:text-slate-400 focus:outline-none focus:ring-2 focus:ring-[#60A5FA]/40"
                />
                <button
                  type="submit"
                  className="inline-flex items-center gap-1.5 px-4 py-3 rounded-xl bg-[#0F5CE0] hover:bg-[#0D4EC2] dark:bg-[#60A5FA] dark:hover:bg-[#3B82F6] text-white dark:text-[#0B1018] text-sm font-semibold transition-colors cursor-pointer shrink-0"
                >
                  <Plus className="w-4 h-4" />
                  Ajouter
                </button>
              </form>

              {sortedItems.length === 0 ? (
                <p className="text-sm text-slate-500 dark:text-slate-400 py-8 text-center">
                  Aucune tâche pour l’instant. Ajoutez-en une ci-dessus.
                </p>
              ) : (
                <ul className="divide-y divide-slate-100 dark:divide-[#1F2B3F]">
                  {sortedItems.map((item) => (
                    <li
                      key={item.id}
                      className="flex items-center gap-3.5 py-3.5 group"
                    >
                      <button
                        type="button"
                        onClick={() => onToggleTask(note.id, item.id)}
                        aria-label={item.isDone ? 'Décocher' : 'Cocher'}
                        className={`w-6 h-6 rounded-lg border-2 flex items-center justify-center shrink-0 transition-colors cursor-pointer ${
                          item.isDone
                            ? 'bg-[#0F5CE0] border-[#0F5CE0] dark:bg-[#60A5FA] dark:border-[#60A5FA] text-white dark:text-[#0B1018]'
                            : 'border-slate-300 dark:border-slate-600 hover:border-[#60A5FA]'
                        }`}
                      >
                        {item.isDone && <Check className="w-3.5 h-3.5 stroke-[3]" />}
                      </button>
                      <span
                        onClick={() => onToggleTask(note.id, item.id)}
                        className={`flex-1 min-w-0 text-base leading-snug cursor-pointer select-none ${
                          item.isDone
                            ? 'line-through text-slate-400 dark:text-slate-500'
                            : 'text-slate-900 dark:text-slate-100'
                        }`}
                      >
                        {item.text}
                      </span>
                      <button
                        type="button"
                        onClick={() => onDeleteTask(note.id, item.id)}
                        aria-label="Supprimer la tâche"
                        className="p-2 rounded-lg text-slate-400 hover:text-red-500 hover:bg-red-50 dark:hover:bg-red-950/40 transition-colors cursor-pointer"
                      >
                        <Trash2 className="w-4 h-4" />
                      </button>
                    </li>
                  ))}
                </ul>
              )}
            </div>
          )}
        </div>

        {/* Pied discret */}
        <footer className="px-5 sm:px-6 py-3.5 border-t border-slate-200 dark:border-[#1F2B3F] flex items-center justify-between gap-4 shrink-0 bg-slate-50/70 dark:bg-[#0B111C]">
          <span className="text-xs text-slate-500 dark:text-slate-400 tabular-nums">
            {note.mode === 'LIST'
              ? `${remaining} tâche${remaining > 1 ? 's' : ''} restante${remaining > 1 ? 's' : ''} · Sauvegarde auto`
              : note.mode === 'DRAWING'
                ? 'Dessin transparent · Sauvegarde automatique sur le widget'
                : 'Sauvegarde automatique · Synchro instantanée sur le widget'}
          </span>
          <button
            type="button"
            onClick={onClose}
            className="px-4 py-2 rounded-xl bg-[#0F5CE0] hover:bg-[#0D4EC2] dark:bg-[#60A5FA] dark:hover:bg-[#3B82F6] text-white dark:text-[#0B1018] text-xs font-semibold transition-colors cursor-pointer shrink-0"
          >
            Terminé
          </button>
        </footer>
      </div>
    </div>
  );
}
