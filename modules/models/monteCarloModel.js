import * as echarts from 'echarts';

// Box-Muller 常態分佈亂數產生器
function randn() {
  let u = 0, v = 0;
  while (u === 0) u = Math.random();
  while (v === 0) v = Math.random();
  return Math.sqrt(-2.0 * Math.log(u)) * Math.cos(2.0 * Math.PI * v);
}

function percentile(sortedArr, p) {
  const idx = (p / 100) * (sortedArr.length - 1);
  const lo = Math.floor(idx);
  const hi = Math.ceil(idx);
  if (lo === hi) return sortedArr[lo];
  return sortedArr[lo] + (sortedArr[hi] - sortedArr[lo]) * (idx - lo);
}

export const monteCarloModel = {
  id: 'monte-carlo',
  name: '蒙地卡羅股價模擬 (GBM)',
  description: '以幾何布朗運動 (Geometric Brownian Motion) 模擬未來股價路徑與信賴區間扇形圖。',

  paramSchema: [
    { key: 'horizonDays', label: '預測天數 (交易日)', type: 'number', default: 60, min: 10, max: 252, step: 5 },
    { key: 'numPaths', label: '模擬路徑數', type: 'number', default: 500, min: 100, max: 3000, step: 100 },
    { key: 'lookbackDays', label: '歷史參數估計天期', type: 'number', default: 120, min: 30, max: 250, step: 10 },
    { key: 'driftShift', label: '年化飄移調整 (%)', type: 'number', default: 0, min: -30, max: 30, step: 1 },
  ],

  compute(stockData, params) {
    const closes = stockData.records.map((r) => r.close);
    const horizon = Math.max(10, Number(params.horizonDays) || 60);
    const numPaths = Math.min(3000, Math.max(100, Number(params.numPaths) || 500));
    const lookback = Math.min(closes.length - 1, Math.max(20, Number(params.lookbackDays) || 120));
    const driftShift = (Number(params.driftShift) || 0) / 100;

    // 估計歷史日對數報酬之平均數與標準差
    const slice = closes.slice(-lookback - 1);
    const logRets = [];
    for (let i = 1; i < slice.length; i++) {
      logRets.push(Math.log(slice[i] / slice[i - 1]));
    }
    const meanDaily = logRets.reduce((a, b) => a + b, 0) / logRets.length;
    const varDaily = logRets.reduce((a, b) => a + (b - meanDaily) ** 2, 0) / (logRets.length - 1);
    const muAnn = meanDaily * 252 + driftShift;
    const sigmaAnn = Math.sqrt(varDaily * 252);

    const dt = 1 / 252;
    const driftStep = (muAnn - 0.5 * sigmaAnn * sigmaAnn) * dt;
    const volStep = sigmaAnn * Math.sqrt(dt);

    const S0 = closes[closes.length - 1];
    // stepsMatrix[t] 存所有路徑在第 t 天的價格
    const stepsMatrix = Array.from({ length: horizon + 1 }, () => new Float64Array(numPaths));
    for (let p = 0; p < numPaths; p++) {
      let s = S0;
      stepsMatrix[0][p] = s;
      for (let t = 1; t <= horizon; t++) {
        s = s * Math.exp(driftStep + volStep * randn());
        stepsMatrix[t][p] = s;
      }
    }

    const dayLabels = [];
    const p5 = [], p25 = [], p50 = [], p75 = [], p95 = [];
    for (let t = 0; t <= horizon; t++) {
      dayLabels.push(`T+${t}`);
      const sorted = Array.from(stepsMatrix[t]).sort((a, b) => a - b);
      p5.push(+percentile(sorted, 5).toFixed(2));
      p25.push(+percentile(sorted, 25).toFixed(2));
      p50.push(+percentile(sorted, 50).toFixed(2));
      p75.push(+percentile(sorted, 75).toFixed(2));
      p95.push(+percentile(sorted, 95).toFixed(2));
    }

    const endPrices = Array.from(stepsMatrix[horizon]);
    const probUp = +((endPrices.filter((v) => v > S0).length / numPaths) * 100).toFixed(1);
    const expectedEnd = +(endPrices.reduce((a, b) => a + b, 0) / numPaths).toFixed(2);

    return {
      dayLabels,
      S0,
      p5, p25, p50, p75, p95,
      params: { ...params, horizonDays: horizon, numPaths, lookbackDays: lookback },
      metrics: {
        S0,
        muAnn: +(muAnn * 100).toFixed(2),
        sigmaAnn: +(sigmaAnn * 100).toFixed(2),
        expectedEnd,
        medianEnd: p50[horizon],
        p5End: p5[horizon],
        p95End: p95[horizon],
        probUp,
      },
      summary: `GBM 模擬 ${numPaths} 條路徑預測未來 ${horizon} 個交易日（年化 μ=${(muAnn * 100).toFixed(1)}%, σ=${(sigmaAnn * 100).toFixed(1)}%）：期末中位數 ${p50[horizon]}，90% 信賴區間 [${p5[horizon]}, ${p95[horizon]}]，上漲機率 ${probUp}%。`,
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
      xAxis: { type: 'category', data: result.dayLabels, axisLabel: { fontSize: 10 } },
      yAxis: { type: 'value', scale: true, axisLabel: { fontSize: 10 } },
      series: [
        { name: 'P95 (樂觀)', type: 'line', data: result.p95, showSymbol: false, lineStyle: { width: 1.2, type: 'dashed', color: '#10b981' } },
        { name: 'P75', type: 'line', data: result.p75, showSymbol: false, lineStyle: { width: 1.2, color: '#60a5fa' } },
        { name: 'P50 (中位數)', type: 'line', data: result.p50, showSymbol: false, lineStyle: { width: 2.2, color: '#1d4ed8' } },
        { name: 'P25', type: 'line', data: result.p25, showSymbol: false, lineStyle: { width: 1.2, color: '#f59e0b' } },
        { name: 'P5 (保守)', type: 'line', data: result.p5, showSymbol: false, lineStyle: { width: 1.2, type: 'dashed', color: '#ef4444' } },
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
      tableHeaders: ['模擬統計項目', '數值'],
      tableRows: [
        ['起始股價 (S0)', `${m.S0}`],
        ['估計年化報酬 / 波動率', `${m.muAnn}% / ${m.sigmaAnn}%`],
        [`T+${result.params.horizonDays} 期望值 / 中位數`, `${m.expectedEnd} / ${m.medianEnd}`],
        ['90% 區間 (P5 ~ P95)', `${m.p5End} ~ ${m.p95End}`],
        ['期末高於現價機率', `${m.probUp}%`],
      ],
      chartImageBase64: chartInstance.getDataURL({ type: 'png', pixelRatio: 2, backgroundColor: '#ffffff' }),
    };
  },
};
