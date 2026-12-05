import { describe, expect, it } from 'vitest';
import {
  ELYSIUM_CHAIN_ID,
  hasMinTier,
  isValidEvmAddress,
  WalletDossierSchema,
  WalletFilterDSLSchema,
} from '../index.js';

describe('@kestrel/shared core contracts', () => {
  it('locks chainId strictly to Kinetiq Elysium L2 (99901)', () => {
    expect(ELYSIUM_CHAIN_ID).toBe(99901);
  });

  it('evaluates $KSTR tier hierarchy accurately', () => {
    expect(hasMinTier('FREE', 'SCOUT')).toBe(false);
    expect(hasMinTier('SCOUT', 'SCOUT')).toBe(true);
    expect(hasMinTier('HUNTER', 'SCOUT')).toBe(true);
    expect(hasMinTier('APEX', 'HUNTER')).toBe(true);
  });

  it('validates WalletFilterDSLSchema and WalletDossierSchema via Zod', () => {
    const dsl = WalletFilterDSLSchema.parse({
      window: '7d',
      min_copy_roi_15s_pct: 40,
      explanation_ru: 'Тестовый фильтр',
    });
    expect(dsl.exclude_scammers).toBe(true);
    expect(dsl.limit).toBe(25);

    const dossier = WalletDossierSchema.parse({
      style_tag: 'LIVE_APP_SWING',
      summary_ru: 'Дисциплинированный трейдер Elysium 99901 с низким слиппеджем.',
      summary_en: 'Disciplined Elysium 99901 swing trader with low slippage.',
      strengths: ['Positive +15s copy ROI'],
      mistakes_risks: ['Moderate drawdown'],
      when_to_copy: 'On live-site pools with LP > $30K.',
      when_not_to_copy: 'Avoid thin-LP launches.',
    });
    expect(dossier.style_tag).toBe('LIVE_APP_SWING');
    expect(isValidEvmAddress('0x71c49a20b3e7f8c1d4a5b6c7d8e9f01234568f2a')).toBe(true);
  });
});
