import { describe, it, expect, beforeEach } from "vitest";
import { keccak256, toBytes, type Address, type Hex } from "viem";
import { allocateCode, formatBnb, MICRO, PANIC_CODE, CLEAR_CODE } from "../src/codes.js";
import { linkKey, normalizeAccount, normalizeHandle } from "../src/links.js";
import { openDb, Store } from "../src/db.js";
import { Legitname, parseQuery } from "../src/service.js";
import { fmtCheck } from "../src/bot.js";
import type { Chain, RegistryEvent } from "../src/chain.js";
import type { Proofs } from "../src/proofs.js";

const BOB = "0x00000000000000000000000000000000000000b0" as Address;
const EVE = "0x00000000000000000000000000000000000000e0" as Address;
const ZERO = "0x0000000000000000000000000000000000000000" as Address;

class FakeChain implements Chain {
  owners: Record<string, Address> = { bob: BOB, eve: EVE };
  links: { holder: Address; key: Hex; proof: Hex }[] = [];
  failNext = false;
  async ownerOfHandle(h: string) { return this.owners[h] ?? ZERO; }
  async latestBlock() { return 100n; }
  async blockTime() { return 1_000; }
  async registryEvents(): Promise<RegistryEvent[]> { return []; }
  async setLink(holder: Address, key: Hex, proof: Hex) {
    if (this.failNext) { this.failNext = false; throw new Error("rpc down"); }
    this.links.push({ holder, key, proof });
    return ("0x" + "11".repeat(32)) as Hex;
  }
  async removeLink(_k: Hex) { return ("0x" + "22".repeat(32)) as Hex; }
  async agentIdClaims() { return []; }
}

let n = 0;
const tx = () => ("0x" + (++n).toString(16).padStart(64, "0")) as Hex;
const ping = (holder: Address, handle: string, amount: bigint): RegistryEvent => ({ kind: "Ping", holder, handle, amount, tx: tx(), logIndex: 0, block: 1n });

describe("codes", () => {
  it("never hands out reserved or used codes, stays in range", () => {
    const used = new Set<bigint>();
    for (let i = 0; i < 898; i++) used.add(allocateCode(used));
    expect(used.has(PANIC_CODE)).toBe(false);
    expect(used.has(CLEAR_CODE)).toBe(false);
    for (const c of used) { expect(c >= 100n * MICRO && c <= 999n * MICRO).toBe(true); }
    expect(() => allocateCode(used)).toThrow();
  });
  it("formats", () => {
    expect(formatBnb(137n * MICRO)).toBe("0.000137");
    expect(formatBnb(10n ** 18n)).toBe("1");
  });
});

describe("links", () => {
  it("matches the contract's key format", () => {
    expect(linkKey("telegram", "111")).toBe(keccak256(toBytes("telegram:111")));
  });
  it("normalizes", () => {
    expect(normalizeAccount("github", "https://github.com/Bob-Dev/")).toBe("bob-dev");
    expect(normalizeAccount("web", "https://www.Bob.com/path")).toBe("bob.com");
    expect(normalizeAccount("x", "@Bob_1")).toBe("bob_1");
    expect(() => normalizeAccount("telegram", "@bob")).toThrow();
    expect(normalizeHandle("Bob.ai")).toBe("bob");
    expect(normalizeHandle("ab")).toBeNull();
  });
  it("parses queries", () => {
    expect(parseQuery("bob.ai")).toEqual({ kind: "name", handle: "bob" });
    expect(parseQuery("@Bob")).toMatchObject({ kind: "label", label: "@bob", platforms: ["telegram"] });
    expect(parseQuery("https://t.me/bob")).toMatchObject({ label: "@bob", platforms: ["telegram"] });
    expect(parseQuery("github.com/bob-dev")).toMatchObject({ label: "bob-dev", platforms: ["github"] });
    expect(parseQuery("bob.com")).toMatchObject({ label: "bob.com", platforms: ["web"] });
    expect(parseQuery("tg:42")).toEqual({ kind: "telegramId", id: "42" });
    expect(parseQuery("!!")).toBeNull();
  });
});

