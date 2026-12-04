(function () {
  'use strict';

  const { DEFAULT_PARAMS, PRESETS } = window.BalatroPresets;
  const { generateExportGLSL } = window.BalatroShaders;
  const BalatroEngine = window.BalatroEngine;

  // Exact @beui/tilt-card SPRING_MOUSE physics: { stiffness: 200, damping: 15, mass: 0.3 }
  class SpringValue {
    constructor(initial = 0, stiffness = 200, damping = 15, mass = 0.3) {
      this.value = initial;
      this.target = initial;
      this.velocity = 0;
      this.stiffness = stiffness;
      this.damping = damping;
      this.mass = mass;
    }

    set(target) {
      this.target = target;
    }

    jump(val) {
      this.value = val;
      this.target = val;
      this.velocity = 0;
    }

    step(dt) {
      const steps = Math.max(1, Math.ceil(dt / 0.004));
      const h = dt / steps;
      for (let i = 0; i < steps; i++) {
        const force = -this.stiffness * (this.value - this.target) - this.damping * this.velocity;
        const accel = force / this.mass;
        this.velocity += accel * h;
        this.value += this.velocity * h;
      }
      return this.value;
    }
  }

  const canvas = document.getElementById('gl-canvas');
  const stageRoot = document.querySelector('.stage-root');
  const cardStage = document.getElementById('card-stage');
  const studioAura = document.getElementById('studio-aura');
  const tiltCard = document.getElementById('tilt-card');
  const cardShadow = document.getElementById('card-shadow');
  const errorBanner = document.getElementById('error-banner');
  const metricsReadout = document.getElementById('metrics-readout');
  const toastEl = document.getElementById('toast');

  const btnLockCard = document.getElementById('btn-lock-card');
  const btnCardMode = document.getElementById('btn-card-mode');
  const btnPlay = document.getElementById('btn-play');
  const btnPlayLabel = document.getElementById('btn-play-label');
  const btnStep = document.getElementById('btn-step');
  const btnCrtQuick = document.getElementById('btn-crt-quick');
  const btnTogglePanel = document.getElementById('btn-toggle-panel');
  const btnReset = document.getElementById('btn-reset');
  const btnCopyGlsl = document.getElementById('btn-copy-glsl');
  const btnCopyJson = document.getElementById('btn-copy-json');
  const btnExportCard = document.getElementById('btn-export-card');
  const btnSnapshot = document.getElementById('btn-snapshot');
  const btnSwapColors = document.getElementById('btn-swap-colors');
  const btnRandColors = document.getElementById('btn-rand-colors');
  const btnBorderBronze = document.getElementById('btn-border-bronze');
  const btnBorderMatch = document.getElementById('btn-border-match');
  const btnBorderObsidian = document.getElementById('btn-border-obsidian');
  const presetGrid = document.getElementById('preset-grid');

  let activePresetId = PRESETS[0].id;
  let toastTimer = 0;
  let panelOpen = true;
  let pureMode = false;

  // @beui/tilt-card hover capability + reduced motion guards
  const reduceMotionMQ = window.matchMedia('(prefers-reduced-motion: reduce)');
  const hoverCapableMQ = window.matchMedia('(hover: hover) and (pointer: fine)');
  let canTiltPhysics = () => !reduceMotionMQ.matches && hoverCapableMQ.matches;

  // Keys locked when "锁定卡背" is enabled so switching presets never shifts/alters the card or classic frame
  const LOCKED_CARD_KEYS = new Set([
    'card_mode',
    'card_scale',
    'border_color',
    'border_width',
    'border_feather',
    'void_enabled',
    'void_size',
    'void_softness',
    'void_angle',
    'vortex_aspect',
    'offset_x',
    'offset_y',
    'tilt_enabled',
    'tilt_max',
    'glare_intensity',
  ]);
  let cardFrameLocked = Boolean(DEFAULT_PARAMS.lock_card_frame);

  // Spring instances for @beui/tilt-card hover physics (zero idle wobble, zero hover scale jump)
  const springRx = new SpringValue(0, 200, 15, 0.3);
  const springRy = new SpringValue(0, 200, 15, 0.3);
  const springGx = new SpringValue(50, 220, 20, 0.3);
  const springGy = new SpringValue(50, 220, 20, 0.3);
  const springSpot = new SpringValue(0.0, 180, 18, 0.3);
  const springSheen = new SpringValue(0.0, 180, 18, 0.3);
  let pointerHoveringCard = false;

  function showToast(msg) {
    toastEl.textContent = msg;
    toastEl.hidden = false;
    clearTimeout(toastTimer);
    toastTimer = setTimeout(() => {
      toastEl.hidden = true;
    }, 2400);
  }

  function formatParamValue(key, raw) {
    const n = Number(raw);
    if (key === 'iterations' || key === 'pixel_filter' || key === 'scanlines') {
      return String(Math.round(n));
    }
    if (
      key === 'morph_a' ||
      key === 'distortion' ||
      key === 'scale' ||
      key === 'feather' ||
      key === 'noise' ||
      key === 'border_width' ||
      key === 'border_feather'
    ) {
      return n.toFixed(3);
    }
    if (key === 'uv_scale' || key === 'tilt_max') {
      return n.toFixed(1);
    }
    return n.toFixed(2);
  }

  function syncSliderVisual(input) {
    input.style.setProperty('--attr-min', input.min || '0');
    input.style.setProperty('--attr-max', input.max || '100');
    input.style.setProperty('--control-value', input.value);
    const key = input.dataset.key;
    const formatted = formatParamValue(key, input.value);
    input.setAttribute('aria-valuetext', formatted);
    const out = document.getElementById(`val-${key}`);
    if (out) out.textContent = formatted;
  }

  function syncCheckboxVisual(input) {
    const key = input.dataset.key;
    const badge = document.getElementById(`badge-${key}`);
    if (badge) badge.textContent = input.checked ? '开' : '关';
    if (key === 'crt_enabled') {
      btnCrtQuick.setAttribute('aria-pressed', String(input.checked));
      btnCrtQuick.textContent = input.checked ? 'CRT: 开' : 'CRT: 关';
    }
    if (key === 'card_mode') {
      btnCardMode.setAttribute('aria-pressed', String(input.checked));
      btnCardMode.textContent = input.checked ? '模式: 卡背' : '模式: 全屏';
    }
  }

  function syncColorVisual(input) {
    const key = input.dataset.key;
    const hex = input.value.toUpperCase();
    const out = document.getElementById(`val-${key}`);
    if (out) out.textContent = hex;
  }

  function hexToRgbaCss(hex, alpha) {
    const clean = (hex || '#B84B14').replace('#', '');
    if (clean.length !== 6) return `rgba(184, 75, 20, ${alpha})`;
    const r = parseInt(clean.slice(0, 2), 16);
    const g = parseInt(clean.slice(2, 4), 16);
    const b = parseInt(clean.slice(4, 6), 16);
    return `rgba(${r}, ${g}, ${b}, ${alpha})`;
  }

  // Initialize WebGL Engine
  let engine;
  try {
    engine = new BalatroEngine(canvas, DEFAULT_PARAMS);
  } catch (err) {
    errorBanner.textContent = `WebGL 初始化失败：${err.message}`;
    errorBanner.hidden = false;
    return;
  }

  engine.onMetrics = (m) => {
    metricsReadout.textContent = `${m.webgl} · ${m.fps} FPS · ${m.width}×${m.height}`;
  };

  function syncCardStageCSS() {
    const p = engine.params;
    cardStage.classList.toggle('is-fullscreen', !p.card_mode);
    tiltCard.style.setProperty('--card-scale', String(p.card_scale));
    tiltCard.style.setProperty('--glare-amount', String(p.glare_intensity));
    studioAura.style.setProperty('--aura-color', hexToRgbaCss(p.colour_1, 0.22));
    // Resize canvas cleanly after layout update
    requestAnimationFrame(() => engine.resize());
  }

  // ResizeObserver keeps high-DPI card canvas razor-sharp on any window/scale/mode change
  if (typeof ResizeObserver !== 'undefined') {
    const ro = new ResizeObserver(() => engine.resize());
    ro.observe(tiltCard);
  }
  window.addEventListener('resize', () => engine.resize());

  // Drive exact @beui/tilt-card spring physics (dead-still at 0deg when idle; responds ONLY on hover)
  engine.onFrame = (dt) => {
    const p = engine.params;
    if (!p.card_mode) return;

    const physicsOn = p.tilt_enabled && canTiltPhysics();
    if (!physicsOn || !pointerHoveringCard) {
      springRx.set(0);
      springRy.set(0);
      springGx.set(50);
      springGy.set(50);
      springSpot.set(0.0);
      springSheen.set(0.0);
    }

    const rx = springRx.step(dt);
    const ry = springRy.step(dt);
    const gx = springGx.step(dt);
    const gy = springGy.step(dt);
    const spot = springSpot.step(dt);
    const sheen = springSheen.step(dt);

    tiltCard.style.setProperty('--rx', `${rx.toFixed(3)}deg`);
    tiltCard.style.setProperty('--ry', `${ry.toFixed(3)}deg`);
    tiltCard.style.setProperty('--gx', `${gx.toFixed(2)}%`);
    tiltCard.style.setProperty('--gy', `${gy.toFixed(2)}%`);
    tiltCard.style.setProperty('--glare-spot', spot.toFixed(3));
    tiltCard.style.setProperty('--glare-active', sheen.toFixed(3));

    const maxDeg = Math.max(p.tilt_max, 1);
    const sheenX = (ry / maxDeg) * 26;
    const sheenY = (-rx / maxDeg) * 22;
    const sheenAngle = 118 + ry * 1.4;
    tiltCard.style.setProperty('--sheen-x', `${sheenX.toFixed(2)}%`);
    tiltCard.style.setProperty('--sheen-y', `${sheenY.toFixed(2)}%`);
    tiltCard.style.setProperty('--sheen-angle', `${sheenAngle.toFixed(1)}deg`);

    const sx = (-ry * 1.55).toFixed(2);
    const sy = (16 + rx * 1.35).toFixed(2);
    cardShadow.style.setProperty('--sx', `${sx}px`);
    cardShadow.style.setProperty('--sy', `${sy}px`);
    cardShadow.style.setProperty('--ss', '0.96');
  };

  // Build preset cards
  function renderPresets() {
    presetGrid.innerHTML = '';
    for (const preset of PRESETS) {
      const card = document.createElement('button');
      card.type = 'button';
      card.className = 'preset-card' + (preset.id === activePresetId ? ' is-active' : '');
      card.dataset.presetId = preset.id;
      card.setAttribute('aria-pressed', String(preset.id === activePresetId));

      card.innerHTML = `
        <span class="preset-top">
          <span class="preset-name">${preset.name}</span>
          <span class="preset-tag">${preset.tag}</span>
        </span>
        <span class="preset-bottom">
          <span class="preset-desc">${preset.desc}</span>
          <span class="preset-dots" aria-hidden="true">
            <span class="preset-dot" style="background:${preset.params.border_color}" title="边框色"></span>
            <span class="preset-dot" style="background:${preset.params.colour_1}" title="主丝带色"></span>
            <span class="preset-dot" style="background:${preset.params.colour_2}" title="亮脊色"></span>
          </span>
        </span>
      `;

      card.addEventListener('click', () => {
        activePresetId = preset.id;
        if (cardFrameLocked) {
          const merged = { ...preset.params };
          for (const lockedKey of LOCKED_CARD_KEYS) {
            if (lockedKey in engine.params) merged[lockedKey] = engine.params[lockedKey];
          }
          applyParamsToAll(merged);
          showToast(`已切换内部图案：${preset.name}（卡背结构已锁定）`);
        } else {
          applyParamsToAll(preset.params);
          showToast(`已切换方案：${preset.name}`);
        }
        renderPresets();
      });

      presetGrid.appendChild(card);
    }
  }

  function markCustomPreset() {
    if (activePresetId !== null) {
      activePresetId = null;
      document.querySelectorAll('.preset-card').forEach((el) => {
        el.classList.remove('is-active');
        el.setAttribute('aria-pressed', 'false');
      });
    }
  }

  const allControls = Array.from(document.querySelectorAll('[data-key]'));

  function applyParamsToAll(paramsObj) {
    engine.setParams(paramsObj);
    for (const el of allControls) {
      const key = el.dataset.key;
      if (!(key in paramsObj)) continue;
      if (el.type === 'checkbox') {
        el.checked = Boolean(paramsObj[key]);
        syncCheckboxVisual(el);
      } else if (el.type === 'color') {
        el.value = String(paramsObj[key]);
        syncColorVisual(el);
      } else if (el.type === 'range') {
        el.value = String(paramsObj[key]);
        syncSliderVisual(el);
      }
    }
    syncCardStageCSS();
  }

  // Bind all form controls
  for (const el of allControls) {
    const key = el.dataset.key;
    if (el.type === 'range') {
      syncSliderVisual(el);
      el.addEventListener('input', () => {
        syncSliderVisual(el);
        engine.setParam(key, Number(el.value));
        if (key === 'card_scale' || key === 'glare_intensity') syncCardStageCSS();
        markCustomPreset();
      });
    } else if (el.type === 'checkbox') {
      syncCheckboxVisual(el);
      el.addEventListener('change', () => {
        syncCheckboxVisual(el);
        engine.setParam(key, el.checked);
        if (key === 'card_mode') syncCardStageCSS();
        markCustomPreset();
      });
    } else if (el.type === 'color') {
      syncColorVisual(el);
      el.addEventListener('input', () => {
        syncColorVisual(el);
        engine.setParam(key, el.value.toUpperCase());
        if (key === 'colour_1') syncCardStageCSS();
        markCustomPreset();
      });
    }
  }

  // Tabs switching
  const tabBtns = Array.from(document.querySelectorAll('.tab-btn'));
  const tabPanels = Array.from(document.querySelectorAll('.tab-panel'));

  function activateTab(tabName) {
    for (const btn of tabBtns) {
      const selected = btn.dataset.tab === tabName;
      btn.setAttribute('aria-selected', String(selected));
    }
    for (const panel of tabPanels) {
      panel.hidden = panel.id !== `panel-${tabName}`;
    }
  }

  for (const btn of tabBtns) {
    btn.addEventListener('click', () => activateTab(btn.dataset.tab));
  }

  // Top HUD actions
  function syncLockButton() {
    btnLockCard.setAttribute('aria-pressed', String(cardFrameLocked));
    btnLockCard.textContent = cardFrameLocked ? '卡背: 已锁定' : '卡背: 未锁定';
  }

  btnLockCard.addEventListener('click', () => {
    cardFrameLocked = !cardFrameLocked;
    syncLockButton();
    showToast(
      cardFrameLocked
        ? '卡背外框与中心位置已锁定（切预设只变内部漩涡）'
        : '已解锁卡背结构（切预设可一并改变边框与黑洞）'
    );
  });

  btnCardMode.addEventListener('click', () => {
    const cardCheck = document.getElementById('ctrl-card_mode');
    cardCheck.checked = !cardCheck.checked;
    syncCheckboxVisual(cardCheck);
    engine.setParam('card_mode', cardCheck.checked);
    syncCardStageCSS();
    showToast(cardCheck.checked ? '已切换：经典 59:86 实体卡背模式' : '已切换：全屏 Balatro 背景模式');
  });

  function updatePlayButton(playing) {
    btnPlay.setAttribute('aria-pressed', String(playing));
    btnPlayLabel.textContent = playing ? '运行中' : '已暂停';
  }

  btnPlay.addEventListener('click', () => {
    updatePlayButton(engine.togglePlay());
  });

  btnStep.addEventListener('click', () => {
    if (engine.playing) {
      updatePlayButton(engine.togglePlay());
    }
    engine.stepFrame(1 / 30);
  });

  btnCrtQuick.addEventListener('click', () => {
    const crtCheck = document.getElementById('ctrl-crt_enabled');
    crtCheck.checked = !crtCheck.checked;
    syncCheckboxVisual(crtCheck);
    engine.setParam('crt_enabled', crtCheck.checked);
    showToast(crtCheck.checked ? 'CRT 扫描线后处理已开启' : '已关闭 CRT（纯高清卡纸质感）');
  });

  function setPanelOpen(open) {
    panelOpen = open;
    stageRoot.classList.toggle('ui-collapsed', !open);
    btnTogglePanel.setAttribute('aria-expanded', String(open));
    btnTogglePanel.textContent = open ? '收起面板' : '展开面板';
  }

  btnTogglePanel.addEventListener('click', () => {
    pureMode = false;
    stageRoot.classList.remove('ui-pure');
    setPanelOpen(!panelOpen);
  });

  // Border quick-style buttons
  function setBorderHex(hex, msg) {
    const el = document.getElementById('ctrl-border_color');
    el.value = hex;
    syncColorVisual(el);
    engine.setParam('border_color', hex);
    markCustomPreset();
    showToast(msg);
  }

  btnBorderBronze.addEventListener('click', () => setBorderHex('#BD7138', '卡框已设为经典做旧暖铜'));
  btnBorderMatch.addEventListener('click', () =>
    setBorderHex(engine.params.colour_1.toUpperCase(), '卡框已匹配当前主色')
  );
  btnBorderObsidian.addEventListener('click', () => setBorderHex('#6B5842', '卡框已设为暗金黑铜'));

  // Color helpers
  btnSwapColors.addEventListener('click', () => {
    const c1 = engine.params.colour_1;
    const c2 = engine.params.colour_2;
    applyParamsToAll({ ...engine.params, colour_1: c2, colour_2: c1 });
    markCustomPreset();
    showToast('已互换主丝带与亮脊色');
  });

  function hslToHex(h, s, l) {
    const a = s * Math.min(l, 1 - l);
    const f = (n) => {
      const k = (n + h / 30) % 12;
      const col = l - a * Math.max(Math.min(k - 3, 9 - k, 1), -1);
      return Math.round(255 * col).toString(16).padStart(2, '0');
    };
    return `#${f(0)}${f(8)}${f(4)}`.toUpperCase();
  }

  btnRandColors.addEventListener('click', () => {
    const h1 = Math.floor(Math.random() * 360);
    const h2 = (h1 + 35 + Math.floor(Math.random() * 140)) % 360;
    const h3 = (h1 + 10) % 360;
    applyParamsToAll({
      ...engine.params,
      colour_1: hslToHex(h1, 0.78, 0.44),
      colour_2: hslToHex(h2, 0.88, 0.66),
      colour_3: hslToHex(h3, 0.45, 0.06),
    });
    markCustomPreset();
    showToast('已生成一组新的三色环配色');
  });

  // Footer export / reset utilities
  btnReset.addEventListener('click', () => {
    activePresetId = PRESETS[0].id;
    applyParamsToAll(DEFAULT_PARAMS);
    renderPresets();
    showToast('已恢复经典卡背默认参数');
  });

  async function copyText(text, successMsg) {
    try {
      await navigator.clipboard.writeText(text);
      showToast(successMsg);
    } catch (_) {
      const ta = document.createElement('textarea');
      ta.value = text;
      ta.style.position = 'fixed';
      ta.style.opacity = '0';
      document.body.appendChild(ta);
      ta.select();
      document.execCommand('copy');
      ta.remove();
      showToast(successMsg);
    }
  }

  btnCopyGlsl.addEventListener('click', () => {
    const code = generateExportGLSL(engine.params);
    copyText(code, '已复制当前参数的 GLSL 常量配置');
  });

  btnCopyJson.addEventListener('click', () => {
    const payload = JSON.stringify(engine.params, null, 2);
    copyText(payload, '已复制当前 JSON 参数配置');
  });

  btnExportCard.addEventListener('click', () => {
    const dataUrl = engine.captureCardAssetPNG(1180, 1720);
    const link = document.createElement('a');
    link.href = dataUrl;
    link.download = `classic-card-back-1180x1720-${Date.now()}.png`;
    link.click();
    showToast('已导出 1180×1720 高清透明圆角纯卡背 PNG');
  });

  btnSnapshot.addEventListener('click', () => {
    const dataUrl = engine.capturePNG();
    const link = document.createElement('a');
    link.href = dataUrl;
    link.download = `balatro-canvas-${Date.now()}.png`;
    link.click();
    showToast('已导出当前画布高清 PNG');
  });

  // --- @beui/tilt-card pointer tracking directly on the physical card + vortex drag ---
  let dragging = false;
  let dragStartX = 0;
  let dragStartY = 0;
  let startOffX = 0;
  let startOffY = 0;

  tiltCard.addEventListener('pointerenter', () => {
    if (!engine.params.card_mode || !engine.params.tilt_enabled || !canTiltPhysics()) return;
    pointerHoveringCard = true;
    springSpot.set(0.95);
    springSheen.set(0.85);
  });

  tiltCard.addEventListener('pointermove', (e) => {
    if (dragging) {
      const rect = tiltCard.getBoundingClientRect();
      const diag = Math.hypot(rect.width, rect.height) || 600;
      const dx = (e.clientX - dragStartX) / diag;
      const dy = (e.clientY - dragStartY) / diag;
      const nx = Math.max(-0.6, Math.min(0.6, startOffX + dx));
      const ny = Math.max(-0.6, Math.min(0.6, startOffY - dy));
      engine.setParams({ offset_x: nx, offset_y: ny });

      const ox = document.getElementById('ctrl-offset_x');
      const oy = document.getElementById('ctrl-offset_y');
      ox.value = nx.toFixed(2);
      oy.value = ny.toFixed(2);
      syncSliderVisual(ox);
      syncSliderVisual(oy);
      markCustomPreset();
      return;
    }

    if (!engine.params.card_mode || !engine.params.tilt_enabled || !canTiltPhysics()) return;
    pointerHoveringCard = true;
    const rect = tiltCard.getBoundingClientRect();
    const px = Math.max(0, Math.min(1, (e.clientX - rect.left) / Math.max(rect.width, 1)));
    const py = Math.max(0, Math.min(1, (e.clientY - rect.top) / Math.max(rect.height, 1)));
    const maxDeg = engine.params.tilt_max;
    // Exact @beui/tilt-card mapping: ry = (px - 0.5) * max, rx = (0.5 - py) * max
    springRy.set((px - 0.5) * maxDeg);
    springRx.set((0.5 - py) * maxDeg);
    springGx.set(px * 100);
    springGy.set(py * 100);
    springSpot.set(1.0);
    springSheen.set(0.90);
  });

  tiltCard.addEventListener('pointerleave', () => {
    pointerHoveringCard = false;
    springRx.set(0);
    springRy.set(0);
    springSpot.set(0.0);
    springSheen.set(0.0);
  });

  canvas.addEventListener('pointerdown', (e) => {
    // In Card Mode, keep card back locked (never accidentally drag the vortex/abyss off-center)
    if (engine.params.card_mode || e.button !== 0) return;
    dragging = true;
    dragStartX = e.clientX;
    dragStartY = e.clientY;
    startOffX = engine.params.offset_x;
    startOffY = engine.params.offset_y;
    canvas.classList.add('is-dragging');
    canvas.setPointerCapture(e.pointerId);
  });

  function stopDrag() {
    if (!dragging) return;
    dragging = false;
    canvas.classList.remove('is-dragging');
  }

  canvas.addEventListener('pointerup', stopDrag);
  canvas.addEventListener('pointercancel', stopDrag);

  canvas.addEventListener('dblclick', () => {
    engine.setParams({ offset_x: 0, offset_y: 0 });
    const ox = document.getElementById('ctrl-offset_x');
    const oy = document.getElementById('ctrl-offset_y');
    ox.value = '0';
    oy.value = '0';
    syncSliderVisual(ox);
    syncSliderVisual(oy);
    showToast('漩涡中心已归零');
  });

  // Keyboard shortcuts
  window.addEventListener('keydown', (e) => {
    const tag = document.activeElement && document.activeElement.tagName;
    if (tag === 'INPUT' && document.activeElement.type !== 'range' && document.activeElement.type !== 'checkbox') {
      return;
    }
    if (e.code === 'Space') {
      e.preventDefault();
      updatePlayButton(engine.togglePlay());
    } else if (e.key === 'h' || e.key === 'H') {
      pureMode = !pureMode;
      stageRoot.classList.toggle('ui-pure', pureMode);
      if (!pureMode) setPanelOpen(true);
    } else if (e.key === 'c' || e.key === 'C') {
      btnCrtQuick.click();
    } else if (e.key === 'l' || e.key === 'L') {
      btnLockCard.click();
    } else if (e.key === 'm' || e.key === 'M') {
      btnCardMode.click();
    } else if (e.key === 'r' || e.key === 'R') {
      btnReset.click();
    } else if (e.key === '.') {
      btnStep.click();
    }
  });

  syncLockButton();
  renderPresets();
  applyParamsToAll(DEFAULT_PARAMS);
  engine.start();
})();
