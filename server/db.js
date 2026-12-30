import Database from 'better-sqlite3';
import { mkdirSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';

// Avec Turso, la base locale n'est qu'une copie de travail : en mémoire, rechargée à chaque démarrage (voir turso.js).
const TURSO = process.env.TURSO_DATABASE_URL || '';
const file = TURSO ? ':memory:' : process.env.CASIN_DB || join(dirname(fileURLToPath(import.meta.url)), '..', 'data', 'casin.db');
if (file !== ':memory:') mkdirSync(dirname(file), { recursive: true });
export const db = new Database(file);
db.pragma('journal_mode = WAL');
db.pragma('foreign_keys = ON');
db.exec(`
CREATE TABLE IF NOT EXISTS users(
  id INTEGER PRIMARY KEY, username TEXT NOT NULL UNIQUE COLLATE NOCASE, pass TEXT,
  is_guest INTEGER NOT NULL DEFAULT 0, created_at INTEGER NOT NULL,
  xp INTEGER NOT NULL DEFAULT 0, best_combo INTEGER NOT NULL DEFAULT 0,
  settings TEXT NOT NULL DEFAULT '{}',
  chips REAL NOT NULL DEFAULT 1000, rebuys INTEGER NOT NULL DEFAULT 0,
  t_hands INTEGER NOT NULL DEFAULT 0, t_dec INTEGER NOT NULL DEFAULT 0, t_good INTEGER NOT NULL DEFAULT 0);
CREATE TABLE IF NOT EXISTS logins(
  token TEXT PRIMARY KEY, user_id INTEGER NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  expires_at INTEGER NOT NULL);
CREATE TABLE IF NOT EXISTS sessions(
  id INTEGER PRIMARY KEY, user_id INTEGER NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  game TEXT NOT NULL, mode TEXT NOT NULL, label TEXT NOT NULL, day TEXT NOT NULL,
  started_at INTEGER NOT NULL, ended_at INTEGER,
  total INTEGER NOT NULL DEFAULT 0, correct INTEGER NOT NULL DEFAULT 0,
  xp INTEGER NOT NULL DEFAULT 0, combo INTEGER NOT NULL DEFAULT 0, best_combo INTEGER NOT NULL DEFAULT 0);
CREATE INDEX IF NOT EXISTS ix_sessions ON sessions(user_id, started_at);
CREATE TABLE IF NOT EXISTS attempts(
  id INTEGER PRIMARY KEY, user_id INTEGER NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  session_id INTEGER NOT NULL REFERENCES sessions(id) ON DELETE CASCADE,
  item TEXT NOT NULL, answer TEXT, correct INTEGER NOT NULL, cost REAL, ms INTEGER,
  day TEXT NOT NULL, at INTEGER NOT NULL);
CREATE INDEX IF NOT EXISTS ix_attempts ON attempts(user_id, day);
CREATE TABLE IF NOT EXISTS items(
  user_id INTEGER NOT NULL REFERENCES users(id) ON DELETE CASCADE, item TEXT NOT NULL,
  box INTEGER NOT NULL, due_at INTEGER NOT NULL, seen INTEGER NOT NULL, correct INTEGER NOT NULL,
  lapses INTEGER NOT NULL, last_at INTEGER NOT NULL, PRIMARY KEY(user_id, item)) WITHOUT ROWID;
CREATE TABLE IF NOT EXISTS lessons(
  user_id INTEGER NOT NULL REFERENCES users(id) ON DELETE CASCADE, lesson TEXT NOT NULL,
  best INTEGER NOT NULL, passed_at INTEGER, PRIMARY KEY(user_id, lesson)) WITHOUT ROWID;
CREATE TABLE IF NOT EXISTS badges(
  user_id INTEGER NOT NULL REFERENCES users(id) ON DELETE CASCADE, badge TEXT NOT NULL,
  at INTEGER NOT NULL, PRIMARY KEY(user_id, badge)) WITHOUT ROWID;
`);
// Colonne ajoutée après la première version : les bases existantes sont mises à jour au démarrage.
if (!db.pragma('table_info(users)').some(c => c.name === 'google_sub')) db.exec('ALTER TABLE users ADD COLUMN google_sub TEXT');
db.exec('CREATE UNIQUE INDEX IF NOT EXISTS ix_google ON users(google_sub)');
if (TURSO) await (await import('./turso.js')).startTurso(db, TURSO, process.env.TURSO_AUTH_TOKEN || '');
