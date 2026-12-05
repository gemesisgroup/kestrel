<p align="center">
  <img src=".github/assets/kestrel-header.svg" alt="KESTREL ($KSTR) — Copyable Alpha Terminal on Kinetiq Elysium L2 (99901)" width="100%" />
</p>

<p align="center">
  <img src="https://img.shields.io/badge/Network-Kinetiq%20Elysium%2099901-22C55E?style=for-the-badge&logo=ethereum&logoColor=white" alt="Elysium 99901" />
  <img src="https://img.shields.io/badge/Tests-30%2F30%20Passing-3B82F6?style=for-the-badge" alt="30/30 Tests Passing" />
  <img src="https://img.shields.io/badge/Custody-Zero%20Custody%20(EIP--191)-10B981?style=for-the-badge" alt="Zero Custody" />
  <img src="https://img.shields.io/badge/License-MIT-6366F1?style=for-the-badge" alt="MIT License" />
</p>

<p align="center">
  <strong>Hover above the noise. Copy only what's real.</strong><br/>
  Deterministic smart-money analytics, <code>+5s / +15s / +60s</code> Copyable Alpha, Fresh-Wallet Funding Graph, Hybrid Zod LLM Investigator, and 100ms <code>PoolManager</code> DEV MODE — built strictly for <strong>Kinetiq Elysium L2 (Chain ID <code>99901</code>, gas <code>HYPE</code>)</strong>.
</p>

---

<p align="center">
  <img src=".github/assets/hero-live.gif" alt="KESTREL Live 3D Isometric Signal Field" width="94%" />
</p>

---

## Why KESTREL Exists (Raw PnL Lies)

70–85% of "top PnL wallets" in standard crypto screeners are **0-block snipers, MEV sandwich bots, dev-funded insiders, or thin-LP wash churners**. A human follower copying them 15 seconds later absorbs `-25%` to `-60%` in slippage.

**KESTREL simulates real follower execution** with latency delays (`+5s`, `+15s`, `+60s`) and conservative pool-depth slippage (`$500 / max(pool_lp_usd, $1,000)`):

<p align="center">
  <img src=".github/assets/copyable-alpha-live.svg" alt="Copyable Pro vs 0-Block Sniper Latency Degradation" width="100%" />
</p>

---

## Core Technology Stack & Product Preview

| Smart-Money Terminal (`/terminal`) | Instant Wallet X-Ray (`/wallet/[address]`) |
| :---: | :---: |
| <img src=".github/assets/terminal-preview.png" alt="KESTREL Smart-Money Terminal" width="100%" /> | <img src=".github/assets/wallet-xray-preview.png" alt="KESTREL Wallet X-Ray & LLM Dossier" width="100%" /> |

### 5 Deterministic + Hybrid Engines Under the Hood
1. **Multi-RPC Elysium `99901` Indexer (`apps/indexer`)** — Strict `eth_chainId === 99901` hard gate, Uniswap v4 `PoolManager` (`Initialize`, `Swap`, `ModifyLiquidity`) decoding, `LP_DRAINED` (>80% removal) detection, reorg rollback (`indexed_blocks`), DexScreener metadata/live-site verification, and platform ticker clone detection.
2. **Copyable Alpha & 7-Rule Anti-Scam Engine (`apps/scorer`)** — Excludes `RUG_DEPLOYER`, `DEV_LINKED`, `ZERO_BLOCK_SNIPER`, `MEV_SANDWICH_BOT`, `WASH_CHURN_BOT`, `THIN_LP_GAMBLER`, and `INSUFFICIENT_SAMPLE`. Honest **FIFO PnL** ignores `UNTRACKED_INFLOW` (free airdrops/transfers never inflate ROI).
3. **Fresh-Wallet Funding Graph (`funding_edges`)** — 2-hop traversal across native `HYPE`, `WHYPE`, `USDC`, and `KNTQ` inflows (public bridges excluded) to catch `FRESH_SMART_CHILD` wallets funded by proven top traders.
4. **Hybrid LLM Layer (`apps/api/src/llm`)** — LLMs **never** calculate PnL and **never** emit raw SQL. Models receive pre-computed metrics and return strict Zod-validated `WalletDossierSchema` and `WalletFilterDSLSchema` objects (with deterministic fallback when `LLM_API_KEY` is unset).
5. **Fastify 5 REST + WebSocket API & Excel F/O Exports (`apps/api`)** — Real `.xlsx` workbooks (`Wallets_Summary` + `Recent_Clean_Entries`, `standard` & `fo_compat` presets), `SHA256`-hashed API keys, live `DEV MODE` WebSocket streams, and Edge `1200×630` X/Twitter OG cards (`/api/og/wallet/[address]`).

