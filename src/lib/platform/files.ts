import { save } from '@tauri-apps/plugin-dialog';
import { writeFile } from '@tauri-apps/plugin-fs';
import { isTauriRuntime } from './env';

export async function saveBinaryFile(params: {
  bytes: Uint8Array;
  defaultFilename: string;
  mimeType: string;
  filterName: string;
  extensions: string[];
}): Promise<boolean> {
  if (isTauriRuntime()) {
    const filePath = await save({
      defaultPath: params.defaultFilename,
      filters: [{ name: params.filterName, extensions: params.extensions }],
    });
    if (!filePath) return false;
    await writeFile(filePath, params.bytes);
    return true;
  }

  const copy = new Uint8Array(params.bytes.byteLength);
  copy.set(params.bytes);
  const blob = new Blob([copy.buffer], { type: params.mimeType });
  const url = URL.createObjectURL(blob);
  const link = document.createElement('a');
  link.href = url;
  link.download = params.defaultFilename;
  document.body.appendChild(link);
  link.click();
  link.remove();
  URL.revokeObjectURL(url);
  return true;
}
