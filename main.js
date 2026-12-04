import { EventBus } from './core/eventBus.js';
import { StateStore } from './core/stateStore.js';
import { ModelRegistry, getAllModels, getAllExporters } from './core/registry.js';
import { DataManager } from './modules/data/dataManager.js';
import { ParamHub } from './modules/params/paramHub.js';
import { assembleReport } from './modules/report/reportAssembler.js';

const eventBus = new EventBus();
const store = new StateStore();
const dataManager = new DataManager();
const paramHub = new ParamHub(document.getElementById('param-hub-root'), eventBus);

const dashboardRoot = document.getElementById('dashboard-root');
const stockSelector = document.getElementById('stock-selector');
const statusBar = document.getElementById('stock-status-bar');
const exportStatusBar = document.getElementById('export-status-bar');
const exportToolbar = document.getElementById('export-toolbar');

let panelSeq = 1;

function createDefaultParams(modelId) {
  const model = ModelRegistry.get(modelId);
  const params = {};
  model.paramSchema.forEach((f) => {
    params[f.key] = f.default;
  });
  return params;
}

function createPanelState(modelId) {
  return {
    instanceId: `panel-${panelSeq++}`,
    modelId,
    checked: true,
    params: createDefaultParams(modelId),
    lastResult: null,
    chartInstance: null,
  };
}

function renderAllPanels() {
  const stock = store.getStock();
  const panels = store.getPanels();
  dashboardRoot.innerHTML = '';

  panels.forEach((panel, idx) => {
    const model = ModelRegistry.get(panel.modelId);
    const card = document.createElement('section');
    card.id = panel.instanceId;
    card.className = 'bg-white rounded-xl shadow-sm border border-slate-200 p-4 flex flex-col';

    // 面板標頭：支援直接切換模型 (Step 3) 與 勾選報表輸出 (Step 6)
    const modelOptions = getAllModels()
      .map((m) => `<option value="${m.id}" ${m.id === panel.modelId ? 'selected' : ''}>${m.name}</option>`)
      .join('');

    card.innerHTML = `
      <div class="flex flex-wrap items-center justify-between gap-2 pb-2 mb-2 border-b border-slate-100">
        <div class="flex items-center gap-2">
          <span class="text-xs font-bold text-slate-400">#${idx + 1}</span>
          <select data-swap-model="${panel.instanceId}" class="text-sm font-bold text-slate-800 bg-slate-50 border border-slate-200 rounded px-2 py-1">
            ${modelOptions}
          </select>
        </div>
        <div class="flex items-center gap-3 text-xs">
          <label class="flex items-center gap-1 cursor-pointer select-none text-slate-600">
            <input type="checkbox" data-report-check="${panel.instanceId}" ${panel.checked ? 'checked' : ''} class="accent-indigo-600 h-4 w-4" />
            加入報表
          </label>
          <button data-remove-panel="${panel.instanceId}" class="text-slate-400 hover:text-rose-600" title="移除面板">✕</button>
        </div>
      </div>
      <p data-summary="${panel.instanceId}" class="text-xs text-slate-600 bg-slate-50 rounded p-2 mb-3 leading-relaxed"></p>
      <div data-chart="${panel.instanceId}" class="w-full h-72"></div>
    `;

    dashboardRoot.appendChild(card);

    // 綁定切換分析模型事件
    card.querySelector(`[data-swap-model="${panel.instanceId}"]`).addEventListener('change', (e) => {
      const newModelId = e.target.value;
      panel.modelId = newModelId;
      panel.params = createDefaultParams(newModelId);
      if (panel.chartInstance) {
        panel.chartInstance.dispose();
        panel.chartInstance = null;
      }
      paramHub.render(store.getPanels());
      computeAndRenderSinglePanel(panel);
    });

    // 綁定報表勾選事件
    card.querySelector(`[data-report-check="${panel.instanceId}"]`).addEventListener('change', (e) => {
      panel.checked = e.target.checked;
    });

    // 綁定移除面板事件
    card.querySelector(`[data-remove-panel="${panel.instanceId}"]`).addEventListener('click', () => {
      if (panel.chartInstance) panel.chartInstance.dispose();
      store.setPanels(store.getPanels().filter((p) => p.instanceId !== panel.instanceId));
      paramHub.render(store.getPanels());
      renderAllPanels();
    });

    if (stock) computeAndRenderSinglePanel(panel);
  });

  paramHub.render(panels);
}

