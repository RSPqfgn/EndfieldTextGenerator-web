// 深浅切换：配合页面上带 [data-theme-toggle] 的按钮，选择记在 localStorage。
// 不依赖 ES 模块，所以直接双击 index.html 打开也能用。
(function () {
  'use strict';

  var html = document.documentElement;
  var system = window.matchMedia('(prefers-color-scheme: dark)');
  var buttons = Array.prototype.slice.call(document.querySelectorAll('[data-theme-toggle]'));

  function isDark() {
    return html.dataset.theme ? html.dataset.theme === 'dark' : system.matches;
  }

  function sync() {
    buttons.forEach(function (btn) {
      btn.setAttribute('aria-pressed', String(isDark()));
      btn.title = isDark() ? '切换为浅色' : '切换为深色';
    });
  }

  function flip() {
    html.dataset.theme = isDark() ? 'light' : 'dark';
    try {
      localStorage.setItem('theme', html.dataset.theme);
    } catch (e) {}
    sync();
  }

  buttons.forEach(function (btn) {
    btn.addEventListener('click', flip);
  });

  system.addEventListener('change', sync);
  sync();
})();
