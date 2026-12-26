// EndfieldTextGenerator-web — 预览舞台：平移、缩放、专业式选框（移动/缩放/旋转）
// Copyright (C) 2024 RSPqfgn
//
// This program is free software: you can redistribute it and/or modify
// it under the terms of the GNU General Public License as published by
// the Free Software Foundation, either version 3 of the License, or
// (at your option) any later version.

// 舞台分三层：
//   canvas   显示渲染结果
//   overlay  选框、手柄（交互层）
//   pan/zoom 由 view 记录，作用于 canvas 的 transform
//
// 缩放以「屏幕显示百分比」为准：
//   5.5%  —— 最小值（滑块最左）
//   325%  —— 最大值（滑块最右）
// 默认「适应窗口」的比例落在区间内，作为初始值。

const ZOOM_MIN_PCT = 5.5;
const ZOOM_MAX_PCT = 325;

const view = {
  zoom: 1,        // 相对 fit 的倍率（由 zoomPct 推出）
  zoomPct: null,  // 用户想要的屏幕显示百分比；null 表示「适应窗口」
  panX: 0,
  panY: 0,
  fitScale: 1,    // 适应窗口时的屏幕比例（img → 屏幕）
  srcW: 0,        // 渲染结果（逻辑画布）的原始像素宽，不是缩放后的显示宽
  srcH: 0,        // 渲染结果（逻辑画布）的原始像素高
  rafPending: false,
};

// 当前选中的对象：'text' | sticker id | null
let selection = null;

// 最近一次渲染时文字在画布上的归一化包围盒（由 backend 回传）
let textBoxNorm = null;

function getStageEls() {
  return {
    body: document.getElementById('preview-wrapper'),
    canvas: document.getElementById('preview-canvas'),
    overlay: document.getElementById('overlay'),
    scaleLabel: document.getElementById('scale-label'),
    zoomSlider: document.getElementById('zoom-slider'),
  };
}

// 当前屏幕显示比例（0~1 的小数，如 0.551）
function currentScale() {
  return view.fitScale * view.zoom;
}

// 当前屏幕显示百分比
function currentPct() {
  return view.zoomPct != null ? view.zoomPct : currentScale() * 100;
}

// 百分比 <-> 滑块 0..100 的映射。
// 用对数刻度，视觉上和滚轮/双指的手感一致。
function pctToSlider(pct) {
  const lo = Math.log(ZOOM_MIN_PCT);
  const hi = Math.log(ZOOM_MAX_PCT);
  const v = (Math.log(clampPct(pct)) - lo) / (hi - lo);
  return Math.round(v * 100);
}

function sliderToPct(v) {
  const lo = Math.log(ZOOM_MIN_PCT);
  const hi = Math.log(ZOOM_MAX_PCT);
  return Math.exp(lo + (hi - lo) * (v / 100));
}

function clampPct(pct) {
  return Math.min(ZOOM_MAX_PCT, Math.max(ZOOM_MIN_PCT, pct));
}

// ---- 渲染到舞台 ----
function renderToStage(img) {
  const { body, canvas, scaleLabel, zoomSlider } = getStageEls();
  if (!body || !canvas) return;

  const box = getComputedStyle(body);
  const padX = (parseFloat(box.paddingLeft) || 0) + (parseFloat(box.paddingRight) || 0);
  const padY = (parseFloat(box.paddingTop) || 0) + (parseFloat(box.paddingBottom) || 0);
  const availW = Math.max(1, body.clientWidth - padX);
  const availH = Math.max(1, body.clientHeight - padY);

  const fit = Math.min(availW / img.width, availH / img.height);
  view.fitScale = fit;
  // 记下逻辑画布的尺寸：选框按「逻辑像素 → 屏幕 CSS 像素」换算时要除它，
  // 不能用下面被改成显示尺寸的 canvas.width。
  view.srcW = img.width;
  view.srcH = img.height;

  // 缩放以「屏幕显示百分比」为准：
  //   view.zoomPct 是用户设定的百分比，null 表示跟随窗口自适应。
  // 这样不会因为 fit 缩放被反复钳制而失效。
  if (view.zoomPct == null) {
    const fitPct = fit * 100;
    view.zoomPct = clampPct(fitPct);
    view.zoom = view.zoomPct / fitPct;
  } else {
    view.zoomPct = clampPct(view.zoomPct);
    view.zoom = view.zoomPct / (fit * 100);
  }

  const scale = fit * view.zoom;
  const dispW = Math.max(1, Math.round(img.width * scale));
  const dispH = Math.max(1, Math.round(img.height * scale));

  // 限制平移范围：放大后画布可能远大于舞台，
  // 但不允许把它整个拖出视口（留一半可见作为边界）。
  const maxPanX = Math.max(0, (dispW - availW) / 2 + availW * 0.5);
  const maxPanY = Math.max(0, (dispH - availH) / 2 + availH * 0.5);
  view.panX = Math.min(maxPanX, Math.max(-maxPanX, view.panX));
  view.panY = Math.min(maxPanY, Math.max(-maxPanY, view.panY));

  // 放大到超过画布原始像素时，允许浏览器放大但保持平滑
  canvas.width = dispW;
  canvas.height = dispH;
  canvas.style.width = dispW + 'px';
  canvas.style.height = dispH + 'px';
  canvas.style.transform = `translate(${view.panX}px, ${view.panY}px)`;

  const ctx = canvas.getContext('2d');
  ctx.imageSmoothingEnabled = true;
  ctx.imageSmoothingQuality = 'high';
  ctx.clearRect(0, 0, dispW, dispH);
  ctx.drawImage(img, 0, 0, dispW, dispH);

  const pct = scale * 100;
  if (scaleLabel) scaleLabel.textContent = pct.toFixed(1) + '%';
  if (zoomSlider) zoomSlider.value = String(pctToSlider(pct));
  requestAnimationFrame(syncOverlay);
}

