// EndfieldTextGenerator-web — 状态与持久化
// Copyright (C) 2024 RSPqfgn
//
// This program is free software: you can redistribute it and/or modify
// it under the terms of the GNU General Public License as published by
// the Free Software Foundation, either version 3 of the License, or
// (at your option) any later version.

// 所有可调参数集中在这里：UI 只读写这个对象，持久化和重置都基于同一份定义。

const DEFAULTS = {
  // 画布
  width: 1920,
  height: 1080,
  sizeMode: 'auto', // auto | fixed —— 默认自动
  bgFill: 'cover',   // cover | contain | stretch

  // 文字
  mainText: '主标题',
  secondLine: '',
  subTextEnabled: false,
  textColor: '#ffffff',
  textScale: 1,
  offsetX: 0,
  offsetY: 0,

  // 底影
  shadowEnabled: false,
  shadowOpacity: 0.15,

  // 重影
  echoEnabled: false,
  echoOffset: 0.01,   // 显示为 1.0（百分比）
  echoLayers: 3,
  echoAlpha: 0.6,
  echoStroke: 0.004,  // 描边粗细，相对字号；可调范围 0.001–0.02

  // 导出
  exportScale: 1,
  exportName: '', // 留空则按「主标题-宽x高.png」默认规则命名

  // 图层顺序：自下而上的 id 数组，元素为 'text' 或贴纸 id。
  // 空数组表示用默认顺序（大字在下、贴纸在上，按添加顺序）。
  layerOrder: [],
};

// 重置/初始化时用：返回一份全新的默认值，
// 避免数组/对象字段被多个实例共享（浅拷贝会指向同一个数组）。
function freshDefaults() {
  return { ...DEFAULTS, layerOrder: [] };
}

const PRESETS = [
  { id: 'hd', label: '16:9', w: 1920, h: 1080 },
  { id: 'vertical', label: '9:16', w: 1080, h: 1920 },
  { id: 'square', label: '1:1', w: 1080, h: 1080 },
  { id: 'fourthree', label: '4:3', w: 1440, h: 1080 },
  { id: 'banner', label: '2:1', w: 2000, h: 1000 },
];

// v5：重影默认描边 0.0040、浓度 0.60。换新键避免旧数据覆盖新默认。
const STORAGE_KEY = 'endfield-state-v5';
const MAX_STICKERS = 30;

// 贴纸的图片数据不入 localStorage（太大），只存元信息，
// 页面刷新后贴纸会消失——这是有意的取舍，避免把几 MB 的图塞进存储。
const appState = {
  ...freshDefaults(),
  stickers: [],
  background: null,
  backgroundName: '',
};

const stateListeners = new Set();

function onStateChange(fn) {
  stateListeners.add(fn);
  return () => stateListeners.delete(fn);
}

function emitState(reason) {
  for (const fn of stateListeners) {
    try {
      fn(appState, reason);
    } catch (e) {
      console.error('state listener failed:', e);
    }
  }
}

function serializableState() {
  return {
    width: appState.width,
    height: appState.height,
    sizeMode: appState.sizeMode,
    bgFill: appState.bgFill,
    mainText: appState.mainText,
    secondLine: appState.secondLine,
    subTextEnabled: appState.subTextEnabled,
    textColor: appState.textColor,
    textScale: appState.textScale,
    offsetX: appState.offsetX,
    offsetY: appState.offsetY,
    shadowEnabled: appState.shadowEnabled,
    shadowOpacity: appState.shadowOpacity,
    echoEnabled: appState.echoEnabled,
    echoOffset: appState.echoOffset,
    echoLayers: appState.echoLayers,
    echoAlpha: appState.echoAlpha,
    echoStroke: appState.echoStroke,
    exportScale: appState.exportScale,
    exportName: appState.exportName,
    layerOrder: Array.isArray(appState.layerOrder) ? appState.layerOrder.slice() : [],
  };
}

function applyState(patch) {
  Object.assign(appState, patch);
  emitState('patch');
}

function saveLocal() {
  try {
    localStorage.setItem(STORAGE_KEY, JSON.stringify(serializableState()));
  } catch (e) {
    // 隐私模式下会抛异常，忽略
  }
}

function loadLocal() {
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    if (!raw) return null;
    const data = JSON.parse(raw);
    if (!data || typeof data !== 'object') return null;
    return data;
  } catch (e) {
    return null;
  }
}

function clampNum(v, min, max, fallback) {
  const n = parseFloat(v);
  if (!isFinite(n)) return fallback;
  return Math.min(max, Math.max(min, n));
}

function clampInt(v, min, max, fallback) {
  const n = parseInt(v, 10);
  if (!isFinite(n)) return fallback;
  return Math.min(max, Math.max(min, n));
}

function initialStateFromEnv() {
  const local = loadLocal();
  return local || {};
}
