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

// ==================== Constants ====================
const FONT_MAIN_TEXT_PATH = 'assets/NotoSansHans-Black.otf';
const FONT_SUB_TEXT_PATH = 'assets/EndfieldByButan.ttf';
const FONT_MAIN_TEXT_ENG_PATH = 'assets/NovecentoWideUltraBold.otf';

// 主字体分两级：常用字子集随页面加载，完整字库按需补。
const FONT_SOURCES = {
  cn: {
    family: 'NotoSansHansBlack',
    web: 'assets/fonts/web/NotoSansHans-Black-common.woff2',
    raw: FONT_MAIN_TEXT_PATH,
    fullFamily: 'NotoSansHansBlackFull',
    fullWeb: 'assets/fonts/web/NotoSansHans-Black.woff2',
  },
  en: {
    family: 'NovecentoWideUltraBold',
    web: 'assets/fonts/web/NovecentoWideUltraBold.woff2',
    raw: FONT_MAIN_TEXT_ENG_PATH,
  },
  sub: {
    family: 'EndfieldByButan',
    web: 'assets/fonts/web/EndfieldByButan.woff2',
    raw: FONT_SUB_TEXT_PATH,
  },
};

const MAIN_TEXT_HEIGHT = 0.2472;
const MAIN_TEXT_SEP = 0.021875;

const SUB_TEXT_HEIGHT = 0.025;
const SUB_TEXT_SEP_PIXEL = 1;

const MAIN_TEXT_HEIGHT_WITH_SECOND_LINE = 0.184;
const MAIN_TEXT_SEP_WITH_SECOND_LINE = 0.00165;
const SUB_TEXT_HEIGHT_WITH_SECOND_LINE = 0.029;

const SECOND_LINE_TEXT_HEIGHT = 0.108;
const SECOND_LINE_TEXT_SEP = 0.0015;

const SECOND_LINE_TEXT_POSITION_Y = 0.924;
const SUB_LINE_TEXT_POSITION_SEP = 0.004;

const SUB_TEXT_SEP_MIDDLE = 0.0113;

const SECOND_LINE_FADE_SCALE = 0.3;
const SUB_TEXT_FADE_SCALE = 0.5;
const SUB_TEXT_FADE_MIN_ALPHA = 0.05;

const DYNAMIC_SPACING_MIN_RATIO = 0.002;
const DYNAMIC_SPACING_DECAY_RATE = 1;
const KERNING_ADJUSTMENT_PX = 0; // 字距微调（像素），与原项目不一致时调整此值

const SHADOW_LONG_AXIS_RATIO = 1.2;
const SHADOW_SHORT_AXIS_RATIO = 1;
const SHADOW_EDGE_AREA_RATIO = 0.33;
const SHADOW_NOISE_RATE = 0.4;
const SHADOW_DEFAULT_OPACITY = 0.15;
const SHADOW_OFF = 0.2;

// 重影：描边文字，不是半透明填充
const ECHO_DEFAULT_OFFSET = 0.01;
const ECHO_DEFAULT_LAYERS = 3;
const ECHO_DEFAULT_ALPHA = 0.6;
const ECHO_DEFAULT_STROKE = 0.004; // 描边粗细，相对字号（strokeWidth = 字号 × 该值），范围 0.001–0.02

// 超宽时自动缩字号的上限
const MAX_TEXT_WIDTH_RATIO = 0.92;

// 贴纸尺寸基准：scale=1 时贴纸宽度约等于画布的 1/3
const STICKER_REF_RATIO = 0.33;

// ==================== Font Loading ====================

const fontState = {
  loaded: false,
  loading: null,
  progress: { done: 0, total: 0, label: '' },
  onProgress: null,
};

const fontRuntime = {
  fullLoaded: false,
  fullLoading: null,
};

function reportFontProgress(label) {
  fontState.progress.label = label;
  fontState.progress.done += 1;
  if (typeof fontState.onProgress === 'function') {
    fontState.onProgress({ ...fontState.progress });
  }
}

async function loadOneFont(key, onNote) {
  const src = FONT_SOURCES[key];
  const formats = [
    { url: src.web },
    { url: src.raw },
  ];
  for (const f of formats) {
    const urls = typeof assetCandidates === 'function' ? assetCandidates(f.url) : [f.url];
    for (const url of urls) {
      try {
        const face = new FontFace(src.family, `url(${url})`, { display: 'block' });
        await face.load();
        document.fonts.add(face);
        reportFontProgress(src.family);
        return true;
      } catch (e) {
        if (onNote) onNote(`${src.family}: ${url} 失败`);
      }
    }
  }
  reportFontProgress(src.family);
  return false;
}

// 加载字体；任何一个失败都返回 false，由调用方阻断生成并提示刷新。
async function loadFonts(options = {}) {
  if (fontState.loaded) return true;
  if (fontState.loading) return fontState.loading;

  const { includeSub = false, onProgress = null, onNote = null } = options;
  fontState.onProgress = onProgress;
  fontState.progress = { done: 0, total: includeSub ? 3 : 2, label: '' };

  fontState.loading = (async () => {
    const keys = includeSub ? ['cn', 'en', 'sub'] : ['cn', 'en'];
    const results = await Promise.all(keys.map((k) => loadOneFont(k, onNote)));
    await document.fonts.ready;
    fontState.loaded = results.every(Boolean);
    return fontState.loaded;
  })();

  return fontState.loading;
}

async function ensureSubFont() {
  if (document.fonts.check('12px EndfieldByButan')) return true;
  return loadOneFont('sub', null);
}