describe("verification flow", () => {
  let store: Store, chain: FakeChain, svc: Legitname, sent: [string, string][], now: number, proofOk: boolean;
  beforeEach(() => {
    store = new Store(openDb(":memory:"));
    chain = new FakeChain();
    sent = [];
    now = 10_000;
    proofOk = false;
    const proofs: Proofs = { check: async () => proofOk };
    svc = new Legitname(store, chain, proofs, {
      sessionMinutes: 30,
      notify: async (c, t) => { sent.push([c, t]); },
      now: () => now,
      claimTime: async () => now - 5 * 86_400,
    });
  });

  const startTg = (handle = "bob", tgId = "111") =>
    svc.startSession({ handle, platform: "telegram", accountRaw: tgId, accountLabel: "@bob", chatId: tgId });

  it("telegram: ping with the right code from the right wallet links the account", async () => {
    const r = await startTg();
    expect(r.ok).toBe(true);
    await svc.handleEvents([ping(BOB, "bob", r.session!.codeWei)]);
    expect(chain.links).toHaveLength(1);
    expect(chain.links[0]!.key).toBe(linkKey("telegram", "111"));
    expect(chain.links[0]!.holder).toBe(BOB);
    expect(sent.at(-1)![1]).toContain("verified for bob.ai");
    const c = await svc.check("@bob");
    expect(c.status).toBe("verified");
    expect(c.handle).toBe("bob");
    expect(c.matched?.fresh).toBe(true);
    expect(c.idAgeDays).toBe(5);
  });

  it("rejects unclaimed names", async () => {
    const r = await startTg("nobody");
    expect(r.ok).toBe(false);
  });

  it("ignores the right code from the WRONG wallet (scammer can't claim bob's code)", async () => {
    const r = await startTg();
    await svc.handleEvents([ping(EVE, "eve", r.session!.codeWei)]);
    expect(chain.links).toHaveLength(0);
    // bob can still complete it
    await svc.handleEvents([ping(BOB, "bob", r.session!.codeWei)]);
    expect(chain.links).toHaveLength(1);
  });

  it("ignores a wrong amount and an expired session", async () => {
    const r = await startTg();
    await svc.handleEvents([ping(BOB, "bob", r.session!.codeWei + MICRO)]);
    expect(chain.links).toHaveLength(0);
    now += 31 * 60;
    await svc.handleEvents([ping(BOB, "bob", r.session!.codeWei)]);
    expect(chain.links).toHaveLength(0);
  });

  it("the same event is processed once", async () => {
    const r = await startTg();
    const ev = ping(BOB, "bob", r.session!.codeWei);
    await svc.handleEvents([ev, ev]);
    await svc.handleEvents([ev]);
    expect(chain.links).toHaveLength(1);
  });

  it("a new /verify cancels the old code for the same account", async () => {
    const a = await startTg();
    const b = await startTg();
    await svc.handleEvents([ping(BOB, "bob", a.session!.codeWei)]);
    expect(chain.links).toHaveLength(0);
    await svc.handleEvents([ping(BOB, "bob", b.session!.codeWei)]);
    expect(chain.links).toHaveLength(1);
  });

  it("an account already linked to the same name gets 'already linked', no new code", async () => {
    const a = await startTg();
    await svc.handleEvents([ping(BOB, "bob", a.session!.codeWei)]);
    const again = await startTg();
    expect(again.ok).toBe(false);
    expect(again.already).toBe(true);
    expect(again.error).toContain("Already linked");
    expect(again.session).toBeUndefined();
    // moving the account to a different name is still allowed
    const move = await startTg("eve");
    expect(move.ok).toBe(true);
  });

  it("github: needs both the ping and the published proof", async () => {
    const r = await svc.startSession({ handle: "bob", platform: "github", accountRaw: "bob-dev", accountLabel: "bob-dev", chatId: "111" });
    expect(r.proof).toBe("legitname-verify=bob.ai");
    await svc.handleEvents([ping(BOB, "bob", r.session!.codeWei)]);
    expect(chain.links).toHaveLength(0);
    proofOk = true;
    await svc.tryPendingProofs();
    expect(chain.links).toHaveLength(1);
    expect((await svc.check("github.com/bob-dev")).status).toBe("verified");
  });

  it("a failed chain write marks the session failed and tells the user", async () => {
    const r = await startTg();
    chain.failNext = true;
    await svc.handleEvents([ping(BOB, "bob", r.session!.codeWei)]);
    expect(store.getSession(r.session!.id)!.status).toBe("failed");
    expect(sent.at(-1)![1]).toContain("went wrong");
  });

  it("panic + clear request: state, notifications, check output", async () => {
    const r = await startTg();
    await svc.handleEvents([ping(BOB, "bob", r.session!.codeWei)]);
    await svc.handleEvents([{ kind: "PanicSet", holder: BOB, handle: "bob", tx: tx(), logIndex: 0, block: 2n }]);
    let c = await svc.check("bob.ai");
    expect(c.panic).not.toBeNull();
    expect(fmtCheck(c)).toContain("COMPROMISED");
    expect(sent.at(-1)![0]).toBe("111");
    expect(sent.at(-1)![1]).toContain("panic flag is now ON");

    await svc.handleEvents([{ kind: "PanicClearRequested", holder: BOB, handle: "bob", clearAt: BigInt(now + 72 * 3600), tx: tx(), logIndex: 0, block: 3n }]);
    expect(sent.at(-1)![1]).toContain("CLEAR");
    c = await svc.check("bob.ai");
    expect(c.panic).not.toBeNull();
    now += 72 * 3600;
    c = await svc.check("bob.ai");
    expect(c.panic).toBeNull();
  });

  it("unknown account → not linked; holder removal is mirrored", async () => {
    expect((await svc.check("@stranger")).status).toBe("not_linked");
    expect(fmtCheck(await svc.check("@stranger"))).toContain("NOT linked");
    const r = await startTg();
    await svc.handleEvents([ping(BOB, "bob", r.session!.codeWei)]);
    await svc.handleEvents([{ kind: "LinkRemoved", holder: BOB, linkKey: linkKey("telegram", "111"), byHolder: true, tx: tx(), logIndex: 0, block: 4n }]);
    expect((await svc.check("@bob")).status).toBe("not_linked");
  });

  it("check by numeric telegram id (reply-to) beats a copied username", async () => {
    const r = await startTg();
    await svc.handleEvents([ping(BOB, "bob", r.session!.codeWei)]);
    expect((await svc.check("tg:111")).status).toBe("verified");
    expect((await svc.check("tg:999")).status).toBe("not_linked"); // a fake with the same display name
  });

  describe("Telegram username changes", () => {
    const linkBob = async () => {
      const r = await startTg();
      await svc.handleEvents([ping(BOB, "bob", r.session!.codeWei)]);
    };

    it("a rename keeps the link and shows the new username", async () => {
      await linkBob();
      svc.noteTelegramUser(111, "bob_new");
      const c = await svc.check("@bob_new");
      expect(c.status).toBe("verified");
      expect(c.matched?.label).toBe("@bob_new");
      expect(c.matched?.byUsername).toBe(true);
      expect((await svc.check("@bob")).status).toBe("not_linked"); // old name no longer points to bob
      expect((await svc.check("tg:111")).status).toBe("verified"); // numeric id unchanged
      expect((await svc.profile("bob", "bob.ai")).links![0]!.label).toBe("@bob_new");
    });

    it("ATTACK: a scammer who grabs the old username is NOT shown as verified", async () => {
      await linkBob();
      // bob renamed somewhere else (bot never saw it); scammer 999 takes "@bob" and talks to the bot
      svc.noteTelegramUser(999, "bob");
      expect((await svc.check("@bob")).status).toBe("not_linked");
      expect((await svc.check("tg:999")).status).toBe("not_linked");
      const prof = await svc.profile("bob", "bob.ai");
      expect(prof.links![0]!.label).toBe("(username changed)"); // no clickable stale @bob
      expect((await svc.check("tg:111")).status).toBe("verified"); // real bob still verified by id
    });

    it("removing the username entirely also frees the old one", async () => {
      await linkBob();
      svc.noteTelegramUser(111, undefined);
      expect((await svc.check("@bob")).status).toBe("not_linked");
      expect((await svc.check("tg:111")).status).toBe("verified");
    });

    it("a new link for a username frees it from an older link that still showed it", async () => {
      await linkBob(); // 111 = @bob, linked to bob.ai
      const r = await svc.startSession({ handle: "eve", platform: "telegram", accountRaw: "222", accountLabel: "@bob", chatId: "222" });
      await svc.handleEvents([ping(EVE, "eve", r.session!.codeWei)]);
      const c = await svc.check("@bob");
      expect(c.handle).toBe("eve"); // only the newest owner of the username
      expect((await svc.profile("bob", "bob.ai")).links![0]!.label).toBe("(username changed)");
    });

    it("username checks carry a tip, and warn when the username wasn't seen for a week", async () => {
      await linkBob();
      let c = await svc.check("@bob");
      expect(fmtCheck(c)).toContain("Usernames can change hands");
      expect(fmtCheck(c)).not.toContain("last saw");
      now += 8 * 86_400;
      c = await svc.check("@bob");
      expect(c.matched?.labelSeenDays).toBe(8);
      expect(fmtCheck(c)).toContain("last saw this account use that username 8 days ago");
      svc.noteTelegramUser(111, "bob"); // bob is active again
      expect((await svc.check("@bob")).matched?.labelSeenDays).toBe(0);
      expect(fmtCheck(await svc.check("tg:111"))).not.toContain("Usernames can change hands"); // id check = sure
    });

    it("users who aren't linked change nothing", async () => {
      svc.noteTelegramUser(555, "someone");
      expect((await svc.check("@someone")).status).toBe("not_linked");
    });
  });
});

