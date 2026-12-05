'use client';

import Link from 'next/link';
import { usePathname } from 'next/navigation';
import { useAccount, useConnect, useDisconnect } from 'wagmi';
import type { Tier } from '@kestrel/shared';
import { useKestrelTier } from './Providers';
import { DEV_BYPASS_UI, shortAddr } from '@/lib/api';

const NAV_ITEMS = [
  { href: '/', label: 'X-Ray' },
  { href: '/terminal', label: 'Terminal' },
  { href: '/graph/0x71c49a20b3e7f8c1d4a5b6c7d8e9f01234568f2a', label: 'Funding Graph' },
  { href: '/dev', label: 'DEV Mode' },
  { href: '/api-hub', label: 'API Hub' },
];

const TIERS: Tier[] = ['FREE', 'SCOUT', 'HUNTER', 'APEX'];

export function Navbar() {
  const pathname = usePathname();
  const { tier, setTier } = useKestrelTier();
  const { address, isConnected } = useAccount();
  const { connect, connectors } = useConnect();
  const { disconnect } = useDisconnect();

  return (
    <header className="fixed top-4 inset-x-0 z-50 px-4 pointer-events-none">
      <div className="pointer-events-auto max-w-[1160px] mx-auto h-[52px] rounded-xl linear-glass px-4 flex items-center justify-between gap-4 shadow-[0_12px_40px_rgba(0,0,0,0.45)]">
        {/* Brand */}
        <Link href="/" className="flex items-center gap-2.5 shrink-0 group">
          <svg width="20" height="20" viewBox="0 0 24 24" fill="none" aria-hidden="true">
            <circle cx="12" cy="12" r="9.5" stroke="rgba(255,255,255,0.85)" strokeWidth="1.5" />
            <path d="M5 14L12 5L14.5 11L19 8.5L12 19L9.8 13.2L5 14Z" fill="#22C55E" />
          </svg>
          <span className="text-[14px] font-semibold tracking-[-0.02em] text-white">KESTREL</span>
          <span className="hidden sm:inline text-[11px] font-mono text-[#8A92A8]">99901</span>
        </Link>

        {/* Center Navigation */}
        <nav className="hidden md:flex items-center gap-6 text-[13px]">
          {NAV_ITEMS.map((item) => {
            const active =
              item.href === '/'
                ? pathname === '/'
                : pathname.startsWith(item.href.split('/').slice(0, 2).join('/'));
            return (
              <Link
                key={item.href}
                href={item.href}
                className={`transition-colors duration-200 ${
                  active ? 'text-white font-medium' : 'text-[#8A92A8] hover:text-white'
                }`}
              >
                {item.label}
              </Link>
            );
          })}
        </nav>

        {/* Right: Dev Tier Switcher + Non-Custodial Wallet Connect */}
        <div className="flex items-center gap-2.5 shrink-0">
          {DEV_BYPASS_UI && (
            <div className="hidden sm:flex items-center rounded-lg bg-white/[0.04] border border-white/[0.08] p-0.5 text-[10px] font-mono">
              {TIERS.map((t) => (
                <button
                  key={t}
                  type="button"
                  onClick={() => setTier(t)}
                  className={`px-2 py-1 rounded-md transition-all cursor-pointer ${
                    tier === t
                      ? 'bg-emerald-500/20 text-emerald-300 font-semibold'
                      : 'text-[#8A92A8] hover:text-white'
                  }`}
                >
                  {t}
                </button>
              ))}
            </div>
          )}

          {isConnected && address ? (
            <button
              type="button"
              onClick={() => disconnect()}
              className="h-[32px] px-3 rounded-lg bg-white/[0.08] hover:bg-white/[0.14] text-[12px] font-mono text-white transition-colors cursor-pointer"
            >
              {shortAddr(address)}
            </button>
          ) : (
            <button
              type="button"
              onClick={() => connectors[0] && connect({ connector: connectors[0] })}
              className="h-[32px] px-3.5 rounded-lg bg-white text-[#050609] hover:bg-emerald-400 text-[12px] font-semibold transition-colors duration-200 cursor-pointer"
            >
              Connect
            </button>
          )}
        </div>
      </div>
    </header>
  );
}
