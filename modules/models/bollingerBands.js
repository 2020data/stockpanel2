import * as echarts from 'echarts';

export const bollingerBandsModel = {
  id: 'bollinger-bands',
  name: '布林通道分析 (Bollinger Bands)',
  description: '利用移動平均與標準差通道判斷股價超買、超賣與收斂突破。',

  paramSchema: [
    { key: 'window', label: '通道天期 (日)', type: 'number', default: 20, min: 5, max: 120, step: 1 },
    { key: 'numStd', label: '標準差倍數 (σ)', type: 'number', default: 2.0, min: 0.5, max: 4.0, step: 0.1 },
    { key: 'fillBand', label: '顯示通道陰影', type: 'boolean', default: true },
  ],

  compute(stockData, params) {
    const records = stockData.records;
    const dates = records.map((r) => r.date);
    const closes = records.map((r) => r.close);

    const w = Math.max(5, Number(params.window) || 20);
    const k = Math.max(0.5, Number(params.numStd) || 2.0);

    const mid = [];
    const upper = [];
    const lower = [];
    const bandwidth = [];

    for (let i = 0; i < closes.length; i++) {
      if (i < w - 1) {
        mid.push(null);
        upper.push(null);
        lower.push(null);
        bandwidth.push(null);
      } else {
        const slice = closes.slice(i - w + 1, i + 1);
        const mean = slice.reduce((a, b) => a + b, 0) / w;
        const variance = slice.reduce((a, b) => a + (b - mean) ** 2, 0) / w;
        const std = Math.sqrt(variance);
        const up = mean + k * std;
        const lo = mean - k * std;
        mid.push(+mean.toFixed(2));
        upper.push(+up.toFixed(2));
        lower.push(+lo.toFixed(2));
        bandwidth.push(+(((up - lo) / mean) * 100).toFixed(2));
      }
    }

    const lastIdx = closes.length - 1;
    const lastClose = closes[lastIdx];
    const lastUp = upper[lastIdx];
    const lastLo = lower[lastIdx];
    const percentB = lastUp !== lastLo ? +(((lastClose - lastLo) / (lastUp - lastLo)) * 100).toFixed(1) : 50;
    const status = percentB > 100 ? '突破上軌 (偏熱)' : percentB < 0 ? '跌破下軌 (超賣)' : '通道內震盪';

    return {
      dates,
      closes,
      mid,
      upper,
      lower,
      bandwidth,
      params: { ...params, window: w, numStd: k },
      metrics: { lastClose, lastUp, lastLo, percentB, lastBandwidth: bandwidth[lastIdx], status },
      summary: `布林通道 (${w}日, ±${k}σ)：最新 %B 為 ${percentB}%，通道寬度 ${bandwidth[lastIdx]}%，目前位階屬「${status}」(上軌 ${lastUp} / 下軌 ${lastLo})。`,
    };
  },

  render(containerEl, result) {
    const existing = echarts.getInstanceByDom(containerEl);
    const chart = existing || echarts.init(containerEl);

    chart.setOption({
      animation: false,
      tooltip: { trigger: 'axis' },
      legend: { top: 0, textStyle: { fontSize: 11 } },
      grid: { left: 48, right: 20, top: 34, bottom: 32 },
      xAxis: { type: 'category', data: result.dates, axisLabel: { fontSize: 10 } },
      yAxis: { type: 'value', scale: true, axisLabel: { fontSize: 10 } },
      series: [
        { name: '上軌', type: 'line', data: result.upper, showSymbol: false, lineStyle: { width: 1.2, type: 'dashed', color: '#ef4444' } },
        {
          name: '中軌 (MA)',
          type: 'line',
          data: result.mid,
          showSymbol: false,
          lineStyle: { width: 1.4, color: '#6366f1' },
          areaStyle: result.params.fillBand ? { color: 'rgba(99, 102, 241, 0.06)' } : undefined,
        },
        { name: '下軌', type: 'line', data: result.lower, showSymbol: false, lineStyle: { width: 1.2, type: 'dashed', color: '#10b981' } },
        { name: '收盤價', type: 'line', data: result.closes, showSymbol: false, lineStyle: { width: 1.8, color: '#0f172a' } },
      ],
    }, true);

    return chart;
  },

  getExportPayload(result, chartInstance) {
    const n = result.dates.length;
    const rows = [];
    for (let i = Math.max(0, n - 5); i < n; i++) {
      rows.push([
        result.dates[i],
        String(result.closes[i]),
        result.upper[i] != null ? String(result.upper[i]) : '-',
        result.mid[i] != null ? String(result.mid[i]) : '-',
        result.lower[i] != null ? String(result.lower[i]) : '-',
      ]);
    }
    return {
      modelId: this.id,
      title: this.name,
      summary: result.summary,
      tableHeaders: ['日期', '收盤價', '上軌', '中軌', '下軌'],
      tableRows: rows,
      chartImageBase64: chartInstance.getDataURL({ type: 'png', pixelRatio: 2, backgroundColor: '#ffffff' }),
    };
  },
};
