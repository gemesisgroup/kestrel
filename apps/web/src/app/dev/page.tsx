'use client';

import { useEffect, useState } from 'react';
import Link from 'next/link';
import { useQuery } from '@tanstack/react-query';
import { Lock, Radio, ShieldCheck } from 'lucide-react';
import { hasMinTier } from '@kestrel/shared';
import { useKestrelTier } from '@/components/Providers';
import { API_BASE, apiFetch, shortAddr, type DevPoolRow } from '@/lib/api';

const FALLBACK_DEV_POOLS: DevPoolRow[] = [
  {
    poolId: '0x77aa000000000000000000000000000000000000000000000000000000000001',
    token: '0xa1b2c3d4e5f60718293a4b5c6d7e8f9012345678',
    symbol: 'KINETIQX',
    hook: '0x0000000000000000000000000000000000000000',
    launchpad: 'montra',
    deployer: '0x4444000000000000000000000000000000001234',
    deployerRugHistory: 0,
    bytecodeBytes: 6420,
    initialLpUsd: 42800,
    timestamp: new Date().toISOString(),
    smartBuyersFirst60s: [
      {
        wallet: '0x71c49a20b3e7f8c1d4a5b6c7d8e9f01234568f2a',
        copyableScore: 93,
        buyUsd: 1850,
        blocksAfterInit: 24,
      },
      {
        wallet: '0x9b2e55a1c4f0d8e2b3a6c7d8e9f0123456781c04',
        copyableScore: 87,
        buyUsd: 920,
        blocksAfterInit: 38,
      },
    ],
  },
];

export default function DevModePage() {
  const { tier } = useKestrelTier();
  const canView = hasMinTier(tier, 'APEX');
  const [wsStatus, setWsStatus] = useState<'connecting' | 'live' | 'fallback'>('connecting');
  const [livePools, setLivePools] = useState<DevPoolRow[]>([]);

  const { data } = useQuery({
    queryKey: ['dev-pools', tier],
    queryFn: () => apiFetch<{ pools: DevPoolRow[] }>('/api/v1/dev/pools', tier),
    enabled: canView,
  });

  useEffect(() => {
    if (!canView) return;
    const wsUrl = API_BASE.replace(/^http/, 'ws') + '/api/v1/ws/stream?channels=dev_mode_pools,clean_swaps';
    let ws: WebSocket | null = null;
    try {
      ws = new WebSocket(wsUrl);
      ws.onopen = () => setWsStatus('live');
      ws.onmessage = (ev) => {
        try {
          const msg = JSON.parse(ev.data);
          if (msg.event === 'DEV_POOL_INIT' && msg.data) {
            setLivePools((prev) => [
              msg.data,
              ...prev.filter((p) => p.poolId !== msg.data.poolId),
            ]);
          }
        } catch {
          // ignore malformed frames
        }
      };
      ws.onerror = () => setWsStatus('fallback');
      ws.onclose = () => setWsStatus((s) => (s === 'live' ? 'fallback' : s));
    } catch {
      setWsStatus('fallback');
    }
    return () => ws?.close();
  }, [canView]);

  if (!canView) {
    return (
      <main className="min-h-screen bg-[#050609] pt-36 px-6 max-w-[680px] mx-auto text-center space-y-5">
        <Lock className="w-8 h-8 text-emerald-400 mx-auto" />
        <h1 className="text-[28px] font-semibold text-white">APEX Tier Required ($KSTR)</h1>
        <p className="text-[14px] text-[#8A92A8]">
          DEV MODE streams live Uniswap v4 PoolManager Initialize events + first-60s smart-money
          entries on Elysium 99901. Switch to APEX in the dev bar above to preview.
        </p>
      </main>
    );
  }

  const pools = livePools.length > 0 ? livePools : data?.pools ?? FALLBACK_DEV_POOLS;

  return (
    <main className="min-h-screen bg-[#050609] pt-28 pb-20 px-6 max-w-[1200px] mx-auto space-y-8">
      <div className="flex flex-wrap items-end justify-between gap-4 border-b border-white/[0.08] pb-5">
        <div>
          <div className="inline-flex items-center gap-2 text-[11px] font-mono uppercase tracking-[0.14em] text-emerald-400">
            <Radio className="w-3.5 h-3.5 animate-pulse" />
            DEV MODE · POOLMANAGER STREAM · {wsStatus.toUpperCase()}
          </div>
          <h1 className="text-[30px] font-semibold tracking-[-0.03em] text-white mt-1">
            Live Pool Launches &amp; First-60s Smart Entries
          </h1>
        </div>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
        {/* Left: New PoolManager Initializations */}
        <div className="lg:col-span-7 space-y-4">
          <div className="text-[11px] font-mono uppercase tracking-[0.12em] text-[#7D859E]">
            New Uniswap v4 Pools (Elysium 99901)
          </div>
          {pools.map((pool) => (
            <div key={pool.poolId} className="linear-glass rounded-2xl p-5 space-y-3">
              <div className="flex items-center justify-between">
                <div className="flex items-center gap-3">
                  <span className="text-[18px] font-semibold text-white">{pool.symbol}</span>
                  <span className="text-[11px] font-mono uppercase text-blue-400">
                    {pool.launchpad}
                  </span>
                </div>
                <span className="text-[12px] font-mono text-emerald-400 tabular-nums">
                  Init LP ${pool.initialLpUsd.toLocaleString()}
                </span>
              </div>

              <div className="grid grid-cols-3 gap-3 text-[11px] font-mono text-[#8A92A8]">
                <div>Deployer: {shortAddr(pool.deployer)}</div>
                <div className="inline-flex items-center gap-1 text-emerald-400">
                  <ShieldCheck className="w-3.5 h-3.5" />
                  Rug History: {pool.deployerRugHistory}
                </div>
                <div className="text-right">Bytecode: {pool.bytecodeBytes} B</div>
              </div>
            </div>
          ))}
        </div>

        {/* Right: First-60s Smart Money Buyers (Score >= 70) */}
        <div className="lg:col-span-5 space-y-4">
          <div className="text-[11px] font-mono uppercase tracking-[0.12em] text-[#7D859E]">
            Smart-Money Entries (First 60s · Score &ge; 70)
          </div>
          <div className="linear-glass rounded-2xl divide-y divide-white/[0.06]">
            {pools.flatMap((pool) =>
              pool.smartBuyersFirst60s.map((buyer) => (
                <Link
                  key={`${pool.poolId}-${buyer.wallet}`}
                  href={`/wallet/${buyer.wallet}`}
                  className="p-4 flex items-center justify-between hover:bg-white/[0.03] transition-colors font-mono text-[12px] tabular-nums"
                >
                  <div>
                    <div className="text-white font-semibold">{shortAddr(buyer.wallet)}</div>
                    <div className="text-[11px] text-[#7D859E]">
                      {pool.symbol} · T+{buyer.blocksAfterInit} blocks
                    </div>
                  </div>
                  <div className="text-right">
                    <div className="text-emerald-400 font-semibold">
                      +${buyer.buyUsd.toLocaleString()}
                    </div>
                    <div className="text-[11px] text-blue-400">Score {buyer.copyableScore}</div>
                  </div>
                </Link>
              ))
            )}
          </div>
        </div>
      </div>
    </main>
  );
}
