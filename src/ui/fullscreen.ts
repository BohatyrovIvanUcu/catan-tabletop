type WebkitFullscreenDocument = Document & {
  webkitFullscreenElement?: Element | null;
  webkitExitFullscreen?: () => Promise<void> | void;
};

type WebkitFullscreenElement = HTMLElement & {
  webkitRequestFullscreen?: () => Promise<void> | void;
};

type LockableOrientation = ScreenOrientation & {
  lock?: (orientation: string) => Promise<void>;
};

export interface ToggleFullscreenOptions {
  lockLandscape?: boolean;
}

export function isTauriRuntime(): boolean {
  return typeof window !== 'undefined' && '__TAURI_INTERNALS__' in window;
}

export function isFullscreenSupported(): boolean {
  if (isTauriRuntime()) return true;
  if (typeof document === 'undefined') return false;
  const el = document.documentElement as WebkitFullscreenElement;
  return Boolean(
    document.fullscreenEnabled ||
      typeof el.requestFullscreen === 'function' ||
      typeof el.webkitRequestFullscreen === 'function',
  );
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
      const doc = document as WebkitFullscreenDocument;
      return Boolean(doc.fullscreenElement || doc.webkitFullscreenElement);
    }
  } catch {
    // Ignore unsupported environments
  }
  return false;
}

export async function toggleFullscreen(
  options?: ToggleFullscreenOptions,
): Promise<boolean> {
  try {
    if (isTauriRuntime()) {
      const { getCurrentWindow } = await import('@tauri-apps/api/window');
      const win = getCurrentWindow();
      const next = !(await win.isFullscreen());
      await win.setFullscreen(next);
      return next;
    }
    if (typeof document !== 'undefined') {
      const doc = document as WebkitFullscreenDocument;
      if (doc.fullscreenElement || doc.webkitFullscreenElement) {
        if (typeof doc.exitFullscreen === 'function') {
          await doc.exitFullscreen();
        } else if (typeof doc.webkitExitFullscreen === 'function') {
          await doc.webkitExitFullscreen();
        }
        return false;
      }

      const el = document.documentElement as WebkitFullscreenElement;
      if (typeof el.requestFullscreen === 'function') {
        await el.requestFullscreen();
      } else if (typeof el.webkitRequestFullscreen === 'function') {
        await el.webkitRequestFullscreen();
      } else {
        return false;
      }

      if (options?.lockLandscape && typeof screen !== 'undefined') {
        const orientation = screen.orientation as LockableOrientation | undefined;
        await orientation?.lock?.('landscape')?.catch(() => {});
      }
      return true;
    }
  } catch {
    // Ignore permission/API errors
  }
  return getFullscreenState();
}
