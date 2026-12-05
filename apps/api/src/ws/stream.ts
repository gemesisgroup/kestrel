import type { FastifyInstance } from 'fastify';
import { hasMinTier, REDIS_CHANNELS } from '@kestrel/shared';
import type { KestrelMemoryStore } from '../data-store.js';

export function registerWebSocketStream(app: FastifyInstance, store: KestrelMemoryStore) {
  app.get('/api/v1/ws/stream', { websocket: true }, (socket, req) => {
    const query = req.query as { key?: string; channels?: string };
    let authorized = hasMinTier(req.auth.tier, 'APEX');

    if (!authorized && query.key) {
      const found = store.findApiKeyByRaw(query.key);
      if (found) authorized = true;
    }

    if (!authorized) {
      socket.send(
        JSON.stringify({
          error: 'UNAUTHORIZED',
          message: 'DEV MODE WebSocket requires APEX ($KSTR Tier 3) session or valid API key.',
        })
      );
      socket.close(4403, 'APEX tier required');
      return;
    }

    const channels = (query.channels ?? 'clean_swaps,fresh_wallets,dev_mode_pools')
      .split(',')
      .map((c) => c.trim());

    socket.send(
      JSON.stringify({
        event: 'CONNECTED',
        chainId: 99901,
        channels,
        redisChannels: Object.values(REDIS_CHANNELS),
        timestamp: new Date().toISOString(),
      })
    );

    // Send initial DEV MODE snapshot
    if (channels.includes('dev_mode_pools')) {
      for (const pool of store.devPools) {
        socket.send(JSON.stringify({ channel: 'dev_mode_pools', event: 'DEV_POOL_INIT', data: pool }));
      }
    }

    const heartbeat = setInterval(() => {
      if (socket.readyState === 1) {
        socket.send(JSON.stringify({ event: 'HEARTBEAT', chainId: 99901, ts: Date.now() }));
      }
    }, 15_000);

    socket.on('close', () => {
      clearInterval(heartbeat);
    });
  });
}
