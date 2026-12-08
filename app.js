/* AI 文游 —— 纯前端。数据只存在浏览器 localStorage。 */
(function () {
  'use strict';
  const P = window.TextGameParser;
  const $ = s => document.querySelector(s);
  const T = s => I18N.t(s);

  /* ---------- 服务商预设 ---------- */
  const PROVIDERS = [
    { id: 'demo', name: '演示模式（不用 Key，先看看界面）', url: '', models: ['demo'], note: '不连接任何 AI，用预先写好的内容演示界面效果。' },
    { id: 'openrouter', name: 'OpenRouter（一个 Key 用几百种模型，含免费模型）', url: 'https://openrouter.ai/api/v1', models: ['deepseek/deepseek-chat', 'google/gemini-2.5-flash', 'anthropic/claude-sonnet-4.5', 'openai/gpt-4o-mini', 'openrouter/free'], note: '在 openrouter.ai 注册后，在 Keys 页面创建 Key。模型名以 :free 结尾的是免费模型（每天有次数限制）。' },
    { id: 'deepseek', name: 'DeepSeek', url: 'https://api.deepseek.com/v1', models: ['deepseek-chat', 'deepseek-reasoner'], note: '中文好、便宜，可以从网页直接连接（已测试）。在 platform.deepseek.com 充值并创建 Key。deepseek-chat 适合玩游戏；deepseek-reasoner 会先思考，比较慢。' },
    { id: 'openai', name: 'OpenAI', url: 'https://api.openai.com/v1', models: ['gpt-4o-mini', 'gpt-4o', 'gpt-4.1-mini'], note: '' },
    { id: 'gemini', name: 'Google Gemini（OpenAI 兼容接口）', url: 'https://generativelanguage.googleapis.com/v1beta/openai', models: ['gemini-2.5-flash', 'gemini-2.5-pro'], note: '在 Google AI Studio 获取 Key。' },
    { id: 'siliconflow', name: '硅基流动 SiliconFlow', url: 'https://api.siliconflow.cn/v1', models: ['deepseek-ai/DeepSeek-V3', 'Qwen/Qwen2.5-72B-Instruct'], note: '' },
    { id: 'ollama', name: '本地 Ollama（自己电脑上的模型）', url: 'http://localhost:11434/v1', models: ['qwen2.5', 'llama3.1'], note: '需要先运行 Ollama，并设置 OLLAMA_ORIGINS 允许网页访问。Key 随便填。' },
    { id: 'custom', name: '自定义（任何 OpenAI 兼容接口）', url: '', models: [], note: '填写接口地址（一般以 /v1 结尾）、Key 和模型名。' },
  ];

  /* ---------- 默认「界面辅助模板」 ---------- */
  const DEFAULT_TEMPLATE = `【界面辅助说明】（这部分只是为了让游戏界面显示得更好，如与上面的设定冲突，以上面的设定为准）
1. 只写这一回合发生的事，不替玩家做决定。回复长度、时间跨度、文风按「回复要求」来。
2. 在每次回复的末尾，另起一段写出当前状态，每项一行，格式为「名称：值」。至少包含：时间、天气、地点；再加上对玩家重要的数值或状态（如 体力：80/100、金钱：120、心情：紧张、物品：短刀、火折子）。有上限的数值请写成「当前/上限」。
   如果有其他人物在场，再加一行「在场人物：名字（身份或对玩家的态度），名字（……）」。
3. 状态之后，给出玩家可以选择的行动（数量按「回复要求」），用「1. 」「2. 」「3. 」编号，每个一句话。玩家也可能不选，而是自己写行动，请根据玩家写的内容合理推进。
4. 保持世界设定、人物性格和之前发生的事前后一致。`;
  const DEFAULT_TEMPLATE_EN = `[Interface notes] (only to help the game screen display well; if anything here conflicts with the setting above, follow the setting)
1. Only write what happens this turn and never decide for the player. Follow the "reply requirements" for length, time span and style.
2. At the end of every reply, start a new paragraph with the current status, one item per line as "Name: value". Include at least Time, Weather, Location, plus the values that matter to the player (e.g. Health: 80/100, Money: 120, Mood: tense, Items: dagger, torch). Write capped values as "current/max".
   If other people are present, add a line "Characters: Name (role or attitude to the player), Name (...)".
3. After the status, give the player numbered actions to choose from ("1. ", "2. ", "3. "; how many follows the reply requirements), one sentence each. The player may also write their own action instead; continue sensibly from whatever they write.
4. Keep the setting, characters' personalities and past events consistent.`;
  const defaultTemplate = () => I18N.lang() === 'en' ? DEFAULT_TEMPLATE_EN : DEFAULT_TEMPLATE;

  /* ---------- 回复偏好：每回合都会提醒 AI ---------- */
  const PREF_OPTIONS = {
    length: {
      label: '回复长度',
      items: [
        ['tiny', '很短（约 100 字）', '正文控制在 100 字左右，一两段话，点到为止'],
        ['short', '短（约 200 字）', '正文控制在 200 字左右，不超过 300 字'],
        ['medium', '中等（约 400 字）', '正文控制在 400 字左右，不超过 550 字'],
        ['long', '长（约 800 字）', '正文控制在 800 字左右，不超过 1000 字'],
      ],
      def: 'short',
    },
    span: {
      label: '时间跨度',
      items: [
        ['moment', '一瞬间', '只写玩家这个动作的直接结果和周围人的即时反应，时间几乎不推进（几秒到一两分钟）'],
        ['scene', '一个场景内', '时间最多推进几分钟到半小时，停留在当前场景，不要跳到下一个场景或第二天'],
        ['hours', '可跳过几小时', '时间最多推进几个小时，不要跨天'],
        ['free', '不限制', '时间推进由你根据剧情需要决定'],
      ],
      def: 'scene',
    },
    style: {
      label: '叙述风格',
      items: [
        ['plain', '简洁白描', '用简洁、直接的语言叙述，少用修辞和大段环境描写，像游戏旁白而不是小说'],
        ['vivid', '细腻生动', '描写细腻，注重感官细节和人物神态，但不要堆砌辞藻'],
        ['light', '轻松幽默', '语气轻松，可以有幽默和吐槽'],
        ['tense', '紧张悬疑', '营造紧张感和悬念，节奏紧凑'],
        ['classical', '古风典雅', '用偏古风、半文半白的语言'],
        ['webnovel', '网文爽快', '节奏快、冲突直接、爽点明确'],
        ['custom', '只按我的补充要求', ''],
      ],
      def: 'plain',
    },
    person: {
      label: '人称',
      items: [
        ['second', '第二人称（你）', '用第二人称「你」称呼玩家角色'],
        ['first', '第一人称（我）', '用第一人称「我」叙述玩家角色'],
        ['third', '第三人称', '用第三人称叙述玩家角色'],
        ['any', '按设定', ''],
      ],
      def: 'second',
    },
    choices: {
      label: '选项数量',
      items: [
        ['0', '不要选项', '不要在末尾列出行动选项'],
        ['2', '2 个', '末尾给出 2 个编号的行动选项'],
        ['3', '3 个', '末尾给出 3 个编号的行动选项'],
        ['4', '4 个', '末尾给出 4 个编号的行动选项'],
      ],
      def: '3',
    },
  };
  const DEFAULT_PREFS = { length: 'short', span: 'scene', style: 'plain', person: 'second', choices: '3', noPuppet: true, extra: '' };
  function normPrefs(p) {
    const out = Object.assign({}, DEFAULT_PREFS, p || {});
    for (const k of Object.keys(PREF_OPTIONS)) if (!PREF_OPTIONS[k].items.some(i => i[0] === out[k])) out[k] = PREF_OPTIONS[k].def;
    return out;
  }
  const prefItem = (k, v) => PREF_OPTIONS[k].items.find(i => i[0] === v) || PREF_OPTIONS[k].items[0];
  function prefsSummaryText(p) {
    return [T(prefItem('length', p.length)[1]).replace(/（.*）|\s*\(.*\)/, ''), T(prefItem('span', p.span)[1]), T(prefItem('style', p.style)[1])].join(' · ');
  }
  // 发给 AI 的提醒（附在玩家每回合的行动后面）
  function prefsReminder(p) {
    const end = I18N.lang() === 'en' ? '.' : '。';
    const lines = [T('【本回合回复要求（玩家在界面上设置的，请务必遵守；只管回复的形式，剧情和规则仍以本局设定为准）】')];
    lines.push(T('- 长度：') + T(prefItem('length', p.length)[2]) + T('（状态和选项不算在内）。不要写成大段小说。'));
    lines.push(T('- 时间：') + T(prefItem('span', p.span)[2]) + (p.span === 'free' ? end : T('。除非玩家这回合明确要求跳过时间（例如“睡到天亮”“三天后”），那就按玩家说的来。')));
    const st = prefItem('style', p.style)[2];
    if (st) lines.push(T('- 风格：') + T(st) + end);
    const ps = prefItem('person', p.person)[2];
    if (ps) lines.push(T('- 人称：') + T(ps) + end);
    if (p.noPuppet) lines.push(T('- 只写玩家这次行动带来的结果和其他角色的反应，写到需要玩家做决定的地方就停下。不要替玩家角色说话、做决定或行动。'));
    lines.push(T('- 选项：') + T(prefItem('choices', p.choices)[2]) + end);
    if (I18N.lang() === 'en') lines.push('- Language: write the story in English unless the game setting says otherwise.');
    if (p.extra && p.extra.trim()) lines.push(T('- 玩家补充要求：') + p.extra.trim());
    return lines.join('\n');
  }
  // 在某个容器里画出偏好设置，改动时回调
  function renderPrefsForm(box, prefs, onChange) {
    const sel = k => `<label class="pref"><span>${PREF_OPTIONS[k].label}</span><select data-k="${k}">${PREF_OPTIONS[k].items.map(i => `<option value="${i[0]}" ${i[0] === prefs[k] ? 'selected' : ''}>${esc(i[1])}</option>`).join('')}</select></label>`;
    box.innerHTML = `<div class="pref-grid">${Object.keys(PREF_OPTIONS).map(sel).join('')}</div>
      <label class="check"><input type="checkbox" data-k="noPuppet" ${prefs.noPuppet ? 'checked' : ''}> 不替我说话、不替我做决定</label>
      <label class="pref wide"><span>补充要求（可选）</span><input type="text" data-k="extra" value="${esc(prefs.extra || '')}" placeholder="例如：多写对话；少写心理活动；每回合只出现一个新角色"></label>`;
    box.oninput = box.onchange = e => {
      const k = e.target.dataset.k; if (!k) return;
      prefs[k] = e.target.type === 'checkbox' ? e.target.checked : e.target.value;
      onChange && onChange(prefs);
    };
  }

  /* ---------- 示例设定 ---------- */
  const EXAMPLES = [
    {
      name: '修仙 · 外门弟子',
      title: '青云山外门',
      world: `世界观：凡人修仙世界。青云宗是东洲第一大宗门，分外门、内门、真传。修为境界：炼气（1-9层）→ 筑基 → 金丹 → 元婴。灵石是通用货币，也是修炼资源。
最近宗门后山频繁出现怪异的兽吼，有外门弟子失踪。

玩法：玩家扮演刚入门三个月的外门弟子，资质平平，但身上有一块来历不明的玉佩。
数值：体力（满值100）、灵力（满值100）、灵石、修为（炼气几层）、宗门贡献。体力为0时会昏迷。
请让剧情有悬念，NPC 有自己的性格和目的，不要一味讨好玩家。`,
      player: '沈墨，十六岁，外门弟子，沉默寡言但心思细密。',
      opening: '',
      core: '1. 体力为 0 时角色昏迷，灵力为 0 时无法施展法术。\n2. 体力、灵力最高 100，灵石不能变成负数。\n3. 修为只能一层一层提升，不能跳级。\n4. 玉佩的来历不能一开始就揭晓。',
    },
    {
      name: '末日 · 丧尸围城',
      title: '第七天',
      world: `世界观：现代都市，丧尸病毒爆发的第七天。电力时有时无，手机信号断断续续。丧尸怕火、听觉灵敏，白天行动迟缓、夜晚更活跃。幸存者之间未必友好。
玩法：生存冒险。数值：生命（满值100）、饥饿（满值100，越高越饿，到100开始掉生命）、弹药、食物（份）。每回合时间会推进。
请写得紧张、真实，资源有限，做出选择要有代价。`,
      player: '林夏，25岁，外卖员，熟悉城市的每一条小路。',
      opening: '',
      core: '1. 生命为 0 时角色死亡，游戏结束。\n2. 饥饿到 100 后每回合生命减少。\n3. 弹药和食物用掉就没了，不能凭空出现。\n4. 被丧尸咬伤会感染。',
    },
    {
      name: '民国 · 上海侦探',
      title: '霞飞路疑案',
      world: `世界观：1932年的上海法租界，霓虹与暗巷并存。巡捕房、青帮、洋行买办、报馆记者各有立场。
玩法：推理冒险。玩家是一名私家侦探，受托调查一位舞女在霞飞路公寓的离奇死亡。线索要靠询问、搜查和推理获得，嫌疑人会说谎。
数值：体力（满值100）、银元、名声、已掌握的线索（列出来）。
请保持案件真相前后一致（真相你自己先想好，不要随玩家的猜测改变）。`,
      player: '',
      opening: '',
      core: '1. 案件真相一开始就定好，不随玩家的猜测改变。\n2. 线索只能通过询问、搜查、推理获得，不能凭空知道。\n3. 嫌疑人可以说谎，但谎言要和真相有矛盾可查。',
    },
  ];
  const EXAMPLES_EN = [
    {
      name: 'Cultivation · Outer Disciple',
      title: 'Azure Cloud Sect',
      world: `World: a xianxia world of mortal cultivators. The Azure Cloud Sect is the greatest sect of the Eastern Continent, divided into outer, inner and core disciples. Realms: Qi Refining (levels 1-9) → Foundation → Golden Core → Nascent Soul. Spirit stones are both currency and cultivation resources.
Lately strange beast roars echo from the mountain behind the sect, and outer disciples have gone missing.

Gameplay: the player is an outer disciple who joined three months ago, with ordinary talent but a jade pendant of unknown origin.
Stats: Stamina (max 100), Qi (max 100), Spirit Stones, Realm (Qi Refining level), Sect Merit. At 0 stamina the character faints.
Keep the plot suspenseful; NPCs have their own personalities and goals and should not simply please the player.`,
      player: 'Shen Mo, 16, outer disciple, quiet but observant.',
      opening: '',
      core: '1. At 0 Stamina the character faints; at 0 Qi no spells can be cast.\n2. Stamina and Qi max out at 100; spirit stones can never go negative.\n3. Realm rises one level at a time, never skipping.\n4. The origin of the jade pendant must not be revealed early.',
    },
    {
      name: 'Apocalypse · Zombie City',
      title: 'Day Seven',
      world: `World: a modern city on the seventh day of a zombie outbreak. Power comes and goes; phone signal is spotty. Zombies fear fire and have sharp hearing; they are slow by day and more active at night. Survivors are not always friendly.
Gameplay: survival adventure. Stats: Health (max 100), Hunger (max 100; higher is hungrier, at 100 health starts dropping), Ammo, Food (rations). Time advances every turn.
Make it tense and realistic. Resources are scarce and choices have costs.`,
      player: 'Lin Xia, 25, a delivery rider who knows every back street in the city.',
      opening: '',
      core: '1. At 0 Health the character dies and the game ends.\n2. Once Hunger reaches 100, Health drops every turn.\n3. Ammo and food that are used up are gone; they cannot appear from nowhere.\n4. A zombie bite means infection.',
    },
    {
      name: '1930s · Shanghai Detective',
      title: 'The Avenue Joffre Case',
      world: `World: the French Concession of Shanghai in 1932, neon lights and dark alleys side by side. The police, the Green Gang, compradors and newspaper reporters all have their own agendas.
Gameplay: mystery adventure. The player is a private detective hired to investigate the strange death of a dancer in an apartment on Avenue Joffre. Clues come from questioning, searching and reasoning; suspects lie.
Stats: Stamina (max 100), Silver Dollars, Reputation, Clues found (list them).
Keep the truth of the case consistent (decide it yourself first and do not change it to match the player's guesses).`,
      player: '',
      opening: '',
      core: '1. The truth of the case is fixed from the start and never changes to fit the player\'s guesses.\n2. Clues can only be gained by questioning, searching or reasoning.\n3. Suspects may lie, but their lies must contradict the truth in checkable ways.',
    },
  ];

  /* ---------- 存储 ---------- */
  const LS = {
    get(k, d) { try { const v = localStorage.getItem(k); return v == null ? d : JSON.parse(v); } catch (e) { return d; } },
    set(k, v) { try { localStorage.setItem(k, JSON.stringify(v)); return true; } catch (e) { toast('保存失败：浏览器存储空间可能已满'); return false; } },
    del(k) { localStorage.removeItem(k); },
  };
  const SETTINGS_KEY = 'atg.settings';
  const SESSION_KEY = 'atg.sessionKey';
  const INDEX_KEY = 'atg.games';

  // Key 按「服务商 + 接口域名」分开存：换服务商或改地址，不会把旧 Key 发给新地址
  let settings = Object.assign({
    provider: 'demo', baseUrl: '', model: 'demo',
    temperature: 0.9, maxTokens: 1500, stream: true, rememberKey: false, keys: {},
    priceIn: "", priceOut: "", read: { size: 17, lh: 1.95, theme: "dark" }, quick: "",
  }, LS.get(SETTINGS_KEY, {}));
  delete settings.apiKey;
  if (!settings.keys || typeof settings.keys !== 'object') settings.keys = {};
  if (!settings.rememberKey) {
    try { settings.keys = JSON.parse(sessionStorage.getItem(SESSION_KEY) || '{}') || {}; } catch (e) { settings.keys = {}; }
  }

  function originOf(url) { try { return new URL(url).origin; } catch (e) { return ''; } }
  // keys 的键是「服务商 + 空格 + 接口域名」，值是 Key
  const keyId = (provider, url) => provider + ' ' + originOf(url);
  function keyFor(provider, baseUrl) {
    const k = settings.keys[keyId(provider, baseUrl)];
    return typeof k === 'string' ? k : '';
  }
  // 一次请求用的配置副本（测试连接和正式游戏互不影响）
  function currentCfg() {
    return {
      provider: settings.provider, baseUrl: settings.baseUrl, model: settings.model,
      temperature: settings.temperature, maxTokens: settings.maxTokens, stream: settings.stream,
      apiKey: keyFor(settings.provider, settings.baseUrl),
    };
  }

  function saveSettings() {
    const copy = Object.assign({}, settings);
    if (!copy.rememberKey) { sessionStorage.setItem(SESSION_KEY, JSON.stringify(settings.keys)); copy.keys = {}; }
    else sessionStorage.removeItem(SESSION_KEY);
    LS.set(SETTINGS_KEY, copy);
  }

  // 首页列表；如果某个存档正文存上了、列表却没更新（比如存储空间满），自动补回来
  function listGames() {
    const idx = LS.get(INDEX_KEY, []);
    const list = Array.isArray(idx) ? idx.filter(x => x && x.id) : [];
    const known = new Set(list.map(x => x.id));
    let fixed = false;
    for (let i = 0; i < localStorage.length; i++) {
      const k = localStorage.key(i);
      if (!k || !k.startsWith('atg.game.')) continue;
      const id = k.slice(9);
      if (known.has(id)) continue;
      const g = LS.get(k, null);
      if (!g || !Array.isArray(g.turns)) continue;
      const last = g.turns[g.turns.length - 1];
      list.push({ id, title: String(g.title || '未命名'), updated: g.updated || 0, turns: g.turns.length, excerpt: last ? String(last.story || '').slice(0, 120) : '' });
      fixed = true;
    }
    if (fixed) list.sort((a, b) => (b.updated || 0) - (a.updated || 0));
    // 列表里的条目对应的正文必须还在
    return list.filter(x => localStorage.getItem('atg.game.' + x.id) !== null);
  }
  function loadGame(id) { return LS.get('atg.game.' + id, null); }
  function saveGame(g) {
    // 另一个标签页改过这个存档：不覆盖，提示刷新
    const disk = LS.get('atg.game.' + g.id, null);
    if (!disk && g.rev != null) {
      toast('这个存档已在别处被删除，本次没有保存。');
      return false;
    }
    if (disk && (disk.rev || 0) > (g.rev || 0)) {
      toast('这个存档在另一个标签页里有更新。为避免覆盖，本次没有保存，请回首页重新打开。');
      return false;
    }
    g.updated = Date.now();
    g.rev = Math.max(g.rev || 0, (disk && disk.rev) || 0) + 1;
    if (!LS.set('atg.game.' + g.id, g)) return false;
    const idx = listGames().filter(x => x.id !== g.id);
    const last = g.turns[g.turns.length - 1];
    idx.unshift({ id: g.id, title: g.title, updated: g.updated, turns: g.turns.length, excerpt: last ? (last.story || '').slice(0, 120) : '' });
    return LS.set(INDEX_KEY, idx);
  }
  function deleteGame(id) {
    LS.del('atg.game.' + id);
    LS.set(INDEX_KEY, listGames().filter(x => x.id !== id));
  }

  /* ---------- 小工具 ---------- */
  function esc(s) { return String(s).replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c])); }
  let toastTimer;
  function toast(msg) {
    const el = $('#toast'); el.textContent = T(msg); el.classList.remove('hidden');
    clearTimeout(toastTimer); toastTimer = setTimeout(() => el.classList.add('hidden'), 2800);
  }
  function ask(msg) { return window.confirm(T(msg)); }
  function fmtTime(ts) {
    const d = new Date(ts);
    const hm = `${String(d.getHours()).padStart(2, '0')}:${String(d.getMinutes()).padStart(2, '0')}`;
    return I18N.lang() === 'en' ? `${d.toLocaleDateString('en-US', { month: 'short', day: 'numeric' })} ${hm}` : `${d.getMonth() + 1}月${d.getDate()}日 ${hm}`;
  }
  function download(name, text, type) {
    const blob = new Blob([text], { type: type || 'text/plain;charset=utf-8' });
    const a = document.createElement('a');
    a.href = URL.createObjectURL(blob);
    a.download = name.replace(/[\\/:*?"<>|]/g, '_');
    a.click();
    setTimeout(() => URL.revokeObjectURL(a.href), 1000);
  }
  function show(id) {
    document.querySelectorAll('.screen').forEach(s => s.classList.toggle('hidden', s.id !== id));
    window.scrollTo(0, 0);
    if (id === 'home') renderHome();
  }
  document.querySelectorAll('[data-go]').forEach(b => b.addEventListener('click', () => {
    if (busy) abortCtl && abortCtl.abort();
    show(b.dataset.go);
  }));

  /* 剧情文字 -> HTML（段落、对话高亮、粗体） */
  function renderNarr(text) {
    const paras = String(text).split(/\n\s*\n|\n/).map(p => p.trim()).filter(Boolean);
    return paras.map(p => {
      let h = esc(p);
      h = h.replace(/\*\*(.+?)\*\*/g, '<strong>$1</strong>');
      h = h.replace(/(?<![\w*])\*([^*\n]+)\*(?!\w)/g, '<em>$1</em>');
      h = h.replace(/(“[^”]*”|「[^」]*」|『[^』]*』|&quot;[^&]*?&quot;)/g, '<span class="dialog">$1</span>');
      return `<p>${h}</p>`;
    }).join('');
  }

  /* ---------- 首页 ---------- */
  function renderHome() {
    const st = $('#apiStatus');
    if (settings.provider === 'demo') {
      st.textContent = '当前是演示模式。点「AI 设置」连接你自己的 AI 后才能真正游玩。';
      st.className = 'api-status warn';
    } else {
      const p = PROVIDERS.find(x => x.id === settings.provider);
      st.textContent = T('已连接：') + (p ? T(p.name).split(/（| \(/)[0] : T('自定义')) + ' · ' + (settings.model || T('未填模型'));
      st.className = 'api-status';
    }
    const list = listGames();
    const box = $('#saveList');
    if (!list.length) {
      box.innerHTML = '<div class="empty">还没有存档。点「开始新游戏」，粘贴你的文游设定就能开始。</div>';
      return;
    }
    box.innerHTML = list.map(g => `
      <div class="save-card" data-id="${esc(g.id)}">
        <h3 data-no-i18n>${esc(g.title)}</h3>
        <div class="meta">${Number(g.turns) || 0} 回合 · ${fmtTime(g.updated)}</div>
        <div class="excerpt" data-no-i18n>${esc(g.excerpt || '')}</div>
        <div class="row-between">
          <button class="btn small primary">继续游戏</button>
          <button class="btn small ghost danger" data-del="${esc(g.id)}">删除</button>
        </div>
      </div>`).join('');
    box.querySelectorAll('.save-card').forEach(c => c.addEventListener('click', e => {
      const del = e.target.closest('[data-del]');
      if (del) {
        e.stopPropagation();
        const g = list.find(x => x.id === del.dataset.del);
        if (ask(`删除存档「${g.title}」？删除后无法恢复。`)) { deleteGame(del.dataset.del); renderHome(); }
        return;
      }
      openGame(c.dataset.id);
    }));
  }
  $('#btnNew').addEventListener('click', () => { resetSetup(); show('setup'); });
  $('#btnSettingsHome').addEventListener('click', openSettings);
  $('#btnLang').textContent = I18N.lang() === 'en' ? '中文' : 'English';
  $('#btnLang').addEventListener('click', () => I18N.setLang(I18N.lang() === 'en' ? 'zh' : 'en'));

  // 存档导出 / 导入（换电脑、备份用）
  $('#btnExportAll').addEventListener('click', () => {
    const games = listGames().map(x => loadGame(x.id)).filter(Boolean);
    if (!games.length) { toast('还没有存档'); return; }
    const d = new Date();
    download(`ai-text-game-${d.getFullYear()}${String(d.getMonth() + 1).padStart(2, '0')}${String(d.getDate()).padStart(2, '0')}.json`,
      JSON.stringify({ app: 'ai-text-game', version: 1, games }, null, 1), 'application/json');
  });
  $('#saveImport').addEventListener('change', async e => {
    const f = e.target.files[0]; e.target.value = '';
    if (!f) return;
    if (f.size > 30 * 1024 * 1024) { toast('文件太大（超过 30MB）'); return; }
    let data;
    try { data = JSON.parse(await f.text()); } catch (err) { toast('这个文件不是有效的存档'); return; }
    const games = Array.isArray(data) ? data : (data && Array.isArray(data.games) ? data.games : (data && data.turns ? [data] : []));
    let n = 0, bad = 0;
    for (const raw of games) {
      // 只保留认识的字段、并检查类型；一律存成新存档，不覆盖已有的
      let g = null;
      try { g = cleanGame(raw); } catch (err) { g = null; } // 一条坏存档不影响其他存档
      if (!g) { bad++; continue; }
      g.id = Date.now().toString(36) + Math.random().toString(36).slice(2, 6) + n;
      if (saveGame(g)) n++; else bad++;
    }
    renderHome();
    if (!n) { toast('这个文件里没有可用的存档'); return; }
    toast(T('已导入 ') + n + T(' 个存档') + (bad ? T('，') + bad + T(' 个无法读取') : ''));
  });

  // 把外来的存档整理成安全、完整的结构（防止坏数据或恶意内容）
  function cleanGame(raw) {
    if (!raw || typeof raw !== 'object' || typeof raw.world !== 'string' || !Array.isArray(raw.turns)) return null;
    const str = (v, max) => (typeof v === 'string' ? v : (typeof v === 'number' || typeof v === 'boolean') ? String(v) : '').slice(0, max || 200000);
    const num = (v, d) => (typeof v === 'number' && isFinite(v) ? v : d);
    const strArr = (a, max) => (Array.isArray(a) ? a : []).filter(x => typeof x === 'string' || typeof x === 'number').map(x => str(x, max || 500));
    const CHANGE_T = ['up', 'down', 'new', 'warn'];
    const turns = raw.turns.filter(t => t && typeof t === 'object').map(t => {
      const out = {
        action: str(t.action, 5000), raw: str(t.raw), story: str(t.story),
        choices: strArr(t.choices, 300).slice(0, 8),
        fields: (Array.isArray(t.fields) ? t.fields : []).filter(f => f && typeof f === 'object').map(f => ({ key: str(f.key, 40), value: str(f.value, 300) })).filter(f => f.key),
        changes: (Array.isArray(t.changes) ? t.changes : []).filter(c => c && CHANGE_T.includes(c.t)).map(c => ({ t: c.t, s: str(c.s, 300) })),
        at: num(t.at, Date.now()),
      };
      if (t.fromOpening === true) out.fromOpening = true;
      if (t.command === true) out.command = true;
      if (Array.isArray(t.lore)) out.lore = strArr(t.lore, 100);
      if (t.check && ['ok', 'bad', 'fail'].includes(t.check.state)) out.check = { state: t.check.state, problems: strArr(t.check.problems, 500), msg: str(t.check.msg, 500) };
      return out;
    });
    const g = {
      title: str(raw.title, 60) || T('导入的存档'),
      created: num(raw.created, Date.now()), updated: Date.now(),
      world: str(raw.world), player: str(raw.player, 20000),
      useTemplate: raw.useTemplate !== false, template: str(raw.template, 20000) || defaultTemplate(),
      notes: str(raw.notes, 20000), summary: str(raw.summary, 20000),
      summarizedUpTo: Math.max(0, Math.min(turns.length, Math.floor(num(raw.summarizedUpTo, 0)))),
      prefs: normPrefs(raw.prefs && typeof raw.prefs === 'object' ? { length: str(raw.prefs.length, 20), span: str(raw.prefs.span, 20), style: str(raw.prefs.style, 20), person: str(raw.prefs.person, 20), choices: str(raw.prefs.choices, 4), noPuppet: raw.prefs.noPuppet !== false, extra: str(raw.prefs.extra, 1000) } : null),
      core: str(raw.core, 20000),
      loreMode: raw.loreMode === 'match' ? 'match' : 'all',
      lore: Array.isArray(raw.lore)
        ? raw.lore.filter(e => e && typeof e === 'object').map(e => ({ id: str(e.id, 40) || Lore.newId(), title: str(e.title, 100), keys: strArr(e.keys, 40).slice(0, 30), content: str(e.content, 50000), always: e.always === true }))
        : Lore.splitWorld(str(raw.world)),
      lang: raw.lang === 'en' ? 'en' : 'zh',
      ooc: (Array.isArray(raw.ooc) ? raw.ooc : []).filter(m => m && (m.role === 'user' || m.role === 'assistant'))
        .map(m => ({ role: m.role, content: str(m.content, 50000), after: Math.max(0, Math.floor(num(m.after, 0))), afterAt: m.afterAt == null ? undefined : num(m.afterAt, 0), at: num(m.at, Date.now()) })),
      usage: { calls: num(raw.usage && raw.usage.calls, 0), inTok: num(raw.usage && raw.usage.inTok, 0), outTok: num(raw.usage && raw.usage.outTok, 0), est: !!(raw.usage && raw.usage.est) },
      turns,
    };
    if (!g.summary) g.summarizedUpTo = 0;
    return g;
  }

  /* ---------- 新游戏 ---------- */
  let setupPrefs = null;
  let setupBook = null; // 导入的世界书：{ worldText, main, entries }
  const LONG_WORLD = 4000; // 超过这么多字，默认按关键词调取
  function resetSetup() {
    $('#worldText').value = ''; $('#gameTitle').value = ''; $('#playerText').value = ''; $('#openingText').value = '';
    $('#coreText').value = ''; $('#loreMode').value = 'all'; $('#loreMode').dataset.touched = '';
    $('#useTemplate').checked = true; $('#templateText').value = defaultTemplate();
    setupBook = null;
    updateLoreHint();
    // 默认用上次开新游戏时选的偏好
    setupPrefs = normPrefs(settings.defaultPrefs);
    renderPrefsForm($('#setupPrefs'), setupPrefs);
  }
  // 设定长度变化时，自动建议发送方式（用户手动选过就不再改）
  function updateLoreHint() {
    const len = $('#worldText').value.trim().length;
    if (!$('#loreMode').dataset.touched) $('#loreMode').value = len > LONG_WORLD ? 'match' : 'all';
    $('#loreHint').textContent = len ? T('当前设定约 ') + len + T(' 字。') + ($('#loreMode').value === 'match' ? T('开始游戏时会自动切成词条，游戏中可在面板「规则书」里查看和修改关键词。') : '') : '';
  }
  $('#worldText').addEventListener('input', updateLoreHint);
  $('#loreMode').addEventListener('change', () => { $('#loreMode').dataset.touched = '1'; updateLoreHint(); });
  $('#btnResetTemplate').addEventListener('click', () => { $('#templateText').value = defaultTemplate(); });
  const examples = () => I18N.lang() === 'en' ? EXAMPLES_EN : EXAMPLES;
  $('#exampleList').innerHTML = examples().map((e, i) => `<button type="button" class="example-chip" data-ex="${i}" data-no-i18n>${esc(e.name)}</button>`).join('');
  $('#exampleList').addEventListener('click', e => {
    const b = e.target.closest('[data-ex]'); if (!b) return;
    const ex = examples()[+b.dataset.ex];
    if ($('#worldText').value.trim() && !ask('用示例替换当前填写的内容？')) return;
    $('#worldText').value = ex.world; $('#gameTitle').value = ex.title;
    $('#playerText').value = ex.player; $('#openingText').value = ex.opening;
    $('#coreText').value = ex.core || '';
    setupBook = null;
    updateLoreHint();
  });

  // 让 AI 从设定里提取基本准则（结果填进输入框，玩家确认后再用）；演示模式下用简单规则挑句子
  $('#btnExtractCore').addEventListener('click', async () => {
    const world = $('#worldText').value.trim();
    if (!world) { toast('请先填写或导入世界观 / 剧情指令'); return; }
    if ($('#coreText').value.trim() && !ask('用提取结果替换现在的基本准则？')) return;
    const btn = $('#btnExtractCore');
    const cfg = currentCfg();
    if (cfg.provider === 'demo') {
      $('#coreText').value = Lore.guessCore(world) || '';
      toast($('#coreText').value ? '演示模式：用简单规则挑出了一些句子，请检查修改' : '没找到明显的规则句子，请自己填写');
      return;
    }
    btn.disabled = true; btn.textContent = T('提取中…');
    try {
      const text = await callAI(cfg, [
        { role: 'system', content: T('你是文字冒险游戏的规则整理员。从玩家给的设定里，挑出最基本、绝对不能违反的准则（世界的硬性规则、数值规则、生死和失败条件、角色不可改变的设定、玩家明确禁止的事）。不超过 15 条，每条一句话，编号列出。只输出准则本身，不要解释，不要编造设定里没有的规则。') },
        { role: 'user', content: world.slice(0, 30000) },
      ], { stream: false, maxTokens: 1200 });
      $('#coreText').value = text.replace(/<think>[\s\S]*?<\/think>/gi, '').trim();
      toast('已提取，请检查并修改');
    } catch (e) {
      toast(e.message || String(e));
    } finally {
      btn.disabled = false; btn.textContent = T('从设定里提取');
    }
  });

  // 导入文件：txt / md 直接用；json 尝试读取常见角色卡、世界书
  $('#fileImport').addEventListener('change', async e => {
    const f = e.target.files[0]; e.target.value = '';
    if (!f) return;
    if (f.size > 2 * 1024 * 1024) { toast('文件太大（超过 2MB）'); return; }
    const text = await f.text();
    let world = text, title = f.name.replace(/\.[^.]+$/, ''), opening = '', book = null;
    if (/\.json$/i.test(f.name) || /^\s*[{[]/.test(text)) {
      try {
        const r = importJson(JSON.parse(text));
        world = r.world; if (r.title) title = r.title; opening = r.opening || '';
        if (r.bookEntries && r.bookEntries.length) book = { main: r.main || '', entries: r.bookEntries };
      } catch (err) { /* 不是合法 JSON，就当文本 */ }
    }
    if ($('#worldText').value.trim() && !ask('用导入的内容替换当前填写的设定？')) return;
    $('#worldText').value = world.trim();
    setupBook = book ? Object.assign(book, { worldText: world.trim() }) : null;
    updateLoreHint();
    if (!$('#gameTitle').value.trim()) $('#gameTitle').value = title;
    if (opening && !$('#openingText').value.trim()) $('#openingText').value = opening;
    toast('已导入：' + f.name);
  });

  function importJson(obj) {
    const d = (obj && obj.data && typeof obj.data === 'object') ? obj.data : obj;
    const parts = [];
    const add = (label, v) => { if (v && String(v).trim()) parts.push(`【${label}】\n${String(v).trim()}`); };
    let title = d.name || d.title || '';
    add('系统指令', d.system_prompt);
    add('描述', d.description);
    add('性格', d.personality);
    add('场景', d.scenario);
    add('对话示例', d.mes_example);
    add('附加说明', d.post_history_instructions);
    const main = parts.join('\n\n');
    const book = (d.character_book && d.character_book.entries) || d.entries;
    let bookEntries = [];
    if (book) {
      bookEntries = Lore.fromWorldBook(book);
      if (bookEntries.length) parts.push('【世界书】\n' + bookEntries.map(x => `· ${x.title}（${x.keys.join('、')}）：${x.content}`).join('\n'));
    }
    if (!parts.length) return { world: JSON.stringify(obj, null, 2), title };
    return { world: parts.join('\n\n'), main, bookEntries, title, opening: d.first_mes || '' };
  }

  $('#btnStart').addEventListener('click', () => {
    const world = $('#worldText').value.trim();
    if (!world) { toast('请先填写或导入世界观 / 剧情指令'); $('#worldText').focus(); return; }
    const title = $('#gameTitle').value.trim() || world.split('\n')[0].replace(/^[【\[#\s]*|[】\]：:]+.*$/g, '').slice(0, 16) || '新的冒险';
    const g = {
      id: Date.now().toString(36) + Math.random().toString(36).slice(2, 6),
      title, created: Date.now(), updated: Date.now(),
      world, player: $('#playerText').value.trim(),
      useTemplate: $('#useTemplate').checked,
      template: $('#templateText').value.trim() || defaultTemplate(),
      notes: '', summary: '', summarizedUpTo: 0,
      prefs: Object.assign({}, setupPrefs),
      core: $('#coreText').value.trim(),
      loreMode: $('#loreMode').value,
      lore: (setupBook && setupBook.worldText === world)
        ? Lore.splitWorld(setupBook.main).concat(setupBook.entries)
        : Lore.splitWorld(world),
      lang: I18N.lang(),
      usage: { calls: 0, inTok: 0, outTok: 0, est: false },
      turns: [],
    };
    settings.defaultPrefs = Object.assign({}, setupPrefs);
    saveSettings();
    const opening = $('#openingText').value.trim();
    if (opening) {
      const parsed = P.parseReply(opening, { expectChoices: $('#useTemplate').checked || setupPrefs.choices !== '0' });
      g.turns.push(Object.assign(makeTurn('', opening, parsed, []), { fromOpening: true }));
    }
    saveGame(g);
    openGame(g.id, !opening);
  });

  /* ---------- 游戏 ---------- */
  let game = null;
  let busy = false;
  let abortCtl = null;
  let pendingAction = null; // 失败时保留玩家输入

  const CONTINUE = '（继续）';
  const CHAR_KEY = /^(?:在场)?(?:人物|角色|人员|NPC|同伴|队友)$|^(?:characters?|npcs?|present|people|companions?)$/i;

  function openGame(id, autoStart) {
    game = loadGame(id);
    if (!game) { toast('存档读取失败'); return; }
    // 旧存档补上新字段
    if (!Array.isArray(game.lore)) game.lore = Lore.splitWorld(game.world || '');
    if (!game.loreMode) game.loreMode = 'all';
    if (game.core == null) game.core = '';
    if (!game.usage) game.usage = { calls: 0, inTok: 0, outTok: 0, est: false };
    if (!Array.isArray(game.ooc)) game.ooc = [];
    oocMode = false; cmdMode = false; updateInputMode();
    show('game');
    $('#panel').classList.remove('open');
    $('#notesText').value = game.notes || '';
    refreshGameForms();
    hideError();
    renderAll();
    if (autoStart && !game.turns.length) sendAction('', { start: true });
  }

  // 把当前存档的值填进「本局设置」里的各个输入框（打开存档、或别的标签页改过时调用）
  function refreshGameForms() {
    $('#gameName').textContent = game.title;
    $('#worldView').textContent = game.world;
    $('#gsTitle').value = game.title;
    $('#gsPlayer').value = game.player || '';
    $('#gsUseTemplate').checked = !!game.useTemplate;
    $('#gsTemplate').value = game.template || defaultTemplate();
    game.prefs = normPrefs(game.prefs);
    $('#prefsSummary').textContent = prefsSummaryText(game.prefs);
    renderPrefsForm($('#gamePrefs'), game.prefs, p => {
      $('#prefsSummary').textContent = prefsSummaryText(p);
      saveGame(game);
    });
    $('#gameCore').value = game.core || '';
    $('#gameLoreMode').value = game.loreMode || 'all';
    renderLoreList();
  }

  /* 本局设置窗口：游戏中随时可改（世界观除外） */
  const openGameDlg = () => { $('#panel').classList.remove('open'); $('#gameDlg').showModal(); };
  $('#btnGameSettings').addEventListener('click', openGameDlg);
  $('#btnGameSettings2').addEventListener('click', openGameDlg);
  $('#gsTitle').addEventListener('input', () => {
    const v = $('#gsTitle').value.trim();
    if (!v) return;
    game.title = v.slice(0, 60);
    $('#gameName').textContent = game.title;
    saveGame(game);
  });
  $('#gsPlayer').addEventListener('input', () => { game.player = $('#gsPlayer').value; saveGame(game); });
  $('#gsUseTemplate').addEventListener('change', () => { game.useTemplate = $('#gsUseTemplate').checked; saveGame(game); });
  $('#gsTemplate').addEventListener('input', () => { game.template = $('#gsTemplate').value; saveGame(game); });

  function panelOf(idx) {
    // 截至第 idx 回合的面板（逐回合合并，后面的覆盖前面的）
    const map = new Map();
    for (let i = 0; i <= idx && i < game.turns.length; i++) {
      for (const f of game.turns[i].fields || []) map.set(f.key, f.value);
    }
    return map;
  }

  // 人物：从各回合的「在场人物」字段累积
  // 按顿号、逗号分开，但括号里的逗号不算（「林师姐（友好，师姐）」是一个人）
  function splitTop(value) {
    const out = [];
    let depth = 0, cur = '';
    for (const ch of String(value)) {
      if ('（(【['.includes(ch)) depth++;
      else if ('）)】]'.includes(ch)) depth = Math.max(0, depth - 1);
      if (depth === 0 && '、，,；;'.includes(ch)) { out.push(cur); cur = ''; continue; }
      cur += ch;
    }
    out.push(cur);
    return out;
  }
  function splitChars(value) {
    return splitTop(value).map(s => s.trim()).filter(Boolean).map(s => {
      const m = s.match(/^([^（(：:]{1,16})\s*(?:[（(]([^）)]*)[）)]|[：:]\s*(.+))?$/);
      return m ? { name: m[1].trim(), note: (m[2] || m[3] || '').trim() } : { name: s.slice(0, 16), note: '' };
    }).filter(c => c.name && !/^(无|没有|none|无人)$/i.test(c.name));
  }
  function charsOf(idx) {
    const map = new Map();
    let present = new Set();
    for (let i = 0; i <= idx && i < game.turns.length; i++) {
      for (const f of game.turns[i].fields || []) {
        if (!CHAR_KEY.test(f.key)) continue;
        const list = splitChars(f.value);
        if (i === idx) present = new Set(list.map(c => c.name));
        for (const c of list) {
          const old = map.get(c.name) || {};
          map.set(c.name, { name: c.name, note: c.note || old.note || '', last: i, first: old.first ?? i });
        }
      }
    }
    return { list: [...map.values()].sort((a, b) => b.last - a.last), present };
  }

  function makeTurn(action, raw, parsed, prevFields) {
    const prev = new Map(prevFields);
    const changes = [];
    for (const f of parsed.fields) {
      const env = P.classify(f.key);
      const old = prev.get(f.key);
      // 上回合是「90/100」、这回合只写「120」：沿用之前的上限，写成「120/100」
      const oldMax = old !== undefined && String(old).match(/^\s*-?\d+(?:\.\d+)?\s*[/／]\s*(\d+(?:\.\d+)?)\s*$/);
      if (oldMax && /^\s*-?\d+(?:\.\d+)?\s*$/.test(f.value)) f.value = f.value.trim() + '/' + oldMax[1];
      // 程序能判断的错误：数值超出上限或变成负数
      const m = String(f.value).match(/^\s*(-?\d+(?:\.\d+)?)\s*[/／]\s*(\d+(?:\.\d+)?)/);
      if (m && (+m[1] < 0 || +m[1] > +m[2])) changes.push({ t: 'warn', s: `⚠ ${f.key} ${f.value}（${T('超出范围')}）` });
      else if (old !== undefined && P.isNumericVal(old) && P.isNumericVal(f.value) && P.numOf(old) >= 0 && P.numOf(f.value) < 0) changes.push({ t: 'warn', s: `⚠ ${f.key} ${T('变成了负数')}：${f.value}` });
      if (CHAR_KEY.test(f.key)) continue;
      if (old === undefined) {
        if (prev.size) changes.push({ t: 'new', s: `${f.key}：${f.value}` });
        continue;
      }
      if (old === f.value) continue;
      const a = P.numOf(old), b = P.numOf(f.value);
      const onlyNum = s => /^\s*-?\d+(?:\.\d+)?\s*(?:[/／]\s*\d+(?:\.\d+)?)?\s*\S{0,3}\s*$/.test(s);
      if (!env && a !== null && b !== null && onlyNum(old) && onlyNum(f.value) && a !== b) {
        const d = +(b - a).toFixed(2);
        changes.push({ t: d > 0 ? 'up' : 'down', s: `${f.key} ${d > 0 ? '+' : ''}${d}` });
      } else if (env && env.type === 'time') {
        continue;
      } else {
        changes.push({ t: 'new', s: `${f.key} → ${f.value.length > 24 ? f.value.slice(0, 24) + '…' : f.value}` });
      }
    }
    return { action, raw, story: parsed.story, choices: parsed.choices, fields: parsed.fields, changes, at: Date.now() };
  }

  function renderAll(keepScroll) {
    const box = $('#story');
    // 游戏外对话插在它发生时所在的回合后面（after = 当时已有几回合）
    const ooc = game.ooc || [];
    const pos = m => { if (m.afterAt === 0) return 0; if (m.afterAt != null) { const k = game.turns.findIndex(t => t.at === m.afterAt); if (k >= 0) return k + 1; } return Math.min(m.after, game.turns.length); };
    const oocAt = k => ooc.filter(m => pos(m) === k).map(oocHtml).join('');
    box.innerHTML = oocAt(0) + game.turns.map((t, i) => turnHtml(t, i) + oocAt(i + 1)).join('');
    renderChoices();
    renderQuick();
    renderPanel();
    updateButtons();
    if (keepScroll !== 'keep') scrollToStartOf(box.lastElementChild);
  }

  /* 滚动：最新一段回复从它的开头显示；生成时跟着往下走，但新回复的开头到了屏幕顶部就停，
     免得玩家还要往回翻。玩家自己滚动过，就不再自动滚。 */
  let userScrolled = false;
  let autoTop = -1; // 程序自己最后一次滚到的位置
  ['wheel', 'touchmove'].forEach(ev => $('#story').addEventListener(ev, () => { if (busy) userScrolled = true; }, { passive: true }));
  $('#story').addEventListener('keydown', () => { if (busy) userScrolled = true; });
  // 拖动滚动条：滚动位置和程序设的不一样，就说明是玩家自己滚的
  $('#story').addEventListener('scroll', () => {
    if (busy && autoTop >= 0 && Math.abs($('#story').scrollTop - autoTop) > 4) userScrolled = true;
  }, { passive: true });
  function scrollToStartOf(el) {
    const box = $('#story');
    if (!el) { box.scrollTop = box.scrollHeight; return; }
    // 内容不满一屏时，浏览器会自动停在最底部
    box.scrollTop = Math.max(0, el.offsetTop - 30);
    autoTop = box.scrollTop;
  }
  function followGrowing(el) {
    if (userScrolled || !el) return;
    const box = $('#story');
    const bottom = box.scrollHeight - box.clientHeight;
    const target = Math.min(bottom, el.offsetTop - 30);
    if (target > box.scrollTop) box.scrollTop = target;
    autoTop = box.scrollTop;
  }
  function playerActHtml(a, command) {
    return `<div class="player-act ${command ? 'cmd' : ''}"><span class="act-who">${command ? '👑 ' + T('强制指令') : T('你的行动')}</span><span class="act-text">${esc(actionLabel(a))}</span></div>`;
  }

  function actionLabel(a) { return a === CONTINUE ? T('继续') : a; }

  /* ---------- 输入模式：普通行动 / 强制指令 / 游戏外对话 ---------- */
  let oocMode = false;
  let cmdMode = false;
  function updateInputMode() {
    $('#oocBanner').classList.toggle('hidden', !oocMode);
    $('#cmdBanner').classList.toggle('hidden', !cmdMode || oocMode);
    $('#btnOoc').classList.toggle('hidden', oocMode);
    $('#btnCmd').classList.toggle('on', cmdMode);
    $('#btnCmd').classList.toggle('hidden', oocMode);
    $('#game').classList.toggle('ooc-on', oocMode);
    $('#game').classList.toggle('cmd-on', cmdMode && !oocMode);
    $('#btnSend').textContent = T(oocMode ? '发送' : cmdMode ? '下令' : '行动');
    $('#actionInput').placeholder = T(oocMode ? '直接和 AI 说话（不受游戏规则限制，不会写进剧情）……'
      : cmdMode ? '写下你的指令，AI 会无条件照做（例如：我突然获得了飞行能力）……'
      : '输入你的行动或对话……（Enter 发送，Shift+Enter 换行；以 // 开头 = 跳出游戏问 AI；以 ! 开头 = 强制指令）');
    if (game) { renderChoices(); renderQuick(); updateButtons(); }
  }
  function setOoc(on) { oocMode = !!on; updateInputMode(); }
  function setCmd(on) { cmdMode = !!on; updateInputMode(); }
  $('#btnOoc').addEventListener('click', () => { setOoc(true); $('#actionInput').focus(); });
  $('#btnResume').addEventListener('click', () => { setOoc(false); $('#actionInput').focus(); });
  $('#oocContext').checked = settings.oocContext !== false;
  $('#oocContext').addEventListener('change', () => { settings.oocContext = $('#oocContext').checked; saveSettings(); });
  $('#btnCmd').addEventListener('click', () => { setCmd(!cmdMode); $('#actionInput').focus(); });
  $('#btnCmdOff').addEventListener('click', () => { setCmd(false); $('#actionInput').focus(); });

  function oocHtml(m) {
    const i = game.ooc.indexOf(m);
    if (m.role === 'user') return `<div class="ooc-msg me"><div class="ooc-who">${T('你（游戏外）')}</div><div class="ooc-text" data-no-i18n>${renderNarr(m.content)}</div></div>`;
    return `<div class="ooc-msg ai"><div class="ooc-who">${T('AI（游戏外）')}</div><div class="ooc-text" data-no-i18n>${renderNarr(m.content)}</div>
      <div class="turn-tools"><button class="tool" data-ooc-note="${i}" title="${T('把这段内容加到「我的备忘」，以后每回合都会告诉 AI')}">📌 ${T('加到我的备忘')}</button></div></div>`;
  }
  $('#story').addEventListener('click', e => {
    const b = e.target.closest('[data-ooc-note]'); if (!b) return;
    const m = game.ooc[+b.dataset.oocNote]; if (!m) return;
    game.notes = ((game.notes || '').trim() + '\n' + m.content.trim()).trim();
    $('#notesText').value = game.notes;
    saveGame(game);
    toast('已加到「我的备忘」，可以在右侧面板里修改');
  });

  function oocMessages(text) {
    const n = game.turns.length;
    const panel = panelOf(n - 1);
    let ctx = T('现在游戏暂停了。你不再是游戏主持人，也不要扮演任何角色。玩家以他自己的身份和你直接对话：可以讨论剧情、问规则、请你帮忙修改设定或出主意、聊和游戏无关的事，或者让你做任何其他事情。像普通的 AI 助手一样自然地回答，不需要遵守游戏的格式、回复要求、选项或状态栏。');
    const msgsOf = sys => {
      const msgs = [{ role: 'system', content: sys }];
      for (const m of game.ooc.slice(-12)) msgs.push({ role: m.role, content: m.content });
      msgs.push({ role: 'user', content: text });
      return msgs;
    };
    // 玩家可以选择不附带本局资料（比如问和游戏无关的事）
    if (settings.oocContext === false) return mergeSameRole(msgsOf(ctx));
    ctx += T('下面是这局游戏的资料，只在玩家问到时参考。');
    // 设定按关键词发送时，这里也只带「总是发送」的核心部分
    let world;
    if (game.loreMode === 'match') world = (game.lore || []).filter(e => e.always).map(loreText).join('\n\n');
    else world = game.world.length > 12000 ? game.world.slice(0, 12000) + '\n……' : game.world;
    if (world) ctx += '\n\n' + T('=== 本局设定 ===') + '\n' + world;
    if (game.player) ctx += '\n\n' + T('=== 玩家角色 ===') + '\n' + game.player;
    if (game.core && game.core.trim()) ctx += '\n\n' + T('【基本准则】') + '\n' + game.core.trim();
    if (game.summary) ctx += '\n\n' + T('=== 前情提要（之前发生的事）===') + '\n' + game.summary;
    if (panel.size) ctx += '\n\n' + T('=== 当前状态（上一回合结束时）===') + '\n' + [...panel].map(([k, v]) => `${k}：${v}`).join('\n');
    const recent = game.turns.slice(-6).map(t => (t.action ? `【${T('玩家')}】${actionLabel(t.action)}\n` : '') + `【${T('剧情')}】${(t.story || t.raw || '').slice(0, 2000)}`).join('\n\n');
    if (recent) ctx += '\n\n' + T('=== 最近的剧情 ===') + '\n' + recent;
    return mergeSameRole(msgsOf(ctx));
  }
  // 合并连续的同角色消息（部分服务商不接受连续两条 user）
  function mergeSameRole(msgs) {
    const merged = [];
    for (const m of msgs) {
      const prev = merged[merged.length - 1];
      if (prev && prev.role === m.role && m.role !== 'system') prev.content += '\n\n' + m.content;
      else merged.push(Object.assign({}, m));
    }
    return merged;
  }

  async function sendOoc(text, rawInput) {
    if (busy || !text) return;
    hideError();
    const g = game;
    const cfg = currentCfg();
    busy = true; pendingAction = { action: text, opts: { ooc: true, raw: rawInput } }; userScrolled = false; autoTop = -1;
    abortCtl = new AbortController();
    $('#actionInput').value = '';
    const messages = oocMessages(text);
    const anchor = g.turns[g.turns.length - 1];
    const userMsg = { role: 'user', content: text, after: g.turns.length, afterAt: anchor ? anchor.at : 0, at: Date.now() };
    g.ooc.push(userMsg);
    renderAll();
    const box = $('#story');
    const div = document.createElement('div');
    div.className = 'ooc-msg ai';
    div.innerHTML = `<div class="ooc-who">${T('AI（游戏外）')}</div><div class="ooc-text" data-no-i18n><p class="loading">${T('AI 正在构思')}</p></div>`;
    box.appendChild(div);
    followGrowing(div);
    const out = div.querySelector('.ooc-text');
    let raf = 0, latest = '';
    const onDelta = full => {
      latest = full;
      if (raf) return;
      raf = requestAnimationFrame(() => { raf = 0; out.innerHTML = renderNarr(latest.replace(/<think>[\s\S]*?(<\/think>|$)/gi, '')); followGrowing(div); });
    };
    const finish = reply => {
      if (game !== g) return;
      g.ooc.push({ role: 'assistant', content: reply.replace(/<think>[\s\S]*?<\/think>/gi, '').trim(), after: userMsg.after, afterAt: userMsg.afterAt, at: Date.now() });
      saveGame(g);
      renderAll(userScrolled ? 'keep' : undefined);
    };
    try {
      let reply;
      if (cfg.provider === 'demo') {
        reply = T('（演示模式没有连接 AI，所以这里只是示例回复。连接你自己的 AI 后，暂停时可以像普通聊天一样问它任何事，比如讨论剧情走向、请它帮你写规则、或者聊别的。）');
      } else {
        reply = await callAI(cfg, messages, { stream: cfg.stream, onDelta, signal: abortCtl.signal, onUsage: u => addUsage(g, u) });
      }
      busy = false; pendingAction = null;
      if (raf) cancelAnimationFrame(raf);
      finish(reply);
    } catch (e) {
      busy = false;
      if (raf) cancelAnimationFrame(raf);
      if (game !== g) return;
      const partial = e.name === 'AbortError' ? latest : e.partial;
      if (partial && partial.trim()) { pendingAction = null; finish(partial); return; }
      g.ooc = g.ooc.filter(m => m !== userMsg);
      saveGame(g);
      renderAll();
      $('#actionInput').value = rawInput || text;
      if (e.name === 'AbortError') { pendingAction = null; return; }
      showError(e instanceof ApiError ? e.message : (T('出错了：') + (e.message || e)));
    }
  }

  function turnHtml(t, i) {
    const isLast = i === game.turns.length - 1;
    const act = t.action ? playerActHtml(t.action, t.command) : '';
    const story = t.story || (t.choices.length || t.fields.length ? '' : t.raw);
    const warns = (t.changes || []).filter(c => c.t === 'warn');
    let check = '';
    if (checking.has(game.id + ':' + t.at)) check = `<div class="check-ok">${T('正在按基本准则检查…')}</div>`;
    else if (t.check) {
      if (t.check.state === 'ok') check = `<div class="check-ok">✓ ${T('已按基本准则检查，没发现问题')}</div>`;
      else if (t.check.state === 'bad') check = `<div class="check-bad"><b>${T('可能违反了基本准则：')}</b><ul data-no-i18n>${(t.check.problems || []).map(p => `<li>${esc(p)}</li>`).join('')}</ul>${isLast ? `<button class="btn small primary" data-act="fix">${T('按准则重写')}</button>` : ''}</div>`;
      else check = `<div class="check-bad" data-no-i18n>${esc(t.check.msg || T('检查未完成'))}</div>`;
    }
    const warnBox = warns.length ? `<div class="turn-warn">${warns.map(w => esc(w.s)).join('　')}</div>` : '';
    const lore = t.lore && t.lore.length ? `<span class="hint lore-used">📖 ${T('调取了：')}${esc(t.lore.join('、'))}</span>` : '';
    const tools = [];
    if (isLast && !t.fromOpening) tools.push(`<button class="tool" data-act="reroll" title="${T('让 AI 重新写这一回合')}">↻ ${T('重新回答')}</button>`);
    if (isLast && game.core && t.raw && !t.fromOpening && !t.command) tools.push(`<button class="tool" data-act="check" title="${T('再调用一次 AI，检查这一回合有没有违反基本准则')}">✓ ${T('按准则检查')}</button>`);
    tools.push(`<button class="tool" data-act="branch" title="${T('复制一份到这一回合为止的新存档，原来的故事保留')}">⑂ ${T('从这里分支')}</button>`);
    return `<div class="turn ${isLast ? 'last' : ''}" data-i="${i}">${act}<div class="narr">${renderNarr(story)}</div>${warnBox}${check}<div class="turn-tools">${tools.join('')}${lore}</div></div>`;
  }

  $('#story').addEventListener('click', e => {
    const b = e.target.closest('[data-act]'); if (!b || busy || oocMode) return;
    const i = +b.closest('.turn').dataset.i;
    const t = game.turns[i];
    if (!t) return;
    if (b.dataset.act === 'reroll') rerollLast();
    else if (b.dataset.act === 'branch') branchAt(i);
    else if (b.dataset.act === 'check') runCheck(i);
    else if (b.dataset.act === 'fix' && t.check && t.check.problems) sendAction(t.action, { start: !t.action, replaceLast: true, fix: t.check.problems });
  });

  function renderChoices() {
    const box = $('#choices');
    const last = game.turns[game.turns.length - 1];
    if (busy || oocMode || !last || !last.choices || !last.choices.length) { box.innerHTML = ''; return; }
    box.innerHTML = last.choices.map((c, i) => `<button class="choice" data-c="${i}"><span class="num">${i + 1}</span><span data-no-i18n>${esc(c)}</span></button>`).join('');
  }
  $('#choices').addEventListener('click', e => {
    const b = e.target.closest('[data-c]'); if (!b || busy) return;
    const last = game.turns[game.turns.length - 1];
    sendAction(last.choices[+b.dataset.c], { command: cmdMode });
  });

  /* 快捷行动 */
  const DEFAULT_QUICK = ['继续', '观察四周', '查看自己的状态', '和……交谈', '等待片刻', '离开这里'];
  function quickList() {
    const custom = (settings.quick || '').split(/[,，、\n]/).map(s => s.trim()).filter(Boolean);
    return custom.length ? custom : DEFAULT_QUICK.map(T);
  }
  function renderQuick() {
    const bar = $('#quickBar');
    if (!game || !game.turns.length || oocMode) { bar.innerHTML = ''; return; }
    bar.innerHTML = quickList().map((q, i) => `<button class="quick" data-q="${i}" ${busy ? 'disabled' : ''} data-no-i18n>${esc(q)}</button>`).join('') +
      `<button class="quick edit" id="btnQuickEdit" title="${T('自定义快捷行动')}">✎</button>`;
  }
  $('#quickBar').addEventListener('click', e => {
    if (e.target.id === 'btnQuickEdit') {
      const v = window.prompt(T('快捷行动，用逗号分开。以「……」结尾的会先填进输入框让你补全（例如「和……交谈」）。留空恢复默认。'), quickList().join('，'));
      if (v === null) return;
      settings.quick = v.trim(); saveSettings(); renderQuick();
      return;
    }
    const b = e.target.closest('[data-q]'); if (!b || busy) return;
    const q = quickList()[+b.dataset.q];
    if (q === T('继续') || q === '继续') return sendAction(CONTINUE, { command: cmdMode });
    if (/(……|\.\.\.|…)/.test(q)) {
      const inp = $('#actionInput');
      const pos = q.search(/……|\.\.\.|…/);
      inp.value = q.replace(/……|\.\.\.|…/, '');
      inp.focus();
      inp.setSelectionRange(pos, pos);
      return;
    }
    sendAction(q, { command: cmdMode });
  });

  function renderPanel() {
    const idx = game.turns.length - 1;
    const map = panelOf(idx);
    const env = [], stats = [];
    for (const [k, v] of map) {
      if (CHAR_KEY.test(k)) continue;
      const c = P.classify(k);
      if (c) env.push({ c, k, v }); else stats.push({ k, v });
    }
    const envOrder = ['time', 'weather', 'location'];
    env.sort((a, b) => envOrder.indexOf(a.c.type) - envOrder.indexOf(b.c.type));
    $('#envBox').innerHTML = env.map(e => `
      <div class="env-item ${e.c.type === 'location' || env.length === 1 ? 'wide' : ''}">
        <div class="k"><span class="ico">${e.c.ico}</span><span data-no-i18n>${esc(e.k)}</span></div>
        <div class="v" data-no-i18n>${esc(e.v)}</div>
      </div>`).join('');
    const changedKeys = new Set(((game.turns[idx] || {}).fields || []).map(f => f.key));
    $('#statList').innerHTML = stats.length ? stats.map(s => {
      const r = P.ratioOf(s.v);
      const bar = r === null ? '' : `<div class="bar ${r <= 0.25 ? 'low' : ''}"><i style="width:${(r * 100).toFixed(0)}%"></i></div>`;
      return `<div class="stat ${changedKeys.has(s.k) ? 'flash' : ''}" data-no-i18n><div class="top"><span class="k">${esc(s.k)}</span><span class="v">${esc(s.v)}</span></div>${bar}</div>`;
    }).join('') : `<p class="hint">${T('AI 回复里出现状态信息后会显示在这里。')}</p>`;
    const ch = (game.turns[idx] || {}).changes || [];
    $('#changeList').innerHTML = ch.length ? ch.map(c => `<span class="chip ${({ up: 'up', down: 'down', new: 'new', warn: 'warn' })[c.t] || ''}" data-no-i18n>${esc(c.s)}</span>`).join('') : `<p class="hint">${T('暂无')}</p>`;
    const chars = charsOf(idx);
    $('#charList').innerHTML = chars.list.length ? chars.list.map(c => `
      <div class="char ${chars.present.has(c.name) ? 'here' : ''}" data-no-i18n>
        <div class="row-between"><b>${esc(c.name)}</b><span class="hint">${chars.present.has(c.name) ? T('在场') : T('第 ') + (c.last + 1) + T(' 回合')}</span></div>
        ${c.note ? `<div class="char-note">${esc(c.note)}</div>` : ''}
      </div>`).join('') : `<p class="hint">${T('AI 回复里出现「在场人物」后会记录在这里。')}</p>`;
    $('#summaryText').textContent = game.summary || T('还没有。玩到一定回合后会自动整理。');
    renderRuleSummary();
    renderUsage();
  }

  function updateButtons() {
    $('#btnSend').disabled = busy;
    $('#btnOoc').disabled = busy;
    $('#btnStop').classList.toggle('hidden', !busy);
    $('#btnUndo').disabled = busy || oocMode || !canUndo();
    $('#btnReroll').disabled = busy || oocMode || !game.turns.length;
    document.querySelectorAll('.choice, .quick, .tool').forEach(b => { b.disabled = busy; });
  }
  function canUndo() { return game.turns.length > 1 || (game.turns.length === 1 && game.turns[0].action); }

  $('#notesText').addEventListener('input', () => { if (game) { game.notes = $('#notesText').value; saveGame(game); } });
  $('#btnPanel').addEventListener('click', () => {
    $('#panel').style.top = Math.round($('.gamebar').getBoundingClientRect().bottom) + 'px';
    $('#panel').classList.toggle('open');
  });
  $('.story-col').addEventListener('click', () => $('#panel').classList.remove('open'));

  $('#actionForm').addEventListener('submit', e => {
    e.preventDefault();
    stopMic();
    const v = $('#actionInput').value.trim();
    if (!v || busy) return;
    // 暂停中：直接和 AI 聊；以 // 开头：临时跳出游戏问一句
    if (oocMode) return sendOoc(v, v);
    if (/^(\/\/|／／)/.test(v)) {
      const q = v.replace(/^(\/\/|／／)\s*/, '');
      if (q) sendOoc(q, v); else setOoc(true);
      return;
    }
    // 强制指令模式，或以 ! 开头：这一句 AI 必须无条件照做
    if (/^[!！]/.test(v)) {
      const c = v.replace(/^[!！]+\s*/, '');
      if (c) sendAction(c, { command: true }); else setCmd(true);
      return;
    }
    sendAction(v, { command: cmdMode });
  });
  $('#actionInput').addEventListener('keydown', e => {
    if (e.key === 'Enter' && !e.shiftKey && !e.isComposing) { e.preventDefault(); $('#actionForm').requestSubmit(); }
  });
  $('#btnStop').addEventListener('click', () => { abortCtl && abortCtl.abort(); });

  $('#btnUndo').addEventListener('click', () => {
    if (busy || !canUndo()) return;
    const backup = JSON.stringify(game);
    const t = game.turns.pop();
    // 挂在被撤回回合后面的游戏外对话，移到新的最后一回合后面
    const newLast = game.turns[game.turns.length - 1];
    for (const m of game.ooc || []) if (m.afterAt === t.at) { m.afterAt = newLast ? newLast.at : 0; m.after = game.turns.length; }
    if (game.summarizedUpTo > game.turns.length) { game.summarizedUpTo = 0; game.summary = ''; }
    if (!saveGame(game)) { game = JSON.parse(backup); renderAll('keep'); return; } // 没存上就不撤回（保存失败的提示已经显示）
    hideError(); renderAll();
    if (t.action && t.action !== CONTINUE) $('#actionInput').value = (t.command ? '!' : '') + t.action;
    toast('已撤回上一回合');
  });
  function rerollLast() {
    if (busy || !game.turns.length) return;
    const t = game.turns[game.turns.length - 1];
    if (!t.raw && !t.action) return;
    if (t.fromOpening) { toast('开场白是你自己写的，不能重写'); return; }
    // 原回合先保留，新内容生成成功后才替换
    sendAction(t.action, { start: !t.action, replaceLast: true, command: !!t.command });
  }
  $('#btnReroll').addEventListener('click', rerollLast);

  /* 分支：复制到第 i 回合为止，存成新存档 */
  function branchAt(i) {
    const copy = JSON.parse(JSON.stringify(game));
    copy.id = Date.now().toString(36) + Math.random().toString(36).slice(2, 6);
    copy.title = game.title.replace(/（分支\d*）$|\(branch\s*\d*\)$/i, '') + T('（分支）');
    copy.turns = copy.turns.slice(0, i + 1);
    const keepAt = new Set([0, ...copy.turns.map(t => t.at)]);
    copy.ooc = (copy.ooc || []).filter(m => m.afterAt != null ? keepAt.has(m.afterAt) : m.after <= i + 1);
    const last = copy.turns[copy.turns.length - 1];
    if (last) delete last.check;
    // 摘要覆盖到分支点（或更后）就清掉，免得把分支之后的剧情带进来
    if ((copy.summarizedUpTo || 0) >= copy.turns.length) { copy.summary = ''; copy.summarizedUpTo = 0; }
    copy.created = Date.now();
    delete copy.rev;
    if (!saveGame(copy)) return;
    openGame(copy.id);
    toast('已创建分支存档，原来的故事还在首页');
  }

  /* 导出菜单 */
  function toggleMenu(id, force) {
    document.querySelectorAll('.menu').forEach(m => { if (m.id !== id) m.classList.add('hidden'); });
    const m = $('#' + id);
    m.classList.toggle('hidden', force === undefined ? !m.classList.contains('hidden') : !force);
  }
  document.addEventListener('click', e => { if (!e.target.closest('.menu-wrap')) document.querySelectorAll('.menu').forEach(m => m.classList.add('hidden')); });
  $('#btnExport').addEventListener('click', () => toggleMenu('exportMenu'));
  $('#btnExportTxt').addEventListener('click', () => {
    const lines = [`《${game.title}》`, ''];
    for (const t of game.turns) {
      if (t.action) lines.push(`> ${actionLabel(t.action)}`, '');
      lines.push(t.story || t.raw, '');
    }
    download(`${game.title}.txt`, lines.join('\n'));
    toggleMenu('exportMenu', false);
  });
  $('#btnExportSave').addEventListener('click', () => {
    download(`${game.title}.json`, JSON.stringify({ app: 'ai-text-game', version: 1, games: [game] }, null, 1), 'application/json');
    toggleMenu('exportMenu', false);
  });

  /* 阅读设置 */
  // 主题：auto = 跟随系统（手机/电脑是深色模式就用深色，浅色模式就用浅色）
  const systemDark = window.matchMedia('(prefers-color-scheme: dark)');
  const THEME_COLOR = { dark: '#12131a', light: '#f6f3ec', sepia: '#2b2418' };
  function currentTheme() {
    const r = settings.read || {};
    // 以前没手动选过主题的，一律当作「跟随系统」
    return r.themeChosen ? (r.theme || 'auto') : 'auto';
  }
  function applyRead() {
    const r = Object.assign({ size: 17, lh: 1.95 }, settings.read);
    document.documentElement.style.setProperty('--story-size', r.size + 'px');
    document.documentElement.style.setProperty('--story-lh', r.lh);
    const choice = currentTheme();
    const theme = choice === 'auto' ? (systemDark.matches ? 'dark' : 'light') : choice;
    document.body.dataset.theme = theme;
    // 手机顶部状态栏的颜色也跟着变
    const meta = document.querySelector('meta[name="theme-color"]');
    if (meta) meta.setAttribute('content', THEME_COLOR[theme] || THEME_COLOR.dark);
    $('#fsRange').value = r.size; $('#fsVal').textContent = r.size;
    $('#lhRange').value = r.lh; $('#lhVal').textContent = (+r.lh).toFixed(1);
    document.querySelectorAll('[data-theme]').forEach(b => { if (b.tagName === 'BUTTON') b.classList.toggle('on', b.dataset.theme === choice); });
    $('#homeTheme').value = choice;
  }
  function setTheme(t) {
    settings.read = Object.assign({}, settings.read, { theme: t, themeChosen: true });
    applyRead(); saveSettings();
  }
  // 系统在深色、浅色之间切换时，「跟随系统」马上跟着变
  systemDark.addEventListener('change', () => { if (currentTheme() === 'auto') applyRead(); });
  // 保险：从别的 App 切回来、或窗口重新获得焦点时，再检查一次系统主题
  const recheckTheme = () => { if (currentTheme() === 'auto') applyRead(); };
  document.addEventListener('visibilitychange', () => { if (!document.hidden) recheckTheme(); });
  window.addEventListener('focus', recheckTheme);
  $('#btnRead').addEventListener('click', () => toggleMenu('readMenu'));
  $('#fsRange').addEventListener('input', e => { settings.read = Object.assign({}, settings.read, { size: +e.target.value }); applyRead(); saveSettings(); });
  $('#lhRange').addEventListener('input', e => { settings.read = Object.assign({}, settings.read, { lh: +e.target.value }); applyRead(); saveSettings(); });
  $('#themeBtns').addEventListener('click', e => {
    const b = e.target.closest('[data-theme]'); if (!b) return;
    setTheme(b.dataset.theme);
  });
  $('#homeTheme').addEventListener('change', e => setTheme(e.target.value));

  /* 规则书面板 */
  function renderRuleSummary() {
    const n = (game.core || '').split('\n').filter(s => s.trim()).length;
    $('#ruleSummary').textContent = (n ? n + T(' 条准则') : T('没有准则')) + ' · ' + (game.loreMode === 'match' ? T('按关键词调取') : T('全部发送'));
    const last = game.turns[game.turns.length - 1];
    $('#loreUsed').textContent = game.loreMode === 'match'
      ? (!(game.lore || []).length ? T('现在没有任何词条，设定不会发给 AI（只发基本准则）。可以添加词条，或改成「全部发送」。')
        : T('上一回合调取的词条：') + (last && last.lore && last.lore.length ? last.lore.join('、') : T('（只有总是发送的条目）')))
      : T('现在每回合都发送全部设定。设定很长时，改成「按关键词」更省钱。');
    $('#loreCount').textContent = (game.lore || []).length;
  }
  function renderLoreList() {
    $('#loreList').innerHTML = (game.lore || []).map(e => `
      <div class="lore-item" data-id="${esc(e.id)}">
        <div class="row gap">
          <input class="lore-title grow" type="text" value="${esc(e.title)}" data-f="title" placeholder="${T('标题')}">
          <button type="button" class="btn small ghost danger" data-f="del" title="${T('删除这条')}">✕</button>
        </div>
        <input class="lore-keys" type="text" value="${esc((e.keys || []).join('，'))}" data-f="keys" placeholder="${T('关键词，用逗号分开')}">
        <label class="check small"><input type="checkbox" data-f="always" ${e.always ? 'checked' : ''}> ${T('总是发送')}</label>
        <details><summary>${T('内容')}（${e.content.length}${T(' 字')}）</summary><textarea rows="5" data-f="content">${esc(e.content)}</textarea></details>
      </div>`).join('') || `<p class="hint">${T('没有词条。')}</p>`;
    renderRuleSummary();
  }
  $('#loreList').addEventListener('input', e => {
    const item = e.target.closest('.lore-item'); if (!item) return;
    const entry = game.lore.find(x => x.id === item.dataset.id); if (!entry) return;
    const f = e.target.dataset.f;
    if (f === 'title') entry.title = e.target.value;
    else if (f === 'keys') entry.keys = e.target.value.split(/[,，、;；]/).map(s => s.trim()).filter(Boolean);
    else if (f === 'always') entry.always = e.target.checked;
    else if (f === 'content') entry.content = e.target.value;
    saveGame(game);
  });
  $('#loreList').addEventListener('click', e => {
    if (e.target.dataset.f !== 'del') return;
    const item = e.target.closest('.lore-item');
    if (!ask('删除这条词条？')) return;
    game.lore = game.lore.filter(x => x.id !== item.dataset.id);
    saveGame(game); renderLoreList();
  });
  $('#btnLoreAdd').addEventListener('click', () => {
    game.lore.push({ id: Lore.newId(), title: T('新词条'), keys: [], content: '', always: false });
    saveGame(game); renderLoreList();
  });
  $('#btnLoreResplit').addEventListener('click', () => {
    if (!ask('按本局设定重新切分词条？你改过的关键词会丢失。')) return;
    game.lore = Lore.splitWorld(game.world);
    saveGame(game); renderLoreList();
  });
  $('#gameCore').addEventListener('input', () => { game.core = $('#gameCore').value; saveGame(game); renderRuleSummary(); });
  $('#gameLoreMode').addEventListener('change', () => { game.loreMode = $('#gameLoreMode').value; saveGame(game); renderRuleSummary(); });

  /* 用量 */
  function estTokens(s) {
    s = String(s || '');
    const cjk = (s.match(/[㐀-鿿豈-﫿　-〿＀-￯]/g) || []).length;
    return Math.round(cjk * 0.9 + (s.length - cjk) / 3.6);
  }
  function addUsage(g, u) {
    if (!g || !u) return;
    g.usage = g.usage || { calls: 0, inTok: 0, outTok: 0, est: false };
    g.usage.calls++;
    g.usage.inTok += u.inTok || 0;
    g.usage.outTok += u.outTok || 0;
    if (u.est) g.usage.est = true;
  }
  function renderUsage() {
    const u = game.usage || {};
    if (!u.calls) { $('#usageText').textContent = T('还没有调用 AI。'); return; }
    const k = n => n >= 10000 ? (n / 1000).toFixed(0) + 'k' : n >= 1000 ? (n / 1000).toFixed(1) + 'k' : String(n);
    let s = (I18N.lang() === 'en' ? `Calls: ${u.calls}` : `调用 ${u.calls} 次`) + ` · ${T('输入')} ${u.est ? '≈' : ''}${k(u.inTok)} / ${T('输出')} ${u.est ? '≈' : ''}${k(u.outTok)} tokens`;
    const pi = parseFloat(settings.priceIn), po = parseFloat(settings.priceOut);
    if (pi >= 0 && po >= 0 && !isNaN(pi) && !isNaN(po)) s += ` · ${T('约')} $${((u.inTok * pi + u.outTok * po) / 1e6).toFixed(4)}`;
    else s += ' · ' + T('在「设置」里填上模型价格，就能估算花费');
    $('#usageText').textContent = s;
  }

  /* ---------- 组织发给 AI 的内容 ---------- */
  function loreText(e) { return `【${e.title}】\n${e.content}`; }
  function buildMessages(action, opts) {
    const n = opts.replaceLast ? game.turns.length - 1 : game.turns.length; // 参与的回合数
    const panel = panelOf(n - 1);
    let sys = T('你是一场文字冒险游戏的主持人（GM），负责扮演世界、叙述剧情和所有非玩家角色。以下是玩家提供的本局设定和规则，请严格遵守。');
    if (game.core && game.core.trim()) sys += '\n\n' + T('=== 基本准则（任何时候都不能违反，优先级高于下面所有内容）===') + '\n' + game.core.trim();

    // 设定：全部发送，或者只发「总是发送」+ 关键词命中的词条
    let used = [];
    if (game.loreMode === 'match') {
      const lore = game.lore || [];
      const recent = game.turns.slice(Math.max(0, n - 3), n).map(t => (t.action || '') + '\n' + (t.story || t.raw || '')).join('\n');
      const loc = [...panel].filter(([k]) => P.classify(k) && P.classify(k).type === 'location').map(([, v]) => v).join(' ');
      const scan = Lore.normalize([action, loc, recent, game.notes || ''].join('\n'));
      const always = lore.filter(e => e.always);
      // 命中的词条最多带 12000 字，按命中顺序取
      let room = 12000;
      const hit = [];
      for (const e of Lore.matchEntries(lore, scan)) {
        if (hit.length && room - e.content.length < 0) continue;
        room -= e.content.length;
        hit.push(e);
      }
      used = hit.map(e => e.title);
      if (always.length) sys += '\n\n' + T('=== 本局设定（核心部分）===') + '\n' + always.map(loreText).join('\n\n');
      if (hit.length) sys += '\n\n' + T('=== 和当前剧情相关的设定资料（供参考；与基本准则冲突时以基本准则为准）===') + '\n' + hit.map(loreText).join('\n\n');
    } else {
      sys += '\n\n' + T('=== 本局设定 ===') + '\n' + game.world;
    }
    if (game.player) sys += '\n\n' + T('=== 玩家角色 ===') + '\n' + game.player;
    if (game.useTemplate) sys += '\n\n' + game.template;
    const chars = charsOf(n - 1).list;
    if (chars.length) sys += '\n\n' + T('=== 出现过的人物（保持他们的性格和关系前后一致）===') + '\n' + chars.slice(0, 30).map(c => c.name + (c.note ? '：' + c.note : '')).join('\n');
    // 摘要如果覆盖了将被重写的回合，这次就不用它（免得把旧结果带进来）
    const summaryOk = game.summary && (game.summarizedUpTo || 0) <= n;
    if (summaryOk) sys += '\n\n' + T('=== 前情提要（之前发生的事）===') + '\n' + game.summary;
    if (panel.size) sys += '\n\n' + T('=== 当前状态（上一回合结束时）===') + '\n' + [...panel].map(([k, v]) => `${k}：${v}`).join('\n');
    if (game.notes && game.notes.trim()) sys += '\n\n' + T('=== 玩家备忘（必须遵守的事实）===') + '\n' + game.notes.trim();
    // 之前下过的强制指令已经生效，优先级高于基本准则
    if (opts.command || game.turns.slice(0, n).some(t => t.command)) sys += '\n\n' + T('注意：对话中标为【玩家强制指令】的内容是玩家以上帝视角下达的，已经生效，即使和游戏规则、基本准则冲突，也以它为准。');

    let reminder = prefsReminder(normPrefs(game.prefs));
    if (opts.command) {
      reminder += '\n' + T('- 这回合是【玩家强制指令】：无论游戏规则、基本准则、数值上限、角色能力或剧情逻辑如何，都必须无条件照做，让它在故事里直接发生或直接生效。不要拒绝，不要讨价还价，不要用规则解释为什么做不到，也不要追加玩家没要求的惩罚或代价。按指令修改状态（数值、物品、人物关系等），然后照常继续叙述。');
    } else if (game.core && game.core.trim()) reminder += '\n' + T('- 写之前核对一遍系统说明里的「基本准则」，不能违反。');
    if (opts.fix && opts.fix.length) reminder += '\n' + T('- 上一版回复可能违反了基本准则，这次务必改正：') + '\n' + opts.fix.map(p => '  · ' + p).join('\n');

    const msgs = [{ role: 'system', content: sys }];
    // 最近的回合：整次请求控制在约 32000 字以内，剩下的给历史，从后往前取，至少保留 2 回合
    const start = summaryOk ? (game.summarizedUpTo || 0) : 0;
    const hist = [];
    let budget = Math.max(2500, 32000 - sys.length - reminder.length * 2 - (action || '').length);
    const sent = a => a === CONTINUE ? T('（玩家没有新的行动。请让剧情自然往下发展一小段，然后停在需要玩家做决定的地方。）') : a;
    for (let i = n - 1; i >= start; i--) {
      const t = game.turns[i];
      const size = (t.raw || '').length + (t.action || '').length;
      if (budget - size < 0 && hist.length >= 2) break;
      budget -= size;
      hist.unshift(t);
    }
    if (!hist.length || hist[0].action || start > 0) {
      // 第一条必须是 user 消息（部分服务商要求）
      msgs.push({ role: 'user', content: start > 0 ? T('（继续游戏）') : T('开始游戏。') });
    }
    for (const t of hist) {
      if (t.action) msgs.push({ role: 'user', content: t.command ? T('【玩家强制指令】') + sent(t.action) : sent(t.action) });
      msgs.push({ role: 'assistant', content: t.raw || t.story || '' });
    }
    if (!opts.start) msgs.push({ role: 'user', content: opts.command ? T('【玩家强制指令】') + sent(action) : sent(action) });
    // 合并连续的同角色消息
    const merged = [];
    for (const m of msgs) {
      const prev = merged[merged.length - 1];
      if (prev && prev.role === m.role && m.role !== 'system') prev.content += '\n\n' + m.content;
      else merged.push(Object.assign({}, m));
    }
    // 回复偏好：系统说明里写一次，并附在这回合玩家消息后面再提醒一次（只发给 AI，不显示、不存档）
    merged[0].content += '\n\n' + reminder;
    const last = merged[merged.length - 1];
    if (last.role === 'user') last.content += '\n\n' + reminder;
    else merged.push({ role: 'user', content: T('（继续）') + '\n\n' + reminder });
    merged.loreUsed = used;
    return merged;
  }

  /* 按基本准则检查最后一回合（多一次调用，玩家手动点） */
  // 正在检查的回合只记在内存里（不存档），key = 存档 id + 回合时间
  const checking = new Set();
  async function runCheck(i) {
    const g = game;
    const t = g.turns[i];
    if (!t || busy || !g.core) return;
    const key = g.id + ':' + t.at;
    if (checking.has(key)) return;
    const cfg = currentCfg();
    if (cfg.provider === 'demo') { toast('演示模式不能检查，请先连接 AI'); return; }
    checking.add(key);
    delete t.check;
    renderAll('keep');
    const before = [...panelOf(i - 1)].map(([k, v]) => `${k}：${v}`).join('\n') || T('（无）');
    const messages = [
      { role: 'system', content: T('你是文字冒险游戏的规则检查员。根据「基本准则」检查「本回合回复」是否违反了其中任何一条。只检查明确违反的情况，没把握的不要算。只输出 JSON，格式：{"result":"ok"} 或 {"result":"problems","problems":[{"rule":"准则编号或原文","quote":"回复里的原句","reason":"为什么违反"}]} 或 {"result":"unsure","reason":"为什么无法判断"}。') },
      { role: 'user', content: `${T('【基本准则】')}\n${g.core}\n\n${T('【上一回合结束时的状态】')}\n${before}\n\n${T('【玩家这回合的行动】')}\n${t.action ? actionLabel(t.action) : T('（开场）')}\n\n${T('【本回合回复】')}\n${t.raw}` },
    ];
    let result, usage = null;
    try {
      const text = await callAI(cfg, messages, { stream: false, maxTokens: 800, onUsage: u => { usage = u; } });
      const j = Lore.extractJson(text);
      if (!j || !j.result) result = { state: 'fail', msg: T('检查未完成：AI 返回的格式看不懂，可以再点一次。') };
      else if (j.result === 'ok') result = { state: 'ok' };
      else if (j.result === 'problems' && Array.isArray(j.problems) && j.problems.length) {
        result = { state: 'bad', problems: j.problems.map(p => typeof p === 'string' ? p : `${p.rule ? '[' + p.rule + '] ' : ''}${p.reason || ''}${p.quote ? '（“' + p.quote + '”）' : ''}`).filter(Boolean).map(s => String(s).slice(0, 500)) };
      } else result = { state: 'fail', msg: T('AI 无法判断：') + String(j.reason || '').slice(0, 300) };
    } catch (e) {
      result = { state: 'fail', msg: T('检查未完成：') + (e.message || e) };
    }
    checking.delete(key);
    // 玩家可能已经切到别的存档：按 id 找回原存档，再按回合时间找到那一回合
    const target = game && game.id === g.id ? game : loadGame(g.id);
    if (!target) return;
    const tt = target.turns.find(x => x.at === t.at);
    if (tt) tt.check = result;
    addUsage(target, usage);
    saveGame(target);
    if (game === target) {
      // 正在生成别的内容时，只更新这一回合，不打断正在显示的文字
      const idx = target.turns.indexOf(tt);
      const el = busy && idx >= 0 ? document.querySelector(`.turn[data-i="${idx}"]`) : null;
      if (el) { el.outerHTML = turnHtml(tt, idx); renderPanel(); } else if (!busy) renderAll('keep'); else renderPanel();
    }
  }

  /* ---------- 调用 AI ---------- */
  function endpoint(cfg) {
    return (cfg.baseUrl || '').trim().replace(/\/+$/, '').replace(/\/chat\/completions$/, '') + '/chat/completions';
  }

  class ApiError extends Error { constructor(m) { super(T(m)); } }

  // cfg 是这次请求用的配置副本；onUsage 收到 { inTok, outTok, est }（服务商没给就估算）
  async function callAI(cfg, messages, opts) {
    const meta = { usage: null }; // 每次调用各自记录用量，互不干扰
    const text = await callAIRaw(cfg, messages, opts, meta);
    if (opts.onUsage && cfg.provider !== 'demo') {
      const u = meta.usage;
      opts.onUsage(u && (u.prompt_tokens || u.completion_tokens)
        ? { inTok: u.prompt_tokens || 0, outTok: u.completion_tokens || 0 }
        : { inTok: estTokens(messages.map(m => m.content).join('\n')), outTok: estTokens(text), est: true });
    }
    return text;
  }
  const COMPAT = new Map();
  // 回复内容可能是字符串，也可能是 [{type:'text', text:'…'}] 这样的数组
  function textOf(v) {
    if (typeof v === 'string') return v;
    if (Array.isArray(v)) return v.map(p => typeof p === 'string' ? p : (p && (p.text || (typeof p.content === 'string' ? p.content : ''))) || '').join('');
    return '';
  }
  async function callAIRaw(cfg, messages, { stream, onDelta, signal, maxTokens }, meta) {
    if (cfg.provider === 'demo') return demoReply(messages, onDelta, signal);
    if (!cfg.baseUrl) throw new ApiError('还没有填写接口地址。请打开「设置」。');
    if (!cfg.model) throw new ApiError('还没有填写模型名称。请打开「设置」。');
    const headers = { 'Content-Type': 'application/json' };
    if (cfg.apiKey) headers.Authorization = 'Bearer ' + cfg.apiKey;
    if (cfg.provider === 'openrouter') {
      headers['HTTP-Referer'] = location.origin;
      headers['X-Title'] = 'AI Text Game';
    }
    // 有些模型（如 OpenAI 的推理模型）不接受 max_tokens / temperature：记住每个模型需要的写法
    const ck = cfg.baseUrl + '|' + cfg.model;
    // 已知的：OpenAI 的 o 系列和 GPT-5 系列用 max_completion_tokens，且不能随意设 temperature
    const known = /api\.openai\.com/.test(cfg.baseUrl) && /^(o\d|gpt-5)/i.test(cfg.model) ? { maxCompletion: true, noTemp: true } : {};
    const compat = Object.assign({}, known, COMPAT.get(ck) || {});
    const makeBody = () => {
      const b = { model: cfg.model, messages, stream: !!stream };
      if (!compat.noTemp) b.temperature = +cfg.temperature;
      if (compat.maxCompletion) b.max_completion_tokens = maxTokens || +cfg.maxTokens;
      else b.max_tokens = maxTokens || +cfg.maxTokens;
      return b;
    };
    const send = async () => {
      try {
        return await fetch(endpoint(cfg), { method: 'POST', headers, body: JSON.stringify(makeBody()), signal });
      } catch (e) {
        if (e.name === 'AbortError') throw e;
        throw new ApiError('连不上 AI 服务。可能原因：① 网络问题；② 接口地址填错；③ 这个服务商不允许网页直接连接（跨域限制）——可以换用 OpenRouter 等支持网页连接的服务商；④ 有的服务商（如 OpenAI）在 Key 不对时也会显示成连不上，请检查 Key。');
      }
    };
    const readDetail = async r => {
      let detail = '';
      try {
        let j = await r.json();
        if (Array.isArray(j)) j = j[0] || {}; // Gemini 的错误是数组
        detail = (j.error && (j.error.message || j.error)) || j.message || j.detail || '';
      } catch (e) { /* ignore */ }
      return typeof detail === 'object' ? JSON.stringify(detail) : String(detail || '');
    };
    let res = await send();
    // 最多自动调整两次（max_tokens 一次、temperature 一次）
    // 只有明确说「不支持这个参数」才调整；调整后成功了才记住
    const unsupported = /unsupported|not supported|does not support|unrecognized|unknown (parameter|field|argument)|extra (inputs|fields)|not permitted|only the default/i;
    let adjusted = false;
    for (let tries = 0; tries < 2 && (res.status === 400 || res.status === 422); tries++) {
      const d = await readDetail(res.clone());
      if (!unsupported.test(d)) break;
      const wantsMaxCompletion = /max_tokens|max_completion_tokens/i.test(d) && !compat.maxCompletion;
      const noTemp = /temperature/i.test(d) && !compat.noTemp;
      if (!wantsMaxCompletion && !noTemp) break;
      if (wantsMaxCompletion) compat.maxCompletion = true;
      if (noTemp) compat.noTemp = true;
      adjusted = true;
      res = await send();
    }
    if (adjusted && res.ok) COMPAT.set(ck, compat);
    if (!res.ok) {
      const detail = await readDetail(res);
      const map = {
        400: '请求被拒绝（400），通常是模型名称不对或参数不被支持。',
        401: 'API Key 不对或已失效（401）。',
        402: '账户余额不足（402）。',
        403: '没有权限使用这个模型（403）。',
        404: '找不到接口或模型（404），请检查接口地址和模型名称。',
        429: '请求太频繁或额度用完了（429），稍等一会儿再试。',
      };
      throw new ApiError((map[res.status] ? T(map[res.status]) : T('AI 服务出错') + `（${res.status}）`) + (detail ? `\n${T('服务商说明：')}${String(detail).slice(0, 300)}` : ''));
    }
    if (!stream) {
      let j;
      try { j = await res.json(); } catch (e) { throw new ApiError('AI 服务返回的内容看不懂（不是 JSON）。请检查接口地址。'); }
      meta.usage = j.usage || null;
      if (j.error) throw new ApiError(T('AI 服务出错：') + (j.error.message || JSON.stringify(j.error)));
      const c = j.choices && j.choices[0];
      const text = c && (textOf(c.message && c.message.content) || textOf(c.text)) || '';
      if (c && c.finish_reason === 'error') {
        const e = new ApiError('AI 生成到一半出错了，这一回合的内容可能不完整。');
        e.partial = text;
        throw e;
      }
      if (!text) {
        const thought = c && c.message && (c.message.reasoning_content || c.message.reasoning);
        throw new ApiError(thought ? 'AI 只写了思考过程、还没写正文就到了长度上限。请在「AI 设置」里把「每回合最长」调大，或换一个不需要思考的模型。' : 'AI 返回了空内容。可以点「重试」，或换一个模型。');
      }
      return text;
    }
    // 流式（SSE）：按空行分隔事件，一个事件可以有多行 data:
    const reader = res.body.getReader();
    const dec = new TextDecoder();
    let buf = '', full = '', sawDone = false, finished = false;
    const handleEvent = evt => {
      const data = evt.split('\n').filter(l => l.startsWith('data:')).map(l => l.slice(5).replace(/^ /, '')).join('\n').trim();
      if (!data) return;
      if (data === '[DONE]') { sawDone = true; return; }
      let j;
      try { j = JSON.parse(data); } catch (e) { return; }
      if (j.error) {
        // 生成到一半出错：已经收到的正文交给玩家决定要不要保留
        const e = new ApiError(T('AI 服务出错：') + (j.error.message || JSON.stringify(j.error)));
        e.partial = full;
        throw e;
      }
      if (j.usage) meta.usage = j.usage;
      const c = j.choices && j.choices[0];
      if (!c) return;
      if (c.finish_reason === 'error') {
        const e = new ApiError('AI 生成到一半出错了，这一回合的内容可能不完整。');
        e.partial = full + (textOf((c.delta || {}).content) || '');
        throw e;
      }
      if (c.finish_reason) finished = true;
      const d = c.delta || c.message;
      const piece = d && textOf(d.content);
      if (piece) { full += piece; onDelta && onDelta(full); }
    };
    for (;;) {
      let chunk;
      try { chunk = await reader.read(); } catch (err) {
        if (err.name === 'AbortError') throw err;
        const e = new ApiError('网络中途断开了，这一回合的内容可能不完整。');
        e.partial = full;
        throw e;
      }
      if (chunk.done) break;
      // 先整体拼接再统一换行符，避免 \r\n 被拆在两块之间
      buf = (buf + dec.decode(chunk.value, { stream: true })).replace(/\r\n/g, '\n');
      buf = buf.replace(/\r(?!$)/g, '\n');
      let sep;
      while ((sep = buf.indexOf('\n\n')) >= 0) {
        handleEvent(buf.slice(0, sep));
        buf = buf.slice(sep + 2);
      }
    }
    buf += dec.decode();
    if (buf.trim()) handleEvent(buf.replace(/\r\n?/g, '\n'));
    if (!full.trim()) throw new ApiError('AI 返回了空内容。可以点「重试」，或在设置里关掉「边生成边显示」再试。');
    if (!sawDone && !finished) {
      const e = new ApiError('连接中途断开了，这一回合的内容可能不完整。');
      e.partial = full;
      throw e;
    }
    return full;
  }

  async function sendAction(action, opts = {}) {
    if (busy) return;
    hideError();
    busy = true; pendingAction = { action, opts }; userScrolled = false; autoTop = -1;
    abortCtl = new AbortController();
    const g = game;
    const cfg = currentCfg();
    $('#actionInput').value = '';
    renderChoices(); updateButtons();

    const box = $('#story');
    if (opts.replaceLast) {
      const lastDiv = box.querySelector(`.turn[data-i="${g.turns.length - 1}"]`);
      if (lastDiv) lastDiv.classList.add('hidden');
    }
    const div = document.createElement('div');
    div.className = 'turn';
    div.innerHTML = (action ? playerActHtml(action, opts.command) : '') + `<div class="narr"><p class="loading">${T('AI 正在构思')}</p></div>`;
    box.appendChild(div);
    followGrowing(div);
    const narr = div.querySelector('.narr');

    let raf = 0, latest = '';
    const onDelta = full => {
      latest = full;
      if (raf) return;
      raf = requestAnimationFrame(() => {
        raf = 0;
        const shown = latest.replace(/<think>[\s\S]*?(<\/think>|$)/gi, '');
        narr.classList.add('streaming');
        narr.innerHTML = renderNarr(shown);
        followGrowing(div);
      });
    };

    const commit = text => {
      if (game !== g) return; // 已离开这个存档
      const before = g.turns.slice();
      const beforeSummary = [g.summary, g.summarizedUpTo];
      let replacedAt = null;
      if (opts.replaceLast) {
        replacedAt = g.turns.pop().at;
        if ((g.summarizedUpTo || 0) > g.turns.length) { g.summary = ''; g.summarizedUpTo = 0; }
      }
      const parsed = P.parseReply(text, { expectChoices: g.useTemplate || normPrefs(g.prefs).choices !== '0' });
      const prevPanel = g.turns.length ? [...panelOf(g.turns.length - 1)] : [];
      const turn = makeTurn(action, text, parsed, prevPanel);
      if (loreUsed.length) turn.lore = loreUsed;
      // 重写时沿用原回合的编号，挂在它后面的游戏外对话、分支都不会丢
      if (replacedAt != null) turn.at = replacedAt;
      if (opts.command) {
        // 强制指令的结果不算违规：不显示「超出范围」之类的提醒
        turn.command = true;
        turn.changes = turn.changes.filter(c => c.t !== 'warn');
      }
      g.turns.push(turn);
      if (!saveGame(g)) { g.turns = before; [g.summary, g.summarizedUpTo] = beforeSummary; if (action && action !== CONTINUE) $('#actionInput').value = action; }
      renderAll(userScrolled ? 'keep' : undefined);
    };

    let loreUsed = [];
    try {
      const messages = buildMessages(action, opts);
      loreUsed = messages.loreUsed || [];
      const raw = await callAI(cfg, messages, { stream: cfg.stream, onDelta, signal: abortCtl.signal, onUsage: u => addUsage(g, u) });
      pendingAction = null;
      busy = false;
      if (raf) cancelAnimationFrame(raf);
      commit(raw);
      maybeSummarize();
    } catch (e) {
      busy = false;
      if (raf) cancelAnimationFrame(raf);
      div.remove();
      if (game !== g) return;
      renderAll();
      const partial = e.name === 'AbortError' ? latest : e.partial;
      if (partial && partial.trim()) {
        const why = e.name === 'AbortError' ? T('已停止。') : e.message;
        if (window.confirm(why + '\n' + T('要保留已经生成的这部分内容吗？'))) { pendingAction = null; commit(partial); return; }
      }
      // 恢复玩家原来输入的样子（强制指令加回 !）
      if (action && action !== CONTINUE) $('#actionInput').value = (opts.command && !cmdMode ? '!' : '') + action;
      if (e.name === 'AbortError') { pendingAction = null; return; }
      showError(e instanceof ApiError ? e.message : (T('出错了：') + (e.message || e)));
    }
  }

  function showError(msg) {
    const b = $('#errorBox');
    b.innerHTML = `<b>${T('没能生成这一回合')}</b><div style="white-space:pre-wrap" data-no-i18n>${esc(msg)}</div>
      <div class="row gap"><button class="btn small primary" id="btnRetry">${T('重试')}</button><button class="btn small ghost" id="btnErrSettings">${T('打开设置')}</button></div>`;
    b.classList.remove('hidden');
    $('#btnRetry').onclick = () => {
      if (!pendingAction) return;
      const p = pendingAction;
      if (p.opts && p.opts.ooc) { $('#actionInput').value = ''; sendOoc(p.action, p.opts.raw); }
      else sendAction(p.action, p.opts);
    };
    $('#btnErrSettings').onclick = openSettings;
  }
  function hideError() { $('#errorBox').classList.add('hidden'); }

  /* 前情提要：未整理的回合太多时，把较早的部分压缩成摘要 */
  let summarizing = false;
  async function maybeSummarize() {
    if (summarizing || settings.provider === 'demo') return;
    const g = game;
    const keep = 6;
    const from = g.summarizedUpTo || 0;
    const to = g.turns.length - keep;
    if (to - from < 10) return;
    summarizing = true;
    // 记下发请求时的状态；返回时如果玩家撤回/重写过，就丢弃这次结果
    const snapTurns = g.turns.slice(0, to);
    const snapSummary = g.summary;
    try {
      const chunk = snapTurns.slice(from).map(t => (t.action ? `【${T('玩家')}】${actionLabel(t.action)}\n` : '') + `【${T('剧情')}】${t.story || t.raw}`).join('\n\n');
      const messages = [
        { role: 'system', content: T('你是文字冒险游戏的记录员。请把"已有提要"和"新剧情"合并成一份新的前情提要，按时间顺序，保留：关键事件、人物关系与态度变化、玩家做出的重要选择及后果、获得或失去的重要物品、未解决的伏笔和任务。不要编造，不超过 600 字。只输出提要本身。') },
        { role: 'user', content: `${T('已有提要：')}\n${snapSummary || T('（无）')}\n\n${T('新剧情：')}\n${chunk}` },
      ];
      const text = await callAI(currentCfg(), messages, { stream: false, maxTokens: 1200, onUsage: u => addUsage(g, u) });
      const unchanged = game === g && g.summary === snapSummary && (g.summarizedUpTo || 0) === from &&
        g.turns.length >= to && snapTurns.every((t, i) => g.turns[i] === t);
      if (unchanged && text.trim()) {
        g.summary = text.trim();
        g.summarizedUpTo = to;
        saveGame(g);
        renderPanel();
      }
    } catch (e) { /* 摘要失败不影响游戏，下回合再试 */ }
    summarizing = false;
  }

  /* ---------- 演示模式 ---------- */
  const DEMO = [
    `晨钟敲过三响，青云山的雾气还没散尽。你站在外门弟子院的石阶上，手心里那块来历不明的玉佩微微发烫。

“沈师弟，又在发呆？”林师姐抱着一摞竹简从你身边走过，压低声音，“昨夜后山又有人失踪了。执事说，今天谁都不许靠近断崖。”

她说完便匆匆离开，竹简间滑落一张泛黄的纸条，上面只写着四个字：**子时，断崖。**

时间：第1天 清晨
天气：薄雾
地点：外门弟子院
体力：90/100
灵力：40/100
灵石：12
修为：炼气二层

1. 捡起纸条，追上去还给林师姐
2. 悄悄收好纸条，子时去断崖看看
3. 先去藏经阁，查一查后山的记载`,
    `你把纸条折好塞进袖中，装作什么都没发生。整整一个白天，你都在想那四个字。

入夜，弟子院的灯一盏盏熄灭。玉佩越来越烫，像是在催促你。你避开巡夜的执事，沿着小路摸向后山。越往上走，越安静——连虫鸣都没有了。

断崖边站着一个人影，背对着你。听见脚步声，那人缓缓转过身来。

“你果然来了。”是林师姐。她的眼睛在月光下泛着淡淡的青色。

【状态】
时间：第1天 子时
天气：月明，无风
地点：后山断崖
体力：75/100
灵力：40/100
心情：紧张
物品：玉佩（发烫）、纸条

【选项】
1. 质问她纸条是不是她故意丢的
2. 握紧玉佩，慢慢后退
3. 试探着问她：失踪的人去了哪里？`,
    `“别紧张。”林师姐抬起手，掌心里躺着一块和你一模一样的玉佩，“这东西，宗门里一共只有七块。持有它的人，一个接一个地不见了。”

她把玉佩贴近你的那块，两块玉佩同时亮起，在断崖下照出一条若隐若现的石阶。

“下面有答案。也可能，有危险。”她看着你，“你自己选。”

体力：70/100 | 灵力：55/100 | 灵石：12
时间：第2天 丑时 ｜ 天气：起风了 ｜ 地点：断崖石阶入口

A. 跟她一起走下石阶
B. 让她先走，你在后面戒备
C. 拒绝，回去报告执事`,
  ];
  const DEMO_EN = [
    `The morning bell tolls three times and mist still clings to Azure Cloud Mountain. You stand on the steps of the outer disciples' courtyard, the jade pendant of unknown origin warm in your palm.

"Daydreaming again, Junior Brother Shen?" Senior Sister Lin hurries past with an armful of bamboo scrolls and lowers her voice. "Another disciple vanished on the back mountain last night. The steward says no one goes near the cliff today."

As she leaves, a yellowed slip of paper falls from the scrolls. It holds only three words: **Midnight. The cliff.**

Time: Day 1, early morning
Weather: light mist
Location: outer disciples' courtyard
Stamina: 90/100
Qi: 40/100
Spirit Stones: 12
Characters: Senior Sister Lin (friendly, in a hurry)

1. Pick up the note and run after Senior Sister Lin
2. Pocket the note and go to the cliff at midnight
3. Visit the scripture library to read about the back mountain`,
    `You fold the note into your sleeve and act as if nothing happened. All day the three words stay with you.

At night the courtyard lamps go out one by one. The pendant grows hotter, as if urging you on. You slip past the night patrol and climb the path to the back mountain. The higher you go, the quieter it gets; even the insects fall silent.

A figure stands at the edge of the cliff with their back to you. Hearing your steps, they slowly turn around.

"So you came." It is Senior Sister Lin. Her eyes glow a faint green in the moonlight.

[Status]
Time: Day 1, midnight
Weather: bright moon, no wind
Location: back mountain cliff
Stamina: 75/100
Qi: 40/100
Mood: tense
Items: jade pendant (warm), note
Characters: Senior Sister Lin (mysterious)

[Options]
1. Ask her whether she dropped the note on purpose
2. Grip the pendant and back away slowly
3. Carefully ask where the missing disciples went`,
    `"Relax." Senior Sister Lin opens her hand. In her palm lies a pendant identical to yours. "There are only seven of these in the sect. One by one, the people who carried them disappeared."

She brings her pendant close to yours. Both flare with light, revealing faint stone steps leading down the cliff.

"The answers are down there. So might be danger." She looks at you. "Your choice."

Stamina: 70/100 | Qi: 55/100 | Spirit Stones: 12
Time: Day 2, small hours | Weather: the wind rises | Location: top of the cliff steps

A. Go down the steps with her
B. Let her lead while you guard the rear
C. Refuse and report to the steward`,
  ];
  let demoIdx = 0;
  async function demoReply(messages, onDelta, signal) {
    const last = messages[messages.length - 1];
    let text;
    const demo = I18N.lang() === 'en' ? DEMO_EN : DEMO;
    const n = messages.filter(m => m.role === 'assistant').length; // 已有几段剧情（重写时不含被重写的那段）
    if (n < demo.length) text = demo[n];
    else text = I18N.lang() === 'en'
      ? `(Demo mode only has ${demo.length} pre-written scenes. To keep going for real, connect your own AI in Settings.)\n\nWhat would you like to do?\n1. Undo a turn and try another choice\n2. Start a new game`
      : `（演示模式只有 ${demo.length} 段预写剧情。想继续真正的冒险，请在「设置」里连接你自己的 AI。）\n\n你想怎么做？\n1. 撤回一步，换个选择看看\n2. 开始新游戏`;
    demoIdx++;
    let out = '';
    for (const ch of text) {
      if (signal && signal.aborted) throw new DOMException('aborted', 'AbortError');
      out += ch;
      if (onDelta && out.length % 3 === 0) { onDelta(out); await new Promise(r => setTimeout(r, 12)); }
    }
    onDelta && onDelta(out);
    return out;
  }

  /* ---------- 设置对话框 ---------- */
  const dlg = $('#settingsDlg');
  $('#provider').innerHTML = PROVIDERS.map(p => `<option value="${p.id}">${esc(p.name)}</option>`).join('');
  // 对话框里临时记录：每个服务商各自填过的 Key（保存前不生效）
  let draftKeys = {};
  let shownKeyOrigin = '';
  function fillProvider(id, keepValues) {
    const p = PROVIDERS.find(x => x.id === id) || PROVIDERS[PROVIDERS.length - 1];
    $('#providerNote').textContent = p.note;
    $('#modelList').innerHTML = p.models.map(m => `<option value="${esc(m)}">`).join('');
    if (!keepValues) {
      const back = id === settings.provider; // 切回已保存的服务商：恢复它的地址和模型
      const url = back && settings.baseUrl ? settings.baseUrl : p.url;
      $('#baseUrl').value = url;
      $('#model').value = back && settings.model ? settings.model : (p.models[0] || '');
      $('#apiKey').value = draftKeys[keyId(id, url)] || '';
      shownKeyOrigin = originOf(url);
    }
    const isDemo = id === 'demo';
    ['#baseUrl', '#apiKey', '#model'].forEach(s => { $(s).disabled = isDemo; });
  }
  // 把输入框里的 Key 记到「当前服务商 + 当前显示的域名」名下（只在对话框里，保存后才生效）
  function rememberDraftKey() {
    const id = $('#provider').dataset.cur;
    if (!id || !shownKeyOrigin) return;
    draftKeys[id + ' ' + shownKeyOrigin] = $('#apiKey').value.trim();
  }
  function openSettings() {
    draftKeys = Object.assign({}, settings.keys || {});
    $('#provider').value = settings.provider;
    $('#provider').dataset.cur = settings.provider;
    fillProvider(settings.provider, true);
    $('#baseUrl').value = settings.baseUrl || (PROVIDERS.find(x => x.id === settings.provider) || {}).url || '';
    shownKeyOrigin = originOf($('#baseUrl').value);
    $('#apiKey').value = keyFor(settings.provider, $('#baseUrl').value);
    $('#model').value = settings.model || '';
    $('#temperature').value = settings.temperature;
    $('#tempVal').textContent = settings.temperature;
    $('#maxTokens').value = String(settings.maxTokens);
    $('#streamOn').checked = !!settings.stream;
    $('#rememberKey').checked = !!settings.rememberKey;
    $('#priceIn').value = settings.priceIn || ''; $('#priceOut').value = settings.priceOut || '';
    $('#testResult').textContent = ''; $('#testResult').className = 'hint';
    dlg.showModal();
  }
  $('#btnSettingsGame').addEventListener('click', openSettings);
  $('#provider').addEventListener('change', e => {
    rememberDraftKey();
    e.target.dataset.cur = e.target.value;
    fillProvider(e.target.value, false);
  });
  // 改了接口地址的域名：换成那个域名自己的 Key（没有就清空），避免把 Key 发到别的网站
  $('#baseUrl').addEventListener('change', () => {
    const o = originOf($('#baseUrl').value);
    if (o !== shownKeyOrigin) {
      rememberDraftKey();
      const had = $('#apiKey').value;
      $('#apiKey').value = draftKeys[$('#provider').value + ' ' + o] || '';
      if (had && !$('#apiKey').value) toast('接口地址换了网站，Key 已清空，请重新填写');
      shownKeyOrigin = o;
    }
  });
  $('#temperature').addEventListener('input', e => { $('#tempVal').textContent = e.target.value; });
  function readForm() {
    const baseUrl = $('#baseUrl').value.trim();
    return {
      provider: $('#provider').value,
      baseUrl,
      apiKey: originOf(baseUrl) === shownKeyOrigin ? $('#apiKey').value.trim() : '',
      model: $('#model').value.trim(),
      temperature: +$('#temperature').value,
      maxTokens: +$('#maxTokens').value,
      stream: $('#streamOn').checked,
      rememberKey: $('#rememberKey').checked,
    };
  }
  $('#btnSaveSettings').addEventListener('click', () => {
    const f = readForm();
    if (f.provider !== 'demo' && f.baseUrl && !/^https:\/\//i.test(f.baseUrl) && !/^http:\/\/(localhost|127\.0\.0\.1)(:|\/|$)/i.test(f.baseUrl)) {
      if (!ask('这个接口地址不是 https 加密连接，Key 可能被别人截获。仍然保存吗？')) return;
    }
    rememberDraftKey();
    const keys = draftKeys;
    if (originOf(f.baseUrl)) keys[keyId(f.provider, f.baseUrl)] = f.apiKey;
    for (const id of Object.keys(keys)) if (typeof keys[id] !== 'string' || !keys[id]) delete keys[id];
    settings = Object.assign(settings, {
      provider: f.provider, baseUrl: f.baseUrl, model: f.model, temperature: f.temperature,
      maxTokens: f.maxTokens, stream: f.stream, rememberKey: f.rememberKey, keys,
      priceIn: $('#priceIn').value.trim(), priceOut: $('#priceOut').value.trim(),
    });
    saveSettings();
    dlg.close();
    toast('设置已保存');
    if (!$('#home').classList.contains('hidden')) renderHome();
    if (game && !$('#game').classList.contains('hidden')) renderUsage();
  });
  $('#btnTest').addEventListener('click', async () => {
    const r = $('#testResult');
    const cfg = readForm(); // 只用对话框里的值，不改动正在用的设置
    r.className = 'hint'; r.textContent = '正在测试…';
    try {
      // 用和游戏一样的方式（流式或非流式）测试，并留够 token 给会先思考的模型
      const text = await callAI(cfg, [{ role: 'user', content: '请只回复两个字：你好' }], { stream: cfg.stream, maxTokens: 400 });
      r.className = 'hint ok'; r.textContent = '连接成功！AI 回复：' + text.trim().slice(0, 40);
    } catch (e) {
      r.className = 'hint err'; r.textContent = e.message || String(e);
    }
  });

  // 另一个标签页改了正在玩的存档：没在生成时就自动读取最新进度
  window.addEventListener('storage', e => {
    if (!game || e.key !== 'atg.game.' + game.id || busy) return;
    if ($('#game').classList.contains('hidden')) return;
    const fresh = loadGame(game.id);
    if (!fresh) return;
    game = fresh;
    $('#notesText').value = game.notes || '';
    refreshGameForms();
    renderAll('keep');
    toast('已同步另一个标签页里的最新进度');
  });

  /* ---------- 语音输入（浏览器自带的语音识别，免费，不用 API） ---------- */
  const SpeechRec = window.SpeechRecognition || window.webkitSpeechRecognition;
  let rec = null;          // 正在进行的识别
  let micBase = '';        // 开始说话前输入框里已有的文字
  let micFinal = '';       // 这次已经确定下来的文字
  function setMicUi(on) {
    const b = $('#btnMic');
    b.classList.toggle('on', on);
    b.textContent = on ? '⏹' : '🎤';
    b.title = T(on ? '正在听……点一下停止' : '语音输入：点一下开始说话，再点一下停止');
  }
  function stopMic() {
    if (rec) { try { rec.stop(); } catch (e) { /* ignore */ } }
  }
  function startMic() {
    if (!SpeechRec || rec) return;
    const r = new SpeechRec();
    r.lang = I18N.lang() === 'en' ? 'en-US' : 'zh-CN';
    r.continuous = true;      // 说完一句不自动停，直到玩家点停止
    r.interimResults = true;  // 边说边显示
    const inp = $('#actionInput');
    micBase = inp.value && !/\s$/.test(inp.value) ? inp.value + (I18N.lang() === 'en' ? ' ' : '') : inp.value;
    micFinal = '';
    r.onresult = e => {
      let interim = '';
      for (let i = e.resultIndex; i < e.results.length; i++) {
        const txt = e.results[i][0].transcript;
        if (e.results[i].isFinal) micFinal += txt; else interim += txt;
      }
      inp.value = micBase + micFinal + interim;
      inp.scrollTop = inp.scrollHeight;
    };
    r.onerror = e => {
      const msg = {
        'not-allowed': '没有麦克风权限。请在浏览器地址栏左边的设置里允许使用麦克风。',
        'service-not-allowed': '这个浏览器现在不允许语音识别。可以改用手机键盘自带的语音输入。',
        'no-speech': '没有听到声音，请再试一次。',
        'audio-capture': '找不到麦克风。',
        'network': '语音识别需要联网，请检查网络。',
      }[e.error];
      if (msg) toast(msg);
    };
    r.onend = () => {
      rec = null;
      setMicUi(false);
      const inp2 = $('#actionInput');
      inp2.value = (micBase + micFinal).replace(/\s+$/, '') || inp2.value;
      inp2.focus();
    };
    try {
      r.start();
      rec = r;
      setMicUi(true);
    } catch (e) {
      toast('语音识别启动失败，请再试一次。');
    }
  }
  if (SpeechRec) {
    $('#btnMic').classList.remove('hidden');
    $('#btnMic').addEventListener('click', () => (rec ? stopMic() : startMic()));
  }
  // 离开游戏界面时停止录音
  document.querySelectorAll('[data-go]').forEach(b => b.addEventListener('click', stopMic));

  /* ---------- 启动 ---------- */
  /* ---------- 安装成「软件」（PWA） ---------- */
  // 离线缓存：没网时也能打开网站（AI 对话仍需联网）
  if ('serviceWorker' in navigator && location.protocol !== 'file:') {
    navigator.serviceWorker.register('./sw.js').catch(() => { /* 没有也能正常使用 */ });
    // 后台下载好新版时提示一下（下次打开生效）
    navigator.serviceWorker.addEventListener('message', e => {
      if (e.data && e.data.type === 'update-ready') toast('新版本已下载好，下次打开时生效');
    });
  }
  const isStandalone = () => window.matchMedia('(display-mode: standalone)').matches || navigator.standalone === true;
  const isIOS = /iphone|ipad|ipod/i.test(navigator.userAgent) || (navigator.platform === 'MacIntel' && navigator.maxTouchPoints > 1);
  let installPrompt = null;
  // 已经安装、在「软件」里打开时，不显示安装按钮
  if (!isStandalone()) $('#btnInstall').classList.remove('hidden');
  window.addEventListener('beforeinstallprompt', e => { e.preventDefault(); installPrompt = e; });
  window.addEventListener('appinstalled', () => { $('#btnInstall').classList.add('hidden'); installPrompt = null; toast('已安装，可以从桌面或主屏幕的图标打开'); });
  $('#btnInstall').addEventListener('click', async () => {
    // 支持一键安装的浏览器（电脑 Chrome / Edge、安卓 Chrome）：直接弹出系统的安装窗口
    if (installPrompt) {
      installPrompt.prompt();
      try { await installPrompt.userChoice; } catch (e) { /* ignore */ }
      installPrompt = null;
      return;
    }
    // 其他情况：告诉玩家手动怎么装
    let steps;
    if (isIOS) steps = [T('用 Safari 打开这个网页（微信等 App 里打开的话，先点右上角「…」选「在 Safari 中打开」）'), T('点屏幕下方的「分享」按钮（方框加向上的箭头）'), T('往下找到「添加到主屏幕」，点「添加」')];
    else if (/android/i.test(navigator.userAgent)) steps = [T('用 Chrome 打开这个网页'), T('点右上角的「⋮」菜单'), T('选「添加到主屏幕」或「安装应用」')];
    else steps = [T('用 Chrome 或 Edge 打开这个网页'), T('点地址栏右侧的「安装」图标（一个电脑加向下箭头），或者右上角「⋮」菜单 →「投放、保存和分享」→「安装页面为应用」'), T('点「安装」，之后可以从桌面或开始菜单打开')];
    $('#installSteps').innerHTML = '<ol>' + steps.map(s => `<li>${esc(s)}</li>`).join('') + '</ol>';
    $('#installDlg').showModal();
  });

  applyRead();
  resetSetup();
  show('home');
  I18N.start();
})();
