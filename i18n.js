/* 界面语言：中文是原文，英文按词典翻译。
 * 静态和动态生成的界面文字都会被自动翻译（MutationObserver），
 * 代码里的提示用 I18N.t()。
 */
(function (global) {
  'use strict';
  const KEY = 'atg.lang';
  let cur = localStorage.getItem(KEY) || ((navigator.language || '').toLowerCase().startsWith('zh') ? 'zh' : 'zh');

  const DICT = {};          // 完全相同的文字
  const PATTERNS = [];      // [正则, 替换函数或字符串]

  function add(map) { Object.assign(DICT, map); }
  function addPattern(re, rep) { PATTERNS.push([re, rep]); }

  function t(s) {
    if (cur !== 'en' || s == null) return s;
    const str = String(s);
    if (Object.prototype.hasOwnProperty.call(DICT, str)) return DICT[str];
    const key = str.trim();
    if (!key) return str;
    if (Object.prototype.hasOwnProperty.call(DICT, key)) return str.replace(key, DICT[key]);
    const k2 = Object.prototype.hasOwnProperty.call(DICT, ' ' + key) ? ' ' + key : Object.prototype.hasOwnProperty.call(DICT, key + ' ') ? key + ' ' : null;
    if (k2) return str.replace(key, DICT[k2].trim());
    for (const [re, rep] of PATTERNS) {
      if (re.test(key)) return str.replace(key, key.replace(re, rep));
    }
    return str;
  }

  const ATTRS = ['placeholder', 'title', 'aria-label'];
  const SKIP = new Set(['SCRIPT', 'STYLE', 'TEXTAREA']);
  function inNoTranslate(node) {
    for (let n = node; n; n = n.parentNode) {
      if (n.nodeType === 1 && (n.hasAttribute('data-no-i18n') || n.classList.contains('narr') || n.classList.contains('player-act'))) return true;
    }
    return false;
  }
  function apply(root) {
    if (cur !== 'en' || !root) return;
    if (root.nodeType === 3) {
      if (!inNoTranslate(root.parentNode)) {
        const v = t(root.nodeValue);
        if (v !== root.nodeValue) root.nodeValue = v;
      }
      return;
    }
    if (root.nodeType !== 1 || root.tagName === 'SCRIPT' || root.tagName === 'STYLE' || inNoTranslate(root)) return;
    for (const a of ATTRS) {
      if (root.hasAttribute && root.hasAttribute(a)) {
        const v = t(root.getAttribute(a));
        if (v !== root.getAttribute(a)) root.setAttribute(a, v);
      }
    }
    if (SKIP.has(root.tagName) || root.tagName === 'INPUT') return;
    for (const c of Array.from(root.childNodes)) apply(c);
  }

  let observer = null;
  function start() {
    document.documentElement.lang = cur === 'en' ? 'en' : 'zh-CN';
    if (cur !== 'en') return;
    apply(document.body);
    document.title = t(document.title);
    observer = new MutationObserver(muts => {
      for (const m of muts) {
        if (m.type === 'characterData') apply(m.target);
        else m.addedNodes.forEach(n => apply(n));
      }
    });
    observer.observe(document.body, { childList: true, subtree: true, characterData: true });
  }

  global.I18N = {
    t, add, addPattern, apply, start,
    lang: () => cur,
    setLang(l) { localStorage.setItem(KEY, l); location.reload(); },
  };
})(window);