async function ensureFullCjk() {
  if (fontRuntime.fullLoaded) return true;
  if (fontRuntime.fullLoading) return fontRuntime.fullLoading;
  const src = FONT_SOURCES.cn;
  fontRuntime.fullLoading = (async () => {
    try {
      const face = new FontFace(src.fullFamily, `url(${src.fullWeb})`, { display: 'block' });
      await face.load();
      document.fonts.add(face);
      fontRuntime.fullLoaded = true;
      return true;
    } catch (e) {
      fontRuntime.fullLoaded = false;
      return false;
    }
  })();
  return fontRuntime.fullLoading;
}

let charsetMetaPromise = null;
function loadCharsetMeta() {
  if (!charsetMetaPromise) {
    charsetMetaPromise = fetch('assets/fonts/web/charset.json')
      .then((r) => (r.ok ? r.json() : null))
      .catch(() => null);
  }
  return charsetMetaPromise;
}

async function needsFullCjk(text) {
  if (fontRuntime.fullLoaded) return false;
  let meta = null;
  try {
    meta = await loadCharsetMeta();
  } catch (e) {
    return false;
  }
  if (!meta || !meta.ranges) return false;
  for (const ch of text) {
    const cp = ch.codePointAt(0);
    if (cp < 0x3400) continue;
    let found = false;
    for (const [a, b] of meta.ranges) {
      if (cp >= a && cp <= b) { found = true; break; }
      if (a > cp) break;
    }
    if (!found) return true;
  }
  return false;
}

function cjkFontFamily() {
  return fontRuntime.fullLoaded
    ? `${FONT_SOURCES.cn.family}, ${FONT_SOURCES.cn.fullFamily}`
    : FONT_SOURCES.cn.family;
}

// ==================== Helpers ====================
function isChineseChar(ch) {
  return '\u4e00' <= ch && ch <= '\u9fff';
}

function makeCanvas(w, h) {
  const c = document.createElement('canvas');
  c.width = Math.max(1, Math.round(w) || 1);
  c.height = Math.max(1, Math.round(h) || 1);
  return c;
}

function measureChar(ctx, ch, fontStr) {
  ctx.font = fontStr;
  const m = ctx.measureText(ch);
  // 与参考实现（PIL 的 draw.textbbox）保持同一语义：
  //   水平盒 = min(0, 墨迹左) .. max(advance, 墨迹右)
  // 即正常情况下按字体 advance 推进，只有墨迹越出 advance（如 A 的左负边距）才扩张。
  const inkLeft = -m.actualBoundingBoxLeft;
  const inkRight = m.actualBoundingBoxRight;
  const boxLeft = Math.min(0, inkLeft);
  const boxRight = Math.max(m.width, inkRight);
  const ascent = m.actualBoundingBoxAscent;
  const descent = m.actualBoundingBoxDescent;
  return {
    width: m.width,
    boxLeft,
    boxTop: -ascent,
    boxRight,
    boxBottom: descent,
    charWidth: boxRight - boxLeft,
    ascent,
    descent,
  };
}

// ==================== createTextLayerExact ====================
// style 支持：
//   fill        默认，实心填充
//   strokeOnly  只有描边（重影用）
function createTextLayerExact(text, fontSize, spacingPx = 0, color = [255, 255, 255, 255],
  fontPaths = [FONT_MAIN_TEXT_PATH, FONT_MAIN_TEXT_ENG_PATH], style = 'fill', strokeWidth = 0) {
  if (!text) return makeCanvas(1, 1);

  const useMixed = Array.isArray(fontPaths);
  const cnFont = useMixed ? `${fontSize}px ${cjkFontFamily()}` : '';
  const enFont = useMixed ? `${fontSize}px NovecentoWideUltraBold` : '';
  const defaultFont = !useMixed ? `${fontSize}px ${fontPaths}` : '';

  function getFontStr(ch) {
    if (!useMixed) return defaultFont;
    return isChineseChar(ch) ? cnFont : enFont;
  }

  const tempCanvas = makeCanvas(1, 1);
  const tCtx = tempCanvas.getContext('2d');

  // 描边会向外扩，预留边距，否则描边会被裁掉
  const pad = style === 'strokeOnly' ? Math.ceil(strokeWidth) + 2 : 0;

  let totalWidth = 0;
  let minTop = Infinity;
  let maxBottom = -Infinity;
  const charMetrics = [];

  for (let i = 0; i < text.length; i++) {
    const ch = text[i];
    const fs = getFontStr(ch);
    const m = measureChar(tCtx, ch, fs);
    charMetrics.push(m);
    totalWidth += m.charWidth;
    if (i < text.length - 1) totalWidth += spacingPx;
    minTop = Math.min(minTop, m.boxTop);
    maxBottom = Math.max(maxBottom, m.boxBottom);
  }

  if (!isFinite(minTop)) minTop = 0;
  if (!isFinite(maxBottom)) maxBottom = 1;

  const width = Math.max(1, Math.round(totalWidth) + pad * 2);
  const height = Math.max(1, Math.round(maxBottom - minTop) + pad * 2);
  const offsetY = -minTop + pad;

  const firstM = charMetrics[0];
  const offsetX = -firstM.boxLeft + pad;

  const layer = makeCanvas(width, height);
  const ctx = layer.getContext('2d');

  const colorStr = `rgba(${color[0]},${color[1]},${color[2]},${color[3] / 255})`;

  let x = offsetX;
  const y = offsetY;
  for (let i = 0; i < text.length; i++) {
    const ch = text[i];
    const fs = getFontStr(ch);
    ctx.font = fs;
    ctx.textBaseline = 'alphabetic';
    ctx.lineJoin = 'round';
    ctx.miterLimit = 2;

    if (style === 'strokeOnly') {
      ctx.strokeStyle = colorStr;
      // 允许亚像素线宽：细描边靠抗锯齿呈现，强转成 >=1px 会让细线调不动
      ctx.lineWidth = Math.max(0.1, strokeWidth);
      ctx.strokeText(ch, Math.round(x), Math.round(y));
    } else {
      ctx.fillStyle = colorStr;
      ctx.fillText(ch, Math.round(x), Math.round(y));
    }
    x += charMetrics[i].charWidth + spacingPx;
  }

  return layer;
}