// ---- 选框 ----
// 文字框直接用 backend 回传的真实包围盒，不再靠字号估算，
// 这样拖动/缩放时选框与文字严格同步。
function textBoxRect() {
  if (textBoxNorm) {
    return {
      cx: textBoxNorm.x + textBoxNorm.w / 2,
      cy: textBoxNorm.y + textBoxNorm.h / 2,
      w: textBoxNorm.w,
      h: textBoxNorm.h,
    };
  }
  const s = appState.textScale || 1;
  return {
    cx: 0.5 + appState.offsetX,
    cy: 0.5 + appState.offsetY,
    w: 0.3 * s,
    h: 0.14 * s,
  };
}

function syncOverlay() {
  const { overlay, canvas } = getStageEls();
  if (!overlay || !canvas) return;

  const rect = canvas.getBoundingClientRect();
  const stageRect = overlay.getBoundingClientRect();
  const left = rect.left - stageRect.left;
  const top = rect.top - stageRect.top;

  const inView = rect.width > 1 && rect.height > 1 &&
    rect.right > stageRect.left && rect.left < stageRect.right &&
    rect.bottom > stageRect.top && rect.top < stageRect.bottom;

  // 清理已经不在列表里的贴纸选框
  const wanted = new Set(appState.stickers.map((s) => s.id));
  overlay.querySelectorAll('.sel-box').forEach((el) => {
    const id = el.dataset.id;
    if (id === 'text') return;
    if (!wanted.has(id)) el.remove();
  });

  for (const s of appState.stickers) {
    let el = overlay.querySelector(`.sel-box[data-id="${s.id}"]`);
    if (!el) {
      el = createSelectionBox(s.id, 'sticker');
      overlay.appendChild(el);
    }
    // 只有被选中的对象才显示选框
    const active = selection === s.id && !s.hidden && inView && !!s.image;
    el.style.display = active ? 'block' : 'none';
    if (!active) continue;

    // 贴纸按逻辑像素画在 srcW × srcH 的画布上，屏幕上整张画布被铺成 rect.width × rect.height。
    // 因此贴纸的屏幕尺寸 = 逻辑尺寸 × (屏幕画布宽 / 逻辑画布宽)。
    // 不能用 canvas.width 作除数：那是缩放后的显示像素，会和 rect.width 抵消，
    // 选框就永远停在原始像素尺寸，放大显示比例后比贴纸小一圈。
    const srcW = Math.max(1, view.srcW || canvas.width);
    const srcH = Math.max(1, view.srcH || canvas.height);
    const sw = s.image.naturalWidth * s.scale * rect.width / srcW;
    const sh = s.image.naturalHeight * s.scale * rect.height / srcH;
    const cx = left + s.x * rect.width;
    const cy = top + s.y * rect.height;

    el.style.left = (cx - sw / 2) + 'px';
    el.style.top = (cy - sh / 2) + 'px';
    el.style.width = Math.max(12, sw) + 'px';
    el.style.height = Math.max(12, sh) + 'px';
    el.style.transform = s.rotation ? `rotate(${s.rotation}deg)` : '';
  }

  // 文字选框：同样只在选中时显示
  let tEl = overlay.querySelector('.sel-box[data-id="text"]');
  if (!tEl) {
    tEl = createSelectionBox('text', 'text');
    overlay.appendChild(tEl);
  }
  const textActive = selection === 'text' && !!appState.mainText.trim() && inView;
  tEl.style.display = textActive ? 'block' : 'none';
  if (textActive) {
    const r = textBoxRect();
    tEl.style.left = (left + (r.cx - r.w / 2) * rect.width) + 'px';
    tEl.style.top = (top + (r.cy - r.h / 2) * rect.height) + 'px';
    tEl.style.width = Math.max(20, r.w * rect.width) + 'px';
    tEl.style.height = Math.max(20, r.h * rect.height) + 'px';
  }

  // 统一同步选中样式（始终执行，避免新元素带着 is-locked 或旧状态）。
  paintSelectionState();
}

