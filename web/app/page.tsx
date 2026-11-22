import Link from "next/link";
import { Checker } from "../components/Checker";
import { Stats } from "../components/Stats";
import { TypeLoop } from "../components/TypeLoop";
import { Reveal, Item, Rise, Spotlight } from "../components/Motion";
import { FakeVsReal } from "../components/FakeVsReal";
import { Scramble } from "../components/Scramble";
import { ActivityLog } from "../components/ActivityLog";
import { LiveScout } from "../components/LiveScout";
import { Tilt } from "../components/Tilt";
import { HowItWorks } from "../components/HowItWorks";
import { BOT, PANIC_AMOUNT, CLEAR_AMOUNT } from "../lib/config";

export default function Home() {
  return (
    <>
      <section className="hero">
        <Spotlight />
        <div className="hero-head">
          <div>
            <p className="tag">verification for Agent ID · BNB Chain</p>
            <h1 className="typing" aria-label="Is this really bob.ai?">
              <span aria-hidden="true"><TypeLoop prefix="Is this really " words={["bob.ai", "your-admin.ai", "your-project.ai", "legitname.ai"]} suffix="?" /></span>
              <span className="cursor" aria-hidden="true" />
            </h1>
            <p className="lede">
              Paste the Telegram, X or GitHub account, website, or Agent ID that&apos;s talking to you.
              legitname checks it on-chain and tells you <strong>if it truly belongs to that name</strong>.
            </p>
          </div>
          <div className="hero-scout"><LiveScout size={260} /></div>
        </div>
        <Rise>
          <Tilt>
            <Checker />
          </Tilt>
        </Rise>
        <Stats />
      </section>

      <Reveal as="section" className="section demo">
        <Item className="demo-text">
          <h2><span className="c">00</span><Scramble text="Same name. Same photo. One is fake." /></h2>
          <p>Scammers copy an admin&apos;s name and picture. legitname checks which account is actually linked to the project&apos;s Agent ID, on-chain.</p>
        </Item>
        <Item><FakeVsReal /></Item>
      </Reveal>

      <Reveal as="section" className="section">
        <Item as="h2"><span className="c">01</span><Scramble text="Prove your accounts are yours" /></Item>
        <Item as="p">
          Fake admins copy your photo and your name. Link your accounts to your Agent ID once, and anyone can see in
          seconds which one is <strong>really you</strong>.
        </Item>
        <Item><HowItWorks /></Item>
        <ol className="steps row">
          <Item as="li"><strong>Message @{BOT}</strong>Send <span className="code">/verify yourname</span> on Telegram.</Item>
          <Item as="li"><strong>Send the tiny amount it shows</strong>From your Agent ID wallet with Binance AI Pro. It comes straight back.</Item>
          <Item as="li"><strong>You&apos;re verified</strong>Your Telegram shows a check mark for <span className="code">yourname.ai</span>, on-chain.</Item>
        </ol>
        <Item className="actions">
          <Link className="btn" href="/verify">Get verified</Link>
          <a className="btn ghost" href={`https://t.me/${BOT}`}>Open @{BOT}</a>
        </Item>
      </Reveal>

      <Reveal as="section" className="section split">
        <Item className="panel red">
          <h2><span className="c">!!</span><Scramble text="Hacked? Warn everyone" /></h2>
          <p>
            Send <span className="code">{PANIC_AMOUNT} BNB</span> from your Agent ID wallet. Your name shows
            <strong style={{ color: "var(--fake)" }}> COMPROMISED</strong> to every person, app and AI agent that checks it, instantly.
          </p>
          <p>
            Clear it with <span className="code">{CLEAR_AMOUNT} BNB</span>. It takes 72 hours, so a thief can&apos;t quietly undo your warning.
          </p>
        </Item>
        <Item className="panel">
          <h2><span className="c">&gt;_</span><Scramble text="For projects" /></h2>
          <p>
            Verify your team&apos;s accounts and website. Add @{BOT} to your group: members reply
            <span className="code">/check</span> to any &ldquo;admin&rdquo; and see the truth.
          </p>
          <p>Someone claims a lookalike of your name, like <span className="code">yourname0.ai</span>? You get an alert.</p>
        </Item>
      </Reveal>

      <Reveal as="section" className="section">
        <Item as="h2"><span className="c">//</span><Scramble text="Built for AI agents too" /></Item>
        <Item as="p">
          Agents read legitname before they send money to a <strong>name.ai</strong>: compromised names and lookalikes are
          stopped and shown to you first. Open source, on-chain, free.
        </Item>
        <Item><ActivityLog /></Item>
      </Reveal>
    </>
  );
}
