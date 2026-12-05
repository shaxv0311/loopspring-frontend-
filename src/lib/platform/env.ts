export function isTauriRuntime(): boolean {
  return typeof window !== 'undefined' && '__TAURI_INTERNALS__' in window;
}

export function getClientDeviceLabel(): string {
  if (typeof navigator === 'undefined') return 'LoopSpring Client';
  const ua = navigator.userAgent;
  const runtime = isTauriRuntime() ? 'Tauri' : 'Web';
  if (/Android/i.test(ua)) return `${runtime} (Android)`;
  if (/Windows/i.test(ua)) return `${runtime} (Windows)`;
  if (/Linux/i.test(ua)) return `${runtime} (Linux)`;
  if (/Mac/i.test(ua)) return `${runtime} (macOS)`;
  return runtime;
}
