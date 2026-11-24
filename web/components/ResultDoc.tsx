"use client";

import { Pop } from "./Motion";
import { Scout } from "./Scout";
import { moodOf } from "../lib/mood";
import { linkHref, platformName, type CheckResult } from "../lib/types";

const date = (t: number) => new Date(t * 1000).toLocaleDateString(undefined, { day: "numeric", month: "short", year: "numeric" });

/** The result, printed like terminal output, with one glowing verdict. */
export function ResultDoc({ r }: { r: CheckResult }) {
  if (r.status === "bad_query") {
    return (
      <div className="out">
        <p className="line error">Can&apos;t read that. try @username, x.com/name, a website, or bob.ai</p>
      </div>
    );
  }

  const panicked = !!r.panic;
  let verdict: { text: string; tone: "legit" | "fake" | "warn" };
  let who: string;
  let say: string;

  if (r.status === "no_such_name") {
    verdict = { text: "NO SUCH NAME", tone: "fake" };
    who = `${r.handle}.ai`;
    say = "Nobody has claimed this Agent ID. Anyone using it is not who they say.";
  } else if (r.status === "not_linked" && !r.handle) {
    verdict = { text: "NOT LINKED", tone: "fake" };
    who = r.query;
    say = "This account is not linked to any Agent ID on legitname. Be careful if it claims to be official.";
  } else if (r.status === "not_linked") {
    verdict = { text: "NO LINKS YET", tone: "warn" };
    who = `${r.handle}.ai`;
    say = "This Agent ID exists, but hasn't verified any accounts yet.";
  } else if (r.matched) {
    verdict = { text: "LEGIT", tone: "legit" };
    who = `${r.handle}.ai`;
    say = `${platformName[r.matched.platform]} ${r.matched.label} belongs to this name.`;
    if (r.matched.byUsername) {
      if ((r.matched.labelSeenDays ?? 0) >= 7) say += ` We last saw this account use that username ${r.matched.labelSeenDays} days ago.`;
      say += " Usernames can change hands: for a sure check, add @legitnamebot to the Telegram group and reply to their message with /check.";
    }
  } else {
    verdict = { text: "VERIFIED", tone: "legit" };
    who = `${r.handle}.ai`;
    say = "These accounts were proven to belong to this name.";
  }
  if (r.lookalikeOf && !panicked) {
    verdict = { text: "LOOKALIKE", tone: "warn" };
    say = `This is NOT ${r.lookalikeOf}.ai. The name looks similar to a verified project. Check it letter by letter.`;
  }
  if (panicked) {
    verdict = { text: "COMPROMISED", tone: "fake" };
    if (r.links?.length) say = "These accounts were linked before the warning. Contact the owner there to confirm what happened.";
  }

  const mood = moodOf(r);

  return (
    <div className="out" aria-live="polite" key={`${r.query}-${verdict.text}`}>
      <p className="line sys">result for {r.query}</p>
      {panicked && (
        <p className="line alert" role="alert">
          {who} says its wallet or agent may be hacked (since {date(r.panic!.since)}). Don&apos;t send money or trust its messages.
          {r.panic!.clearAt ? ` A clear was requested; it takes effect ${date(r.panic!.clearAt)}.` : ""}
        </p>
      )}
      <div className="line verdict-row">
        <Scout size={64} mood={mood} />
        <Pop className={`verdict ${verdict.tone}`}>{verdict.text}</Pop>
      </div>
      <p className="line who">{who}</p>
      <p className="line say">{say}</p>
      {r.links?.map((l) => {
        const href = linkHref(l);
        return (
          <p className="line" key={l.platform + l.label}>
            <span className="k">{platformName[l.platform].toLowerCase()}</span>
            {href ? <a href={href} rel="nofollow noopener" target="_blank">{l.label}</a> : l.label}
            {l.fresh && <span className="fresh">  (linked &lt; 24h ago)</span>}
          </p>
        );
      })}
      {r.idAgeDays != null && (
        <p className="line">
          <span className="k">id age</span>
          {r.idAgeDays === 0 ? "claimed today" : `${r.idAgeDays} days`}
          {r.idAgeDays < 7 && <span className="fresh">  (new name: extra care)</span>}
        </p>
      )}
      <p className="line note">A check mark means these accounts belong to this name. It is not a promise that the person is honest.</p>
    </div>
  );
}
