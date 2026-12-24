import { useEffect, useState } from 'react';
import {
  Bell,
  BellRing,
  Check,
  ChevronLeft,
  ChevronRight,
  Palette,
  Pin,
  Plus,
  Trash2,
  X,
} from 'lucide-react';
import type { Note, WidgetContentMode } from '../types/instants';
import {
  countRemainingTasks,
  formatAlarmTimeFr,
  getNoteDisplayLabel,
  hexToRgb,
  hexToRgba,
} from '../utils/glass';
import { ColorWheel, hexToHsl, hslToHex } from './ColorWheel';
import { DrawingCanvas } from './DrawingCanvas';

const POPUP_BG_KEY = 'instants_popup_bg_v1';
const POPUP_BG_SWATCHES = [
  '#0F1623',
  '#1E293B',
  '#0F2A5E',
  '#0B3B3A',
  '#312E81',
  '#4C0519',
  '#FEFCE8',
  '#FFFFFF',
];

function isLightHex(hex: string): boolean {
  const { r, g, b } = hexToRgb(hex);
  return (r * 0.299 + g * 0.587 + b * 0.114) > 155;
}

function toDatetimeLocalValue(timestamp: number): string {
  const d = new Date(timestamp);
  const pad = (n: number) => String(n).padStart(2, '0');
  return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}T${pad(d.getHours())}:${pad(d.getMinutes())}`;
}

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
  onDeleteNote: (noteId: string) => void;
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
  onDeleteNote,
  onChangeMode,
}: NotePopupModalProps) {
  const [newTaskText, setNewTaskText] = useState('');
  const [confirmDelete, setConfirmDelete] = useState(false);
  const [popupBgHex, setPopupBgHex] = useState<string>(() => {
    try {
      return window.localStorage.getItem(POPUP_BG_KEY) || '#0F1623';
    } catch {
      return '#0F1623';
    }
  });
  const [showBgPicker, setShowBgPicker] = useState(false);
  const [showBgWheel, setShowBgWheel] = useState(false);
  const [showAlarmPicker, setShowAlarmPicker] = useState(false);
  const [alarmDraft, setAlarmDraft] = useState<string>('');

  const updatePopupBg = (hex: string) => {
    const clean = hex.toUpperCase();
    setPopupBgHex(clean);
    try {
      window.localStorage.setItem(POPUP_BG_KEY, clean);
    } catch {
      // ignore storage errors
    }
  };

  useEffect(() => {
    setNewTaskText('');
    setConfirmDelete(false);
    setShowAlarmPicker(false);
    const base =
      note?.reminderAt && note.reminderAt > Date.now()
        ? note.reminderAt
        : Date.now() + 60 * 60 * 1000;
    setAlarmDraft(toDatetimeLocalValue(base));
  }, [note?.id, note?.reminderAt]);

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

  const lightSurface = isLightHex(popupBgHex);
  const fgColor = lightSurface ? '#0F172A' : '#F1F5F9';
  const mutedFgColor = lightSurface ? '#475569' : '#94A3B8';
  const borderCol = lightSurface ? 'rgba(15, 23, 42, 0.14)' : 'rgba(255, 255, 255, 0.14)';
  const panelBg = lightSurface ? 'rgba(15, 23, 42, 0.05)' : 'rgba(255, 255, 255, 0.06)';
  const activeTabBg = lightSurface ? '#FFFFFF' : 'rgba(255, 255, 255, 0.14)';
  const accentBg = lightSurface ? '#0F5CE0' : '#60A5FA';
  const accentFg = lightSurface ? '#FFFFFF' : '#0B1018';
  const { h: bgH, s: bgS, l: bgL } = hexToHsl(popupBgHex);

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center p-4 sm:p-6 bg-black/65 backdrop-blur-sm animate-panel-in"
      role="dialog"
      aria-modal="true"
      aria-label={`Modifier ${getNoteDisplayLabel(note, 30)}`}
      onClick={onClose}
    >
      <div
        className={`w-full ${
          note.mode === 'DRAWING'
            ? 'max-w-5xl min-h-[82vh] max-h-[94vh]'
            : 'max-w-2xl min-h-[62vh] max-h-[90vh]'
        } flex flex-col rounded-3xl border shadow-[0_32px_90px_rgba(0,0,0,0.62)] overflow-hidden transition-colors`}
        style={{
          backgroundColor: hexToRgba(popupBgHex, 0.96),
          borderColor: borderCol,
          color: fgColor,
        }}
        onClick={(e) => e.stopPropagation()}
      >
        {/* Barre supérieure : navigation gauche/droite entre notes + actions */}
        <header
          className="px-5 sm:px-6 py-4 border-b flex flex-wrap items-center justify-between gap-3 shrink-0"
          style={{ borderColor: borderCol }}
        >
          <div className="flex items-center gap-2 min-w-0">
            {noteCount > 1 && (
              <div
                className="inline-flex items-center gap-1 p-0.5 rounded-xl border"
                style={{ backgroundColor: panelBg, borderColor: borderCol }}
              >
                <button
                  type="button"
                  onClick={() => onSwitchNote('prev')}
                  aria-label="Note précédente"
                  className="p-1.5 rounded-lg hover:opacity-75 transition-opacity cursor-pointer"
                  style={{ color: fgColor }}
                >
                  <ChevronLeft className="w-4 h-4" />
                </button>
                <span
                  className="px-1.5 text-xs font-mono tabular-nums"
                  style={{ color: mutedFgColor }}
                >
                  {noteIndex + 1}/{noteCount}
                </span>
                <button
                  type="button"
                  onClick={() => onSwitchNote('next')}
                  aria-label="Note suivante"
                  className="p-1.5 rounded-lg hover:opacity-75 transition-opacity cursor-pointer"
                  style={{ color: fgColor }}
                >
                  <ChevronRight className="w-4 h-4" />
                </button>
              </div>
            )}
            {widgetName && (
              <span
                className="text-xs font-medium truncate max-w-[180px]"
                style={{ color: mutedFgColor }}
              >
                {widgetName}
              </span>
            )}
          </div>

          <div className="flex items-center gap-2 shrink-0">
            <div
              className="inline-flex p-0.5 rounded-lg border"
              style={{ backgroundColor: panelBg, borderColor: borderCol }}
            >
              {(
                [
                  { id: 'NOTE', label: 'Note' },
                  { id: 'LIST', label: 'Liste' },
                  { id: 'DRAWING', label: 'Dessin' },
                ] as { id: WidgetContentMode; label: string }[]
              ).map((tab) => {
                const isActive = note.mode === tab.id;
                return (
                  <button
                    key={tab.id}
                    type="button"
                    onClick={() => onChangeMode(note.id, tab.id)}
                    className={`px-3 py-1 text-xs font-semibold rounded-md transition-colors cursor-pointer ${
                      isActive ? 'shadow-xs' : 'hover:opacity-80'
                    }`}
                    style={{
                      backgroundColor: isActive ? activeTabBg : 'transparent',
                      color: isActive ? fgColor : mutedFgColor,
                    }}
                  >
                    {tab.label}
                  </button>
                );
              })}
            </div>

            <button
              type="button"
              onClick={() => {
                setShowAlarmPicker((prev) => !prev);
                setShowBgPicker(false);
              }}
              aria-label="Programmer une alarme"
              title={
                note.reminderAt && note.reminderAt > Date.now()
                  ? `Alarme : ${formatAlarmTimeFr(note.reminderAt)}`
                  : 'Programmer une alarme'
              }
              className={`p-2 rounded-xl border transition-colors cursor-pointer ${
                showAlarmPicker || (note.reminderAt && note.reminderAt > Date.now())
                  ? 'border-[#60A5FA] text-[#60A5FA] bg-blue-500/15'
                  : ''
              }`}
              style={{
                borderColor:
                  showAlarmPicker || (note.reminderAt && note.reminderAt > Date.now())
                    ? undefined
                    : borderCol,
                color:
                  showAlarmPicker || (note.reminderAt && note.reminderAt > Date.now())
                    ? undefined
                    : mutedFgColor,
              }}
            >
              {note.reminderAt && note.reminderAt > Date.now() ? (
                <BellRing className="w-4 h-4" />
              ) : (
                <Bell className="w-4 h-4" />
              )}
            </button>

            <button
              type="button"
              onClick={() => {
                setShowBgPicker((prev) => !prev);
                setShowAlarmPicker(false);
              }}
              aria-label="Couleur d'arrière-plan de la fenêtre"
              title="Couleur d'arrière-plan"
              className={`p-2 rounded-xl border transition-colors cursor-pointer ${
                showBgPicker
                  ? 'border-[#60A5FA] text-[#60A5FA]'
                  : ''
              }`}
              style={{
                borderColor: showBgPicker ? undefined : borderCol,
                color: showBgPicker ? undefined : mutedFgColor,
              }}
            >
              <Palette className="w-4 h-4" />
            </button>

            <button
              type="button"
              onClick={() => onTogglePin(note.id)}
              aria-label={note.isPinned ? 'Désépingler' : 'Épingler'}
              className={`p-2 rounded-xl border transition-colors cursor-pointer ${
                note.isPinned
                  ? 'bg-blue-500/15 border-[#60A5FA]/60 text-[#60A5FA]'
                  : ''
              }`}
              style={{
                borderColor: note.isPinned ? undefined : borderCol,
                color: note.isPinned ? undefined : mutedFgColor,
              }}
            >
              <Pin className="w-4 h-4" />
            </button>

            <button
              type="button"
              onClick={() => setConfirmDelete(true)}
              aria-label="Supprimer cette note"
              title="Supprimer"
              className="p-2 rounded-xl border transition-colors cursor-pointer hover:bg-red-500/15 hover:border-red-500/50 text-red-500"
              style={{ borderColor: borderCol }}
            >
              <Trash2 className="w-4 h-4" />
            </button>

            <button
              type="button"
              onClick={onClose}
              aria-label="Fermer la fenêtre"
              className="p-2 rounded-xl border transition-colors cursor-pointer hover:opacity-80"
              style={{ borderColor: borderCol, color: fgColor }}
            >
              <X className="w-4 h-4" />
            </button>
          </div>
        </header>

        {/* Sélecteur d'alarme (notification barre Android / navigateur) */}
        {showAlarmPicker && (
          <div
            className="px-5 sm:px-6 py-3 border-b flex flex-wrap items-center justify-between gap-2 shrink-0"
            style={{ backgroundColor: panelBg, borderColor: borderCol }}
          >
            <div className="flex flex-wrap items-center gap-2">
              <input
                type="datetime-local"
                value={alarmDraft}
                onChange={(e) => setAlarmDraft(e.target.value)}
                style={{
                  backgroundColor: panelBg,
                  borderColor: borderCol,
                  color: fgColor,
                }}
                className="px-2.5 py-1.5 rounded-lg border text-xs font-medium focus:outline-none focus:ring-2 focus:ring-[#60A5FA]/40"
              />
              <button
                type="button"
                onClick={() => setAlarmDraft(toDatetimeLocalValue(Date.now() + 15 * 60 * 1000))}
                style={{ borderColor: borderCol, color: fgColor }}
                className="px-2 py-1 rounded-lg border text-[11px] font-medium cursor-pointer hover:opacity-80"
              >
                +15 min
              </button>
              <button
                type="button"
                onClick={() => setAlarmDraft(toDatetimeLocalValue(Date.now() + 60 * 60 * 1000))}
                style={{ borderColor: borderCol, color: fgColor }}
                className="px-2 py-1 rounded-lg border text-[11px] font-medium cursor-pointer hover:opacity-80"
              >
                +1 h
              </button>
              <button
                type="button"
                onClick={() => {
                  const t = new Date();
                  t.setDate(t.getDate() + 1);
                  t.setHours(9, 0, 0, 0);
                  setAlarmDraft(toDatetimeLocalValue(t.getTime()));
                }}
                style={{ borderColor: borderCol, color: fgColor }}
                className="px-2 py-1 rounded-lg border text-[11px] font-medium cursor-pointer hover:opacity-80"
              >
                Demain 9h
              </button>
            </div>
            <div className="flex items-center gap-2">
              {note.reminderAt && note.reminderAt > Date.now() && (
                <button
                  type="button"
                  onClick={() => {
                    onUpdateNote(note.id, { reminderAt: null });
                    setShowAlarmPicker(false);
                  }}
                  style={{ borderColor: borderCol, color: fgColor }}
                  className="px-2.5 py-1.5 rounded-lg border text-xs font-medium cursor-pointer hover:opacity-80"
                >
                  Retirer
                </button>
              )}
              <button
                type="button"
                onClick={() => {
                  const parsed = new Date(alarmDraft).getTime();
                  if (!Number.isNaN(parsed) && parsed > Date.now()) {
                    if (
                      typeof Notification !== 'undefined' &&
                      Notification.permission === 'default'
                    ) {
                      Notification.requestPermission().catch(() => {});
                    }
                    onUpdateNote(note.id, { reminderAt: parsed });
                    setShowAlarmPicker(false);
                  }
                }}
                style={{ backgroundColor: accentBg, color: accentFg }}
                className="px-3 py-1.5 rounded-lg text-xs font-semibold cursor-pointer hover:opacity-90"
              >
                Activer
              </button>
            </div>
          </div>
        )}

        {/* Sélecteur d'arrière-plan de la popup (pastilles + roue chromatique) */}
        {showBgPicker && (
          <div
            className="px-5 sm:px-6 py-3 border-b space-y-3 shrink-0"
            style={{ backgroundColor: panelBg, borderColor: borderCol }}
          >
            <div className="flex flex-wrap items-center justify-between gap-2">
              <span className="text-xs font-medium" style={{ color: mutedFgColor }}>
                Arrière-plan de la fenêtre
              </span>
              <div className="flex flex-wrap items-center gap-1.5">
                {POPUP_BG_SWATCHES.map((hex) => {
                  const selected = popupBgHex.toUpperCase() === hex;
                  return (
                    <button
                      key={hex}
                      type="button"
                      onClick={() => updatePopupBg(hex)}
                      aria-label={`Fond ${hex}`}
                      className={`w-6 h-6 rounded-full cursor-pointer transition-transform ${
                        selected
                          ? `ring-2 ring-[#60A5FA] ring-offset-2 scale-110 ${
                              lightSurface ? 'ring-offset-white' : 'ring-offset-slate-900'
                            }`
                          : 'border border-slate-400/40 hover:scale-105'
                      }`}
                      style={{ backgroundColor: hex }}
                    />
                  );
                })}
                <button
                  type="button"
                  onClick={() => setShowBgWheel((prev) => !prev)}
                  className="inline-flex items-center gap-1 px-2.5 py-1 rounded-full text-[11px] font-medium border cursor-pointer"
                  style={{ borderColor: borderCol, color: fgColor }}
                >
                  <Palette className="w-3 h-3" />
                  {showBgWheel ? 'Masquer roue' : 'Roue'}
                </button>
              </div>
            </div>

            {showBgWheel && (
              <div className="flex justify-center pt-1">
                <ColorWheel
                  hue={bgH}
                  sat={bgS}
                  lightness={bgL}
                  size={136}
                  onPickHueSat={(nextH, nextS) => updatePopupBg(hslToHex(nextH, nextS, bgL))}
                  onChangeLightness={(nextL) => updatePopupBg(hslToHex(bgH, bgS, nextL))}
                />
              </div>
            )}
          </div>
        )}

        {/* Corps spacieux et très lisible */}
        <div
          key={note.id}
          className="flex-1 min-h-0 overflow-y-auto code-scroll p-5 sm:p-7 flex flex-col gap-5 animate-note-switch"
        >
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
              style={{ color: fgColor }}
              className="flex-1 min-h-[260px] w-full bg-transparent text-base sm:text-[17px] leading-[1.7] placeholder:text-slate-400/75 resize-none focus:outline-none"
            />
          ) : (
            <div className="flex flex-col gap-4 flex-1">
              <form onSubmit={handleTaskSubmit} className="flex gap-2">
                <input
                  type="text"
                  value={newTaskText}
                  onChange={(e) => setNewTaskText(e.target.value)}
                  placeholder="Ajouter une tâche…"
                  style={{
                    backgroundColor: panelBg,
                    borderColor: borderCol,
                    color: fgColor,
                  }}
                  className="flex-1 min-w-0 px-4 py-3 text-sm sm:text-base rounded-xl border placeholder:text-slate-400/75 focus:outline-none focus:ring-2 focus:ring-[#60A5FA]/40"
                />
                <button
                  type="submit"
                  style={{ backgroundColor: accentBg, color: accentFg }}
                  className="inline-flex items-center gap-1.5 px-4 py-3 rounded-xl hover:opacity-90 text-sm font-semibold transition-opacity cursor-pointer shrink-0"
                >
                  <Plus className="w-4 h-4" />
                  Ajouter
                </button>
              </form>

              {sortedItems.length === 0 ? (
                <p
                  className="text-sm py-8 text-center"
                  style={{ color: mutedFgColor }}
                >
                  Aucune tâche pour l’instant. Ajoutez-en une ci-dessus.
                </p>
              ) : (
                <ul>
                  {sortedItems.map((item, idx) => (
                    <li
                      key={item.id}
                      style={{ borderColor: idx > 0 ? borderCol : 'transparent' }}
                      className={`flex items-center gap-3.5 py-3.5 group ${
                        idx > 0 ? 'border-t' : ''
                      }`}
                    >
                      <button
                        type="button"
                        onClick={() => onToggleTask(note.id, item.id)}
                        aria-label={item.isDone ? 'Décocher' : 'Cocher'}
                        style={
                          item.isDone
                            ? {
                                backgroundColor: accentBg,
                                borderColor: accentBg,
                                color: accentFg,
                              }
                            : { borderColor: borderCol }
                        }
                        className="w-6 h-6 rounded-lg border-2 flex items-center justify-center shrink-0 transition-colors cursor-pointer hover:border-[#60A5FA]"
                      >
                        {item.isDone && <Check className="w-3.5 h-3.5 stroke-[3]" />}
                      </button>
                      <span
                        onClick={() => onToggleTask(note.id, item.id)}
                        style={{ color: item.isDone ? mutedFgColor : fgColor }}
                        className={`flex-1 min-w-0 text-base leading-snug cursor-pointer select-none ${
                          item.isDone ? 'line-through opacity-75' : ''
                        }`}
                      >
                        {item.text}
                      </span>
                      <button
                        type="button"
                        onClick={() => onDeleteTask(note.id, item.id)}
                        aria-label="Supprimer la tâche"
                        style={{ color: mutedFgColor }}
                        className="p-2 rounded-lg hover:text-red-500 hover:bg-red-500/10 transition-colors cursor-pointer"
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
        <footer
          className="px-5 sm:px-6 py-3.5 border-t flex items-center justify-between gap-4 shrink-0"
          style={{ backgroundColor: panelBg, borderColor: borderCol }}
        >
          <span className="text-xs tabular-nums" style={{ color: mutedFgColor }}>
            {note.mode === 'LIST'
              ? `${remaining} tâche${remaining > 1 ? 's' : ''} restante${remaining > 1 ? 's' : ''} · Sauvegarde auto`
              : note.mode === 'DRAWING'
                ? 'Dessin transparent · Sauvegarde automatique sur le widget'
                : 'Sauvegarde automatique · Synchro instantanée sur le widget'}
          </span>
          <button
            type="button"
            onClick={onClose}
            style={{ backgroundColor: accentBg, color: accentFg }}
            className="px-4 py-2 rounded-xl hover:opacity-90 text-xs font-semibold transition-opacity cursor-pointer shrink-0"
          >
            Terminé
          </button>
        </footer>
      </div>

      {confirmDelete && (
        <div
          className="fixed inset-0 z-[60] flex items-center justify-center p-4 bg-black/60 backdrop-blur-xs"
          onClick={(e) => {
            e.stopPropagation();
            setConfirmDelete(false);
          }}
        >
          <div
            role="alertdialog"
            aria-modal="true"
            className="w-full max-w-sm rounded-2xl bg-white dark:bg-[#121926] border border-slate-200 dark:border-slate-700 p-6 shadow-2xl space-y-5"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="space-y-1.5">
              <h3 className="text-base font-bold text-slate-900 dark:text-slate-100">
                Supprimer{' '}
                {note.mode === 'LIST'
                  ? 'cette liste'
                  : note.mode === 'DRAWING'
                    ? 'ce dessin'
                    : 'cette note'}{' '}
                ?
              </h3>
              <p className="text-sm text-slate-600 dark:text-slate-400">
                Cette action est définitive.
              </p>
            </div>
            <div className="flex items-center justify-end gap-2.5">
              <button
                type="button"
                onClick={() => setConfirmDelete(false)}
                className="px-4 py-2 rounded-lg bg-white text-slate-900 border border-slate-300 hover:bg-slate-100 text-sm font-semibold transition-colors cursor-pointer"
              >
                Non
              </button>
              <button
                type="button"
                onClick={() => {
                  setConfirmDelete(false);
                  onDeleteNote(note.id);
                  if (noteCount <= 1) {
                    onClose();
                  }
                }}
                className="px-4 py-2 rounded-lg bg-red-600 hover:bg-red-700 text-white text-sm font-semibold transition-colors cursor-pointer"
              >
                Oui
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
