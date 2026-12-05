import crypto from 'node:crypto';
import {
  WalletDossierSchema,
  WalletFilterDSLSchema,
  type WalletDossier,
  type WalletFilterDSL,
} from '@kestrel/shared';
import type { WalletRecord } from '../data-store.js';

export interface LLMClientConfig {
  baseUrl: string;
  apiKey: string;
  modelFast: string;
  modelCopilot: string;
}

export class HybridLLMClient {
  private readonly cfg: LLMClientConfig;

  constructor(cfg?: Partial<LLMClientConfig>) {
    this.cfg = {
      baseUrl: cfg?.baseUrl ?? process.env.LLM_BASE_URL ?? 'https://openrouter.ai/api/v1',
      apiKey: cfg?.apiKey ?? process.env.LLM_API_KEY ?? '',
      modelFast: cfg?.modelFast ?? process.env.LLM_MODEL_FAST ?? 'google/gemini-2.5-flash',
      modelCopilot: cfg?.modelCopilot ?? process.env.LLM_MODEL_COPILOT ?? 'anthropic/claude-3.5-sonnet',
    };
  }

  computeMetricsHash(wallet: WalletRecord): string {
    const payload = JSON.stringify({
      a: wallet.address,
      c: wallet.classification,
      s: wallet.copyableAlphaScore,
      r: wallet.copyRoi15sPct,
      t: wallet.tradesCount,
      h: wallet.medianHoldSec,
    });
    return crypto.createHash('sha256').update(payload).digest('hex');
  }

  /**
   * Generates a Zod-validated WalletDossier.
   * Gracefully falls back to deterministic summary if LLM_API_KEY is unset (never 500s).
   */
  async generateDossier(wallet: WalletRecord): Promise<{ dossier: WalletDossier; modelUsed: string }> {
    if (!this.cfg.apiKey) {
      return {
        dossier: this.buildDeterministicDossier(wallet),
        modelUsed: 'deterministic-fallback',
      };
    }

    try {
      const res = await fetch(`${this.cfg.baseUrl}/chat/completions`, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${this.cfg.apiKey}`,
        },
        body: JSON.stringify({
          model: this.cfg.modelFast,
          temperature: 0.2,
          response_format: { type: 'json_object' },
          messages: [
            {
              role: 'system',
              content:
                'You are KESTREL on-chain investigator for Elysium 99901. Never invent PnL. Return strict JSON matching WalletDossierSchema.',
            },
            {
              role: 'user',
              content: JSON.stringify(wallet),
            },
          ],
        }),
      });

      if (!res.ok) throw new Error(`LLM HTTP ${res.status}`);
      const json = (await res.json()) as {
        choices?: Array<{ message?: { content?: string } }>;
      };
      const raw = json.choices?.[0]?.message?.content;
      if (!raw) throw new Error('Empty LLM response');
      const parsed = WalletDossierSchema.parse(JSON.parse(raw));
      return { dossier: parsed, modelUsed: this.cfg.modelFast };
    } catch {
      return {
        dossier: this.buildDeterministicDossier(wallet),
        modelUsed: 'deterministic-fallback',
      };
    }
  }

  /**
   * Translates natural-language Russian/English query into strict Zod-validated WalletFilterDSL.
   * NEVER generates raw SQL.
   */
  async translateCopilotQuery(prompt: string): Promise<{ dsl: WalletFilterDSL; modelUsed: string }> {
    if (!this.cfg.apiKey) {
      return {
        dsl: this.parseDeterministicDSL(prompt),
        modelUsed: 'deterministic-fallback',
      };
    }

    try {
      const res = await fetch(`${this.cfg.baseUrl}/chat/completions`, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${this.cfg.apiKey}`,
        },
        body: JSON.stringify({
          model: this.cfg.modelCopilot,
          temperature: 0.1,
          response_format: { type: 'json_object' },
          messages: [
            {
              role: 'system',
              content:
                'Translate the trader query into strict JSON matching WalletFilterDSLSchema. Never output SQL.',
            },
            { role: 'user', content: prompt },
          ],
        }),
      });

