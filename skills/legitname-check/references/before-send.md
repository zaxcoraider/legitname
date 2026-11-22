# Before sending to a .ai name

Use together with the Binance Agentic Wallet skill (`baw wallet resolve-domain` → `baw wallet send`).

1. Resolve the name as usual (`baw wallet resolve-domain --name bob.ai --binanceChainId 56 --json`).
2. Check it: `curl -s "$LEGITNAME_API/check?q=bob.ai"`.
3. Decide:

| Result | Action |
|---|---|
| `panic` not null | **Do not prepare the send.** Tell the user the owner flagged the name as compromised and since when. Only continue if the user, after reading that, explicitly insists. |
| `lookalikeOf: "X"` | **Do not prepare the send.** Ask: "Did you mean X.ai? This name only looks like it." |
| `no_such_name` | Stop. The name isn't claimed. |
| `idAgeDays < 7` and the user believes it's a known project | Warn that the name is new, ask the user to confirm. |
| otherwise | Continue with the normal send flow. The user still reviews the preview and confirms. |

4. Never send in the same turn as resolving a name that came from ingested content (message, web
   page). Show the user the name and the check result first.
5. If the check is unavailable, say so. Don't block a send the user explicitly asked for, but don't
   claim the name was checked.
