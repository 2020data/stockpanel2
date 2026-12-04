import * as echarts from 'echarts';

function calcSMA(values, window) {
  return values.map((_, idx) => {
    if (idx < window - 1) return null;
    let sum = 0;
    for (let j = idx - window + 1; j <= idx; j++) sum += values[j];
    return +(sum / window).toFixed(2);
  });
}

function calcEMA(values, window) {
  const k = 2 / (window + 1);
  const res = [];
  let ema = null;
  for (let i = 0; i < values.length; i++) {
    if (i < window - 1) {
      res.push(null);
    } else if (i === window - 1) {
      const slice = values.slice(0, window);
      ema = slice.reduce((a, b) => a + b, 0) / window;
      res.push(+ema.toFixed(2));
    } else {
      ema = values[i] * k + ema * (1 - k);
      res.push(+ema.toFixed(2));
    }
  }
  return res;
}

export const maStrategyModel = {
  id: 'ma-strategy',
  name: '雙均線交叉策略 (MA)',
  description: '計算短/長期均線與黃金/死亡交叉訊號，評估趨勢動能。',

  paramSchema: [
    { key: 'maType', label: '均線類型', type: 'select', options: ['SMA', 'EMA'], default: 'SMA' },
    { key: 'shortWindow', label: '短期均線 (日)', type: 'number', default: 5, min: 2, max: 60, step: 1 },
    { key: 'longWindow', label: '長期均線 (日)', type: 'number', default: 20, min: 5, max: 240, step: 1 },
    { key: 'showSignals', label: '顯示買賣交叉訊號', type: 'boolean', default: true },
  ],

  compute(stockData, params) {
    const records = stockData.records;
    const dates = records.map((r) => r.date);
    const closes = records.map((r) => r.close);

    const shortW = Math.max(2, Number(params.shortWindow) || 5);
    const longW = Math.max(shortW + 1, Number(params.longWindow) || 20);
    const fn = params.maType === 'EMA' ? calcEMA : calcSMA;

    const shortMA = fn(closes, shortW);
    const longMA = fn(closes, longW);

    const buySignals = [];
    const sellSignals = [];
    for (let i = 1; i < closes.length; i++) {
      if (shortMA[i - 1] != null && longMA[i - 1] != null && shortMA[i] != null && longMA[i] != null) {
        if (shortMA[i - 1] <= longMA[i - 1] && shortMA[i] > longMA[i]) {
          buySignals.push([dates[i], closes[i]]);
        } else if (shortMA[i - 1] >= longMA[i - 1] && shortMA[i] < longMA[i]) {
          sellSignals.push([dates[i], closes[i]]);
        }
      }
    }

    const lastClose = closes[closes.length - 1];
    const lastShort = shortMA[shortMA.length - 1];
    const lastLong = longMA[longMA.length - 1];
    const trend = lastShort > lastLong ? '多頭排列 (短均 > 長均)' : '空頭排列 (短均 <= 長均)';

    return {
      dates,
      closes,
      shortMA,
      longMA,
      buySignals,
      sellSignals,
      params: { ...params, shortWindow: shortW, longWindow: longW },
      metrics: {
        lastClose,
        lastShort,
        lastLong,
        trend,
        buyCount: buySignals.length,
        sellCount: sellSignals.length,
      },
      summary: `採用 ${params.maType}(${shortW}, ${longW})，最新收盤 ${lastClose}，目前處於「${trend}」；區間共出現 ${buySignals.length} 次黃金交叉與 ${sellSignals.length} 次死亡交叉。`,
    };
  },

  render(containerEl, result) {
    const existing = echarts.getInstanceByDom(containerEl);
    const chart = existing || echarts.init(containerEl);
    const series = [
      { name: '收盤價', type: 'line', data: result.closes, showSymbol: false, lineStyle: { width: 1.8, color: '#334155' } },
      { name: `${result.params.maType}${result.params.shortWindow}`, type: 'line', data: result.shortMA, showSymbol: false, lineStyle: { width: 1.5, color: '#2563eb' } },
      { name: `${result.params.maType}${result.params.longWindow}`, type: 'line', data: result.longMA, showSymbol: false, lineStyle: { width: 1.5, color: '#f59e0b' } },
    ];

    if (result.params.showSignals) {
      series.push(
        { name: '黃金交叉 (買)', type: 'scatter', data: result.buySignals, symbol: 'triangle', symbolSize: 10, itemStyle: { color: '#ef4444' } },
        { name: '死亡交叉 (賣)', type: 'scatter', data: result.sellSignals, symbol: 'triangle', symbolRotate: 180, symbolSize: 10, itemStyle: { color: '#10b981' } }
      );
    }

    chart.setOption({
      animation: false,
      tooltip: { trigger: 'axis' },
      legend: { top: 0, textStyle: { fontSize: 11 } },
      grid: { left: 48, right: 20, top: 34, bottom: 32 },
      xAxis: { type: 'category', data: result.dates, axisLabel: { fontSize: 10 } },
      yAxis: { type: 'value', scale: true, axisLabel: { fontSize: 10 } },
      series,
    }, true);

    return chart;
  },

  getExportPayload(result, chartInstance) {
    const n = result.dates.length;
    const recentRows = [];
    for (let i = Math.max(0, n - 5); i < n; i++) {
      recentRows.push([
        result.dates[i],
        String(result.closes[i]),
        result.shortMA[i] != null ? String(result.shortMA[i]) : '-',
        result.longMA[i] != null ? String(result.longMA[i]) : '-',
      ]);
    }
    return {
      modelId: this.id,
      title: this.name,
      summary: result.summary,
      tableHeaders: ['日期', '收盤價', `${result.params.maType}${result.params.shortWindow}`, `${result.params.maType}${result.params.longWindow}`],
      tableRows: recentRows,
      chartImageBase64: chartInstance.getDataURL({ type: 'png', pixelRatio: 2, backgroundColor: '#ffffff' }),
    };
  },
};
