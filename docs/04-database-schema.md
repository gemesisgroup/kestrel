# 04. PostgreSQL Database Schema (DDL) — KESTREL (`$KSTR`)

Все таблицы рассчитаны на **PostgreSQL 16** (с опциональным расширением TimescaleDB для гипертаблицы `swaps`). Все адреса хранятся в **lowercase hex** (`0x...`, 42 символа).

---

## 1. Состояние индексатора и метаданные сети

```sql
CREATE TABLE indexed_blocks (
    block_number    BIGINT PRIMARY KEY,
    block_hash      CHAR(66) NOT NULL,
    parent_hash     CHAR(66) NOT NULL,
    block_timestamp TIMESTAMPTZ NOT NULL,
    indexed_at      TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE TABLE tokens (
    address         CHAR(42) PRIMARY KEY,
    symbol          VARCHAR(32) NOT NULL DEFAULT '',
    name            VARCHAR(128) NOT NULL DEFAULT '',
    decimals        SMALLINT NOT NULL DEFAULT 18,
    total_supply    NUMERIC(78, 0),
    bytecode_bytes  INTEGER NOT NULL DEFAULT 0,
    deployer        CHAR(42),
    created_block   BIGINT,
    created_at      TIMESTAMPTZ,
    website_url     TEXT,
    has_live_site   BOOLEAN NOT NULL DEFAULT FALSE,
    socials_json    JSONB NOT NULL DEFAULT '[]'::jsonb,
    dex_boosts      INTEGER NOT NULL DEFAULT 0,
    is_platform     BOOLEAN NOT NULL DEFAULT FALSE, -- USDC, KNTQ, kHYPE, WHYPE
    is_clone_flag   BOOLEAN NOT NULL DEFAULT FALSE, -- имитация тикера KNTQ/USDC/etc.
    is_rugged       BOOLEAN NOT NULL DEFAULT FALSE, -- LP слита >90% до <$1K
    current_price_usd NUMERIC(38, 18),
    current_lp_usd    NUMERIC(20, 2),
    volume_24h_usd    NUMERIC(20, 2),
    updated_at      TIMESTAMPTZ NOT NULL DEFAULT NOW()
);
CREATE INDEX idx_tokens_symbol ON tokens (UPPER(symbol));
CREATE INDEX idx_tokens_deployer ON tokens (deployer);
```

---

## 2. Пулы Uniswap v4 и сырые свапы

```sql
CREATE TABLE pools (
    pool_id         CHAR(66) PRIMARY KEY,           -- bytes32 Uniswap v4 PoolId
    token_address   CHAR(42) NOT NULL REFERENCES tokens(address),
    quote_address   CHAR(42) NOT NULL,              -- HYPE/WHYPE/KNTQ/USDC
    hook_address    CHAR(42) NOT NULL,
    launchpad_tag   VARCHAR(32) NOT NULL DEFAULT 'unknown', -- montra/eleos/ascend/boxa/volta/custom
    fee_tier        INTEGER NOT NULL,
    tick_spacing    INTEGER NOT NULL,
    init_block      BIGINT NOT NULL,
    init_timestamp  TIMESTAMPTZ NOT NULL,
    init_tx_hash    CHAR(66) NOT NULL,
    lp_drained      BOOLEAN NOT NULL DEFAULT FALSE,
    lp_drained_at   TIMESTAMPTZ,
    liquidity_usd   NUMERIC(20, 2) NOT NULL DEFAULT 0,
    updated_at      TIMESTAMPTZ NOT NULL DEFAULT NOW()
);
CREATE INDEX idx_pools_token ON pools (token_address);
CREATE INDEX idx_pools_hook ON pools (hook_address);
CREATE INDEX idx_pools_init_ts ON pools (init_timestamp DESC);

CREATE TABLE swaps (
    id              BIGSERIAL,
    tx_hash         CHAR(66) NOT NULL,
    log_index       INTEGER NOT NULL,
    block_number    BIGINT NOT NULL,
    block_timestamp TIMESTAMPTZ NOT NULL,
    pool_id         CHAR(66) NOT NULL REFERENCES pools(pool_id),
    token_address   CHAR(42) NOT NULL,
    trader_address  CHAR(42) NOT NULL,              -- реальный tx.from / конечный получатель
    side            VARCHAR(4) NOT NULL CHECK (side IN ('BUY', 'SELL')),
    amount_token    NUMERIC(38, 18) NOT NULL,
    amount_quote    NUMERIC(38, 18) NOT NULL,
    amount_usd      NUMERIC(20, 4) NOT NULL,
    price_usd       NUMERIC(38, 18) NOT NULL,
    pool_lp_usd     NUMERIC(20, 2) NOT NULL,        -- LP пула на момент свапа
    blocks_since_init INTEGER NOT NULL DEFAULT 0,   -- для детекции 0-block снайперов
    PRIMARY KEY (block_timestamp, id),
    UNIQUE (block_timestamp, tx_hash, log_index)
);
CREATE INDEX idx_swaps_trader_ts ON swaps (trader_address, block_timestamp DESC);
CREATE INDEX idx_swaps_token_ts ON swaps (token_address, block_timestamp DESC);
CREATE INDEX idx_swaps_pool_ts ON swaps (pool_id, block_timestamp DESC);
```

