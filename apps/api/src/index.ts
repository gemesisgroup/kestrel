import 'dotenv/config';
import { buildServer } from './server.js';

async function main() {
  const { app } = await buildServer();
  const port = Number(process.env.API_PORT ?? 4000);
  await app.listen({ port, host: '0.0.0.0' });
  console.log(`[kestrel/api] Fastify 5 listening on http://localhost:${port} (Elysium 99901)`);
}

main().catch((err) => {
  console.error('[kestrel/api] Failed to start:', err);
  process.exit(1);
});
