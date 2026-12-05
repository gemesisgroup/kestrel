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
  { href: '/api-hub', label: 'Docs & API' },
];

const TIERS: Tier[] = ['FREE', 'SCOUT', 'HUNTER', 'APEX'];

export function Navbar() {
  const pathname = usePathname();
  const { tier, setTier } = useKestrelTier();
  const { address, isConnected } = useAccount();
  const { connect, connectors } = useConnect();
  const { disconnect } = useDisconnect();

  return (
    <header className="sticky top-0 z-50 w-full bg-white/95 backdrop-blur-md border-b border-[#E5E7EB]/70">
      <div className="max-w-[1380px] mx-auto h-[68px] px-6 flex items-center justify-between gap-6">
        {/* Spade-inspired bold wordmark */}
        <Link href="/" className="flex items-center gap-1 shrink-0">
          <span className="font-display text-[22px] font-extrabold tracking-[-0.04em] text-[#090F05] uppercase">
            KESTREL
          </span>
          <span className="font-display text-[22px] font-extrabold text-[#3F7308] leading-none">
            &apos;
          </span>
        </Link>

        {/* Center Navigation */}
        <nav className="hidden md:flex items-center gap-8 text-[14px] font-medium">
          {NAV_ITEMS.map((item) => {
            const active =
              item.href === '/'
                ? pathname === '/'
                : pathname.startsWith(item.href.split('/').slice(0, 2).join('/'));
            return (
              <Link
                key={item.href}
                href={item.href}
                className={`transition-colors ${
                  active ? 'text-[#090F05] font-semibold' : 'text-[#4A5565] hover:text-[#090F05]'
                }`}
              >
                {item.label}
              </Link>
            );
          })}
        </nav>

        {/* Right: Dev Tier Cycle + Spade-style Clean Action Button */}
        <div className="flex items-center gap-2.5 shrink-0">
          {DEV_BYPASS_UI && (
            <button
              type="button"
              onClick={() => setTier(TIERS[(TIERS.indexOf(tier) + 1) % TIERS.length])}
              title="Click to switch dev $KSTR tier"
              className="h-[38px] px-3 bg-[#F4FAED] hover:bg-[#D8E5CA] text-[#18280E] text-[12px] font-mono font-medium transition-colors cursor-pointer"
            >
              TIER: {tier}
            </button>
          )}

          {isConnected && address ? (
            <button
              type="button"
              onClick={() => disconnect()}
              className="h-[38px] px-4 bg-[#18280E] text-[#B2EB76] hover:bg-[#090F05] text-[13px] font-mono font-medium transition-colors cursor-pointer"
            >
              {shortAddr(address)}
            </button>
          ) : (
            <button
              type="button"
              onClick={() => connectors[0] && connect({ connector: connectors[0] })}
              className="h-[38px] px-5 bg-[#F4FAED] hover:bg-[#18280E] text-[#101828] hover:text-[#B2EB76] text-[13px] font-medium transition-colors cursor-pointer"
            >
              Connect wallet
            </button>
          )}
        </div>
      </div>
    </header>
  );
}
