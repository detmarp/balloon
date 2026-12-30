// ============================================================================
// MossMenu — Right-hand accordion control panel for the Moss workbench
// Pure DOM UI module driven by sync(state) and onChange(patch) / onAction().
// ============================================================================

const MOSS_BASE_OPTS = [
  ['biomes', 'Biomes'],
  ['bands', 'Bands'],
  ['solid', 'Solid'],
];
const MOSS_DETAIL_OPTS = [
  ['none', 'None'],
  ['mottle', 'Mottle'],
  ['craters', 'Craters'],
  ['swirl', 'Swirl'],
];
const MOSS_LIGHT_OPTS = [
  ['lit', 'Lit'],
  ['hardCut', 'Hard Cut'],
  ['emissive', 'Emissive'],
];
const MOSS_SEC_OPTS = [
  ['none', 'None'],
  ['clouds', 'Clouds'],
  ['rings', 'Rings'],
  ['sunfx', 'Sun FX'],
];

const MOSS_LABEL_MAP = (opts) => Object.fromEntries(opts);
const MOSS_BASE_LABELS = MOSS_LABEL_MAP(MOSS_BASE_OPTS);
const MOSS_DETAIL_LABELS = MOSS_LABEL_MAP(MOSS_DETAIL_OPTS);
const MOSS_LIGHT_LABELS = MOSS_LABEL_MAP(MOSS_LIGHT_OPTS);
const MOSS_SEC_LABELS = MOSS_LABEL_MAP(MOSS_SEC_OPTS);

export class MossMenu {
  constructor(rs, { bodies, initialMenusVisible = false, onMenusToggle, onChange, onAction }) {
    this.rs = rs;
    this._bodies = bodies || {};
    this._onMenusToggle = onMenusToggle || (() => {});
    this._onChange = onChange || (() => {});
    this._onAction = onAction || (() => {});
    this._state = {};
    this._sections = [];
    this._menusVisible = Boolean(initialMenusVisible);
    this._lastCamInfo = '';
    this._unbindPress = null;

    this._scrollWrap = document.createElement('div');
    this._scrollWrap.className = 'pd-moss-scroll';
    this._scrollWrap.setAttribute('data-hud-scroll', '');
    this.rs.addControl(this._scrollWrap);

    this._buildSceneSection();
    this._buildObjectSection();
    this._buildBaseSection();
    this._buildDetailSection();
    this._buildLightSection();
    this._buildSecondarySection();
    this._buildToolsSection();
    this._buildTopMenuControls();
    this._buildLodBar();
    this._bindPressFeedback();
  }

  _buildTopMenuControls() {
    if (!this.rs || !this.rs.hudEl) return;
    const hud = this.rs.hudEl;
    const nav = hud.querySelector('.pd-etch-nav');
    if (!nav) return;

    const backBtn = nav.querySelector('.pd-etch-back');
    if (backBtn) backBtn.classList.add('pd-moss-back-left');

    const menuBtn = document.createElement('button');
    menuBtn.type = 'button';
    menuBtn.className = 'pd-etch-btn pd-etch-step-btn pd-etch-toggle pd-moss-menu-btn';
    menuBtn.textContent = '☰';
    menuBtn.setAttribute('aria-label', 'Toggle menus');
    hud.classList.toggle('pd-moss-menus-hidden', !this._menusVisible);
    menuBtn.classList.toggle('is-on', this._menusVisible);
    menuBtn.addEventListener('click', () => {
      this._menusVisible = !this._menusVisible;
      hud.classList.toggle('pd-moss-menus-hidden', !this._menusVisible);
      menuBtn.classList.toggle('is-on', this._menusVisible);
      this._onMenusToggle(this._menusVisible);
    });
    const bodies = this._bodies;
    const keys = Object.keys(bodies);

    const compactBar = document.createElement('div');
    compactBar.className = 'pd-moss-compact-bar';

    const stepRow = document.createElement('div');
    stepRow.className = 'pd-etch-stepper';

    const stepObject = (delta) => {
      if (!keys.length) return;
      const idx = Math.max(0, keys.indexOf(this._state.bodyName));
      const nextIdx = (idx + delta + keys.length) % keys.length;
      this._onAction('selectBody', keys[nextIdx]);
    };

    const prevBtn = document.createElement('button');
    prevBtn.type = 'button';
    prevBtn.className = 'pd-etch-btn pd-etch-step-btn';
    prevBtn.textContent = '<';
    prevBtn.addEventListener('click', () => stepObject(-1));

    const nextBtn = document.createElement('button');
    nextBtn.type = 'button';
    nextBtn.className = 'pd-etch-btn pd-etch-step-btn';
    nextBtn.textContent = '>';
    nextBtn.addEventListener('click', () => stepObject(1));

    const compactPicker = this._makePicker('Body', keys.map((k) => [k, bodies[k].label]), (v) => {
      this._onAction('selectBody', v);
    });
    this._compactPicker = compactPicker;

    stepRow.append(prevBtn, compactPicker.wrap, nextBtn);

    const resetBtn = document.createElement('button');
    resetBtn.type = 'button';
    resetBtn.className = 'pd-etch-btn pd-moss-compact-reset';
    resetBtn.textContent = 'Reset';
    resetBtn.addEventListener('click', () => this._onAction('resetAll'));

    compactBar.append(stepRow, resetBtn);
    nav.appendChild(compactBar);
    this._compactBar = compactBar;

    nav.appendChild(menuBtn);
    this._menuToggleBtn = menuBtn;
  }

