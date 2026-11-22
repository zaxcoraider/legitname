import { linkHref, platformName, type CheckResult } from "../lib/types";

const date = (t: number) => new Date(t * 1000).toLocaleDateString(undefined, { day: "numeric", month: "short", year: "numeric" });

/** The result, as a little official document with a rubber stamp. */
export function ResultDoc({ r }: { r: CheckResult }) {
  if (r.status === "bad_query") {
    return <p className="error" role="alert">That doesn&apos;t look like a username, link or name.ai. Try @username, x.com/name, a website, or bob.ai.</p>;
  }

  const panicked = !!r.panic;
  let stamp: { text: string; tone: "legit" | "fake" | "warn" };
  let who: string;
  let say: string;

  if (r.status === "no_such_name") {
    stamp = { text: "NO SUCH NAME", tone: "fake" };
    who = `${r.handle}.ai`;
    say = "Nobody has claimed this Agent ID. Anyone using it is not who they say.";
  } else if (r.status === "not_linked" && !r.handle) {
    stamp = { text: "NOT LINKED", tone: "fake" };
    who = r.query;
    say = "This account is not linked to any Agent ID on legitname. Be careful if it claims to be official.";
  } else if (r.status === "not_linked") {
    stamp = { text: "NO LINKS YET", tone: "warn" };
    who = `${r.handle}.ai`;
    say = "This Agent ID exists, but hasn't verified any accounts yet.";
  } else if (r.matched) {
    stamp = { text: "LEGIT", tone: "legit" };
    who = `${r.handle}.ai`;
    say = `${platformName[r.matched.platform]} ${r.matched.label} belongs to this name.`;
  } else {
    stamp = { text: "VERIFIED", tone: "legit" };
    who = `${r.handle}.ai`;
    say = "These accounts were proven to belong to this name.";
  }
  if (r.lookalikeOf && !panicked) {
    stamp = { text: "LOOKALIKE", tone: "warn" };
    say = `This is NOT ${r.lookalikeOf}.ai. The name looks similar to a verified project. Check the name letter by letter.`;
  }
  if (panicked) {
    stamp = { text: "COMPROMISED", tone: "fake" };
    if (r.links?.length) say = "These accounts were linked before the warning. Contact the owner there to confirm what happened.";
  }

  return (
    <article className={`doc${panicked ? " panic" : ""}`} aria-live="polite" key={`${r.query}-${stamp.text}`}>
      {panicked && (
        <p className="panicbar" role="alert">
          {who} says its wallet or agent may be hacked (since {date(r.panic!.since)}). Don&apos;t send money or trust its messages.
          {r.panic!.clearAt ? ` A clear was requested; it takes effect ${date(r.panic!.clearAt)}.` : ""}
        </p>
      )}
      <span className={`stamp ${stamp.tone}`} aria-hidden="true">{stamp.text}</span>
      <h2 className="who">{who}</h2>
      <p className="say">{say}</p>
      {(r.links?.length || r.idAgeDays != null) ? (
        <dl>
          {r.links?.map((l) => {
            const href = linkHref(l);
            return (
              <div key={l.platform + l.label} style={{ display: "contents" }}>
                <dt>{platformName[l.platform]}</dt>
                <dd>
                  {href ? <a href={href} rel="nofollow noopener" target="_blank">{l.label}</a> : l.label}
                  {l.fresh && <span className="fresh">, linked less than 24 hours ago</span>}
                </dd>
              </div>
            );
          })}
          {r.idAgeDays != null && (
            <>
              <dt>Agent ID age</dt>
              <dd>{r.idAgeDays === 0 ? "claimed today" : `${r.idAgeDays} days`}{r.idAgeDays < 7 ? " (new names deserve extra care)" : ""}</dd>
            </>
          )}
        </dl>
      ) : null}
      <p className="note">A check mark means these accounts belong to this name. It is not a promise that the person is honest.</p>
    </article>
  );
}
