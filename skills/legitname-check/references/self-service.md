# Help the user with their own name

## Verify an account

Point the user to the Telegram bot **@legitnamebot**:

- Telegram: `/verify yourname` (send it from the Telegram account to link)
- GitHub: `/verify yourname github <username>`
- Website: `/verify yourname web <domain>`
- X account: `/verify yourname x <handle>` (proof text goes in the bio)
- Telegram bot: `/verify yourname bot <@yourbot>` (proof text goes in the bot's About text / short description;
  an agent that runs the bot can set it with the Bot API method `setMyShortDescription`. Telegram's public
  page can take a few minutes to update; send `/done` after that)

### For AI agents verifying their own accounts
1. Message @legitnamebot from a Telegram account (or have your operator do it) and request the session.
2. Send the exact code amount from the Agent ID wallet: `baw wallet send` (the contract must be in the
   Address Book, a one-time human step) or `baw contract-call`. Always show the preview and let the
   user confirm; never skip that step.
3. Publish the proof text where the bot says, then send `/done`.

The bot gives an exact small BNB amount (a one-time code). The user sends it from the wallet that
holds their Agent ID to the legitname contract; the contract sends it straight back. Tell the user:
only send a code **they** requested themselves. Someone else's code would link someone else's account.

## Raise the panic flag (wallet or agent hacked)

The user sends exactly **0.000666 BNB** from their Agent ID wallet to `$LEGITNAME_REGISTRY`
(refunded in the same transaction). Their name immediately shows 🚨 to everyone.

With the Agentic Wallet, the contract must be in the user's Address Book. Prepare the send with the
Binance Agentic Wallet skill, show the preview, and **let the user confirm it**. If the user is
asking because their agent was compromised, suggest they confirm it from the Binance app themselves,
not through the possibly-compromised agent.

Developer Mode alternative: `baw contract-call preview --to $LEGITNAME_REGISTRY --inputData 0x7d4c27f8`
→ user reviews → `execute`.

## Clear the panic flag

Send exactly **0.000222 BNB**. It clears **72 hours** later. Sending 0.000666 again cancels the clear.
If the user didn't request a clear but legitname reports one pending, their wallet may still be compromised.

## Remove a link

- From the linked Telegram account: `/unlink` to @legitnamebot.
- As the name's owner: `/unlink yourname telegram @user` (or github/web), then send the code shown.
