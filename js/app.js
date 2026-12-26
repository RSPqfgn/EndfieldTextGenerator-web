// EndfieldTextGenerator-web — 表单绑定、预览、导出
// Copyright (C) 2024 RSPqfgn
//
// This program is free software: you can redistribute it and/or modify
// it under the terms of the GNU General Public License as published by
// the Free Software Foundation, either version 3 of the License, or
// (at your option) any later version.

(function () {
  'use strict';

  const $ = (id) => document.getElementById(id);
  const els = {
    canvasWidth: $('canvas-width'),
    canvasHeight: $('canvas-height'),
    sizeMode: $('size-mode'),
    presetRow: $('preset-row'),
    bgUpload: $('bg-upload'),
    bgClear: $('bg-clear'),
    bgName: $('bg-name'),
    bgFill: $('bg-fill'),
    mainText: $('main-text'),
    secondLine: $('second-line'),
    subTextEnabled: $('sub-text-enabled'),
    textColor: $('text-color'),
    textColorHex: $('text-color-hex'),
    shadowEnabled: $('shadow-enabled'),
    shadowOpacity: $('shadow-opacity'),
    shadowOpacityLabel: $('shadow-opacity-label'),
    echoEnabled: $('echo-enabled'),
    echoOffset: $('echo-offset'),
    echoOffsetLabel: $('echo-offset-label'),
    echoLayers: $('echo-layers'),
    echoLayersLabel: $('echo-layers-label'),
    echoAlpha: $('echo-alpha'),
    echoAlphaLabel: $('echo-alpha-label'),
    echoStroke: $('echo-stroke'),
    echoStrokeLabel: $('echo-stroke-label'),
    exportScale: $('export-scale'),
    stickerUpload: $('sticker-upload'),
    stickerList: $('sticker-list'),
    btnSave: $('btn-save'),
    btnCopy: $('btn-copy'),
    btnRefresh: $('btn-refresh'),
    btnReset: $('btn-reset'),
    btnFullscreen: $('btn-fullscreen'),
    btnZoomReset: $('btn-zoom-reset'),
    previewCanvas: $('preview-canvas'),
    previewWrapper: $('preview-wrapper'),
    scaleLabel: $('scale-label'),
    loadingText: $('loading-text'),
    loadingDetail: $('loading-detail'),
    readoutCanvas: $('readout-canvas'),
    fullscreen: $('fullscreen-view'),
    fullscreenImg: $('fullscreen-img'),
    fullscreenClose: $('fullscreen-close'),
    sizeHint: $('size-hint'),
    blockOverlay: $('block-overlay'),
    blockMessage: $('block-message'),
    blockReload: $('block-reload'),
    btnFocusText: $('btn-focus-text'),
    btnResetPosition: $('btn-reset-position'),
    exportName: $('export-name'),
    fieldBgFill: $('field-bg-fill'),
    fieldPresets: $('field-presets'),
    btnResetColor: $('btn-reset-color'),
    btnResetShadow: $('btn-reset-shadow'),
    btnResetEcho: $('btn-reset-echo'),
    confirmReset: $('confirm-reset'),
    confirmResetOk: $('confirm-reset-ok'),
    confirmResetCancel: $('confirm-reset-cancel'),
  };

  // 界面提示里显示的超长文件名：保留头尾，中间省略
  function shortenName(name, max = 28) {
    const s = String(name || '');
    if (s.length <= max) return s;
    const keep = max - 1;
    const head = Math.ceil(keep / 2);
    const tail = keep - head;
    return `${s.slice(0, head)}…${s.slice(s.length - tail)}`;
  }

  // ---- 侧栏标签页 ----
  const TABS = ['canvas', 'text', 'fx', 'sticker', 'export'];
  const TAB_STORAGE_KEY = 'endfield-tab';
  let activeTab = 'canvas';

  function switchTab(tab) {
    if (!TABS.includes(tab)) return;
    activeTab = tab;
    const root = document.querySelector('.controls');
    if (!root) return;

    root.querySelectorAll('.controls-tabs .tab-btn').forEach((btn) => {
      const on = btn.dataset.tab === tab;
      btn.classList.toggle('is-active', on);
      btn.setAttribute('aria-selected', String(on));
    });

    root.querySelectorAll('.ctl[data-tab]').forEach((sec) => {
      sec.classList.toggle('is-active', sec.dataset.tab === tab);
    });

    try { localStorage.setItem(TAB_STORAGE_KEY, tab); } catch (e) {}
  }

  function initTabs() {
    const root = document.querySelector('.controls');
    if (!root) return;

    let saved = null;
    try { saved = localStorage.getItem(TAB_STORAGE_KEY); } catch (e) {}
    switchTab(TABS.includes(saved) ? saved : 'canvas');

    root.querySelectorAll('.controls-tabs .tab-btn').forEach((btn) => {
      btn.addEventListener('click', () => switchTab(btn.dataset.tab));
    });

    // 键盘左右切换
    root.querySelector('.controls-tabs')?.addEventListener('keydown', (e) => {
      if (e.key !== 'ArrowLeft' && e.key !== 'ArrowRight') return;
      const i = TABS.indexOf(activeTab);
      const next = e.key === 'ArrowRight'
        ? (i + 1) % TABS.length
        : (i - 1 + TABS.length) % TABS.length;
      switchTab(TABS[next]);
      root.querySelector(`.controls-tabs .tab-btn[data-tab="${TABS[next]}"]`)?.focus();
    });
  }

  let renderedCanvas = null;
  let previewUrl = null;
  let generateTimer = null;
  let generating = false;
  let pendingGenerate = false;
  let bgImage = null;
  let blocked = false; // 资源加载失败时阻断生成

  // ---- 加载提示 ----
  function showLoading(text, detail) {
    if (!els.loadingText) return;
    els.loadingText.style.display = 'block';
    const span = els.loadingText.childNodes[0];
    if (span && span.nodeType === 3) span.nodeValue = text;
    else els.loadingText.textContent = text;
    if (els.loadingDetail) els.loadingDetail.textContent = detail || '';
  }

  function hideLoading() {
    if (els.loadingText) els.loadingText.style.display = 'none';
  }

  // ---- 阻断层 ----
  function blockGenerate(message) {
    blocked = true;
    if (els.blockMessage) els.blockMessage.textContent = message;
    if (els.blockOverlay) els.blockOverlay.hidden = false;
    if (els.btnSave) els.btnSave.disabled = true;
    if (els.btnCopy) els.btnCopy.disabled = true;
    hideLoading();
  }

  // ---- 空状态 ----
  function hasTitle() {
    return appState.mainText.trim().length > 0;
  }

  function showEmptyState() {
    renderedCanvas = null;
    els.previewWrapper.classList.add('is-empty');
    els.scaleLabel.textContent = '--';
    els.btnSave.disabled = true;
    els.btnCopy.disabled = true;
    syncOverlay();
  }

  function hideEmptyState() {
    els.previewWrapper.classList.remove('is-empty');
    els.btnSave.disabled = false;
    els.btnCopy.disabled = false;
  }

  function updateReadout(w, h) {
    const dw = w != null ? w : appState.width;
    const dh = h != null ? h : appState.height;
    if (els.readoutCanvas) els.readoutCanvas.textContent = `${dw} × ${dh}`;
  }

  // 尺寸模式行为：
  //   auto + 无背景 → 画布跟随文字自动变化；分辨率输入禁用
  //   auto + 有背景 → 画布跟随图片；隐藏「背景填充」「尺寸预设」，分辨率输入禁用并显示当前分辨率
  //   fixed        → 强制用设定分辨率；显示「背景填充」「尺寸预设」，分辨率输入启用
  function updateSizeControls() {
    const auto = appState.sizeMode === 'auto';
    const hasBg = !!bgImage;

    // 只有「固定分辨率」时才能手动改宽高
    const locked = auto;
    els.canvasWidth.disabled = locked;
    els.canvasHeight.disabled = locked;
    if (els.sizeMode) els.sizeMode.value = appState.sizeMode;

    // 背景填充：固定模式才显示；有背景图时可选
    const showBgFill = !auto;
    if (els.fieldBgFill) els.fieldBgFill.style.display = showBgFill ? '' : 'none';
    if (els.bgFill) {
      els.bgFill.disabled = !hasBg;
      els.bgFill.value = appState.bgFill;
    }

    // 尺寸预设：固定模式才显示
    if (els.fieldPresets) els.fieldPresets.style.display = showBgFill ? '' : 'none';

    // 自动模式下把当前真实画布尺寸回填到输入框显示出来
    if (auto) {
      const cur = renderedCanvas;
      if (cur && cur.width && cur.height) {
        els.canvasWidth.value = cur.width;
        els.canvasHeight.value = cur.height;
      }
    } else {
      els.canvasWidth.value = appState.width;
      els.canvasHeight.value = appState.height;
    }

    if (els.sizeHint) {
      // 自动模式统一这句提示（不管有没有背景图）；固定模式说明用下方设定值。
      els.sizeHint.textContent = auto
        ? '自动模式：画布按文字或背景实际尺寸决定。'
        : '固定分辨率模式：画布使用下方设定值。';
    }
  }

  // ---- 背景上传 ----
  const bgInput = document.createElement('input');
  bgInput.type = 'file';
  bgInput.accept = 'image/*';
  bgInput.style.display = 'none';
  document.body.appendChild(bgInput);

  els.bgUpload.addEventListener('click', () => bgInput.click());

  bgInput.addEventListener('change', () => {
    const file = bgInput.files && bgInput.files[0];
    if (!file) return;
    if (file.size > 20 * 1024 * 1024) {
      setStatus('图片超过 20MB');
      bgInput.value = '';
      return;
    }
    const reader = new FileReader();
    reader.onload = (e) => {
      const img = new Image();
      img.onload = () => {
        bgImage = img;
        appState.backgroundName = file.name;
        if (els.bgName) {
          els.bgName.textContent = file.name;
          els.bgName.title = file.name;
        }
        updateSizeControls();
        scheduleGenerate(true);
      };
      img.onerror = () => setStatus('图片读取失败');
      img.src = e.target.result;
    };
    reader.onerror = () => setStatus('文件读取失败');
    reader.readAsDataURL(file);
    bgInput.value = '';
  });

  els.bgClear.addEventListener('click', () => {
    bgImage = null;
    appState.backgroundName = '';
    if (els.bgName) {
      els.bgName.textContent = '未选择';
      els.bgName.removeAttribute('title');
    }
    updateSizeControls();
    scheduleGenerate(true);
  });

  if (els.bgFill) {
    els.bgFill.addEventListener('change', () => {
      appState.bgFill = els.bgFill.value;
      saveLocal();
      scheduleGenerate();
    });
  }

  // 简短状态提示：直接写在加载条上，不弹浮层
  let statusTimer = null;
  function setStatus(msg) {
    showLoading(msg, '');
    clearTimeout(statusTimer);
    statusTimer = setTimeout(hideLoading, 1800);
  }

  // ---- 预设尺寸 ----
  function buildPresets() {
    if (!els.presetRow) return;
    els.presetRow.innerHTML = '';
    for (const p of PRESETS) {
      const btn = document.createElement('button');
      btn.type = 'button';
      btn.className = 'ef-btn small preset-btn';
      btn.textContent = p.label;
      btn.title = `${p.w} × ${p.h}`;
      btn.addEventListener('click', () => {
        appState.width = p.w;
        appState.height = p.h;
        appState.sizeMode = 'fixed';
        els.canvasWidth.value = p.w;
        els.canvasHeight.value = p.h;
        updateSizeControls();
        saveLocal();
        scheduleGenerate(true);
        els.presetRow.querySelectorAll('.preset-btn').forEach((b) => b.classList.remove('is-active'));
        btn.classList.add('is-active');
      });
      els.presetRow.appendChild(btn);
    }
  }

  // ---- 贴纸：上传图片 ----
  const stickerInput = document.createElement('input');
  stickerInput.type = 'file';
  stickerInput.accept = 'image/*';
  stickerInput.multiple = true;
  stickerInput.style.display = 'none';
  document.body.appendChild(stickerInput);

  els.stickerUpload.addEventListener('click', () => stickerInput.click());

  stickerInput.addEventListener('change', async () => {
    const files = Array.from(stickerInput.files || []);
    stickerInput.value = '';
    if (!files.length) return;

    for (const file of files) {
      if (appState.stickers.length >= MAX_STICKERS) {
        setStatus(`最多 ${MAX_STICKERS} 个贴纸`);
        break;
      }
      try {
        const img = await loadImageFile(file);
        const s = {
          id: 's' + Date.now().toString(36) + Math.random().toString(36).slice(2, 5),
          image: img,
          name: file.name,
          // 初始尺寸：约画布的 1/4 宽
          scale: 1,
          x: 0.5,
          y: 0.5,
          rotation: 0,
          opacity: 1,
          hidden: false,
        };
        // 按图片原始宽度相对画布宽度定初始缩放
        const targetW = appState.width * 0.25;
        s.scale = Math.max(0.02, targetW / Math.max(1, img.naturalWidth));
        appState.stickers.push(s);
        // 新贴纸默认放在最上层：
        // layerOrder 自下而上，末尾 = 最上层。
        // 如果还是空的，先把「大字」放进去垫底。
        if (!Array.isArray(appState.layerOrder)) appState.layerOrder = [];
        if (!appState.layerOrder.includes('text')) appState.layerOrder.unshift('text');
        appState.layerOrder.push(s.id);
        selectObject(s.id);
      } catch (e) {
        setStatus(`「${shortenName(file.name)}」读取失败`);
      }
    }
    saveLocal();
    emitState('sticker-add');
    scheduleGenerate(true);
  });

  function loadImageFile(file) {
    return new Promise((resolve, reject) => {
      const reader = new FileReader();
      reader.onload = (e) => {
        const img = new Image();
        img.onload = () => resolve(img);
        img.onerror = () => reject(new Error('decode failed'));
        img.src = e.target.result;
      };
      reader.onerror = () => reject(new Error('read failed'));
      reader.readAsDataURL(file);
    });
  }

  // 图层面板：把「大字」和所有贴纸列成可拖动排序的列表。
  // 越靠上 = 图层越高。
  function renderStickerList() {
    if (!els.stickerList) return;
    const sel = typeof getSelection === 'function' ? getSelection() : null;
    els.stickerList.innerHTML = '';

    const topFirst = currentLayerOrderTopFirst();
    if (!topFirst.length) return;

    topFirst.forEach((id, i) => {
      const isText = id === 'text';
      const s = isText ? null : appState.stickers.find((k) => k.id === id);
      if (!isText && !s) return;

      const row = document.createElement('div');
      row.className = 'layer-item'
        + (sel === id ? ' is-selected' : '')
        + (!isText && s.hidden ? ' is-hidden' : '');
      row.dataset.id = id;
      row.draggable = true;

      const idx = document.createElement('span');
      idx.className = 'sticker-idx';
      idx.textContent = String(i + 1).padStart(2, '0');

      const name = document.createElement('span');
      name.className = 'sticker-kind';
      name.textContent = isText ? '大字' : (s.name || '贴纸');
      name.title = name.textContent;

      row.append(idx, name);

      if (!isText) {
        const toggle = document.createElement('button');
        toggle.type = 'button';
        toggle.className = 'mini';
        toggle.textContent = s.hidden ? '显示' : '隐藏';
        toggle.addEventListener('click', (e) => {
          e.stopPropagation();
          s.hidden = !s.hidden;
          saveLocal();
          emitState('sticker-toggle');
        });
        const del = document.createElement('button');
        del.type = 'button';
        del.className = 'mini danger';
        del.textContent = '删除';
        del.addEventListener('click', (e) => {
          e.stopPropagation();
          appState.stickers = appState.stickers.filter((k) => k.id !== s.id);
          appState.layerOrder = (appState.layerOrder || []).filter((k) => k !== s.id);
          if (sel === s.id) selectObject(null);
          saveLocal();
          emitState('sticker-delete');
        });
        row.append(toggle, del);
      }

      // 点击整行 → 在画布中选中对应对象
      row.addEventListener('click', () => selectObject(id));

      // 拖动排序
      row.addEventListener('dragstart', (e) => {
        e.dataTransfer.effectAllowed = 'move';
        e.dataTransfer.setData('text/plain', id);
        row.classList.add('is-dragging');
      });
      row.addEventListener('dragend', () => {
        row.classList.remove('is-dragging');
        els.stickerList.querySelectorAll('.is-drop-before,.is-drop-after')
          .forEach((r) => r.classList.remove('is-drop-before', 'is-drop-after'));
      });
      row.addEventListener('dragover', (e) => {
        e.preventDefault();
        e.dataTransfer.dropEffect = 'move';
        // 鼠标在目标行的上半部 → 插到它前面（更上层）；下半部 → 插到它后面（更下层）
        const r = row.getBoundingClientRect();
        const before = (e.clientY - r.top) < r.height / 2;
        row.classList.toggle('is-drop-before', before);
        row.classList.toggle('is-drop-after', !before);
      });
      row.addEventListener('dragleave', () => {
        row.classList.remove('is-drop-before', 'is-drop-after');
      });
      row.addEventListener('drop', (e) => {
        e.preventDefault();
        row.classList.remove('is-drop-before', 'is-drop-after');
        const dragged = e.dataTransfer.getData('text/plain');
        if (!dragged) return;
        const r = row.getBoundingClientRect();
        const before = (e.clientY - r.top) < r.height / 2;
        dropLayer(dragged, id, before);
      });

      els.stickerList.appendChild(row);
    });
  }

  // ---- 生成 ----
  async function runGenerate(force) {
    if (blocked) return;
    if (!hasTitle()) {
      showEmptyState();
      return;
    }
    if (generating) {
      pendingGenerate = true;
      return;
    }
    generating = true;
    setButtonsBusy(true);

    if (force) showLoading('生成中', '');

    try {
      const auto = appState.sizeMode === 'auto';
      // 动态尺寸：自动模式且没有背景图时，画布跟随文字大小
      const dynamic = auto && !bgImage;
      // 自动模式下不能拿输入框的值当输入：那是上一次生成后回填进来的
      // 「结果尺寸」，会形成反馈回路（画布越算越小）。
      // 这里始终用 appState 里保存的「设计基准」尺寸（默认 1920×1080）。
      const w = auto
        ? Math.max(1, appState.width || 1920)
        : Math.max(1, parseInt(els.canvasWidth.value, 10) || appState.width);
      const h = auto
        ? Math.max(1, appState.height || 1080)
        : Math.max(1, parseInt(els.canvasHeight.value, 10) || appState.height);
      if (!auto) {
        appState.width = w;
        appState.height = h;
      }

      const stickers = appState.stickers.map((s) => ({
        id: s.id,
        image: s.image,
        x: s.x, y: s.y, scale: s.scale,
        rotation: s.rotation, opacity: s.opacity, hidden: s.hidden,
      }));

      const result = await generateImage(
        w, h,
        appState.mainText.trim(),
        appState.secondLine || '',
        appState.subTextEnabled,
        appState.shadowEnabled,
        appState.shadowOpacity,
        bgImage,
        {
          textColor: hexToRgba(appState.textColor),
          echo: {
            enabled: appState.echoEnabled,
            offset: appState.echoOffset,
            layers: appState.echoLayers,
            alpha: appState.echoAlpha,
            stroke: appState.echoStroke,
          },
          stickers,
          bgFill: appState.bgFill,
          offsetX: appState.offsetX,
          offsetY: appState.offsetY,
          textScale: appState.textScale,
          dynamicSize: dynamic,
          autoFit: true,
          fixedSize: !auto,
          layerOrder: appState.layerOrder,
        }
      );

      renderedCanvas = result;
      // 选框贴合：backend 回传文字在画布上的真实归一化包围盒，
      // 覆盖层直接用它画选框，做到所见即所得。
      if (result._textBox) setTextBoxNorm(result._textBox);
      hideEmptyState();
      updateReadout(result.width, result.height);
      // 自动模式下把真实画布尺寸显示到禁用输入框中
      updateSizeControls();
      renderToStage(result);
      refreshPreviewUrl();
      saveLocal();
    } catch (err) {
      console.error('Generate failed:', err);
      setStatus('生成失败');
    } finally {
      hideLoading();
      setButtonsBusy(false);
      generating = false;
      if (pendingGenerate) {
        pendingGenerate = false;
        scheduleGenerate();
      }
    }
  }

  function scheduleGenerate(immediate) {
    clearTimeout(generateTimer);
    if (immediate) { runGenerate(true); return; }
    generateTimer = setTimeout(() => runGenerate(false), 180);
  }

  function setButtonsBusy(busy) {
    [els.btnSave, els.btnRefresh, els.btnReset, els.btnCopy].forEach((b) => {
      if (b) b.disabled = busy;
    });
    if (els.btnSave) els.btnSave.setAttribute('aria-busy', String(busy));
  }

  function hexToRgba(hex) {
    const m = /^#?([0-9a-f]{6})$/i.exec(String(hex || '').trim());
    if (!m) return [255, 255, 255, 255];
    const v = parseInt(m[1], 16);
    return [(v >> 16) & 255, (v >> 8) & 255, v & 255, 255];
  }

  function refreshPreviewUrl() {
    if (previewUrl) URL.revokeObjectURL(previewUrl);
    previewUrl = null;
    if (!renderedCanvas) return;
    renderedCanvas.toBlob((blob) => {
      if (!blob) return;
      previewUrl = URL.createObjectURL(blob);
      if (els.fullscreenImg) els.fullscreenImg.src = previewUrl;
    }, 'image/png');
  }

  // ---- 导出 ----
  async function exportCanvas(scale) {
    if (!hasTitle()) return null;
    // 支持小于 1 的倍率（缩小导出）
    const s = Math.max(0.05, Math.min(3, scale || 1));
    if (s === 1 && renderedCanvas) return renderedCanvas;

    const baseW = renderedCanvas ? renderedCanvas.width : appState.width;
    const baseH = renderedCanvas ? renderedCanvas.height : appState.height;
    const w = Math.max(1, Math.round(baseW * s));
    const h = Math.max(1, Math.round(baseH * s));
    const dynamic = !bgImage && appState.sizeMode === 'auto';

    const stickers = appState.stickers.map((k) => ({
      id: k.id,
      image: k.image, x: k.x, y: k.y, scale: k.scale * s,
      rotation: k.rotation, opacity: k.opacity, hidden: k.hidden,
    }));

    return generateImage(
      w, h,
      appState.mainText.trim(),
      appState.secondLine || '',
      appState.subTextEnabled,
      appState.shadowEnabled,
      appState.shadowOpacity,
      bgImage,
      {
        textColor: hexToRgba(appState.textColor),
        echo: {
          enabled: appState.echoEnabled,
          offset: appState.echoOffset,
          layers: appState.echoLayers,
          alpha: appState.echoAlpha,
          stroke: appState.echoStroke,
        },
        stickers,
        bgFill: appState.bgFill,
        offsetX: appState.offsetX,
        offsetY: appState.offsetY,
        textScale: appState.textScale,
        dynamicSize: dynamic,
        autoFit: true,
        fixedSize: appState.sizeMode === 'fixed',
        layerOrder: appState.layerOrder,
      }
    );
  }

  function safeFileName() {
    // 用户指定了文件名就用它（去掉非法字符、补 .png）
    const custom = String(appState.exportName || '').trim();
    if (custom) {
      const cleaned = custom.replace(/[\\/:*?"<>|]/g, '').trim();
      if (cleaned) {
        return cleaned.toLowerCase().endsWith('.png') ? cleaned : cleaned + '.png';
      }
    }
    const t = (appState.mainText || 'output').trim().replace(/[\\/:*?"<>|\s]+/g, '-').slice(0, 40) || 'output';
    const w = renderedCanvas ? renderedCanvas.width : appState.width;
    const h = renderedCanvas ? renderedCanvas.height : appState.height;
    return `${t}-${w}x${h}.png`;
  }

  els.btnSave.addEventListener('click', async () => {
    const scale = parseFloat(els.exportScale.value) || 1;
    if (scale === 1) { doSave(); return; }
    setButtonsBusy(true);
    showLoading('导出中', `${scale}× 渲染`);
    try {
      const c = await exportCanvas(scale);
      if (c) doSave(c);
    } catch (e) {
      setStatus('导出失败');
    } finally {
      hideLoading();
      setButtonsBusy(false);
    }
  });

  function doSave(canvas) {
    const c = canvas || renderedCanvas;
    if (!c) return;
    c.toBlob((blob) => {
      if (!blob) return;
      const url = URL.createObjectURL(blob);
      const a = document.createElement('a');
      a.download = safeFileName();
      a.href = url;
      a.click();
      setTimeout(() => URL.revokeObjectURL(url), 1000);
      setStatus('已保存');
    }, 'image/png');
  }

  els.btnCopy.addEventListener('click', async () => {
    if (!renderedCanvas) return;
    try {
      if (!navigator.clipboard || !window.ClipboardItem) {
        setStatus('浏览器不支持复制，请用保存');
        return;
      }
      const blob = await new Promise((r) => renderedCanvas.toBlob(r, 'image/png'));
      if (!blob) throw new Error('no blob');
      await navigator.clipboard.write([new ClipboardItem({ 'image/png': blob })]);
      setStatus('已复制到剪贴板');
    } catch (e) {
      setStatus('复制失败，请用保存');
    }
  });

  // ---- 全屏 ----
  function openFullscreen() {
    if (!previewUrl) {
      refreshPreviewUrl();
      setTimeout(openFullscreen, 150);
      return;
    }
    els.fullscreenImg.src = previewUrl;
    if (els.fullscreen.showModal) els.fullscreen.showModal();
    else els.fullscreen.setAttribute('open', '');
  }

  els.btnFullscreen.addEventListener('click', openFullscreen);
  els.fullscreenClose.addEventListener('click', () => {
    if (els.fullscreen.close) els.fullscreen.close();
    else els.fullscreen.removeAttribute('open');
  });
  els.fullscreen.addEventListener('click', (e) => {
    if (e.target === els.fullscreen) els.fullscreenClose.click();
  });

  if (els.btnZoomReset) els.btnZoomReset.addEventListener('click', resetView);

  // ---- 刷新 / 重置 ----
  els.btnRefresh.addEventListener('click', () => scheduleGenerate(true));

  function doFullReset() {
    Object.assign(appState, freshDefaults());
    appState.stickers = [];
    bgImage = null;
    appState.backgroundName = '';
    selectObject(null);
    view.zoom = 1; view.panX = 0; view.panY = 0;
    if (els.bgName) els.bgName.textContent = '未选择';
    syncFormFromState();
    updateSizeControls();
    saveLocal();
    emitState('reset');
    scheduleGenerate(true);
  }

  // 全部重置：先弹确认框
  els.btnReset.addEventListener('click', () => {
    const dlg = els.confirmReset;
    if (!dlg) { doFullReset(); return; }
    if (dlg.showModal) dlg.showModal();
    else doFullReset();
  });

  if (els.confirmResetCancel) {
    els.confirmResetCancel.addEventListener('click', () => {
      els.confirmReset.close ? els.confirmReset.close() : els.confirmReset.removeAttribute('open');
    });
  }
  if (els.confirmResetOk) {
    els.confirmResetOk.addEventListener('click', () => {
      els.confirmReset.close ? els.confirmReset.close() : els.confirmReset.removeAttribute('open');
      doFullReset();
    });
  }

  // ---- 分区单独重置 ----
  if (els.btnResetColor) {
    els.btnResetColor.addEventListener('click', () => {
      appState.textColor = DEFAULTS.textColor;
      if (els.textColor) els.textColor.value = appState.textColor;
      if (els.textColorHex) els.textColorHex.textContent = appState.textColor.toUpperCase();
      saveLocal();
      scheduleGenerate(true);
    });
  }

  if (els.btnResetShadow) {
    els.btnResetShadow.addEventListener('click', () => {
      appState.shadowEnabled = DEFAULTS.shadowEnabled;
      appState.shadowOpacity = DEFAULTS.shadowOpacity;
      if (els.shadowEnabled) els.shadowEnabled.checked = appState.shadowEnabled;
      if (els.shadowOpacity) {
        els.shadowOpacity.value = appState.shadowOpacity;
        els.shadowOpacity.disabled = !appState.shadowEnabled;
        els.shadowOpacity.style.setProperty('--p', String(appState.shadowOpacity));
      }
      if (els.shadowOpacityLabel) els.shadowOpacityLabel.textContent = appState.shadowOpacity.toFixed(2);
      saveLocal();
      scheduleGenerate(true);
    });
  }

  if (els.btnResetEcho) {
    els.btnResetEcho.addEventListener('click', () => {
      appState.echoEnabled = DEFAULTS.echoEnabled;
      appState.echoOffset = DEFAULTS.echoOffset;
      appState.echoLayers = DEFAULTS.echoLayers;
      appState.echoAlpha = DEFAULTS.echoAlpha;
      appState.echoStroke = DEFAULTS.echoStroke;
      if (els.echoEnabled) els.echoEnabled.checked = appState.echoEnabled;
      if (els.echoOffset) {
        els.echoOffset.value = appState.echoOffset;
        els.echoOffset.style.setProperty('--p', String((appState.echoOffset - els.echoOffset.min) / (els.echoOffset.max - els.echoOffset.min)));
      }
      if (els.echoOffsetLabel) els.echoOffsetLabel.textContent = (appState.echoOffset * 100).toFixed(1);
      if (els.echoLayers) {
        els.echoLayers.value = appState.echoLayers;
        els.echoLayers.style.setProperty('--p', String((appState.echoLayers - els.echoLayers.min) / (els.echoLayers.max - els.echoLayers.min)));
      }
      if (els.echoLayersLabel) els.echoLayersLabel.textContent = String(appState.echoLayers);
      if (els.echoAlpha) {
        els.echoAlpha.value = appState.echoAlpha;
        els.echoAlpha.style.setProperty('--p', String(appState.echoAlpha));
      }
      if (els.echoAlphaLabel) els.echoAlphaLabel.textContent = appState.echoAlpha.toFixed(2);
      if (els.echoStroke) {
        els.echoStroke.value = appState.echoStroke;
        els.echoStroke.style.setProperty('--p', String((appState.echoStroke - els.echoStroke.min) / (els.echoStroke.max - els.echoStroke.min)));
      }
      if (els.echoStrokeLabel) els.echoStrokeLabel.textContent = appState.echoStroke.toFixed(4);
      saveLocal();
      scheduleGenerate(true);
    });
  }

  // 只重置文字的位置与缩放：offsetX / offsetY / textScale 回到默认，不动颜色、底影、重影等其它设置
  if (els.btnResetPosition) {
    els.btnResetPosition.addEventListener('click', () => {
      appState.offsetX = DEFAULTS.offsetX;
      appState.offsetY = DEFAULTS.offsetY;
      appState.textScale = DEFAULTS.textScale;
      saveLocal();
      emitState('reset-position');
      scheduleGenerate(true);
    });
  }

  // ---- 表单 ↔ 状态 ----
  function bindRange(el, key, labelEl, fmt) {
    if (!el) return;
    const update = () => {
      const v = parseFloat(el.value);
      appState[key] = v;
      if (labelEl) labelEl.textContent = fmt(v);
      el.style.setProperty('--p', String((v - el.min) / (el.max - el.min)));
    };
    el.addEventListener('input', () => { update(); scheduleGenerate(); });
    el.addEventListener('change', () => { update(); saveLocal(); scheduleGenerate(true); });
  }

  function bindCheck(el, key, onChange) {
    if (!el) return;
    el.addEventListener('change', () => {
      appState[key] = el.checked;
      if (onChange) onChange(el.checked);
      saveLocal();
      emitState('toggle');
      scheduleGenerate(true);
    });
  }

  function syncFormFromState() {
    if (els.canvasWidth) els.canvasWidth.value = appState.width;
    if (els.canvasHeight) els.canvasHeight.value = appState.height;
    if (els.mainText) els.mainText.value = appState.mainText;
    if (els.secondLine) els.secondLine.value = appState.secondLine;
    if (els.subTextEnabled) els.subTextEnabled.checked = appState.subTextEnabled;
    if (els.textColor) els.textColor.value = appState.textColor;
    if (els.textColorHex) els.textColorHex.textContent = appState.textColor.toUpperCase();
    if (els.shadowEnabled) els.shadowEnabled.checked = appState.shadowEnabled;
    if (els.shadowOpacity) {
      els.shadowOpacity.value = appState.shadowOpacity;
      els.shadowOpacity.disabled = !appState.shadowEnabled;
      if (els.shadowOpacityLabel) els.shadowOpacityLabel.textContent = appState.shadowOpacity.toFixed(2);
    }
    if (els.echoEnabled) els.echoEnabled.checked = appState.echoEnabled;
    if (els.echoOffset) {
      els.echoOffset.value = appState.echoOffset;
      if (els.echoOffsetLabel) els.echoOffsetLabel.textContent = (appState.echoOffset * 100).toFixed(1);
    }
    if (els.echoLayers) {
      els.echoLayers.value = appState.echoLayers;
      if (els.echoLayersLabel) els.echoLayersLabel.textContent = String(appState.echoLayers);
    }
    if (els.echoAlpha) {
      els.echoAlpha.value = appState.echoAlpha;
      if (els.echoAlphaLabel) els.echoAlphaLabel.textContent = appState.echoAlpha.toFixed(2);
    }
    if (els.echoStroke) {
      els.echoStroke.value = appState.echoStroke;
      if (els.echoStrokeLabel) els.echoStrokeLabel.textContent = appState.echoStroke.toFixed(4);
    }
    if (els.exportScale) els.exportScale.value = String(appState.exportScale);
    if (els.exportName) els.exportName.value = appState.exportName || '';
    if (els.sizeMode) els.sizeMode.value = appState.sizeMode;
    if (els.bgFill) els.bgFill.value = appState.bgFill;
    if (els.bgName) {
      els.bgName.textContent = appState.backgroundName || '未选择';
      if (appState.backgroundName) els.bgName.title = appState.backgroundName;
      else els.bgName.removeAttribute('title');
    }
    [els.shadowOpacity, els.echoOffset, els.echoLayers, els.echoAlpha, els.echoStroke].forEach((el) => {
      if (el) el.style.setProperty('--p', String((el.value - el.min) / (el.max - el.min)));
    });
  }

  function wireForm() {
    if (els.mainText) {
      els.mainText.addEventListener('input', () => {
        appState.mainText = els.mainText.value;
        scheduleGenerate();
      });
      els.mainText.addEventListener('change', () => { saveLocal(); scheduleGenerate(true); });
    }
    if (els.secondLine) {
      els.secondLine.addEventListener('input', () => {
        appState.secondLine = els.secondLine.value;
        scheduleGenerate();
      });
      els.secondLine.addEventListener('change', () => { saveLocal(); scheduleGenerate(true); });
    }

    if (els.canvasWidth) {
      els.canvasWidth.addEventListener('input', () => {
        appState.width = Math.max(1, parseInt(els.canvasWidth.value, 10) || 1);
        appState.sizeMode = 'fixed';
        if (els.sizeMode) els.sizeMode.value = 'fixed';
        updateReadout();
        scheduleGenerate();
      });
      els.canvasWidth.addEventListener('change', () => { saveLocal(); scheduleGenerate(true); });
    }
    if (els.canvasHeight) {
      els.canvasHeight.addEventListener('input', () => {
        appState.height = Math.max(1, parseInt(els.canvasHeight.value, 10) || 1);
        appState.sizeMode = 'fixed';
        if (els.sizeMode) els.sizeMode.value = 'fixed';
        updateReadout();
        scheduleGenerate();
      });
      els.canvasHeight.addEventListener('change', () => { saveLocal(); scheduleGenerate(true); });
    }

    if (els.sizeMode) {
      els.sizeMode.addEventListener('change', () => {
        appState.sizeMode = els.sizeMode.value;
        updateSizeControls();
        saveLocal();
        scheduleGenerate(true);
      });
    }

    if (els.textColor) {
      els.textColor.addEventListener('input', () => {
        appState.textColor = els.textColor.value;
        if (els.textColorHex) els.textColorHex.textContent = appState.textColor.toUpperCase();
        scheduleGenerate();
      });
      els.textColor.addEventListener('change', () => { saveLocal(); scheduleGenerate(true); });
    }

    bindRange(els.shadowOpacity, 'shadowOpacity', els.shadowOpacityLabel, (v) => v.toFixed(2));
    bindRange(els.echoOffset, 'echoOffset', els.echoOffsetLabel, (v) => (v * 100).toFixed(1));
    bindRange(els.echoLayers, 'echoLayers', els.echoLayersLabel, (v) => String(Math.round(v)));
    bindRange(els.echoAlpha, 'echoAlpha', els.echoAlphaLabel, (v) => v.toFixed(2));
    bindRange(els.echoStroke, 'echoStroke', els.echoStrokeLabel, (v) => v.toFixed(4));

    bindCheck(els.subTextEnabled, 'subTextEnabled');
    bindCheck(els.shadowEnabled, 'shadowEnabled', (on) => {
      if (els.shadowOpacity) els.shadowOpacity.disabled = !on;
    });
    bindCheck(els.echoEnabled, 'echoEnabled');

    if (els.exportScale) {
      els.exportScale.addEventListener('change', () => {
        appState.exportScale = parseFloat(els.exportScale.value) || 1;
        saveLocal();
      });
    }

    if (els.exportName) {
      els.exportName.addEventListener('input', () => {
        appState.exportName = els.exportName.value;
      });
      els.exportName.addEventListener('change', () => {
        appState.exportName = els.exportName.value;
        saveLocal();
      });
    }

    // 「移动/缩放文字」：等同于在贴纸栏点击「大字」图层
    if (els.btnFocusText) {
      els.btnFocusText.addEventListener('click', () => {
        if (typeof selectObject === 'function') selectObject('text');
      });
    }
  }

  // ---- 图层顺序（拖动列表排序）----
  // layerOrder 是自下而上的 id 数组；显示时反转成「越靠上越高」。
  // 保证大字和所有贴纸都在列表里，且不重复。
  function currentLayerOrderTopFirst() {
    const ids = ['text', ...appState.stickers.map((s) => s.id)];
    const saved = Array.isArray(appState.layerOrder) ? appState.layerOrder : [];
    // 只保留仍存在的 id
    const kept = saved.filter((id) => ids.includes(id));
    // 缺失的 id（比如刚上传的贴纸）默认放到最上层 = 自下而上数组的末尾
    const missing = ids.filter((id) => !kept.includes(id));
    // 自下而上：kept + missing；反转成自顶向下显示
    return [...kept, ...missing].reverse();
  }

  function commitLayerOrder(topFirst) {
    // 存回自下而上
    appState.layerOrder = topFirst.slice().reverse();
    saveLocal();
    emitState('layer-order');
  }

  function moveLayer(id, dir) {
    const top = currentLayerOrderTopFirst();
    const i = top.indexOf(id);
    if (i < 0) return;
    const j = i + dir;
    if (j < 0 || j >= top.length) return;
    [top[i], top[j]] = [top[j], top[i]];
    commitLayerOrder(top);
  }

  // 拖动结束后把 id 插到目标位置。
  // before=true 表示插到目标项之前（更上层），false 表示插到之后（更下层）。
  // 之前这里永远插到前面，导致最上层的贴纸拖到最底下的「大字」时，
  // 只会排在它前面（还是倒数第二），拖不到真正的底层。
  function dropLayer(draggedId, targetId, before) {
    if (draggedId === targetId) return;
    const top = currentLayerOrderTopFirst();
    const from = top.indexOf(draggedId);
    if (from < 0) return;

    // 先确定目标在移除前的索引，再决定插到它前还是后
    const targetIdx = top.indexOf(targetId);

    top.splice(from, 1);

    if (targetIdx < 0) {
      // 目标不存在：放最底下
      top.push(draggedId);
    } else if (before) {
      const at = top.indexOf(targetId);
      top.splice(at, 0, draggedId);
    } else {
      const at = top.indexOf(targetId);
      top.splice(at + 1, 0, draggedId);
    }
    commitLayerOrder(top);
  }

  function selectFromList(id) {
    if (id === 'text') {
      selectObject('text');
    } else {
      selectObject(id);
    }
  }

  onStateChange((state, reason) => {
    // 拖拽过程中不要重建列表 DOM：innerHTML 重排会引起布局抖动，
    // 把选框的坐标算偏，表现为「拖一下就回弹、只能移动几像素」。
    if (reason !== 'drag') renderStickerList();
    syncOverlay();
    if (!hasTitle()) { showEmptyState(); return; }
    // 拖拽 / 缩放 / 旋转过程中要实时重绘，
    // 否则只有选框在动、底下的图不动，必须手动刷新才看到效果。
    if (reason === 'drag' || reason === 'drag-end') {
      scheduleGenerate(true);
      return;
    }
    if (reason === 'layer-order' || reason === 'sticker-toggle' || reason === 'sticker-delete') {
      scheduleGenerate(true);
      return;
    }
  });

  // ---- 启动 ----
  async function init() {
    Object.assign(appState, initialStateFromEnv());

    buildPresets();
    syncFormFromState();
    updateSizeControls();
    updateReadout();
    initTabs();

    initStageInteractions();
    initSelectionInteractions();
    initZoomSlider();
    initKeyboard();
    setRepaintSource(() => { if (renderedCanvas) renderToStage(renderedCanvas); });
    new ResizeObserver(() => { if (renderedCanvas) renderToStage(renderedCanvas); })
      .observe(els.previewWrapper);

    wireForm();
    // 选中变化时刷新列表高亮
    if (typeof setSelectionListener === 'function') {
      setSelectionListener(() => renderStickerList());
    }
    selectObject(null);
    syncOverlay();

    if (els.blockReload) {
      els.blockReload.addEventListener('click', () => location.reload());
    }

    // 字体加载：失败就阻断生成
    showLoading('正在加载资源', '字体加载中');
    let ok = false;
    try {
      ok = await loadFonts({
        onProgress: (p) => showLoading('正在加载资源', `字体 ${p.done}/${p.total}`),
        onNote: (msg) => console.warn(msg),
      });
    } catch (e) {
      console.error('Font loading failed:', e);
      ok = false;
    }

    if (!ok) {
      blockGenerate('资源加载失败，无法生成图片。请检查网络后刷新页面重试。');
      return;
    }

    hideLoading();
    renderStickerList();

    if (hasTitle()) scheduleGenerate(true);
    else showEmptyState();

    registerServiceWorker();
  }

  function registerServiceWorker() {
    if (!('serviceWorker' in navigator)) return;
    if (location.protocol !== 'http:' && location.protocol !== 'https:') return;
    navigator.serviceWorker.register('sw.js').catch(() => {});
  }

  init();
})();