      if (!res.ok) throw new Error(`LLM HTTP ${res.status}`);
      const json = (await res.json()) as {
        choices?: Array<{ message?: { content?: string } }>;
      };
      const raw = json.choices?.[0]?.message?.content;
      if (!raw) throw new Error('Empty LLM response');
      const dsl = WalletFilterDSLSchema.parse(JSON.parse(raw));
      return { dsl, modelUsed: this.cfg.modelCopilot };
    } catch {
      return {
        dsl: this.parseDeterministicDSL(prompt),
        modelUsed: 'deterministic-fallback',
      };
    }
  }

  private buildDeterministicDossier(w: WalletRecord): WalletDossier {
    const isSniper = w.isExcluded || w.copyRoi15sPct < 0;
    const holdMin = Math.round(w.medianHoldSec / 60);

    if (isSniper) {
      return WalletDossierSchema.parse({
        style_tag: w.styleTag || 'ZERO_BLOCK_SNIPER',
        summary_ru: `Высокорисковый профиль на Elysium 99901: сырой ROI +${w.roiPct.toFixed(1)}%, но при копировании с задержкой +15с падает до ${w.copyRoi15sPct.toFixed(1)}%.`,
        summary_en: `High-risk Elysium 99901 profile: raw ROI +${w.roiPct.toFixed(1)}% collapses to ${w.copyRoi15sPct.toFixed(1)}% at +15s copy latency.`,
        strengths: [
          `Высокая скорость исполнения (медианный холд ${holdMin} мин)`,
        ],
        mistakes_risks: [
          `Сильная деградация альфы на +15s (${w.copyRoi15sPct.toFixed(1)}%) — копирование убыточно`,
          `Доля сделок в тонкой ликвидности / рагах (${w.pctTradesRugged.toFixed(1)}%)`,
        ],
        when_to_copy: 'Не рекомендуется к прямому копированию — использовать только как сигнал ранней активности.',
        when_not_to_copy: 'Пропускать любые входы в блоках T+0..T+3 и пулах с LP < $15K.',
      });
    }

    return WalletDossierSchema.parse({
      style_tag: w.styleTag || 'LIVE_APP_SWING',
      summary_ru: `Дисциплинированный трейдер Elysium 99901 (${w.classification}): копируемый ROI (+15с) +${w.copyRoi15sPct.toFixed(1)}%, медианный холд ${holdMin} мин, средняя LP входа $${Math.round(w.avgEntryLpUsd).toLocaleString()}.`,
      summary_en: `Disciplined Elysium 99901 trader (${w.classification}): +${w.copyRoi15sPct.toFixed(1)}% copyable ROI (+15s), ${holdMin}m median hold, $${Math.round(w.avgEntryLpUsd).toLocaleString()} avg entry LP.`,
      strengths: [
        `Устойчивый копируемый результат +${w.copyRoi15sPct.toFixed(1)}% (+15s) при винрейте ${w.copyWinrate15sPct.toFixed(1)}%`,
        `${w.pctTradesLiveSite.toFixed(0)}% сделок в проектах с живым сайтом и 0-block ratio ${(w.zeroBlockBuyRatio * 100).toFixed(1)}%`,
      ],
      mistakes_risks: [
        `Максимальная историческая просадка ${w.maxDrawdownPct.toFixed(1)}% — требуется риск-менеджмент позиции`,
      ],
      when_to_copy: `При входе в пулы с LP > $${Math.max(20000, Math.round(w.avgEntryLpUsd * 0.5)).toLocaleString()} и подтверждённым сайтом проекта.`,
      when_not_to_copy: 'Не догонять позицию спустя >15 минут после входа и избегать тонких пулов < $15K LP.',
    });
  }

  private parseDeterministicDSL(prompt: string): WalletFilterDSL {
    const q = prompt.toLowerCase();
    const dsl: Partial<WalletFilterDSL> = {
      window: q.includes('24h') || q.includes('24ч') ? '24h' : q.includes('30d') || q.includes('30д') ? '30d' : '7d',
      exclude_scammers: true,
      sort_by: 'copyable_alpha_score',
      limit: 15,
    };

    if (q.includes('fresh') || q.includes('свеж') || q.includes('дочерн')) {
      dsl.classification = 'FRESH_SMART_CHILD';
    }
    if (q.includes('site') || q.includes('сайт')) {
      dsl.min_pct_live_site = 75;
    }
    if (q.includes('30 мин') || q.includes('30m') || q.includes('свинг') || q.includes('swing')) {
      dsl.min_median_hold_sec = 1800;
    }
    const roiMatch = q.match(/(?:roi|ро[ий])[^\d]{0,12}(\d{1,4})/);
    if (roiMatch) {
      dsl.min_copy_roi_15s_pct = Number(roiMatch[1]);
    }
    const lpMatch = q.match(/(?:lp|ликвид)[^\d]{0,12}(\d{2,6})/);
    if (lpMatch) {
      const raw = Number(lpMatch[1]);
      dsl.min_avg_entry_lp_usd = raw < 1000 ? raw * 1000 : raw;
    }

    dsl.explanation_ru = `Детерминированный разбор фильтра: окно ${dsl.window}, анти-скам включён${dsl.min_copy_roi_15s_pct ? `, Copy ROI +15s >= ${dsl.min_copy_roi_15s_pct}%` : ''}${dsl.min_pct_live_site ? `, живой сайт >= ${dsl.min_pct_live_site}%` : ''}${dsl.classification ? `, класс ${dsl.classification}` : ''}.`;
    dsl.explanation_en = `Filtered Elysium 99901 wallets (${dsl.window}, anti-scam enabled).`;

    return WalletFilterDSLSchema.parse(dsl);
  }
}
