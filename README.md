# legitname

**Is this really bob.ai?**

legitname lets every Agent ID holder (`name.ai` on BNB Chain) prove which Telegram, GitHub, X accounts and websites are theirs, and raise a public "compromised" flag if their wallet or agent is hacked. Anyone, any group bot, and any AI agent can then check a name or an account in seconds.

- Website: https://legitname.xyz
- Telegram bot: [@legitnamebot](https://t.me/legitnamebot)
- Contract (BNB Chain mainnet): [`0xDEE77C3A85a410092A55d5973989577A63Df76d8`](https://bscscan.com/address/0xDEE77C3A85a410092A55d5973989577A63Df76d8#code) (source verified)

> Built for the Binance Wallet × BNB Chain Agent ID Hackathon. legitname is independent and is not run by Binance or SPACE ID.

## Try it (2 minutes)

- **Check someone:** type a `@username`, a link or a `name.ai` at [legitname.xyz](https://legitname.xyz), or send `/check @username` to [@legitnamebot](https://t.me/legitnamebot).
- **Verify yourself** (needs an Agent ID): send `/verify yourname` to [@legitnamebot](https://t.me/legitnamebot), then send the tiny BNB amount it shows to the contract with Binance AI Pro. The BNB comes straight back; you only pay gas (a fraction of a cent).

---

## The problem

- Fake admins and fake "support" accounts are the most common crypto scam on Telegram: copied photo, copied name, a lookalike username.
- An Agent ID is a name, but the Agent ID contract only stores *name ↔ address*. There's no way to prove that `bob.ai` owns `@bob` on Telegram, or `bob.com`.
- When an agent or wallet is hacked, there's no public way to say "don't trust messages from my name right now".

## What legitname does

| Feature | What it means for users |
|---|---|
| **Verified links** | Prove that a Telegram account, Telegram **bot**, X account, GitHub account or website belongs to your `name.ai`. Works for people and for AI agents. |
| **Check** | Paste a `@username`, a link, or `name.ai` on the website, or `/check` in Telegram (also by replying to a message). Answer: verified, not linked, or compromised. |
| **Panic flag** | One send turns on a public 🚨 warning for your name, instantly. Clearing it takes 72 hours, so a thief can't quietly undo it. |
| **ID age** | Shows how long ago the Agent ID was claimed, a simple signal against brand-new fake names. |
| **Lookalike alarm** | When a new Agent ID is claimed that imitates a verified project (`iegitname`, `legitname0`, `legitnamesupport`…), the project gets a Telegram alert, and anyone checking the fake name sees "LOOKALIKE: this is NOT legitname.ai". |

## How Agent ID is used (and why it's essential)

1. **The name is the identity being verified.** Every link, check and warning is about a `name.ai`.
2. **Only the holder can act.** The contract calls the Agent ID registry (`handleOf`) on every action: only the wallet that holds `bob.ai` can send `bob.ai`'s proof code, raise or clear its panic flag, or remove its links.
3. **Soulbound names make verification meaningful.** Agent IDs can't be sold or transferred, so a verified profile can't be bought by a scammer.
4. **Built for the Agentic Wallet as it really is.** Agentic Wallets can't connect to websites and can't sign plain messages, so most dApp flows don't work for phone users. legitname's core action is a **plain BNB send** that Binance AI Pro can do from a phone; the amount is the command. Developers and agents can call the contract directly (`baw contract-call`).

## How it works

```
 Phone (Binance AI Pro)  ──"send 0.000137 BNB"──▶  LegitnameRegistry (BNB Chain)
                                                     │ checks the sender holds an Agent ID
                                                     │ reads the amount: proof code / panic / clear
                                                     │ refunds the BNB in the same transaction
                                                     ▼ emits Ping / PanicSet / PanicClearRequested
 Telegram bot ◀──▶ Backend (verifier) ── matches the code to a session, checks the account side,
 Website ◀── read-only API ──┘              writes the link on-chain (setLink)
```

**Linking Telegram, step by step**

1. The user sends `/verify bob` to the bot from their Telegram account. The bot replies with a unique amount, e.g. `0.000137 BNB`, valid for 30 minutes.
2. From the wallet that holds `bob.ai`, the user sends exactly that amount to the contract with Binance AI Pro. The contract checks the sender holds an Agent ID, emits `Ping`, and **sends the BNB straight back** in the same transaction.
3. The backend sees the `Ping`, confirms the sender is `ownerOfHandle("bob")` and the amount matches the open session, then calls `setLink(holder, keccak256("telegram:<user id>"), pingTxHash)`.
4. Anyone checking `@bob` now sees "Telegram @bob belongs to bob.ai".

GitHub, websites, X accounts and Telegram bots work the same way, plus a public proof:

| Platform | Where the proof text goes | How it's checked |
|---|---|---|
| GitHub | a public gist | GitHub API |
| Website | DNS TXT record or `/.well-known/legitname.txt` | DNS / HTTPS |
| X | the account's bio | public profile via the free fxtwitter API (no X API key; unofficial) |
| Telegram bot | the bot's About text (short description) | the bot's public `t.me/<bot>` page (must be a bot page; Telegram may take a few minutes to update it) |

AI agents can complete the whole flow themselves: send the proof code with the Binance Agentic Wallet (`baw wallet send` to the contract in the Address Book, or `baw contract-call`), publish the proof (gist, DNS, bio via their X tooling, or `setMyShortDescription` for their bot), then send `/done`.

**Special amounts** (sent from the Agent ID wallet; always refunded):

| Amount | Effect |
|---|---|
| `0.000666 BNB` | Panic flag ON, immediately |
| `0.000222 BNB` | Request to clear the flag; it clears 72 hours later. Sending the panic amount again cancels it |
| any other amount ≤ 0.001 BNB | Proof code for a verification session |

## Security and owner powers

**Funds**
- Every send is refunded in the same transaction. Users only pay gas.
- Sends above 0.001 BNB, and sends from wallets without an Agent ID, revert, so mistakes cost nothing.
- **There is no withdraw function.** Nobody, including the owner, can move funds out of the contract. (If a refund fails because the sender is a contract that rejects BNB, that dust stays in the contract permanently.)

**Owner powers, the complete list**
- `setVerifier(address)`: replace the backend key that writes account links (for example, if it leaks).
- `setVerifierPaused(bool)`: emergency brake on the backend's link writes. Holder actions (panic, clear, removing your own links) keep working.
- Ownership transfer is two-step (`Ownable2Step`).

The owner **cannot**: mint, charge fees, upgrade the contract, withdraw funds, change anyone's panic flag, or write links or records itself.

**Trust model**
- The wallet side of every link is proven on-chain: only the holder's wallet can send its code.
- The account side (Telegram, GitHub, website) is checked by the legitname backend (the `verifier`), which then writes the link on-chain together with the holder's `Ping` transaction hash, so anyone can audit it.
- Links can always be removed: a linked Telegram account sends `/unlink` to the bot; a name's owner sends `/unlink yourname telegram @user` plus a code from their wallet (phone-friendly), or calls `removeMyLink` directly.
- Only a hash of each account is stored on-chain (`linkKey = keccak256("<platform>:<accountId>")`).

**Privacy**
- The website and API never show wallet addresses, and there is no page or endpoint that lists everyone. Lookups go from an account or name to a verification result, never from a name to a wallet.
- Verification is opt-in.

**What a check mark does *not* mean**
- It proves an account belongs to a name. It doesn't prove the person is honest, or that they're one unique human.
- Watch for lookalike names (`bob.ai` vs `b0b.ai`). Always read the name on the result.

**Known risk:** if someone tricks a holder into sending a code that the scammer requested, the scammer's account would be linked to the holder's name. The bot warns against this on every code, links show "linked less than 24 hours ago" for a day, and the holder can remove any link with `/unlink`.

## Badge for project websites

Projects can show a live status badge that turns red automatically if their panic flag goes up:

```html
<img src="https://legitname.xyz/badge/yourname.ai" alt="verified on legitname">
```

Profile links (`legitname.xyz/yourname.ai`) also get a social preview card with the current status.

## Lookalike detection

Each handle is reduced to a "skeleton": look-alike characters are folded (`0→o`, `1→l`, `i→l`, `5→s`, `rn→m`…), padding words are stripped (`official`, `support`, `admin`, `team`, `real`…), trailing digits and doubled letters are removed. A new name whose skeleton matches a protected name's skeleton (or is one edit away, for names of 6+ letters) is a lookalike.

Only names that verified a **website** (projects and brands) are protected. On real Agent ID data, common first names produce many harmless matches (people share names), while well-known brand names already have several similar-looking claims.

## For AI agents

`skills/legitname-check/` is an Agent Skill in the same format as Binance's skills hub. It teaches an agent to check a `name.ai` before sending funds (stop on panic or lookalike), to check "official" accounts and links found in messages, and to help a user verify themselves or raise their panic flag. It only reads, and it never skips the wallet's own preview and the user's confirmation.

## Repository layout

```
contracts/   Foundry project: LegitnameRegistry.sol + unit and BNB Chain fork tests
backend/     Node + TypeScript: event poller, sessions, proof checks, check API, Telegram bot
web/         Next.js website: check, profile pages, verify guide, safety page
skills/      Agent Skill for AI agents (legitname-check)
```

## Run it locally

Requirements: Node 22.5+, [Foundry](https://getfoundry.sh).

```bash
git clone --recurse-submodules https://github.com/zaxcoraider/legitname
cd legitname

# contracts
cd contracts && forge test
BSC_RPC_URL=https://bsc-rpc.publicnode.com forge test --match-contract Fork -vv   # uses real BNB Chain state, read-only
cd ..

# local end-to-end on a fork of BNB Chain (nothing touches mainnet)
anvil --fork-url https://bsc-rpc.publicnode.com --port 8546
# deploy with anvil's first test account (local only):
cd contracts && forge create src/LegitnameRegistry.sol:LegitnameRegistry \
  --rpc-url http://127.0.0.1:8546 --broadcast \
  --private-key 0xac0974bec39a17e36ba4a6b4d238ff944bacb478cbed5efcae784d7bf4f2ff80 \
  --constructor-args 0x60B9262456dE011F7d15a54CdD8c48bAaa8B022F \
    0x70997970C51812dc3A010C7d01b50e0d17dc79C8 0xf39Fd6e51aad88F6F4ce6aB8827279cffFb92266
cd ../backend && npm install && npm test
REGISTRY=<deployed address> npx tsx scripts/e2e-fork.ts

# website
cd ../web && npm install && npm run dev
```

Backend settings (environment variables, see `backend/src/config.ts`): `REGISTRY_ADDRESS`, `BSC_RPC_URL`, `VERIFIER_PRIVATE_KEY`, `TELEGRAM_BOT_TOKEN`, `DB_PATH`, `API_PORT`. Never commit a `.env` file.

## Counting users (anyone can verify)

The contract rejects senders without an Agent ID, so every successful transaction to it comes from an Agent ID holder. To recount unique users straight from the chain, without trusting legitname's backend:

```bash
cd backend && npm install
REGISTRY=0xDEE77C3A85a410092A55d5973989577A63Df76d8 FROM_BLOCK=135445313 npx tsx scripts/count-users.ts --names
```

It reads the contract's events from a BNB Chain RPC (use an archive/full-history RPC for old blocks), confirms each transaction's sender, keeps unique senders, checks each one against the Agent ID registry (`balanceOf`), and counts those whose first transaction falls inside the hackathon Submission Period (2026-11-18 08:00 → 2026-12-09 08:00 UTC). With a paid Etherscan V2 plan (`ETHERSCAN_API_KEY`) it can use the explorer's full transaction list instead.

## Agent ID contract used

`0x60B9262456dE011F7d15a54CdD8c48bAaa8B022F` on BNB Chain (`HandleRegistry`): `handleOf(address)`, `ownerOfHandle(string)`, `balanceOf(address)`.

## Roadmap

- Group guard: the bot warns when someone in a group copies a verified admin's name.
- Official statements: "our only contract is 0x…", checkable by anyone.

## License

MIT
