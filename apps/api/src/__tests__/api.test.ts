import { beforeAll, afterAll, describe, expect, it } from 'vitest';
import ExcelJS from 'exceljs';
import { privateKeyToAccount } from 'viem/accounts';
import type { FastifyInstance } from 'fastify';
import { buildServer } from '../server.js';
import type { KestrelMemoryStore } from '../data-store.js';

describe('Phase 3: Fastify 5 API, SIWE Auth, $KSTR Gate, AI DSL & Excel F/O', () => {
  let app: FastifyInstance;
  let store: KestrelMemoryStore;

  beforeAll(async () => {
    process.env.DEV_BYPASS_TOKEN_GATE = 'true';
    process.env.LLM_API_KEY = '';
    const built = await buildServer();
    app = built.app;
    store = built.store;
    await app.ready();
  });

  afterAll(async () => {
    await app.close();
  });

  it('1. GET /api/v1/health confirms Elysium chainId 99901', async () => {
    const res = await app.inject({ method: 'GET', url: '/api/v1/health' });
    expect(res.statusCode).toBe(200);
    const body = res.json();
    expect(body.status).toBe('ok');
    expect(body.chainId).toBe(99901);
  });

  it('2. completes full EIP-191 SIWE auth flow (nonce -> real viem signature -> verify)', async () => {
    const account = privateKeyToAccount(
      '0x0123456789abcdef0123456789abcdef0123456789abcdef0123456789abcdef'
    );
    const nonceRes = await app.inject({
      method: 'POST',
      url: '/api/v1/auth/nonce',
      payload: { wallet: account.address },
    });
    expect(nonceRes.statusCode).toBe(200);
    const { message } = nonceRes.json();

    const signature = await account.signMessage({ message });
    const verifyRes = await app.inject({
      method: 'POST',
      url: '/api/v1/auth/verify',
      payload: { wallet: account.address, message, signature },
    });
    expect(verifyRes.statusCode).toBe(200);
    const verified = verifyRes.json();
    expect(verified.wallet).toBe(account.address.toLowerCase());
    expect(verified.chainId).toBe(99901);
    expect(verifyRes.headers['set-cookie']).toBeDefined();
  });

  it('3. enforces tier gating: FREE gets 403 on /wallets and /exports/excel', async () => {
    const walletsRes = await app.inject({ method: 'GET', url: '/api/v1/wallets' });
    expect(walletsRes.statusCode).toBe(403);
    expect(walletsRes.json().requiredTier).toBe('SCOUT');

    const excelRes = await app.inject({ method: 'POST', url: '/api/v1/exports/excel' });
    expect(excelRes.statusCode).toBe(403);
    expect(excelRes.json().requiredTier).toBe('SCOUT');
  });

  it('4. allows FREE Wallet X-Ray and returns deterministic fallback LLM dossier', async () => {
    const res = await app.inject({
      method: 'GET',
      url: '/api/v1/xray/0x71c49a20b3e7f8c1d4a5b6c7d8e9f01234568f2a',
    });
    expect(res.statusCode).toBe(200);
    const body = res.json();
    expect(body.wallet.copyableAlphaScore).toBe(93);
    expect(body.dossier.style_tag).toBe('LIVE_APP_SWING');
    expect(body.dossier.strengths.length).toBeGreaterThan(0);
  });

  it('5. validates WalletFilterDSL on POST /api/v1/ai/query for HUNTER tier', async () => {
    const denied = await app.inject({
      method: 'POST',
      url: '/api/v1/ai/query',
      headers: { 'x-kestrel-dev-tier': 'SCOUT' },
      payload: { prompt: 'Найди кошельки с живым сайтом и ROI 50%' },
    });
    expect(denied.statusCode).toBe(403);

    const allowed = await app.inject({
      method: 'POST',
      url: '/api/v1/ai/query',
      headers: { 'x-kestrel-dev-tier': 'HUNTER' },
      payload: { prompt: 'Найди кошельки с живым сайтом и ROI 50%' },
    });
    expect(allowed.statusCode).toBe(200);
    const body = allowed.json();
    expect(body.dsl.exclude_scammers).toBe(true);
    expect(body.dsl.min_pct_live_site).toBe(75);
    expect(body.dsl.min_copy_roi_15s_pct).toBe(50);
    expect(body.wallets.length).toBeGreaterThan(0);
  });

  it('6. generates valid non-empty .xlsx buffer with Wallets_Summary + Recent_Clean_Entries', async () => {
    const res = await app.inject({
      method: 'POST',
      url: '/api/v1/exports/excel',
      headers: { 'x-kestrel-dev-tier': 'SCOUT' },
      payload: { format: 'xlsx', preset: 'fo_compat', excludeScammers: true },
    });
    expect(res.statusCode).toBe(200);
    expect(res.rawPayload.length).toBeGreaterThan(1000);
    expect(res.rawPayload[0]).toBe(0x50); // 'P'
    expect(res.rawPayload[1]).toBe(0x4b); // 'K' (ZIP/XLSX magic bytes)

    const wb = new ExcelJS.Workbook();
    await wb.xlsx.load(res.rawPayload as unknown as ArrayBuffer);
    expect(wb.worksheets.map((s) => s.name)).toEqual([
      'Wallets_Summary',
      'Recent_Clean_Entries',
    ]);
    expect(wb.getWorksheet('Wallets_Summary')!.rowCount).toBeGreaterThan(2);
  });

  it('7. stores API keys strictly as SHA256 hash and shows raw key once', async () => {
    const createRes = await app.inject({
      method: 'POST',
      url: '/api/v1/keys',
      headers: { 'x-kestrel-dev-tier': 'APEX' },
      payload: { label: 'Trading Bot' },
    });
    expect(createRes.statusCode).toBe(201);
    const { apiKey, record } = createRes.json();
    expect(apiKey.startsWith('kstr_live_')).toBe(true);
    const stored = store.apiKeys.get(record.id);
    expect(stored?.keyHash).toHaveLength(64);
    expect(stored?.keyHash).not.toBe(apiKey);

    // Key authenticates APEX endpoint directly
    const devRes = await app.inject({
      method: 'GET',
      url: '/api/v1/dev/pools',
      headers: { 'x-kestrel-key': apiKey },
    });
    expect(devRes.statusCode).toBe(200);
    expect(devRes.json().pools.length).toBeGreaterThan(0);
  });
});