  _buildLodBar() {
    if (!this.rs || !this.rs.hudEl) return;
    const bar = document.createElement('div');
    bar.className = 'pd-moss-lod-bar';

    const autoBtn = document.createElement('button');
    autoBtn.type = 'button';
    autoBtn.className = 'pd-etch-btn pd-etch-toggle pd-moss-lod-auto is-on';
    autoBtn.textContent = 'Auto';
    autoBtn.addEventListener('click', () => this._onAction('toggleLodAuto'));

    const trackWrap = document.createElement('div');
    trackWrap.className = 'pd-moss-lod-track';

    const barsEl = document.createElement('div');
    barsEl.className = 'pd-moss-lod-bars';

    const slider = document.createElement('input');
    slider.type = 'range';
    slider.className = 'pd-moss-lod-slider';
    slider.min = '0';
    slider.max = '2';
    slider.step = '0.01';
    slider.value = '0';
    slider.setAttribute('aria-label', 'LOD level');
    slider.addEventListener('input', () => {
      this._onAction('setLodOverride', parseFloat(slider.value));
    });

    trackWrap.append(barsEl, slider);

    const valEl = document.createElement('div');
    valEl.className = 'pd-moss-lod-val';
    valEl.textContent = 'LOD 0.00';

    bar.append(autoBtn, trackWrap, valEl);
    this.rs.hudEl.appendChild(bar);
    this._lodBar = bar;
    this._lodAutoBtn = autoBtn;
    this._lodBarsEl = barsEl;
    this._lodSlider = slider;
    this._lodValEl = valEl;
    this._lastLodText = '';
    this._lastBandsKey = '';
  }

  _renderLodBars(maxLod, bands) {
    if (!this._lodBarsEl || !bands || maxLod <= 0) return;
    const key = `${maxLod}:${JSON.stringify(bands)}`;
    if (key === this._lastBandsKey) return;
    this._lastBandsKey = key;
    this._lodBarsEl.textContent = '';

    const addBar = (lane, start, end, dots, colorClass) => {
      const seg = document.createElement('div');
      seg.className = `pd-moss-lod-seg ${colorClass}`;
      const leftPct = (start / maxLod) * 100;
      const widthPct = ((end - start) / maxLod) * 100;
      seg.style.top = lane === 0 ? '3px' : '11px';
      seg.style.left = `${leftPct}%`;
      seg.style.width = `${widthPct}%`;
      this._lodBarsEl.appendChild(seg);

      for (let i = 0; i < dots.length; i++) {
        const dot = document.createElement('span');
        dot.className = `pd-moss-lod-dot ${colorClass}`;
        dot.style.top = lane === 0 ? '3px' : '11px';
        dot.style.left = `${(dots[i] / maxLod) * 100}%`;
        this._lodBarsEl.appendChild(dot);
      }
    };

    if (bands.out0) {
      addBar(0, 0, bands.out0[1], [0, bands.out0[0], bands.out0[1]], 'is-l0');
    }
    if (maxLod === 1 && bands.in1) {
      addBar(1, bands.in1[0], maxLod, [bands.in1[0], bands.in1[1], maxLod], 'is-l1');
    } else if (maxLod >= 2 && bands.in1 && bands.out1) {
      addBar(
        1,
        bands.in1[0],
        bands.out1[1],
        [bands.in1[0], bands.in1[1], bands.out1[0], bands.out1[1]],
        'is-l1'
      );
      if (bands.in2) {
        addBar(0, bands.in2[0], maxLod, [bands.in2[0], bands.in2[1], maxLod], 'is-l2');
      }
    }
  }

