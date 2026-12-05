import { createPublicClient, http, type PublicClient } from 'viem';
import { ELYSIUM_CHAIN_ID, elysium99901 } from './chain.js';

export interface RpcNodeHealth {
  url: string;
  healthy: boolean;
  chainIdVerified: boolean;
  disabledReason?: string;
  latencyMs: number;
  errorCount: number;
  requestCount: number;
  lastBlockNumber: bigint;
  rateLimitedUntil: number;
}

interface InternalRpcNode {
  url: string;
  client: PublicClient;
  health: RpcNodeHealth;
}

export class RpcPoolManager {
  private nodes: InternalRpcNode[] = [];
  private cursor = 0;

  constructor(urls: string[], private readonly timeoutMs = 10_000) {
    const cleaned = urls.map((u) => u.trim()).filter(Boolean);
    if (cleaned.length === 0) {
      throw new Error('RpcPoolManager requires at least one Elysium 99901 RPC URL');
    }

    this.nodes = cleaned.map((url) => ({
      url,
      client: createPublicClient({
        chain: elysium99901,
        transport: http(url, { timeout: this.timeoutMs, retryCount: 0 }),
      }),
      health: {
        url,
        healthy: false,
        chainIdVerified: false,
        latencyMs: 0,
        errorCount: 0,
        requestCount: 0,
        lastBlockNumber: 0n,
        rateLimitedUntil: 0,
      },
    }));
  }

  /**
   * Hard Gate: verifies eth_chainId === 99901 on EVERY configured RPC.
   * Any node returning a different chainId (e.g. Vulcan 1339, HyperEVM 999) is permanently disabled.
   */
  async verifyAll(): Promise<RpcNodeHealth[]> {
    await Promise.all(
      this.nodes.map(async (node) => {
        const start = performance.now();
        try {
          const chainId = await node.client.getChainId();
          const latencyMs = Math.round(performance.now() - start);
          node.health.latencyMs = latencyMs;
          node.health.requestCount += 1;

          if (chainId !== ELYSIUM_CHAIN_ID) {
            node.health.healthy = false;
            node.health.chainIdVerified = false;
            node.health.disabledReason = `WRONG_CHAIN_ID: got ${chainId}, expected ${ELYSIUM_CHAIN_ID}`;
            return;
          }

          const blockNumber = await node.client.getBlockNumber();
          node.health.chainIdVerified = true;
          node.health.healthy = true;
          node.health.lastBlockNumber = blockNumber;
          node.health.disabledReason = undefined;
        } catch (err) {
          node.health.healthy = false;
          node.health.errorCount += 1;
          node.health.disabledReason = err instanceof Error ? err.message : String(err);
        }
      })
    );

    const healthyCount = this.nodes.filter((n) => n.health.healthy && n.health.chainIdVerified).length;
    if (healthyCount === 0) {
      const details = this.nodes
        .map((n) => `${n.url} -> ${n.health.disabledReason ?? 'unhealthy'}`)
        .join('; ');
      throw new Error(`No healthy Elysium 99901 RPC nodes available: ${details}`);
    }

    return this.getHealth();
  }

  getHealth(): RpcNodeHealth[] {
    return this.nodes.map((n) => ({ ...n.health }));
  }

  private pickNextNode(): InternalRpcNode {
    const now = Date.now();
    const eligible = this.nodes.filter(
      (n) => n.health.chainIdVerified && n.health.rateLimitedUntil <= now
    );
    if (eligible.length === 0) {
      const verified = this.nodes.filter((n) => n.health.chainIdVerified);
      if (verified.length === 0) {
        throw new Error('No verified Elysium 99901 RPC nodes available');
      }
      // Pick the node whose rate-limit expires soonest
      verified.sort((a, b) => a.health.rateLimitedUntil - b.health.rateLimitedUntil);
      return verified[0];
    }

    // Prefer lowest latency among round-robin eligible nodes
    const node = eligible[this.cursor % eligible.length];
    this.cursor = (this.cursor + 1) % eligible.length;
    return node;
  }

  /**
   * Executes an RPC operation with automatic multi-node failover & 429 exponential backoff.
   */
  async execute<T>(fn: (client: PublicClient, url: string) => Promise<T>, maxAttempts = 4): Promise<T> {
    let lastError: unknown;

    for (let attempt = 0; attempt < maxAttempts; attempt++) {
      const node = this.pickNextNode();
      const start = performance.now();
      node.health.requestCount += 1;

      try {
        const result = await fn(node.client, node.url);
        node.health.latencyMs = Math.round(performance.now() - start);
        node.health.healthy = true;
        return result;
      } catch (err) {
        lastError = err;
        node.health.errorCount += 1;
        const msg = err instanceof Error ? err.message : String(err);
        const isRateLimit = msg.includes('429') || msg.toLowerCase().includes('rate limit');
        const backoffMs = Math.min(15_000, 500 * 2 ** attempt);

        if (isRateLimit) {
          node.health.rateLimitedUntil = Date.now() + backoffMs * 2;
        }
        await new Promise((r) => setTimeout(r, backoffMs));
      }
    }

    throw lastError instanceof Error ? lastError : new Error(String(lastError));
  }
}

export function parseRpcUrls(envValue?: string): string[] {
  const raw = envValue?.trim() || 'https://rpc.elysium.kinetiq.xyz';
  return raw
    .split(',')
    .map((u) => u.trim())
    .filter(Boolean);
}
