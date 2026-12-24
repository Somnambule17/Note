export type WidgetFormat = '1x1' | '2x1' | '2x2' | '4x2' | '4x4';

export type WidgetContentMode = 'NOTE' | 'LIST' | 'DRAWING';

export type GlassStyle = 'LIGHT' | 'DARK' | 'TINTED';

export type AppTab = 'atelier' | 'accueil' | 'editeur' | 'widgets' | 'personnalisation' | 'projet';

export interface ChecklistItem {
  id: string;
  text: string;
  isDone: boolean;
  sortOrder: number;
}

export interface Note {
  id: string;
  title: string;
  content: string;
  mode: WidgetContentMode;
  items: ChecklistItem[];
  drawingDataUrl?: string;
  reminderAt?: number | null;
  isPinned: boolean;
  createdAt: number;
  updatedAt: number;
}

export interface GlassSettings {
  fullTransparent?: boolean; // true = tout 100 % transparent sauf le cadre
  transparency: number; // 0 to 100 (0 = opaque, 100 = totalement transparent)
  blur: number; // 0 to 100
  blurSaturation?: number; // 0 to 220 (%)
  glassStyle: GlassStyle;
  colorMode?: 'SOLID' | 'GRADIENT';
  glassTintHex: string;
  glassTintEndHex?: string;
  gradientAngle?: number; // 0 to 360 deg
  luminousBorder: boolean;
  borderIntensity: number; // 0 to 100
  borderWidthDp?: number; // 0.5 to 3.0
  iridescent?: boolean;
  iridescentIntensity?: number; // 0 to 100
  reflectionEnabled?: boolean;
  reflectionIntensity?: number; // 0 to 100
  grainEnabled?: boolean;
  grainIntensity?: number; // 0 to 100
  cornerRadiusDp: number; // 0 to 32
  shadowElevation: number; // 0 to 100
  textColorHex: string;
  textSizeSp: number; // 10 to 22
}

export interface WidgetConfig {
  id: number; // corresponds to Android appWidgetId
  name: string;
  format: WidgetFormat;
  noteId: string | null;
  contentMode: WidgetContentMode;
  glass: GlassSettings;
  updatedAt: number;
}

export interface GlassPreset {
  id: string;
  name: string;
  description: string;
  glass: GlassSettings;
}

export interface WallpaperTheme {
  id: string;
  name: string;
  backgroundCss: string;
  isDark: boolean;
}

export interface WidgetFormatMeta {
  id: WidgetFormat;
  label: string;
  cells: string;
  cols: number;
  rows: number;
  minWidthDp: number;
  minHeightDp: number;
  androidReceiver: string;
  description: string;
}

export interface AndroidProjectFile {
  path: string;
  category: 'Gradle & CI' | 'Base Room' | 'Préférences' | 'Widgets Glance' | 'Liquid Glass' | 'Écrans Compose' | 'Ressources XML';
  language: 'kotlin' | 'xml' | 'yaml' | 'toml' | 'properties' | 'markdown' | 'proguard';
  summary: string;
  content: string;
}
