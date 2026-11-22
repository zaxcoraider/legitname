# legitname contracts

`LegitnameRegistry.sol`: links online accounts to Agent ID (`.ai`) holders, plus a public panic flag.

```bash
git submodule update --init --recursive
forge test                                                        # unit tests
BSC_RPC_URL=https://bsc-rpc.publicnode.com forge test --match-contract Fork -vv   # against real BSC state (read-only)
```

Owner powers, trust model and the full design are documented at the top of the contract source.
