import { Capacitor } from '@capacitor/core';

function blobToBase64(blob: Blob): Promise<string> {
  return new Promise((resolve, reject) => {
    const r = new FileReader();
    r.onload = () => resolve(String(r.result).split(',')[1] ?? '');
    r.onerror = () => reject(r.error);
    r.readAsDataURL(blob);
  });
}

/**
 * Datei speichern / weitergeben.
 * Browser: normaler Download. Android-App: Datei zwischenspeichern und Teilen-Menue oeffnen
 * (z.B. per Mail senden, in Dateien / Google Drive ablegen, mit PDF-Viewer oeffnen).
 */
export async function downloadBlob(content: Blob | string, filename: string, mime: string): Promise<void> {
  const blob = typeof content === 'string' ? new Blob([content], { type: mime }) : content;
  if (Capacitor.isNativePlatform()) {
    const { Filesystem, Directory } = await import('@capacitor/filesystem');
    const { Share } = await import('@capacitor/share');
    const res = await Filesystem.writeFile({
      path: filename,
      data: await blobToBase64(blob),
      directory: Directory.Cache,
    });
    await Share.share({ title: filename, files: [res.uri], dialogTitle: 'Datei speichern oder senden' });
    return;
  }
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = filename;
  document.body.appendChild(a);
  a.click();
  a.remove();
  setTimeout(() => URL.revokeObjectURL(url), 2000);
}