  setLodBar({ visible, maxLod, bands, t, auto, px } = {}) {
    if (!this._lodBar) return;
    if (visible !== undefined) this._lodBar.classList.toggle('is-visible', Boolean(visible));
    if (maxLod !== undefined) this._lodSlider.max = String(maxLod);
    if (bands !== undefined && maxLod !== undefined) this._renderLodBars(maxLod, bands);
    if (auto !== undefined) this._lodAutoBtn.classList.toggle('is-on', Boolean(auto));
    if (t !== undefined) {
      if (auto) this._lodSlider.value = String(t.toFixed(2));
      const label = px !== undefined ? `LOD ${t.toFixed(2)}` : `LOD ${t.toFixed(2)}`;
      if (label !== this._lastLodText) {
        this._lastLodText = label;
        this._lodValEl.textContent = label;
      }
    }
  }

  _bindPressFeedback() {
    const hud = this.rs && this.rs.hudEl;
    if (!hud) return;
    const clear = () => {
      for (const el of hud.querySelectorAll('.is-pressed')) el.classList.remove('is-pressed');
    };
    const onDown = (e) => {
      const btn = e.target && e.target.closest ? e.target.closest('.pd-etch-btn') : null;
      if (btn && !btn.disabled) btn.classList.add('is-pressed');
    };
    hud.addEventListener('touchstart', onDown, { passive: true });
    hud.addEventListener('touchend', clear, { passive: true });
    hud.addEventListener('touchcancel', clear, { passive: true });
    hud.addEventListener('pointerdown', onDown, { passive: true });
    hud.addEventListener('pointerup', clear, { passive: true });
    hud.addEventListener('pointercancel', clear, { passive: true });
    this._unbindPress = () => {
      hud.removeEventListener('touchstart', onDown);
      hud.removeEventListener('touchend', clear);
      hud.removeEventListener('touchcancel', clear);
      hud.removeEventListener('pointerdown', onDown);
      hud.removeEventListener('pointerup', clear);
      hud.removeEventListener('pointercancel', clear);
    };
  }

  _makePicker(label, options, onSelect) {
    const wrap = document.createElement('div');
    wrap.className = 'pd-etch-btn';
    wrap.style.position = 'relative';
    wrap.style.overflow = 'hidden';
    wrap.style.padding = '7px 12px';
    wrap.style.fontSize = '14px';
    wrap.style.minWidth = '112px';
    wrap.style.textAlign = 'center';

    const labelEl = document.createElement('span');
    labelEl.textContent = `${label} ↕`;
    wrap.appendChild(labelEl);

    const select = document.createElement('select');
    select.className = 'pd-moss-select';
    select.setAttribute('aria-label', label);
    select.style.position = 'absolute';
    select.style.inset = '0';
    select.style.width = '100%';
    select.style.height = '100%';
    select.style.minWidth = '0';
    select.style.opacity = '0';
    select.style.cursor = 'pointer';
    for (const [value, text] of options) {
      const opt = document.createElement('option');
      opt.value = value;
      opt.textContent = text;
      select.appendChild(opt);
    }
    select.addEventListener('change', () => onSelect(select.value));
    wrap.appendChild(select);
    return {
      wrap,
      select,
      setLabel: (text) => { labelEl.textContent = `${text} ↕`; },
    };
  }

  _makeNote(text) {
    const el = document.createElement('pre');
    el.className = 'pd-etch-info';
    el.style.fontSize = '11px';
    el.style.padding = '6px 8px';
    el.textContent = text;
    return el;
  }

