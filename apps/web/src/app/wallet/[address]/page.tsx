'use client';

import { use, useState } from 'react';
import Link from 'next/link';
import { useQuery } from '@tanstack/react-query';
import { ArrowLeft, Check, Copy, GitFork, ShieldAlert, ShieldCheck } from 'lucide-react';
import { useKestrelTier } from '@/components/Providers';
import {
  apiFetch,
  FALLBACK_WALLETS,
  formatHold,
  shortAddr,
  type XRayResponse,
} from '@/lib/api';

export default function WalletXRayPage({
  params,
}: {
  params: Promise<{ address: string }>;
}) {
  const { address } = use(params);
  const { tier } = useKestrelTier();
  const [copied, setCopied] = useState(false);

  const { data, isLoading } = useQuery({
    queryKey: ['xray', address],
    queryFn: () => apiFetch<XRayResponse>(`/api/v1/xray/${address}`, tier),
    retry: false,
  });

  const fallbackWallet =
    FALLBACK_WALLETS.find((w) => w.address.toLowerCase() === address.toLowerCase()) ??
    FALLBACK_WALLETS[0];

  const wallet = data?.wallet ?? fallbackWallet;
  const dossier = data?.dossier ?? {
    style_tag: wallet.styleTag,
    summary_ru: wallet.isExcluded
      ? `Высокорисковый профиль: сырой ROI +${wallet.roiPct.toFixed(1)}%, но на +15с падает до ${wallet.copyRoi15sPct.toFixed(1)}%.`
      : `Дисциплинированный трейдер Elysium 99901: +${wallet.copyRoi15sPct.toFixed(1)}% копируемый ROI (+15с), медианный холд ${formatHold(wallet.medianHoldSec)}.`,
    summary_en: wallet.isExcluded
      ? `High-risk profile: raw ROI +${wallet.roiPct.toFixed(1)}% collapses to ${wallet.copyRoi15sPct.toFixed(1)}% at +15s.`
      : `Disciplined Elysium 99901 trader: +${wallet.copyRoi15sPct.toFixed(1)}% copyable ROI (+15s) across ${wallet.tokensTraded} tokens.`,
    strengths: [
      `Copyable Winrate +15s: ${wallet.copyWinrate15sPct.toFixed(1)}%`,
      `Avg Entry LP: $${Math.round(wallet.avgEntryLpUsd).toLocaleString()}`,
    ],
    mistakes_risks: wallet.isExcluded
      ? wallet.excludeReasons.map((r) => `Excluded flag: ${r}`)
      : [`Max historical drawdown: ${wallet.maxDrawdownPct.toFixed(1)}%`],
    when_to_copy: wallet.isExcluded
      ? 'Do not copy directly — 0-block slippage destroys follower PnL.'
      : 'Copy entries into verified live-site pools with LP > $30K.',
    when_not_to_copy: 'Skip thin-LP pools (< $15K) and late chases >15m after entry.',
  };

  const trades = data?.trades ?? [];

  const decayBars = [
    { label: 'Raw (0s)', value: wallet.roiPct },
    { label: '+5s', value: wallet.copyRoi5sPct },
    { label: '+15s', value: wallet.copyRoi15sPct },
    { label: '+60s', value: wallet.copyRoi60sPct },
  ];
  const maxAbs = Math.max(100, ...decayBars.map((b) => Math.abs(b.value)));

  const shareCard = () => {
    if (typeof window !== 'undefined') {
      navigator.clipboard?.writeText(window.location.href);
      setCopied(true);
      setTimeout(() => setCopied(false), 2000);
    }
  };

  return (
    <main className="min-h-screen bg-[#050609] pt-28 pb-20 px-6 max-w-[1120px] mx-auto space-y-10">
      {/* Top Breadcrumb + Share */}
      <div className="flex flex-wrap items-center justify-between gap-4">
        <Link
          href="/"
          className="inline-flex items-center gap-2 text-[13px] text-[#8A92A8] hover:text-white transition-colors"
        >
          <ArrowLeft className="w-4 h-4" />
          Back to X-Ray
        </Link>

        <div className="flex items-center gap-3">
          <Link
            href={`/graph/${wallet.address}`}
            className="h-[34px] px-3.5 rounded-lg linear-glass text-[12px] font-mono text-blue-300 hover:text-white inline-flex items-center gap-2 transition-colors"
          >
            <GitFork className="w-3.5 h-3.5" />
            Funding Graph
          </Link>
          <button
            type="button"
            onClick={shareCard}
            className="h-[34px] px-4 rounded-lg bg-white text-[#050609] hover:bg-emerald-400 text-[12px] font-semibold inline-flex items-center gap-2 transition-colors cursor-pointer"
          >
            {copied ? <Check className="w-3.5 h-3.5" /> : <Copy className="w-3.5 h-3.5" />}
            {copied ? 'Link Copied' : 'Share X-Ray Card'}
          </button>
        </div>
      </div>

      {/* Verdict Header */}
      <div className="flex flex-wrap items-end justify-between gap-6 border-b border-white/[0.08] pb-8">
        <div className="space-y-2">
          <div className="inline-flex items-center gap-2 text-[12px] font-mono uppercase tracking-[0.12em]">
            {wallet.isExcluded ? (
              <span className="inline-flex items-center gap-1.5 text-rose-400">
                <ShieldAlert className="w-4 h-4" />
                {wallet.classification} · DO NOT COPY
              </span>
            ) : (
              <span className="inline-flex items-center gap-1.5 text-emerald-400">
                <ShieldCheck className="w-4 h-4" />
                {wallet.classification} · ELYSIUM 99901
              </span>
            )}
          </div>
          <h1 className="text-[28px] sm:text-[34px] font-mono font-semibold tracking-[-0.03em] text-white break-all">
            {shortAddr(wallet.address)}
          </h1>
          <div className="text-[12px] font-mono text-[#7D859E]">{wallet.address}</div>
        </div>

        <div className="flex items-end gap-8 font-mono tabular-nums">
          <div>
            <div className="text-[11px] uppercase tracking-[0.12em] text-[#7D859E]">Trust</div>
            <div className="text-[32px] font-semibold text-white leading-none mt-1">
              {wallet.trustScore}
            </div>
          </div>
          <div>
            <div className="text-[11px] uppercase tracking-[0.12em] text-[#7D859E]">
              Copyable Score
            </div>
            <div
              className={`text-[48px] font-bold leading-none mt-1 ${
                wallet.copyableAlphaScore >= 70 ? 'text-emerald-400' : 'text-rose-400'
              }`}
            >
              {wallet.copyableAlphaScore}
            </div>
          </div>
        </div>
      </div>

      {/* Latency Degradation Curve (0s -> +5s -> +15s -> +60s) */}
      <section className="grid grid-cols-1 lg:grid-cols-12 gap-8 items-start">
        <div className="lg:col-span-7 linear-glass rounded-2xl p-6 space-y-6">
          <div className="flex items-center justify-between">
            <div>
              <h2 className="text-[16px] font-semibold text-white">Latency Degradation Curve</h2>
              <p className="text-[12px] text-[#8A92A8]">
                Simulated follower ROI with $500 copy slippage across pool LP depth
              </p>
            </div>
            <span className="text-[11px] font-mono text-[#7D859E]">
              {isLoading ? 'Syncing…' : 'Deterministic FIFO'}
            </span>
          </div>

          <div className="grid grid-cols-4 gap-4 items-end h-[210px] pt-6">
            {decayBars.map((b) => {
              const pct = Math.max(12, Math.min(100, (Math.abs(b.value) / maxAbs) * 100));
              const neg = b.value < 0;
              return (
                <div key={b.label} className="flex flex-col items-center justify-end h-full gap-2.5">
                  <span
                    className={`text-[13px] font-mono font-semibold tabular-nums ${
                      neg ? 'text-rose-400' : b.label === '+15s' ? 'text-emerald-400' : 'text-white'
                    }`}
                  >
                    {b.value >= 0 ? '+' : ''}
                    {b.value.toFixed(1)}%
                  </span>
                  <div className="w-full max-w-[68px] flex-1 flex items-end">
                    <div
                      className="w-full rounded-t-lg transition-all duration-700 ease-out"
                      style={{
                        height: `${pct}%`,
                        background: neg
                          ? 'linear-gradient(180deg, #F43F5E 0%, rgba(244,63,94,0.22) 100%)'
                          : b.label === '+15s'
                            ? 'linear-gradient(180deg, #22C55E 0%, rgba(34,197,94,0.25) 100%)'
                            : 'linear-gradient(180deg, rgba(148,163,184,0.55) 0%, rgba(148,163,184,0.12) 100%)',
                      }}
                    />
                  </div>
                  <span className="text-[11px] font-mono text-[#8A92A8]">{b.label}</span>
                </div>
              );
            })}
          </div>

          <div className="grid grid-cols-2 sm:grid-cols-4 gap-4 pt-4 border-t border-white/[0.08] font-mono tabular-nums text-[12px]">
            <div>
              <div className="text-[#7D859E] text-[10px] uppercase">Trades (7d)</div>
              <div className="text-white font-semibold mt-0.5">{wallet.tradesCount}</div>
            </div>
            <div>
              <div className="text-[#7D859E] text-[10px] uppercase">Median Hold</div>
              <div className="text-white font-semibold mt-0.5">
                {formatHold(wallet.medianHoldSec)}
              </div>
            </div>
            <div>
              <div className="text-[#7D859E] text-[10px] uppercase">Avg Entry LP</div>
              <div className="text-white font-semibold mt-0.5">
                ${Math.round(wallet.avgEntryLpUsd).toLocaleString()}
              </div>
            </div>
            <div>
              <div className="text-[#7D859E] text-[10px] uppercase">Live Site %</div>
              <div className="text-emerald-400 font-semibold mt-0.5">
                {wallet.pctTradesLiveSite.toFixed(0)}%
              </div>
            </div>
          </div>
        </div>

        {/* Hybrid LLM Investigator Dossier */}
        <div className="lg:col-span-5 linear-glass rounded-2xl p-6 space-y-5">
          <div className="flex items-center justify-between">
            <h2 className="text-[16px] font-semibold text-white">LLM Investigator Dossier</h2>
            <span className="text-[11px] font-mono text-blue-400">{dossier.style_tag}</span>
          </div>

          <p className="text-[13px] leading-[1.6] text-[#C4CBE0]">{dossier.summary_en}</p>

          <div className="grid grid-cols-1 gap-4 pt-2 border-t border-white/[0.08] text-[12px]">
            <div>
              <div className="font-mono text-[10px] uppercase tracking-[0.12em] text-emerald-400 mb-1.5">
                Strengths
              </div>
              <ul className="space-y-1 text-[#B6BDD4]">
                {dossier.strengths.map((s) => (
                  <li key={s}>• {s}</li>
                ))}
              </ul>
            </div>

            <div>
              <div className="font-mono text-[10px] uppercase tracking-[0.12em] text-rose-400 mb-1.5">
                Risks &amp; Mistakes
              </div>
              <ul className="space-y-1 text-[#B6BDD4]">
                {dossier.mistakes_risks.map((m) => (
                  <li key={m}>• {m}</li>
                ))}
              </ul>
            </div>

            <div className="pt-2 border-t border-white/[0.08] space-y-1.5">
              <div>
                <span className="font-mono text-[10px] uppercase text-emerald-400">When to copy: </span>
                <span className="text-[#D4DAE8]">{dossier.when_to_copy}</span>
              </div>
              <div>
                <span className="font-mono text-[10px] uppercase text-rose-400">When to skip: </span>
                <span className="text-[#D4DAE8]">{dossier.when_not_to_copy}</span>
              </div>
            </div>
          </div>
        </div>
      </section>

      {/* Recent Trades Table */}
      <section className="space-y-4">
        <h3 className="text-[16px] font-semibold text-white">Recent Indexed Swaps</h3>
        {trades.length === 0 ? (
          <div className="text-[13px] text-[#7D859E] font-mono py-6 border-t border-white/[0.08]">
            Connect PostgreSQL &amp; run Elysium 99901 indexer for full per-block swap history.
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-left border-collapse font-mono text-[12px] tabular-nums">
              <thead>
                <tr className="border-b border-white/[0.08] text-[10px] uppercase text-[#7D859E]">
                  <th className="py-2.5 pr-4">Token</th>
                  <th className="py-2.5 px-4">Side</th>
                  <th className="py-2.5 px-4 text-right">Amount</th>
                  <th className="py-2.5 px-4 text-right">Entry → +15s</th>
                  <th className="py-2.5 px-4 text-right">Copy ROI +15s</th>
                  <th className="py-2.5 pl-4 text-right">Pool LP</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-white/[0.06]">
                {trades.map((t) => (
                  <tr key={t.id}>
                    <td className="py-3 pr-4 text-white font-semibold">{t.tokenSymbol}</td>
                    <td className="py-3 px-4 text-emerald-400">{t.side}</td>
                    <td className="py-3 px-4 text-right">${t.amountUsd.toLocaleString()}</td>
                    <td className="py-3 px-4 text-right text-[#98A0B8]">
                      ${t.entryPriceUsd} → ${t.pricePlus15sUsd}
                    </td>
                    <td
                      className={`py-3 px-4 text-right font-semibold ${
                        t.copyRoi15sPct >= 0 ? 'text-emerald-400' : 'text-rose-400'
                      }`}
                    >
                      {t.copyRoi15sPct >= 0 ? '+' : ''}
                      {t.copyRoi15sPct.toFixed(1)}%
                    </td>
                    <td className="py-3 pl-4 text-right text-[#98A0B8]">
                      ${t.poolLpUsd.toLocaleString()}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </section>
    </main>
  );
}
