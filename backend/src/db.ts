// Local state in SQLite (Node's built-in node:sqlite, no native build step).
// Plain account text lives here, never on-chain (the chain only stores hashes).
import { mkdirSync } from "node:fs";
import { createRequire } from "node:module";
import { dirname } from "node:path";
import type { Platform } from "./links.js";

const { DatabaseSync } = createRequire(import.meta.url)("node:sqlite") as typeof import("node:sqlite");
export type Database = InstanceType<typeof DatabaseSync>;

export type SessionStatus = "waiting_ping" | "waiting_proof" | "linking" | "done" | "expired" | "failed";

export interface Session {
  id: number;
  handle: string;
  holder: `0x${string}`;
  platform: Platform;
  accountId: string; // normalized
  accountLabel: string; // what we show (e.g. "@bob")
  codeWei: bigint;
  proofToken: string; // text the user puts on GitHub / DNS (unused for Telegram)
  chatId: string | null; // Telegram chat to notify
  action: "link" | "unlink";
  status: SessionStatus;
  pingTx: `0x${string}` | null;
  linkTx: `0x${string}` | null;
  error: string | null;
  createdAt: number;
  expiresAt: number;
}

export interface Link {
  linkKey: `0x${string}`;
  handle: string;
  holder: `0x${string}`;
  platform: Platform;
  accountId: string;
  accountLabel: string;
  pingTx: `0x${string}`;
  linkTx: `0x${string}`;
  linkedAt: number;
  /** When we last saw this account use accountLabel (Telegram usernames can change). Defaults to linkedAt. */
  labelSeenAt?: number;
}

export function openDb(path: string): Database {
  if (path !== ":memory:") mkdirSync(dirname(path), { recursive: true });
  const db = new DatabaseSync(path);
  db.exec(`
    PRAGMA journal_mode = WAL;
    CREATE TABLE IF NOT EXISTS sessions (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      handle TEXT NOT NULL, holder TEXT NOT NULL, platform TEXT NOT NULL,
      account_id TEXT NOT NULL, account_label TEXT NOT NULL,
      code_wei TEXT NOT NULL, proof_token TEXT NOT NULL, chat_id TEXT,
      action TEXT NOT NULL DEFAULT 'link',
      status TEXT NOT NULL, ping_tx TEXT, link_tx TEXT, error TEXT,
      created_at INTEGER NOT NULL, expires_at INTEGER NOT NULL
    );
    CREATE INDEX IF NOT EXISTS sessions_code ON sessions(code_wei, status);
    CREATE TABLE IF NOT EXISTS links (
      link_key TEXT PRIMARY KEY, handle TEXT NOT NULL, holder TEXT NOT NULL,
      platform TEXT NOT NULL, account_id TEXT NOT NULL, account_label TEXT NOT NULL,
      ping_tx TEXT NOT NULL, link_tx TEXT NOT NULL, linked_at INTEGER NOT NULL
    );
    CREATE INDEX IF NOT EXISTS links_handle ON links(handle);
    CREATE INDEX IF NOT EXISTS links_label ON links(platform, account_label);
    CREATE TABLE IF NOT EXISTS panics (
      holder TEXT PRIMARY KEY, handle TEXT NOT NULL,
      panic_since INTEGER, clear_at INTEGER
    );
    CREATE TABLE IF NOT EXISTS kv (k TEXT PRIMARY KEY, v TEXT NOT NULL);
    CREATE TABLE IF NOT EXISTS users (
      holder TEXT PRIMARY KEY, handle TEXT NOT NULL, first_tx TEXT NOT NULL,
      first_block INTEGER NOT NULL, first_seen INTEGER NOT NULL
    );
    CREATE TABLE IF NOT EXISTS lookalikes (
      handle TEXT PRIMARY KEY, target TEXT NOT NULL, block INTEGER NOT NULL, seen_at INTEGER NOT NULL
    );
    CREATE TABLE IF NOT EXISTS seen_pings (tx TEXT NOT NULL, log_index INTEGER NOT NULL, PRIMARY KEY (tx, log_index));
  `);
  // older local DBs: add columns introduced later
  try { db.exec(`ALTER TABLE sessions ADD COLUMN action TEXT NOT NULL DEFAULT 'link'`); } catch { /* exists */ }
  try { db.exec(`ALTER TABLE links ADD COLUMN label_seen_at INTEGER`); } catch { /* exists */ }
  return db;
}

