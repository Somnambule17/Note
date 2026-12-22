import JSZip from 'jszip';
import type { AndroidProjectFile, Note, WidgetConfig } from '../types/instants';
import { getComposeUiFiles } from './composeUi';
import { getDataLayerFiles } from './dataLayer';
import { getGradleAndCiFiles } from './gradleAndCi';
import { getResourcesAndManifestFiles } from './resourcesAndManifest';
import { getWidgetsAndGlassFiles } from './widgetsAndGlass';

export function buildAndroidProjectFiles(
  notes: Note[],
  widgets: WidgetConfig[]
): AndroidProjectFile[] {
  return [
    ...getGradleAndCiFiles(),
    ...getResourcesAndManifestFiles(),
    ...getDataLayerFiles(notes, widgets),
    ...getWidgetsAndGlassFiles(),
    ...getComposeUiFiles(),
  ];
}

export async function downloadAndroidProjectZip(
  notes: Note[],
  widgets: WidgetConfig[]
): Promise<{ fileName: string; fileCount: number }> {
  const files = buildAndroidProjectFiles(notes, widgets);
  const zip = new JSZip();
  const root = zip.folder('InstantsNotes-Android') ?? zip;

  for (const file of files) {
    root.file(file.path, file.content);
  }

  const blob = await zip.generateAsync({ type: 'blob' });
  const fileName = 'InstantsNotes-Android-Kotlin.zip';
  const url = URL.createObjectURL(blob);
  const link = document.createElement('a');
  link.href = url;
  link.download = fileName;
  document.body.appendChild(link);
  link.click();
  document.body.removeChild(link);
  window.setTimeout(() => URL.revokeObjectURL(url), 1000);

  return { fileName, fileCount: files.length };
}
