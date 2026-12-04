/* 规则书：切词条、按关键词调取、从 AI 返回里读 JSON。
 * 词条格式：{ id, title, keys: [string], content, always: bool }
 */
(function (global) {
  'use strict';

  const HEAD_RE = [
    /^\s*#{1,6}\s+(.{1,40})$/,                       // # 标题
    /^\s*【([^】]{1,24})】\s*(.{0,60})$/,              // 【标题】可带一点内容
    /^\s*\[([^\]]{1,24})\]\s*$/,                      // [标题]
    /^\s*[一二三四五六七八九十]{1,3}[、.．]\s*(.{1,30})$/, // 一、标题
    /^\s*(?:\d{1,2}[、.．]|\d{1,2}\s)\s*([^。！？\n]{1,24})[：:]?\s*$/, // 1. 短标题
    /^\s*([^\s：:。！？，,]{1,16})[：:]\s*$/,          // 标题：（独占一行）
  ];
  const ALWAYS_TITLE = /总则|规则|玩法|系统|机制|数值|属性|世界观|背景|概述|简介|设定|说明|主角|玩家|开局|禁止|必须|重要/;

  function headOf(line) {
    for (const re of HEAD_RE) {
      const m = line.match(re);
      if (m) return m[1].replace(/[*_`#]/g, '').trim();
    }
    return null;
  }

  function cleanKey(s) {
    return String(s).replace(/[【】\[\]（）()《》「」『』"“”'‘’*_#：:\d、.．\s]/g, '').trim();
  }
  function keysFromTitle(title) {
    const parts = String(title).split(/[\/、,，;；|｜&和与及·\s]+/).map(cleanKey).filter(k => k.length >= 2 && k.length <= 12);
    const whole = cleanKey(title);
    if (whole.length >= 2 && whole.length <= 12 && !parts.includes(whole)) parts.unshift(whole);
    return [...new Set(parts)];
  }

  let seq = 0;
  const newId = () => 'e' + Date.now().toString(36) + (seq++).toString(36);

  // 把规则书切成词条：优先按标题切；没有标题就按空行分段
  function splitWorld(text) {
    const lines = String(text || '').replace(/\r\n?/g, '\n').split('\n');
    const chunks = [];
    let cur = null;
    let heads = 0;
    for (const ln of lines) {
      const h = ln.trim() ? headOf(ln) : null;
      if (h) {
        heads++;
        if (cur && cur.lines.join('').trim()) chunks.push(cur);
        // 【标题】后面同一行的内容保留
        const m = ln.match(/^\s*【[^】]{1,24}】\s*(.+)$/);
        cur = { title: h, lines: m ? [m[1]] : [] };
      } else {
        if (!cur) cur = { title: '', lines: [] };
        cur.lines.push(ln);
      }
    }
    if (cur && cur.lines.join('').trim()) chunks.push(cur);

    let entries;
    if (heads >= 2) {
      entries = chunks.map(c => ({ title: c.title || '概述', content: c.lines.join('\n').trim() }));
    } else {
      // 没有明显标题：按空行分段，太短的段落并到前一段
      const paras = String(text || '').split(/\n\s*\n/).map(s => s.trim()).filter(Boolean);
      entries = [];
      for (const p of paras) {
        const last = entries[entries.length - 1];
        if (last && (last.content.length < 120 || p.length < 60)) last.content += '\n\n' + p;
        else entries.push({ title: '', content: p });
      }
      entries.forEach(e => { e.title = e.content.split('\n')[0].replace(/[：:].*$/, '').slice(0, 14); });
    }
    return entries.filter(e => e.content).map((e, i) => ({
      id: newId(),
      title: e.title || '条目' + (i + 1),
      keys: keysFromTitle(e.title),
      content: e.content,
      always: i === 0 || ALWAYS_TITLE.test(e.title),
    }));
  }

  // 导入的世界书（SillyTavern 等）直接转成词条，保留它自己的关键词
  function fromWorldBook(book) {
    const arr = Array.isArray(book) ? book : Object.values(book || {});
    return arr.filter(x => x && x.content && x.enabled !== false && x.disable !== true).map((x, i) => {
      const keys = [].concat(x.keys || x.key || []).map(String).map(s => s.trim()).filter(Boolean);
      const title = x.comment || x.name || keys[0] || '条目' + (i + 1);
      return { id: newId(), title: String(title), keys: keys.length ? keys : keysFromTitle(title), content: String(x.content).trim(), always: !!x.constant };
    });
  }

  // 全角转半角、统一小写，避免「ＡＢＣ」和「abc」对不上
  function normalize(s) {
    return String(s || '').replace(/[！-～]/g, c => String.fromCharCode(c.charCodeAt(0) - 0xfee0)).replace(/　/g, ' ').toLowerCase();
  }
  // 关键词命中：英文按整词，中文按包含；少于 2 个字的关键词忽略（太容易误命中）
  function hits(text, key) {
    const k = normalize(key).trim();
    if (k.length < 2) return false;
    if (/^[\w\s-]+$/.test(k)) return new RegExp('(^|[^a-z0-9_])' + k.replace(/[.*+?^${}()|[\]\\]/g, '\\$&') + '($|[^a-z0-9_])').test(text);
    return text.includes(k);
  }
  function matchEntries(entries, text) {
    const s = normalize(text);
    return (entries || []).filter(e => !e.always && (e.keys || []).some(k => hits(s, k)));
  }

  // 从 AI 回复里取出第一个 JSON（允许外面包着说明文字或代码块）
  function extractJson(text) {
    const s = String(text || '').replace(/```(?:json)?/gi, '');
    const start = s.search(/[{[]/);
    if (start < 0) return null;
    const open = s[start], close = open === '{' ? '}' : ']';
    let depth = 0, inStr = false, esc = false;
    for (let i = start; i < s.length; i++) {
      const c = s[i];
      if (inStr) { if (esc) esc = false; else if (c === '\\') esc = true; else if (c === '"') inStr = false; continue; }
      if (c === '"') inStr = true;
      else if (c === open) depth++;
      else if (c === close && --depth === 0) {
        try { return JSON.parse(s.slice(start, i + 1)); } catch (e) { return null; }
      }
    }
    return null;
  }

  // 没有 AI 时的粗略提取：挑出像规则的句子
  function guessCore(text) {
    const out = [];
    for (const raw of String(text || '').split(/\n|。/)) {
      const s = raw.replace(/^[\s\-*•\d.、)）]+/, '').trim();
      if (s.length < 6 || s.length > 120) continue;
      if (/必须|不能|不可|禁止|不得|只能|一定|规则|上限|满值|为0|为 0|会死|死亡|结局|不要/.test(s)) out.push(s);
      if (out.length >= 15) break;
    }
    return out.map((s, i) => `${i + 1}. ${s}`).join('\n');
  }

  global.Lore = { splitWorld, fromWorldBook, matchEntries, extractJson, guessCore, keysFromTitle, newId, normalize };
})(typeof window !== 'undefined' ? window : globalThis);