describe("unlink", () => {
  let store: Store, chain: FakeChain & { removed: Hex[] }, svc: Legitname, sent: string[], now: number;
  beforeEach(async () => {
    store = new Store(openDb(":memory:"));
    const c = new FakeChain() as FakeChain & { removed: Hex[] };
    c.removed = [];
    c.removeLink = async (k: Hex) => { c.removed.push(k); return ("0x" + "33".repeat(32)) as Hex; };
    chain = c;
    sent = [];
    now = 10_000;
    svc = new Legitname(store, chain, { check: async () => true }, { sessionMinutes: 30, notify: async (_c, t) => { sent.push(t); }, now: () => now });
    // a scammer's Telegram (777) got linked to bob.ai
    const r = await svc.startSession({ handle: "bob", platform: "telegram", accountRaw: "777", accountLabel: "@scammer", chatId: "777" });
    await svc.handleEvents([ping(BOB, "bob", r.session!.codeWei)]);
  });

  it("owner removes a Telegram link by @username with a Ping from the name's wallet", async () => {
    const r = await svc.startSession({ handle: "bob", platform: "telegram", accountRaw: "@scammer", accountLabel: "@scammer", chatId: "111", action: "unlink" });
    expect(r.ok).toBe(true);
    expect(r.proof).toBeUndefined();
    await svc.handleEvents([ping(EVE, "eve", r.session!.codeWei)]); // wrong wallet: ignored
    expect(chain.removed).toHaveLength(0);
    await svc.handleEvents([ping(BOB, "bob", r.session!.codeWei)]);
    expect(chain.removed).toEqual([linkKey("telegram", "777")]);
    expect((await svc.check("tg:777")).status).toBe("not_linked");
    expect(sent.at(-1)).toContain("no longer linked");
  });

  it("can't start an unlink for an account linked to a different name", async () => {
    const r = await svc.startSession({ handle: "eve", platform: "telegram", accountRaw: "@scammer", accountLabel: "@scammer", chatId: "1", action: "unlink" });
    expect(r.ok).toBe(false);
  });

  it("the linked Telegram account can remove itself", async () => {
    expect(await svc.unlinkTelegramSelf("777")).toBe("bob");
    expect(chain.removed).toEqual([linkKey("telegram", "777")]);
    expect(await svc.unlinkTelegramSelf("777")).toBeNull();
  });
});

