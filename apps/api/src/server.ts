import Fastify, { type FastifyInstance } from 'fastify';
import cookie from '@fastify/cookie';
import cors from '@fastify/cors';
import websocket from '@fastify/websocket';
import { z } from 'zod';
import {
  AlertRuleSchema,
  ELYSIUM_CHAIN_ID,
  isValidEvmAddress,
  normalizeAddress,
  WalletFilterDSLSchema,
} from '@kestrel/shared';
import { KestrelMemoryStore } from './data-store.js';
import {
  buildSiweMessage,
  checkKstrBalanceOnChain,
  computeTierFromBalance,
  createSessionToken,
  generateNonce,
  isDevBypassEnabled,
  requireTier,
  resolveRequestAuth,
  verifySiweSignature,
} from './auth/siwe.js';
import { generateWalletsCsv, generateWalletsExcelBuffer } from './exports/excel.js';
import { HybridLLMClient } from './llm/client.js';
import { registerWebSocketStream } from './ws/stream.js';

export interface BuildServerOptions {
  store?: KestrelMemoryStore;
  llm?: HybridLLMClient;
}

export async function buildServer(opts: BuildServerOptions = {}): Promise<{
  app: FastifyInstance;
  store: KestrelMemoryStore;
}> {
  const store = opts.store ?? new KestrelMemoryStore();
  const llm = opts.llm ?? new HybridLLMClient();

  const app = Fastify({ logger: false });

  await app.register(cors, {
    origin: process.env.WEB_ORIGIN ?? 'http://localhost:3000',
    credentials: true,
  });
  await app.register(cookie);
  await app.register(websocket);

  app.addHook('preHandler', async (req) => {
    req.auth = resolveRequestAuth(req, store);
  });

  // 1. Health
  app.get('/api/v1/health', async () => ({
    status: 'ok',
    chainId: ELYSIUM_CHAIN_ID,
    network: 'Kinetiq Elysium L2',
    devBypassTokenGate: isDevBypassEnabled(),
    indexedWallets: store.wallets.size,
    timestamp: new Date().toISOString(),
  }));

  // 2. Auth (EIP-191 SIWE + non-custodial $KSTR balanceOf)
  app.post('/api/v1/auth/nonce', async (req, reply) => {
    const body = z
      .object({ wallet: z.string().refine(isValidEvmAddress, 'Invalid EVM address') })
      .safeParse(req.body);
    if (!body.success) return reply.code(400).send({ error: 'INVALID_WALLET' });

    const wallet = normalizeAddress(body.data.wallet);
    const nonce = generateNonce();
    const issuedAt = new Date().toISOString();
    store.nonces.set(wallet, { nonce, expiresAt: Date.now() + 5 * 60_000 });

    return {
      wallet,
      chainId: ELYSIUM_CHAIN_ID,
      nonce,
      issuedAt,
      message: buildSiweMessage({ wallet, nonce, issuedAt }),
    };
  });

  app.post('/api/v1/auth/verify', async (req, reply) => {
    const body = z
      .object({
        wallet: z.string().refine(isValidEvmAddress),
        message: z.string().min(10),
        signature: z.string().regex(/^0x[a-fA-F0-9]+$/),
      })
      .safeParse(req.body);
    if (!body.success) return reply.code(400).send({ error: 'INVALID_PAYLOAD' });

    const wallet = normalizeAddress(body.data.wallet);
    const stored = store.nonces.get(wallet);
    if (!stored || stored.expiresAt < Date.now() || !body.data.message.includes(stored.nonce)) {
      return reply.code(401).send({ error: 'INVALID_OR_EXPIRED_NONCE' });
    }

    const valid = await verifySiweSignature({
      wallet,
      message: body.data.message,
      signature: body.data.signature as `0x${string}`,
    });
    if (!valid) return reply.code(401).send({ error: 'INVALID_EIP191_SIGNATURE' });

    store.nonces.delete(wallet);

    let kstrBalance = 0;
    try {
      kstrBalance = await checkKstrBalanceOnChain(wallet);
    } catch {
      kstrBalance = 0;
    }

    const tier = computeTierFromBalance(kstrBalance);
    const token = createSessionToken();
    store.sessions.set(token, {
      wallet,
      tier,
      kstrBalance: String(kstrBalance),
      expiresAt: Date.now() + 24 * 3600_000,
    });

    reply.setCookie('kestrel_session', token, {
      httpOnly: true,
      sameSite: 'lax',
      path: '/',
      maxAge: 24 * 3600,
    });

    return { wallet, tier, kstrBalance: String(kstrBalance), chainId: ELYSIUM_CHAIN_ID };
  });

  app.get('/api/v1/auth/me', async (req) => ({
    ...req.auth,
    chainId: ELYSIUM_CHAIN_ID,
    devBypassEnabled: isDevBypassEnabled(),
  }));

  // 3. Free Viral Wallet X-Ray + Public Top-15 Leaderboard (30m delay)
  app.get('/api/v1/xray/:address', async (req, reply) => {
    const { address } = req.params as { address: string };
    if (!isValidEvmAddress(address)) {
      return reply.code(400).send({ error: 'INVALID_EVM_ADDRESS' });
    }

    const wallet = store.getWallet(address);
    if (!wallet) {
      return reply.code(404).send({
        error: 'WALLET_NOT_INDEXED',
        address: address.toLowerCase(),
        message: 'No swaps indexed yet on Elysium 99901 for this address.',
      });
    }

    const hash = llm.computeMetricsHash(wallet);
    let cached = store.dossiers.get(wallet.address);
    if (!cached || cached.metricsHash !== hash) {
      const { dossier } = await llm.generateDossier(wallet);
      cached = { dossier, metricsHash: hash };
      store.dossiers.set(wallet.address, cached);
    }

    return {
      wallet,
      dossier: cached.dossier,
      trades: store.getTrades(wallet.address),
      chainId: ELYSIUM_CHAIN_ID,
    };
  });

  app.get('/api/v1/leaderboard/public', async (_req, reply) => {
    const top15 = store.listWallets({ exclude_scammers: true, limit: 15 });
    reply.header('Cache-Control', 'public, max-age=15, stale-while-revalidate=30');
    return {
      chainId: ELYSIUM_CHAIN_ID,
      delayedMinutes: 30,
      sampleData: true,
      wallets: top15,
    };
  });

  // 4. SCOUT+ Terminal, Wallet Detail, Trades & Excel Export
  app.get('/api/v1/wallets', { preHandler: requireTier('SCOUT') }, async (req) => {
    const q = req.query as Record<string, string | undefined>;
    const dsl = WalletFilterDSLSchema.parse({
      window: q.window ?? '7d',
      exclude_scammers: q.excludeScammers !== 'false',
      min_copyable_score: q.minScore ? Number(q.minScore) : undefined,
      min_copy_roi_15s_pct: q.minCopyRoi15s ? Number(q.minCopyRoi15s) : undefined,
      min_median_hold_sec: q.minHoldSec ? Number(q.minHoldSec) : undefined,
      min_avg_entry_lp_usd: q.minAvgLp ? Number(q.minAvgLp) : undefined,
      min_pct_live_site: q.minLiveSitePct ? Number(q.minLiveSitePct) : undefined,
      classification: q.classification || undefined,
      sort_by: q.sort ?? 'copyable_alpha_score',
      limit: q.limit ? Math.min(100, Number(q.limit)) : 50,
      explanation_ru: 'Terminal filter',
    });

    return {
      chainId: ELYSIUM_CHAIN_ID,
      tier: req.auth.tier,
      wallets: store.listWallets(dsl),
    };
  });

  app.get('/api/v1/wallets/:address', { preHandler: requireTier('SCOUT') }, async (req, reply) => {
    const { address } = req.params as { address: string };
    const wallet = store.getWallet(address);
    if (!wallet) return reply.code(404).send({ error: 'WALLET_NOT_FOUND' });
    const { dossier } = await llm.generateDossier(wallet);
    return { wallet, dossier, trades: store.getTrades(wallet.address) };
  });

  app.get('/api/v1/wallets/:address/trades', { preHandler: requireTier('SCOUT') }, async (req) => {
    const { address } = req.params as { address: string };
    return { wallet: address.toLowerCase(), trades: store.getTrades(address) };
  });

  app.post('/api/v1/exports/excel', { preHandler: requireTier('SCOUT') }, async (req, reply) => {
    const body = z
      .object({
        format: z.enum(['xlsx', 'csv']).default('xlsx'),
        preset: z.enum(['standard', 'fo_compat']).default('standard'),
        excludeScammers: z.boolean().default(true),
      })
      .safeParse(req.body ?? {});

    const cfg = body.success
      ? body.data
      : { format: 'xlsx' as const, preset: 'standard' as const, excludeScammers: true };
    const rows = store.listWallets({ exclude_scammers: cfg.excludeScammers, limit: 100 });

    if (cfg.format === 'csv') {
      const csv = generateWalletsCsv(rows);
      reply.header('Content-Type', 'text/csv; charset=utf-8');
      reply.header('Content-Disposition', 'attachment; filename="kestrel-elysium-99901.csv"');
      return reply.send(csv);
    }

    const buffer = await generateWalletsExcelBuffer(rows, store.trades, cfg.preset);
    reply.header(
      'Content-Type',
      'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet'
    );
    reply.header(
      'Content-Disposition',
      `attachment; filename="kestrel-elysium-99901-${cfg.preset}.xlsx"`
    );
    return reply.send(buffer);
  });

  // 5. HUNTER+ AI Copilot & Fresh-Wallet Funding Graph
  app.post('/api/v1/ai/query', { preHandler: requireTier('HUNTER') }, async (req, reply) => {
    const body = z.object({ prompt: z.string().min(3).max(500) }).safeParse(req.body);
    if (!body.success) return reply.code(400).send({ error: 'INVALID_PROMPT' });

    const { dsl, modelUsed } = await llm.translateCopilotQuery(body.data.prompt);
    const wallets = store.listWallets(dsl);
    return {
      modelUsed,
      dsl,
      explanation: dsl.explanation_ru,
      wallets,
    };
  });

  app.get('/api/v1/wallets/:address/graph', { preHandler: requireTier('HUNTER') }, async (req) => {
    const { address } = req.params as { address: string };
    return store.getFundingGraph(address);
  });

  // 6. Alerts CRUD (SCOUT+)
  app.get('/api/v1/alerts', { preHandler: requireTier('SCOUT') }, async (req) => {
    const owner = req.auth.wallet?.toLowerCase();
    return {
      alerts: [...store.alerts.values()].filter((a) => a.walletAddress === owner),
    };
  });

  app.post('/api/v1/alerts', { preHandler: requireTier('SCOUT') }, async (req, reply) => {
    const body = z
      .object({
        channel: z.enum(['TELEGRAM', 'DISCORD', 'WEBHOOK']),
        targetUrl: z.string().min(3).max(500),
        rule: AlertRuleSchema,
      })
      .safeParse(req.body);
    if (!body.success) return reply.code(400).send({ error: 'INVALID_ALERT', issues: body.error.issues });

    const id = crypto.randomUUID();
    const record = {
      id,
      walletAddress: (req.auth.wallet ?? '0x0000000000000000000000000000000000000000').toLowerCase(),
      channel: body.data.channel,
      targetUrl: body.data.targetUrl,
      ruleJson: body.data.rule as unknown as Record<string, unknown>,
      isActive: true,
      createdAt: new Date().toISOString(),
    };
    store.alerts.set(id, record);
    return reply.code(201).send(record);
  });

  app.delete('/api/v1/alerts/:id', { preHandler: requireTier('SCOUT') }, async (req) => {
    const { id } = req.params as { id: string };
    store.alerts.delete(id);
    return { deleted: true, id };
  });

  // 7. API Keys CRUD (HUNTER+ / APEX) — raw key shown ONCE, SHA256 stored
  app.get('/api/v1/keys', { preHandler: requireTier('HUNTER') }, async (req) => {
    const owner = req.auth.wallet?.toLowerCase();
    return {
      keys: [...store.apiKeys.values()]
        .filter((k) => k.walletAddress === owner)
        .map(({ keyHash: _omit, ...safe }) => safe),
    };
  });

  app.post('/api/v1/keys', { preHandler: requireTier('HUNTER') }, async (req, reply) => {
    const body = z.object({ label: z.string().min(1).max(64).default('Default') }).safeParse(req.body ?? {});
    const label = body.success ? body.data.label : 'Default';
    const owner = req.auth.wallet ?? '0xdev00000000000000000000000000000000099901';
    const { rawKey, record } = store.createApiKey(owner, label);
    const { keyHash: _omit, ...safe } = record;
    return reply.code(201).send({
      apiKey: rawKey,
      warning: 'Save this key now — it will never be shown again. Only SHA256 is stored.',
      record: safe,
    });
  });

  app.delete('/api/v1/keys/:id', { preHandler: requireTier('HUNTER') }, async (req) => {
    const { id } = req.params as { id: string };
    const existing = store.apiKeys.get(id);
    if (existing) existing.isActive = false;
    return { revoked: true, id };
  });

  // 8. DEV MODE REST snapshot + WebSocket live stream (APEX)
  app.get('/api/v1/dev/pools', { preHandler: requireTier('APEX') }, async () => ({
    chainId: ELYSIUM_CHAIN_ID,
    pools: store.devPools,
  }));

  registerWebSocketStream(app, store);

  return { app, store };
}
