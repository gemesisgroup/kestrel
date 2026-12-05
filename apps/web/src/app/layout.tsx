import type { Metadata } from 'next';
import './globals.css';
import { Providers } from '@/components/Providers';
import { Navbar } from '@/components/Navbar';

export const metadata: Metadata = {
  title: 'KESTREL ($KSTR) — Making Elysium 99901 Data Make Sense',
  description:
    'Deterministic smart-money analytics, +5s/+15s/+60s Copyable Alpha, Fresh-Wallet Funding Graph, and DEV MODE strictly for Kinetiq Elysium L2 (99901).',
};

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="en">
      <body className="bg-white text-[#101828] min-h-screen">
        <Providers>
          <Navbar />
          {children}
        </Providers>
      </body>
    </html>
  );
}
