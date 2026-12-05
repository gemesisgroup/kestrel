/**
 * Stream D: Dev & Bundler Detection helpers
 */
export function computeBlocksSinceInit(swapBlock: bigint, initBlock: bigint): number {
  const diff = swapBlock - initBlock;
  return diff < 0n ? 0 : Number(diff);
}

export function isZeroBlockSniperWindow(blocksSinceInit: number): boolean {
  return blocksSinceInit >= 0 && blocksSinceInit <= 3;
}