function computeAndRenderSinglePanel(panel) {
  const stock = store.getStock();
  if (!stock) return;
  const model = ModelRegistry.get(panel.modelId);
  const summaryEl = document.querySelector(`[data-summary="${panel.instanceId}"]`);
  const chartEl = document.querySelector(`[data-chart="${panel.instanceId}"]`);
  if (!summaryEl || !chartEl) return;

  const result = model.compute(stock, panel.params);
  panel.lastResult = result;
  summaryEl.textContent = result.summary;
  panel.chartInstance = model.render(chartEl, result);
}

function mountExporterButtons() {
  exportToolbar.innerHTML = '';
  getAllExporters().forEach((exporter) => {
    const btn = document.createElement('button');
    btn.className = `px-3 py-1.5 rounded font-medium transition ${exporter.btnClass}`;
    btn.textContent = exporter.label;
    btn.addEventListener('click', async () => {
      try {
        exportStatusBar.textContent = `正在產生 ${exporter.label}...`;
        const reportDoc = assembleReport(store.getStock(), store.getPanels());
        await exporter.export(reportDoc);
        exportStatusBar.textContent = `${exporter.label} 完成！`;
        setTimeout(() => (exportStatusBar.textContent = ''), 3000);
      } catch (err) {
        alert(err.message);
        exportStatusBar.textContent = '';
      }
    });
    exportToolbar.appendChild(btn);
  });
}

function updateStockStatus(stock) {
  const last = stock.records[stock.records.length - 1];
  statusBar.innerHTML = `
    目前標的：<strong class="text-slate-900">${stock.symbol} ${stock.name}</strong>
    ｜ 資料筆數：${stock.records.length} 交易日
    ｜ 最新日期：${last.date} (收盤 <strong>${last.close}</strong>)
    ｜ 更新時間：${stock.updatedAt}
  `;
}

// 監聽來自集中參數中心的變更事件（僅重繪對應面板）
eventBus.on('panel:params-changed', ({ instanceId }) => {
  const panel = store.getPanel(instanceId);
  if (panel) computeAndRenderSinglePanel(panel);
});

// 視窗縮放自適應重繪 ECharts
window.addEventListener('resize', () => {
  store.getPanels().forEach((p) => p.chartInstance?.resize());
});

async function init() {
  mountExporterButtons();

  // 預設掛載 4 個獨立分析面板（均線、布林、波動率、蒙地卡羅）
  store.setPanels([
    createPanelState('ma-strategy'),
    createPanelState('bollinger-bands'),
    createPanelState('volatility-risk'),
    createPanelState('monte-carlo'),
  ]);

  try {
    const manifest = await dataManager.loadManifest();
    stockSelector.innerHTML = manifest.stocks
      .map((s) => `<option value="${s.file}">${s.symbol} ${s.name}</option>`)
      .join('');

    const loadSelected = async () => {
      const stock = await dataManager.loadFromStatic(stockSelector.value);
      store.setStock(stock);
      updateStockStatus(stock);
      renderAllPanels();
    };

    stockSelector.addEventListener('change', loadSelected);
    document.getElementById('btn-refresh-data').addEventListener('click', loadSelected);

    document.getElementById('csv-upload-input').addEventListener('change', async (e) => {
      const file = e.target.files?.[0];
      if (!file) return;
      try {
        const stock = await dataManager.loadFromCsv(file);
        store.setStock(stock);
        updateStockStatus(stock);
        renderAllPanels();
      } catch (err) {
        alert(err.message);
      }
      e.target.value = '';
    });

    document.getElementById('btn-add-panel').addEventListener('click', () => {
      const panels = store.getPanels();
      panels.push(createPanelState('ma-strategy'));
      store.setPanels(panels);
      renderAllPanels();
    });

    await loadSelected();
  } catch (err) {
    statusBar.textContent = `初始化失敗：${err.message}（請透過本地伺服器或 GitHub Pages 開啟）`;
  }
}

init();
