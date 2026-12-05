// The core: sessions, matching Pings to sessions, writing links, answering checks.
import { randomBytes } from "node:crypto";
import type { Address, Hex } from "viem";
import { allocateCode, formatBnb } from "./codes.js";
import { isZero, type Chain, type RegistryEvent } from "./chain.js";
import { linkKey, normalizeAccount, normalizeHandle, type Platform } from "./links.js";
import { proofText, type Proofs } from "./proofs.js";
import type { Link, Session, Store } from "./db.js";
import { findImitated } from "./lookalike.js";

export type Notify = (chatId: string, text: string) => Promise<void>;

export interface StartResult {
  ok: boolean;
  error?: string;
  /** The account is already linked to this name: nothing to do. */
  already?: boolean;
  session?: Session;
  amount?: string; // e.g. "0.000137"
  proof?: string; // text to publish (GitHub/web)
}

export interface CheckResult {
  status: "verified" | "not_linked" | "no_such_name" | "bad_query";
  query: string;
  handle?: string;
  links?: { platform: Platform; label: string; linkedAt: number; fresh: boolean }[];
  matched?: {
    platform: Platform; label: string; linkedAt: number; fresh: boolean;
    /** Found by a typed Telegram @username (usernames can change hands), not by the numeric id. */
    byUsername?: boolean;
    /** Days since we last saw this account use that username. */
    labelSeenDays?: number;
  };
  panic?: { since: number; clearAt: number | null } | null;
  idAgeDays?: number | null;
  /** This name looks like a verified project name (and is not it). */
  lookalikeOf?: string | null;
}

const DAY = 86_400;
/** Shown instead of a Telegram username we know is no longer this account's. */
export const OLD_USERNAME = "(username changed)";

export class Legitname {
  private claimTimeCache = new Map<string, number | null>();

  constructor(
    private store: Store,
    private chain: Chain,
    private proofs: Proofs,
    private opts: {
      sessionMinutes: number;
      notify: Notify;
      now?: () => number; // unix seconds
      claimTime?: (handle: string) => Promise<number | null>;
      log?: (msg: string) => void;
    },
  ) {}

  private now = () => this.opts.now?.() ?? Math.floor(Date.now() / 1000);
  private log = (m: string) => this.opts.log?.(m);

  // ---------- sessions ----------

  async startSession(p: {
    handle: string;
    platform: Platform;
    accountRaw: string;
    accountLabel: string;
    chatId: string | null;
    action?: "link" | "unlink";
  }): Promise<StartResult> {
    const action = p.action ?? "link";
    const handle = normalizeHandle(p.handle);
    if (!handle) return { ok: false, error: "That is not a valid Agent ID name (3–20 lowercase letters/digits)." };
    let accountId: string;
    let accountRaw = p.accountRaw;
    if (action === "unlink" && p.platform === "telegram" && !/^\d+$/.test(accountRaw.trim())) {
      // owner removing someone else's Telegram link: find its numeric id by the stored @username
      const l = this.store.linkByLabel("telegram", "@" + accountRaw.trim().replace(/^@/, ""));
      if (!l || l.handle !== handle) return { ok: false, error: `That account isn't linked to ${handle}.ai.` };
      accountRaw = l.accountId;
    }
    try {
      accountId = normalizeAccount(p.platform, accountRaw);
    } catch (e) {
      return { ok: false, error: (e as Error).message };
    }
    const holder = await this.chain.ownerOfHandle(handle);
    if (isZero(holder)) return { ok: false, error: `${handle}.ai is not claimed by anyone.` };
    const existing = this.store.linkByKey(linkKey(p.platform, accountId));
    if (action === "unlink") {
      if (!existing || existing.handle !== handle) {
        return { ok: false, error: `That account isn't linked to ${handle}.ai.` };
      }
    } else if (existing && existing.handle === handle) {
      // Already done: don't make them pay gas for a link that exists.
      return { ok: false, already: true, error: `✅ Already linked: ${labelOf(p.platform, existing.accountLabel)} is verified for ${handle}.ai. Nothing to send.` };
    }

    const now = this.now();
    this.store.expireOld(now);
    this.store.cancelOpenFor(p.platform, accountId, action);
    const codeWei = allocateCode(this.store.codesInUse(now));
    const token = randomBytes(6).toString("hex");
    const session = this.store.insertSession({
      handle,
      holder,
      platform: p.platform,
      accountId,
      accountLabel: p.accountLabel,
      codeWei,
      proofToken: token,
      chatId: p.chatId,
      action,
      createdAt: now,
      expiresAt: now + this.opts.sessionMinutes * 60,
    });
    return {
      ok: true,
      session,
      amount: formatBnb(codeWei),
      proof: p.platform === "telegram" || action === "unlink" ? undefined : proofText(handle),
    };
  }

