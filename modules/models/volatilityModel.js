import * as echarts from 'echarts';

export const volatilityModel = {
  id: 'volatility-risk',
  name: '波動率與風險指標 (Volatility & VaR)',
  description: '計算滾動年化波動率、歷史風險值 (VaR)、條件風險值 (CVaR) 與最大回撤 (MDD)。',

  paramSchema: [
    { key: 'volWindow', label: '波動率滾動天期', type: 'number', default: 20, min: 5, max: 120, step: 1 },
    { key: 'confidence', label: 'VaR 信賴水準 (%)', type: 'select', options: ['95', '99'], default: '95' },
    { key: 'annualize', label: '波動率年化 (×√252)', type: 'boolean', default: true },
  ],

  compute(stockData, params) {
    const records = stockData.records;
    const dates = records.map((r) => r.date);
    const closes = records.map((r) => r.close);

    const w = Math.max(5, Number(params.volWindow) || 20);
    const conf = Number(params.confidence) || 95;
    const annFactor = params.annualize ? Math.sqrt(252) : 1;

    const logReturns = [0];
    for (let i = 1; i < closes.length; i++) {
      logReturns.push(Math.log(closes[i] / closes[i - 1]));
    }

    const rollingVol = [];
    for (let i = 0; i < logReturns.length; i++) {
      if (i < w) {
        rollingVol.push(null);
      } else {
        const slice = logReturns.slice(i - w + 1, i + 1);
        const mean = slice.reduce((a, b) => a + b, 0) / w;
        const varSum = slice.reduce((a, b) => a + (b - mean) ** 2, 0) / (w - 1);
        rollingVol.push(+(Math.sqrt(varSum) * annFactor * 100).toFixed(2));
      }
    }

    // Drawdown series
    let peak = closes[0];
    let maxDD = 0;
    const drawdowns = closes.map((p) => {
      if (p > peak) peak = p;
      const dd = ((p - peak) / peak) * 100;
      if (dd < maxDD) maxDD = dd;
      return +dd.toFixed(2);
    });

    // Historical VaR & CVaR
    const sortedRet = logReturns.slice(1).sort((a, b) => a - b);
    const varIdx = Math.max(0, Math.floor(((100 - conf) / 100) * sortedRet.length));
    const histVaR = +(Math.abs(sortedRet[varIdx]) * 100).toFixed(2);
    const tailSlice = sortedRet.slice(0, varIdx + 1);
    const histCVaR = +(Math.abs(tailSlice.reduce((a, b) => a + b, 0) / tailSlice.length) * 100).toFixed(2);

    // Annualized Return & Sharpe (Rf = 1.5%)
    const meanDaily = logReturns.slice(1).reduce((a, b) => a + b, 0) / (logReturns.length - 1);
    const stdDaily = Math.sqrt(
      logReturns.slice(1).reduce((a, b) => a + (b - meanDaily) ** 2, 0) / (logReturns.length - 2)
    );
    const annRet = +(meanDaily * 252 * 100).toFixed(2);
    const annVol = +(stdDaily * Math.sqrt(252) * 100).toFixed(2);
    const sharpe = annVol > 0 ? +((annRet - 1.5) / annVol).toFixed(2) : 0;

    const lastVol = rollingVol[rollingVol.length - 1];

    return {
      dates,
      rollingVol,
      drawdowns,
      params: { ...params, volWindow: w, confidence: conf },
      metrics: { lastVol, annRet, annVol, histVaR, histCVaR, maxDD: +maxDD.toFixed(2), sharpe },
      summary: `最新 ${w} 日${params.annualize ? '年化' : '日'}波動率 ${lastVol}%；全期年化報酬 ${annRet}%、夏普值 ${sharpe}、最大回撤 ${maxDD.toFixed(2)}%；${conf}% 單日歷史 VaR 為 -${histVaR}% (CVaR -${histCVaR}%)。`,
    };
  },

  render(containerEl, result) {
    const existing = echarts.getInstanceByDom(containerEl);
    const chart = existing || echarts.init(containerEl);

    chart.setOption({
      animation: false,
      tooltip: { trigger: 'axis' },
      legend: { top: 0, textStyle: { fontSize: 11 } },
      grid: { left: 48, right: 48, top: 34, bottom: 32 },
      xAxis: { type: 'category', data: result.dates, axisLabel: { fontSize: 10 } },
      yAxis: [
        { type: 'value', name: '波動率(%)', axisLabel: { fontSize: 10 } },
        { type: 'value', name: '回撤(%)', max: 0, axisLabel: { fontSize: 10 } },
      ],
      series: [
        { name: '滾動波動率 (%)', type: 'line', yAxisIndex: 0, data: result.rollingVol, showSymbol: false, lineStyle: { width: 1.8, color: '#8b5cf6' } },
        { name: '累積回撤 (%)', type: 'line', yAxisIndex: 1, data: result.drawdowns, showSymbol: false, lineStyle: { width: 1.2, color: '#ef4444' }, areaStyle: { color: 'rgba(239, 68, 68, 0.14)' } },
      ],
    }, true);

    return chart;
  },

  getExportPayload(result, chartInstance) {
    const m = result.metrics;
    return {
      modelId: this.id,
      title: this.name,
      summary: result.summary,
      tableHeaders: ['風險指標', '數值'],
      tableRows: [
        [`最新 ${result.params.volWindow} 日波動率`, `${m.lastVol}%`],
        ['全期年化報酬率', `${m.annRet}%`],
        ['全期年化波動率', `${m.annVol}%`],
        ['夏普比率 (Rf=1.5%)', `${m.sharpe}`],
        ['最大回撤 (MDD)', `${m.maxDD}%`],
        [`${result.params.confidence}% 單日 VaR / CVaR`, `-${m.histVaR}% / -${m.histCVaR}%`],
      ],
      chartImageBase64: chartInstance.getDataURL({ type: 'png', pixelRatio: 2, backgroundColor: '#ffffff' }),
    };
  },
};