// 生成一个选框：等比例缩放，只保留四角手柄；贴纸另有顶部旋转点（文字不支持旋转）。
function createSelectionBox(id, kind) {
  const box = document.createElement('div');
  box.className = 'sel-box';
  box.dataset.id = id;
  box.dataset.kind = kind;

  const positions = ['nw', 'ne', 'se', 'sw'];
  for (const p of positions) {
    const h = document.createElement('span');
    h.className = 'sel-handle sel-' + p;
    h.dataset.handle = p;
    box.appendChild(h);
  }
  if (kind === 'sticker') {
    const rot = document.createElement('span');
    rot.className = 'sel-rotate';
    rot.dataset.handle = 'rotate';
    box.appendChild(rot);
  }

  return box;
}

// ---- 缩放滑块 ----
function initZoomSlider() {
  const { zoomSlider } = getStageEls();
  if (!zoomSlider) return;
  zoomSlider.addEventListener('input', () => {
    const targetPct = sliderToPct(parseFloat(zoomSlider.value));
    zoomToPct(targetPct, null, null);
  });
}

// 直接设定屏幕百分比。anchor 为空时以舞台中心为锚点。
function zoomToPct(targetPct, anchorX, anchorY) {
  const pct = clampPct(targetPct);
  const oldScale = currentScale();
  const { body } = getStageEls();
  if (!body || oldScale <= 0) return;

  const r = body.getBoundingClientRect();
  const cx = (anchorX != null ? anchorX - r.left : r.width / 2) - r.width / 2;
  const cy = (anchorY != null ? anchorY - r.top : r.height / 2) - r.height / 2;

  // 直接写 zoomPct，渲染时按它算尺寸，不再依赖 fit 反推
  view.zoomPct = pct;
  view.zoom = pct / (view.fitScale * 100);
  const applied = pct / (oldScale * 100);
  view.panX = cx - (cx - view.panX) * applied;
  view.panY = cy - (cy - view.panY) * applied;

  // 立即重画：不等 rAF，避免滑块连拖时被 frame 合并掉
  repaintNow();
}

function repaintNow() {
  if (repaintSource) repaintSource();
}

function zoomAt(clientX, clientY, factor) {
  zoomToPct(currentPct() * factor, clientX, clientY);
}

function resetView() {
  // 复位 = 回到「适应窗口」：zoomPct 置空，渲染时按 fit 重算
  view.zoomPct = null;
  view.zoom = 1;
  view.panX = 0;
  view.panY = 0;
  // 立即重绘，让读数马上回到 fit 比例
  repaintNow();
}

let repaintSource = null;
function setRepaintSource(fn) { repaintSource = fn; }

function scheduleRepaint() {
  if (view.rafPending) return;
  view.rafPending = true;
  requestAnimationFrame(() => {
    view.rafPending = false;
    if (repaintSource) repaintSource();
  });
}