  // ---------- chain events ----------

  async handleEvents(events: RegistryEvent[]): Promise<void> {
    for (const ev of events) {
      if (!this.store.markPingSeen(ev.tx, ev.logIndex)) continue; // already handled
      try {
        await this.handleEvent(ev);
      } catch (e) {
        this.log(`event ${ev.kind} ${ev.tx} failed: ${(e as Error).message}`);
      }
    }
  }

  private async handleEvent(ev: RegistryEvent): Promise<void> {
    // These events are only emitted by a tx the Agent ID holder sent themselves.
    if (ev.kind === "Ping" || ev.kind === "PanicSet" || ev.kind === "PanicClearRequested") {
      if (this.store.recordUser(ev.holder, ev.handle, ev.tx, ev.block, this.now())) {
        this.log(`new user #${this.store.stats().holders}: ${ev.handle}.ai`);
      }
    }
    switch (ev.kind) {
      case "Ping":
        return this.onPing(ev.holder, ev.handle, ev.amount, ev.tx);
      case "PanicSet": {
        const t = await this.chain.blockTime(ev.block);
        this.store.setPanic(ev.holder.toLowerCase(), ev.handle, t, null);
        await this.notifyHandle(ev.handle,
          `🚨 The panic flag is now ON for ${ev.handle}.ai. Anyone checking this name sees a warning.\n` +
          `If this wasn't you, your wallet may be in someone else's hands.`);
        return;
      }
      case "PanicClearRequested": {
        this.store.setPanic(ev.holder.toLowerCase(), ev.handle, null, Number(ev.clearAt));
        await this.notifyHandle(ev.handle,
          `⚠️ Someone asked to CLEAR the panic flag of ${ev.handle}.ai. It clears in 72 hours.\n` +
          `If this wasn't you, send the panic amount again to cancel it.`);
        return;
      }
      case "LinkRemoved":
        this.store.deleteLink(ev.linkKey);
        return;
      case "LinkSet":
        return; // written by us; already stored
    }
  }

  private async onPing(holder: Address, handle: string, amount: bigint, tx: Hex): Promise<void> {
    const now = this.now();
    const session = this.store.findWaitingByCode(amount, now);
    if (!session) {
      this.log(`ping ${tx} from ${handle}.ai (${formatBnb(amount)}) matches no open session`);
      return;
    }
    // The code must come from the wallet that holds the session's name.
    if (session.handle !== handle || session.holder.toLowerCase() !== holder.toLowerCase()) {
      this.log(`ping ${tx}: code belongs to ${session.handle}.ai, but sender is ${handle}.ai — ignored`);
      return;
    }
    this.store.updateSession(session.id, { pingTx: tx, status: "waiting_proof", expiresAt: now + this.opts.sessionMinutes * 60 });
    const s = this.store.getSession(session.id)!;
    if (s.action === "unlink") {
      await this.unlinkBySession(s);
      return;
    }
    if (s.platform === "telegram") {
      await this.say(s, `✅ Got your send from ${handle}.ai. Writing the link on BNB Chain now (under a minute)…`);
      await this.link(s);
      return;
    }
    await this.say(s, `✅ Send received from ${handle}.ai. Now publish the proof text, then send /done.`);
    await this.tryProof(s);
  }

  /** Re-check account proofs for sessions that already have their Ping. */
  async tryPendingProofs(): Promise<void> {
    this.store.expireOld(this.now());
    for (const s of this.store.sessionsWithStatus("waiting_proof")) await this.tryProof(s);
  }

  async tryProof(s: Session): Promise<boolean> {
    if (s.status !== "waiting_proof") return false;
    const ok = await this.proofs.check(s.platform, s.accountId, proofText(s.handle));
    if (ok) await this.link(s);
    return ok;
  }

  private async link(s: Session): Promise<void> {
    const key = linkKey(s.platform, s.accountId);
    this.store.updateSession(s.id, { status: "linking" });
    try {
      const linkTx = await this.chain.setLink(s.holder, key, s.pingTx!);
      if (s.platform === "telegram" && s.accountLabel.startsWith("@")) {
        this.store.releaseTelegramLabel(s.accountLabel, key, OLD_USERNAME);
      }
      this.store.upsertLink({
        linkKey: key,
        handle: s.handle,
        holder: s.holder,
        platform: s.platform,
        accountId: s.accountId,
        accountLabel: s.accountLabel,
        pingTx: s.pingTx!,
        linkTx,
        linkedAt: this.now(),
      });
      this.store.updateSession(s.id, { status: "done", linkTx });
      await this.say(s,
        `✅ ${labelOf(s.platform, s.accountLabel)} is now verified for ${s.handle}.ai.\n\n` +
        `Your public profile: ${profileUrl(s.handle)}\n` +
        `Share it so people can check you're the real ${s.handle}.ai. Link more accounts: /verify`);
    } catch (e) {
      this.store.updateSession(s.id, { status: "failed", error: (e as Error).message });
      await this.say(s, `Something went wrong writing your link. Please try /verify again in a few minutes.`);
      throw e;
    }
  }

