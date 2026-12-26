// EndfieldTextGenerator-web — 资源镜像
// Copyright (C) 2024 RSPqfgn
//
// GitHub Pages 在国内访问不稳定，这里按顺序尝试：同源 → 镜像 → 原始格式。
// 镜像都是公开的 GitHub 静态文件 CDN，已实测可用（2024-12）。
//
// 说明：镜像走的是仓库的 master 分支，所以推送后才会生效。
// 如果镜像返回 404（文件还没推上去），会自动跳到下一个候选，不会卡住。

const ASSET_MIRRORS = [
  // jsDelivr：国内访问相对稳定，有多个加速域名
  'https://cdn.jsdelivr.net/gh/RSPqfgn/EndfieldTextGenerator-web@master',
  'https://fastly.jsdelivr.net/gh/RSPqfgn/EndfieldTextGenerator-web@master',
  'https://gcore.jsdelivr.net/gh/RSPqfgn/EndfieldTextGenerator-web@master',
  // Statically：另一家免费 CDN
  'https://cdn.statically.io/gh/RSPqfgn/EndfieldTextGenerator-web/master',
];

// 同源永远排第一：正常网络下不会多花一次请求
function assetCandidates(path) {
  const clean = String(path).replace(/^\.?\//, '');
  const list = [clean];
  for (const base of ASSET_MIRRORS) {
    if (!base) continue;
    list.push(base.replace(/\/+$/, '') + '/' + clean);
  }
  return list;
}
