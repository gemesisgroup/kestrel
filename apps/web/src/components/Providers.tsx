'use client';

import { createContext, useContext, useState, type ReactNode } from 'react';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { createConfig, http, injected, WagmiProvider } from 'wagmi';
import { elysium99901, type Tier } from '@kestrel/shared';

const wagmiConfig = createConfig({
  chains: [elysium99901],
  connectors: [injected()],
  transports: {
    [elysium99901.id]: http('https://rpc.elysium.kinetiq.xyz'),
  },
});

interface TierContextValue {
  tier: Tier;
  setTier: (t: Tier) => void;
}

const TierContext = createContext<TierContextValue>({
  tier: 'APEX',
  setTier: () => {},
});

export function useKestrelTier() {
  return useContext(TierContext);
}

export function Providers({ children }: { children: ReactNode }) {
  const [queryClient] = useState(
    () =>
      new QueryClient({
        defaultOptions: {
          queries: { staleTime: 15_000, retry: 1 },
        },
      })
  );
  const [tier, setTier] = useState<Tier>('APEX');

  return (
    <WagmiProvider config={wagmiConfig}>
      <QueryClientProvider client={queryClient}>
        <TierContext.Provider value={{ tier, setTier }}>{children}</TierContext.Provider>
      </QueryClientProvider>
    </WagmiProvider>
  );
}