---

## `$KSTR` Utility Access Tiers (100% Non-Custodial)

No monthly fiat burn. No staking contracts. No token `approve`. Hold `$KSTR` in your own wallet + sign a read-only **EIP-191 SIWE** message (`balanceOf` verified server-side on Elysium `99901`).

| Capability | `FREE` | `SCOUT` (Tier 1) | `HUNTER` (Tier 2) | `APEX / DEV` (Tier 3) |
| --- | :---: | :---: | :---: | :---: |
| **Instant Wallet X-Ray** (`0x...`) | Up to 20/day | Unlimited | Unlimited | Unlimited |
| **Clean Leaderboard** | Top-15 (30m delay) | **Real-Time** | **Real-Time** | **Real-Time** |
| **Copyable Alpha Filters (`+5s/+15s/+60s`)** | View only | Full Filters | Full Filters | Full Filters |
| **Excel `.xlsx` / CSV (`F/O` Preset)** | — | Up to 1,000 rows | Up to 5,000 rows | Unlimited |
| **AI Copilot (Natural Language → Zod DSL)** | — | — | 30 queries/day | 150 queries/day |
| **Fresh-Wallet Funding Graph & Alerts** | — | 5 alerts | Full Graph + 50 alerts | Full Graph + 250 alerts |
| **DEV MODE (`PoolManager` 100ms WS) + API Keys** | — | — | Read-Only API | **Full Real-Time WS & API** |

---

## Verified On-Chain Contracts (Elysium `99901`)

| Role | Contract | Verified Elysium `99901` Address |
| --- | --- | --- |
| **Core DEX Singleton** | Uniswap v4 `PoolManager` | `0xE2e105d3F7209A9DA11f83cCf3E7398a753823F1` |
| **Wrapped Native Gas** | `WHYPE` | `0xbA876237B0F021A6c6D852d6c26E107997cC5E81` |
| **Stable Quote** | `USDC` | `0xb47c4c8f73f009cc0c0d3f92b388d13e293f0b65` |
| **Platform Token** | `KNTQ` | `0xe45a355d9e9cad2ad85f2d03e3ee3102a036acf0` |
| **Liquid Staking** | `kHYPE` | `0x248888d396a546a69a188f3deb476964e581e9d0` |

---

## Architecture

```text
kestrel/
├── packages/
│   ├── shared/     # Chain 99901 config, PoolManager/ERC20 ABIs, Zod schemas, Multi-RPC Pool
│   └── db/         # Drizzle ORM 11-table PostgreSQL schema & SQL migrations
├── apps/
│   ├── indexer/    # 4-stream PoolManager, DexScreener, Funding Graph & Reorg worker
│   ├── scorer/     # 7-rule Anti-Scam, FIFO PnL, Copyable Alpha (+5s/+15s/+60s) & Graph scorer
│   ├── api/        # Fastify 5 REST + WebSocket, EIP-191 SIWE, ExcelJS F/O, Hybrid LLM
│   └── web/        # Next.js 15 App Router UI (Linear Insights aesthetic, wagmi/viem, Edge OG)
└── docs/           # Full modular system specification (01..10)
```

---

## Quick Start (3 Commands)

```bash
# 1. Start PostgreSQL 16 + Redis 7
docker compose up -d

# 2. Apply Drizzle SQL migrations
pnpm db:migrate

# 3. Launch Web (:3000), API (:4000), Indexer & Scorer
pnpm dev
```

Verify live Elysium `99901` RPC connectivity and run the full verification suite:

```bash
pnpm verify:rpc     # Confirms eth_chainId === 99901 & live head block
pnpm typecheck      # 8/8 workspace tasks
pnpm test           # 30/30 Vitest unit & Fastify integration tests
```

---

## Honesty, Security & Disclaimers

- See [SECURITY.md](SECURITY.md) for full details on zero-custody EIP-191 auth, `SHA256` API keys, strict `99901` chain enforcement, and parameterized Drizzle queries.
- **No Guaranteed Returns:** KESTREL is an analytical tool. Historical PnL and Copyable Alpha scores do not guarantee future profits, and `$KSTR` is strictly a utility access token.
- **Pre-Launch Transparency:** Prior to live PostgreSQL backfill and `$KSTR` TGE, demo/sample datasets are clearly labeled on-screen and `DEV_BYPASS_TOKEN_GATE=true` is used strictly for local testing.
