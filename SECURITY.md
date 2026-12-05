# Security & Honesty Architecture — KESTREL (`$KSTR`)

KESTREL is engineered from day one around **verifiable on-chain honesty** and **zero-custody security**.

## 1. Zero-Custody Access (`$KSTR` Token-Gating)
- KESTREL **never** requests private keys, seed phrases, ERC-20 `approve` transactions, or token transfers/staking contracts.
- Authentication uses standard **EIP-191 (SIWE)** read-only signatures verified server-side via `viem.verifyMessage` plus read-only `ERC20.balanceOf($KSTR)` on a dedicated Elysium `99901` Auth RPC.
- Users keep 100% custody of their `$KSTR` tokens at all times.

## 2. Strict Chain Isolation (Elysium `99901` Only)
- `RpcPoolManager` enforces `eth_chainId === 99901` (`0x1863d`) on every RPC node at startup.
- Any node returning a mismatched chain ID (e.g., Vulcan Forged `1339`, HyperEVM `999`, BSC `56`) is immediately disabled.

## 3. Deterministic Math vs. LLM Separation
- **LLMs never compute PnL and never execute raw SQL.**
- All FIFO PnL, `+5s / +15s / +60s` Copyable Alpha slippage math, and 7-rule Anti-Scam filtering run deterministically in TypeScript + PostgreSQL.
- AI Copilot outputs are strictly validated against Zod (`WalletFilterDSLSchema`) before building parameterized Drizzle ORM queries.

## 4. API Keys & Secret Hygiene
- Issued API keys (`kstr_live_...`) are shown **once** on creation and stored exclusively as `SHA256` digests.
- `.env` is excluded via `.gitignore`; no private secrets are bundled into `apps/web`.

## 5. Honest Analytical Scope
- KESTREL is an analytical terminal. Historical wallet PnL and Copyable Alpha scores do **not** guarantee future performance.
- Pre-launch sample datasets are explicitly labeled on-screen until live PostgreSQL backfill is attached.

## Reporting a Vulnerability
Please open a private security advisory on GitHub or contact the maintainers directly before public disclosure.
