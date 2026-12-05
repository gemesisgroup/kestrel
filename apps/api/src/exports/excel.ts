import ExcelJS from 'exceljs';
import type { TradeRecord, WalletRecord } from '../data-store.js';

export type ExportPreset = 'standard' | 'fo_compat';

/**
 * Generates a real .xlsx workbook buffer with 2 sheets:
 * 1) Wallets_Summary (standard or F/O compatible columns)
 * 2) Recent_Clean_Entries
 */
export async function generateWalletsExcelBuffer(
  wallets: WalletRecord[],
  trades: TradeRecord[],
  preset: ExportPreset = 'standard'
): Promise<Buffer> {
  const workbook = new ExcelJS.Workbook();
  workbook.creator = 'KESTREL ($KSTR) — Elysium 99901';
  workbook.created = new Date();

  const summary = workbook.addWorksheet('Wallets_Summary');
  const baseColumns = [
    { header: 'Address', key: 'address', width: 44 },
    { header: 'Classification', key: 'classification', width: 20 },
    { header: 'Copyable_Score', key: 'copyableAlphaScore', width: 16 },
    { header: 'Raw_ROI_%', key: 'roiPct', width: 14 },
    { header: 'Copy_ROI_15s_%', key: 'copyRoi15sPct', width: 16 },
    { header: 'Copy_PnL_15s_$', key: 'copyPnl15sUsd', width: 16 },
    { header: 'Winrate_15s_%', key: 'copyWinrate15sPct', width: 16 },
    { header: 'Trades_7d', key: 'tradesCount', width: 12 },
    { header: 'Tokens_7d', key: 'tokensTraded', width: 12 },
    { header: 'Median_Hold_Min', key: 'medianHoldMin', width: 16 },
    { header: 'Avg_Entry_LP_$', key: 'avgEntryLpUsd', width: 16 },
    { header: 'Live_Site_%', key: 'pctTradesLiveSite', width: 14 },
    { header: 'Rug_Exposure_%', key: 'pctTradesRugged', width: 15 },
  ];

  summary.columns =
    preset === 'fo_compat'
      ? [
          ...baseColumns,
          { header: 'F_First_Seen', key: 'firstSeenAt', width: 24 },
          { header: 'O_Outflow_Fresh_Count', key: 'outflowFreshCount', width: 22 },
          { header: 'LLM_Style_Tag', key: 'styleTag', width: 22 },
        ]
      : [...baseColumns, { header: 'LLM_Style_Tag', key: 'styleTag', width: 22 }];

  for (const w of wallets) {
    summary.addRow({
      ...w,
      medianHoldMin: Math.round(w.medianHoldSec / 60),
    });
  }

  const entries = workbook.addWorksheet('Recent_Clean_Entries');
  entries.columns = [
    { header: 'Timestamp', key: 'timestamp', width: 24 },
    { header: 'Wallet', key: 'walletAddress', width: 44 },
    { header: 'Token_CA', key: 'tokenAddress', width: 44 },
    { header: 'Symbol', key: 'tokenSymbol', width: 12 },
    { header: 'Side', key: 'side', width: 8 },
    { header: 'Amount_USD', key: 'amountUsd', width: 14 },
    { header: 'Entry_Price_USD', key: 'entryPriceUsd', width: 16 },
    { header: 'Price_Plus_15s_USD', key: 'pricePlus15sUsd', width: 18 },
    { header: 'Copy_ROI_15s_%', key: 'copyRoi15sPct', width: 16 },
    { header: 'Pool_LP_USD', key: 'poolLpUsd', width: 16 },
    { header: 'Live_Site', key: 'tokenHasSite', width: 12 },
  ];

  for (const t of trades.slice(0, 200)) {
    entries.addRow(t);
  }

  const arrayBuffer = await workbook.xlsx.writeBuffer();
  return Buffer.from(arrayBuffer);
}

export function generateWalletsCsv(wallets: WalletRecord[]): string {
  const header = [
    'Address',
    'Classification',
    'Copyable_Score',
    'Raw_ROI_%',
    'Copy_ROI_15s_%',
    'Copy_PnL_15s_$',
    'Winrate_15s_%',
    'Median_Hold_Min',
    'Avg_Entry_LP_$',
    'Live_Site_%',
    'F_First_Seen',
    'O_Outflow_Fresh_Count',
    'LLM_Style_Tag',
  ].join(',');

  const lines = wallets.map((w) =>
    [
      w.address,
      w.classification,
      w.copyableAlphaScore,
      w.roiPct,
      w.copyRoi15sPct,
      w.copyPnl15sUsd,
      w.copyWinrate15sPct,
      Math.round(w.medianHoldSec / 60),
      w.avgEntryLpUsd,
      w.pctTradesLiveSite,
      w.firstSeenAt,
      w.outflowFreshCount,
      w.styleTag,
    ].join(',')
  );

  return [header, ...lines].join('\n');
}
