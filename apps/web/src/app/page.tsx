'use client';

import { useState } from 'react';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { useQuery } from '@tanstack/react-query';
import { ArrowUpRight, Search, ShieldCheck, Sparkles, Zap } from 'lucide-react';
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
    tone: 'text-[#B2EB76]',
  },
  {
    address: '0x00a918f0c2d3e4f5a6b7c8d9e0f1a2b3c4d54e10',
    tag: '0-BLOCK SNIPER · 14',
    tone: 'text-[#FB7185]',
  },
  {
    address: '0x9b2e55a1c4f0d8e2b3a6c7d8e9f0123456781c04',
    tag: 'FRESH CHILD · 87',
    tone: 'text-[#BAEBC2]',
  },
];

const JSON_FEED_BLOCKS = [
  `{
  "chainId": 99901,
  "network": "Kinetiq Elysium L2",
  "poolManager": "0xE2e1...23F1",
  "wallet": "0x71c4...8f2a",
  "classification": "COPYABLE_PRO",
  "rawRoiPct": 184.2,
  "copyRoi15sPct": 168.1,
  "poolLpUsd": 84200,
  "blocksSinceInit": 14200,
  "liveSiteVerified": true,
  "copyableAlphaScore": 93
}`,
  `{
  "chainId": 99901,
  "event": "FUNDING_EDGE",
  "parentWallet": "0x71c4...8f2a",
  "freshChild": "0x9b2e...1c04",
  "asset": "HYPE",
  "amountUsd": 1180.00,
  "hopDistance": 1,
  "bridgeFiltered": true,
  "copyRoi15sPct": 118.0,
  "copyableAlphaScore": 87
}`,
  `{
  "chainId": 99901,
  "event": "ANTI_SCAM_GATE",
  "wallet": "0x00a9...4e10",
  "classification": "SNIPER_BOT",
  "excludeReasons": [
    "ZERO_BLOCK_SNIPER",
    "THIN_LP_GAMBLER"
  ],
  "rawRoiPct": 412.0,
  "copyRoi15sPct": -24.2,
  "verdict": "DO_NOT_COPY"
}`,
  `{
  "chainId": 99901,
  "event": "DEV_POOL_INIT",
  "symbol": "KINETIQX",
  "launchpad": "montra",
  "initialLpUsd": 42800,
  "deployerRugHistory": 0,
  "smartBuyersFirst60s": 2,
  "blockLatencyMs": 100
}`,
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
    <div className="min-h-screen bg-white text-[#101828]">
      {/* SPADE-STYLE FULL-BLEED DEEP FOREST HERO WITH LIVE JSON TRANSACTION STREAM */}
      <div className="px-4 sm:px-6 pb-6 pt-1 bg-white">
        <section className="relative overflow-hidden bg-[#18280E] text-[#F4FAED] min-h-[calc(100vh-92px)] flex items-center">
          {/* Right-Column Infinite Scrolling Elysium 99901 JSON Stream (Spade Signature) */}
          <div
            className="pointer-events-none select-none absolute top-0 bottom-0 right-[6%] w-[360px] lg:w-[430px] overflow-hidden opacity-85"
            aria-hidden="true"
          >
            <div className="spade-json-stream space-y-6 font-mono text-[12px] leading-[1.6] text-[#4A5B38]">
              {[...JSON_FEED_BLOCKS, ...JSON_FEED_BLOCKS].map((block, idx) => (
                <pre key={idx} className="whitespace-pre-wrap">
                  {block}
                </pre>
              ))}
            </div>
            {/* Top & Bottom Forest Fade */}
            <div
              className="absolute inset-x-0 top-0 h-28"
              style={{ background: 'linear-gradient(180deg, #18280E 0%, rgba(24,40,14,0) 100%)' }}
            />
            <div
              className="absolute inset-x-0 bottom-0 h-28"
              style={{ background: 'linear-gradient(0deg, #18280E 0%, rgba(24,40,14,0) 100%)' }}
            />
          </div>

          {/* Main Asymmetric 2-Column Content */}
          <div className="relative z-10 w-full max-w-[1320px] mx-auto px-8 sm:px-14 py-16 grid grid-cols-1 lg:grid-cols-12 gap-12 items-center">
            {/* Left: Spade Display Headline + Instant Wallet X-Ray */}
            <div className="lg:col-span-7 space-y-7">
              <p className="li-reveal li-delay-1 font-mono text-[12px] tracking-[0.02em] text-[#B3C5A0]">
                Kestrel powers Elysium 99901 with accurate, copyable smart-money data
              </p>

              <h1 className="li-reveal li-delay-2 font-display text-[clamp(3rem,6.4vw,5.4rem)] font-bold tracking-[-0.045em] leading-[0.98] text-white">
                Making on-chain
                <br />
                data <span className="text-[#B2EB76]">make sense</span>
              </h1>

              {/* Instant 0-Click Wallet X-Ray Bar */}
              <form onSubmit={handleXRay} className="li-reveal li-delay-3 max-w-[560px] pt-2">
                <div className="flex items-center bg-[#090F05]/80 border border-[#4A5B38] focus-within:border-[#B2EB76] transition-colors p-1.5 gap-2">
                  <Search className="w-4 h-4 text-[#B3C5A0] ml-3 shrink-0" />
                  <input
                    type="text"
                    value={query}
                    onChange={(e) => setQuery(e.target.value)}
                    placeholder="Paste any 0x Elysium 99901 wallet..."
                    className="flex-1 bg-transparent text-[13.5px] font-mono text-[#F4FAED] placeholder:text-[#6D8256] focus:outline-none py-2"
                  />
                  <button
                    type="submit"
                    className="h-[38px] px-5 bg-[#B2EB76] hover:bg-white text-[#090F05] text-[13px] font-semibold transition-colors inline-flex items-center gap-1.5 cursor-pointer shrink-0"
                  >
                    X-Ray
                    <ArrowUpRight className="w-4 h-4" />
                  </button>
                </div>

                <div className="flex flex-wrap items-center gap-x-5 gap-y-2 pt-3.5 text-[11px] font-mono">
                  <span className="text-[#6D8256] uppercase tracking-[0.1em]">Try live:</span>
                  {QUICK_EXAMPLES.map((ex) => (
                    <Link
                      key={ex.address}
                      href={`/wallet/${ex.address}`}
                      className="inline-flex items-center gap-2 text-[#D8E5CA] hover:text-white transition-colors"
                    >
                      <span>{shortAddr(ex.address)}</span>
                      <span className={ex.tone}>{ex.tag}</span>
                    </Link>
                  ))}
                </div>
              </form>
            </div>

            {/* Right: Crisp Mission Statement Floating Cleanly Over JSON Stream */}
            <div className="lg:col-span-5 lg:pl-10 space-y-6 li-reveal li-delay-3">
              <p className="text-[18px] sm:text-[20px] leading-[1.55] text-[#F4FAED] font-normal max-w-[440px]">
                Our mission is to turn noisy, sniper-ridden Elysium 99901 swap streams into
                copyable <span className="text-[#B2EB76] font-mono">+15s</span> alpha intelligence
                that traders, terminals, and AI agents can trust.
              </p>

              <div className="flex flex-wrap items-center gap-6 pt-2 font-mono text-[12px] text-[#B3C5A0]">
                <span>CHAIN ID: 99901</span>
                <span>·</span>
                <span>100MS BLOCKS</span>
                <span>·</span>
                <span className="text-[#B2EB76]">ZERO-CUSTODY $KSTR</span>
              </div>
            </div>
          </div>
        </section>
      </div>

      {/* LIGHT EDITORIAL SECTION: PUBLIC TOP-15 CLEAN LEADERBOARD (30M DELAY) */}
      <section className="max-w-[1320px] mx-auto px-6 sm:px-10 py-20 space-y-8">
        <div className="flex flex-wrap items-end justify-between gap-4 border-b border-[#E5E7EB] pb-6">
          <div>
            <div className="text-[11px] font-mono uppercase tracking-[0.14em] text-[#3F7308]">
              Top-15 Clean Wallets · 30m Public Delay · Pre-Launch Sample Feed
            </div>
            <h2 className="font-display text-[32px] font-bold tracking-[-0.035em] text-[#090F05] mt-1">
              Raw PnL lies. +15s Copyable Alpha doesn&apos;t.
            </h2>
          </div>

          <Link
            href="/terminal"
            className="h-[40px] px-5 bg-[#18280E] hover:bg-[#3F7308] text-[#B2EB76] text-[13px] font-medium inline-flex items-center gap-2 transition-colors"
          >
            Open Real-Time Terminal
            <ArrowUpRight className="w-4 h-4" />
          </Link>
        </div>

        <div className="overflow-x-auto">
          <table className="w-full text-left border-collapse">
            <thead>
              <tr className="border-b border-[#E5E7EB] text-[11px] font-mono uppercase tracking-[0.12em] text-[#6A7282]">
                <th className="py-3.5 pr-4">Wallet</th>
                <th className="py-3.5 px-4">Class</th>
                <th className="py-3.5 px-4 text-right">Alpha Score</th>
                <th className="py-3.5 px-4 text-right">Raw ROI</th>
                <th className="py-3.5 px-4 text-right">Copy +15s</th>
                <th className="py-3.5 px-4 text-right">Winrate +15s</th>
                <th className="py-3.5 px-4 text-right">Med. Hold</th>
                <th className="py-3.5 pl-4 text-right">Avg LP</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-[#E5E7EB] text-[13.5px] font-mono tabular-nums">
              {wallets.map((w) => (
                <tr
                  key={w.address}
                  onClick={() => router.push(`/wallet/${w.address}`)}
                  className="hover:bg-[#F4FAED] transition-colors cursor-pointer group"
                >
                  <td className="py-4 pr-4 text-[#090F05] font-semibold group-hover:text-[#3F7308]">
                    {shortAddr(w.address)}
                  </td>
                  <td className="py-4 px-4">
                    <span className="text-[11px] font-semibold text-[#3F7308]">
                      {w.classification}
                    </span>
                  </td>
                  <td className="py-4 px-4 text-right font-bold text-[#090F05]">
                    {w.copyableAlphaScore}
                    <span className="text-[#99A1AF]">/100</span>
                  </td>
                  <td className="py-4 px-4 text-right text-[#6A7282]">+{w.roiPct.toFixed(1)}%</td>
                  <td
                    className={`py-4 px-4 text-right font-bold ${
                      w.copyRoi15sPct >= 0 ? 'text-[#3F7308]' : 'text-[#E40014]'
                    }`}
                  >
                    {w.copyRoi15sPct >= 0 ? '+' : ''}
                    {w.copyRoi15sPct.toFixed(1)}%
                  </td>
                  <td className="py-4 px-4 text-right text-[#101828]">
                    {w.copyWinrate15sPct.toFixed(1)}%
                  </td>
                  <td className="py-4 px-4 text-right text-[#6A7282]">
                    {formatHold(w.medianHoldSec)}
                  </td>
                  <td className="py-4 pl-4 text-right text-[#101828]">
                    ${Math.round(w.avgEntryLpUsd).toLocaleString()}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>

        {/* 3 Clean Architectural Pillars */}
        <div className="grid grid-cols-1 md:grid-cols-3 gap-10 pt-14 border-t border-[#E5E7EB]">
          <div className="space-y-2.5">
            <ShieldCheck className="w-5 h-5 text-[#3F7308]" />
            <h3 className="font-display text-[17px] font-bold text-[#090F05]">
              7-Rule Anti-Scam Gate
            </h3>
            <p className="text-[14px] leading-[1.6] text-[#4A5565]">
              0-block snipers, MEV sandwich bots, wash churners, and rug deployers are filtered
              deterministically before entering the leaderboard.
            </p>
          </div>
          <div className="space-y-2.5">
            <Sparkles className="w-5 h-5 text-[#3F7308]" />
            <h3 className="font-display text-[17px] font-bold text-[#090F05]">
              Hybrid LLM Investigator
            </h3>
            <p className="text-[14px] leading-[1.6] text-[#4A5565]">
              TypeScript + PostgreSQL compute every FIFO &amp; slippage figure. LLM translates
              natural language into strict Zod-validated filter DSLs.
            </p>
          </div>
          <div className="space-y-2.5">
            <Zap className="w-5 h-5 text-[#3F7308]" />
            <h3 className="font-display text-[17px] font-bold text-[#090F05]">
              Non-Custodial $KSTR Access
            </h3>
            <p className="text-[14px] leading-[1.6] text-[#4A5565]">
              Zero private keys, zero token approvals. Sign read-only EIP-191 SIWE and unlock
              SCOUT, HUNTER, or APEX DEV MODE via on-chain balanceOf.
            </p>
          </div>
        </div>
      </section>
    </div>
  );
}