  _createSection(title, { min = [], max = [], expanded = false } = {}) {
    const wrap = document.createElement('div');
    wrap.className = 'pd-moss-section' + (expanded ? ' is-expanded' : '');

    const hdr = document.createElement('button');
    hdr.type = 'button';
    hdr.className = 'pd-etch-btn pd-moss-section-hdr';
    let isExpanded = Boolean(expanded);
    let curTitle = title;
    const syncHeader = () => {
      hdr.textContent = `${isExpanded ? '−' : '+'} ${curTitle}`;
      wrap.classList.toggle('is-expanded', isExpanded);
    };
    const section = {
      wrap,
      hdr,
      body: null,
      maxWrap: null,
      setExpanded: (v) => { isExpanded = Boolean(v); syncHeader(); },
      setTitle: (t) => { curTitle = t; syncHeader(); },
    };
    hdr.addEventListener('click', () => {
      const next = !isExpanded;
      if (next && this._sections) {
        for (const other of this._sections) {
          if (other !== section) other.setExpanded(false);
        }
      }
      isExpanded = next;
      syncHeader();
    });
    syncHeader();

    const body = document.createElement('div');
    body.className = 'pd-moss-section-body';
    for (const el of min) body.appendChild(el);

    const maxWrap = document.createElement('div');
    maxWrap.className = 'pd-moss-section-max';
    for (const el of max) maxWrap.appendChild(el);
    body.appendChild(maxWrap);

    section.body = body;
    section.maxWrap = maxWrap;

    wrap.append(hdr, body);
    this._scrollWrap.appendChild(wrap);
    if (this._sections) this._sections.push(section);
    return section;
  }

  _buildSceneSection() {
    const resetCamBtn = document.createElement('button');
    resetCamBtn.type = 'button';
    resetCamBtn.className = 'pd-etch-btn';
    resetCamBtn.textContent = 'Reset Cam';
    resetCamBtn.addEventListener('click', () => this._onAction('resetCamera'));

    const pickerBtn = document.createElement('button');
    pickerBtn.type = 'button';
    pickerBtn.className = 'pd-etch-btn pd-etch-toggle';
    pickerBtn.textContent = 'Picker';
    pickerBtn.addEventListener('click', () => this._onAction('togglePicker'));
    this._pickerBtn = pickerBtn;

    const backfillBtn = document.createElement('button');
    backfillBtn.type = 'button';
    backfillBtn.className = 'pd-etch-btn pd-etch-toggle';
    backfillBtn.textContent = 'Backfill';
    backfillBtn.addEventListener('click', () => {
      this._onChange({ backfillOn: !this._state.backfillOn });
    });
    this._backfillBtn = backfillBtn;

    const camInfoEl = this._makeNote('');
    this._camInfoEl = camInfoEl;

    this._sceneSection = this._createSection('Scene', {
      min: [resetCamBtn],
      max: [pickerBtn, backfillBtn, camInfoEl],
      expanded: false,
    });
  }