// ==================== createSubtitleLayer ====================
function createSubtitleLayer(paragraphs, fontSize, color = [255, 255, 255, 255],
  spacingPx = SUB_TEXT_SEP_PIXEL) {
  if (!paragraphs || paragraphs.length === 0) return makeCanvas(1, 1);

  const fontStr = `${fontSize}px EndfieldByButan`;
  const tempCanvas = makeCanvas(1, 1);
  const tCtx = tempCanvas.getContext('2d');

  const blockImages = [];
  const colorStr = `rgba(${color[0]},${color[1]},${color[2]},${color[3] / 255})`;

  for (const para of paragraphs) {
    const firstLine = para.slice(0, 2);
    const secondLine = para.slice(2);

    function getLineMetrics(line) {
      let total = 0;
      const measures = [];
      for (const ch of line) {
        const m = measureChar(tCtx, ch, fontStr);
        measures.push(m);
        total += m.charWidth;
      }
      return { total, measures };
    }

    if (!secondLine.length) {
      const { total: w, measures } = getLineMetrics(firstLine);
      const width = Math.max(1, Math.round(w));
      if (!firstLine.length) {
        blockImages.push({ canvas: makeCanvas(1, 1), w: 1, h: 1 });
        continue;
      }
      const top = Math.min(...measures.map((m) => m.boxTop));
      const bottom = Math.max(...measures.map((m) => m.boxBottom));
      const height = Math.max(1, Math.round(bottom - top));
      const layer = makeCanvas(width, height);
      const ctx = layer.getContext('2d');
      ctx.font = fontStr;
      ctx.fillStyle = colorStr;
      ctx.textBaseline = 'alphabetic';
      let x = 0;
      const y = -top;
      for (let i = 0; i < firstLine.length; i++) {
        ctx.fillText(firstLine[i], Math.round(x), Math.round(y));
        x += measures[i].charWidth;
      }
      blockImages.push({ canvas: layer, w: width, h: height });
      continue;
    }

    // Two lines
    const m1 = [];
    let w1 = 0;
    for (const ch of firstLine) {
      const m = measureChar(tCtx, ch, fontStr);
      m1.push(m);
      w1 += m.charWidth;
    }
    const m2 = [];
    let w2 = 0;
    for (const ch of secondLine) {
      const m = measureChar(tCtx, ch, fontStr);
      m2.push(m);
      w2 += m.charWidth;
    }

    const top1 = m1.length ? Math.min(...m1.map((m) => m.boxTop)) : 0;
    const bottom1 = m1.length ? Math.max(...m1.map((m) => m.boxBottom)) : 0;
    const top2 = m2.length ? Math.min(...m2.map((m) => m.boxTop)) : 0;
    const bottom2 = m2.length ? Math.max(...m2.map((m) => m.boxBottom)) : 0;

    const paraWidth = Math.max(1, Math.round(Math.max(w1, w2)));
    const paraHeight = Math.max(1, Math.round((bottom1 - top1) + (bottom2 - top2)));

    const layer = makeCanvas(paraWidth, paraHeight);
    const ctx = layer.getContext('2d');
    ctx.font = fontStr;
    ctx.fillStyle = colorStr;
    ctx.textBaseline = 'alphabetic';

    let x = 0;
    const y1 = -top1;
    for (let i = 0; i < firstLine.length; i++) {
      ctx.fillText(firstLine[i], Math.round(x), Math.round(y1));
      x += m1[i].charWidth;
    }
    x = 0;
    const y2 = (bottom1 - top1) - top2;
    for (let i = 0; i < secondLine.length; i++) {
      ctx.fillText(secondLine[i], Math.round(x), Math.round(y2));
      x += m2[i].charWidth;
    }

    blockImages.push({ canvas: layer, w: paraWidth, h: paraHeight });
  }

  const totalW = blockImages.reduce((s, b) => s + b.w, 0) + spacingPx * (blockImages.length - 1);
  const maxH = Math.max(...blockImages.map((b) => b.h));
  const result = makeCanvas(totalW, maxH);
  const rCtx = result.getContext('2d');
  let xOff = 0;
  for (const b of blockImages) {
    const yOff = Math.round((maxH - b.h) / 2);
    rCtx.drawImage(b.canvas, Math.round(xOff), yOff);
    xOff += b.w + spacingPx;
  }
  return result;
}

