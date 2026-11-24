// Telegram bot: /verify, /check, /panic, /done, /help.
import { Bot, InputFile, type Context } from "grammy";
import { resolve } from "node:path";
import type { Address } from "viem";
import { formatBnb, PANIC_CODE, CLEAR_CODE } from "./codes.js";
import { normalizeHandle, isPlatform } from "./links.js";
import { labelOf, type CheckResult, type Legitname } from "./service.js";

export const HELP = `legitname: is this really bob.ai?

/verify yourname — link THIS Telegram account to yourname.ai
/verify yourname github <user> — link a GitHub account
/verify yourname web <domain> — link a website
/verify yourname x <handle> — link an X account (proof goes in the bio)
/verify yourname bot <@yourbot> — link a Telegram bot (proof goes in its About text)
/check @user | link | name.ai — is it verified?
/unlink — remove THIS Telegram account from its name
/unlink yourname telegram @user (or github / web / x / bot) — owner removes a link
/panic — how to flag your name as compromised
Reply to someone's message with /check to check them.`;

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
    if (others.length) lines.push(`${r.panic ? "Linked before the warning" : r.matched ? "Also verified" : "Verified"}: ${others.join(", ")}`);
  }
  if (r.idAgeDays != null) lines.push(`Agent ID age: ${r.idAgeDays} days`);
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

  bot.command(["start", "help"], (ctx) => ctx.reply(HELP));

  bot.command("verify", async (ctx) => {
    if (ctx.chat.type !== "private") return ctx.reply("Please DM me to verify: t.me/" + ctx.me.username);
    const [name, platformRaw, account] = (ctx.match ?? "").trim().split(/\s+/);
    if (!name || !normalizeHandle(name)) return ctx.reply("Send: /verify yourname   (your Agent ID, without .ai)");
    const raw = (platformRaw ?? "telegram").toLowerCase();
    const platform = raw === "bot" ? "tgbot" : raw;
    if (!isPlatform(platform)) return ctx.reply("Platforms: telegram (default), github, web, x, bot");
    if (platform !== "telegram" && !account) {
      const what = { web: "domain", github: "username", x: "handle", tgbot: "@yourbot" }[platform] ?? "username";
      return ctx.reply(`Send: /verify ${name} ${raw} <${what}>`);
    }

    const r = await p.service.startSession({
      handle: name,
      platform,
      accountRaw: platform === "telegram" ? String(ctx.from!.id) : account!,
      accountLabel: platform === "telegram" ? label(ctx) : account!,
      chatId: String(ctx.chat.id),
    });
    if (!r.ok) return ctx.reply(`❌ ${r.error}`);
    const h = normalizeHandle(name)!;
    const what = platform === "telegram" ? `this Telegram account (${label(ctx)})`
      : platform === "tgbot" ? `the Telegram bot ${account}` : platform === "x" ? `the X account ${account}` : `${platform} ${account}`;
    let msg =
      `To link ${what} to ${h}.ai:\n\n` +
      `1. Open Binance AI Pro (the wallet that holds ${h}.ai).\n` +
      `2. Send EXACTLY ${r.amount} BNB to the legitname contract:\n${p.registry}\n` +
      `   (Add it to your Address Book first. Binance will warn it's a contract: that's normal.)\n` +
      `3. The BNB comes straight back to you. You only pay a tiny gas fee.\n\n` +
      `⏳ This code works for ${p.sessionMinutes} minutes.\n` +
      `🔒 Only send this if YOU typed /verify here. Never send a code someone else gave you.`;
    if (r.proof) {
      msg += `\n\nAlso publish this exact text, then send /done:\n${r.proof}\n` +
        ({
          github: `(in a public gist on github.com/${account})`,
          web: `(as a DNS TXT record of ${account}, or in https://${account}/.well-known/legitname.txt)`,
          x: `(anywhere in the bio of x.com/${String(account).replace(/^@/, "")}; you can remove it after the ✅)`,
          tgbot: `(in the bot's About text: @BotFather → /mybots → your bot → Edit Bot → Edit About, or setMyShortDescription in the Bot API. Telegram can take a few minutes to show it publicly; send /done after that)`,
        } as Record<string, string>)[platform];
    }
    return ctx.reply(msg);
  });

  bot.command("unlink", async (ctx) => {
    if (ctx.chat.type !== "private") return ctx.reply("Please DM me: t.me/" + ctx.me.username);
    const [name, platformRaw, account] = (ctx.match ?? "").trim().split(/\s+/).filter(Boolean);

    if (!name) {
      // This Telegram account asks to be removed: messaging from it is the proof.
      try {
        const was = await p.service.unlinkTelegramSelf(String(ctx.from!.id));
        return ctx.reply(was ? `✅ This Telegram account is no longer linked to ${was}.ai.` : "This Telegram account isn't linked to any name.");
      } catch {
        return ctx.reply("Something went wrong removing the link. Please try again in a few minutes.");
      }
    }

    const platform = ((platformRaw ?? "").toLowerCase() === "bot" ? "tgbot" : (platformRaw ?? "").toLowerCase());
    if (!normalizeHandle(name) || !isPlatform(platform) || !account) {
      return ctx.reply("Send /unlink to remove this Telegram account, or:\n/unlink yourname telegram @user\n/unlink yourname github <user>\n/unlink yourname web <domain>\n/unlink yourname x <handle>\n/unlink yourname bot <@yourbot>");
    }
    const r = await p.service.startSession({
      handle: name, platform, accountRaw: account, accountLabel: account, chatId: String(ctx.chat.id), action: "unlink",
    });
    if (!r.ok) return ctx.reply(`❌ ${r.error}`);
    const h = normalizeHandle(name)!;
    return ctx.reply(
      `To remove ${platform} ${account} from ${h}.ai, prove you own ${h}.ai:\n\n` +
        `Send EXACTLY ${r.amount} BNB to the legitname contract from the wallet that holds ${h}.ai:\n${p.registry}\n` +
        `The BNB comes straight back. ⏳ ${p.sessionMinutes} minutes.\n` +
        `🔒 Only send this if YOU typed /unlink here.`,
    );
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
        `Send ${formatBnb(PANIC_CODE)} BNB from the wallet that holds your Agent ID to:\n${p.registry}\n` +
        `Your name shows 🚨 to everyone at once. The BNB comes back to you.\n\n` +
        `To clear it later: send ${formatBnb(CLEAR_CODE)} BNB. It clears after 72 hours (so a thief can't quietly undo it).`,
    ),
  );

  bot.catch((err) => console.error("bot error:", err.message));
  return bot;
}
