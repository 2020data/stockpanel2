/**
 * 全域狀態中心：集中保存當前股價資料、已啟用面板實例與各面板參數
 */
export class StateStore {
  constructor() {
    this.currentStock = null; // { symbol, name, updatedAt, records: [...] }
    this.panels = [];         // [{ instanceId, modelId, checked, params, lastResult, chartInstance }]
  }

  setStock(stockData) {
    this.currentStock = stockData;
  }

  getStock() {
    return this.currentStock;
  }

  setPanels(panels) {
    this.panels = panels;
  }

  getPanels() {
    return this.panels;
  }

  getPanel(instanceId) {
    return this.panels.find((p) => p.instanceId === instanceId);
  }
}
