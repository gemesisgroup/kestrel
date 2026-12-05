# 08. REST API, WebSocket, DEV MODE & Excel Export Spec — KESTREL (`$KSTR`)

Базовый URL: `/api/v1`. Аутентификация: `Cookie: kestrel_session=...` (веб) или заголовок `X-Kestrel-Key: kstr_live_...` (API, Tier 2/3).

---

## 1. Публичные и X-Ray эндпоинты (`FREE+`)

| Метод | Путь | Описание |
|---|---|---|
| `GET` | `/health` | Статус БД, Redis, лаг индексатора (`headBlock - indexedBlock`), статус каждого RPC 99901 |
| `POST` | `/auth/nonce` | Получить nonce для EIP-191 входа |
| `POST` | `/auth/verify` | Верифицировать подпись, проверить `balanceOf($KSTR)`, вернуть `{ wallet, tier, kstrBalance }` |
| `GET` | `/xray/:address` | **Бесплатный Wallet X-Ray:** метрики `7d/30d`, `copy_roi_15s_pct`, флаги чистоты, краткое LLM-досье |
| `GET` | `/xray/:address/og.png` | Генерация красивой OG-карточки для шеринга в X/Twitter |
| `GET` | `/leaderboard/public` | Топ-15 чистых кошельков с задержкой 30 минут (витрина для `FREE`) |

---

## 2. Терминал, фильтры и экспорт (`SCOUT+`)

| Метод | Путь | Описание |
|---|---|---|
| `GET` | `/wallets` | Реал-тайм лидерборд с фильтрами: `window`, `minScore`, `minCopyRoi15s`, `minHoldSec`, `minAvgLp`, `minLiveSitePct`, `excludeScammers=true`, `classification`, `launchpad`, `sort`, `page`, `limit` |
| `GET` | `/wallets/:address` | Полная карточка кошелька: все окна (`24h/7d/30d/all`), история закрытых позиций, полное LLM-досье |
| `GET` | `/wallets/:address/trades` | Пагинированная таблица сделок с указанием `entry_price`, `price_plus_15s`, `pool_lp_usd`, `token_has_site` |
| `POST` | `/exports/excel` | Генерация `.xlsx` или `.csv` по текущим фильтрам (поддерживает 2 пресета колонок: `standard` и `fo_compat`) |

### Формат выгрузки Excel / CSV (совместимый с F / O + KESTREL Alpha)
Для трейдеров, привыкших к выгрузке F / O из SPUTNIK, даём пресет `fo_compat` + расширенные столбцы:
- **Лист 1 (`Wallets_Summary`):** `Address | Classification | Copyable_Score | Raw_ROI_% | Copy_ROI_15s_% | Copy_PnL_15s_$ | Winrate_15s_% | Trades_7d | Tokens_7d | Median_Hold_Min | Avg_Entry_LP_$ | Live_Site_% | Rug_Exposure_% | F_First_Seen | O_Outflow_Fresh_Count | LLM_Style_Tag`
- **Лист 2 (`Recent_Clean_Entries`):** последние 200 сделок отобранных кошельков с CA токена, ценой входа, ценой `+15s` и статусом LP.

---

## 3. AI Copilot, Граф и Алерты (`HUNTER+`)

| Метод | Путь | Описание |
|---|---|---|
| `POST` | `/ai/query` | Принимает `{ prompt: string }`, переводит через LLM в `WalletFilterDSL`, возвращает `{ dsl, explanation, wallets[] }` |
| `GET` | `/wallets/:address/graph` | **Fresh-Wallet Funding Graph** (глубина до 2 хопов: `nodes[]`, `edges[]`, пометки `FRESH_SMART_CHILD` и `DEV_LINKED`) |
| `GET/POST/DELETE` | `/alerts` | CRUD подписок на Telegram / Discord / Webhook алерты |

---

## 4. DEV MODE & Live Streams (`APEX / Tier 3`)

- **WebSocket:** `wss://.../api/v1/ws/stream?key=kstr_live_...`
- **Каналы подписки:**
  1. `clean_swaps` — поток сделок кошельков с `copyable_alpha_score >= 70` в реальном времени.
  2. `fresh_wallets` — мгновенное событие при появлении нового кошелька, пополненного от топ-трейдера.
  3. `dev_mode_pools` — каждое новое событие `Initialize` в Uniswap v4 `PoolManager` с автоматическим экспресс-аудитом:
     ```json
     {
       "event": "DEV_POOL_INIT",
       "poolId": "0x...",
       "token": "0x...",
       "symbol": "EXAMPLE",
       "hook": "0x...",
       "launchpad": "montra",
       "deployer": "0x...",
       "deployerRugHistory": 0,
       "bytecodeBytes": 45,
       "initialLpUsd": 18400,
       "smartBuyersFirst60s": [
         { "wallet": "0x...", "copyableScore": 88, "buyUsd": 650, "blocksAfterInit": 14 }
       ]
     }
     ```
- **Управление ключами:** `GET/POST/DELETE /api/v1/keys` (ключ показывается 1 раз при создании, в БД хранится только `SHA256`).
