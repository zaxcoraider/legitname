// Telegram bot: /verify, /check, /panic, /done, /help.
import { Bot, InlineKeyboard, InputFile, type Context } from "grammy";
import { resolve } from "node:path";
import type { Address } from "viem";
import { formatBnb, PANIC_CODE, CLEAR_CODE } from "./codes.js";
import { normalizeHandle, normalizeAccount, isPlatform, type Platform } from "./links.js";
import { labelOf, profileUrl, type CheckResult, type Legitname } from "./service.js";

export const HELP = `legitname: is this really bob.ai?

/verify — pick what to link (buttons)
/verify yourname — link THIS Telegram account to yourname.ai
  (yourname = your Agent ID without .ai, e.g. bob for bob.ai)
/verify yourname github <user> — link a GitHub account
/verify yourname web <domain> — link a website
/verify yourname x <handle> — link an X account (proof goes in the bio)
/verify yourname bot <@yourbot> — link a Telegram bot (proof goes in its About text)
/check @user | link | name.ai — is it verified?
/start — what this bot does
/unlink — see your links and remove one (asks first)
/unlink yourname telegram @user (or github / web / x / bot) — owner removes a link
/panic — how to flag your name as compromised
Reply to someone's message with /check to check them.`;

const esc = (t: string) => t.replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;");

export function fmtCheck(r: CheckResult): string {
  if (r.status === "bad_query") return "I couldn't read that. Try /check @user, a link, or name.ai";
  const lines: string[] = [];
  if (r.lookalikeOf) {
    lines.push(`⚠️ LOOKALIKE: ${r.handle}.ai is NOT ${r.lookalikeOf}.ai. It looks similar to a verified project name.`);
  }
  if (r.status === "no_such_name") return [...lines, `❌ ${r.handle}.ai is not a claimed Agent ID.`].join("\n");
  if (r.panic) {
    lines.push(`🚨 ${r.handle}.ai says its wallet/agent may be COMPROMISED. Don't send money or trust its messages.`);
  }
  if (r.status === "not_linked") {
    if (!r.handle) return `❌ ${r.query} is NOT linked to any Agent ID on legitname.\nBe careful if it claims to be official.`;
    lines.push(`${r.handle}.ai has no verified accounts yet.`);
  } else {
    if (r.matched) {
      lines.push(`✅ ${labelOf(r.matched.platform, r.matched.label)} belongs to ${r.handle}.ai`);
      if (r.matched.fresh) lines.push(`⚠️ Linked less than 24 hours ago.`);
      if (r.matched.byUsername) {
        if ((r.matched.labelSeenDays ?? 0) >= 7) {
          lines.push(`⚠️ We last saw this account use that username ${r.matched.labelSeenDays} days ago.`);
        }
        lines.push(`ℹ️ Usernames can change hands. For a sure check, reply to their message with /check.`);
      }
    } else lines.push(`✅ ${r.handle}.ai`);
    const others = (r.links ?? [])
      .filter((l) => !(r.matched && l.platform === r.matched.platform && l.label === r.matched.label))
      .map((l) => labelOf(l.platform, l.label));
    if (others.length) {
      lines.push(`${r.panic ? "Linked before the warning" : r.matched ? "Also verified" : "Verified"}:`);
      for (const o of others) lines.push(`• ${o}`);
    }
  }
  if (r.idAgeDays != null) lines.push(`Agent ID age: ${r.idAgeDays} days`);
  if (r.handle) lines.push(`Full profile: ${profileUrl(r.handle)}`);
  lines.push(`"Verified" means these accounts belong to this name. It is not a safety guarantee.`);
  return lines.join("\n");
}

export type Mood = "normal" | "happy" | "suspicious" | "alarmed";

/** Scout's face for a result (same rules as the website). null = text only. */
export function moodOf(r: CheckResult): Mood | null {
  if (r.status === "bad_query") return null;
  if (r.panic) return "alarmed";
  if (r.lookalikeOf) return "suspicious";
  if (r.status === "verified") return "happy";
  if (r.status === "not_linked" && r.handle) return "normal";
  return "alarmed"; // not linked to any name, or no such name
}

const FACES = resolve(import.meta.dirname, "../assets");

