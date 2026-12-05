'use client';

import { use } from 'react';
import Link from 'next/link';
import { useQuery } from '@tanstack/react-query';
import { ArrowLeft, GitFork, Lock } from 'lucide-react';
import { hasMinTier } from '@kestrel/shared';
import { useKestrelTier } from '@/components/Providers';
import { apiFetch, shortAddr, type GraphResponse } from '@/lib/api';

export default function FundingGraphPage({
  params,
}: {
  params: Promise<{ address: string }>;
}) {
  const { address } = use(params);
  const { tier } = useKestrelTier();
  const canView = hasMinTier(tier, 'HUNTER');

  const { data } = useQuery({
    queryKey: ['funding-graph', address, tier],
    queryFn: () => apiFetch<GraphResponse>(`/api/v1/wallets/${address}/graph`, tier),
    enabled: canView,
  });

  const graph: GraphResponse = data ?? {
    center: address,
    nodes: [
      { id: address, label: shortAddr(address), role: 'PARENT', score: 93, ageLabel: '24d' },
      {
        id: '0x9b2e55a1c4f0d8e2b3a6c7d8e9f0123456781c04',
        label: '0x9b2e…1c04',
        role: 'FRESH_CHILD',
        score: 87,
        ageLabel: 'NEW 2h ago',
      },
      {
        id: '0x6a10f9e8d7c6b5a4938271605040302010abcdef',
        label: '0x6a10…cdef',
        role: 'FRESH_CHILD',
        score: 81,
        ageLabel: 'NEW 5h ago',
      },
    ],
    edges: [
      {
        source: address,
        target: '0x9b2e55a1c4f0d8e2b3a6c7d8e9f0123456781c04',
        asset: 'HYPE',
        amountUsd: 1180,
        timestamp: '2026-12-04T22:00:00.000Z',
      },
      {
        source: address,
        target: '0x6a10f9e8d7c6b5a4938271605040302010abcdef',
        asset: 'KNTQ',
        amountUsd: 640,
        timestamp: '2026-12-04T19:10:00.000Z',
      },
    ],
  };

  if (!canView) {
    return (
      <main className="min-h-screen bg-[#050609] pt-36 px-6 max-w-[680px] mx-auto text-center space-y-5">
        <Lock className="w-8 h-8 text-blue-400 mx-auto" />
        <h1 className="text-[28px] font-semibold text-white">HUNTER Tier Required ($KSTR)</h1>
        <p className="text-[14px] text-[#8A92A8]">
          Fresh-Wallet Funding Graph tracks newly funded wallets from proven Elysium 99901 top
          traders. Switch to HUNTER or APEX in the dev bar above to preview.
        </p>
      </main>
    );
  }

  return (
    <main className="min-h-screen bg-[#050609] pt-28 pb-20 px-6 max-w-[1120px] mx-auto space-y-8">
      <div className="flex items-center justify-between">
        <Link
          href={`/wallet/${address}`}
          className="inline-flex items-center gap-2 text-[13px] text-[#8A92A8] hover:text-white"
        >
          <ArrowLeft className="w-4 h-4" />
          Back to Wallet X-Ray
        </Link>
        <span className="inline-flex items-center gap-2 text-[11px] font-mono text-blue-400 uppercase tracking-[0.12em]">
          <GitFork className="w-3.5 h-3.5" />
          Fresh-Wallet Funding Graph · 2-Hop Traversal
        </span>
      </div>

      <div>
        <h1 className="text-[30px] font-semibold tracking-[-0.03em] text-white">
          Funding Cluster: <span className="font-mono text-emerald-400">{shortAddr(address)}</span>
        </h1>
        <p className="text-[13px] text-[#8A92A8] mt-1">
          Tracks direct HYPE / WHYPE / USDC / KNTQ funding edges (known bridges excluded).
        </p>
      </div>

      {/* Interactive SVG Node-Link Visualization */}
      <div className="linear-glass rounded-2xl p-6 overflow-x-auto">
        <svg viewBox="0 0 920 340" className="w-full h-[340px]">
          <defs>
            <linearGradient id="edgeGrad" x1="0" y1="0" x2="1" y2="0">
              <stop offset="0%" stopColor="#22C55E" stopOpacity="0.85" />
              <stop offset="100%" stopColor="#3B82F6" stopOpacity="0.95" />
            </linearGradient>
          </defs>

          {/* Curved Funding Edges */}
          {graph.edges.map((e, i) => {
            const targetY = i === 0 ? 105 : 235;
            return (
              <g key={`${e.source}-${e.target}`}>
                <path
                  d={`M 250 170 C 400 170, 440 ${targetY}, 600 ${targetY}`}
                  fill="none"
                  stroke="url(#edgeGrad)"
                  strokeWidth="2"
                />
                <text
                  x="425"
                  y={targetY === 105 ? 124 : 226}
                  fill="#93C5FD"
                  fontSize="11"
                  fontFamily="monospace"
                  textAnchor="middle"
                >
                  {e.asset} · ${e.amountUsd.toLocaleString()}
                </text>
              </g>
            );
          })}

          {/* Parent Node */}
          <g transform="translate(80, 134)">
            <rect
              width="170"
              height="72"
              rx="12"
              fill="#0E151B"
              stroke="#22C55E"
              strokeWidth="1.4"
            />
            <text x="16" y="28" fill="#22C55E" fontSize="10" fontFamily="monospace">
              PROVEN PARENT · {graph.nodes[0]?.score}
            </text>
            <text x="16" y="52" fill="#FFFFFF" fontSize="14" fontFamily="monospace" fontWeight="600">
              {graph.nodes[0]?.label}
            </text>
          </g>

          {/* Fresh Child Nodes */}
          {graph.nodes.slice(1).map((node, i) => {
            const y = i === 0 ? 69 : 199;
            return (
              <g key={node.id} transform={`translate(600, ${y})`}>
                <rect
                  width="230"
                  height="72"
                  rx="12"
                  fill="#0D1220"
                  stroke="#3B82F6"
                  strokeWidth="1.4"
                />
                <text x="16" y="28" fill="#60A5FA" fontSize="10" fontFamily="monospace">
                  FRESH CHILD · {node.ageLabel}
                </text>
                <text x="16" y="52" fill="#FFFFFF" fontSize="14" fontFamily="monospace" fontWeight="600">
                  {node.label} (Score {node.score})
                </text>
              </g>
            );
          })}
        </svg>
      </div>
    </main>
  );
}
