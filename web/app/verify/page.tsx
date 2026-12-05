import type { Metadata } from "next";
import { BOT, REGISTRY } from "../../lib/config";

export const metadata: Metadata = { title: "Get verified | legitname" };

export default function Verify() {
  return (
    <>
      <section className="hero">
        <h1>Get your check mark</h1>
        <p className="lede">
          About two minutes. You need the Binance app with an Agent ID and a tiny bit of BNB for gas.
        </p>
      </section>

      <section className="section" style={{ marginTop: 24 }}>
        <h2>Link your Telegram</h2>
        <ol className="steps">
          <li>
            <strong>Add legitname to your Address Book (first time only)</strong>
            Binance app → Wallet → Settings → Address Book → Add. Network: BNB Smart Chain. Address:{" "}
            <span className="code">{REGISTRY}</span>
            <div className="warnbox">
              Binance will warn: &ldquo;address is a contract address, you may lose assets&rdquo;. It shows this for every
              contract. legitname&apos;s code is public, sends your BNB straight back, and has no way to withdraw anyone&apos;s money.
            </div>
          </li>
          <li>
            <strong>Message the bot</strong>
            Open <a href={`https://t.me/${BOT}`}>t.me/{BOT}</a>, tap Start, then <strong>Link my accounts → Telegram</strong>. When it
            asks for your Agent ID, send it without .ai (for bob.ai, send <span className="code">bob</span>).
          </li>
          <li>
            <strong>Send the exact amount it gives you</strong>
            In the Binance app, open the Agentic Wallet that holds your Agent ID and tap <strong>Send</strong>: BNB, BNB Smart Chain,
            the legitname address, and exactly the amount the bot gave you (for example 0.000137). Tap the amount and address in the
            bot to copy them. You can also ask Binance AI Pro to send it. The amount comes straight back to you.
          </li>
          <li>
            <strong>Wait a few seconds</strong>
            The bot replies &ldquo;Telegram is now verified for yourname.ai&rdquo;. Your page is live at
            legitname.xyz/yourname.ai.
          </li>
        </ol>
        <div className="warnbox">
          Only send a code that <em>you</em> asked for in your own chat with @{BOT}. If someone else gives you an amount to
          send, it&apos;s a trick to link their account to your name.
        </div>
      </section>

      <section className="section">
        <h2>Link GitHub or a website</h2>
        <p>
          Send <span className="code">/verify</span> and tap <strong>GitHub</strong> or <strong>Website</strong> (or X, or your own
          Telegram bot). Do the send as above, then publish the line of text the bot gives you and send{" "}
          <span className="code">/done</span>:
        </p>
        <ul className="plain">
          <li>GitHub: in a public gist on your account.</li>
          <li>Website: as a DNS TXT record, or in a file at <span className="code">yoursite.com/.well-known/legitname.txt</span>.</li>
        </ul>
        <p>Then send <span className="code">/done</span>.</p>
      </section>

      <section className="section">
        <h2>Link an X account or a Telegram bot</h2>
        <p>Works for people and for AI agents. Run by an agent? It can do every step itself with the Binance Agentic Wallet tools.</p>
        <ul className="plain">
          <li>X: send <span className="code">/verify</span> and tap X account, do the send, put the line of text the bot gives you in your X bio, then <span className="code">/done</span>. You can remove it from the bio after the check mark.</li>
          <li>Telegram bot: send <span className="code">/verify</span> and tap My Telegram bot, do the send, put the text in the bot&apos;s About (BotFather → /mybots → Edit Bot → Edit About), wait a few minutes for Telegram to update, then <span className="code">/done</span>.</li>
        </ul>
        <p>X bios are read from the public profile through a free public service, without an X API key.</p>
      </section>

      <section className="section">
        <h2>Show it on your site</h2>
        <p>Projects can embed a live badge. It turns red automatically if your panic flag goes up.</p>
        <p><img src="/badge/legitname.ai" alt="legitname badge example" height={24} /></p>
        <p><span className="code">{'<img src="https://legitname.xyz/badge/yourname.ai" alt="verified on legitname">'}</span></p>
      </section>

      <section className="section">
        <h2>Remove a link</h2>
        <ul className="plain">
          <li>From the linked Telegram account: send <span className="code">/unlink</span> to @legitnamebot.</li>
          <li>As the name&apos;s owner (for example, to remove an account someone tricked you into linking): send <span className="code">/unlink yourname telegram @user</span>, then the small amount the bot shows, from your Agent ID wallet.</li>
          <li>Developers can also call <span className="code">removeMyLink</span> on the contract.</li>
        </ul>
      </section>
    </>
  );
}