  _buildObjectSection() {
    const bodies = this._bodies;
    const keys = Object.keys(bodies);

    const stepRow = document.createElement('div');
    stepRow.className = 'pd-etch-stepper';

    const stepObject = (delta) => {
      if (!keys.length) return;
      const idx = Math.max(0, keys.indexOf(this._state.bodyName));
      const nextIdx = (idx + delta + keys.length) % keys.length;
      this._onAction('selectBody', keys[nextIdx]);
    };

    const prevBtn = document.createElement('button');
    prevBtn.type = 'button';
    prevBtn.className = 'pd-etch-btn pd-etch-step-btn';
    prevBtn.textContent = '<';
    prevBtn.addEventListener('click', () => stepObject(-1));

    const nextBtn = document.createElement('button');
    nextBtn.type = 'button';
    nextBtn.className = 'pd-etch-btn pd-etch-step-btn';
    nextBtn.textContent = '>';
    nextBtn.addEventListener('click', () => stepObject(1));

    const bodyPicker = this._makePicker('Body', keys.map((k) => [k, bodies[k].label]), (v) => {
      this._onAction('selectBody', v);
    });
    this._objectSelect = bodyPicker.select;
    stepRow.append(prevBtn, bodyPicker.wrap, nextBtn);

    const gpRow = document.createElement('div');
    gpRow.className = 'pd-etch-stepper';
    const gpPrevBtn = document.createElement('button');
    gpPrevBtn.type = 'button';
    gpPrevBtn.className = 'pd-etch-btn pd-etch-step-btn';
    gpPrevBtn.textContent = '<';
    gpPrevBtn.addEventListener('click', () => {
      this._onAction('setLevel', (this._state.level || 0) - 1);
    });

    const gpValBtn = document.createElement('button');
    gpValBtn.type = 'button';
    gpValBtn.className = 'pd-etch-btn';
    gpValBtn.style.padding = '8px 10px';
    gpValBtn.style.fontSize = '14px';
    gpValBtn.addEventListener('click', () => this._onAction('resetLevel'));

    const gpNextBtn = document.createElement('button');
    gpNextBtn.type = 'button';
    gpNextBtn.className = 'pd-etch-btn pd-etch-step-btn';
    gpNextBtn.textContent = '>';
    gpNextBtn.addEventListener('click', () => {
      this._onAction('setLevel', (this._state.level || 0) + 1);
    });

    gpRow.append(gpPrevBtn, gpValBtn, gpNextBtn);
    this._gpPrevBtn = gpPrevBtn;
    this._gpValBtn = gpValBtn;
    this._gpNextBtn = gpNextBtn;

    const faceInfoEl = this._makeNote('');
    this._faceInfoEl = faceInfoEl;

    const rotateBtn = document.createElement('button');
    rotateBtn.type = 'button';
    rotateBtn.className = 'pd-etch-btn pd-etch-toggle';
    rotateBtn.addEventListener('click', () => {
      this._onChange({ rotateOn: !this._state.rotateOn });
    });
    this._rotateBtn = rotateBtn;

    const basePicker = this._makePicker('Base', MOSS_BASE_OPTS, (v) => {
      this._onChange({ base: v });
    });
    this._baseSelect = basePicker.select;

    const detailPicker = this._makePicker('Detail', MOSS_DETAIL_OPTS, (v) => {
      this._onChange({ detail: v, detailOn: v !== 'none' });
    });
    this._detailSelect = detailPicker.select;

    const lightPicker = this._makePicker('Light', MOSS_LIGHT_OPTS, (v) => {
      this._onChange({ light: v });
    });
    this._lightSelect = lightPicker.select;

    const secPicker = this._makePicker('Secondary', MOSS_SEC_OPTS, (v) => {
      this._onChange({ secondary: v, secondaryOn: v !== 'none' });
    });
    this._secSelect = secPicker.select;

    const modRow = document.createElement('div');
    modRow.className = 'pd-etch-stepper';

    const edgesBtn = document.createElement('button');
    edgesBtn.type = 'button';
    edgesBtn.className = 'pd-etch-btn pd-etch-toggle';
    edgesBtn.style.fontSize = '13px';
    edgesBtn.style.padding = '7px 10px';
    edgesBtn.textContent = 'Edges';
    edgesBtn.addEventListener('click', () => {
      this._onChange({ edgesOn: !this._state.edgesOn });
    });
    this._edgesBtn = edgesBtn;

    const sunsetBtn = document.createElement('button');
    sunsetBtn.type = 'button';
    sunsetBtn.className = 'pd-etch-btn pd-etch-toggle';
    sunsetBtn.style.fontSize = '13px';
    sunsetBtn.style.padding = '7px 10px';
    sunsetBtn.textContent = 'Sunset';
    sunsetBtn.addEventListener('click', () => {
      this._onChange({ sunsetOn: !this._state.sunsetOn });
    });
    this._sunsetBtn = sunsetBtn;
    modRow.append(edgesBtn, sunsetBtn);

    this._objectSection = this._createSection('Object', {
      min: [stepRow],
      max: [
        gpRow,
        faceInfoEl,
        rotateBtn,
        basePicker.wrap,
        detailPicker.wrap,
        lightPicker.wrap,
        secPicker.wrap,
        modRow,
      ],
      expanded: false,
    });
  }

  _buildBaseSection() {
    this._baseNoteEl = this._makeNote('Base params later');
    this._baseSection = this._createSection('Biomes', {
      min: [],
      max: [this._baseNoteEl],
      expanded: false,
    });
  }

