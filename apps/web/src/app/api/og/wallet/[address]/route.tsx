import { ImageResponse } from 'next/og';
import { FALLBACK_WALLETS, shortAddr } from '@/lib/api';

export const runtime = 'edge';

export async function GET(
  _req: Request,
  context: { params: Promise<{ address: string }> }
) {
  const { address } = await context.params;
  const wallet =
    FALLBACK_WALLETS.find((w) => w.address.toLowerCase() === address.toLowerCase()) ??
    FALLBACK_WALLETS[0];

  const isClean = !wallet.isExcluded;
  const accent = isClean ? '#22C55E' : '#F43F5E';

  return new ImageResponse(
    (
      <div
        style={{
          width: '100%',
          height: '100%',
          display: 'flex',
          flexDirection: 'column',
          justifyContent: 'space-between',
          padding: '56px 64px',
          background: 'radial-gradient(circle at 75% 20%, rgba(34,197,94,0.16), #050609 60%)',
          color: '#F4F6FB',
          fontFamily: 'sans-serif',
        }}
      >
        <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
          <div style={{ display: 'flex', alignItems: 'center', gap: '12px', fontSize: 22, fontWeight: 700 }}>
            <span style={{ color: '#22C55E' }}>●</span>
            <span>KESTREL INSIGHTS</span>
            <span style={{ color: '#6B738A', fontWeight: 400 }}>· ELYSIUM 99901</span>
          </div>
          <div style={{ fontSize: 18, color: accent, letterSpacing: '0.12em', fontWeight: 700 }}>
            {wallet.classification}
          </div>
        </div>

        <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-end' }}>
          <div style={{ display: 'flex', flexDirection: 'column', gap: '10px' }}>
            <div style={{ fontSize: 18, color: '#8A92A8' }}>WALLET X-RAY</div>
            <div style={{ fontSize: 54, fontWeight: 700 }}>{shortAddr(address)}</div>
            <div style={{ fontSize: 22, color: '#98A0B8' }}>
              Raw ROI +{wallet.roiPct.toFixed(1)}% → Copyable +15s{' '}
              <span style={{ color: accent, fontWeight: 700 }}>
                {wallet.copyRoi15sPct >= 0 ? '+' : ''}
                {wallet.copyRoi15sPct.toFixed(1)}%
              </span>
            </div>
          </div>

          <div style={{ display: 'flex', flexDirection: 'column', alignItems: 'flex-end' }}>
            <div style={{ fontSize: 16, color: '#8A92A8', letterSpacing: '0.14em' }}>COPYABLE SCORE</div>
            <div style={{ fontSize: 112, fontWeight: 800, color: accent, lineHeight: 1 }}>
              {wallet.copyableAlphaScore}
            </div>
          </div>
        </div>

        <div
          style={{
            display: 'flex',
            justifyContent: 'space-between',
            borderTop: '1px solid rgba(255,255,255,0.12)',
            paddingTop: '24px',
            fontSize: 18,
            color: '#98A0B8',
          }}
        >
          <span>Raw 0s: +{wallet.roiPct.toFixed(1)}%</span>
          <span>+5s: {wallet.copyRoi5sPct >= 0 ? '+' : ''}{wallet.copyRoi5sPct.toFixed(1)}%</span>
          <span style={{ color: accent, fontWeight: 700 }}>
            +15s: {wallet.copyRoi15sPct >= 0 ? '+' : ''}{wallet.copyRoi15sPct.toFixed(1)}%
          </span>
          <span>+60s: {wallet.copyRoi60sPct >= 0 ? '+' : ''}{wallet.copyRoi60sPct.toFixed(1)}%</span>
        </div>
      </div>
    ),
    { width: 1200, height: 630 }
  );
}
