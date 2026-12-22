export function isTauriRuntime(): boolean {
  return typeof window !== 'undefined' && '__TAURI_INTERNALS__' in window;
}

/** Closes the desktop app window (Tauri) or attempts browser tab close. */
export async function exitApp(): Promise<boolean> {
  try {
    if (isTauriRuntime()) {
      const { getCurrentWindow } = await import('@tauri-apps/api/window');
      await getCurrentWindow().close();
      return true;
    }
    if (typeof window !== 'undefined') {
      window.close();
      return true;
    }
  } catch {
    // Ignore permission/API errors
  }
  return false;
}

export async function getFullscreenState(): Promise<boolean> {
  try {
    if (isTauriRuntime()) {
      const { getCurrentWindow } = await import('@tauri-apps/api/window');
      return await getCurrentWindow().isFullscreen();
    }
    if (typeof document !== 'undefined') {
      return Boolean(document.fullscreenElement);
    }
  } catch {
    // Ignore unsupported environments
  }
  return false;
}

export async function toggleFullscreen(): Promise<boolean> {
  try {
    if (isTauriRuntime()) {
      const { getCurrentWindow } = await import('@tauri-apps/api/window');
      const win = getCurrentWindow();
      const next = !(await win.isFullscreen());
      await win.setFullscreen(next);
      return next;
    }
    if (typeof document !== 'undefined') {
      if (document.fullscreenElement) {
        await document.exitFullscreen();
        return false;
      }
      await document.documentElement.requestFullscreen();
      return true;
    }
  } catch {
    // Ignore permission/API errors
  }
  return getFullscreenState();
}