---

## 3. Кошельки, предрасчитанные метрики Copyable Alpha и анти-скам

```sql
CREATE TABLE wallets (
    address             CHAR(42) PRIMARY KEY,
    first_seen_at       TIMESTAMPTZ NOT NULL,
    last_active_at      TIMESTAMPTZ NOT NULL,
    -- Классификация и анти-скам флаги (обновляются движком скоринга)
    classification      VARCHAR(24) NOT NULL DEFAULT 'UNRANKED',
        -- CLEAN_HUMAN | COPYABLE_PRO | SNIPER_BOT | MEV_BOT | DEV_LINKED | WASH_TRADER | RUG_DEPLOYER | FRESH_SMART_CHILD
    is_excluded         BOOLEAN NOT NULL DEFAULT FALSE, -- TRUE = вычищен на входе (рагер/бот/скамер)
    exclude_reasons     TEXT[] NOT NULL DEFAULT '{}',
    -- Связь с кластером / свежим кошельком
    parent_wallet       CHAR(42),
    cluster_id          UUID,
    updated_at          TIMESTAMPTZ NOT NULL DEFAULT NOW()
);
CREATE INDEX idx_wallets_class ON wallets (classification) WHERE is_excluded = FALSE;
CREATE INDEX idx_wallets_parent ON wallets (parent_wallet) WHERE parent_wallet IS NOT NULL;

CREATE TABLE wallet_metrics (
    wallet_address          CHAR(42) NOT NULL REFERENCES wallets(address),
    window_key              VARCHAR(8) NOT NULL CHECK (window_key IN ('24h', '7d', '30d', 'all')),
    -- Базовая статистика
    trades_count            INTEGER NOT NULL DEFAULT 0,
    tokens_traded           INTEGER NOT NULL DEFAULT 0,
    total_buy_usd           NUMERIC(20, 2) NOT NULL DEFAULT 0,
    total_sell_usd          NUMERIC(20, 2) NOT NULL DEFAULT 0,
    realized_pnl_usd        NUMERIC(20, 2) NOT NULL DEFAULT 0,
    unrealized_pnl_usd      NUMERIC(20, 2) NOT NULL DEFAULT 0,
    roi_pct                 NUMERIC(12, 2) NOT NULL DEFAULT 0,
    winrate_pct             NUMERIC(6, 2) NOT NULL DEFAULT 0,
    median_hold_sec         INTEGER NOT NULL DEFAULT 0,
    max_drawdown_pct        NUMERIC(6, 2) NOT NULL DEFAULT 0,
    -- KILLER METRIC: Copyable Alpha (симуляция входа с задержкой)
    copy_pnl_5s_usd         NUMERIC(20, 2) NOT NULL DEFAULT 0,
    copy_roi_5s_pct         NUMERIC(12, 2) NOT NULL DEFAULT 0,
    copy_pnl_15s_usd        NUMERIC(20, 2) NOT NULL DEFAULT 0,
    copy_roi_15s_pct        NUMERIC(12, 2) NOT NULL DEFAULT 0,
    copy_pnl_60s_usd        NUMERIC(20, 2) NOT NULL DEFAULT 0,
    copy_roi_60s_pct        NUMERIC(12, 2) NOT NULL DEFAULT 0,
    copy_winrate_15s_pct    NUMERIC(6, 2) NOT NULL DEFAULT 0,
    -- Качество торгуемых токенов
    pct_trades_live_site    NUMERIC(5, 2) NOT NULL DEFAULT 0, -- % сделок в токенах с живым сайтом
    pct_trades_rugged       NUMERIC(5, 2) NOT NULL DEFAULT 0, -- % сделок в рагах
    avg_entry_lp_usd        NUMERIC(20, 2) NOT NULL DEFAULT 0,
    zero_block_buy_ratio    NUMERIC(5, 2) NOT NULL DEFAULT 0, -- % покупок в блоках T+0..T+3
    -- Итоговый скор
    copyable_alpha_score    SMALLINT NOT NULL DEFAULT 0,      -- 0..100
    trust_score             SMALLINT NOT NULL DEFAULT 0,      -- 0..100
    computed_at             TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    PRIMARY KEY (wallet_address, window_key)
);
CREATE INDEX idx_wm_leaderboard ON wallet_metrics (window_key, copyable_alpha_score DESC, copy_pnl_15s_usd DESC);
```