describe("lookalike alarm", () => {
  let store: Store, chain: FakeChain, svc: Legitname, sent: [string, string][];
  beforeEach(async () => {
    store = new Store(openDb(":memory:"));
    chain = new FakeChain();
    chain.owners.legitname = "0x00000000000000000000000000000000000000aa" as Address;
    chain.owners.iegitname = EVE;
    sent = [];
    let proof = false;
    svc = new Legitname(store, chain, { check: async () => proof }, { sessionMinutes: 30, notify: async (c, t) => { sent.push([c, t]); }, now: () => 10_000 });
    // legitname.ai verifies Telegram (chat 500) and a website -> becomes protected
    const t = await svc.startSession({ handle: "legitname", platform: "telegram", accountRaw: "500", accountLabel: "@legit", chatId: "500" });
    await svc.handleEvents([ping(chain.owners.legitname!, "legitname", t.session!.codeWei)]);
    const w = await svc.startSession({ handle: "legitname", platform: "web", accountRaw: "legitname.app", accountLabel: "legitname.app", chatId: "500" });
    await svc.handleEvents([ping(chain.owners.legitname!, "legitname", w.session!.codeWei)]);
    proof = true;
    await svc.tryPendingProofs();
  });

  it("alerts the verified owner once when a lookalike is claimed", async () => {
    await svc.handleClaims([{ handle: "iegitname", block: 5n }, { handle: "someoneelse", block: 5n }]);
    await svc.handleClaims([{ handle: "iegitname", block: 5n }]); // no duplicate alert
    const alerts = sent.filter(([, t]) => t.includes("looks like yours"));
    expect(alerts).toHaveLength(1);
    expect(alerts[0]![0]).toBe("500");
    expect(alerts[0]![1]).toContain("iegitname.ai");
  });

  it("checks of a lookalike name say which verified name it imitates", async () => {
    const r = await svc.check("iegitname.ai");
    expect(r.lookalikeOf).toBe("legitname");
    expect(fmtCheck(r)).toContain("NOT legitname.ai");
    expect((await svc.check("legitname.ai")).lookalikeOf).toBeNull();
  });

  it("names without a verified website are not protected (avoids noise for common names)", async () => {
    expect(store.protectedNames()).toEqual(["legitname"]);
  });
});