  _buildDetailSection() {
    const toggleBtn = document.createElement('button');
    toggleBtn.type = 'button';
    toggleBtn.className = 'pd-etch-btn pd-etch-toggle is-on';
    toggleBtn.textContent = 'On';
    toggleBtn.addEventListener('click', () => {
      this._onChange({ detailOn: !this._state.detailOn });
    });
    this._detailToggleBtn = toggleBtn;
    this._detailNoteEl = this._makeNote('Detail params later');
    this._detailSection = this._createSection('Detail', {
      min: [toggleBtn],
      max: [this._detailNoteEl],
      expanded: false,
    });
  }

  _buildLightSection() {
    this._lightNoteEl = this._makeNote('Light params later');
    this._lightSection = this._createSection('Lit', {
      min: [],
      max: [this._lightNoteEl],
      expanded: false,
    });
  }

  _buildSecondarySection() {
    const toggleBtn = document.createElement('button');
    toggleBtn.type = 'button';
    toggleBtn.className = 'pd-etch-btn pd-etch-toggle is-on';
    toggleBtn.textContent = 'On';
    toggleBtn.addEventListener('click', () => {
      this._onChange({ secondaryOn: !this._state.secondaryOn });
    });
    this._secondaryToggleBtn = toggleBtn;

    const cloudSunsetBtn = document.createElement('button');
    cloudSunsetBtn.type = 'button';
    cloudSunsetBtn.className = 'pd-etch-btn pd-etch-toggle is-on';
    cloudSunsetBtn.addEventListener('click', () => {
      this._onChange({ cloudSunsetOn: !this._state.cloudSunsetOn });
    });
    this._cloudSunsetBtn = cloudSunsetBtn;

    const ringShadowBtn = document.createElement('button');
    ringShadowBtn.type = 'button';
    ringShadowBtn.className = 'pd-etch-btn pd-etch-toggle is-on';
    ringShadowBtn.addEventListener('click', () => {
      this._onChange({ ringShadowOn: !this._state.ringShadowOn });
    });
    this._ringShadowBtn = ringShadowBtn;

    this._sunfxNoteEl = this._makeNote('Flares / glare later');

    this._secondarySection = this._createSection('Clouds', {
      min: [toggleBtn],
      max: [cloudSunsetBtn, ringShadowBtn, this._sunfxNoteEl],
      expanded: false,
    });
  }

  _buildToolsSection() {
    const lodBarBtn = document.createElement('button');
    lodBarBtn.type = 'button';
    lodBarBtn.className = 'pd-etch-btn pd-etch-toggle';
    lodBarBtn.textContent = 'LOD Bar';
    lodBarBtn.addEventListener('click', () => {
      this._onChange({ lodBarOn: !this._state.lodBarOn });
    });
    this._lodBarBtn = lodBarBtn;

    this._toolsSection = this._createSection('Tools', {
      min: [],
      max: [lodBarBtn],
      expanded: false,
    });
  }

