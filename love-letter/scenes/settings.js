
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

function makeHr() {
  const hr = document.createElement('hr');
  hr.style.cssText = 'border:0;border-top:1px solid #cbd5e1;margin:16px 0;';
  return hr;
}

export class SettingsScene {
  constructor(ctx) {
    this.ctx = ctx;

    const wrap = document.createElement('div');
    wrap.style.cssText = [
      'position:fixed',
      'inset:0',
      'overflow:auto',
      'background:#ffffff',
      'color:#000000',
      'font-family:system-ui,-apple-system,sans-serif',
      'padding:16px',
      'box-sizing:border-box',
    ].join(';');

    const inner = document.createElement('div');
    inner.style.cssText = 'max-width:720px;margin:0 auto;';

    // Header: chunky Back button on upper left, Settings centered
    const header = document.createElement('div');
    header.style.cssText = 'position:relative;display:flex;align-items:center;justify-content:center;min-height:48px;margin-bottom:8px;';

    const backBtn = document.createElement('button');
    backBtn.type = 'button';
    backBtn.textContent = 'Back';
    backBtn.style.cssText = [
      'position:absolute',
      'left:0',
      'top:50%',
      'transform:translateY(-50%)',
      'padding:10px 20px',
      'font-size:17px',
      'font-weight:700',
      'color:#000000',
      'background:#f1f5f9',
      'border:2px solid #000000',
      'border-radius:10px',
      'cursor:pointer',
      'min-height:44px',
      'min-width:84px',
    ].join(';');
    backBtn.addEventListener('click', () => {
      ctx.pulsar.back();
    });

    const title = document.createElement('h1');
    title.textContent = 'Settings';
    title.style.cssText = 'margin:0;font-size:24px;font-weight:700;color:#000000;text-align:center;';

    header.append(backBtn, title);

    // Custom settings slot between the first two <hr>s
    const customSection = document.createElement('div');
    customSection.className = 'settings-custom';
    customSection.style.cssText = 'display:flex;flex-direction:column;gap:12px;';
    const customEntries = Array.isArray(ctx.pulsar && ctx.pulsar.customSettings)
      ? ctx.pulsar.customSettings
      : [];
    const customSyncFns = [];
    let onSettingChanged = () => {};

    for (const entry of customEntries) {
      if (typeof entry === 'function') {
        entry(customSection, ctx);
      } else if (entry && entry.type === 'toggle') {
        const row = document.createElement('label');
        row.style.cssText = [
          'display:flex',
          'align-items:center',
          'justify-content:space-between',
          'gap:12px',
          'font-size:16px',
          'font-weight:600',
          'color:#000000',
          'cursor:pointer',
          'padding:4px 0',
        ].join(';');

        const textWrap = document.createElement('span');
        textWrap.textContent = entry.label || entry.name || 'Toggle';

        const input = document.createElement('input');
        input.type = 'checkbox';
        input.name = entry.name || '';
        input.checked = Boolean(typeof entry.get === 'function' ? entry.get() : false);
        input.style.cssText = 'width:22px;height:22px;cursor:pointer;accent-color:#000000;';
        input.addEventListener('change', () => {
          if (typeof entry.set === 'function') {
            entry.set(input.checked);
          }
          onSettingChanged();
        });

        customSyncFns.push(() => {
          if (typeof entry.get === 'function') {
            input.checked = Boolean(entry.get());
          }
        });

        row.append(textWrap, input);
        customSection.appendChild(row);
      } else if (entry && typeof entry.render === 'function') {
        entry.render(customSection, ctx);
      }
    }

    // Built-in settings slot between the second and third <hr>
    const builtinSection = document.createElement('div');
    builtinSection.className = 'settings-builtin';

    const clearRow = document.createElement('div');
    clearRow.style.cssText = 'display:flex;align-items:center;gap:10px;flex-wrap:wrap;';

    const clearBtn = document.createElement('button');
    clearBtn.type = 'button';
    clearBtn.textContent = 'Clear';
    clearBtn.disabled = true;
    clearBtn.style.cssText = [
      'padding:8px 16px',
      'font-size:15px',
      'font-weight:700',
      'color:#000000',
      'background:#f1f5f9',
      'border:2px solid #000000',
      'border-radius:8px',
      'min-height:40px',
    ].join(';');

    const keySelect = document.createElement('select');
    keySelect.style.cssText = [
      'padding:8px 12px',
      'font-size:15px',
      'color:#000000',
      'background:#ffffff',
      'border:1px solid #64748b',
      'border-radius:8px',
      'min-height:40px',
    ].join(';');

    clearRow.append(clearBtn, keySelect);
    builtinSection.appendChild(clearRow);

    // Blob section
    const blobHeading = document.createElement('h2');
    blobHeading.textContent = 'Blob';
    blobHeading.style.cssText = 'margin:0 0 8px 0;font-size:18px;font-weight:700;color:#000000;';

    const pre = document.createElement('pre');
    pre.style.cssText = [
      'margin:0',
      'padding:12px',
      'background:#f8fafc',
      'color:#000000',
      'border:1px solid #cbd5e1',
      'border-radius:8px',
      'font-family:ui-monospace,SFMono-Regular,Menlo,monospace',
      'font-size:12px',
      'line-height:1.45',
      'overflow-x:auto',
      'white-space:pre',
    ].join(';');

    const syncClearBtn = () => {
      const enabled = keySelect.value !== '';
      clearBtn.disabled = !enabled;
      clearBtn.style.opacity = enabled ? '1' : '0.45';
      clearBtn.style.cursor = enabled ? 'pointer' : 'default';
    };

    const refresh = () => {
      const rawBlob =
        typeof ctx.pulsar.getSaveBlob === 'function'
          ? ctx.pulsar.getSaveBlob()
          : {};
      const blob = rawBlob && typeof rawBlob === 'object' ? { ...rawBlob } : {};
      pre.textContent = formatCompactJson(blob, 80);

      for (const sync of customSyncFns) sync();

      keySelect.innerHTML = '';
      const placeholder = document.createElement('option');
      placeholder.value = '';
      placeholder.textContent = 'Select';
      keySelect.appendChild(placeholder);

      const allOpt = document.createElement('option');
      allOpt.value = '__all__';
      allOpt.textContent = '-all-';
      keySelect.appendChild(allOpt);

      for (const k of Object.keys(blob)) {
        const opt = document.createElement('option');
        opt.value = k;
        opt.textContent = k;
        keySelect.appendChild(opt);
      }

      keySelect.value = '';
      syncClearBtn();
    };

    keySelect.addEventListener('change', syncClearBtn);

    clearBtn.addEventListener('click', () => {
      const val = keySelect.value;
      if (!val) return;
      if (val === '__all__') {
        if (typeof ctx.pulsar.clearSaveBlob === 'function') {
          ctx.pulsar.clearSaveBlob();
        }
      } else if (typeof ctx.pulsar.removeSaveKey === 'function') {
        ctx.pulsar.removeSaveKey(val);
      }
      refresh();
    });

    onSettingChanged = refresh;
    refresh();

    inner.append(
      header,
      makeHr(),
      customSection,
      makeHr(),
      builtinSection,
      makeHr(),
      blobHeading,
      pre
    );
    wrap.appendChild(inner);
    ctx.el.appendChild(wrap);
  }
}
