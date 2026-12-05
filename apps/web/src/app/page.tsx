'use client';

import { useState } from 'react';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { useQuery } from '@tanstack/react-query';
import { ArrowUpRight, Search, ShieldCheck, Sparkles, Zap } from 'lucide-react';
import { InsightsWebGLHero } from '@/components/InsightsWebGLHero';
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
    <div className="min-h-screen bg-[#03040A] text-[#F4F6FB]">
      {/* LINEAR INSIGHTS 3D MACRO WEBGL2 HERO */}
      <section className="relative h-screen min-h-[760px] flex flex-col justify-end overflow-hidden pb-14 px-6">
        <InsightsWebGLHero className="absolute inset-0 w-full h-full object-cover pointer-events-none" />

        {/* Soft bottom & top pitch-navy feathering so type sits on pure #03040A */}
        <div
          className="pointer-events-none absolute inset-0"
          style={{
            background:
              'linear-gradient(180deg, rgba(3,4,10,0.55) 0%, rgba(3,4,10,0.0) 18%, rgba(3,4,10,0.0) 56%, rgba(3,4,10,0.88) 78%, rgba(3,4,10,1) 96%)',
          }}
        />

        <div className="relative z-10 max-w-[780px] mx-auto w-full text-center space-y-5">
          <h1 className="li-reveal li-delay-1 text-[clamp(2.9rem,5.5vw,4.5rem)] font-semibold tracking-[-0.038em] leading-[1.02] text-white">
            Kestrel Insights
          </h1>

          <p className="li-reveal li-delay-2 max-w-[490px] mx-auto text-[16px] leading-[1.55] text-[#9EA5BC]">
            Take the guesswork out of Elysium 99901 smart money with real-time{' '}
            <span className="text-white">+5s / +15s / +60s Copyable Alpha</span>.
          </p>

          {/* Instant 0-Click Wallet X-Ray Command Bar */}
          <form onSubmit={handleXRay} className="li-reveal li-delay-3 max-w-[560px] mx-auto pt-2">
            <div className="rounded-xl bg-[#090B14]/85 border border-white/[0.11] backdrop-blur-xl p-1.5 flex items-center gap-2.5 shadow-[0_24px_80px_rgba(0,0,0,0.8)] focus-within:border-white/30 transition-colors">
              <Search className="w-4 h-4 text-[#7D859E] ml-3 shrink-0" />
              <input
                type="text"
                value={query}
                onChange={(e) => setQuery(e.target.value)}
                placeholder="Paste any 0x Elysium 99901 wallet..."
                className="flex-1 bg-transparent text-[13.5px] font-mono text-white placeholder:text-[#666E85] focus:outline-none py-2"
              />
              <button
                type="submit"
                className="h-[36px] px-4 rounded-lg bg-white text-[#03040A] hover:bg-white/90 text-[12.5px] font-semibold transition-colors inline-flex items-center gap-1.5 cursor-pointer shrink-0"
              >
                X-Ray
                <ArrowUpRight className="w-3.5 h-3.5" />
              </button>
            </div>

            {/* 3 Clickable Live Wallet Examples */}
            <div className="flex flex-wrap items-center justify-center gap-x-5 gap-y-2 pt-3.5 text-[11px] font-mono">
              <span className="text-[#666E85] uppercase tracking-[0.12em]">Try live:</span>
              {QUICK_EXAMPLES.map((ex) => (
                <Link
                  key={ex.address}
                  href={`/wallet/${ex.address}`}
                  className="inline-flex items-center gap-2 text-[#9EA5BC] hover:text-white transition-colors"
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
