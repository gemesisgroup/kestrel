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
  { href: '/graph/0x71c49a20b3e7f8c1d4a5b6c7d8e9f01234568f2a', label: 'Graph' },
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
      <div className="pointer-events-auto max-w-[860px] mx-auto h-[48px] rounded-[14px] bg-[#080910]/78 border border-white/[0.11] backdrop-blur-xl px-4 flex items-center justify-between gap-4 shadow-[0_14px_44px_rgba(0,0,0,0.6)]">
        {/* Brand */}
        <Link href="/" className="flex items-center gap-2 shrink-0 group">
          <svg width="18" height="18" viewBox="0 0 24 24" fill="none" aria-hidden="true">
            <circle cx="12" cy="12" r="9.5" stroke="rgba(255,255,255,0.9)" strokeWidth="1.6" />
            <path d="M5 14L12 5L14.5 11L19 8.5L12 19L9.8 13.2L5 14Z" fill="#FFFFFF" />
          </svg>
          <span className="text-[13.5px] font-semibold tracking-[-0.02em] text-white">Kestrel</span>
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
                  active ? 'text-white font-medium' : 'text-[#9299AE] hover:text-white'
                }`}
              >
                {item.label}
              </Link>
            );
          })}
        </nav>

        {/* Right: Compact Tier Switch + Crisp White CTA */}
        <div className="flex items-center gap-2 shrink-0">
          {DEV_BYPASS_UI && (
            <button
              type="button"
              onClick={() => setTier(TIERS[(TIERS.indexOf(tier) + 1) % TIERS.length])}
              title="Click to cycle dev $KSTR tier"
              className="h-[30px] px-2.5 rounded-lg bg-white/[0.06] hover:bg-white/[0.11] border border-white/[0.08] text-[11px] font-mono text-[#C8CEE0] transition-colors cursor-pointer"
            >
              {tier}
            </button>
          )}

          {isConnected && address ? (
            <button
              type="button"
              onClick={() => disconnect()}
              className="h-[30px] px-3 rounded-lg bg-white/[0.1] hover:bg-white/[0.16] text-[12px] font-mono text-white transition-colors cursor-pointer"
            >
              {shortAddr(address)}
            </button>
          ) : (
            <button
              type="button"
              onClick={() => connectors[0] && connect({ connector: connectors[0] })}
              className="h-[30px] px-3.5 rounded-lg bg-white text-[#05060B] hover:bg-white/90 text-[12px] font-semibold transition-colors cursor-pointer"
            >
              Launch
            </button>
          )}
        </div>
      </div>
    </header>
  );
}
