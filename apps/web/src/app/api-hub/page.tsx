'use client';

import { useState } from 'react';
import { useQuery, useQueryClient } from '@tanstack/react-query';
import { Bell, Key, Plus, Trash2 } from 'lucide-react';
import { hasMinTier } from '@kestrel/shared';
import { useKestrelTier } from '@/components/Providers';
import { API_BASE, apiFetch } from '@/lib/api';

interface ApiKeyItem {
  id: string;
  keyPrefix: string;
  label: string;
  isActive: boolean;
  createdAt: string;
}

interface AlertItem {
  id: string;
  channel: string;
  targetUrl: string;
  isActive: boolean;
  createdAt: string;
}

export default function ApiHubPage() {
  const { tier } = useKestrelTier();
  const qc = useQueryClient();
  const [label, setLabel] = useState('Elysium Bot');
  const [newRawKey, setNewRawKey] = useState<string | null>(null);
  const [alertTarget, setAlertTarget] = useState('https://discord.com/api/webhooks/...');
  const [alertChannel, setAlertChannel] = useState<'TELEGRAM' | 'DISCORD' | 'WEBHOOK'>('WEBHOOK');

  const canKeys = hasMinTier(tier, 'HUNTER');
  const canAlerts = hasMinTier(tier, 'SCOUT');

  const { data: keysData } = useQuery({
    queryKey: ['api-keys', tier],
    queryFn: () => apiFetch<{ keys: ApiKeyItem[] }>('/api/v1/keys', tier),
    enabled: canKeys,
  });

  const { data: alertsData } = useQuery({
    queryKey: ['alerts', tier],
    queryFn: () => apiFetch<{ alerts: AlertItem[] }>('/api/v1/alerts', tier),
    enabled: canAlerts,
  });

  const createKey = async () => {
    const res = await apiFetch<{ apiKey: string }>('/api/v1/keys', tier, {
      method: 'POST',
      body: JSON.stringify({ label }),
    });
    setNewRawKey(res.apiKey);
    qc.invalidateQueries({ queryKey: ['api-keys'] });
  };

  const revokeKey = async (id: string) => {
    await apiFetch(`/api/v1/keys/${id}`, tier, { method: 'DELETE' });
    qc.invalidateQueries({ queryKey: ['api-keys'] });
  };

  const createAlert = async () => {
    await apiFetch('/api/v1/alerts', tier, {
      method: 'POST',
      body: JSON.stringify({
        channel: alertChannel,
        targetUrl: alertTarget,
        rule: { type: 'wallet_buy', targets: [], min_usd: 300, min_lp: 20000, min_score: 75 },
      }),
    });
    qc.invalidateQueries({ queryKey: ['alerts'] });
  };

  return (
    <main className="min-h-screen bg-[#050609] pt-28 pb-20 px-6 max-w-[1120px] mx-auto space-y-10">
      <div className="flex flex-wrap items-end justify-between gap-4 border-b border-white/[0.08] pb-5">
        <div>
          <div className="text-[11px] font-mono uppercase tracking-[0.14em] text-blue-400">
            $KSTR ACCESS &amp; DEVELOPER API HUB · ELYSIUM 99901
          </div>
          <h1 className="text-[30px] font-semibold tracking-[-0.03em] text-white mt-1">
            Active Tier: <span className="font-mono text-emerald-400">{tier}</span>
          </h1>
        </div>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-2 gap-8">
        {/* API Keys (SHA256 stored) */}
        <section className="linear-glass rounded-2xl p-6 space-y-5">
          <div className="flex items-center gap-2 text-[16px] font-semibold text-white">
            <Key className="w-4 h-4 text-emerald-400" />
            API Keys (SHA256 Hashed)
          </div>

          {!canKeys ? (
            <p className="text-[13px] text-[#8A92A8]">Requires HUNTER or APEX tier ($KSTR).</p>
          ) : (
            <>
              <div className="flex gap-2">
                <input
                  value={label}
                  onChange={(e) => setLabel(e.target.value)}
                  className="flex-1 rounded-lg bg-white/[0.04] border border-white/[0.1] px-3 py-2 text-[13px] text-white focus:outline-none"
                  placeholder="Key label"
                />
                <button
                  type="button"
                  onClick={createKey}
                  className="px-4 rounded-lg bg-white text-[#050609] hover:bg-emerald-400 text-[12px] font-semibold inline-flex items-center gap-1.5 cursor-pointer"
                >
                  <Plus className="w-4 h-4" />
                  Issue Key
                </button>
              </div>

              {newRawKey && (
                <div className="p-3 rounded-xl bg-emerald-500/10 border border-emerald-500/30 font-mono text-[12px] text-emerald-300 break-all">
                  <div className="text-[10px] uppercase text-emerald-400 mb-1">
                    Shown once — copy now:
                  </div>
                  {newRawKey}
                </div>
              )}

              <div className="divide-y divide-white/[0.06] text-[12px] font-mono">
                {(keysData?.keys ?? []).map((k) => (
                  <div key={k.id} className="py-3 flex items-center justify-between">
                    <div>
                      <span className="text-white">{k.label}</span>
                      <span className="ml-3 text-[#7D859E]">{k.keyPrefix}…</span>
                    </div>
                    <button
                      type="button"
                      onClick={() => revokeKey(k.id)}
                      className="text-rose-400 hover:text-rose-300 cursor-pointer"
                    >
                      <Trash2 className="w-4 h-4" />
                    </button>
                  </div>
                ))}
              </div>
            </>
          )}
        </section>

        {/* Alerts (Telegram / Discord / Webhook) */}
        <section className="linear-glass rounded-2xl p-6 space-y-5">
          <div className="flex items-center gap-2 text-[16px] font-semibold text-white">
            <Bell className="w-4 h-4 text-blue-400" />
            Telegram / Discord / Webhook Alerts
          </div>

          {!canAlerts ? (
            <p className="text-[13px] text-[#8A92A8]">Requires SCOUT+ tier ($KSTR).</p>
          ) : (
            <>
              <div className="flex gap-2">
                <select
                  value={alertChannel}
                  onChange={(e) =>
                    setAlertChannel(e.target.value as 'TELEGRAM' | 'DISCORD' | 'WEBHOOK')
                  }
                  className="rounded-lg bg-[#0B0D14] border border-white/[0.1] px-2.5 text-[12px] font-mono text-white"
                >
                  <option value="WEBHOOK">WEBHOOK</option>
                  <option value="TELEGRAM">TELEGRAM</option>
                  <option value="DISCORD">DISCORD</option>
                </select>
                <input
                  value={alertTarget}
                  onChange={(e) => setAlertTarget(e.target.value)}
                  className="flex-1 rounded-lg bg-white/[0.04] border border-white/[0.1] px-3 py-2 text-[12px] font-mono text-white focus:outline-none"
                />
                <button
                  type="button"
                  onClick={createAlert}
                  className="px-4 rounded-lg bg-blue-500 hover:bg-blue-400 text-white text-[12px] font-semibold cursor-pointer"
                >
                  Add
                </button>
              </div>

              <div className="divide-y divide-white/[0.06] text-[12px] font-mono">
                {(alertsData?.alerts ?? []).map((a) => (
                  <div key={a.id} className="py-2.5 flex items-center justify-between">
                    <span className="text-blue-400">{a.channel}</span>
                    <span className="text-[#98A0B8] truncate max-w-[260px]">{a.targetUrl}</span>
                  </div>
                ))}
              </div>
            </>
          )}
        </section>
      </div>

      {/* Ready-to-run curl & Python Snippets */}
      <section className="linear-glass rounded-2xl p-6 space-y-4">
        <h2 className="text-[16px] font-semibold text-white">Quickstart Snippets (Elysium 99901)</h2>
        <div className="grid grid-cols-1 lg:grid-cols-2 gap-4 font-mono text-[12px]">
          <pre className="bg-black/60 p-4 rounded-xl text-[#B6BDD4] overflow-x-auto">{`# Fetch real-time Copyable Alpha leaderboard
curl -H "X-Kestrel-Key: kstr_live_YOUR_KEY" \\
  "${API_BASE}/api/v1/wallets?minCopyRoi15s=40&excludeScammers=true"`}</pre>
          <pre className="bg-black/60 p-4 rounded-xl text-[#B6BDD4] overflow-x-auto">{`# Python WebSocket DEV MODE subscriber
import websockets, asyncio
async def main():
  url = "${API_BASE.replace('http', 'ws')}/api/v1/ws/stream?key=kstr_live_YOUR_KEY"
  async with websockets.connect(url) as ws:
    print(await ws.recv())
asyncio.run(main())`}</pre>
        </div>
      </section>
    </main>
  );
}