type Row = Record<string, unknown>;
const s = (v: unknown) => (v === null || v === undefined ? null : String(v));

const toSession = (r: Row): Session => ({
  id: Number(r.id),
  handle: String(r.handle),
  holder: String(r.holder) as `0x${string}`,
  platform: String(r.platform) as Platform,
  accountId: String(r.account_id),
  accountLabel: String(r.account_label),
  codeWei: BigInt(String(r.code_wei)),
  proofToken: String(r.proof_token),
  chatId: s(r.chat_id),
  action: (String(r.action ?? "link") as "link" | "unlink"),
  status: String(r.status) as SessionStatus,
  pingTx: s(r.ping_tx) as `0x${string}` | null,
  linkTx: s(r.link_tx) as `0x${string}` | null,
  error: s(r.error),
  createdAt: Number(r.created_at),
  expiresAt: Number(r.expires_at),
});

const toLink = (r: Row): Link => ({
  linkKey: String(r.link_key) as `0x${string}`,
  handle: String(r.handle),
  holder: String(r.holder) as `0x${string}`,
  platform: String(r.platform) as Platform,
  accountId: String(r.account_id),
  accountLabel: String(r.account_label),
  pingTx: String(r.ping_tx) as `0x${string}`,
  linkTx: String(r.link_tx) as `0x${string}`,
  linkedAt: Number(r.linked_at),
  labelSeenAt: Number(r.label_seen_at ?? r.linked_at),
});

export class Store {
  constructor(readonly db: Database) {}

  // ---- sessions ----
  insertSession(x: Omit<Session, "id" | "status" | "pingTx" | "linkTx" | "error">): Session {
    const r = this.db
      .prepare(
        `INSERT INTO sessions (handle, holder, platform, account_id, account_label, code_wei, proof_token,
          chat_id, action, status, created_at, expires_at) VALUES (?,?,?,?,?,?,?,?,?, 'waiting_ping', ?, ?) RETURNING *`,
      )
      .get(x.handle, x.holder, x.platform, x.accountId, x.accountLabel, x.codeWei.toString(), x.proofToken,
        x.chatId, x.action, x.createdAt, x.expiresAt) as Row;
    return toSession(r);
  }

  getSession(id: number): Session | undefined {
    const r = this.db.prepare(`SELECT * FROM sessions WHERE id = ?`).get(id) as Row | undefined;
    return r ? toSession(r) : undefined;
  }

  /** Codes held by sessions still waiting for a Ping (and not yet expired). */
  codesInUse(now: number): Set<bigint> {
    const rows = this.db
      .prepare(`SELECT code_wei FROM sessions WHERE status = 'waiting_ping' AND expires_at > ?`)
      .all(now) as Row[];
    return new Set(rows.map((r) => BigInt(String(r.code_wei))));
  }

  findWaitingByCode(codeWei: bigint, now: number): Session | undefined {
    const r = this.db
      .prepare(
        `SELECT * FROM sessions WHERE status = 'waiting_ping' AND code_wei = ? AND expires_at > ?
         ORDER BY id DESC LIMIT 1`,
      )
      .get(codeWei.toString(), now) as Row | undefined;
    return r ? toSession(r) : undefined;
  }

  sessionsWithStatus(status: SessionStatus): Session[] {
    return (this.db.prepare(`SELECT * FROM sessions WHERE status = ?`).all(status) as Row[]).map(toSession);
  }

