/**
 * Stockage local NATIF : SQLite chiffré (SQLCipher, plugin `useSQLCipher`), clé de 256 bits générée à
 * l'installation et gardée dans le trousseau (expo-secure-store). Table clé → JSON.
 * Écart documenté (Spec : Drizzle) : magasin clé/valeur minimal ; schéma logique identique aux tables serveur.
 */
import * as Crypto from 'expo-crypto';
import * as SecureStore from 'expo-secure-store';
import { openDatabaseSync, type SQLiteDatabase } from 'expo-sqlite';

const KEY_NAME = 'irtiqa.db.key';
let db: SQLiteDatabase | null = null;

function dbKey(): string {
  let k = SecureStore.getItem(KEY_NAME);
  if (!k) {
    k = Array.from(Crypto.getRandomBytes(32), (b) => b.toString(16).padStart(2, '0')).join('');
    SecureStore.setItem(KEY_NAME, k, { keychainAccessible: SecureStore.AFTER_FIRST_UNLOCK_THIS_DEVICE_ONLY });
  }
  return k;
}

function open(): SQLiteDatabase {
  if (db) return db;
  db = openDatabaseSync('irtiqa.db');
  db.execSync(`PRAGMA key = "x'${dbKey()}'";`);
  db.execSync('PRAGMA journal_mode = WAL; CREATE TABLE IF NOT EXISTS kv (k TEXT PRIMARY KEY NOT NULL, v TEXT NOT NULL);');
  return db;
}

export const kv = {
  get(key: string): string | null {
    return open().getFirstSync<{ v: string }>('SELECT v FROM kv WHERE k = ?', key)?.v ?? null;
  },
  set(key: string, value: string): void {
    open().runSync('INSERT INTO kv (k, v) VALUES (?, ?) ON CONFLICT(k) DO UPDATE SET v = excluded.v', key, value);
  },
  remove(key: string): void {
    open().runSync('DELETE FROM kv WHERE k = ?', key);
  },
  keys(prefix = ''): string[] {
    return open().getAllSync<{ k: string }>('SELECT k FROM kv WHERE k LIKE ?', `${prefix}%`).map((r) => r.k);
  },
  /** « Tout effacer » (M11, S28) : base supprimée + clé détruite. */
  wipe(): void {
    open().execSync('DELETE FROM kv;');
    db?.closeSync();
    db = null;
    void SecureStore.deleteItemAsync(KEY_NAME);
  },
};