// ==================== applyVerticalAlphaGradient ====================
function applyVerticalAlphaGradient(layer, yStart, yEnd, startAlpha, endAlpha, preserveOriginalShape = true) {
  const ctx = layer.getContext('2d');
  const w = layer.width;
  const h = layer.height;
  if (w < 1 || h < 1) return layer;

  const imageData = ctx.getImageData(0, 0, w, h);
  const data = imageData.data;

  yStart = Math.max(0, Math.min(yStart, h - 1));
  yEnd = Math.max(0, Math.min(yEnd, h - 1));
  if (yStart === yEnd) return layer;

  for (let y = yStart; y <= yEnd; y++) {
    const t = (y - yStart) / (yEnd - yStart);
    const alphaFactor = startAlpha * (1 - t) + endAlpha * t;
    for (let x = 0; x < w; x++) {
      const idx = (y * w + x) * 4;
      const a = data[idx + 3];
      if (a === 0) continue;
      let newA;
      if (preserveOriginalShape) {
        newA = Math.round(a * (alphaFactor / 255));
      } else {
        newA = Math.round(alphaFactor);
      }
      newA = Math.max(0, Math.min(255, newA));
      data[idx + 3] = newA;
    }
  }
  ctx.putImageData(imageData, 0, 0);
  return layer;
}

// ==================== convenience wrappers ====================
function mainTextGenerate(text, imgW, imgH, onlyOneLine = true, spacingPx = MAIN_TEXT_SEP,
  color = [255, 255, 255, 255], style = 'fill', strokeWidth = 0, scale = 1) {
  const baseFont = onlyOneLine
    ? imgH * MAIN_TEXT_HEIGHT
    : imgH * MAIN_TEXT_HEIGHT_WITH_SECOND_LINE;
  const fontSize = Math.max(1, Math.round(baseFont * scale));
  return createTextLayerExact(text, fontSize, spacingPx, color, undefined, style, strokeWidth);
}

function secondLineTextGenerate(text, imgW, imgH, color = [255, 255, 255, 255], scale = 1) {
  const fontSize = Math.max(1, Math.round(imgH * SECOND_LINE_TEXT_HEIGHT * scale));
  const spacingPx = Math.round(imgW * SECOND_LINE_TEXT_SEP);
  const layer = createTextLayerExact(text, fontSize, spacingPx, color);
  const textHeight = layer.height;
  return applyVerticalAlphaGradient(layer, 0, Math.round(SECOND_LINE_FADE_SCALE * textHeight), 0, 255);
}