  /** The name's owner proved control with a Ping: remove that account's link. */
  private async unlinkBySession(s: Session): Promise<void> {
    const key = linkKey(s.platform, s.accountId);
    try {
      const tx = await this.removeKey(key);
      this.store.updateSession(s.id, { status: "done", linkTx: tx });
      await this.say(s, `✅ ${labelOf(s.platform, s.accountLabel)} is no longer linked to ${s.handle}.ai.`);
    } catch (e) {
      this.store.updateSession(s.id, { status: "failed", error: (e as Error).message });
      await this.say(s, `Something went wrong removing the link. Please try again in a few minutes.`);
      throw e;
    }
  }

  /**
   * The linked Telegram account itself asks to be unlinked (messaging the bot proves it's them).
   * Returns the name it was linked to, or null if it wasn't linked.
   */
  async unlinkTelegramSelf(telegramId: string): Promise<string | null> {
    const key = linkKey("telegram", normalizeAccount("telegram", telegramId));
    const link = this.store.linkByKey(key);
    if (!link) return null;
    await this.removeKey(key);
    return link.handle;
  }

  private async removeKey(key: Hex): Promise<Hex> {
    const tx = await this.chain.removeLink(key);
    this.store.deleteLink(key);
    return tx;
  }

  private async say(s: Session, text: string) {
    if (s.chatId) await this.opts.notify(s.chatId, text).catch(() => {});
  }

  /** Tell the owner of a name (via their verified Telegram) about something on-chain. */
  private async notifyHandle(handle: string, text: string) {
    for (const l of this.store.linksOfHandle(handle)) {
      if (l.platform === "telegram") await this.opts.notify(l.accountId, text).catch(() => {});
    }
  }

  // ---------- lookalike alarm ----------

  /** New Agent ID claims: alert verified projects when a lookalike of their name appears. */
  async handleClaims(claims: { handle: string; block: bigint }[]): Promise<void> {
    if (!claims.length) return;
    const protectedNames = this.store.protectedNames();
    if (!protectedNames.length) return;
    for (const c of claims) {
      const target = findImitated(c.handle, protectedNames);
      if (!target) continue;
      if (!this.store.recordLookalike(c.handle, target, c.block, this.now())) continue;
      this.log(`lookalike: ${c.handle}.ai imitates ${target}.ai`);
      await this.notifyHandle(target,
        `⚠️ A new Agent ID was just claimed that looks like yours: ${c.handle}.ai\n` +
        `It is NOT ${target}.ai. If it contacts your community as you, it's a fake. ` +
        `Anyone who checks it on legitname sees this warning.`);
    }
  }

  stats() {
    return this.store.stats();
  }

  activity() {
    return this.store.activity(12);
  }

  // ---------- checks ----------

  async check(raw: string): Promise<CheckResult> {
    const q = raw.trim();
    const parsed = parseQuery(q);
    if (!parsed) return { status: "bad_query", query: q };

    if (parsed.kind === "name") return this.profile(parsed.handle, q);

    let link: Link | undefined;
    let byUsername = false;
    if (parsed.kind === "telegramId") {
      link = this.store.linkByKey(linkKey("telegram", parsed.id));
    } else if (parsed.kind === "label") {
      for (const p of parsed.platforms) {
        if (p === "telegram") {
          link = this.store.linkByLabel("telegram", parsed.label);
          byUsername = !!link;
        }
        else {
          try { link = this.store.linkByKey(linkKey(p, normalizeAccount(p, parsed.label))); } catch { /* invalid for p */ }
        }
        if (link) break;
      }
    }
    if (!link) {
      return { status: "not_linked", query: q };
    }
    const prof = await this.profile(link.handle, q);
    const matched: NonNullable<CheckResult["matched"]> = this.linkView(link);
    if (byUsername) {
      matched.byUsername = true;
      matched.labelSeenDays = Math.max(0, Math.floor((this.now() - (link.labelSeenAt ?? link.linkedAt)) / DAY));
    }
    return { ...prof, status: "verified", matched };
  }

