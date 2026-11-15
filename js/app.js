// EndfieldTextGenerator-web — Web port of EndfieldTextGenerator
// Copyright (C) 2024 RSPqfgn
//
// This program is free software: you can redistribute it and/or modify
// it under the terms of the GNU General Public License as published by
// the Free Software Foundation, either version 3 of the License, or
// (at your option) any later version.
//
// This program is distributed in the hope that it will be useful,
// but WITHOUT ANY WARRANTY; without even the implied warranty of
// MERCHANTABILITY or FITNESS FOR A PARTICULAR PURPOSE.  See the
// GNU General Public License for more details.
//
// You should have received a copy of the GNU General Public License
// along with this program.  If not, see <https://www.gnu.org/licenses/>.

(function() {
  'use strict';

  // ---- DOM References ----
  const bgPath = document.getElementById('bg-path');
  const bgBrowse = document.getElementById('bg-browse');
  const bgClear = document.getElementById('bg-clear');
  const canvasWidth = document.getElementById('canvas-width');
  const canvasHeight = document.getElementById('canvas-height');
  const mainText = document.getElementById('main-text');
  const secondLine = document.getElementById('second-line');
  const subTextEnabled = document.getElementById('sub-text-enabled');
  const shadowEnabled = document.getElementById('shadow-enabled');
  const shadowOpacity = document.getElementById('shadow-opacity');
  const shadowOpacityLabel = document.getElementById('shadow-opacity-label');
  const btnSave = document.getElementById('btn-save');
  const btnRefresh = document.getElementById('btn-refresh');
  const btnReset = document.getElementById('btn-reset');
  const previewCanvas = document.getElementById('preview-canvas');
  const previewWrapper = document.getElementById('preview-wrapper');
  const scaleLabel = document.getElementById('scale-label');
  const loadingText = document.getElementById('loading-text');
  const readoutCanvas = document.getElementById('readout-canvas');

  // ---- State ----
  let backgroundImage = null;
  let previewImageCache = null;
  let updateTimer = null;
  let isGenerating = false;

  // ---- Hidden file input ----
  const fileInput = document.createElement('input');
  fileInput.type = 'file';
  fileInput.accept = 'image/png,image/jpeg,image/bmp,image/webp';
  fileInput.style.display = 'none';
  document.body.appendChild(fileInput);

  // ---- Initialization ----
  async function init() {
    updateReadouts();
    syncSliderFill();
    try {
      await loadFonts();
      generatePreview();
    } catch (e) {
      console.error('Font loading failed:', e);
    }
  }

  // ========== Readouts ==========
  // 界面上出现的每个数字都来自这里的状态，不另外编。
  function updateReadouts() {
    const w = parseInt(canvasWidth.value, 10) || 0;
    const h = parseInt(canvasHeight.value, 10) || 0;
    readoutCanvas.textContent = w + ' × ' + h;
  }

  // ========== Empty state ==========
  // 没有主标题就不生成：预览区写一句话，而不是把异常画成一张图。
  function hasTitle() {
    return mainText.value.trim().length > 0;
  }

  function showEmptyState() {
    previewImageCache = null;
    previewWrapper.classList.add('is-empty');
    scaleLabel.textContent = '--';
    btnSave.disabled = true;
  }

  function hideEmptyState() {
    previewWrapper.classList.remove('is-empty');
    btnSave.disabled = false;
  }

  // ========== Event Handlers ==========
  bgBrowse.addEventListener('click', () => fileInput.click());

  fileInput.addEventListener('change', () => {
    const file = fileInput.files[0];
    if (!file) return;
    const reader = new FileReader();
    reader.onload = (e) => {
      const img = new Image();
      img.onload = () => {
        backgroundImage = img;
        bgPath.value = file.name;
        canvasWidth.value = img.width;
        canvasHeight.value = img.height;
        updateWidthHeightState();
        onParamChanged();
      };
      img.src = e.target.result;
    };
    reader.readAsDataURL(file);
  });

  bgClear.addEventListener('click', () => {
    backgroundImage = null;
    bgPath.value = '';
    updateWidthHeightState();
    onParamChanged();
  });

  shadowEnabled.addEventListener('change', () => {
    shadowOpacity.disabled = !shadowEnabled.checked;
    onParamChanged();
  });

  shadowOpacity.addEventListener('input', () => {
    shadowOpacityLabel.textContent = parseFloat(shadowOpacity.value).toFixed(2);
    syncSliderFill();
    onParamChanged();
  });

  // 滑杆左半段用强调色填满，读数即位置。
  function syncSliderFill() {
    shadowOpacity.style.setProperty('--p', shadowOpacity.value);
  }

  // ========== Debounced param change ==========
  function onParamChanged() {
    updateReadouts();
    if (updateTimer) clearTimeout(updateTimer);
    updateTimer = setTimeout(generatePreview, 200);
  }

  // ========== Bind input events ==========
  [canvasWidth, canvasHeight, mainText, secondLine, subTextEnabled].forEach(el => {
    el.addEventListener('input', onParamChanged);
    el.addEventListener('change', onParamChanged);
  });

  // ========== Width/Height state ==========
  function updateWidthHeightState() {
    const disabled = !!backgroundImage;
    canvasWidth.disabled = disabled;
    canvasHeight.disabled = disabled;
  }

  // ========== Reset defaults ==========
  btnReset.addEventListener('click', () => {
    backgroundImage = null;
    bgPath.value = '';
    canvasWidth.value = 1920;
    canvasHeight.value = 1080;
    canvasWidth.disabled = false;
    canvasHeight.disabled = false;
    mainText.value = '主标题';
    secondLine.value = '';
    subTextEnabled.checked = false;
    shadowEnabled.checked = false;
    shadowOpacity.value = 0.15;
    shadowOpacity.disabled = true;
    shadowOpacityLabel.textContent = '0.15';
    syncSliderFill();
    updateWidthHeightState();
    updateReadouts();
    generatePreview();
  });

  // ========== Refresh ==========
  btnRefresh.addEventListener('click', generatePreview);

  // ========== Generate Preview ==========
  async function generatePreview() {
    if (isGenerating) return;
    isGenerating = true;

    const w = parseInt(canvasWidth.value) || 1920;
    const h = parseInt(canvasHeight.value) || 1080;

    if (w <= 0 || h <= 0) {
      isGenerating = false;
      return;
    }

    if (!hasTitle()) {
      isGenerating = false;
      showEmptyState();
      return;
    }

    hideEmptyState();
    setButtonsDisabled(true);
    loadingText.style.display = 'block';

    try {
      const result = await generateImage(
        w, h,
        mainText.value.trim(),
        secondLine.value || '',
        subTextEnabled.checked,
        shadowEnabled.checked,
        parseFloat(shadowOpacity.value) || 0.08,
        backgroundImage
      );
      previewImageCache = result;
      showPreview(result);
    } catch (err) {
      console.error('Generate failed:', err);
      showError(err.message || '生成失败');
    } finally {
      loadingText.style.display = 'none';
      setButtonsDisabled(false);
      if (!hasTitle()) btnSave.disabled = true;
      isGenerating = false;
    }
  }

  // ========== Show Preview ==========
  function showPreview(img) {
    // clientWidth 含内边距，画布要按内容盒缩放，才不会先算大再被 CSS 压小
    const box = getComputedStyle(previewWrapper);
    const padX = (parseFloat(box.paddingLeft) || 0) + (parseFloat(box.paddingRight) || 0);
    const padY = (parseFloat(box.paddingTop) || 0) + (parseFloat(box.paddingBottom) || 0);
    const wrapperW = previewWrapper.clientWidth - padX;
    const wrapperH = previewWrapper.clientHeight - padY;
    if (wrapperW <= 0 || wrapperH <= 0) return;

    const scale = Math.min(wrapperW / img.width, wrapperH / img.height);
    const dispW = Math.round(img.width * scale);
    const dispH = Math.round(img.height * scale);

    previewCanvas.width = dispW;
    previewCanvas.height = dispH;

    const ctx = previewCanvas.getContext('2d');
    ctx.imageSmoothingEnabled = true;
    ctx.imageSmoothingQuality = 'high';
    ctx.drawImage(img, 0, 0, dispW, dispH);

    scaleLabel.textContent = (scale * 100).toFixed(1) + '%';
  }

  // ========== Show Error ==========
  // 真的出错时（字体没加载、画布不可用），把原因折行写清楚，不居中截断。
  function showError(msg) {
    hideEmptyState();
    const font = '14px sans-serif';
    const lines = wrapText(String(msg), 340, font);
    const lineH = 22;
    const height = Math.max(96, 74 + lines.length * lineH);

    previewCanvas.width = 400;
    previewCanvas.height = height;
    const ctx = previewCanvas.getContext('2d');
    ctx.fillStyle = '#161616';
    ctx.fillRect(0, 0, 400, height);
    ctx.font = font;
    ctx.textAlign = 'left';
    ctx.textBaseline = 'top';
    ctx.fillStyle = '#FFFA00';
    ctx.fillText('生成失败', 30, 22);
    ctx.fillStyle = '#EDEDED';
    lines.forEach((line, i) => ctx.fillText(line, 30, 52 + i * lineH));
    scaleLabel.textContent = '--';
  }

  function wrapText(text, maxWidth, font) {
    const ctx = previewCanvas.getContext('2d');
    ctx.font = font;
    const lines = [];
    let line = '';
    for (const ch of text) {
      const next = line + ch;
      if (line && ctx.measureText(next).width > maxWidth) {
        lines.push(line);
        line = ch;
      } else {
        line = next;
      }
    }
    if (line) lines.push(line);
    return lines.slice(0, 6);
  }

  // ========== Save Image ==========
  btnSave.addEventListener('click', () => {
    if (!previewImageCache) {
      generatePreview().then(() => saveCurrentPreview());
      return;
    }
    saveCurrentPreview();
  });

  function saveCurrentPreview() {
    if (!previewImageCache) return;
    const link = document.createElement('a');
    link.download = 'output.png';
    previewImageCache.toBlob((blob) => {
      link.href = URL.createObjectURL(blob);
      link.click();
      URL.revokeObjectURL(link.href);
    }, 'image/png');
  }

  // ========== ResizeObserver ==========
  const resizeObserver = new ResizeObserver(() => {
    if (previewImageCache) showPreview(previewImageCache);
  });
  resizeObserver.observe(previewWrapper);

  // ========== Helpers ==========
  function setButtonsDisabled(disabled) {
    btnSave.disabled = disabled;
    btnRefresh.disabled = disabled;
    btnReset.disabled = disabled;
    btnSave.setAttribute('aria-busy', String(disabled));
  }

  // ========== Boot ==========
  init();

})();
