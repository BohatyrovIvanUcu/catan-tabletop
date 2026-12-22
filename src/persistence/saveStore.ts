export const SAVE_VERSION = 1;
export const AUTOSAVE_FILENAME = 'autosave.json';
export const LOCAL_STORAGE_KEY = 'catan.autosave.v1';

export interface SaveEnvelope<T> {
  saveVersion: number;
  savedAt: number;
  state: T;
}

export interface StorageAdapter {
  readText(): Promise<string | null>;
  writeText(data: string): Promise<void>;
  remove(): Promise<void>;
}

export interface SaveStore {
  saveGame<T>(state: T): Promise<void>;
  loadGame<T>(): Promise<T | null>;
  clearSave(): Promise<void>;
  hasSave(): Promise<boolean>;
}

function isTauriRuntime(): boolean {
  return typeof window !== 'undefined' && '__TAURI_INTERNALS__' in window;
}

function createTauriAdapter(): StorageAdapter {
  return {
    async readText(): Promise<string | null> {
      try {
        const fs = await import('@tauri-apps/plugin-fs');
        const fileExists = await fs.exists(AUTOSAVE_FILENAME, {
          baseDir: fs.BaseDirectory.AppLocalData,
        });
        if (!fileExists) {
          return null;
        }
        return await fs.readTextFile(AUTOSAVE_FILENAME, {
          baseDir: fs.BaseDirectory.AppLocalData,
        });
      } catch {
        return null;
      }
    },

    async writeText(data: string): Promise<void> {
      const fs = await import('@tauri-apps/plugin-fs');
      await fs
        .mkdir('', {
          baseDir: fs.BaseDirectory.AppLocalData,
          recursive: true,
        })
        .catch(() => {});
      await fs.writeTextFile(AUTOSAVE_FILENAME, data, {
        baseDir: fs.BaseDirectory.AppLocalData,
      });
    },

    async remove(): Promise<void> {
      try {
        const fs = await import('@tauri-apps/plugin-fs');
        const fileExists = await fs.exists(AUTOSAVE_FILENAME, {
          baseDir: fs.BaseDirectory.AppLocalData,
        });
        if (fileExists) {
          await fs.remove(AUTOSAVE_FILENAME, {
            baseDir: fs.BaseDirectory.AppLocalData,
          });
        }
      } catch {
        // Ignore missing file on cleanup
      }
    },
  };
}

function createLocalStorageAdapter(): StorageAdapter {
  const memoryFallback = new Map<string, string>();

  const getStore = (): Storage | null => {
    try {
      if (typeof globalThis !== 'undefined' && 'localStorage' in globalThis && globalThis.localStorage) {
        return globalThis.localStorage;
      }
    } catch {
      // Ignore inaccessible localStorage
    }
    return null;
  };

  return {
    async readText(): Promise<string | null> {
      const store = getStore();
      if (store) {
        return store.getItem(LOCAL_STORAGE_KEY);
      }
      return memoryFallback.get(LOCAL_STORAGE_KEY) ?? null;
    },

    async writeText(data: string): Promise<void> {
      const store = getStore();
      if (store) {
        store.setItem(LOCAL_STORAGE_KEY, data);
        return;
      }
      memoryFallback.set(LOCAL_STORAGE_KEY, data);
    },

    async remove(): Promise<void> {
      const store = getStore();
      if (store) {
        store.removeItem(LOCAL_STORAGE_KEY);
        return;
      }
      memoryFallback.delete(LOCAL_STORAGE_KEY);
    },
  };
}

function isValidEnvelope<T>(value: unknown): value is SaveEnvelope<T> {
  if (typeof value !== 'object' || value === null || Array.isArray(value)) {
    return false;
  }
  const candidate = value as Partial<SaveEnvelope<T>>;
  if (candidate.saveVersion !== SAVE_VERSION) {
    return false;
  }
  if (typeof candidate.savedAt !== 'number' || !Number.isFinite(candidate.savedAt)) {
    return false;
  }
  if (!('state' in candidate) || candidate.state === undefined) {
    return false;
  }
  return true;
}

export function createSaveStore(customAdapter?: StorageAdapter): SaveStore {
  const resolveAdapter = (): StorageAdapter => {
    if (customAdapter) {
      return customAdapter;
    }
    return isTauriRuntime() ? createTauriAdapter() : createLocalStorageAdapter();
  };

  const adapter = resolveAdapter();

  const loadGame = async <T>(): Promise<T | null> => {
    let raw: string | null;
    try {
      raw = await adapter.readText();
    } catch {
      return null;
    }

    if (!raw || typeof raw !== 'string') {
      return null;
    }

    try {
      const parsed: unknown = JSON.parse(raw);
      if (!isValidEnvelope<T>(parsed)) {
        return null;
      }
      return parsed.state;
    } catch {
      return null;
    }
  };

  return {
    async saveGame<T>(state: T): Promise<void> {
      const envelope: SaveEnvelope<T> = {
        saveVersion: SAVE_VERSION,
        savedAt: Date.now(),
        state,
      };
      await adapter.writeText(JSON.stringify(envelope));
    },

    loadGame,

    async clearSave(): Promise<void> {
      await adapter.remove();
    },

    async hasSave(): Promise<boolean> {
      const loaded = await loadGame<unknown>();
      return loaded !== null;
    },
  };
}

export const saveStore: SaveStore = createSaveStore();