  /**
   * Called for every Telegram user the bot sees (a message, or the author of a replied-to message).
   * Telegram ids never change, usernames do. So: if this id is linked, show its current username;
   * and if another link still shows this username, that one is out of date and loses it.
   */
  noteTelegramUser(id: string | number, username: string | undefined): void {
    let key: `0x${string}`;
    try { key = linkKey("telegram", normalizeAccount("telegram", String(id))); } catch { return; }
    const current = username ? `@${username}` : null;
    if (current) {
      const n = this.store.releaseTelegramLabel(current, key, OLD_USERNAME);
      if (n) this.log(`telegram username ${current} moved to another account; released from ${n} old link(s)`);
    }
    const link = this.store.linkByKey(key);
    if (!link) return;
    const label = current ?? OLD_USERNAME;
    const now = this.now();
    // write only when something changed, or at most hourly to keep "last seen" fresh
    if (label !== link.accountLabel || now - (link.labelSeenAt ?? link.linkedAt) > 3600) {
      this.store.refreshLabel(key, label, now);
    }
  }

  private linkView(l: Link) {
    return { platform: l.platform, label: l.accountLabel, linkedAt: l.linkedAt, fresh: this.now() - l.linkedAt < DAY };
  }

  async profile(handleRaw: string, query: string): Promise<CheckResult> {
    const handle = normalizeHandle(handleRaw);
    if (!handle) return { status: "bad_query", query };
    const holder = await this.chain.ownerOfHandle(handle);
    const lookalikeOf = findImitated(handle, this.store.protectedNames());
    if (isZero(holder)) return { status: "no_such_name", query, handle, lookalikeOf };
    const links = this.store.linksOfHandle(handle).map((l) => this.linkView(l));
    const p = this.store.panicOf(handle);
    const now = this.now();
    const panicked = p?.since != null && (p.clearAt == null || now < p.clearAt);
    return {
      status: links.length ? "verified" : "not_linked",
      query,
      handle,
      links,
      panic: panicked ? { since: p!.since!, clearAt: p!.clearAt } : null,
      idAgeDays: await this.idAgeDays(handle),
      lookalikeOf,
    };
  }

  private async idAgeDays(handle: string): Promise<number | null> {
    if (!this.opts.claimTime) return null;
    if (!this.claimTimeCache.has(handle)) this.claimTimeCache.set(handle, await this.opts.claimTime(handle).catch(() => null));
    const t = this.claimTimeCache.get(handle);
    return t == null ? null : Math.floor((this.now() - t) / DAY);
  }
}

/** How a link reads in bot messages. Written so Telegram makes each one tappable (like the website). */
export function labelOf(p: Platform, label: string): string {
  switch (p) {
    case "github": return `GitHub github.com/${label.replace(/^@/, "")}`;
    case "x": return `X x.com/${label.replace(/^@/, "")}`;
    case "web": return `Website https://${label}`;
    case "tgbot": return `Telegram bot ${label}`;
    default: return `Telegram ${label}`;
  }
}

/** Public profile page on the website. */
export const profileUrl = (handle: string) => `https://legitname.xyz/${handle}.ai`;

type Query =
  | { kind: "name"; handle: string }
  | { kind: "telegramId"; id: string }
  | { kind: "label"; label: string; platforms: Platform[] };

/** "tg:123", "@bob", "t.me/bob", "x.com/bob", "github.com/bob", "bob.com", "bob.ai", "bob". */
export function parseQuery(q: string): Query | null {
  const s = q.trim().toLowerCase().replace(/^https?:\/\//, "").replace(/^www\./, "");
  if (!s) return null;
  if (/^[a-z0-9]{3,20}\.ai$/.test(s)) return { kind: "name", handle: s.slice(0, -3) };
  const tg = s.match(/^tg:(\d{1,20})$/);
  if (tg) return { kind: "telegramId", id: tg[1]! };
  let m = s.match(/^(?:t\.me|telegram\.me)\/([a-z0-9_]{3,32})/);
  if (m) return { kind: "label", label: `@${m[1]}`, platforms: m[1]!.endsWith("bot") ? ["tgbot", "telegram"] : ["telegram"] };
  m = s.match(/^(?:x\.com|twitter\.com)\/([a-z0-9_]{1,15})/);
  if (m) return { kind: "label", label: m[1]!, platforms: ["x"] };
  m = s.match(/^github\.com\/([a-z0-9-]{1,39})/);
  if (m) return { kind: "label", label: m[1]!, platforms: ["github"] };
  m = s.match(/^@([a-z0-9_]{3,32})$/);
  if (m) return { kind: "label", label: `@${m[1]}`, platforms: m[1]!.endsWith("bot") ? ["tgbot", "telegram"] : ["telegram"] };
  if (/^([a-z0-9-]{1,63}\.)+[a-z]{2,63}(\/.*)?$/.test(s)) return { kind: "label", label: s.split("/")[0]!, platforms: ["web"] };
  if (/^[a-z0-9]{3,20}$/.test(s)) return { kind: "name", handle: s };
  return null;
}
