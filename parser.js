/* 灵活识别 AI 回复里的「选项」和「状态」。
 * 不要求固定格式：认得出就放进界面，拿不准就原样当剧情显示。
 * parseReply(text, { expectChoices }) -> { story, choices: [string], fields: [{key, value}] }
 *   expectChoices：用户开启了「界面辅助模板」（要求 AI 在末尾给编号选项）时为 true，
 *   这时结尾没有标题的编号列表也当作选项；否则需要有提问句或标题才算选项。
 */
(function (global) {
  'use strict';

  const WRAP_L = '(?:#{1,4}\\s*)?(?:\\*\\*|__)?[【\\[〔<]?\\s*';
  const WRAP_R = '[】\\]〕>]?\\s*(?:\\*\\*|__)?\\s*[：:]?\\s*(?:\\*\\*|__)?\\s*$';
  const OPTION_HEAD = new RegExp('^\\s*' + WRAP_L + '(?:可选|行动)?(?:选项|选择|你的选择|你可以|可选行动|行动建议|下一步行动|choices?|options?|actions?)' + '[^\\n]{0,12}?' + WRAP_R, 'i');
  // 「你会怎么做？」这类提问句：后面紧跟的列表算选项
  const ACTION_Q = /(怎么做|做什么|怎么办|如何(?:行动|选择|应对|是好)|你的选择|你(?:会|要|打算|准备|想)(?:如何|怎样|怎么|选择|做)|接下来[^\n]{0,8}|what (?:will|do|would) you do|your choice)[^\n]{0,10}[？?：:]\s*(?:\*\*|__)?\s*$/i;
  const STATUS_HEAD = new RegExp('^\\s*' + WRAP_L + '(?:当前)?(?:角色|人物|玩家)?(?:状态栏?|状态面板|面板|属性|信息栏|status|stats)' + '[^\\n]{0,10}?' + WRAP_R, 'i');
  const RULE_LINE = /^\s*(?:(?:[-=_─━—*·]\s*){3,}|[-=─━—]{2,}[^\n*]{0,12}?[-=─━—]{2,})\s*$/;

  const OPT_RE = [
    /^\s*(?:>\s*)?(?:[-*•]\s*)?(?:\*\*|__)?(?:选项\s*)?([0-9]{1,2}|[A-Fa-f]|[一二三四五六])\s*(?:\*\*|__)?\s*[\.．、:：\)）]\s*(.+)$/,
    /^\s*(?:>\s*)?(?:[-*•]\s*)?(?:\*\*|__)?([①②③④⑤⑥⑦⑧])\s*(?:\*\*|__)?\s*[\.．、:：\)）]?\s*(.+)$/,
    /^\s*(?:>\s*)?(?:[-*•]\s*)?[【\[(（]\s*([0-9]{1,2}|[A-Fa-f]|[一二三四五六])\s*[】\])）]\s*(.+)$/,
  ];
  const BULLET_RE = /^\s*(?:>\s*)?[-*•]\s+(.+)$/;

  // 只有字段名「完全等于」这些词（可带「当前」前缀）才算已知状态
  const KNOWN_KEY = /^(?:当前)?(?:时间|日期|时辰|时刻|天数|天气|气候|地点|位置|场景|所在地?|体力|生命值?|血量|HP|MP|SP|精力|法力|灵力|内力|真气|理智|SAN|饥饿度?|口渴度?|心情|情绪|金钱|金币|银两|银元|铜钱|灵石|钱|资金|财富|存款|声望|名声|好感度?|等级|境界|修为|经验值?|状态|伤势|任务|目标|主线|物品|背包|装备|武器|线索|已知线索|同伴|队伍|队友|在场人物|在场人员|人物|角色|NPC|silver|reputation|clues|realm|qi|ammo|food|hunger|characters?|npcs?|companions?|time|date|day|weather|location|place|hp|health|stamina|mana|money|gold|level|mood|inventory|items|quest|goal)$/i;

  const PICTO = /[\p{Extended_Pictographic}\u{FE0F}\u{200D}]/gu;

  function stripMd(s) {
    return s.replace(/\*\*|__|`/g, '').replace(/^[\s*_]+|[\s*_]+$/g, '').trim();
  }
  function cleanKey(k) {
    return stripMd(k).replace(PICTO, '').replace(/^[\s【\[〔<(（·•\-*]+|[\s】\]〕>)）]+$/g, '').trim();
  }

  // 一行里的「键：值」（可能有多组，用 | ｜ / 或空格隔开）
  function parseKvLine(line) {
    const s = stripMd(line.replace(PICTO, ' ').replace(/^\s*(?:>\s*)?(?:[-*•·]\s*)?/, ''));
    if (!s || s.length > 260) return null;
    // 英文字段名可以是几个首字母大写的单词（Spirit Stones、Sect Merit）
    const re = /((?<![A-Za-z])[A-Z][A-Za-z']*(?: [A-Z][A-Za-z']*){1,3}(?![A-Za-z])|[^\s|｜/：:，,。；;]{1,12})\s*[：:]\s*/g;
    let marks = [];
    let m;
    // 行首的英文字段名大小写都可以（spirit stones: 12）
    const lead = s.match(/^([A-Za-z][A-Za-z']*(?: [A-Za-z][A-Za-z']*){1,3})\s*[：:]\s*/);
    if (lead) { marks.push({ key: lead[1], start: 0, valStart: lead[0].length }); re.lastIndex = lead[0].length; }
    while ((m = re.exec(s))) marks.push({ key: m[1], start: m.index, valStart: re.lastIndex });
    // 括号里的冒号不是分隔符（Alice (ally: scout)）
    const depthAt = pos => { let d = 0; for (let i = 0; i < pos; i++) { if ('（(【['.includes(s[i])) d++; else if ('）)】]'.includes(s[i])) d = Math.max(0, d - 1); } return d; };
    marks = marks.filter((mk, i) => i === 0 || depthAt(mk.valStart - 1) === 0);
    // 「07:30」这类时间里的冒号不是分隔符
    if (marks.length && /^\d+$/.test(marks[0].key)) return null; // 单独的「07:30」不是状态
    marks = marks.filter((mk, i) => i === 0 || !/^\d+$/.test(mk.key));
    if (!marks.length || marks[0].start > 2) return null;
    const out = [];
    for (let i = 0; i < marks.length; i++) {
      const end = i + 1 < marks.length ? marks[i + 1].start : s.length;
      let val = s.slice(marks[i].valStart, end).replace(/[\s|｜/，,；;]+$/, '').trim();
      const key = cleanKey(marks[i].key);
      if (!key || key.length > (/^[A-Za-z' ]+$/.test(key) ? 28 : 10)) return null;
      val = stripMd(val);
      if (!val || val.length > 200) return null;
      out.push({ key, value: val });
    }
    return out;
  }

  const isNumericVal = v => /^[-+]?\d+(?:\.\d+)?\s*(?:[/／]\s*\d+(?:\.\d+)?)?\s*[%\S]{0,4}$/.test(v.trim());

  // 没有标题时，一行要像状态才收：字段名是已知词，或值是数字；值要短，不能像一句台词
  function isStatusPair(p) {
    if (isNumericVal(p.value)) return true;
    if (!KNOWN_KEY.test(p.key)) return false;
    const max = /人物|角色|人员|NPC|同伴|队友|物品|背包|装备|线索|任务|character|npc|companion|item|inventor|clue|quest/i.test(p.key) ? 200 : 40;
    return p.value.length <= max && !/[。！？!?…”」』]$/.test(p.value);
  }
  function isStatusLine(pairs) { return !!pairs && pairs.length > 0 && pairs.every(isStatusPair); }
  // 在【状态】标题下面就宽松一些，但仍排除明显的台词
  function isLooseStatusLine(pairs) {
    return !!pairs && pairs.every(p => isNumericVal(p.value) || (p.value.length <= 60 && !/[。！？!?]["”」』]?$/.test(p.value)));
  }

  function matchOption(line) {
    for (const re of OPT_RE) {
      const m = line.match(re);
      if (m) {
        const t = stripMd(m[2]);
        if (t && t.length <= 160) return t;
      }
    }
    return null;
  }
  const isOptHead = l => l.trim().length <= 40 && (OPTION_HEAD.test(l) || ACTION_Q.test(stripMd(l)));
  const isStatHead = l => l.trim().length <= 30 && STATUS_HEAD.test(l);

  // 代码块 / 标签里的内容（JSON 或「键：值」行）。返回 null 表示认不出，保持原样
  function parseBlock(content, out) {
    const t = content.trim();
    if (/^[{\[]/.test(t)) {
      try {
        const obj = JSON.parse(t);
        const sub = { choices: [], fields: [], story: '' };
        absorbJson(obj, sub);
        if (!sub.choices.length && !sub.fields.length && !sub.story) return null;
        if (sub.choices.length) out.choices = sub.choices;
        out.fields.push(...sub.fields);
        return { story: sub.story };
      } catch (e) { /* 不是 JSON，按行解析 */ }
    }
    const lines = t.split('\n');
    const opts = [], kvs = [];
    for (const ln of lines) {
      if (!ln.trim() || RULE_LINE.test(ln) || isStatHead(ln) || isOptHead(ln)) continue;
      const o = matchOption(ln);
      if (o) { opts.push(o); continue; }
      const kv = parseKvLine(ln);
      if (kv && isLooseStatusLine(kv)) { kvs.push(...kv); continue; }
      return null; // 有认不出的行：这不是状态块，原样保留
    }
    if (!opts.length && !kvs.length) return null;
    if (opts.length) out.choices = opts;
    out.fields.push(...kvs);
    return { story: '' };
  }

  function choiceText(x) {
    if (typeof x === 'string' || typeof x === 'number') return String(x);
    return x && (x.text || x.label || x.option || x.content || x.description || x.action) || '';
  }
  function absorbJson(obj, out, depth = 0) {
    if (Array.isArray(obj)) {
      if (!depth) {
        const strs = obj.map(choiceText).filter(Boolean);
        if (strs.length >= 2) out.choices = strs;
      }
      return;
    }
    if (!obj || typeof obj !== 'object' || depth > 3) return;
    for (const [k, v] of Object.entries(obj)) {
      if (/^(choices|options|actions|选项|行动|可选行动)$/i.test(k) && Array.isArray(v)) {
        const strs = v.map(choiceText).filter(Boolean);
        if (strs.length) out.choices = strs;
        continue;
      }
      if (/^(story|narration|narrative|text|content|剧情|正文|叙述)$/i.test(k) && typeof v === 'string') {
        out.story = (out.story ? out.story + '\n\n' : '') + v;
        continue;
      }
      if (v && typeof v === 'object' && !Array.isArray(v)) { absorbJson(v, out, depth + 1); continue; }
      let val;
      if (Array.isArray(v)) val = v.map(x => (x && typeof x === 'object') ? (x.name || x.text || JSON.stringify(x)) : x).join('、');
      else val = v == null ? '' : String(v);
      if (val === '') continue;
      const key = cleanKey(k);
      if (key) out.fields.push({ key, value: val });
    }
  }

  function parseReply(raw, opt = {}) {
    const out = { story: '', choices: [], fields: [] };
    if (!raw) return out;
    let text = String(raw).replace(/\r\n?/g, '\n');

    // 去掉部分模型输出的思考过程
    text = text.replace(/<think>[\s\S]*?<\/think>/gi, '').replace(/^[\s\S]*?<\/think>/i, '');

    const blockRepl = (all, inner) => {
      const r = parseBlock(inner, out);
      if (!r) return all;
      return r.story ? '\n' + r.story + '\n' : '\n';
    };
    // 1) 明确的标签：<status>…</status>、<options>…</options>
    text = text.replace(/<(status|state|状态|panel|面板|options|choices|选项)>([\s\S]*?)<\/\1>/gi, (all, tag, inner) => blockRepl(all, inner));
    // 2) 代码块：JSON 或键值
    text = text.replace(/```[a-zA-Z]*\n?([\s\S]*?)```/g, blockRepl);
    // 整个回复就是一段 JSON
    if (/^\s*\{[\s\S]*\}\s*$/.test(text)) {
      const r = parseBlock(text, out);
      if (r) text = r.story || '';
    }

    let lines = text.split('\n');

    // 3) 有标题的段落：【状态】/【选项】/「你会怎么做？」后面的内容
    const keep = [];
    for (let i = 0; i < lines.length; i++) {
      const ln = lines[i];
      const oh = isOptHead(ln);
      const sh = !oh && isStatHead(ln);
      if (!oh && !sh) { keep.push(ln); continue; }
      const opts = [], kvs = [];
      let j = i + 1, blank = 0;
      for (; j < lines.length; j++) {
        const l = lines[j];
        if (!l.trim() || RULE_LINE.test(l)) { blank++; if (blank > 1 && (opts.length || kvs.length)) break; continue; }
        if (isOptHead(l) || isStatHead(l)) break;
        const o = matchOption(l) || (oh ? (l.match(BULLET_RE) || [])[1] : null);
        if (o) { opts.push(stripMd(o)); blank = 0; continue; }
        const kv = parseKvLine(l);
        if (kv && (sh ? isLooseStatusLine(kv) : isStatusLine(kv))) { kvs.push(...kv); blank = 0; continue; }
        break;
      }
      const okOpts = opts.length >= 2 || (oh && opts.length >= 1);
      if (okOpts || kvs.length) {
        if (okOpts) out.choices = opts;
        else if (opts.length) { keep.push(ln); continue; }
        out.fields.push(...kvs);
        // 提问句本身留在正文里（它是剧情的一部分），标题则去掉
        if (oh && ACTION_Q.test(stripMd(ln)) && !OPTION_HEAD.test(ln)) keep.push(ln);
        i = j - 1;
      } else {
        keep.push(ln);
      }
    }
    lines = keep;

    // 4) 结尾的无标题选项、状态（可能交替出现，最多处理几轮）
    const blankOrRule = l => !l.trim() || RULE_LINE.test(l);
    const trimEnd = () => { while (lines.length && blankOrRule(lines[lines.length - 1])) lines.pop(); };
    const trimStart = () => { while (lines.length && blankOrRule(lines[0])) lines.shift(); };
    const prevNonBlank = k => { for (let x = k; x >= 0; x--) if (lines[x].trim()) return lines[x]; return ''; };

    let tailQuestion = null;
    for (let round = 0; round < 4; round++) {
      trimEnd();
      if (!lines.length) break;
      let changed = false;

      // 结尾一句短问句（“你会怎么做？”）先拿出来，选项识别完再放回
      const last = lines[lines.length - 1].trim();
      if (!tailQuestion && last.length <= 40 && /[？?]\s*(?:\*\*)?$/.test(last) && !matchOption(last)) {
        const prev = prevNonBlank(lines.length - 2);
        if (prev && matchOption(prev)) { tailQuestion = lines.pop(); trimEnd(); }
      }

      if (!out.choices.length) {
        const opts = [];
        let k = lines.length - 1;
        for (; k >= 0; k--) {
          const l = lines[k];
          if (!l.trim()) { if (opts.length) continue; else break; }
          const o = matchOption(l);
          if (!o) break;
          opts.unshift(o);
        }
        if (opts.length >= 2) {
          const before = prevNonBlank(k).trim();
          // 只有问句或选项标题才算提示；「任务清单：」这种冒号结尾的不算
          const strongCue = tailQuestion || /[？?]\s*(?:\*\*|__)?$/.test(before) || isOptHead(before);
          // 「她读出任务清单：」后面紧跟的编号是剧情里的清单，不是选项
          const narrativeList = !strongCue && /[：:]\s*(?:\*\*|__)?$/.test(before);
          const cue = strongCue || (opt.expectChoices && !narrativeList);
          if (cue) {
            out.choices = opts;
            lines = lines.slice(0, k + 1);
            trimEnd();
            if (lines.length && OPTION_HEAD.test(lines[lines.length - 1]) && !ACTION_Q.test(stripMd(lines[lines.length - 1]))) lines.pop();
            changed = true;
          }
        }
      }

      trimEnd();
      const kvs = [];
      let k = lines.length - 1;
      for (; k >= 0; k--) {
        const kv = parseKvLine(lines[k]);
        if (!isStatusLine(kv)) break;
        kvs.unshift(...kv);
      }
      if (kvs.length) {
        out.fields.push(...kvs);
        lines = lines.slice(0, k + 1);
        trimEnd();
        if (lines.length && isStatHead(lines[lines.length - 1])) lines.pop();
        changed = true;
      }
      if (!changed) break;
    }

    // 开头的状态行
    trimStart();
    {
      const kvs = [];
      let k = 0;
      for (; k < lines.length; k++) {
        const kv = parseKvLine(lines[k]);
        if (!isStatusLine(kv)) break;
        kvs.push(...kv);
      }
      if (kvs.length && k < lines.length) {
        out.fields.unshift(...kvs);
        lines = lines.slice(k);
      }
    }

    trimEnd();
    if (tailQuestion) lines.push('', tailQuestion);
    out.story = lines.join('\n').replace(/\n{3,}/g, '\n\n').trim();

    // 同名字段以最后一次为准（保持第一次出现的位置）
    const seen = new Map();
    for (const f of out.fields) seen.set(f.key, f.value);
    out.fields = [...seen].map(([key, value]) => ({ key, value }));
    out.choices = out.choices.map(c => String(c).replace(/\s+/g, ' ').trim()).filter(Boolean).slice(0, 8);
    return out;
  }

  // 环境类字段
  const ENV_KEYS = [
    { type: 'time', ico: '🕰️', label: '时间', re: /^(?:当前)?(?:时间|日期|时辰|时刻|天数|time|date|day)$/i },
    { type: 'weather', ico: '🌤️', label: '天气', re: /^(?:当前)?(?:天气|气候|weather)$/i },
    { type: 'location', ico: '📍', label: '地点', re: /^(?:当前)?(?:地点|位置|场景|所在地?|location|place)$/i },
  ];
  function classify(key) {
    for (const e of ENV_KEYS) if (e.re.test(key)) return e;
    return null;
  }

  // "80/100"、"80%" -> 比例
  function ratioOf(value) {
    let m = String(value).match(/^\s*(-?\d+(?:\.\d+)?)\s*[/／]\s*(\d+(?:\.\d+)?)/);
    if (m && +m[2] > 0) return Math.max(0, Math.min(1, +m[1] / +m[2]));
    m = String(value).match(/^\s*(-?\d+(?:\.\d+)?)\s*%\s*$/);
    if (m) return Math.max(0, Math.min(1, +m[1] / 100));
    return null;
  }
  function numOf(value) {
    const m = String(value).match(/-?\d+(?:\.\d+)?/);
    return m ? +m[0] : null;
  }

  global.TextGameParser = { parseReply, classify, ratioOf, numOf, isNumericVal, ENV_KEYS };
  if (typeof module !== 'undefined') module.exports = global.TextGameParser;
})(typeof window !== 'undefined' ? window : globalThis);
