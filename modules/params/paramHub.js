import { ModelRegistry } from '../../core/registry.js';

/**
 * 集中式獨立參數模組 (ParamHub)
 * 動態讀取所有啟用面板的 paramSchema，在同一頁面分組渲染並雙向綁定事件
 */
export class ParamHub {
  constructor(rootEl, eventBus) {
    this.rootEl = rootEl;
    this.eventBus = eventBus;
  }

  render(panels) {
    this.rootEl.innerHTML = '';

    const header = document.createElement('div');
    header.className = 'flex items-center justify-between mb-3 pb-2 border-b border-slate-200';
    header.innerHTML = `
      <div>
        <h2 class="text-base font-bold text-slate-800">集中參數控制中心</h2>
        <p class="text-xs text-slate-500">調整參數將即時重算對應面板</p>
      </div>
    `;
    this.rootEl.appendChild(header);

    if (panels.length === 0) {
      const empty = document.createElement('p');
      empty.className = 'text-xs text-slate-400 py-4 text-center';
      empty.textContent = '目前無啟用的分析面板';
      this.rootEl.appendChild(empty);
      return;
    }

    panels.forEach((panel, idx) => {
      const model = ModelRegistry.get(panel.modelId);
      if (!model) return;

      const card = document.createElement('div');
      card.className = 'mb-3 p-3 rounded-lg border border-slate-200 bg-slate-50/70';

      const titleRow = document.createElement('div');
      titleRow.className = 'flex items-center justify-between mb-2';
      titleRow.innerHTML = `
        <span class="text-xs font-bold text-indigo-700">#${idx + 1} ${model.name}</span>
        <button data-reset="${panel.instanceId}" class="text-[11px] text-slate-400 hover:text-indigo-600 underline">重設</button>
      `;
      card.appendChild(titleRow);

      titleRow.querySelector('[data-reset]').addEventListener('click', () => {
        model.paramSchema.forEach((f) => {
          panel.params[f.key] = f.default;
        });
        this.render(panels);
        this.eventBus.emit('panel:params-changed', { instanceId: panel.instanceId, params: panel.params });
      });

      model.paramSchema.forEach((field) => {
        const currentVal = panel.params[field.key] ?? field.default;
        const row = this._buildFieldControl(panel, field, currentVal);
        card.appendChild(row);
      });

      this.rootEl.appendChild(card);
    });
  }

  _buildFieldControl(panel, field, currentVal) {
    const wrap = document.createElement('div');
    wrap.className = 'flex items-center justify-between gap-2 mb-2 last:mb-0';

    const label = document.createElement('label');
    label.className = 'text-xs text-slate-700';
    label.textContent = field.label;
    wrap.appendChild(label);

    let input;
    if (field.type === 'select') {
      input = document.createElement('select');
      input.className = 'text-xs border border-slate-300 rounded px-2 py-1 bg-white w-24';
      field.options.forEach((opt) => {
        const o = document.createElement('option');
        o.value = opt;
        o.textContent = opt;
        if (String(currentVal) === String(opt)) o.selected = true;
        input.appendChild(o);
      });
      input.addEventListener('change', (e) => {
        panel.params[field.key] = e.target.value;
        this.eventBus.emit('panel:params-changed', { instanceId: panel.instanceId, params: panel.params });
      });
    } else if (field.type === 'boolean') {
      input = document.createElement('input');
      input.type = 'checkbox';
      input.checked = Boolean(currentVal);
      input.className = 'h-4 w-4 accent-indigo-600 rounded cursor-pointer';
      input.addEventListener('change', (e) => {
        panel.params[field.key] = e.target.checked;
        this.eventBus.emit('panel:params-changed', { instanceId: panel.instanceId, params: panel.params });
      });
    } else {
      input = document.createElement('input');
      input.type = 'number';
      input.value = currentVal;
      if (field.min !== undefined) input.min = field.min;
      if (field.max !== undefined) input.max = field.max;
      if (field.step !== undefined) input.step = field.step;
      input.className = 'text-xs border border-slate-300 rounded px-2 py-1 bg-white w-24 text-right';
      input.addEventListener('change', (e) => {
        panel.params[field.key] = Number(e.target.value);
        this.eventBus.emit('panel:params-changed', { instanceId: panel.instanceId, params: panel.params });
      });
    }

    wrap.appendChild(input);
    return wrap;
  }
}
