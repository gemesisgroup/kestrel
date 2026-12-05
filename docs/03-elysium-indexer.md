# 03. Elysium 99901 Indexer & On-Chain Data Spec — KESTREL (`$KSTR`)

## 1. Идентификация сети (Hard Gate)
- **Сеть:** Kinetiq Elysium L2 (Arbitrum Orbit Rollup)
- **Chain ID:** `99901` (`0x1863d`)
- **Нативный газ:** `HYPE` (18 decimals)
- **Целевое время блока:** ~`100ms` (до ~10 блоков/сек; фактический темп измеряется по `block.timestamp`)
- **Primary RPC:** `https://rpc.elysium.kinetiq.xyz`
- **Жёсткое правило:** На каждом запуске индексатора вызывается `eth_chainId`. Если ответ `!== 99901` — немедленный `process.exit(1)`.

---

## 2. Базовые верифицированные контракты Elysium 99901

| Роль | Тикер / Название | Адрес (Elysium 99901) | Примечание |
|---|---|---|---|
| **Core DEX** | Uniswap v4 `PoolManager` | `0xe2e105d3...` *(подставляется полный 42-символьный адрес из Bitquery/docs при инициализации env)* | Главный источник событий `Initialize`, `Swap`, `ModifyLiquidity` |
| **Stable Quote** | `USDC` | `0xb47c4c8f73f009cc0c0d3f92b388d13e293f0b65` | Основная стейбл-котировка |
| **Platform Quote** | `KNTQ` | `0xe45a355d9e9cad2ad85f2d03e3ee3102a036acf0` | Базовый актив экосистемы Kinetiq (исключить клоны по CA!) |
| **Liquid Staking** | `kHYPE` | `0x248888d396a546a69a188f3deb476964e581e9d0` | Стейкнутый HYPE |
| **Wrapped Gas** | `WHYPE` | Конфигурируется из `ELYSIUM_WHYPE_ADDRESS` (проверяется через `symbol()` + `decimals()`) | Обёрнутый газ для пулов |
| **Launchpads / Hooks** | Montra, Eleos, Ascend, BOXA, Volta, Kleos | Автоматическое обнаружение через поле `hooks` в событии `Initialize` | Не привязаны к статическому белому списку — индексируем **любой** новый хук |

---

## 3. Пайплайн индексации (4 независимых потока)

### Поток A: Uniswap v4 `PoolManager` Events (`eth_getLogs`)
Подписываемся на 3 ключевых топика `PoolManager`:
1. **`Initialize(bytes32 indexed id, address indexed currency0, address indexed currency1, uint24 fee, int24 tickSpacing, address hooks, uint160 sqrtPriceX96, int24 tick)`**
   - Регистрирует новый пул в `pools`.
   - Если `currency0` или `currency1` ранее не встречались → асинхронно запрашивает `name()`, `symbol()`, `decimals()`, `totalSupply()`, `eth_getCode()` (размер байткода) и `tx.from` (адрес деплоера пула).
   - Записывает `hook_address` (позволяет автоматически тегировать лаунчпад: Montra / Eleos / Ascend / Custom).
2. **`Swap(bytes32 indexed id, address indexed sender, int128 amount0, int128 amount1, uint160 sqrtPriceX96, uint128 liquidity, int24 tick, uint24 fee)`**
   - **Важно про Uniswap v4:** `sender` в событии `Swap` — это часто роутер/хук, а не конечный трейдер!
   - Чтобы получить **реального трейдера (`trader_address`)**, индексатор берёт `tx.from` транзакции (через батч `eth_getBlockByNumber(blockNum, true)` для блоков, где были `Swap`), а при наличии ERC-20 `Transfer` внутри той же транзакции проверяет реального получателя токена (для умных аккаунтов / AA / мультиколлов).
   - Вычисляет цену пула из `sqrtPriceX96` и конвертирует объём в `HYPE` и `USD` (через скользящий оракул `HYPE/USDC` и `KNTQ/HYPE` из наших же пулов!).
   - Записывает строку в `swaps` с точными `block_number`, `block_timestamp`, `tx_index`, `log_index`, `sqrt_price_x96_after`, `pool_liquidity_after`.
3. **`ModifyLiquidity(bytes32 indexed id, address indexed sender, int24 tickLower, int24 tickUpper, int256 liquidityDelta, bytes32 salt)`**
   - Отслеживает заливки и **выводы ликвидности** (`liquidityDelta < 0`).
   - Если >80% ликвидности выведено за один блок — мгновенно помечает пул флагом `LP_DRAINED` (используется для детекции рагов и DEV MODE).

### Поток B: Внешний мета-обогатитель (Metadata & USD Price Sync)
Раз в 60 секунд воркер обновляет для активных токенов (с торгами за последние 24ч):
- Ссылки на сайт / X / Telegram и флаг `boosts.active` (платный буст ≠ органика!) через DexScreener `/tokens/v1/elysium/{batch30}`.
- HTTP-проверку сайта токена (`has_live_site: boolean`, HTTP 200) — критически сильный сигнал выживаемости на Elysium 99901.
- Кросс-чек цены `HYPE/USD` и `KNTQ/USD`.

### Поток C: Fresh-Wallet Funding Graph (Граф фондирования)
Для каждого нового `trader_address`, который впервые появился в `swaps`:
1. Смотрим первые входящие переводы нативного `HYPE` (из транзакций блоков) и `WHYPE/USDC/KNTQ` (`Transfer` логи).
2. Фиксируем ребро `(funder_address -> funded_address, amount_hype, first_tx_hash, block_timestamp)` в таблице `funding_edges`.
3. Исключаем известные публичные мосты / CEX-выводы / системные релейеры (белый список `known_bridges`), чтобы не склеивать всех пользователей моста в один кластер.
4. Если `funder_address` имеет `copyable_score >= 70` (или связан в 2 хопа с таким адресом) → новый адрес мгновенно получает тег **`FRESH_SMART_CHILD`** и триггерит алерт в Tier 2 (`HUNTER`).

### Поток D: Dev & Bundler Detection
Для каждого нового пула:
- Фиксируем `deployer_address` (создатель ERC-20 и/или вызывающий `Initialize`).
- Помечаем все кошельки, купившие токен в **блоках `T+0..T+3`** (~0–300ms от `Initialize`) или получившие фондирование от `deployer_address` за последние 72 часа → теги `ZERO_BLOCK_SNIPER`, `DEV_CLUSTER`, `BUNDLER`.

---

## 4. Обработка 100ms-блоков, реоргов и бэкфилла
- **Чанкование:** При догоняющем бэкфилле (`backfill`) читаем `eth_getLogs` окнами по `1,000` блоков (с авто-уменьшением при ошибке RPC).
- **Живой режим (`live`):** Опрос `eth_blockNumber` каждые `500ms` (5 блоков за раз) — это даёт субсекундную свежесть при минимальной нагрузке на RPC (~2 req/sec).
- **Безопасность реоргов:** Храним `block_hash` последних 64 блоков в `indexed_blocks`. При несовпадении `parentHash` откатываем `swaps`/`funding_edges` начиная с точки расхождения и переиндексируем.
- **Идемпотентность:** Уникальный ключ свапа `(tx_hash, log_index)` с `ON CONFLICT DO NOTHING` — любой рестарт воркера безопасен.
