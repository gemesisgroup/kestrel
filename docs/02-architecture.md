# 02. System Architecture & Tech Stack — KESTREL (`$KSTR`)

## 1. Архитектурный принцип
**«Детерминированный движок считает — LLM объясняет и фильтрует — фронтенд летает из кэша».**

Ни один HTTP-запрос пользователя с сайта **не должен** дёргать сырой блокчейн-RPC за историей свапов. Все исторические и реал-тайм данные собираются фоновым воркером-индексатором в PostgreSQL, агрегируются в предрасчитанные метрики и отдаются через Fastify API + Redis кэш за `< 50 ms`.

---

## 2. Топология системы

```mermaid
flowchart LR
    subgraph Elysium["Kinetiq Elysium L2 (Chain ID 99901)"]
        RPC1["Primary RPC\nrpc.elysium.kinetiq.xyz"]
        RPC2["Fallback RPC Pool\nAlchemy / QuickNode / Custom"]
        DEX["DexScreener + GeckoTerminal\nMetadata & USD Prices"]
    end

    subgraph Workers["Background Workers (Node.js / TypeScript)"]
        IDX["Block & PoolManager Indexer\neth_getLogs + Native HYPE Transfers"]
        SCORE["Copyable Alpha & Anti-Scam Engine\nCron / Stream Aggregator"]
        LLM["LLM Dossier & Copilot Worker\nStructured JSON + Rate-Limited Queue"]
        ALERT["Alert Dispatcher\nTelegram / Discord / Webhooks"]
    end

    subgraph Storage["Data Layer"]
        PG["PostgreSQL 16 (+ TimescaleDB)\nSwaps, Pools, Wallets, Metrics, Graph"]
        RD["Redis 7\nHot Cache, Tier Cache, PubSub, Queues"]
    end

    subgraph Edge["API & Frontend"]
        API["Fastify REST + WebSocket API\nEIP-191 Auth + $KSTR balanceOf Gate"]
        WEB["Next.js 15 App Router UI\nWallet X-Ray, Terminal, Graph, DEV MODE"]
    end

    RPC1 --> IDX
    RPC2 --> IDX
    DEX --> IDX
    IDX --> PG
    IDX --> RD
    PG --> SCORE
    SCORE --> PG
    SCORE --> RD
    PG --> LLM
    LLM --> PG
    RD --> ALERT
    PG --> API
    RD --> API
    API --> WEB
```

---

## 3. Технологический стек (оптимизирован под быструю разработку и высокую нагрузку)

| Слой | Технология | Почему именно она |
|---|---|---|
| **Монорепозиторий** | `pnpm workspaces` + `Turborepo` | Общие TypeScript-типы (`packages/shared`) между индексатором, API и фронтендом |
| **Индексатор и воркеры** | `Node.js 22` + `TypeScript` + `viem` | `viem` нативно и быстро декодирует ABI событий Uniswap v4, поддерживает `fallback([http(rpc1), http(rpc2)])` |
| **База данных** | `PostgreSQL 16` (+ `TimescaleDB` опционально для партиций `swaps`) + `Drizzle ORM` | Типобезопасный SQL, отличная работа с оконными функциями, рекурсивными CTE для графа фондирования и JSONB |
| **Кэш и очереди** | `Redis 7` + `BullMQ` | Кэширование `balanceOf($KSTR)`, дедупликация алертов, очередь LLM-задач с лимитом бюджета |
| **API сервер** | `Fastify 5` + `@fastify/websocket` + `Zod` | Низкий оверхед, нативная валидация схем, быстрая генерация `.xlsx` (`exceljs`) |
| **LLM-провайдер** | Абстракция `LLMClient` (поддержка OpenRouter / Claude / Gemini / OpenAI) | Не привязаны к одному вендору; дешёвые быстрые модели для досье + сильная модель для AI-поиска |
| **Фронтенд** | `Next.js 15` (App Router) + `Tailwind CSS` + `TanStack Table` + `wagmi/viem` | Быстрый SSR для бесплатных страниц `Wallet X-Ray` (SEO + OG-картинки в X), виртуализированные таблицы |
| **Инфраструктура (MVP)** | `Docker Compose` (1 VPS 8 vCPU / 16–32 GB RAM + NVMe SSD) | Просто деплоить, стоимость < \$60/мес, без вендор-лока облаков |

---

## 4. Структура репозитория (`D:\pizda\projects\kestrel`)

```text
kestrel/
├── README.md
├── docs/                       # База знаний (01..10)
├── docker-compose.yml          # Postgres 16, Redis 7
├── package.json                # pnpm workspace root
├── packages/
│   ├── shared/                 # Chain 99901 config, ABI, Zod schemas, Tier rules, Copyable Alpha types
│   └── db/                     # Drizzle schema, migrations, SQL queries
├── apps/
│   ├── indexer/                # RPC PoolManager/ERC20/HYPE indexer + Funding Graph builder
│   ├── scorer/                 # Copyable Alpha (+5s/+15s/+60s), Anti-Scam, Trust Score engine
│   ├── api/                    # Fastify REST + WS + EIP-191 Auth + $KSTR Gate + Excel Export + LLM Copilot
│   └── web/                    # Next.js 15 frontend (X-Ray, Terminal, Graph, DEV MODE, API Hub)
└── scripts/                    # Backfill scripts, RPC benchmark, seed/test fixtures
```

---

## 5. Стратегия работы с пулом RPC (Multi-RPC Failover)
Так как пользователь хочет надёжное подключение ко многим RPC без единой точки отказа:
1. **Конфигурируемый пул `ELYSIUM_RPC_URLS`** (список URL через запятую):
   - Primary: `https://rpc.elysium.kinetiq.xyz`
   - Secondary: Alchemy Elysium RPC (`99901`), QuickNode / GetBlock / резервный собственный узел.
2. **Умный роутер (`RpcPoolManager`):**
   - При старте проверяет `eth_chainId === 0x1863d (99901)` на **каждом** RPC. Любой RPC, вернувший не `99901`, жёстко отключается (защита от случайного подключения к Vulcan 1339 или HyperEVM 999).
   - Хранит метрики каждого узла: `latencyMs`, `errorRate`, `lastBlockNumber`, `rateLimitedUntil`.
   - При получении `429` или таймаута автоматически переключает чанк `eth_getLogs` на следующий здоровый RPC с экспоненциальным backoff и адаптивным уменьшением `blockRange` (например, `2000 → 500 → 100` блоков).
3. **Разделение трафика:**
   - **Write/Index pool** (для `eth_getLogs` и блоков) изолирован от **Auth pool** (для мгновенных `eth_call balanceOf($KSTR)` при логине юзеров), чтобы тяжёлый бэкфилл никогда не тормозил вход на сайт.