  updateSession(id: number, patch: Partial<Pick<Session, "status" | "pingTx" | "linkTx" | "error" | "expiresAt">>): void {
    const cols: string[] = [];
    const vals: (string | number | null)[] = [];
    const map: Record<string, string> = { status: "status", pingTx: "ping_tx", linkTx: "link_tx", error: "error", expiresAt: "expires_at" };
    for (const [k, v] of Object.entries(patch)) {
      cols.push(`${map[k]} = ?`);
      vals.push(v as string | number | null);
    }
    if (cols.length) this.db.prepare(`UPDATE sessions SET ${cols.join(", ")} WHERE id = ?`).run(...vals, id);
  }

  expireOld(now: number): number {
    const r = this.db
      .prepare(`UPDATE sessions SET status = 'expired' WHERE status IN ('waiting_ping','waiting_proof') AND expires_at <= ?`)
      .run(now);
    return Number(r.changes);
  }

  /** Drop other open sessions of the same account, so one person can't hold many codes. */
  cancelOpenFor(platform: Platform, accountId: string, action: "link" | "unlink" = "link"): void {
    this.db
      .prepare(`UPDATE sessions SET status = 'expired' WHERE platform = ? AND account_id = ? AND action = ? AND status IN ('waiting_ping','waiting_proof')`)
      .run(platform, accountId, action);
  }

  // ---- pings (dedupe) ----
  markPingSeen(tx: string, logIndex: number): boolean {
    const r = this.db.prepare(`INSERT OR IGNORE INTO seen_pings (tx, log_index) VALUES (?, ?)`).run(tx, logIndex);
    return Number(r.changes) === 1;
  }

  // ---- links ----
  upsertLink(l: Link): void {
    this.db
      .prepare(
        `INSERT INTO links (link_key, handle, holder, platform, account_id, account_label, ping_tx, link_tx, linked_at, label_seen_at)
         VALUES (?,?,?,?,?,?,?,?,?,?)
         ON CONFLICT(link_key) DO UPDATE SET handle=excluded.handle, holder=excluded.holder,
           account_label=excluded.account_label, ping_tx=excluded.ping_tx, link_tx=excluded.link_tx,
           linked_at=excluded.linked_at, label_seen_at=excluded.label_seen_at`,
      )
      .run(l.linkKey, l.handle, l.holder, l.platform, l.accountId, l.accountLabel, l.pingTx, l.linkTx, l.linkedAt, l.labelSeenAt ?? l.linkedAt);
  }

  deleteLink(linkKey: string): void {
    this.db.prepare(`DELETE FROM links WHERE link_key = ?`).run(linkKey);
  }

  linkByKey(linkKey: string): Link | undefined {
    const r = this.db.prepare(`SELECT * FROM links WHERE link_key = ?`).get(linkKey) as Row | undefined;
    return r ? toLink(r) : undefined;
  }

  linksOfHandle(handle: string): Link[] {
    return (this.db.prepare(`SELECT * FROM links WHERE handle = ? ORDER BY linked_at`).all(handle) as Row[]).map(toLink);
  }

  linkByLabel(platform: Platform, label: string): Link | undefined {
    const r = this.db
      .prepare(`SELECT * FROM links WHERE platform = ? AND lower(account_label) = lower(?) ORDER BY linked_at DESC LIMIT 1`)
      .get(platform, label) as Row | undefined;
    return r ? toLink(r) : undefined;
  }

  /** Keep the shown Telegram username fresh (usernames change; the numeric id doesn't). */
  refreshLabel(linkKey: string, label: string, seenAt: number): void {
    this.db.prepare(`UPDATE links SET account_label = ?, label_seen_at = ? WHERE link_key = ?`).run(label, seenAt, linkKey);
  }

  /**
   * Someone else (keepKey) is using this Telegram username now, so any other link still showing it
   * is out of date: replace its label so the old username can't be borrowed. Returns rows changed.
   */
  releaseTelegramLabel(label: string, keepKey: string, replacement: string): number {
    const r = this.db
      .prepare(`UPDATE links SET account_label = ? WHERE platform = 'telegram' AND lower(account_label) = lower(?) AND link_key != ?`)
      .run(replacement, label, keepKey);
    return Number(r.changes);
  }

