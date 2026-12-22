import { describe, expect, it, vi } from 'vitest';
import { SAVE_VERSION, createSaveStore } from '../saveStore';
import type { StorageAdapter } from '../saveStore';

function createMemoryAdapter(initial: string | null = null): StorageAdapter & { raw: string | null } {
  const adapter = {
    raw: initial,
    async readText() {
      return adapter.raw;
    },
    async writeText(data: string) {
      adapter.raw = data;
    },
    async remove() {
      adapter.raw = null;
    },
  };
  return adapter;
}

describe('saveStore', () => {
  it('round-trips game state through saveGame, hasSave, loadGame, and clearSave', async () => {
    const adapter = createMemoryAdapter();
    const store = createSaveStore(adapter);

    expect(await store.hasSave()).toBe(false);
    expect(await store.loadGame()).toBeNull();

    const sampleState = {
      seed: 42,
      turn: 7,
      phase: 'MAIN',
      players: [
        { id: 'p0', name: 'Гравець', vp: 4, resources: { lumber: 2, grain: 1 } },
        { id: 'p1', name: 'Бот 1', vp: 3, resources: { ore: 3 } },
      ],
    };

    await store.saveGame(sampleState);
    expect(await store.hasSave()).toBe(true);
    expect(adapter.raw).not.toBeNull();

    const envelope = JSON.parse(adapter.raw!);
    expect(envelope.saveVersion).toBe(SAVE_VERSION);
    expect(typeof envelope.savedAt).toBe('number');

    const loaded = await store.loadGame<typeof sampleState>();
    expect(loaded).toEqual(sampleState);

    await store.clearSave();
    expect(await store.hasSave()).toBe(false);
    expect(await store.loadGame()).toBeNull();
  });

  it('test_load_corrupt_or_wrong_version_returns_null', async () => {
    const corruptAdapter = createMemoryAdapter('{not valid json!!!');
    const corruptStore = createSaveStore(corruptAdapter);
    await expect(corruptStore.loadGame()).resolves.toBeNull();
    await expect(corruptStore.hasSave()).resolves.toBe(false);

    const wrongVersionAdapter = createMemoryAdapter(
      JSON.stringify({ saveVersion: 999, savedAt: Date.now(), state: { turn: 5 } }),
    );
    const wrongVersionStore = createSaveStore(wrongVersionAdapter);
    await expect(wrongVersionStore.loadGame()).resolves.toBeNull();
    await expect(wrongVersionStore.hasSave()).resolves.toBe(false);

    const missingStateAdapter = createMemoryAdapter(
      JSON.stringify({ saveVersion: SAVE_VERSION, savedAt: Date.now() }),
    );
    const missingStateStore = createSaveStore(missingStateAdapter);
    await expect(missingStateStore.loadGame()).resolves.toBeNull();

    const primitiveAdapter = createMemoryAdapter(JSON.stringify('just a string'));
    const primitiveStore = createSaveStore(primitiveAdapter);
    await expect(primitiveStore.loadGame()).resolves.toBeNull();
  });

  it('uses localStorage fallback in non-Tauri environments', async () => {
    const backing = new Map<string, string>();
    vi.stubGlobal('localStorage', {
      getItem: (k: string) => backing.get(k) ?? null,
      setItem: (k: string, v: string) => backing.set(k, v),
      removeItem: (k: string) => backing.delete(k),
    });

    try {
      const store = createSaveStore();
      await store.saveGame({ turn: 12, active: 'p0' });
      expect(await store.hasSave()).toBe(true);
      expect(await store.loadGame()).toEqual({ turn: 12, active: 'p0' });
      await store.clearSave();
      expect(await store.hasSave()).toBe(false);
    } finally {
      vi.unstubAllGlobals();
    }
  });

  it('uses Tauri FS plugin when __TAURI_INTERNALS__ is present on window', async () => {
    const files = new Map<string, string>();
    vi.doMock('@tauri-apps/plugin-fs', () => ({
      BaseDirectory: { AppLocalData: 22 },
      exists: vi.fn(async (name: string) => files.has(name)),
      mkdir: vi.fn(async () => undefined),
      readTextFile: vi.fn(async (name: string) => files.get(name) ?? ''),
      writeTextFile: vi.fn(async (name: string, data: string) => {
        files.set(name, data);
      }),
      remove: vi.fn(async (name: string) => {
        files.delete(name);
      }),
    }));
    vi.stubGlobal('window', { __TAURI_INTERNALS__: {} });

    try {
      const store = createSaveStore();
      await store.saveGame({ turn: 3, tauri: true });
      expect(files.has('autosave.json')).toBe(true);
      expect(await store.hasSave()).toBe(true);
      expect(await store.loadGame()).toEqual({ turn: 3, tauri: true });
      await store.clearSave();
      expect(files.has('autosave.json')).toBe(false);
      expect(await store.hasSave()).toBe(false);
    } finally {
      vi.doUnmock('@tauri-apps/plugin-fs');
      vi.unstubAllGlobals();
    }
  });
});
