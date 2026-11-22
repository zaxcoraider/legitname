import Link from "next/link";
import { Checker } from "../components/Checker";
import { Stats } from "../components/Stats";
import { BOT, PANIC_AMOUNT, CLEAR_AMOUNT } from "../lib/config";

export default function Home() {
  return (
    <>
      <section className="hero">
        <h1>Is this really bob.ai?</h1>
        <p className="lede">
          Paste the Telegram, X or GitHub account, website, or Agent ID that&apos;s talking to you.
          legitname tells you if it truly belongs to that name.
        </p>
        <Checker />
        <Stats />
      </section>

      <section className="section">
        <h2>Prove your accounts are yours</h2>
        <p>
          Fake admins copy your photo and name. Once your accounts are linked to your Agent ID, anyone can check in
          seconds which one is really you, and which one is a copy.
        </p>
        <ol className="steps">
          <li><strong>Open @{BOT} on Telegram</strong>Send <span className="code">/verify yourname</span>.</li>
          <li><strong>Send the tiny amount it shows</strong>Use Binance AI Pro, from the wallet that holds your Agent ID. It comes straight back; you only pay a few cents of gas.</li>
          <li><strong>Done</strong>Your Telegram shows a check mark for <span className="code">yourname.ai</span>. Add GitHub or your website the same way.</li>
        </ol>
        <p><Link className="btn" href="/verify">See the full guide</Link></p>
      </section>

      <section className="section split">
        <div>
          <h2>Hacked? Warn everyone at once</h2>
          <p>
            Send <span className="code">{PANIC_AMOUNT} BNB</span> to legitname from your Agent ID wallet. Anyone who checks your
            name sees a red warning straight away, and so does any app or AI agent that reads it.
          </p>
          <p>
            To clear it, send <span className="code">{CLEAR_AMOUNT} BNB</span>. It clears after 72 hours, so a thief can&apos;t
            quietly undo your warning.
          </p>
        </div>
        <div>
          <h2>Run a project or a group?</h2>
          <p>
            Verify your team&apos;s accounts and your website, then add @{BOT} to your group. Members can reply to any message
            with <span className="code">/check</span> to see if that &ldquo;admin&rdquo; is real.
          </p>
          <p>It&apos;s free, and there&apos;s no token.</p>
        </div>
      </section>
    </>
  );
}