  // ---- panics (cache of on-chain state, for fast checks) ----
  setPanic(holder: string, handle: string, since: number | null, clearAt: number | null): void {
    this.db
      .prepare(
        `INSERT INTO panics (holder, handle, panic_since, clear_at) VALUES (?,?,?,?)
         ON CONFLICT(holder) DO UPDATE SET handle=excluded.handle,
           panic_since=COALESCE(excluded.panic_since, panics.panic_since), clear_at=excluded.clear_at`,
      )
      .run(holder, handle, since, clearAt);
  }

  panicOf(handle: string): { since: number | null; clearAt: number | null } | undefined {
    const r = this.db.prepare(`SELECT panic_since, clear_at FROM panics WHERE handle = ?`).get(handle) as Row | undefined;
    if (!r) return undefined;
    return { since: r.panic_since === null ? null : Number(r.panic_since), clearAt: r.clear_at === null ? null : Number(r.clear_at) };
  }

  // ---- users (unique Agent ID holders who sent a tx to the contract) ----
  recordUser(holder: string, handle: string, tx: string, block: bigint, now: number): boolean {
    const r = this.db
      .prepare(`INSERT OR IGNORE INTO users (holder, handle, first_tx, first_block, first_seen) VALUES (?,?,?,?,?)`)
      .run(holder.toLowerCase(), handle, tx, Number(block), now);
    return Number(r.changes) === 1;
  }

  stats(): { holders: number; links: number; projects: number } {
    const one = (q: string) => Number((this.db.prepare(q).get() as Row).n);
    return {
      holders: one(`SELECT COUNT(*) AS n FROM users`),
      links: one(`SELECT COUNT(*) AS n FROM links`),
      projects: one(`SELECT COUNT(DISTINCT handle) AS n FROM links WHERE platform = 'web'`),
    };
  }

  /** Recent anonymous activity for the public feed: no names, no addresses. */
  activity(limit = 12): { kind: "verified" | "panic" | "lookalike"; detail: string; at: number }[] {
    const rows = this.db
      .prepare(
        `SELECT kind, detail, at FROM (
           SELECT 'verified' AS kind, platform AS detail, linked_at AS at FROM links
           UNION ALL SELECT 'panic', '', panic_since FROM panics WHERE panic_since IS NOT NULL
           UNION ALL SELECT 'lookalike', '', seen_at FROM lookalikes
         ) ORDER BY at DESC LIMIT ?`,
      )
      .all(limit) as Row[];
    return rows.map((r) => ({ kind: String(r.kind) as "verified" | "panic" | "lookalike", detail: String(r.detail), at: Number(r.at) }));
  }

  // ---- protected names + lookalikes ----
  /** Names that verified a website (projects/brands): these get lookalike protection. */
  protectedNames(): string[] {
    return (this.db.prepare(`SELECT DISTINCT handle FROM links WHERE platform = 'web'`).all() as Row[]).map((r) => String(r.handle));
  }

  recordLookalike(handle: string, target: string, block: bigint, now: number): boolean {
    const r = this.db
      .prepare(`INSERT OR IGNORE INTO lookalikes (handle, target, block, seen_at) VALUES (?,?,?,?)`)
      .run(handle, target, Number(block), now);
    return Number(r.changes) === 1;
  }

  // ---- cursors ----
  getCursor(key = "cursor"): bigint | undefined {
    const r = this.db.prepare(`SELECT v FROM kv WHERE k = ?`).get(key) as Row | undefined;
    return r ? BigInt(String(r.v)) : undefined;
  }

  setCursor(b: bigint, key = "cursor"): void {
    this.db.prepare(`INSERT INTO kv (k, v) VALUES (?, ?) ON CONFLICT(k) DO UPDATE SET v = excluded.v`).run(key, b.toString());
  }
}
