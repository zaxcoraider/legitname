# Read legitname on-chain (no API needed)

Contract: `LegitnameRegistry` at `$LEGITNAME_REGISTRY` on BNB Chain (chain id 56).
Agent ID registry: `0x60B9262456dE011F7d15a54CdD8c48bAaa8B022F`.

| Question | Call |
|---|---|
| Is a name's panic flag up, and how many links? | `statusOfHandle(string handle) → (address holder, bool panicked, uint256 linkCount)` |
| Which name holds an account? | `holderOfLink(bytes32 linkKey) → address`, then Agent ID `handleOf(address) → string` |
| Link key for an account | `computeLinkKey(string platform, string accountId) → bytes32` (platform: telegram/github/web/x; Telegram uses the numeric user id) |

Example with Foundry's `cast` (read-only):

```bash
cast call $LEGITNAME_REGISTRY "statusOfHandle(string)(address,bool,uint256)" bob --rpc-url https://bsc-rpc.publicnode.com
KEY=$(cast call $LEGITNAME_REGISTRY "computeLinkKey(string,string)(bytes32)" github bob-dev --rpc-url https://bsc-rpc.publicnode.com)
H=$(cast call $LEGITNAME_REGISTRY "holderOfLink(bytes32)(address)" $KEY --rpc-url https://bsc-rpc.publicnode.com)
cast call 0x60B9262456dE011F7d15a54CdD8c48bAaa8B022F "handleOf(address)(string)" $H --rpc-url https://bsc-rpc.publicnode.com
```

Use the address only internally to get the name. Report the **name**, never the address.
On-chain data has no Telegram usernames, lookalike flags, or link dates; those come from the API.