// ---- 画布平移/缩放 ----
function initStageInteractions() {
  const { body } = getStageEls();
  if (!body) return;

  // 滚轮：缩放
  body.addEventListener('wheel', (e) => {
    e.preventDefault();
    const factor = Math.exp(-e.deltaY * 0.0015);
    zoomAt(e.clientX, e.clientY, factor);
  }, { passive: false });

  const pointers = new Map();
  let pinch = null;
  let pan = null;

  body.addEventListener('pointerdown', (e) => {
    if (e.target.closest('.sel-box')) return;

    pointers.set(e.pointerId, { x: e.clientX, y: e.clientY });
    try { body.setPointerCapture(e.pointerId); } catch (err) {}

    if (pointers.size === 1) {
      pan = { x: e.clientX, y: e.clientY, panX: view.panX, panY: view.panY };
      // 点空白处取消选择（选框随之隐藏）
      if (selection) {
        selection = null;
        syncOverlay();
        emitState('deselect');
      }
    } else if (pointers.size === 2) {
      const [a, b] = [...pointers.values()];
      pinch = {
        dist: Math.hypot(a.x - b.x, a.y - b.y),
        pct: currentPct(),
      };
      pan = null;
    }
  });

  body.addEventListener('pointermove', (e) => {
    if (!pointers.has(e.pointerId)) return;
    pointers.set(e.pointerId, { x: e.clientX, y: e.clientY });

    if (pointers.size === 2 && pinch) {
      const [a, b] = [...pointers.values()];
      const dist = Math.hypot(a.x - b.x, a.y - b.y);
      const factor = dist / Math.max(1, pinch.dist);
      view.zoomPct = clampPct(pinch.pct * factor);
      view.zoom = view.zoomPct / (view.fitScale * 100);
      scheduleRepaint();
    } else if (pointers.size === 1 && pan) {
      view.panX = pan.panX + (e.clientX - pan.x);
      view.panY = pan.panY + (e.clientY - pan.y);
      scheduleRepaint();
    }
  });

  const end = (e) => {
    pointers.delete(e.pointerId);
    if (pointers.size < 2) pinch = null;
    if (pointers.size === 1) {
      const [p] = [...pointers.values()];
      pan = { x: p.x, y: p.y, panX: view.panX, panY: view.panY };
    }
    if (pointers.size === 0) pan = null;
  };

  body.addEventListener('pointerup', end);
  body.addEventListener('pointercancel', end);
}

// ---- 选框交互：移动 / 缩放 / 旋转 ----
// 拖动过程只改 appState，再由 app.js 触发重绘，
// 选框位置从 backend 回传的真实包围盒读，做到所见即所得。
function initSelectionInteractions() {
  const { overlay, canvas } = getStageEls();
  if (!overlay) return;

  let drag = null;

  overlay.addEventListener('pointerdown', (e) => {
    const box = e.target.closest('.sel-box');
    if (!box) return;

    const id = box.dataset.id;
    const kind = box.dataset.kind;
    const handle = e.target.dataset ? e.target.dataset.handle : null;

    e.preventDefault();
    e.stopPropagation();

    selection = id;
    emitState('select');
    paintSelectionState();

    const rect = canvas.getBoundingClientRect();
    if (rect.width < 1) return;
    const b = box.getBoundingClientRect();

    if (kind === 'text') {
      drag = {
        kind: 'text',
        mode: handle ? 'scale' : 'move',
        startX: e.clientX,
        startY: e.clientY,
        ox: appState.offsetX,
        oy: appState.offsetY,
        scale: appState.textScale,
        w: rect.width,
        h: rect.height,
        boxW: b.width,
        boxH: b.height,
      };
    } else {
      const s = appState.stickers.find((k) => k.id === id);
      if (!s) return;
      drag = {
        kind: 'sticker',
        mode: handle === 'rotate' ? 'rotate' : (handle ? 'scale' : 'move'),
        startX: e.clientX,
        startY: e.clientY,
        sx: s.x,
        sy: s.y,
        scale: s.scale,
        rotation: s.rotation || 0,
        w: rect.width,
        h: rect.height,
        boxW: b.width,
        boxH: b.height,
        target: s,
      };
    }

    const captureTarget = e.target.closest('.sel-handle, .sel-rotate') || box;
    try { captureTarget.setPointerCapture(e.pointerId); } catch (err) {}

    // 缩放的锚点与基准：记下指针到选框中心的距离。
    // 之后按「当前距离 / 起始距离」做等比缩放——
    // 拖远即放大、拖近即缩小，8 个手柄都一样，不会出现方向反转。
    if (drag.mode === 'scale') {
      drag.centerX = b.left + b.width / 2;
      drag.centerY = b.top + b.height / 2;
      drag.dist0 = Math.max(6, Math.hypot(e.clientX - drag.centerX, e.clientY - drag.centerY));
    }
    drag.pointerId = e.pointerId;
  });

  // 挂在 document 上：手柄做了 setPointerCapture，事件不会冒泡回 overlay
  document.addEventListener('pointermove', (e) => {
    if (!drag) return;

    const dxPx = e.clientX - drag.startX;
    const dyPx = e.clientY - drag.startY;

    if (drag.kind === 'text') {
      if (drag.mode === 'move') {
        appState.offsetX = clamp(drag.ox + dxPx / Math.max(1, drag.w), -1, 1);
        appState.offsetY = clamp(drag.oy + dyPx / Math.max(1, drag.h), -1, 1);
      } else {
        // 距离比缩放：拖远放大、拖近缩小
        const d1 = Math.hypot(e.clientX - drag.centerX, e.clientY - drag.centerY);
        const ratio = d1 / drag.dist0;
        appState.textScale = clamp(drag.scale * ratio, 0.2, 3);
      }
    } else if (drag.kind === 'sticker') {
      const s = drag.target;
      if (drag.mode === 'move') {
        s.x = clamp(drag.sx + dxPx / Math.max(1, drag.w), -0.5, 1.5);
        s.y = clamp(drag.sy + dyPx / Math.max(1, drag.h), -0.5, 1.5);
      } else if (drag.mode === 'scale') {
        const d1 = Math.hypot(e.clientX - drag.centerX, e.clientY - drag.centerY);
        const ratio = d1 / drag.dist0;
        s.scale = clamp(drag.scale * ratio, 0.02, 8);
      } else if (drag.mode === 'rotate') {
        // 用选框中心做旋转中心，手感才跟软件一致
        const b = overlay.querySelector(`.sel-box[data-id="${s.id}"]`);
        if (b) {
          const br = b.getBoundingClientRect();
          const ccx = br.left + br.width / 2;
          const ccy = br.top + br.height / 2;
          const angle = Math.atan2(e.clientY - ccy, e.clientX - ccx) * 180 / Math.PI + 90;
          s.rotation = Math.round(angle);
        }
      }
    }

    emitState('drag');
  });

  const end = (e) => {
    if (!drag) return;
    // 只响应发起拖拽的那个指针，避免多点触控互相打断
    if (drag.pointerId != null && e && e.pointerId != null && e.pointerId !== drag.pointerId) return;
    drag = null;
    saveLocal();
    emitState('drag-end');
  };
  document.addEventListener('pointerup', end);
  document.addEventListener('pointercancel', end);
}