function subTextGenerate(text, imgH, onlyOneLine = true, color = [255, 255, 255, 255], scale = 1) {
  const removeChars = /[·’!"#$%&'()＃！（）*+,\-./:;<=>?@，：？￥★、…．＞【】［］《》？“”‘’\[\]^_`{|}~]+/g;
  const clean = text.replace(removeChars, '');
  const paragraphs = [];
  for (const ch of clean) {
    // 取五笔 98 的完整编码（字典值为 [全码, 简码]，这里用全码）
    const code = (wubi(ch)[0] || '').toUpperCase();
    if (code) paragraphs.push(code);
  }
  // 萨卡兹副标题随主标题一起缩放：scale 传的就是文字缩放倍率
  const base = onlyOneLine ? SUB_TEXT_HEIGHT : SUB_TEXT_HEIGHT_WITH_SECOND_LINE;
  const fontSize = Math.round(imgH * base * scale);
  const layer = createSubtitleLayer(paragraphs, Math.max(1, fontSize), color);
  const textHeight = layer.height;
  return applyVerticalAlphaGradient(layer,
    Math.round(SUB_TEXT_FADE_SCALE * textHeight), textHeight - 1,
    255, Math.round(SUB_TEXT_FADE_MIN_ALPHA * 255));
}

// ==================== combineHorizontal ====================
function combineHorizontal(images, spacing) {
  if (!images.length) return makeCanvas(1, 1);
  if (images.length === 1) return images[0];
  const totalW = images.reduce((s, img) => s + img.width, 0) + spacing * (images.length - 1);
  const maxH = Math.max(...images.map((img) => img.height));
  const combined = makeCanvas(totalW, maxH);
  const ctx = combined.getContext('2d');
  let x = 0;
  for (const img of images) {
    const y = Math.round((maxH - img.height) / 2);
    ctx.drawImage(img, x, y);
    x += img.width + spacing;
  }
  return combined;
}

// ==================== 重影 ====================
// 参考图的工艺是「等粗的空心轮廓」向后逐层错位，每一层浓度一致、
// 没有透明度递减，靠层与层之间的空隙形成拖影质感。
// 所以这里 globalAlpha 固定为 alpha，不再按距离衰减。
function applyEcho(layer, opts = {}) {
  const {
    offsetY = 0,
    offsetX = 0,
    layers = ECHO_DEFAULT_LAYERS,
    alpha = ECHO_DEFAULT_ALPHA,
  } = opts;

  if (layers <= 0 || (offsetX === 0 && offsetY === 0)) return layer;

  const w = layer.width;
  const h = layer.height;
  const padX = Math.abs(offsetX) * layers + 4;
  const padY = Math.abs(offsetY) * layers + 4;
  const out = makeCanvas(w + padX * 2, h + padY * 2);
  const ctx = out.getContext('2d');

  // 由远到近叠，每层同浓度
  ctx.globalAlpha = alpha;
  for (let i = layers; i >= 1; i--) {
    ctx.drawImage(layer, padX + offsetX * i, padY + offsetY * i);
  }
  ctx.globalAlpha = 1;
  ctx.drawImage(layer, padX, padY);
  return out;
}

// ==================== compositeLayersCentered ====================
function compositeLayersCentered(layers, canvasSize = null, background = null) {
  if (!layers.length) return makeCanvas(1, 1);

  const minX = Math.min(...layers.map(([_, ox]) => ox));
  const maxX = Math.max(...layers.map(([layer, ox]) => ox + layer.width));
  const minY = Math.min(...layers.map(([_, __, oy]) => oy));
  const maxY = Math.max(...layers.map(([layer, __, oy]) => oy + layer.height));

  const compW = Math.max(1, maxX - minX);
  const compH = Math.max(1, maxY - minY);

  let canvasW, canvasH;

  if (background) {
    canvasW = background.width;
    canvasH = background.height;
  } else if (canvasSize) {
    canvasW = canvasSize[0];
    canvasH = canvasSize[1];
  } else {
    canvasW = compW;
    canvasH = compH;
  }

  const final = makeCanvas(canvasW, canvasH);
  const finalCtx = final.getContext('2d');

  if (background) {
    finalCtx.drawImage(background, 0, 0);
  }

  const startX = Math.round((canvasW - compW) / 2 - minX);
  const startY = Math.round((canvasH - compH) / 2 - minY);

  for (const [layer, offX, offY] of layers) {
    finalCtx.drawImage(layer, startX + offX, startY + offY);
  }

  return final;
}

// ==================== calcDynamicSpacing ====================
function calcDynamicSpacing(baseSpacing, charCount, minRatio = DYNAMIC_SPACING_MIN_RATIO, decayRate = DYNAMIC_SPACING_DECAY_RATE) {
  if (charCount <= 1) return baseSpacing;
  const ratio = minRatio + (baseSpacing - minRatio) * Math.exp(-decayRate * (charCount - 1));
  return Math.max(minRatio, ratio);
}

// ==================== createEllipseShadow ====================
function createEllipseShadow(compW, compH, opacity = SHADOW_DEFAULT_OPACITY) {
  const longAxis = Math.max(1, compW * SHADOW_LONG_AXIS_RATIO);
  const shortAxis = Math.max(1, compH * SHADOW_SHORT_AXIS_RATIO);
  const centerX = compW / 2;
  const centerY = compH / 2 + compH * SHADOW_OFF;

  const shadowW = Math.ceil(longAxis);
  const shadowH = Math.ceil(shortAxis);

  const shadow = makeCanvas(shadowW, shadowH);
  const ctx = shadow.getContext('2d');

  ctx.fillStyle = `rgba(0,0,0,${opacity})`;
  ctx.beginPath();
  ctx.ellipse(shadowW / 2, shadowH / 2, longAxis / 2, shortAxis / 2, 0, 0, Math.PI * 2);
  ctx.fill();

  const imageData = ctx.getImageData(0, 0, shadowW, shadowH);
  const data = imageData.data;
  for (let i = 3; i < data.length; i += 4) {
    if (data[i] > 0 && Math.random() < SHADOW_NOISE_RATE) {
      const gray = Math.floor(128 + Math.random() * 72);
      data[i - 3] = gray;
      data[i - 2] = gray;
      data[i - 1] = gray;
    }
  }
  ctx.putImageData(imageData, 0, 0);

  const cx = shadowW / 2;
  const cy = shadowH / 2;
  const aLen = longAxis / 2;
  const bLen = shortAxis / 2;
  const edgeWidth = Math.min(aLen, bLen) * SHADOW_EDGE_AREA_RATIO;

  const imgData2 = ctx.getImageData(0, 0, shadowW, shadowH);
  const d2 = imgData2.data;
  for (let y = 0; y < shadowH; y++) {
    for (let x = 0; x < shadowW; x++) {
      const idx = (y * shadowW + x) * 4;
      const a = d2[idx + 3];
      if (a === 0) continue;
      const dx = (x - cx) / aLen;
      const dy = (y - cy) / bLen;
      const dist = Math.sqrt(dx * dx + dy * dy);
      if (dist >= 1) {
        d2[idx + 3] = 0;
      } else {
        const innerDist = 1 - dist;
        const normEdge = edgeWidth / Math.min(aLen, bLen);
        if (innerDist < normEdge) {
          const factor = innerDist / normEdge;
          d2[idx + 3] = Math.round(a * factor);
        }
      }
    }
  }
  ctx.putImageData(imgData2, 0, 0);

  const offsetX = Math.round(centerX - shadowW / 2);
  const offsetY = Math.round(centerY - shadowH / 2);
  return { layer: shadow, offsetX, offsetY };
}

// ==================== 背景绘制 ====================
function drawBackground(ctx, img, canvasW, canvasH, mode = 'cover') {
  if (mode === 'stretch') {
    ctx.drawImage(img, 0, 0, canvasW, canvasH);
    return;
  }
  const scale = mode === 'contain'
    ? Math.min(canvasW / img.width, canvasH / img.height)
    : Math.max(canvasW / img.width, canvasH / img.height);
  const dw = img.width * scale;
  const dh = img.height * scale;
  ctx.drawImage(img, (canvasW - dw) / 2, (canvasH - dh) / 2, dw, dh);
}

// ==================== 贴纸 ====================
// 贴纸是用户上传的图片，按归一化坐标放置，保证不同导出倍率下位置一致。
// 现在贴纸也参与图层排序，所以这里只负责「画一个贴纸」，
// 是否画、什么时候画由调用方的图层顺序决定。
function drawOneSticker(ctx, s, canvasW, canvasH) {
  if (!s.image || s.hidden) return;
  const w = s.image.naturalWidth * s.scale;
  const h = s.image.naturalHeight * s.scale;
  const cx = s.x * canvasW;
  const cy = s.y * canvasH;
  ctx.save();
  ctx.globalAlpha = s.opacity != null ? s.opacity : 1;
  if (s.rotation) {
    ctx.translate(cx, cy);
    ctx.rotate((s.rotation * Math.PI) / 180);
    ctx.drawImage(s.image, -w / 2, -h / 2, w, h);
  } else {
    ctx.drawImage(s.image, cx - w / 2, cy - h / 2, w, h);
  }
  ctx.restore();
}

function drawStickers(ctx, stickers, canvasW, canvasH) {
  if (!stickers || !stickers.length) return;
  for (const s of stickers) drawOneSticker(ctx, s, canvasW, canvasH);
}

// ==================== 主生成 ====================
// 缓存上一次「与贴纸无关」的中间结果（文字层、底影、背景）。
// 拖动贴纸时只改贴纸坐标，其余完全不变，可以跳过整段文字排版，
// 只做一次合成 —— 这样拖拽才能跟手，不必每帧重排几千个字形。
let textLayerCache = null;

function textCacheKey(width, height, mainText, secondLine, subTextEnabled,
  shadowEnabled, shadowOpacity, backgroundImage, options) {
  const echo = options.echo || {};
  const bgId = backgroundImage ? (backgroundImage.src || '').length + ':' + backgroundImage.width + 'x' + backgroundImage.height : '';
  return JSON.stringify([
    width, height, mainText, secondLine, subTextEnabled,
    shadowEnabled, shadowOpacity, bgId,
    options.textColor, options.offsetX, options.offsetY, options.textScale,
    options.bgFill, options.dynamicSize, options.autoFit, options.fixedSize,
    echo.enabled, echo.offset, echo.layers, echo.alpha, echo.stroke,
  ]);
}

async function generateImage(width, height, mainText, secondLine = '',
  subTextEnabled = false, shadowEnabled = false, shadowOpacity = 0.08, backgroundImage = null,
  options = {}) {
  const {
    textColor = [255, 255, 255, 255],
    echo = null,
    stickers = [],
    bgFill = 'cover',
    offsetX = 0,
    offsetY = 0,
    textScale = 1,
    dynamicSize = false,
    autoFit = true,
  } = options;

  // ---- 缓存命中：只有贴纸位置 / 图层顺序变了，文字部分完全没变 ----
  // 命中时直接走合成，不再重排文字，也不必重新 await 字体。
  const cacheKey = textCacheKey(width, height, mainText, secondLine, subTextEnabled,
    shadowEnabled, shadowOpacity, backgroundImage, options);
  if (textLayerCache && textLayerCache.key === cacheKey) {
    return compositeWithCache(textLayerCache, stickers, options);
  }

  if (subTextEnabled) {
    await wubiDict98.load();
    await ensureSubFont();
  }

  if (await needsFullCjk(mainText + (secondLine || ''))) {
    await ensureFullCjk();
  }

  let canvasW, canvasH, bgImg;
  // 固定分辨率模式：画布尺寸以设定值为准，背景按填充模式绘制；
  // 自动模式：有背景时跟随图片尺寸，否则跟随文字动态尺寸。
  const useImageSize = backgroundImage && !options.fixedSize;
  if (useImageSize) {
    canvasW = backgroundImage.width;
    canvasH = backgroundImage.height;
    bgImg = backgroundImage;
  } else {
    canvasW = Math.max(1, Math.round(width));
    canvasH = Math.max(1, Math.round(height));
    bgImg = backgroundImage || null;
  }

  const mainLen = mainText.length;
  const baseSep = secondLine ? MAIN_TEXT_SEP_WITH_SECOND_LINE : MAIN_TEXT_SEP;
  const dynamicSepRatio = calcDynamicSpacing(baseSep, mainLen);
  let spacingPx = Math.round(canvasW * dynamicSepRatio) + KERNING_ADJUSTMENT_PX;
  spacingPx = Math.max(1, spacingPx);

  const layers = [];

  // 主标题：超宽时按比例缩字号重排
  function buildMain(scale) {
    const oneLine = !secondLine;
    return mainTextGenerate(mainText, canvasW, canvasH, oneLine,
      Math.max(1, Math.round(spacingPx * scale)), textColor, 'fill', 0, scale * textScale);
  }

  let mainLayer = buildMain(1);
  // 记录实际用到的缩放，重影要按同一套参数重画描边，否则两层对不上
  let mainScale = 1;
  if (autoFit && canvasW > 1 && mainLayer.width > canvasW * MAX_TEXT_WIDTH_RATIO) {
    for (let attempt = 0; attempt < 3; attempt++) {
      const ratio = (canvasW * MAX_TEXT_WIDTH_RATIO) / mainLayer.width;
      if (ratio >= 1) break;
      mainScale *= ratio * (1 - attempt * 0.01);
      mainLayer = buildMain(mainScale);
      if (mainLayer.width <= canvasW * MAX_TEXT_WIDTH_RATIO) break;
    }
  }
  layers.push({ layer: mainLayer, offX: 0, offY: 0 });

  // 记录每层对应的文字和实际字号，重影要用同一套参数再画一遍描边
  const textSpecs = [{
    text: mainText,
    fontSize: Math.max(1, Math.round(
      (secondLine ? canvasH * MAIN_TEXT_HEIGHT_WITH_SECOND_LINE : canvasH * MAIN_TEXT_HEIGHT)
      * textScale * mainScale
    )),
    spacing: Math.max(1, Math.round(spacingPx * mainScale)),
  }];

  if (secondLine) {
    const sl = secondLineTextGenerate(secondLine, canvasW, canvasH, textColor, textScale);
    layers.push({ layer: sl, offX: 0, offY: 0 });
    textSpecs.push({
      text: secondLine,
      fontSize: Math.max(1, Math.round(canvasH * SECOND_LINE_TEXT_HEIGHT * textScale)),
      spacing: Math.round(canvasW * SECOND_LINE_TEXT_SEP),
    });
  }

  if (subTextEnabled) {
    const mainSub = subTextGenerate(mainText, canvasH, !secondLine, textColor, textScale);
    const subLayers = [mainSub];
    if (secondLine) {
      const secondSub = subTextGenerate(secondLine, canvasH, false, textColor, textScale);
      subLayers.push(secondSub);
    }
    const combinedSub = combineHorizontal(subLayers, Math.round(canvasW * SUB_TEXT_SEP_MIDDLE));
    layers.push({ layer: combinedSub, offX: 0, offY: 0 });
    // 副标题不做重影
    textSpecs.push(null);
  }

  const widths = layers.map((l) => l.layer.width);
  const maxW = Math.max(...widths);
  const centeredLayers = layers.map((l) => ({
    layer: l.layer,
    offX: Math.round((maxW - l.layer.width) / 2),
    offY: 0,
  }));

  let currentY = 0;
  let idx = 0;

  centeredLayers[idx].offY = currentY;
  currentY += centeredLayers[idx].layer.height;
  idx++;

  if (secondLine) {
    // 第二行贴在主标题下方。
    // 原来按「主标题层高 × 0.924」定位，但层高只含文字墨迹，
    // 主标题层高约 0.18×画布高，于是第二行落进主标题内部、两者重叠。
    // 这里改成从主标题底部往下排，并留一点行距。
    const gap = Math.round(canvasH * 0.012);
    const yOff = currentY + gap;
    centeredLayers[idx].offY = yOff;
    currentY = yOff + centeredLayers[idx].layer.height;
    idx++;
  }

  if (subTextEnabled) {
    const spacing = Math.round(canvasH * SUB_LINE_TEXT_POSITION_SEP);
    centeredLayers[idx].offY = currentY + spacing;
  }

  // ---- 记录「真实文字层」的引用，供居中基准使用 ----
  // 重影层是「描边层 + 错位内边距」，它的画布尺寸比真实文字大一圈透明边，
  // 而且 offY 是负的（被 pad 抵消）。若把它算进居中包围盒，
  // 整组文字会被这份透明边距带偏：启用萨卡兹副标题后整组底部变长，
  // 顶部却仍被重影抬高，居中点下移 → 大字看起来往下偏。
  const realTextLayers = centeredLayers.slice();

  // 重影：文字后面叠若干层「只有描边」的错位字，全部竖直向下排列，
  // 每层浓度一致（不随距离衰减）。实心文字保持不变，画在最上面。
  if (echo && echo.enabled) {
    const offY = Math.round(canvasH * (echo.offset != null ? echo.offset : ECHO_DEFAULT_OFFSET));
    const offX = 0; // 严格竖直：不留横向偏移
    const nLayers = echo.layers != null ? echo.layers : ECHO_DEFAULT_LAYERS;
    // 描边宽度按「字号 × 比例」算，这样不同字号下观感一致。
    // 默认 0.005 表示描边约为字号的 0.5%。
    // 这里保留小数：细描边（亚像素）靠 canvas 抗锯齿呈现，不能取整。
    const strokeRatio = echo.stroke != null ? echo.stroke : ECHO_DEFAULT_STROKE;
    const mainFontSize = textSpecs[0] ? textSpecs[0].fontSize : Math.round(canvasH * 0.2);
    const strokeW = Math.max(0.1, mainFontSize * strokeRatio);
    const echoAlpha = echo.alpha != null ? echo.alpha : ECHO_DEFAULT_ALPHA;

    const echoLayers = [];
    for (let i = 0; i < centeredLayers.length; i++) {
      const spec = textSpecs[i];
      if (!spec) continue; // 萨卡兹副标题不做重影

      const outline = createTextLayerExact(
        spec.text, spec.fontSize, spec.spacing,
        [255, 255, 255, 255], undefined, 'strokeOnly', strokeW
      );
      const echoed = applyEcho(outline, {
        offsetX: offX, offsetY: offY, layers: nLayers, alpha: echoAlpha,
      });

      // 对齐修正：
      //   outline 因为要容纳描边，四周各留了 pad1 = strokeW+2 的边距；
      //   applyEcho 又在外围加了 pad2 = |offset|*layers+4。
      // 实心层没有这些边距，所以描边层要往左上各移 (pad1 + pad2) 才能对齐。
      const pad1 = Math.ceil(strokeW) + 2;
      const pad2X = Math.abs(offX) * nLayers + 4;
      const pad2Y = Math.abs(offY) * nLayers + 4;
      echoLayers.push({
        layer: echoed,
        offX: centeredLayers[i].offX - pad1 - pad2X,
        offY: centeredLayers[i].offY - pad1 - pad2Y,
      });
    }
    // 描边层放在前面，实心层随后覆盖上去
    centeredLayers.unshift(...echoLayers);
  }

  centeredLayers.reverse();

  let tupleLayers = centeredLayers.map((l) => [l.layer, l.offX, l.offY]);

  if (shadowEnabled) {
    const minX = Math.min(...tupleLayers.map(([_, ox]) => ox));
    const maxX = Math.max(...tupleLayers.map(([layer, ox]) => ox + layer.width));
    const minY = Math.min(...tupleLayers.map(([_, __, oy]) => oy));
    const maxY = Math.max(...tupleLayers.map(([layer, __, oy]) => oy + layer.height));
    const compW = Math.max(1, maxX - minX);
    const compH = Math.max(1, maxY - minY);
    const shadow = createEllipseShadow(compW, compH, shadowOpacity);
    tupleLayers.unshift([shadow.layer, shadow.offsetX, shadow.offsetY]);
  }

  // 动态画布：没有背景图时按文字实际尺寸决定
  let outW = canvasW;
  let outH = canvasH;
  if (dynamicSize && !backgroundImage) {
    const cMinX = Math.min(...tupleLayers.map(([_, ox]) => ox));
    const cMaxX = Math.max(...tupleLayers.map(([layer, ox]) => ox + layer.width));
    const cMinY = Math.min(...tupleLayers.map(([_, __, oy]) => oy));
    const cMaxY = Math.max(...tupleLayers.map(([layer, __, oy]) => oy + layer.height));
    const padX = Math.round(canvasH * 0.06);
    const padY = Math.round(canvasH * 0.06);
    outW = Math.max(1, Math.round(cMaxX - cMinX) + padX * 2);
    outH = Math.max(1, Math.round(cMaxY - cMinY) + padY * 2);
  }

  // 居中基准 + 用户偏移。
  // 只取「真实文字层」（主标题 + 第二行 + 萨卡兹副标题），
  // 不包含底影（比文字宽 1.2 倍）和重影（带透明内边距、offY 为负）。
  // 这两种「装饰层」一旦参与包围盒计算，会把居中点带偏：
  //   - 底影：左边界伸到文字左侧 → 文字左移
  //   - 重影：顶部被抬高、整体向下拖 → 启用萨卡兹副标题时大字下移
  const realSet = new Set(realTextLayers.map((l) => l.layer));
  const baseSource = tupleLayers.filter(([layer]) => realSet.has(layer));
  const baseLayers = baseSource.length ? baseSource : tupleLayers;
  const baseMinX = Math.min(...baseLayers.map(([_, ox]) => ox));
  const baseMaxX = Math.max(...baseLayers.map(([layer, ox]) => ox + layer.width));
  const baseMinY = Math.min(...baseLayers.map(([_, __, oy]) => oy));
  const baseMaxY = Math.max(...baseLayers.map(([layer, __, oy]) => oy + layer.height));
  const baseW = Math.max(1, baseMaxX - baseMinX);
  const baseH = Math.max(1, baseMaxY - baseMinY);

  const shiftX = Math.round(offsetX * outW);
  const shiftY = Math.round(offsetY * outH);

  const startX = Math.round((outW - baseW) / 2 - baseMinX) + shiftX;
  const startY = Math.round((outH - baseH) / 2 - baseMinY) + shiftY;

  // 把「与贴纸无关」的结果存进缓存：文字层、底影、背景、画布尺寸。
  // 后续拖动贴纸 / 改图层顺序时，这些都不用重算。
  textLayerCache = {
    key: cacheKey,
    outW, outH,
    bgImg, bgFill,
    tupleLayers, startX, startY,
    baseMinX, baseMinY, baseW, baseH,
    textBounds: mainLayerRefBounds(centeredLayers, outW, outH),
  };

  return compositeWithCache(textLayerCache, stickers, options);
}

// 主文字层（不含贴纸、不含底影）的归一化包围盒，供选框贴合
function mainLayerRefBounds(centeredLayers, outW, outH) {
  const mainLayerRef = centeredLayers[centeredLayers.length - 1];
  if (!mainLayerRef) return null;
  return {
    w: mainLayerRef.layer.width / outW,
    h: mainLayerRef.layer.height / outH,
  };
}

// 用缓存的文字层 + 当前贴纸重新合成一张图。
// 贴纸位置 / 缩放 / 旋转 / 图层顺序变化时走这里，不再重排文字。
function compositeWithCache(cache, stickers, options) {
  const { outW, outH, bgImg, bgFill, tupleLayers, startX, startY,
    baseMinX, baseMinY, baseW, baseH } = cache;

  const final = makeCanvas(outW, outH);
  const fctx = final.getContext('2d');

  if (bgImg) {
    drawBackground(fctx, bgImg, outW, outH, bgFill);
  }

  // 文字整体（重影 + 实心 + 底影）
  function paintText() {
    for (const [layer, ox, oy] of tupleLayers) {
      fctx.drawImage(layer, startX + ox, startY + oy);
    }
  }

  // ---- 图层顺序 ----
  // layerOrder 是自下而上的 id 数组，元素为 'text' 或贴纸 id。
  // 不在数组里的对象排在前面（更底层），保证新增对象不会丢。
  // 没有传 layerOrder 时退回旧行为：贴纸在上、大字在下。
  const order = Array.isArray(options.layerOrder) ? options.layerOrder : null;
  const rank = new Map();
  if (order) {
    order.forEach((id, i) => rank.set(id, i));
  }

  const items = [];
  items.push({ id: 'text', paint: paintText });
  for (const s of stickers) {
    items.push({ id: s.id, paint: () => drawOneSticker(fctx, s, outW, outH) });
  }

  if (order) {
    items.sort((a, b) => {
      const ra = rank.has(a.id) ? rank.get(a.id) : -1;
      const rb = rank.has(b.id) ? rank.get(b.id) : -1;
      return ra - rb;
    });
  } else {
    const textIdx = items.findIndex((x) => x.id === 'text');
    if (textIdx > 0) items.unshift(items.splice(textIdx, 1)[0]);
  }

  for (const it of items) it.paint();

  if (cache.textBounds) final._textBounds = cache.textBounds;
  final._textBox = {
    x: (startX + baseMinX) / outW,
    y: (startY + baseMinY) / outH,
    w: baseW / outW,
    h: baseH / outH,
  };

  return final;
}

// 贴纸在画布上的实际尺寸（给覆盖层画手柄用）
function stickerDisplaySize(s, canvasW) {
  if (!s.image) return { w: 0, h: 0 };
  return {
    w: s.image.naturalWidth * s.scale,
    h: s.image.naturalHeight * s.scale,
  };
}