export function makeBot(p: {
  token: string;
  service: Legitname;
  registry: Address;
  sessionMinutes: number;
}): Bot {
  const bot = new Bot(p.token);
  // Telegram returns a file_id after the first upload; reuse it so each face is uploaded once.
  const faceIds = new Map<Mood, string>();
  const replyCheck = async (ctx: Context, r: CheckResult) => {
    const text = fmtCheck(r);
    const mood = moodOf(r);
    if (!mood) return ctx.reply(text);
    try {
      const msg = await ctx.replyWithPhoto(faceIds.get(mood) ?? new InputFile(`${FACES}/scout-${mood}.png`), { caption: text });
      const id = msg.photo?.at(-1)?.file_id;
      if (id) faceIds.set(mood, id);
      return msg;
    } catch {
      return ctx.reply(text); // never lose the answer because of the picture
    }
  };
  const label = (ctx: Context) =>
    ctx.from?.username ? `@${ctx.from.username}` : (ctx.from?.first_name ?? "your account");

  // Every user we see: keep linked usernames current, and release usernames that moved to someone else.
  bot.use(async (ctx, next) => {
    try {
      const seen = [ctx.from, ctx.message?.reply_to_message?.from];
      for (const u of seen) if (u && !u.is_bot) p.service.noteTelegramUser(u.id, u.username);
    } catch (e) {
      console.error("noteTelegramUser:", (e as Error).message);
    }
    await next();
  });

  const WELCOME =
    `👋 I'm legitname. I answer one question: is this really bob.ai?\n\n` +
    `• Got an Agent ID (.ai name)? Link your Telegram, X, GitHub or website to it, so people can tell you from fakes.\n` +
    `• Talking to someone who says they're "official"? Check them before you trust them or send money.\n\n` +
    `Linking costs only a tiny gas fee. The BNB you send comes straight back.`;
  const startKb = () => new InlineKeyboard()
    .text("✅ Link my accounts", "go:verify").row()
    .text("🔍 Check someone", "go:check").text("❓ How it works", "go:how");
  bot.command("start", (ctx) => ctx.reply(WELCOME, { reply_markup: startKb() }));
  bot.command("help", (ctx) => ctx.reply(HELP));
  bot.callbackQuery("go:check", async (ctx) => {
    await ctx.answerCallbackQuery();
    return ctx.reply(
      "Send /check followed by any of these:\n" +
        "• a Telegram username: /check @someone\n" +
        "• an Agent ID: /check bob.ai\n" +
        "• a link: /check x.com/someone\n\n" +
        "Best check in a group: reply to their message with /check (usernames can be copied, Telegram ids can't).",
    );
  });
  bot.callbackQuery("go:how", async (ctx) => {
    await ctx.answerCallbackQuery();
    return ctx.reply(
      "How it works:\n\n" +
        "1. You tell me which account to link (/verify).\n" +
        "2. You send a small, exact amount of BNB from the Binance wallet that holds your Agent ID. That proves you own the name. The BNB comes straight back; you pay only gas.\n" +
        "3. I write the link on BNB Chain. Anyone can then /check you, here or on legitname.xyz.\n\n" +
        "Hacked? /panic puts a 🚨 warning on your name for everyone at once.\n\n" +
        "I never ask for your seed phrase, private key or login codes. Nobody from legitname will DM you first.",
      { reply_markup: new InlineKeyboard().text("✅ Link my accounts", "go:verify") },
    );
  });

  // Guided /verify: what each platform needs from the user.
  const ASK: Record<Exclude<Platform, "telegram">, { what: string; ex: string }> = {
    x: { what: "your X handle", ex: "@bob" },
    github: { what: "your GitHub username", ex: "bob" },
    web: { what: "your domain", ex: "bob.com" },
    tgbot: { what: "your bot's @username", ex: "@bob_helper_bot" },
  };
  const BTN: Record<string, string> = { x: "X account", github: "GitHub", web: "Website / domain", tgbot: "My Telegram bot" };
  // Per-chat wizard state (DMs only). Lost on restart: the user just taps /verify again.
  type Wizard = { platform: Platform; handle?: string; at: number };
  const wizards = new Map<string, Wizard>();
  const WIZARD_MS = 10 * 60_000;
  const cleanAccount = (platform: Platform, raw: string) => {
    let a = raw.trim().replace(/^https?:\/\/(www\.)?/i, "").replace(/\/+$/, "");
    if (platform === "x") a = a.replace(/^(x|twitter)\.com\//i, "");
    if (platform === "github") a = a.replace(/^github\.com\//i, "").replace(/^@/, "");
    if (platform === "tgbot") a = a.replace(/^t\.me\//i, "");
    if ((platform === "x" || platform === "tgbot") && !a.startsWith("@")) a = "@" + a;
    return a;
  };

  const startVerify = async (ctx: Context, name: string, platform: Platform, account?: string) => {
    const r = await p.service.startSession({
      handle: name,
      platform,
      accountRaw: platform === "telegram" ? String(ctx.from!.id) : account!,
      accountLabel: platform === "telegram" ? label(ctx) : account!,
      chatId: String(ctx.chat!.id),
    });
    if (!r.ok) {
      if (r.already) { await ctx.reply(r.error!); return "done" as const; }
      const notClaimed = /not claimed/.test(r.error ?? "");
      const hint = notClaimed
        ? "\n\nCheck the spelling and send the name again (without .ai). No Agent ID yet? Claim one in the Binance app: Wallet → the Agent ID banner on the home page."
        : "";
      await ctx.reply(`❌ ${r.error}${hint}`);
      return notClaimed ? ("retry-name" as const) : ("done" as const);
    }
    const h = normalizeHandle(name)!;
    const what = platform === "telegram" ? `this Telegram account (${label(ctx)})`
      : platform === "tgbot" ? `the Telegram bot ${account}` : platform === "x" ? `the X account ${account}`
      : platform === "github" ? `the GitHub account ${account}` : `the website ${account}`;
    const e = esc;
    let msg =
      `To link ${e(what)} to ${h}.ai:\n\n` +
      `1. In the Binance app, open the Agentic Wallet that holds ${h}.ai and tap Send (or ask Binance AI Pro to send it).\n` +
      `2. Send EXACTLY <code>${r.amount}</code> BNB to the legitname contract (tap to copy):\n<code>${p.registry}</code>\n` +
      `   (Add it to your Address Book first. Binance will warn it's a contract: that's normal.)\n` +
      `3. The BNB comes straight back to you. You only pay a tiny gas fee.\n\n` +
      `⏳ This code works for ${p.sessionMinutes} minutes. I'll message you here when it's done.\n` +
      `🔒 Only send this if YOU typed /verify here. Never send a code someone else gave you.`;
    if (r.proof) {
      msg += `\n\nAlso publish this exact text, then send /done:\n<code>${e(r.proof)}</code>\n` +
        e(({
          github: `(in a public gist on github.com/${account}. A secret gist won't work.)`,
          web: `(as a DNS TXT record of ${account}, or in https://${account}/.well-known/legitname.txt)`,
          x: `(anywhere in the bio of x.com/${String(account).replace(/^@/, "")}; you can remove it after the ✅)`,
          tgbot: `(in the bot's About text: @BotFather → /mybots → your bot → Edit Bot → Edit About, or setMyShortDescription in the Bot API. Telegram can take a few minutes to show it publicly; send /done after that)`,
        } as Record<string, string>)[platform]!);
    }
    await ctx.reply(msg, { parse_mode: "HTML", link_preview_options: { is_disabled: true } });
    return "done" as const;
  };

  const askName = async (ctx: Context) => {
    // If this Telegram account is already linked, offer that name with one tap.
    let known: string | undefined;
    try {
      const r = await p.service.check(`tg:${ctx.from!.id}`);
      if (r.status === "verified" && r.handle) known = r.handle;
    } catch { /* just ask */ }
    const text = "Which Agent ID? Send it without .ai\n(for bob.ai, send: bob)";
    return known
      ? ctx.reply(text, { reply_markup: new InlineKeyboard().text(`Use ${known}.ai`, `vn:${known}`) })
      : ctx.reply(text);
  };

  // After we know the name: telegram finishes now, others ask for the account.
  const afterName = async (ctx: Context, w: Wizard, name: string) => {
    const h = normalizeHandle(name);
    if (!h) return ctx.reply("That isn't a valid Agent ID. Send just the name, e.g. bob for bob.ai");
    const key = String(ctx.chat!.id);
    if (w.platform === "telegram") {
      // Keep the wizard if the name was wrong, so they can just type it again.
      if ((await startVerify(ctx, h, "telegram")) === "retry-name") w.at = Date.now();
      else wizards.delete(key);
      return;
    }
    w.handle = h;
    w.at = Date.now();
    const a = ASK[w.platform];
    return ctx.reply(`Send ${a.what} (e.g. ${a.ex})`);
  };

  const showVerifyMenu = async (ctx: Context) => {
    // Guided mode: show what can be linked.
    wizards.delete(String(ctx.chat!.id));
    // Mark what this person's name already has (known when their Telegram is linked).
    const done = new Set<string>();
    let known: string | undefined;
    try {
      const r = await p.service.check(`tg:${ctx.from!.id}`);
      if (r.status === "verified" && r.handle) {
        known = r.handle;
        done.add("telegram");
        for (const l of r.links ?? []) done.add(l.platform);
      }
    } catch { /* show plain buttons */ }
    const t = (pl: string, text: string) => (done.has(pl) ? `${text} ✅` : text);
    const kb = new InlineKeyboard()
      .text(t("telegram", `Telegram (${label(ctx)})`), "vp:telegram").row()
      .text(t("x", BTN.x!), "vp:x").text(t("github", BTN.github!), "vp:github").row()
      .text(t("web", BTN.web!), "vp:web").text(t("tgbot", BTN.tgbot!), "vp:tgbot");
    const head = known
      ? `What do you want to link to ${known}.ai?\n✅ = already linked (you can add another account).`
      : "What do you want to link to your Agent ID?";
    return ctx.reply(head, { reply_markup: kb });
  };

  bot.callbackQuery("go:verify", async (ctx) => {
    await ctx.answerCallbackQuery();
    if (ctx.chat?.type !== "private") return;
    return showVerifyMenu(ctx);
  });

  bot.command("verify", async (ctx) => {
    if (ctx.chat.type !== "private") return ctx.reply("Please DM me to verify: t.me/" + ctx.me.username);
    const [name, platformRaw, account] = (ctx.match ?? "").trim().split(/\s+/).filter(Boolean);
    if (!name) return showVerifyMenu(ctx);
    if (!normalizeHandle(name)) return ctx.reply("Send /verify to pick with buttons, or: /verify yourname   (your Agent ID, without .ai)");
    const raw = (platformRaw ?? "telegram").toLowerCase();
    const platform = raw === "bot" ? "tgbot" : raw;
    if (!isPlatform(platform)) return ctx.reply("Platforms: telegram (default), github, web, x, bot");
    if (platform !== "telegram" && !account) {
      const what = { web: "domain", github: "username", x: "handle", tgbot: "@yourbot" }[platform] ?? "username";
      return ctx.reply(`Send: /verify ${name} ${raw} <${what}>`);
    }
    return startVerify(ctx, name, platform, account);
  });

  bot.callbackQuery(/^vp:(telegram|x|github|web|tgbot)$/, async (ctx) => {
    await ctx.answerCallbackQuery();
    if (ctx.chat?.type !== "private") return;
    const platform = ctx.match[1] as Platform;
    wizards.set(String(ctx.chat.id), { platform, at: Date.now() });
    return askName(ctx);
  });

  bot.callbackQuery(/^vn:([a-z0-9]{3,20})$/, async (ctx) => {
    await ctx.answerCallbackQuery();
    const w = wizards.get(String(ctx.chat?.id));
    if (!w || w.handle || Date.now() - w.at > WIZARD_MS) return ctx.reply("That button expired. Send /verify to start again.");
    return afterName(ctx, w, ctx.match[1]!);
  });

  // /unlink: list every link of the name as buttons, confirm, then remove.
  // This Telegram account goes at once (tapping from it is the proof); any other link
  // needs a send from the name's wallet, so a stolen Telegram can't strip the rest.
  type UnlinkItem = { platform: Platform; label: string; self: boolean };
  const unlinks = new Map<string, { id: string; handle: string; items: UnlinkItem[]; at: number }>();
  const NAMES: Record<Platform, string> = { telegram: "Telegram", x: "X", github: "GitHub", web: "Website", tgbot: "Telegram bot" };

  const startUnlink = async (ctx: Context, name: string, platform: Platform, account: string) => {
    const r = await p.service.startSession({
      handle: name, platform, accountRaw: account, accountLabel: account, chatId: String(ctx.chat!.id), action: "unlink",
    });
    if (!r.ok) return ctx.reply(`❌ ${r.error}`);
    const h = normalizeHandle(name)!;
    return ctx.reply(
      `To remove ${NAMES[platform]} ${esc(account)} from ${h}.ai, prove you own ${h}.ai:\n\n` +
        `Send EXACTLY <code>${r.amount}</code> BNB to the legitname contract from the wallet that holds ${h}.ai (tap to copy):\n<code>${p.registry}</code>\n` +
        `The BNB comes straight back. ⏳ ${p.sessionMinutes} minutes.\n` +
        `🔒 Only send this if YOU typed /unlink here.`,
      { parse_mode: "HTML" },
    );
  };

  const listLinks = async (ctx: Context, handle: string, selfLabel?: string) => {
    const r = await p.service.check(`${handle}.ai`);
    if (r.status === "no_such_name") return ctx.reply(`❌ ${handle}.ai is not a claimed Agent ID.`);
    const items: UnlinkItem[] = (r.links ?? []).map((l) => ({
      platform: l.platform as Platform,
      label: l.label,
      self: l.platform === "telegram" && l.label === selfLabel,
    }));
    if (!items.length) return ctx.reply(`${handle}.ai has no linked accounts.`);
    // Each list gets an id, so buttons from an older list can't act on a newer one.
    const id = Date.now().toString(36).slice(-6);
    unlinks.set(String(ctx.chat!.id), { id, handle, items, at: Date.now() });
    const kb = new InlineKeyboard();
    items.forEach((it, i) => kb.text(`${NAMES[it.platform]} ${it.label}${it.self ? " (this account)" : ""}`, `uk:${id}:${i}`).row());
    kb.text("Cancel", "ul:no");
    return ctx.reply(`Linked to ${handle}.ai. Tap one to remove it:`, { reply_markup: kb });
  };

  bot.command("unlink", async (ctx) => {
    if (ctx.chat.type !== "private") return ctx.reply("Please DM me: t.me/" + ctx.me.username);
    const [name, platformRaw, account] = (ctx.match ?? "").trim().split(/\s+/).filter(Boolean);

    if (!name) {
      let handle: string | undefined, selfLabel: string | undefined;
      try {
        const r = await p.service.check(`tg:${ctx.from!.id}`);
        if (r.status === "verified" && r.handle) { handle = r.handle; selfLabel = r.matched?.label; }
      } catch { /* fall through */ }
      if (!handle) return ctx.reply("This Telegram account isn't linked to any name.\nTo see a name's links and remove one: /unlink yourname   (without .ai)");
      return listLinks(ctx, handle, selfLabel);
    }
    if (!platformRaw) {
      const h = normalizeHandle(name);
      if (!h) return ctx.reply("Send /unlink yourname   (your Agent ID without .ai)");
      let selfLabel: string | undefined;
      try {
        const r = await p.service.check(`tg:${ctx.from!.id}`);
        if (r.status === "verified" && r.handle === h) selfLabel = r.matched?.label;
      } catch { /* not self */ }
      return listLinks(ctx, h, selfLabel);
    }

    const platform = (platformRaw.toLowerCase() === "bot" ? "tgbot" : platformRaw.toLowerCase());
    if (!normalizeHandle(name) || !isPlatform(platform) || !account) {
      return ctx.reply("Send /unlink to pick from a list, or:\n/unlink yourname telegram @user\n/unlink yourname github <user>\n/unlink yourname web <domain>\n/unlink yourname x <handle>\n/unlink yourname bot <@yourbot>");
    }
    return startUnlink(ctx, name, platform, account);
  });

  const unlinkPick = (ctx: Context, id: string, i: number) => {
    const st = unlinks.get(String(ctx.chat?.id));
    if (!st || st.id !== id || Date.now() - st.at > WIZARD_MS || !st.items[i]) return undefined;
    return { st, it: st.items[i]! };
  };

  bot.callbackQuery(/^uk:([a-z0-9]{1,8}):(\d{1,2})$/, async (ctx) => {
    await ctx.answerCallbackQuery();
    await ctx.editMessageReplyMarkup().catch(() => {});
    const pick = unlinkPick(ctx, ctx.match[1]!, Number(ctx.match[2]));
    if (!pick) return ctx.reply("That list expired. Send /unlink again.");
    const { st, it } = pick;
    const what = `${NAMES[it.platform]} ${it.label}`;
    const note = it.self
      ? `You'll stop getting alerts for ${st.handle}.ai here, and linking it again needs a new send.`
      : `To prove you own ${st.handle}.ai, you'll make a small send that comes straight back.`;
    return ctx.reply(`Remove ${what} from ${st.handle}.ai?\n\n${note}`, {
      reply_markup: new InlineKeyboard().text("Yes, remove it", `uy:${ctx.match[1]}:${ctx.match[2]}`).text("Cancel", "ul:no"),
    });
  });

  bot.callbackQuery(/^uy:([a-z0-9]{1,8}):(\d{1,2})$/, async (ctx) => {
    await ctx.answerCallbackQuery();
    // Remove the buttons so it can't be tapped twice.
    await ctx.editMessageReplyMarkup().catch(() => {});
    const pick = unlinkPick(ctx, ctx.match[1]!, Number(ctx.match[2]));
    if (!pick) return ctx.reply("That list expired. Send /unlink again.");
    const { st, it } = pick;
    unlinks.delete(String(ctx.chat!.id));
    if (!it.self) return startUnlink(ctx, st.handle, it.platform, it.label);
    try {
      // The tapper's own id: this Telegram account asks to be removed, so tapping from it is the proof.
      const was = await p.service.unlinkTelegramSelf(String(ctx.from.id));
      return ctx.reply(was ? `✅ This Telegram account is no longer linked to ${was}.ai.` : "This Telegram account isn't linked to any name.");
    } catch {
      return ctx.reply("Something went wrong removing the link. Please try again in a few minutes.");
    }
  });

  bot.callbackQuery("ul:no", async (ctx) => {
    await ctx.answerCallbackQuery();
    await ctx.editMessageReplyMarkup().catch(() => {});
    unlinks.delete(String(ctx.chat?.id));
    return ctx.reply("OK, nothing changed.");
  });

  bot.command("done", async (ctx) => {
    await p.service.tryPendingProofs();
    return ctx.reply("Checked. If your send and proof are both in, you'll get a ✅ message.");
  });

  bot.command("check", async (ctx) => {
    const q = (ctx.match ?? "").trim();
    const replied = ctx.message?.reply_to_message?.from;
    let r: CheckResult;
    if (!q && replied) {
      // Strongest check: by the numeric Telegram id, which can't be faked by copying a name.
      r = await p.service.check(`tg:${replied.id}`);
      if (r.status === "not_linked") r.query = replied.username ? `@${replied.username}` : replied.first_name;
    } else if (q) {
      r = await p.service.check(q);
    } else {
      return ctx.reply("Send /check @user, a link, or name.ai, or reply to a message with /check");
    }
    return replyCheck(ctx, r);
  });

  bot.command("panic", (ctx) =>
    ctx.reply(
      `If your wallet or agent is hacked:\n` +
        `Send <code>${formatBnb(PANIC_CODE)}</code> BNB from the wallet that holds your Agent ID to (tap to copy):\n<code>${p.registry}</code>\n` +
        `Your name shows 🚨 to everyone at once. The BNB comes back to you.\n\n` +
        `To clear it later: send <code>${formatBnb(CLEAR_CODE)}</code> BNB. It clears after 72 hours (so a thief can't quietly undo it).`,
      { parse_mode: "HTML" },
    ),
  );

  bot.on("message:text", async (ctx, next) => {
    const key = String(ctx.chat.id);
    const w = wizards.get(key);
    if (ctx.chat.type !== "private" || ctx.message.text.startsWith("/")) return next();
    if (!w) return ctx.reply("Send /verify to link an account to your Agent ID, or /check @user to check someone. /help for all commands.");
    if (Date.now() - w.at > WIZARD_MS) {
      wizards.delete(key);
      return ctx.reply("That took a while, so I reset it. Send /verify to start again.");
    }
    const text = ctx.message.text.trim();
    if (!w.handle) return afterName(ctx, w, text.replace(/\.ai$/i, ""));
    const account = cleanAccount(w.platform, text);
    const a = ASK[w.platform as keyof typeof ASK];
    try {
      if (/\s/.test(account)) throw new Error("No spaces, please");
      normalizeAccount(w.platform, account);
    } catch (e) {
      w.at = Date.now();
      return ctx.reply(`❌ ${(e as Error).message}. Send ${a.what} again (e.g. ${a.ex})`);
    }
    if ((await startVerify(ctx, w.handle, w.platform, account)) === "retry-name") {
      w.handle = undefined; // the name was wrong: ask for it again
      w.at = Date.now();
    } else wizards.delete(key);
  });

  bot.catch((err) => console.error("bot error:", err.message));
  return bot;
}
