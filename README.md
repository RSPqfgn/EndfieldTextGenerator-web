# 终末地白色大字生成器网页版

终末地白色大字生成器网页版，顾名思义就是用来生成终末地的白色大字的，而且是网页版。

## 在线使用

<https://rspqfgn.github.io/EndfieldTextGenerator-web/>。

## 功能

- **画布**：可自定义宽高；支持上传一张背景图，画布尺寸自动跟随图片
- **主标题**：中文用思源黑体 Black，西文与数字用 Novecento Wide Ultra Bold；字号和字距按画布宽度自适应
- **第二行**：可选，向下渐隐
- **萨卡兹文副标题**：可选，把主标题的汉字取五笔 98 编码首字母，换成对应的萨卡兹字母，向下渐隐
- **底影**：文字背后一层椭圆噪声投影，不透明度可调
- **深浅两套界面主题**：妈妈再也不用我担心半夜吃闪了

## 项目结构

```
index.html          页面结构
css/endfield.css    界面套件：颜色、部件、字形、动效
css/style.css       布局，以及预览区、滑杆等页面专用样式
css/contours/       背景等高线（切换成 contours 底纹时才会加载）
js/backend.js       图片生成：文字排版、渐隐、底影、合成
js/wubi.js          五笔 98 字库的加载与查询
js/app.js           表单绑定、预览、导出
js/theme.js         深浅色切换
wubi_98.json        五笔 98 字库
assets/             字体与图标
```


## 相关项目与技术

- 原项目：<https://github.com/RXLX-CHINA/EndfieldTextGenerator>
- 萨卡兹字母字体：<https://github.com/lhclbt/Endfield_Font>
- 五笔 98 字库：<http://98wb.ysepan.com/>
- 三改版：<https://github.com/C-4-C-4/EndfieldText-web>

## 许可

本项目基于 [GNU General Public License v3.0](https://www.gnu.org/licenses/gpl-3.0.html) 发布，见 `LICENSE`。

## 注意

本项目由 AIGC 工具从原项目移植而来，并进行了一些改动，可能有一些史山代码和小 bug，欢迎提 issue 或 PR。喜欢记得给个 Star 哦 (≧∇≦)ﾉ
