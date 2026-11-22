# Check an account, link, or name

```bash
curl -s "$LEGITNAME_API/check?q=<urlencoded query>"
```

Accepted queries:

| Query | Example |
|---|---|
| Agent ID | `bob.ai` |
| Telegram | `@bob`, `t.me/bob` |
| X | `x.com/bob` |
| GitHub | `github.com/bob-dev` |
| Telegram bot | `@bob_agent_bot`, `t.me/bob_agent_bot` |
| Website | `bob.com`, `https://bob.com/path` |

Example response:

```json
{
  "status": "verified",
  "query": "@bob",
  "handle": "bob",
  "matched": { "platform": "telegram", "label": "@bob", "linkedAt": 1795345740, "fresh": false },
  "links": [{ "platform": "telegram", "label": "@bob", "linkedAt": 1795345740, "fresh": false }],
  "panic": null,
  "idAgeDays": 34,
  "lookalikeOf": null
}
```

How to report it to the user (plain words, name first):

- verified: "✅ Telegram @bob belongs to bob.ai (Agent ID claimed 34 days ago). This proves ownership, not honesty."
- not_linked: "❌ @bob_support is not linked to any Agent ID on legitname. Treat its 'official' claim as unproven."
- lookalike: "⚠️ iegitname.ai is NOT legitname.ai. It only looks similar."
- panic: "🚨 bob.ai's owner says their wallet or agent may be hacked. Don't send money or trust its messages."

Telegram usernames can change. If you have the sender's numeric Telegram user id (e.g. from a bot
update), query `tg:<id>`. It can't be faked by copying a display name.

Rate limit: about 60 checks per minute per IP. On HTTP 429 wait and retry once; on other errors
use [onchain.md](onchain.md) or tell the user the check is unavailable. Never treat "unavailable" as "verified".