describe("user counter", () => {
  it("counts unique holders who sent a tx (ping or panic), not verifier writes", async () => {
    const store = new Store(openDb(":memory:"));
    const chain = new FakeChain();
    const svc = new Legitname(store, chain, { check: async () => false }, { sessionMinutes: 30, notify: async () => {}, now: () => 10_000 });
    const r = await svc.startSession({ handle: "bob", platform: "telegram", accountRaw: "1", accountLabel: "@b", chatId: "1" });
    await svc.handleEvents([ping(BOB, "bob", r.session!.codeWei)]); // bob: user 1 (+ a verifier link write)
    await svc.handleEvents([ping(BOB, "bob", 123n * MICRO)]); // bob again: still 1
    await svc.handleEvents([{ kind: "PanicSet", holder: EVE, handle: "eve", tx: tx(), logIndex: 0, block: 9n }]); // eve: 2
    await svc.handleEvents([{ kind: "LinkSet", holder: BOB, linkKey: linkKey("telegram", "1"), tx: tx(), logIndex: 0, block: 9n }]);
    expect(svc.stats()).toEqual({ holders: 2, links: 1, projects: 0 });
  });
});

describe("activity feed", () => {
  it("lists recent events without names or addresses", async () => {
    const store = new Store(openDb(":memory:"));
    const chain = new FakeChain();
    const svc = new Legitname(store, chain, { check: async () => false }, { sessionMinutes: 30, notify: async () => {}, now: () => 10_000 });
    const r = await svc.startSession({ handle: "bob", platform: "telegram", accountRaw: "1", accountLabel: "@bob", chatId: "1" });
    await svc.handleEvents([ping(BOB, "bob", r.session!.codeWei)]);
    await svc.handleEvents([{ kind: "PanicSet", holder: BOB, handle: "bob", tx: tx(), logIndex: 0, block: 9n }]);
    const a = svc.activity();
    expect(a.map((x) => x.kind).sort()).toEqual(["panic", "verified"]);
    const json = JSON.stringify(a);
    expect(json).not.toContain("bob");
    expect(json.toLowerCase()).not.toContain("0x");
  });
});

