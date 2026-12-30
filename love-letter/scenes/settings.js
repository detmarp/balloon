import { APP_VERSION } from '../version.js';
import { loadPreferences } from '../preferences.js';

function inlineJson(value) {
  if (value === null || typeof value !== 'object') {
    return JSON.stringify(value);
  }
  if (Array.isArray(value)) {
    return `[${value.map(inlineJson).join(', ')}]`;
  }
  const entries = Object.entries(value).filter(([, v]) => v !== undefined);
  return `{ ${entries.map(([k, v]) => `${JSON.stringify(k)}: ${inlineJson(v)}`).join(', ')} }`;
}

function formatCompactJson(value, maxCols = 80, indent = 0) {
  if (value === null || typeof value !== 'object') {
    return JSON.stringify(value);
  }

  const single = inlineJson(value);
  if (indent + single.length <= maxCols) {
    return single;
  }

  const pad = ' '.repeat(indent);
  const childPad = ' '.repeat(indent + 2);

  if (Array.isArray(value)) {
    if (value.length === 0) return '[]';
    const items = value.map((v) => `${childPad}${formatCompactJson(v, maxCols, indent + 2)}`);
    return `[\n${items.join(',\n')}\n${pad}]`;
  }

  const entries = Object.entries(value).filter(([, v]) => v !== undefined);
  if (entries.length === 0) return '{}';
  const lines = entries.map(([k, v]) => {
    const keyStr = `${JSON.stringify(k)}: `;
    const valSingle = inlineJson(v);
    if (indent + 2 + keyStr.length + valSingle.length <= maxCols) {
      return `${childPad}${keyStr}${valSingle}`;
    }
    return `${childPad}${keyStr}${formatCompactJson(v, maxCols, indent + 2)}`;
  });
  return `{\n${lines.join(',\n')}\n${pad}}`;
}

export class SettingsScene {
  constructor(ctx) {
    this.ctx = ctx;
    this.activeTab = 'blob';

    const wrap = document.createElement('div');
    wrap.className = 'pd-plain pd-settings';

    const title = document.createElement('div');
    title.textContent = `Settings (${APP_VERSION})`;

    const tagline = document.createElement('div');
    tagline.className = 'pd-tagline';
    tagline.textContent = 'Pulsar, HTML, Utility';

    const backRow = document.createElement('div');
    const backBtn = document.createElement('button');
    backBtn.type = 'button';
    backBtn.textContent = 'Back';
    backBtn.addEventListener('click', () => {
      ctx.pulsar.back();
    });
    backRow.appendChild(backBtn);

    if (ctx.pulsar.previousName && ctx.pulsar.previousName !== ctx.pulsar.root) {
      const menuBtn = document.createElement('button');
      menuBtn.type = 'button';
      menuBtn.textContent = 'Menu';
      menuBtn.style.marginLeft = '8px';
      menuBtn.addEventListener('click', () => {
        ctx.pulsar.home();
      });
      backRow.appendChild(menuBtn);
    }

    const tabBar = document.createElement('div');
    tabBar.className = 'pd-tabs';
    this._tabButtons = new Map();

    const tabs = [{ id: 'blob', label: 'Blob' }];
    for (const tab of tabs) {
      const btn = document.createElement('button');
      btn.type = 'button';
      btn.className = 'pd-tab';
      btn.textContent = tab.label;
      btn.addEventListener('click', () => {
        this._selectTab(tab.id);
      });
      tabBar.appendChild(btn);
      this._tabButtons.set(tab.id, btn);
    }

    this.panel = document.createElement('div');
    this.panel.className = 'pd-settings-panel';

    wrap.append(title, tagline, backRow, tabBar, this.panel);
    ctx.el.appendChild(wrap);

    this._selectTab(this.activeTab);
  }

  _selectTab(id) {
    this.activeTab = id;
    for (const [tabId, btn] of this._tabButtons.entries()) {
      btn.classList.toggle('is-active', tabId === id);
    }

    this.panel.innerHTML = '';
    if (id === 'blob') {
      const pre = document.createElement('pre');
      pre.className = 'pd-blob';
      const rawBlob =
        typeof this.ctx.pulsar.getSaveBlob === 'function'
          ? this.ctx.pulsar.getSaveBlob()
          : {};
      const blob = rawBlob && typeof rawBlob === 'object' ? { ...rawBlob } : {};
      if (!blob.preferences) {
        const { players, avatar } = loadPreferences(this.ctx.pulsar);
        blob.preferences = { players, avatar };
      }
      pre.textContent = formatCompactJson(blob, 80);
      this.panel.appendChild(pre);
    }
  }
}
