import 'dotenv/config';
import { ELYSIUM_CHAIN_ID, parseRpcUrls, RpcPoolManager } from '@kestrel/shared';

async function main() {
  const urls = parseRpcUrls(process.env.ELYSIUM_RPC_URLS);
  console.log(`[verify-rpc] Checking ${urls.length} Elysium RPC node(s) against chainId=${ELYSIUM_CHAIN_ID}...`);

  const pool = new RpcPoolManager(urls);
  const health = await pool.verifyAll();

  for (const node of health) {
    console.log(
      `  ${node.healthy ? 'OK' : 'FAIL'} ${node.url} | chainIdVerified=${node.chainIdVerified} | block=${node.lastBlockNumber} | latency=${node.latencyMs}ms${node.disabledReason ? ` | reason=${node.disabledReason}` : ''}`
    );
  }

  const head = await pool.execute((client) => client.getBlockNumber());
  console.log(`[verify-rpc] Confirmed Kinetiq Elysium L2 (chainId=${ELYSIUM_CHAIN_ID}) head block: ${head}`);
}

main().catch((err) => {
  console.error('[verify-rpc] FAILED:', err);
  process.exit(1);
});
