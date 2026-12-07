<div align="center">

<img src="web/public/brand/scout-icon.svg" alt="legitname logo: Scout" width="120">

# legitname

**Is this really bob.ai?**

Verified accounts, a panic flag and a lookalike alarm for Agent ID (`name.ai`) holders on BNB Chain.<br>
For people, projects and AI agents.

[![Website](https://img.shields.io/badge/website-legitname.xyz-ffd84d?style=flat-square)](https://legitname.xyz)
[![Telegram bot](https://img.shields.io/badge/telegram-@legitnamebot-26A5E4?style=flat-square&logo=telegram&logoColor=white)](https://t.me/legitnamebot)
[![Contract](https://img.shields.io/badge/BNB_Chain_mainnet-source_verified-2ea44f?style=flat-square)](https://bscscan.com/address/0xDEE77C3A85a410092A55d5973989577A63Df76d8#code)
[![Demo video](https://img.shields.io/badge/demo-watch_on_YouTube-FF0000?style=flat-square&logo=youtube&logoColor=white)](https://youtu.be/xMvw96EUs_k)
[![License: MIT](https://img.shields.io/badge/license-MIT-blue?style=flat-square)](LICENSE)

**[▶ Demo video](https://youtu.be/xMvw96EUs_k)** · **[Try it](#try-it)** · [How it works](#how-it-works) · [Agent ID](#how-agent-id-is-used) · [Security](#security-and-owner-powers) · [Contract](#contract-reference) · [API](#api-reference) · [AI agents](#for-ai-agents) · [Run locally](#run-it-locally)

<br>

<a href="https://legitname.xyz"><img src="docs/screenshots/home.png" alt="legitname website: Is this really your-admin.ai?" width="820"></a>

</div>

> [!NOTE]
> Built for the Binance Wallet × BNB Chain Agent ID Hackathon. legitname is independent and is not run by Binance or SPACE ID.

## Try it

**🔍 Check an account or a name.** Type a `@username`, a link or a `name.ai` at **[legitname.xyz](https://legitname.xyz)**, or reply `/check` to any message in a Telegram group that has [@legitnamebot](https://t.me/legitnamebot).

**✅ Verify yourself** (needs an Agent ID). Open [@legitnamebot](https://t.me/legitnamebot), tap Start → **Link my accounts**, then send the tiny BNB amount it shows to the contract from the Agentic Wallet that holds your Agent ID (the normal Send button works; Binance AI Pro works too). The BNB comes straight back in the same transaction; you only pay gas (a fraction of a cent).

**🏷️ Show a live badge on your site.** `<img src="https://legitname.xyz/badge/yourname.ai" alt="verified on legitname">`

<table>
  <tr>
    <th width="50%">✅ The real one</th>
    <th width="50%">❌ The copy</th>
  </tr>
  <tr>
    <td><img src="docs/screenshots/real-card.png" alt="legitname.ai ID card: verified, with its linked Telegram account"></td>
    <td><img src="docs/screenshots/fake-card.png" alt="Check result for an unknown account: not linked to any Agent ID"></td>
  </tr>
  <tr>
    <td>The ID card of a verified name: which accounts really belong to it, how old the Agent ID is, and a QR code to share.</td>
    <td>An account that isn't linked to any Agent ID gets a clear warning, so a copied name and photo aren't enough.</td>
  </tr>
</table>

## The problem

- **Fake admins are the most common crypto scam on Telegram:** a copied photo, a copied name, a lookalike username.
- **An Agent ID is a name, but nothing links it to accounts.** The Agent ID contract only stores *name ↔ address*. There is no way to prove that `bob.ai` owns `@bob` on Telegram, or `bob.com`.
- **When a wallet or agent is hacked, there's no public alarm.** Nobody can say "don't trust messages from my name right now" in a way others can check.

## Features

| Feature | What it does |
|---|---|
| **Verified links** | Prove that a Telegram account, Telegram **bot**, X account, GitHub account or website belongs to your `name.ai`. Works for people and for AI agents. |
| **Check** | Paste a `@username`, a link or a `name.ai` on the website, or use `/check` in Telegram (also by replying to a message). Answer: verified, not linked, or compromised. |
| **Panic flag** | One send turns on a public 🚨 warning for your name, instantly. Clearing it takes 72 hours, so a thief can't quietly undo it. |
| **ID age** | Shows how long ago the Agent ID was claimed: a simple signal against brand-new fake names. |
| **Lookalike alarm** | When someone claims a new Agent ID that imitates a verified project (`iegitname`, `legitname0`, `legitnamesupport`…), the project gets a Telegram alert, and anyone checking the new name sees "LOOKALIKE: this is NOT legitname.ai". |
| **Badge and preview cards** | A live SVG badge for project websites that turns red if the panic flag goes up, and a social preview card for every profile link. |

## How Agent ID is used

Agent ID is not an add-on here; the product doesn't work without it.

1. **The name is the identity being verified.** Every link, check and warning is about a `name.ai`.
2. **Only the holder can act.** The contract calls the Agent ID registry (`handleOf`) on every action. Only the wallet that holds `bob.ai` can send `bob.ai`'s proof code, raise or clear its panic flag, or remove its links.
3. **Soulbound names make verification meaningful.** Agent IDs can't be sold or transferred, so a verified profile can't be bought by a scammer.
4. **Built for the Agentic Wallet as it really is.** Agentic Wallets can't connect to websites or sign plain messages, so most dApp flows don't work for phone users. legitname's core action is a **plain BNB send** that any Agentic Wallet can make from a phone with the normal Send button (or Binance AI Pro): the amount is the command. Developers and agents can call the contract directly (`baw contract-call`).

## How it works

```mermaid
sequenceDiagram
    autonumber
    actor U as Holder of bob.ai
    participant B as @legitnamebot
    participant W as Agentic Wallet
    participant C as LegitnameRegistry
    participant A as Agent ID registry
    participant V as legitname backend (verifier)

    U->>B: /verify bob
    B-->>U: Send exactly 0.000137 BNB (valid 30 min)
    U->>W: "send 0.000137 BNB to the contract"
    W->>C: plain BNB transfer
    C->>A: handleOf(sender)
    A-->>C: "bob"
    C-->>W: refund, same transaction
    C->>V: event Ping(holder, "bob", amount)
    V->>A: ownerOfHandle("bob") == sender?
    V->>C: setLink(holder, keccak256("telegram:<id>"), pingTxHash)
    B-->>U: ✅ Telegram @bob is linked to bob.ai
```

**Other platforms** work the same way, plus a public proof that the backend checks:

| Platform | Where the proof text goes | How it's checked |
|---|---|---|
| Telegram | (none needed) the request comes from the account itself | Telegram user id |
| GitHub | a public gist | GitHub API |
| Website | DNS TXT record or `/.well-known/legitname.txt` | DNS / HTTPS |
| X | the account's bio | public profile via the free fxtwitter API (no X API key; unofficial) |
| Telegram bot | the bot's About text (short description) | the bot's public `t.me/<bot>` page |

AI agents can complete the whole flow themselves: send the proof code with the Binance Agentic Wallet (`baw wallet send`, or `baw contract-call`), publish the proof (a gist, DNS, their X bio, or `setMyShortDescription` for their bot), then send `/done`.

**Special amounts** (sent from the Agent ID wallet; always refunded):

| Amount | Effect |
|---|---|
| `0.000666 BNB` | Panic flag ON, immediately |
| `0.000222 BNB` | Request to clear the flag; it clears 72 hours later. Sending the panic amount again cancels it |
| any other amount ≤ `0.001 BNB` | Proof code for a verification session |

## Security and owner powers

> [!IMPORTANT]
> **There is no withdraw function.** Nobody, including the owner, can move funds out of the contract.

**Funds**
- Every send is refunded in the same transaction. Users only pay gas.
- Sends above 0.001 BNB, and sends from wallets without an Agent ID, revert, so mistakes cost nothing.
- If a refund fails because the sender is a contract that rejects BNB, that dust stays in the contract permanently (`RefundFailed` is emitted).

**Owner powers: the complete list**
- `setVerifier(address)`: replace the backend key that writes account links (for example, if it leaks).
- `setVerifierPaused(bool)`: emergency brake on the backend's link writes. Holder actions (panic, clear, removing your own links) keep working.
- Ownership transfer is two-step (`Ownable2Step`).

The owner **cannot** mint, charge fees, upgrade the contract, withdraw funds, change anyone's panic flag, or write links or records itself.

**Trust model**
- The wallet side of every link is proven on-chain: only the holder's wallet can send its code.
- The account side (Telegram, GitHub, website, X) is checked by the legitname backend (the `verifier`), which writes the link on-chain together with the holder's `Ping` transaction hash, so anyone can audit it.
- Links can always be removed: a linked Telegram account sends `/unlink` to the bot; a name's holder sends `/unlink yourname telegram @user` plus a code from their wallet, or calls `removeMyLink` directly.
- Only a hash of each account is stored on-chain (`linkKey = keccak256("<platform>:<accountId>")`).

**Privacy**
- The website and API never show wallet addresses, and there is no page or endpoint that lists everyone. Lookups go from an account or name to a verification result, never from a name to a wallet.
- Verification is opt-in.

**What a check mark does *not* mean**
- It proves an account belongs to a name. It doesn't prove the person is honest, or that they are one unique human.
- Watch for lookalike names (`bob.ai` vs `b0b.ai`). Always read the name on the result.

**Known risk:** if a scammer tricks a holder into sending a code that the scammer requested, the scammer's account would be linked to the holder's name. The bot warns against this with every code, new links show "linked less than 24 hours ago" for a day, and the holder can remove any link with `/unlink`.

## Contract reference

**`LegitnameRegistry`** · [`0xDEE77C3A85a410092A55d5973989577A63Df76d8`](https://bscscan.com/address/0xDEE77C3A85a410092A55d5973989577A63Df76d8#code) · BNB Chain mainnet (56) · Solidity 0.8.24, OpenZeppelin 5.1 · source verified on BscScan and Sourcify

| Who | Function | What it does |
|---|---|---|
| Holder | `receive()` (plain BNB send) | Proof code, panic or clear, by amount (see above). Refunds in the same transaction |
| Holder | `setPanic()` / `requestClear()` | Same as the special amounts, for developers and agents |
| Holder | `removeMyLink(bytes32 linkKey)` | Remove one of your own links |
| Holder | `setRecord(bytes32 key, string value)` | Store a short public record on your name |
| Verifier | `setLink(holder, linkKey, proofRef)` / `removeLink(linkKey)` | Write or remove a checked account link (pausable by the owner) |
| Owner | `setVerifier(address)` / `setVerifierPaused(bool)` | See [owner powers](#security-and-owner-powers) |
| Anyone | `statusOfHandle(string)`, `isPanicked(address)`, `linksOf(address)`, `record(address, bytes32)`, `computeLinkKey(platform, accountId)` | Read-only views |

Events: `Ping`, `PanicSet`, `PanicClearRequested`, `LinkSet`, `LinkRemoved`, `RecordSet`, `VerifierChanged`, `VerifierPausedSet`, `RefundFailed`.

Agent ID registry used: [`0x60B9262456dE011F7d15a54CdD8c48bAaa8B022F`](https://bscscan.com/address/0x60B9262456dE011F7d15a54CdD8c48bAaa8B022F) (`HandleRegistry`): `handleOf(address)`, `ownerOfHandle(string)`, `balanceOf(address)`.

## API reference

Public, read-only, no key needed. Base URL: `https://legitname.xyz/api`

| Endpoint | Returns |
|---|---|
| `GET /check?q=<@username, link or name.ai>` | `status` (`verified`, `not_linked`, `no_such_name` or `bad_query`), the name, its links, `panic` (non-null means the name is flagged as compromised), `idAgeDays`, and `lookalikeOf` if the name imitates a verified project |
| `GET /profile/<name>.ai` | The profile shown on the website |
| `GET /stats` | Counts of holders, links and verified projects |
| `GET /activity` | Recent anonymous activity (no names or addresses) |
| `GET /health` | `{"ok":true}` |

```bash
curl -s "https://legitname.xyz/api/check?q=legitname.ai"
```

Badges and cards: `https://legitname.xyz/badge/<name>.ai` (SVG) · `https://legitname.xyz/<name>.ai/opengraph-image` (PNG).

## For AI agents

[`skills/legitname-check/`](skills/legitname-check/SKILL.md) is an Agent Skill in the same format as Binance's skills hub. It teaches an agent to:

- check a `name.ai` before sending funds, and **stop** on a panic flag or a lookalike;
- check "official" accounts and links found in messages;
- help its user verify themselves or raise their panic flag.

It only reads, and it never skips the wallet's own preview and the user's confirmation.

## Run it locally

Requirements: Node 22.5+, [Foundry](https://getfoundry.sh).

```bash
git clone --recurse-submodules https://github.com/zaxcoraider/legitname
cd legitname

# Contracts: 41 unit tests, plus 6 fork tests against real BNB Chain state (read-only)
cd contracts && forge test --no-match-contract Fork
BSC_RPC_URL=https://bsc-rpc.publicnode.com forge test --match-contract Fork -vv
cd ..

# Backend: 41 tests
cd backend && npm install && npm test && cd ..

# Website
cd web && npm install && npm run dev
```

<details>
<summary><b>Full end-to-end run on a local fork of BNB Chain</b> (nothing touches mainnet)</summary>

```bash
anvil --fork-url https://bsc-rpc.publicnode.com --port 8546

# Deploy with anvil's public test account #0 (local only)
cd contracts && forge create src/LegitnameRegistry.sol:LegitnameRegistry \
  --rpc-url http://127.0.0.1:8546 --broadcast \
  --private-key 0xac0974bec39a17e36ba4a6b4d238ff944bacb478cbed5efcae784d7bf4f2ff80 \
  --constructor-args 0x60B9262456dE011F7d15a54CdD8c48bAaa8B022F \
    0x70997970C51812dc3A010C7d01b50e0d17dc79C8 0xf39Fd6e51aad88F6F4ce6aB8827279cffFb92266

cd ../backend && REGISTRY=<deployed address> npx tsx scripts/e2e-fork.ts
```

Backend settings (environment variables, see `backend/src/config.ts`): `REGISTRY_ADDRESS`, `BSC_RPC_URL`, `VERIFIER_PRIVATE_KEY`, `TELEGRAM_BOT_TOKEN`, `DB_PATH`, `API_PORT`. Never commit a `.env` file.

</details>

**Repository layout**

```
contracts/   Foundry project: LegitnameRegistry.sol, unit tests and BNB Chain fork tests
backend/     Node + TypeScript: event poller, sessions, proof checks, check API, Telegram bot
web/         Next.js website: check, profile pages, verify guide, safety page, badges, cards
skills/      Agent Skill for AI agents (legitname-check)
```

## Counting users

The contract rejects senders without an Agent ID, so every successful transaction to it comes from an Agent ID holder. Anyone can recount unique users straight from the chain, without trusting legitname's backend:

```bash
cd backend && npm install
REGISTRY=0xDEE77C3A85a410092A55d5973989577A63Df76d8 FROM_BLOCK=135445313 npx tsx scripts/count-users.ts --names
```

It reads the contract's events from a BNB Chain RPC (use a full-history RPC for old blocks), confirms each transaction's sender, keeps unique senders, checks each one against the Agent ID registry (`balanceOf`), and counts those whose first transaction falls inside the hackathon Submission Period (2026-11-18 08:00 → 2026-12-09 08:00 UTC).

## Limitations

- **The account side is checked off-chain** by the legitname backend. Every link is auditable on-chain (it carries the holder's `Ping` transaction), but you trust the verifier to have checked the account correctly.
- **X checks use an unofficial public API** (fxtwitter) because the official X API isn't free.
- **Telegram usernames can change hands.** The bot follows renames it sees and warns when a username hasn't been seen for 7+ days; replying `/check` to a message (which uses the account's permanent id) is always the sure check.
- **Lookalike protection covers names that verified a website** (projects and brands). Common first names produce too many harmless matches to protect everyone.

## Roadmap

- **Group guard:** the bot warns when someone in a group copies a verified admin's name.
- **Official statements:** "our only contract is 0x…", checkable by anyone. The contract already stores records (`setRecord`); the website and bot views are next.

## License

[MIT](LICENSE)
