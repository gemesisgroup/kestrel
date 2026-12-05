# 10. Step-by-Step Build Roadmap — KESTREL (`$KSTR`)

План разбит на **6 коротких, проверяемых фаз**. Каждая фаза заканчивается рабочим артефактом и чётким критерием готовности (Definition of Done), чтобы разработка шла линейно и без переделок.

---

## Phase 0 — Каркас монорепозитория и локальная БД (День 1)
- Инициализировать `pnpm` workspace + `Turborepo` в `D:\pizda\projects\kestrel\`.
- Поднять `docker-compose.yml` (PostgreSQL 16 + Redis 7).
- Создать `packages/shared` (константы Chain ID `99901`, ABI `PoolManager` / `ERC20`, Zod-схемы, типы тиров) и `packages/db` (Drizzle ORM схема из `04-database-schema.md` + миграции).
- **DoD:** `docker compose up -d && pnpm db:migrate` проходит без ошибок; скрипт проверки `verify-rpc` подтверждает `eth_chainId === 99901` на всех RPC из `.env`.

---

## Phase 1 — Индексатор Elysium 99901 и обогатитель метаданных (Дни 2–3)
- Реализовать `RpcPoolManager` с failover, health-check и защитой от `429`.
- Написать `apps/indexer`:
  - Поток A: `Initialize`, `Swap`, `ModifyLiquidity` из Uniswap v4 `PoolManager` + резолв реального `trader_address` (`tx.from` / `Transfer`).
  - Поток B: мета-обогатитель (DexScreener батчи + HTTP-проверка живого сайта + `is_clone_flag`).
  - Поток C: запись первых входящих переводов в `funding_edges` (с исключением публичных мостов).
- Прогнать бэкфилл за последние 7 дней сети Elysium 99901.
- **DoD:** В таблице `swaps` лежат реальные сделки за 7 дней, `pools` и `tokens` заполнены, живой цикл держит лаг `< 3 сек` от головы цепи.

---

## Phase 2 — Движок Copyable Alpha и Anti-Scam (Дни 4–5)
- Написать `apps/scorer`:
  - Входной анти-скам фильтр (`RUG_DEPLOYER`, `DEV_LINKED`, `ZERO_BLOCK_SNIPER`, `MEV_SANDWICH_BOT`, `WASH_CHURN_BOT`, `THIN_LP_GAMBLER`).
  - Честный FIFO PnL с игнорированием `UNTRACKED_INFLOW` (бесплатных трансферов/аирдропов).
  - Симуляцию **Copyable Alpha (`+5s / +15s / +60s`)** с формулой слиппеджа пула.
  - Расчёт `copyable_alpha_score (0–100)` и `FRESH_SMART_CHILD` связок по `funding_edges`.
- Покрыть математику FIFO и Copyable Alpha юнит-тестами (`vitest`) на синтетических и реальных кейсах Elysium.
- **DoD:** Юнит-тесты зелёные; в `wallet_metrics` посчитан живой лидерборд Elysium 99901, где 0-block снайперы и рагеры отсеяны автоматически.

---

## Phase 3 — Fastify API, EIP-191 Auth, `$KSTR` Gate и Excel F/O (Дни 6–7)
- Реализовать `apps/api`:
  - EIP-191 SIWE авторизация + проверка `balanceOf($KSTR)` через выделенный Auth RPC + кэш в Redis + `DEV_BYPASS_TOKEN_GATE` для локального теста.
  - Эндпоинты `/xray/:address`, `/leaderboard/public`, `/wallets`, `/wallets/:address`, `/wallets/:address/trades`, `/wallets/:address/graph`.
  - Экспорт `.xlsx` / `.csv` (`exceljs`) с пресетами `KESTREL Full` и `F/O Compatible`.
  - WebSocket `/ws/stream` для `clean_swaps`, `fresh_wallets` и `dev_mode_pools` + CRUD API-ключей и Telegram/Webhook алертов.
- **DoD:** Все эндпоинты проходят интеграционные тесты; экспорт `.xlsx` открывается в Excel без ошибок; WebSocket стримит живые пулы в режиме DEV MODE.

---

## Phase 4 — Гибридный LLM-слой и Next.js Фронтенд (Дни 8–11)
- Подключить `LLMClient` + очередь BullMQ для генерации `wallet_llm_dossiers` (с кэшем по `metrics_hash` и дневным лимитом бюджета).
- Реализовать `POST /api/v1/ai/query` (перевод текста в безопасный `WalletFilterDSL` через Zod).
- Собрать `apps/web` (Next.js 15 + Tailwind + wagmi/viem):
  - Главная + мгновенный **Wallet X-Ray** + генератор OG-картинок для X;
  - Страница кошелька с кривой задержки `0s → +5s → +15s → +60s` и LLM-досье;
  - **Smart-Money Terminal** с фильтрами, пресетами, Excel-экспортом и **AI Copilot Drawer**;
  - **Fresh-Wallet Funding Graph**, **DEV MODE** и **API Hub**.
- **DoD:** Все 6 экранов работают на живых данных из Postgres; бесплатный X-Ray открывается за `< 1.5s`; при смене тира кошелька UI корректно открывает/закрывает PRO-блоки.

---

## Phase 5 — Стресс-тест, безопасность и публичный запуск (Дни 12–14)
- Нагрузочный тест API (200 req/sec) и проверка поведения при падении 1 из RPC в пуле.
- Аудит безопасности: проверка отсутствия SQL-инъекций, утечек API-ключей, подделки EIP-191 подписи и обхода `$KSTR` тиров.
- Подстановка финального боевого адреса токена `$KSTR` на Elysium 99901, отключение `DEV_BYPASS_TOKEN_GATE`, деплой на прод-VPS.
- **DoD:** Прод работает 24ч без падений индексатора, OG-карточки Wallet X-Ray корректно рендерятся в X/Twitter, готов публичный анонс.
