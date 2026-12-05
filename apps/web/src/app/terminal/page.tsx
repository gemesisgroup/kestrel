'use client';

import { useMemo, useState } from 'react';
import { useRouter } from 'next/navigation';
import { useQuery } from '@tanstack/react-query';
import {
  flexRender,
  getCoreRowModel,
  getSortedRowModel,
  useReactTable,
  type ColumnDef,
  type SortingState,
} from '@tanstack/react-table';
import { Download, Lock, Sparkles, X } from 'lucide-react';
import { hasMinTier } from '@kestrel/shared';
import { useKestrelTier } from '@/components/Providers';
import {
  API_BASE,
  apiFetch,
  DEV_BYPASS_UI,
  FALLBACK_WALLETS,
  formatHold,
  shortAddr,
  type AiQueryResponse,
  type WalletRow,
} from '@/lib/api';

type PresetId = 'all' | 'pro' | 'fresh' | 'high_lp';

export default function TerminalPage() {
  const router = useRouter();
  const { tier } = useKestrelTier();
  const [preset, setPreset] = useState<PresetId>('all');
  const [sorting, setSorting] = useState<SortingState>([]);
  const [drawerOpen, setDrawerOpen] = useState(false);
  const [aiPrompt, setAiPrompt] = useState('');
  const [aiResult, setAiResult] = useState<AiQueryResponse | null>(null);
  const [aiLoading, setAiLoading] = useState(false);
  const [aiError, setAiError] = useState<string | null>(null);

  const canAccessTerminal = hasMinTier(tier, 'SCOUT');
  const canUseCopilot = hasMinTier(tier, 'HUNTER');

  const queryParams = useMemo(() => {
    const p = new URLSearchParams({ excludeScammers: 'true' });
    if (preset === 'pro') p.set('classification', 'COPYABLE_PRO');
    if (preset === 'fresh') p.set('classification', 'FRESH_SMART_CHILD');
    if (preset === 'high_lp') p.set('minAvgLp', '50000');
    return p.toString();
  }, [preset]);

  const { data } = useQuery({
    queryKey: ['terminal-wallets', tier, queryParams],
    queryFn: () =>
      apiFetch<{ wallets: WalletRow[] }>(`/api/v1/wallets?${queryParams}`, tier),
    enabled: canAccessTerminal,
  });

  const rows = useMemo(() => {
    const base = data?.wallets ?? FALLBACK_WALLETS.filter((w) => !w.isExcluded);
    if (aiResult?.wallets) return aiResult.wallets;
    if (preset === 'pro') return base.filter((w) => w.classification === 'COPYABLE_PRO');
    if (preset === 'fresh') return base.filter((w) => w.classification === 'FRESH_SMART_CHILD');
    if (preset === 'high_lp') return base.filter((w) => w.avgEntryLpUsd >= 50000);
    return base;
  }, [data, preset, aiResult]);

  const columns = useMemo<ColumnDef<WalletRow>[]>(
    () => [
      {
        accessorKey: 'address',
        header: 'Wallet',
        cell: (info) => (
          <span className="font-mono text-white font-medium">
            {shortAddr(String(info.getValue()))}
          </span>
        ),
      },
      {
        accessorKey: 'classification',
        header: 'Class',
        cell: (info) => {
          const val = String(info.getValue());
          return (
            <span
              className={`font-mono text-[11px] ${
                val === 'FRESH_SMART_CHILD' ? 'text-blue-400' : 'text-emerald-400'
              }`}
            >
              {val}
            </span>
          );
        },
      },
      {
        accessorKey: 'copyableAlphaScore',
        header: 'Score',
        cell: (info) => (
          <span className="font-mono font-semibold text-white">{String(info.getValue())}</span>
        ),
      },
      {
        accessorKey: 'roiPct',
        header: 'Raw ROI',
        cell: (info) => (
          <span className="font-mono text-[#98A0B8]">+{Number(info.getValue()).toFixed(1)}%</span>
        ),
      },
      {
        accessorKey: 'copyRoi15sPct',
        header: 'Copy +15s',
        cell: (info) => {
          const v = Number(info.getValue());
          return (
            <span className={`font-mono font-semibold ${v >= 0 ? 'text-emerald-400' : 'text-rose-400'}`}>
              {v >= 0 ? '+' : ''}
              {v.toFixed(1)}%
            </span>
          );
        },
      },
      {
        accessorKey: 'copyWinrate15sPct',
        header: 'WR +15s',
        cell: (info) => <span className="font-mono">{Number(info.getValue()).toFixed(1)}%</span>,
      },
      {
        accessorKey: 'medianHoldSec',
        header: 'Hold',
        cell: (info) => <span className="font-mono text-[#98A0B8]">{formatHold(Number(info.getValue()))}</span>,
      },
      {
        accessorKey: 'avgEntryLpUsd',
        header: 'Avg LP',
        cell: (info) => (
          <span className="font-mono">${Math.round(Number(info.getValue())).toLocaleString()}</span>
        ),
      },
      {
        accessorKey: 'pctTradesLiveSite',
        header: 'Live Site',
        cell: (info) => (
          <span className="font-mono text-emerald-400">{Number(info.getValue()).toFixed(0)}%</span>
        ),
      },
    ],
    []
  );

  const table = useReactTable({
    data: rows,
    columns,
    state: { sorting },
    onSortingChange: setSorting,
    getCoreRowModel: getCoreRowModel(),
    getSortedRowModel: getSortedRowModel(),
  });

  const handleExport = async (presetType: 'standard' | 'fo_compat') => {
    const res = await fetch(`${API_BASE}/api/v1/exports/excel`, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        ...(DEV_BYPASS_UI ? { 'x-kestrel-dev-tier': tier } : {}),
      },
      body: JSON.stringify({ format: 'xlsx', preset: presetType, excludeScammers: true }),
    });
    if (!res.ok) return;
    const blob = await res.blob();
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `kestrel-elysium-99901-${presetType}.xlsx`;
    a.click();
    URL.revokeObjectURL(url);
  };

  const runCopilot = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!aiPrompt.trim()) return;
    setAiLoading(true);
    setAiError(null);
    try {
      const res = await apiFetch<AiQueryResponse>('/api/v1/ai/query', tier, {
        method: 'POST',
        body: JSON.stringify({ prompt: aiPrompt }),
      });
      setAiResult(res);
    } catch (err) {
      setAiError(err instanceof Error ? err.message : 'AI query failed');
    } finally {
      setAiLoading(false);
    }
  };

  if (!canAccessTerminal) {
    return (
      <main className="min-h-screen bg-[#050609] pt-36 px-6 max-w-[680px] mx-auto text-center space-y-5">
        <Lock className="w-8 h-8 text-emerald-400 mx-auto" />
        <h1 className="text-[28px] font-semibold tracking-[-0.03em] text-white">
          SCOUT Tier Required ($KSTR)
        </h1>
        <p className="text-[14px] text-[#8A92A8]">
          Real-time Smart-Money Terminal, Copyable Alpha filters, and Excel F/O exports require
          holding $KSTR on Elysium 99901 (or switch to SCOUT/HUNTER/APEX in the dev bar above).
        </p>
      </main>
    );
  }

  return (
    <main className="min-h-screen bg-[#050609] pt-28 pb-20 px-6 max-w-[1200px] mx-auto space-y-8">
      <div className="flex flex-wrap items-end justify-between gap-4">
        <div>
          <div className="text-[11px] font-mono uppercase tracking-[0.14em] text-emerald-400">
            REAL-TIME SMART-MONEY TERMINAL · TIER {tier}
          </div>
          <h1 className="text-[30px] font-semibold tracking-[-0.03em] text-white mt-1">
            Clean Copyable Wallets
          </h1>
        </div>

        <div className="flex flex-wrap items-center gap-2.5">
          <button
            type="button"
            onClick={() => handleExport('fo_compat')}
            className="h-[36px] px-4 rounded-lg linear-glass text-[12px] font-mono text-white hover:border-emerald-400/50 inline-flex items-center gap-2 transition-colors cursor-pointer"
          >
            <Download className="w-3.5 h-3.5 text-emerald-400" />
            Export .xlsx (F/O)
          </button>
          <button
            type="button"
            onClick={() => setDrawerOpen(true)}
            className="h-[36px] px-4 rounded-lg bg-blue-500 hover:bg-blue-400 text-white text-[12px] font-semibold inline-flex items-center gap-2 transition-colors cursor-pointer"
          >
            <Sparkles className="w-3.5 h-3.5" />
            Ask AI Copilot
          </button>
        </div>
      </div>

      {/* 1-Click Presets */}
      <div className="flex flex-wrap items-center gap-2 border-b border-white/[0.08] pb-4 text-[12px] font-mono">
        {(
          [
            ['all', 'All Clean'],
            ['pro', 'Copyable Pro'],
            ['fresh', 'Fresh Smart Children'],
            ['high_lp', 'High LP (>$50K)'],
          ] as const
        ).map(([id, label]) => (
          <button
            key={id}
            type="button"
            onClick={() => {
              setAiResult(null);
              setPreset(id);
            }}
            className={`px-3 py-1.5 rounded-lg transition-colors cursor-pointer ${
              preset === id && !aiResult
                ? 'bg-white text-[#050609] font-semibold'
                : 'text-[#8A92A8] hover:text-white bg-white/[0.03]'
            }`}
          >
            {label}
          </button>
        ))}

        {aiResult && (
          <span className="ml-auto inline-flex items-center gap-2 text-blue-300 text-[11px]">
            AI Filter Active: {aiResult.explanation}
            <button
              type="button"
              onClick={() => setAiResult(null)}
              className="text-white/70 hover:text-white cursor-pointer"
            >
              <X className="w-3.5 h-3.5" />
            </button>
          </span>
        )}
      </div>

      {/* TanStack Table */}
      <div className="overflow-x-auto">
        <table className="w-full text-left border-collapse tabular-nums">
          <thead>
            {table.getHeaderGroups().map((hg) => (
              <tr
                key={hg.id}
                className="border-b border-white/[0.08] text-[11px] font-mono uppercase tracking-[0.12em] text-[#7D859E]"
              >
                {hg.headers.map((header) => (
                  <th
                    key={header.id}
                    onClick={header.column.getToggleSortingHandler()}
                    className="py-3 px-3 cursor-pointer hover:text-white select-none"
                  >
                    {flexRender(header.column.columnDef.header, header.getContext())}
                  </th>
                ))}
              </tr>
            ))}
          </thead>
          <tbody className="divide-y divide-white/[0.06] text-[13px]">
            {table.getRowModel().rows.map((row) => (
              <tr
                key={row.id}
                onClick={() => router.push(`/wallet/${row.original.address}`)}
                className="hover:bg-white/[0.03] transition-colors cursor-pointer"
              >
                {row.getVisibleCells().map((cell) => (
                  <td key={cell.id} className="py-3.5 px-3">
                    {flexRender(cell.column.columnDef.cell, cell.getContext())}
                  </td>
                ))}
              </tr>
            ))}
          </tbody>
        </table>
      </div>

      {/* AI Copilot Slide-Over Drawer (HUNTER+) */}
      {drawerOpen && (
        <div className="fixed inset-0 z-50 flex justify-end bg-black/60 backdrop-blur-sm">
          <div className="w-full max-w-[440px] h-full bg-[#090B12] border-l border-white/[0.09] p-6 flex flex-col justify-between">
            <div className="space-y-5">
              <div className="flex items-center justify-between">
                <div className="flex items-center gap-2 text-[15px] font-semibold text-white">
                  <Sparkles className="w-4 h-4 text-blue-400" />
                  AI Copilot (Zod DSL)
                </div>
                <button
                  type="button"
                  onClick={() => setDrawerOpen(false)}
                  className="text-[#8A92A8] hover:text-white cursor-pointer"
                >
                  <X className="w-5 h-5" />
                </button>
              </div>

              {!canUseCopilot ? (
                <div className="text-[13px] text-[#8A92A8] py-6">
                  Requires <span className="text-white font-mono">HUNTER</span> tier ($KSTR).
                </div>
              ) : (
                <>
                  <form onSubmit={runCopilot} className="space-y-3">
                    <textarea
                      rows={3}
                      value={aiPrompt}
                      onChange={(e) => setAiPrompt(e.target.value)}
                      placeholder="e.g. Find wallets with live site >= 75%, hold > 30m, and Copy ROI +15s > 50%"
                      className="w-full rounded-xl bg-white/[0.04] border border-white/[0.1] p-3 text-[13px] text-white placeholder:text-[#6B738A] focus:outline-none focus:border-blue-400"
                    />
                    <button
                      type="submit"
                      disabled={aiLoading}
                      className="w-full h-[38px] rounded-xl bg-blue-500 hover:bg-blue-400 text-white text-[13px] font-semibold transition-colors cursor-pointer disabled:opacity-50"
                    >
                      {aiLoading ? 'Translating to DSL…' : 'Run Deterministic Filter'}
                    </button>
                  </form>

                  <div className="space-y-2">
                    <div className="text-[10px] font-mono uppercase tracking-[0.12em] text-[#7D859E]">
                      Quick Prompts
                    </div>
                    {[
                      'Найди кошельки с живым сайтом и ROI 50%',
                      'Show fresh smart children wallets on Elysium 99901',
                      'Swing traders with hold 30m and LP > 40K',
                    ].map((chip) => (
                      <button
                        key={chip}
                        type="button"
                        onClick={() => setAiPrompt(chip)}
                        className="block w-full text-left text-[12px] text-[#A7AFC6] hover:text-white bg-white/[0.03] hover:bg-white/[0.06] px-3 py-2 rounded-lg transition-colors cursor-pointer"
                      >
                        {chip}
                      </button>
                    ))}
                  </div>

                  {aiError && <div className="text-[12px] text-rose-400 font-mono">{aiError}</div>}

                  {aiResult && (
                    <div className="space-y-2 pt-3 border-t border-white/[0.08]">
                      <div className="text-[11px] font-mono text-emerald-400">
                        Validated WalletFilterDSL ({aiResult.wallets.length} matches)
                      </div>
                      <pre className="text-[11px] font-mono text-[#A7AFC6] bg-black/50 p-3 rounded-xl overflow-x-auto">
                        {JSON.stringify(aiResult.dsl, null, 2)}
                      </pre>
                    </div>
                  )}
                </>
              )}
            </div>

            <div className="text-[11px] font-mono text-[#6B738A]">
              LLM never executes raw SQL or invents PnL — strict Zod DSL only.
            </div>
          </div>
        </div>
      )}
    </main>
  );
}
