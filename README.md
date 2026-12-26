# 终末地白色大字生成器网页版

终末地白色大字生成器网页版，顾名思义就是用来生成终末地的白色大字的，而且是网页版。

## 在线使用

<https://rspqfgn.github.io/EndfieldTextGenerator-web/>。

## 功能

- **画布**：可自定义宽高，也可选 16:9 / 9:16 / 1:1 / 4:3 / 2:1 预设
  - 「跟随文字自动」模式下，没上传背景图时画布尺寸由文字实际大小决定
  - 上传背景图后画布尺寸跟随图片，并可选择裁切铺满 / 完整放入 / 拉伸铺满
  - 预览区可自由平移、滚轮或双指缩放，右下角滑块也能调缩放比例
- **主标题**：中文用思源黑体 Black，西文与数字用 Novecento Wide Ultra Bold；字号和字距按画布宽度自适应
  - 标题过长时自动缩字号，不会超出画布
  - 在预览区拖动选框移动文字，拖四角手柄等比缩放，像图片编辑软件一样
  - 文字颜色可调（默认白色）
- **第二行**：可选，向下渐隐，自动排在主标题下方
- **萨卡兹文副标题**：可选，把主标题的汉字取五笔 98 编码（完整编码，如「工」→ `AAAA`），换成对应的萨卡兹字母，向下渐隐
- **底影**：文字背后一层椭圆噪声投影，不透明度可调
- **重影**：文字后方叠出错位、越远越淡的**空心描边**字，偏移 / 层数 / 描边 / 浓度可调
- **贴纸**：**上传自己的图片**（支持 PNG 透明图），可拖动、缩放、旋转、调透明度，支持隐藏与删除
- **预览**：可平移、缩放画布；「全屏」按钮可放大查看成图
- **导出**：在「导出」栏里保存 PNG（1×/2×/3× 倍率）或复制到剪贴板
- **自动保存**：参数存在 localStorage，刷新不丢
- **深浅两套界面主题**：妈妈再也不用我担心半夜吃闪了
- **可离线**：注册了 Service Worker，首次加载后断网也能用（**开发时注意**：改了代码要强制刷新或注销 SW 才会生效）

## 项目结构

```
index.html              页面结构
manifest.webmanifest    PWA 清单
sw.js                   Service Worker（离线缓存）
css/endfield.css        界面套件：颜色、部件、字形、动效（含可复用部件说明）
css/style.css           布局，以及预览区、选框、滑杆等页面专用样式
css/contours/           背景等高线（切换成 contours 底纹时才会加载）
js/mirrors.js           资源镜像配置（国内 CDN 备用源）
js/state.js             状态模型与持久化
js/backend.js           图片生成：文字排版、渐隐、底影、重影、贴纸、合成
js/canvas-view.js       预览舞台：平移、缩放、选框（移动/缩放/旋转）
js/wubi.js              五笔 98 字库的加载与查询
js/app.js               表单绑定、预览、导出
js/theme.js             深浅色切换
wubi_98.json            五笔 98 字库（4.2MB，只在开启萨卡兹副标题时加载）
assets/                 字体与图标
assets/fonts/web/       构建产物：woff2 字体与常用字子集
tools/build-fonts.py    生成 web/ 下的字体文件
tools/fix-encoding.py   修复 backend.js 注释编码的小工具
```

## 字体与加载策略

主字体按常用字切了两份：

- `NotoSansHans-Black-common.woff2`（约 1.4MB）：GB2312 常用字 + 标点，随页面加载
- `NotoSansHans-Black.woff2`（约 6.3MB）：完整字库，**只在标题里出现常用字集之外的汉字时才补加载**

五笔字库（4.2MB）同样按需加载，不开萨卡兹副标题就不会下载。
默认首屏约 1.8MB，比全量加载的 13.4MB 减少约 86%。

**资源加载失败时会阻断生成**，预览区显示提示并要求刷新重试，不会拿缺字形的图糊弄过去。

重新生成字体：

```bash
py -3 tools/build-fonts.py
```

## 本地运行

页面需要通过 HTTP 打开（字体和 Service Worker 都要求），不能直接双击 `index.html`。

```bash
py -3 -m http.server 8080 --bind 127.0.0.1
# 然后打开 http://127.0.0.1:8080/
```

## 国内访问

GitHub Pages 在国内不稳定，`js/mirrors.js` 里预置了几个公开 CDN（jsDelivr 的三个加速域名 + Statically），资源会按「同源 → 镜像」的顺序自动回退。

注意：镜像走的是仓库的 `master` 分支，**改动推送后才会在镜像上生效**。

## 相关项目与技术

- 原项目：<https://github.com/RXLX-CHINA/EndfieldTextGenerator>
- 萨卡兹字母字体：<https://github.com/lhclbt/Endfield_Font>
- 五笔 98 字库：<http://98wb.ysepan.com/>
- 三改版：<https://github.com/C-4-C-4/Endfield-text-web>

## 许可

本项目基于 [GNU General Public License v3.0](https://www.gnu.org/licenses/gpl-3.0.html) 发布，见 `LICENSE`。

## 注意

本项目由 AIGC 工具从原项目移植而来，并进行了一些改动，欢迎提 issue 或 PR。喜欢记得给个 Star 哦 (≧∇≦)ﾉ
