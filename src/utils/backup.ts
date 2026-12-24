import type { Note, WidgetConfig, WidgetContentMode, WidgetFormat } from '../types/instants';
import { buildStudioExportJson } from '../androidProject/generateProject';

const POPUP_BG_KEY = 'instants_popup_bg_v1';

interface RawBackupItem {
  id?: string;
  text?: string;
  isDone?: boolean;
  sortOrder?: number;
}

interface RawBackupNote {
  id?: string;
  title?: string;
  content?: string;
  mode?: string;
  drawingBase64?: string | null;
  drawingDataUrl?: string | null;
  reminderAt?: number | null;
  items?: RawBackupItem[];
  isPinned?: boolean;
  createdAt?: number;
  updatedAt?: number;
}

interface RawBackupBundle {
  version?: number;
  exportedAt?: number;
  popupBgHex?: string | null;
  notes?: RawBackupNote[];
  widgets?: WidgetConfig[];
}

export interface ParsedBackupResult {
  notes: Note[];
  widgets: WidgetConfig[];
  popupBgHex: string | null;
}

function normalizeMode(raw?: string): WidgetContentMode {
  if (raw === 'LIST' || raw === 'DRAWING' || raw === 'NOTE') return raw;
  return 'NOTE';
}

function normalizeFormat(raw?: string): WidgetFormat {
  if (raw === '1x1' || raw === '2x1' || raw === '2x2' || raw === '4x2' || raw === '4x4') {
    return raw;
  }
  return '2x2';
}

export function downloadBackupFile(notes: Note[], widgets: WidgetConfig[]): void {
  let popupBgHex: string | null = null;
  try {
    popupBgHex = window.localStorage.getItem(POPUP_BG_KEY);
  } catch {
    popupBgHex = null;
  }
  const content = buildStudioExportJson(notes, widgets, popupBgHex);
  const blob = new Blob([content], { type: 'application/json;charset=utf-8' });
  const url = URL.createObjectURL(blob);
  const link = document.createElement('a');
  link.href = url;
  link.download = 'instants_notes_sauvegarde.json';
  document.body.appendChild(link);
  link.click();
  document.body.removeChild(link);
  window.setTimeout(() => URL.revokeObjectURL(url), 1000);
}

export function parseBackupJson(jsonText: string): ParsedBackupResult {
  const parsed = JSON.parse(jsonText) as RawBackupBundle;
  if (!parsed || typeof parsed !== 'object' || !Array.isArray(parsed.notes)) {
    throw new Error('Format de sauvegarde invalide.');
  }

  const now = Date.now();
  const notes: Note[] = parsed.notes.map((n, index) => {
    let drawingDataUrl: string | undefined;
    if (typeof n.drawingDataUrl === 'string' && n.drawingDataUrl.startsWith('data:image/')) {
      drawingDataUrl = n.drawingDataUrl;
    } else if (typeof n.drawingBase64 === 'string' && n.drawingBase64.trim().length > 0) {
      const clean = n.drawingBase64.trim();
      drawingDataUrl = clean.startsWith('data:image/')
        ? clean
        : `data:image/png;base64,${clean}`;
    }

    const items = Array.isArray(n.items)
      ? n.items.map((item, itemIdx) => ({
          id: typeof item.id === 'string' && item.id ? item.id : `t-${now}-${index}-${itemIdx}`,
          text: typeof item.text === 'string' ? item.text : '',
          isDone: Boolean(item.isDone),
          sortOrder: typeof item.sortOrder === 'number' ? item.sortOrder : itemIdx,
        }))
      : [];

    return {
      id: typeof n.id === 'string' && n.id ? n.id : `note-${now}-${index}`,
      title: typeof n.title === 'string' ? n.title : '',
      content: typeof n.content === 'string' ? n.content : '',
      mode: normalizeMode(n.mode),
      items,
      drawingDataUrl,
      reminderAt: typeof n.reminderAt === 'number' ? n.reminderAt : null,
      isPinned: Boolean(n.isPinned),
      createdAt: typeof n.createdAt === 'number' ? n.createdAt : now,
      updatedAt: typeof n.updatedAt === 'number' ? n.updatedAt : now,
    };
  });

  const widgets: WidgetConfig[] = Array.isArray(parsed.widgets)
    ? parsed.widgets.map((w, idx) => ({
        ...w,
        id: typeof w.id === 'number' ? w.id : 101 + idx,
        format: normalizeFormat(w.format),
        contentMode: normalizeMode(w.contentMode),
      }))
    : [];

  const popupBgHex =
    typeof parsed.popupBgHex === 'string' && parsed.popupBgHex.trim()
      ? parsed.popupBgHex.trim().toUpperCase()
      : null;

  return { notes, widgets, popupBgHex };
}

export function saveRestoredPopupBg(hex: string | null): void {
  if (!hex) return;
  try {
    window.localStorage.setItem(POPUP_BG_KEY, hex);
  } catch {
    // Ignore storage errors
  }
}