  sync(state) {
    this._state = { ...this._state, ...state };
    const s = this._state;
    const def = this._bodies[s.bodyName];

    if (this._pickerBtn) this._pickerBtn.classList.toggle('is-on', s.camMode === 'picker');
    if (this._backfillBtn) this._backfillBtn.classList.toggle('is-on', Boolean(s.backfillOn));
    if (this._lodBarBtn) this._lodBarBtn.classList.toggle('is-on', Boolean(s.lodBarOn));

    if (this._objectSection && def) this._objectSection.setTitle(def.label);
    if (this._objectSelect && s.bodyName !== undefined) this._objectSelect.value = s.bodyName;
    if (this._compactPicker) {
      if (s.bodyName !== undefined) this._compactPicker.select.value = s.bodyName;
      if (def) this._compactPicker.setLabel(def.label);
    }
    if (this._baseSelect && s.base !== undefined) this._baseSelect.value = s.base;
    if (this._detailSelect && s.detail !== undefined) this._detailSelect.value = s.detail;
    if (this._lightSelect && s.light !== undefined) this._lightSelect.value = s.light;
    if (this._secSelect && s.secondary !== undefined) this._secSelect.value = s.secondary;

    if (this._rotateBtn) {
      this._rotateBtn.textContent = s.rotateOn ? 'Rotate: On' : 'Rotate: Off';
      this._rotateBtn.classList.toggle('is-on', Boolean(s.rotateOn));
    }
    if (this._edgesBtn) this._edgesBtn.classList.toggle('is-on', Boolean(s.edgesOn));
    if (this._sunsetBtn) this._sunsetBtn.classList.toggle('is-on', Boolean(s.sunsetOn));

    if (this._gpValBtn) {
      const lvl = s.level || 0;
      const m = lvl + 1;
      const total = 10 * m * m + 2;
      this._gpValBtn.textContent = `GP(${m},0)`;
      if (this._gpPrevBtn) this._gpPrevBtn.disabled = lvl <= 0;
      if (this._gpNextBtn) this._gpNextBtn.disabled = lvl >= 49;
      if (this._faceInfoEl) {
        this._faceInfoEl.textContent = `faces  ${total}\nhex    ${total - 12}\npent   12`;
      }
    }

    if (this._baseSection) {
      const baseLabel = MOSS_BASE_LABELS[s.base] || 'Base';
      this._baseSection.setTitle(baseLabel);
      this._baseNoteEl.textContent = `${baseLabel} params later`;
    }
    if (this._detailSection) {
      if (s.detail === 'none') {
        this._detailSection.setExpanded(false);
        this._detailSection.wrap.style.display = 'none';
      } else {
        const detailLabel = MOSS_DETAIL_LABELS[s.detail] || 'Detail';
        this._detailSection.wrap.style.display = '';
        this._detailSection.setTitle(detailLabel);
        this._detailToggleBtn.textContent = s.detailOn ? 'On' : 'Off';
        this._detailToggleBtn.classList.toggle('is-on', Boolean(s.detailOn));
        this._detailNoteEl.textContent = `${detailLabel} params later`;
      }
    }
    if (this._lightSection) {
      const lightLabel = MOSS_LIGHT_LABELS[s.light] || 'Light';
      this._lightSection.setTitle(lightLabel);
      this._lightNoteEl.textContent = `${lightLabel} params later`;
    }
    if (this._secondarySection) {
      if (s.secondary === 'none') {
        this._secondarySection.setExpanded(false);
        this._secondarySection.wrap.style.display = 'none';
      } else {
        this._secondarySection.wrap.style.display = '';
        this._secondarySection.setTitle(MOSS_SEC_LABELS[s.secondary] || 'Secondary');
        this._secondaryToggleBtn.textContent = s.secondaryOn ? 'On' : 'Off';
        this._secondaryToggleBtn.classList.toggle('is-on', Boolean(s.secondaryOn));
        this._cloudSunsetBtn.style.display = s.secondary === 'clouds' ? '' : 'none';
        this._cloudSunsetBtn.textContent = s.cloudSunsetOn ? 'Sunset: On' : 'Sunset: Off';
        this._cloudSunsetBtn.classList.toggle('is-on', Boolean(s.cloudSunsetOn));
        this._ringShadowBtn.style.display = s.secondary === 'rings' ? '' : 'none';
        this._ringShadowBtn.textContent = s.ringShadowOn ? 'Shadow: On' : 'Shadow: Off';
        this._ringShadowBtn.classList.toggle('is-on', Boolean(s.ringShadowOn));
        this._sunfxNoteEl.style.display = s.secondary === 'sunfx' ? '' : 'none';
      }
    }
  }

  setCameraInfo(c, t) {
    if (!this._camInfoEl || !this._sceneSection || !this._sceneSection.wrap.classList.contains('is-expanded')) {
      return;
    }
    const f = (n) => (Math.abs(n) < 0.05 ? 0 : n).toFixed(1);
    const text = `cam  ${f(c.x)}, ${f(c.y)}, ${f(c.z)}\nlook ${f(t.x)}, ${f(t.y)}, ${f(t.z)}`;
    if (text !== this._lastCamInfo) {
      this._lastCamInfo = text;
      this._camInfoEl.textContent = text;
    }
  }

  destroy() {
    if (this._unbindPress) {
      this._unbindPress();
      this._unbindPress = null;
    }
    this._sections = [];
  }
}