describe("bot faces", async () => {
  const { moodOf } = await import("../src/bot.js");
  it("matches the website's verdict colours", () => {
    expect(moodOf({ status: "verified", query: "q", handle: "bob", panic: null })).toBe("happy");
    expect(moodOf({ status: "verified", query: "q", handle: "bob", panic: { since: 1, clearAt: null } })).toBe("alarmed");
    expect(moodOf({ status: "not_linked", query: "q", handle: "b0b", lookalikeOf: "bob" })).toBe("suspicious");
    expect(moodOf({ status: "not_linked", query: "@x" })).toBe("alarmed");
    expect(moodOf({ status: "not_linked", query: "bob.ai", handle: "bob" })).toBe("normal");
    expect(moodOf({ status: "no_such_name", query: "zz.ai", handle: "zz" })).toBe("alarmed");
    expect(moodOf({ status: "bad_query", query: "!!" })).toBeNull();
  });
});

describe("X and Telegram bot proofs", async () => {
  const { bioHasProof, tmeAboutHasProof } = await import("../src/proofs.js");
  const proof = "legitname-verify=bob.ai";
  it("X: bio must contain the proof and belong to that handle", () => {
    expect(bioHasProof({ user: { screen_name: "BobAgent", description: `AI agent. ${proof}` } }, "bobagent", proof)).toBe(true);
    expect(bioHasProof({ user: { screen_name: "Imposter", description: proof } }, "bobagent", proof)).toBe(false);
    // X auto-links "bob.ai" in bios; the API returns it with a scheme
    expect(bioHasProof({ user: { screen_name: "BobAgent", description: `dev\nlegitname-verify=http://bob.ai` } }, "bobagent", proof)).toBe(true);
    expect(bioHasProof({ user: { screen_name: "BobAgent", description: `legitname-verify=https://bob.ai` } }, "bobagent", proof)).toBe(true);
    expect(bioHasProof({ user: { screen_name: "BobAgent", description: `legitname-verify=http://notbob.ai` } }, "bobagent", proof)).toBe(false);
    expect(bioHasProof({ user: { screen_name: "bobagent", description: "no proof" } }, "bobagent", proof)).toBe(false);
    expect(bioHasProof({ code: 404 }, "bobagent", proof)).toBe(false);
  });
  it("Telegram bot: About text must contain the proof, and the page must be that bot", () => {
    const page = (about: string, name = "bob_agent_bot", button = "Start Bot") =>
      `<meta property="og:description" content="${about}"><a class="tgme_action_button_new shine" href="tg://resolve?domain=${name}">${button}</a>`;
    expect(tmeAboutHasProof(page(`Hi &amp; welcome ${proof}`), "bob_agent_bot", proof)).toBe(true);
    expect(tmeAboutHasProof(page(proof, "bob_agent_bot", "Send Message"), "bob_agent_bot", proof)).toBe(false); // a person, not a bot
    expect(tmeAboutHasProof(page(proof, "other_bot"), "bob_agent_bot", proof)).toBe(false);
    expect(tmeAboutHasProof(page("no proof"), "bob_agent_bot", proof)).toBe(false);
  });
  it("normalizes bot usernames and routes @..._bot checks to bots", async () => {
    const { normalizeAccount } = await import("../src/links.js");
    const { parseQuery } = await import("../src/service.js");
    expect(normalizeAccount("tgbot", "https://t.me/Bob_Agent_Bot")).toBe("bob_agent_bot");
    expect(() => normalizeAccount("tgbot", "@bobagent")).toThrow();
    expect(parseQuery("@bob_agent_bot")).toMatchObject({ platforms: ["tgbot", "telegram"] });
  });
});

describe("proof matching", async () => {
  const { hasProof } = await import("../src/proofs.js");
  it("matches the exact handle only", () => {
    const p = "legitname-verify=bob.ai";
    expect(hasProof("AI agent. legitname-verify=bob.ai", p)).toBe(true);
    expect(hasProof("legitname-verify=bob.ai:old123", p)).toBe(true); // older format still counts
    expect(hasProof("legitname-verify=bob.aix", p)).toBe(false);
    expect(hasProof("xlegitname-verify=bob.ai", p)).toBe(false);
    expect(hasProof("legitname-verify=notbob.ai", p)).toBe(false);
    expect(hasProof("nothing here", p)).toBe(false);
  });
});