---

## 4. Граф фондирования (Fresh-Wallet Graph) и LLM-досье

```sql
CREATE TABLE funding_edges (
    id              BIGSERIAL PRIMARY KEY,
    funder_address  CHAR(42) NOT NULL,
    funded_address  CHAR(42) NOT NULL,
    asset_symbol    VARCHAR(16) NOT NULL DEFAULT 'HYPE',
    amount_usd      NUMERIC(20, 2) NOT NULL,
    tx_hash         CHAR(66) NOT NULL UNIQUE,
    block_timestamp TIMESTAMPTZ NOT NULL
);
CREATE INDEX idx_funding_funder ON funding_edges (funder_address, block_timestamp DESC);
CREATE INDEX idx_funding_funded ON funding_edges (funded_address);

CREATE TABLE wallet_llm_dossiers (
    wallet_address  CHAR(42) PRIMARY KEY REFERENCES wallets(address),
    model_used      VARCHAR(64) NOT NULL,
    style_tag       VARCHAR(48) NOT NULL, -- e.g. 'LIVE_APP_SWING', 'EARLY_LAUNCHPAD_SCOUT'
    summary_ru      TEXT NOT NULL,
    summary_en      TEXT NOT NULL,
    strengths       JSONB NOT NULL,       -- string[]
    mistakes_risks  JSONB NOT NULL,       -- string[]
    when_to_copy    TEXT NOT NULL,
    when_not_to_copy TEXT NOT NULL,
    metrics_hash    CHAR(64) NOT NULL,    -- SHA256 входных цифр (не перегенерируем, если цифры не менялись)
    generated_at    TIMESTAMPTZ NOT NULL DEFAULT NOW()
);
```

---

## 5. Пользователи, `$KSTR` тиры, алерты и API-ключи

```sql
CREATE TABLE users (
    wallet_address  CHAR(42) PRIMARY KEY,
    kstr_balance    NUMERIC(38, 18) NOT NULL DEFAULT 0,
    tier            VARCHAR(16) NOT NULL DEFAULT 'FREE', -- FREE | SCOUT | HUNTER | APEX
    tier_checked_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    telegram_chat_id VARCHAR(64),
    created_at      TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE TABLE api_keys (
    id              UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    wallet_address  CHAR(42) NOT NULL REFERENCES users(wallet_address),
    key_hash        CHAR(64) NOT NULL UNIQUE, -- храним только SHA256 от ключа!
    key_prefix      VARCHAR(12) NOT NULL,
    label           VARCHAR(64) NOT NULL DEFAULT 'Default',
    is_active       BOOLEAN NOT NULL DEFAULT TRUE,
    last_used_at    TIMESTAMPTZ,
    created_at      TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE TABLE alert_subscriptions (
    id              UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    wallet_address  CHAR(42) NOT NULL REFERENCES users(wallet_address),
    channel         VARCHAR(16) NOT NULL CHECK (channel IN ('TELEGRAM', 'DISCORD', 'WEBHOOK')),
    target_url      TEXT NOT NULL,
    rule_json       JSONB NOT NULL, -- {"type":"wallet_buy","targets":["0x..."],"min_usd":200,"min_lp":15000}
    is_active       BOOLEAN NOT NULL DEFAULT TRUE,
    created_at      TIMESTAMPTZ NOT NULL DEFAULT NOW()
);
```
