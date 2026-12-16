import * as SecureStore from 'expo-secure-store';
import type { KeyValueStorageInterface } from 'aws-amplify/utils';

import { authLog } from './auth-logger';

const INDEX_KEY = 'amplify_storage_index';

// SecureStore solo acepta [A-Za-z0-9._-]; las claves de Amplify incluyen el username.
function sanitizeKey(key: string): string {
  return `amplify.${key.replace(/[^A-Za-z0-9._-]/g, '_')}`;
}

// Para el log: solo el último segmento de la clave (accessToken, refreshToken, ...).
function shortKey(key: string): string {
  return key.split('.').pop() ?? key;
}

async function readIndex(): Promise<string[]> {
  const raw = await SecureStore.getItemAsync(INDEX_KEY);
  if (!raw) return [];
  try {
    return JSON.parse(raw) as string[];
  } catch {
    return [];
  }
}

async function writeIndex(keys: string[]): Promise<void> {
  await SecureStore.setItemAsync(INDEX_KEY, JSON.stringify(keys));
}

export const secureTokenStorage: KeyValueStorageInterface = {
  async setItem(key, value) {
    const safeKey = sanitizeKey(key);
    try {
      await SecureStore.setItemAsync(safeKey, value);
      authLog.info(`storage.set ${shortKey(key)} (${value.length} chars)`);
    } catch (error) {
      // SecureStore puede rechazar valores grandes: si falla, la sesión no persiste.
      authLog.error(`storage.set ${shortKey(key)} falló (${value.length} chars)`, error);
      throw error;
    }
    const index = await readIndex();
    if (!index.includes(safeKey)) await writeIndex([...index, safeKey]);
  },

  async getItem(key) {
    try {
      // Sin log en lecturas exitosas: cada fetchAuthSession lee ~10 claves.
      return await SecureStore.getItemAsync(sanitizeKey(key));
    } catch (error) {
      authLog.error(`storage.get ${shortKey(key)} falló`, error);
      throw error;
    }
  },

  async removeItem(key) {
    const safeKey = sanitizeKey(key);
    await SecureStore.deleteItemAsync(safeKey);
    authLog.info(`storage.remove ${shortKey(key)}`);
    const index = await readIndex();
    if (index.includes(safeKey)) await writeIndex(index.filter((k) => k !== safeKey));
  },

  async clear() {
    const index = await readIndex();
    await Promise.allSettled(index.map((k) => SecureStore.deleteItemAsync(k)));
    await SecureStore.deleteItemAsync(INDEX_KEY);
    authLog.info(`storage.clear (${index.length} claves)`);
  },
};
