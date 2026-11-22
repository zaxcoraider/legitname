import type { Metadata } from "next";
import { REGISTRY, PANIC_AMOUNT, CLEAR_AMOUNT } from "../../lib/config";

export const metadata: Metadata = { title: "Safety and owner powers | legitname" };

export default function Safety() {
  return (
    <>
      <section className="hero">
        <h1>What we can and can&apos;t do</h1>
        <p className="lede">legitname is open source. Here is everything the contract lets anyone do, in plain words.</p>
      </section>

      <section className="section" style={{ marginTop: 24 }}>
        <h2>Your money</h2>
        <ul className="plain">
          <li>Every send to legitname is returned in the same transaction. You only pay gas.</li>
          <li>Sends over 0.001 BNB, or from a wallet without an Agent ID, are rejected, so mistakes cost nothing.</li>
          <li>There is no withdraw function. Nobody, including us, can take funds from the contract.</li>
          <li>legitname never asks for your seed phrase, private key, or a login code. Nobody from legitname will DM you first.</li>
        </ul>
      </section>

      <section className="section">
        <h2>Owner powers (the complete list)</h2>
        <ul className="plain">
          <li>Change the backend key that writes account links (for example, if it ever leaks).</li>
          <li>Pause the backend&apos;s link writing in an emergency. Your own actions (panic, clear, removing links) still work.</li>
        </ul>
        <p>The owner can&apos;t mint anything, charge fees, upgrade the contract, change your panic flag, or write links itself.</p>
      </section>

      <section className="section">
        <h2>What we trust and what we don&apos;t</h2>
        <ul className="plain">
          <li>Your wallet side is proven on-chain: only the wallet holding a name can send its code.</li>
          <li>The account side (Telegram, GitHub, website) is checked by our backend, then written on-chain with a link to your send, so anyone can audit it.</li>
          <li>Only a fingerprint (hash) of each account is stored on-chain, not the username itself.</li>
          <li>We never show wallet addresses, and there&apos;s no page listing everyone.</li>
        </ul>
      </section>

      <section className="section">
        <h2>The panic flag</h2>
        <p>
          <span className="code">{PANIC_AMOUNT} BNB</span> turns it on at once. <span className="code">{CLEAR_AMOUNT} BNB</span> asks to
          turn it off, which happens 72 hours later. Sending the panic amount again cancels a clear, so if a thief tries
          to remove your warning, you can stop them.
        </p>
      </section>

      <section className="section">
        <h2>Limits</h2>
        <ul className="plain">
          <li>A check mark proves who owns an account. It doesn&apos;t prove they&apos;re honest, or that they&apos;re one real person.</li>
          <li>Watch for lookalike names (bob.ai vs b0b.ai). Always read the name on the result.</li>
          <li>legitname is independent and not run by Binance or SPACE ID.</li>
        </ul>
        <p>Contract: <span className="code">{REGISTRY}</span></p>
      </section>
    </>
  );
}
