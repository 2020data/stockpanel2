import { ModelRegistry } from '../../core/registry.js';

/**
 * 報表組裝器：僅收集使用者勾選的分析面板，轉為統一的標準報表物件 (ReportDocument)
 */
export function assembleReport(stockData, panels) {
  if (!stockData) throw new Error('尚未載入股票資料');

  const selectedPanels = panels.filter((p) => p.checked && p.lastResult && p.chartInstance);
  if (selectedPanels.length === 0) {
    throw new Error('請至少勾選一個分析面板再匯出報表');
  }

  const sections = selectedPanels.map((panel) => {
    const model = ModelRegistry.get(panel.modelId);
    return model.getExportPayload(panel.lastResult, panel.chartInstance);
  });

  const lastRec = stockData.records[stockData.records.length - 1];
  return {
    reportTitle: `${stockData.symbol} ${stockData.name} 股票量化分析報表`,
    fileBaseName: `${stockData.symbol}_Analysis_Report_${new Date().toISOString().slice(0, 10)}`,
    symbol: stockData.symbol,
    stockName: stockData.name,
    latestDate: lastRec?.date || '-',
    latestClose: lastRec?.close || '-',
    generatedAt: new Date().toLocaleString('zh-TW'),
    sections,
  };
}