// 只更新选中样式，不动 DOM 结构
function paintSelectionState() {
  const { overlay } = getStageEls();
  if (!overlay) return;
  overlay.querySelectorAll('.sel-box').forEach((el) => {
    const on = el.dataset.id === selection;
    el.classList.toggle('is-selected', on);
    el.classList.toggle('is-locked', !on);
  });
}

function clamp(v, a, b) { return Math.min(b, Math.max(a, v)); }

// ---- 键盘 ----
function initKeyboard() {
  document.addEventListener('keydown', (e) => {
    // Delete：删除选中的贴纸
    if (e.key === 'Delete' || e.key === 'Backspace') {
      const tag = (e.target.tagName || '').toLowerCase();
      if (tag === 'input' || tag === 'textarea' || tag === 'select') return;
      if (!selection || selection === 'text') return;
      appState.stickers = appState.stickers.filter((s) => s.id !== selection);
      selection = null;
      saveLocal();
      emitState('sticker-delete');
      return;
    }
    // Esc：取消选择
    if (e.key === 'Escape' && selection) {
      selection = null;
      syncOverlay();
      emitState('deselect');
    }
  });
}

// 外部（app.js）在每次渲染后把真实包围盒传进来
function setTextBoxNorm(box) {
  textBoxNorm = box || null;
}

// 供图层列表调用：选中某个对象（'text' 或贴纸 id），画布上同步显示选框。
function selectObject(id) {
  if (id !== 'text' && !appState.stickers.some((s) => s.id === id)) {
    selection = null;
  } else {
    selection = id;
  }
  // 先立即同步一次（不依赖 rAF），再从下一帧补一次，
  // 确保选中后立刻能拖动，而不是只看到虚线框、要再点一下。
  syncOverlay();
  requestAnimationFrame(syncOverlay);
  emitState('select');
  // 让 app.js 刷新列表高亮
  if (typeof onSelectionChange === 'function') onSelectionChange(selection);
}

// 当前选中的对象 id（'text' | 贴纸 id | null）
function getSelection() {
  return selection;
}

// 由 app.js 注入：选中变化时刷新列表高亮
let onSelectionChange = null;
function setSelectionListener(fn) { onSelectionChange = fn; }
