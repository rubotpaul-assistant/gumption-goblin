import Database from "better-sqlite3";
import { mkdirSync } from "node:fs";
import { dirname } from "node:path";

export function openDatabase(path: string): Database.Database {
  if (path !== ":memory:")
    mkdirSync(dirname(path), { recursive: true, mode: 0o700 });
  const db = new Database(path);
  db.pragma("foreign_keys = ON");
  db.pragma("journal_mode = WAL");
  db.exec(`
    CREATE TABLE IF NOT EXISTS migrations (version INTEGER PRIMARY KEY, applied_at TEXT NOT NULL);
    CREATE TABLE IF NOT EXISTS prompts (id TEXT PRIMARY KEY, body TEXT NOT NULL, active INTEGER NOT NULL, created_at TEXT NOT NULL, updated_at TEXT NOT NULL);
    CREATE TABLE IF NOT EXISTS preferences (singleton INTEGER PRIMARY KEY CHECK(singleton=1), body TEXT NOT NULL, updated_at TEXT NOT NULL);
    CREATE TABLE IF NOT EXISTS draws (id TEXT PRIMARY KEY, prompt_id TEXT NOT NULL, snapshot TEXT NOT NULL, drawn_at TEXT NOT NULL, status TEXT NOT NULL, before_rating INTEGER, skipped_at TEXT, skip_reason TEXT, created_at TEXT NOT NULL, updated_at TEXT NOT NULL);
    CREATE UNIQUE INDEX IF NOT EXISTS one_active_draw ON draws(status) WHERE status='active';
    CREATE TABLE IF NOT EXISTS attempts (id TEXT PRIMARY KEY, draw_id TEXT NOT NULL UNIQUE, snapshot TEXT NOT NULL, attempted_at TEXT NOT NULL, before_rating INTEGER, after_rating INTEGER, outcome TEXT NOT NULL, note TEXT, created_at TEXT NOT NULL, updated_at TEXT NOT NULL);
    CREATE TABLE IF NOT EXISTS reminder_schedules (id TEXT PRIMARY KEY, body TEXT NOT NULL, enabled INTEGER NOT NULL, created_at TEXT NOT NULL, updated_at TEXT NOT NULL);
    CREATE TABLE IF NOT EXISTS reminder_inbox (id TEXT PRIMARY KEY, schedule_id TEXT NOT NULL REFERENCES reminder_schedules(id) ON DELETE CASCADE, occurrence_key TEXT NOT NULL UNIQUE, draw_id TEXT REFERENCES draws(id) ON DELETE SET NULL, body TEXT NOT NULL, delivered_at TEXT NOT NULL, created_at TEXT NOT NULL);
    CREATE TABLE IF NOT EXISTS worker_state (singleton INTEGER PRIMARY KEY CHECK(singleton=1), last_evaluated_at TEXT NOT NULL);
    CREATE TABLE IF NOT EXISTS idempotency (operation TEXT NOT NULL, key TEXT NOT NULL, hash TEXT NOT NULL, record_id TEXT, deleted INTEGER NOT NULL DEFAULT 0, PRIMARY KEY(operation,key));
    INSERT OR IGNORE INTO migrations VALUES (1, datetime('now'));
  `);
  return db;
}
