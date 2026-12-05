'use client';

import { useState } from 'react';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { useQuery } from '@tanstack/react-query';
import { ArrowUpRight, Search, ShieldCheck, Sparkles, Zap } from 'lucide-react';
import { InsightsFieldCanvas } from '@/components/InsightsFieldCanvas';
import { useKestrelTier } from '@/components/Providers';
import {
  apiFetch,
  FALLBACK_WALLETS,
  formatHold,
  shortAddr,
  type WalletRow,
} from '@/lib/api';

const QUICK_EXAMPLES = [
  {
    address: '0x71c49a20b3e7f8c1d4a5b6c7d8e9f01234568f2a',
    tag: 'COPYABLE PRO · 93',
    tone: 'text-emerald-400',
  },
  {
    address: '0x00a918f0c2d3e4f5a6b7c8d9e0f1a2b3c4d54e10',
    tag: '0-BLOCK SNIPER · 14',
    tone: 'text-rose-400',
  },
  {
    address: '0x9b2e55a1c4f0d8e2b3a6c7d8e9f0123456781c04',
    tag: 'FRESH CHILD · 87',
    tone: 'text-blue-400',
  },
];

export default function HomePage() {
  const router = useRouter();
  const { tier } = useKestrelTier();
  const [query, setQuery] = useState('');

  const { data } = useQuery({
    queryKey: ['public-leaderboard'],
    queryFn: () =>
      apiFetch<{ wallets: WalletRow[]; delayedMinutes: number; sampleData?: boolean }>(
        '/api/v1/leaderboard/public',
        tier
      ),
  });

  const wallets = data?.wallets ?? FALLBACK_WALLETS.filter((w) => !w.isExcluded);

  const handleXRay = (e: React.FormEvent) => {
    e.preventDefault();
    const trimmed = query.trim();
    if (!trimmed) return;
    router.push(`/wallet/${trimmed}`);
  };

  return (
    <div className="min-h-screen bg-[#050609] text-[#F4F6FB]">
      {/* LINEAR INSIGHTS ISOMETRIC 3D HERO */}
      <section className="relative h-screen min-h-[760px] flex flex-col justify-end overflow-hidden pb-16 px-6">
        <InsightsFieldCanvas className="absolute inset-0 w-full h-full pointer-events-none" />

        <div className="relative z-10 max-w-[820px] mx-auto w-full text-center space-y-6">
          <div className="li-reveal li-delay-1 inline-flex items-center gap-2 text-[11px] font-mono tracking-[0.16em] uppercase text-emerald-400/90">
            <span className="w-1.5 h-1.5 rounded-full bg-emerald-400 animate-pulse" />
            KINETIQ ELYSIUM L2 · CHAIN 99901 · 100MS BLOCKS
          </div>

          <h1 className="li-reveal li-delay-2 text-[clamp(2.9rem,6vw,5rem)] font-semibold tracking-[-0.04em] leading-[0.98] bg-gradient-to-b from-white via-white to-white/65 bg-clip-text text-transparent">
            Kestrel Insights
          </h1>

          <p className="li-reveal li-delay-3 max-w-[520px] mx-auto text-[16px] leading-[1.6] text-[#98A0B8]">
            Copy only what&apos;s real on Elysium 99901. Paste any wallet for instant{' '}
            <span className="text-white">+5s / +15s / +60s Copyable Alpha</span> X-Ray.
          </p>

          {/* Instant 0-Click Wallet X-Ray Command Bar */}
          <form onSubmit={handleXRay} className="li-reveal li-delay-4 max-w-[620px] mx-auto pt-2">
            <div className="linear-glass rounded-2xl p-2 flex items-center gap-3 shadow-[0_20px_70px_rgba(0,0,0,0.65)] focus-within:border-emerald-400/45 transition-colors">
              <Search className="w-4 h-4 text-[#8A92A8] ml-3 shrink-0" />
              <input
                type="text"
                value={query}
                onChange={(e) => setQuery(e.target.value)}
                placeholder="Paste any 0x Elysium 99901 wallet..."
                className="flex-1 bg-transparent text-[14px] font-mono text-white placeholder:text-[#6B738A] focus:outline-none py-2"
              />
              <button
                type="submit"
                className="h-[38px] px-5 rounded-xl bg-white text-[#050609] hover:bg-emerald-400 text-[13px] font-semibold transition-all duration-200 inline-flex items-center gap-1.5 cursor-pointer shrink-0"
              >
                X-Ray
                <ArrowUpRight className="w-4 h-4" />
              </button>
            </div>

            {/* 3 Clickable Live Wallet Examples */}
            <div className="flex flex-wrap items-center justify-center gap-x-5 gap-y-2 pt-4 text-[11px] font-mono">
              <span className="text-[#6B738A] uppercase tracking-[0.12em]">Try live:</span>
              {QUICK_EXAMPLES.map((ex) => (
                <Link
                  key={ex.address}
                  href={`/wallet/${ex.address}`}
                  className="inline-flex items-center gap-2 text-[#A7AFC6] hover:text-white transition-colors"
                >
                  <span>{shortAddr(ex.address)}</span>
                  <span className={ex.tone}>{ex.tag}</span>
                </Link>
              ))}
            </div>
          </form>
        </div>
      </section>

      {/* PUBLIC TOP-15 CLEAN LEADERBOARD (30M DELAY) */}
      <section className="max-w-[1160px] mx-auto px-6 pb-24 space-y-6">
        <div className="flex flex-wrap items-end justify-between gap-4 border-b border-white/[0.08] pb-5">
          <div>
            <div className="text-[11px] font-mono uppercase tracking-[0.14em] text-emerald-400">
              Top-15 Clean Wallets · 30m Public Delay · Pre-Launch Sample Feed
            </div>
            <h2 className="text-[24px] font-semibold tracking-[-0.03em] text-white mt-1">
              Raw PnL lies. +15s Copyable Alpha doesn&apos;t.
            </h2>
          </div>

          <Link
            href="/terminal"
            className="inline-flex items-center gap-2 text-[13px] font-medium text-emerald-400 hover:text-emerald-300 transition-colors"
          >
            Unlock Real-Time Terminal with $KSTR
            <ArrowUpRight className="w-4 h-4" />
          </Link>
        </div>

        <div className="overflow-x-auto">
          <table className="w-full text-left border-collapse">
            <thead>
              <tr className="border-b border-white/[0.08] text-[11px] font-mono uppercase tracking-[0.12em] text-[#7D859E]">
                <th className="py-3 pr-4">Wallet</th>
                <th className="py-3 px-4">Class</th>
                <th className="py-3 px-4 text-right">Alpha Score</th>
                <th className="py-3 px-4 text-right">Raw ROI</th>
                <th className="py-3 px-4 text-right">Copy +15s</th>
                <th className="py-3 px-4 text-right">Winrate +15s</th>
                <th className="py-3 px-4 text-right">Med. Hold</th>
                <th className="py-3 pl-4 text-right">Avg LP</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-white/[0.06] text-[13px] font-mono tabular-nums">
              {wallets.map((w) => (
                <tr
                  key={w.address}
                  onClick={() => router.push(`/wallet/${w.address}`)}
                  className="hover:bg-white/[0.03] transition-colors cursor-pointer group"
                >
                  <td className="py-4 pr-4 text-white font-medium group-hover:text-emerald-400 transition-colors">
                    {shortAddr(w.address)}
                  </td>
                  <td className="py-4 px-4">
                    <span
                      className={`text-[11px] ${
                        w.classification === 'FRESH_SMART_CHILD'
                          ? 'text-blue-400'
                          : 'text-emerald-400'
                      }`}
                    >
                      {w.classification}
                    </span>
                  </td>
                  <td className="py-4 px-4 text-right font-semibold text-white">
                    {w.copyableAlphaScore}
                    <span className="text-[#6B738A]">/100</span>
                  </td>
                  <td className="py-4 px-4 text-right text-[#98A0B8]">+{w.roiPct.toFixed(1)}%</td>
                  <td
                    className={`py-4 px-4 text-right font-semibold ${
                      w.copyRoi15sPct >= 0 ? 'text-emerald-400' : 'text-rose-400'
                    }`}
                  >
                    {w.copyRoi15sPct >= 0 ? '+' : ''}
                    {w.copyRoi15sPct.toFixed(1)}%
                  </td>
                  <td className="py-4 px-4 text-right text-white/85">
                    {w.copyWinrate15sPct.toFixed(1)}%
                  </td>
                  <td className="py-4 px-4 text-right text-[#98A0B8]">
                    {formatHold(w.medianHoldSec)}
                  </td>
                  <td className="py-4 pl-4 text-right text-white/85">
                    ${Math.round(w.avgEntryLpUsd).toLocaleString()}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>

        {/* 3 Core Architecture Pillars (Minimal, Borderless) */}
        <div className="grid grid-cols-1 md:grid-cols-3 gap-10 pt-14 border-t border-white/[0.08]">
          <div className="space-y-2">
            <ShieldCheck className="w-5 h-5 text-emerald-400" />
            <h3 className="text-[15px] font-semibold text-white">7-Rule Anti-Scam Gate</h3>
            <p className="text-[13px] leading-[1.6] text-[#8A92A8]">
              0-block snipers, MEV sandwich bots, wash churners, and rug deployers are filtered
              deterministically before entering the leaderboard.
            </p>
          </div>
          <div className="space-y-2">
            <Sparkles className="w-5 h-5 text-blue-400" />
            <h3 className="text-[15px] font-semibold text-white">Hybrid LLM Investigator</h3>
            <p className="text-[13px] leading-[1.6] text-[#8A92A8]">
              TypeScript + PostgreSQL compute every FIFO &amp; slippage figure. LLM translates
              natural language into strict Zod-validated filter DSLs.
            </p>
          </div>
          <div className="space-y-2">
            <Zap className="w-5 h-5 text-indigo-400" />
            <h3 className="text-[15px] font-semibold text-white">Non-Custodial $KSTR Access</h3>
            <p className="text-[13px] leading-[1.6] text-[#8A92A8]">
              Zero private keys, zero token approvals. Sign read-only EIP-191 SIWE and unlock
              SCOUT, HUNTER, or APEX DEV MODE via on-chain balanceOf.
            </p>
          </div>
        </div>
      </section>
    </div>
  );
}
