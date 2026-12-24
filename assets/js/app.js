/* 视图层：路由、存储、卡片交互、计时、图表、陪练对话 */
(function (D, E) {
  "use strict";

  /* ---------------- 存储 ---------------- */
  var K = D.storageKey;
  function blank() {
    return {
      checks: [], breaks: [], journal: [], actions: [], writing: [], scale: null, coach: [], coachState: { node: "s1", done: false },
      chat: [], chatModel: "", worry: { time: "19:30", list: "" }, nextCard: { fixed: "", mine: "", act: "" },
      resets: { total: 0, byMode: {}, badges: [] }, device: "", upload: false,
      journey: { step: 0, rrs: null, identify: null, doneAt: 0 },
      groundCards: [], mood: [], feedback: []
    };
  }
  // 旧版本存下来的数据缺新键时补默认值；嵌套对象（journey / resets / worry…）也补齐，不动已有值。
  function fillDefaults(s, b) {
    Object.keys(b).forEach(function (k) {
      if (s[k] === undefined) { s[k] = b[k]; return; }
      var bv = b[k], sv = s[k];
      if (bv && typeof bv === "object" && !Array.isArray(bv) && sv && typeof sv === "object" && !Array.isArray(sv)) fillDefaults(sv, bv);
    });
    return s;
  }
  var S = (function () {
    try {
      var raw = localStorage.getItem(K);
      if (!raw) return blank();
      return fillDefaults(JSON.parse(raw), blank());
    } catch (e) { return blank(); }
  })();
  function save() {
    try { localStorage.setItem(K, JSON.stringify(S)); }
    catch (e) { toast("存不下了：浏览器可能禁用了本地存储"); }
  }

  /* ---------------- 匿名上报（默认关，只有正式站点才存在这条通道） ---------------- */
  var CFG = window.RUMI_CONFIG || {};
  var PEND = "fanzhua.pending";
  var MAX_PENDING = 200;
  var uploadOn = function () { return !!(CFG.apiBase && CFG.allowUpload && S.upload); };

  function randHex(n) {
    var b = new Uint8Array(n), out = "";
    try { crypto.getRandomValues(b); }
    catch (e) { for (var i = 0; i < n; i++) b[i] = Math.floor(Math.random() * 256); }
    for (var j = 0; j < n; j++) out += (b[j] + 100).toString(16).slice(-2);
    return out;
  }
  function newId() {
    var h = randHex(16);
    return h.slice(0, 8) + "-" + h.slice(8, 12) + "-" + h.slice(12, 16) + "-" + h.slice(16, 20) + "-" + h.slice(20);
  }
  // 设备代号：随机、不换行、不含任何可读信息；清空数据时一并删掉。
  function deviceId() {
    if (!S.device) { S.device = randHex(16); save(); }
    return S.device;
  }
  function getPending() {
    try { var p = JSON.parse(localStorage.getItem(PEND)); return Array.isArray(p) ? p : []; }
    catch (e) { return []; }
  }
  function setPending(list) {
    try { localStorage.setItem(PEND, JSON.stringify(list.slice(-MAX_PENDING))); } catch (e) { }
  }
  // 只排数字：哪天、哪一档、哪张卡、前后各几分。文字一律不进这个函数。
  function enqueue(kind, data) {
    if (!uploadOn()) return;
    var list = getPending();
    list.push({ id: newId(), day: E.dayKey(), kind: kind, level: data.level, before: data.before, after: data.after, card_id: data.card_id });
    setPending(list);
    flush();
  }
  var flushing = false;
  function flush() {
    if (flushing || !uploadOn()) return;
    var list = getPending();
    if (!list.length) return;
    flushing = true;
    var batch = list.slice(0, 50);
    var ctl = ("AbortController" in window) ? new AbortController() : null;
    var timer = ctl ? setTimeout(function () { ctl.abort(); }, CFG.timeoutMs || 8000) : null;
    fetch(CFG.apiBase + "/api/events/batch", {
      method: "POST",
      headers: { "content-type": "application/json" },
      body: JSON.stringify({ device_id: deviceId(), events: batch }),
      signal: ctl ? ctl.signal : undefined
    }).then(function (res) {
      return res.json().then(function (j) { return { ok: res.ok, status: res.status, j: j }; });
    }).then(function (r) {
      // 只把这一批的 id 从队列里摘掉，别的批次（可能正在飞）不受影响。
      var ids = {};
      batch.forEach(function (e) { ids[e.id] = 1; });
      var drop = r.ok || (r.status >= 400 && r.status < 500);
      if (drop) setPending(getPending().filter(function (e) { return !ids[e.id]; }));
    }).catch(function () { /* 断网/超时：下次打开页面再补发 */ })
      .then(function () { flushing = false; });
  }
  function siteReport(days, done) {
    if (!CFG.apiBase) { done(null); return; }
    var ctl = ("AbortController" in window) ? new AbortController() : null;
    var timer = ctl ? setTimeout(function () { ctl.abort(); }, CFG.timeoutMs || 8000) : null;
    fetch(CFG.apiBase + "/api/report?days=" + days, { headers: { accept: "application/json" }, signal: ctl ? ctl.signal : undefined })
      .then(function (r) { return r.ok ? r.json() : null; })
      .then(function (j) { done(j); }).catch(function () { done(null); })
      .then(function () { if (timer) clearTimeout(timer); });
  }
  setTimeout(function () { flush(); }, 1200);

  /* ---------------- 小工具 ---------------- */
  var $ = function (sel, root) { return (root || document).querySelector(sel); };
  var $$ = function (sel, root) { return Array.prototype.slice.call((root || document).querySelectorAll(sel)); };
  var view = $("#view"), pageTitle = $("#pageTitle"), pageSub = $("#pageSub"), backBtn = $("#back");

  var TITLES = {
    explore: ["反刍打断", "反刍思维 · 互动探索"],
    scale: ["反刍思维自测", "第一环节 · 冗思反应量表 RRS-10"],
    identify: ["反刍思维识别", "第二环节 · 5 道情境判断题"],
    ground: ["5-4-3-2-1 感官接地", "第三环节 · 把注意力带回此时此刻"],
    record: ["记录与反馈", "第四环节 · 思维与情绪记录及体验反馈"],
    records: ["个人记录", "按日期查看或删除，只存在这台设备"],
    break: ["打断", "停不下来时，挑一张现在就能做的卡"],
    journal: ["写下来分流", "看看这句是在绕圈，还是能变成一个动作"],
    reset: ["60 秒重启", "不用写字、不用出声，把注意力拉回现在"],
    what: ["反刍是什么", "30 秒读完，两个具体例子"],
    talk: ["陪练", "和 AI 说说，或只用本地流程"],
    more: ["我的", "记录、数据、求助与来源"],
    help: ["求助", "现在就需要一个真人的时候"],
    parents: ["家长 / 老师", "孩子绕圈时你能做的"],
    sources: ["来源与局限", "哪些话有出处，哪些没有"],
    privacy: ["数据与隐私", "默认都在这台设备上"]
  };

  var flashTimer = null;
  function toast(msg) {
    var f = $(".flash");
    if (!f) { f = document.createElement("div"); f.className = "flash"; document.body.appendChild(f); }
    f.textContent = msg; f.classList.add("on");
    clearTimeout(flashTimer);
    flashTimer = setTimeout(function () { f.classList.remove("on"); }, 1900);
  }

  var timers = [], laters = [];
  function clearTimers() {
    timers.forEach(clearInterval); timers = [];
    laters.forEach(clearTimeout); laters = [];
  }
  function every(ms, fn) { timers.push(setInterval(fn, ms)); }
  function later(ms, fn) { laters.push(setTimeout(fn, ms)); }
  function fmt(s) { s = Math.ceil(s); return Math.floor(s / 60) + ":" + (s % 60 < 10 ? "0" + (s % 60) : s % 60); }

  /* 每个视图自己注册一个点击委托，切换路由时先清掉，避免监听堆积 */
  var clickHook = null;
  view.addEventListener("click", function (ev) { if (clickHook) clickHook(ev); });

  /* ---------------- 弹层 ---------------- */
  var sheet = $("#sheet"), sheetBody = $("#sheetBody");
  function openSheet(html) {
    sheetBody.innerHTML = '<button class="x" type="button" data-close aria-label="关闭">×</button>' + html;
    sheet.hidden = false; sheetBody.scrollTop = 0;
  }
  function closeSheet() { sheet.hidden = true; sheetBody.innerHTML = ""; clearTimers(); }
  sheet.addEventListener("click", function (ev) { if (ev.target.hasAttribute("data-close")) closeSheet(); });
  document.addEventListener("keydown", function (ev) { if (ev.key === "Escape" && !sheet.hidden) closeSheet(); });

  /* ---------------- 图表 ---------------- */
  function spark(days, values, breaks, label) {
    var W = 320, H = 110, P = 10, n = days.length;
    var x = function (i) { return P + i * (W - 2 * P) / (n - 1); };
    var y = function (v) { return H - P - (v / 10) * (H - 2 * P); };
    var pts = [];
    values.forEach(function (v, i) { if (v !== null) pts.push({ cx: x(i), cy: y(v) }); });
    var barW = (W - 2 * P) / n * 0.55;
    var bars = (breaks || []).map(function (b, i) {
      var h = Math.min(b, 4) / 4 * (H - 2 * P) * 0.45;
      return h > 0 ? '<rect class="barx" x="' + (x(i) - barW / 2).toFixed(1) + '" y="' + (H - P - h).toFixed(1) + '" width="' + barW.toFixed(1) + '" height="' + h.toFixed(1) + '" rx="2"/>' : "";
    }).join("");
    var line = pts.length > 1 ? '<polyline class="line" points="' + pts.map(function (p) { return p.cx.toFixed(1) + "," + p.cy.toFixed(1); }).join(" ") + '"/>' : "";
    var dots = pts.map(function (p) { return '<circle class="dot" cx="' + p.cx.toFixed(1) + '" cy="' + p.cy.toFixed(1) + '" r="3.2"/>'; }).join("");
    return '<svg class="chart" viewBox="0 0 ' + W + " " + H + '" role="img" aria-label="' +
      E.esc(label || "最近 14 天：折线为每日反刍强度均值，柱子为每日打断次数") + '">' +
      bars + '<line class="axis" x1="' + P + '" y1="' + (H - P) + '" x2="' + (W - P) + '" y2="' + (H - P) + '"/>' +
      '<line class="axis" x1="' + P + '" y1="' + y(5) + '" x2="' + (W - P) + '" y2="' + y(5) + '" stroke-dasharray="3 4"/>' + line + dots + "</svg>";
  }

  /* ---------------- 全站匿名趋势（只读，来自同源 Function） ---------------- */
  function siteTrendPlaceholder() { return '<div class="empty">正在读取全站汇总……</div>'; }
  function siteTrendHTML(r) {
    if (!r) return '<div class="empty">汇总接口没响应。这条不影响你本机的任何记录。</div>';
    if (r.insufficient) return '<div class="empty">开启上传的设备还不到 ' + (r.min_devices || 5) +
      " 台，全站分组数字先不出。人够了这里自动亮。当前只公布总数：事件 " + r.events + " 条。</div>";
    var days = r.per_day || [];
    var vals = days.map(function (d) { return d.mean_level; });
    var brks = days.map(function (d) { return d.breaks; });
    var cardRow = (r.cards || []).slice(0, 3).map(function (c) {
      var name = (D.cards.filter(function (x) { return x.id === c.id; })[0] || {}).title || c.id;
      return '<div class="stat"><b>' + c.uses + "</b><span>" + E.esc(name) + (c.mean_drop === null ? "" : " 均降 " + c.mean_drop) + "</span></div>";
    }).join("");
    return (days.length > 1 ? spark(days.map(function (d) { return d.day; }), vals, brks) : "") +
      '<div class="stats"><div class="stat"><b>' + r.devices + "</b><span>开启上传的设备</span></div>" +
      '<div class="stat"><b>' + r.person_days + "</b><span>人·日样本</span></div>" +
      '<div class="stat"><b>' + (r.mean_drop === null ? "—" : r.mean_drop) + "</b><span>打断后平均降(分)</span></div>" +
      cardRow + "</div>" +
      '<p class="tiny" style="margin-top:10px">以上是把所有人的数字加在一起算的，不含文字、不含排名；样本少于 5 台设备时分组数字不生成。' +
      "生成时间 " + E.esc(String(r.generated_at || "").slice(0, 16).replace("T", " ")) + " UTC。</p>";
  }
  function renderSiteTrend() {
    var el = $("#siteTrend");
    if (!el) return;
    siteReport(14, function (r) { if ($("#siteTrend") === el) el.innerHTML = siteTrendHTML(r); });
  }

  /* ---------------- 危机卡 ---------------- */  function crisisHTML() {
    return '<div class="crisis"><h3>先处理安全，再处理想法</h3><ol>' +
      D.help.steps.map(function (s) { return "<li>" + E.esc(s) + "</li>"; }).join("") + "</ol>" +
      D.help.lines.map(function (l) {
        return '<a class="hotline" href="' + l.tel + '">' + E.esc(l.num) + "</a>" +
          '<p class="tiny">' + E.esc(l.name) + " · " + E.esc(l.note) + "</p>";
      }).join("") + "</div>";
  }

  /* ---------------- 卡片行 ---------------- */
  function cardItem(c) {
    if (!c) return "";
    return '<a class="card item tap" href="#/card/' + c.id + '"><div class="glyph ' + (c.tone || "") + '">' + E.esc(c.glyph) + "</div>" +
      '<div class="grow"><h3>' + E.esc(c.title) + "</h3><p>" + E.esc(c.for) + " · " + E.esc(c.time) + '</p></div><span class="chev">›</span></a>';
  }
  function menu(href, glyph, title, sub, tone) {
    return '<a class="card item tap" href="' + href + '"><div class="glyph ' + (tone || "") + '">' + E.esc(glyph) + "</div>" +
      '<div class="grow"><h3>' + E.esc(title) + "</h3><p>" + E.esc(sub) + '</p></div><span class="chev">›</span></a>';
  }

  /* =========================================================
     探索：欢迎页 + 四个环节（自测 → 识别 → 54321 → 记录与反馈）
  ========================================================= */
  var STAGES = [
    { id: "scale", n: 1, name: "自测", href: "#/scale" },
    { id: "identify", n: 2, name: "识别", href: "#/identify" },
    { id: "ground", n: 3, name: "54321", href: "#/ground" },
    { id: "record", n: 4, name: "记录", href: "#/record" }
  ];
  var STAGE_LINE = [
    { name: "反刍思维自测", sub: "冗思反应量表 RRS-10 · 10 题一次一题", href: "#/scale" },
    { name: "反刍思维识别", sub: "5 个校园情境 · 分清反刍、担忧与建设性反思", href: "#/identify" },
    { name: "5-4-3-2-1 感官接地", sub: "五种感官把注意力带回此时此刻", href: "#/ground" },
    { name: "思维与情绪记录 + 体验反馈", sub: "写下来，再告诉网站哪里可以更好", href: "#/record" }
  ];
  var STEP_NAME = ["", "第一环节 · 反刍思维自测", "第二环节 · 反刍思维识别互动", "第三环节 · 5-4-3-2-1 感官接地练习", "第四环节 · 思维与情绪记录及体验反馈"];

  function stageBar(cur) {
    return '<nav class="stages" aria-label="探索进度">' + STAGES.map(function (s) {
      var done = S.journey.step > s.n;
      var cls = s.n === cur ? " on" : (done ? " done" : "");
      return '<a class="stage' + cls + '" href="' + s.href + '"' + (s.n === cur ? ' aria-current="step"' : "") + ">" +
        "<b>" + (done ? "✓" : s.n) + "</b><span>" + s.name + "</span></a>";
    }).join("") + "</nav>";
  }
  function nextStageHref() {
    var st = S.journey.step;
    if (st === 2) return "#/identify";
    if (st === 3) return "#/ground";
    if (st === 4) return "#/record";
    return "#/scale";
  }

  function vExplore() {
    var st = S.journey.step, done = st >= 5;
    view.innerHTML =
      '<section class="hero hero-welcome">' +
      '<div class="wheel-wrap"><button class="wheel" id="wheel" type="button" aria-label="点一下，暂停或继续旋转的念头圈">' +
      '<span class="wheel-ring" aria-hidden="true"><i></i><i></i><i></i><i></i><i></i><i></i></span>' +
      '<span class="wheel-core">想</span></button>' +
      '<p class="wheel-hint" id="wheelHint">轻点暂停，让它转慢一点</p></div>' +
      '<p class="hero-date">反刍思维 · 互动探索</p>' +
      '<h2 class="hero-title">“想太多”解药</h2>' +
      '<p class="hero-lead">你有没有过这样的经历？</p>' +
      '<p class="hero-desc">一件不开心的事已经过去，却还是忍不住反复回想；明明想停止纠结，大脑却好像停不下来。这种体验可能与心理学中的“反刍思维”有关。在这里，你可以了解自己的思维习惯，学习识别反刍思维，并尝试简单的心理调节方法。</p>' +
      '<a class="btn hero-cta" href="' + nextStageHref() + '" id="startExplore">开始探索</a>' +
      '<p class="hero-meta">' + (done ? "四个环节都完成了 · 可以随时再走一遍"
        : st > 0 ? "上次停在" + STEP_NAME[st] + " · 点上面接着来"
          : "4 个环节 · 全程不联网、不上传") + "</p>" +
      "</section>" +
      '<section class="sec" id="stagesSec">' +
      '<div class="row between"><h2>这趟探索会经过 4 个环节</h2>' +
      (done || S.mood.length ? '<a class="small" href="#/records">我的记录 →</a>' : "") + "</div>" +
      '<div class="list">' + STAGE_LINE.map(function (s, i) {
        var sd = st > i + 1, cur = st === i + 1;
        return '<a class="card item tap stage-row' + (sd ? " done" : cur ? " on" : "") + '" href="' + s.href + '"><div class="glyph' + (sd ? " b" : "") + '">' + (sd ? "✓" : i + 1) + "</div>" +
          '<div class="grow"><h3>' + E.esc(s.name) + "</h3><p>" + E.esc(s.sub) + '</p></div><span class="chev">›</span></a>';
      }).join("") + "</div>" +
      '<p class="tiny" style="margin-top:10px">现在就很乱、不想做题？<a href="#/reset">先做一次 60 秒重启 →</a> 或去<a href="#/break">打断页</a>挑一张卡。</p>' +
      "</section>";

    var wheel = $("#wheel"), hint = $("#wheelHint"), paused = false;
    wheel.addEventListener("click", function () {
      paused = !paused;
      wheel.classList.toggle("paused", paused);
      hint.textContent = paused ? "停一下也好 · 再点一下继续转" : "轻点暂停，让它转慢一点";
    });
    clickHook = null;
  }

  /* ---------------- 第一环节：RRS-10 自测 ---------------- */
  function resHTML(r) {
    var sc = D.scale, bd = sc.dims.brood, rf = sc.dims.reflect;
    function dim(d, val, accent) {
      return '<div class="row between"><span class="small"><b>' + E.esc(d.label) + "</b>（" + E.esc(d.en) + "）</span>" +
        '<span class="small rrs-sc">' + val + " / 20</span></div>" +
        '<div class="bar" style="margin-top:8px"><i style="width:' + (val / 20 * 100) + "%" + (accent ? ";background:var(--accent)" : "") + '"></i></div>' +
        '<p class="tiny" style="margin:6px 0 0">' + E.esc(d.items) + " · " + E.esc(d.range) + "</p>" +
        '<p class="small" style="margin:6px 0 0">' + E.esc(d.expl) + "</p>";
    }
    return '<div class="card pad-lg rrs">' +
      '<div class="row between"><div><span class="small muted">' + E.esc(sc.totalLabel) + "</span>" +
      '<div class="big">' + r.total + '<span class="tiny" style="font-weight:400"> / 40</span></div>' +
      '<span class="tiny">总分范围 ' + E.esc(sc.totalRange) + "（每题 1–4 分，共 10 题）</span></div>" +
      '<div style="text-align:right"><span class="tiny">' + new Date(r.ts).toLocaleDateString("zh-CN") + " 测<br>只存在本机</span></div></div>" +
      '<div class="divider"></div>' + dim(bd, r.brood, true) +
      '<div class="divider"></div>' + dim(rf, r.reflect, false) +
      '<p class="why" style="margin-top:14px">' + E.esc(sc.hint) + "</p></div>";
  }

  function vScale() {
    var sc = D.scale;
    var st = { phase: "intro", idx: 0, ans: {}, locked: false, gen: 0 };

    function drawIntro() {
      var prev = S.journey.rrs;
      view.innerHTML = stageBar(1) +
        '<section class="sec"><div class="card pad-lg">' +
        '<span class="pill">' + E.esc(sc.kicker) + " · " + E.esc(sc.en) + "</span>" +
        '<h2 style="margin:10px 0 8px;font-size:21px">' + E.esc(sc.name) + "</h2>" +
        sc.intro.map(function (p, i) {
          return '<p class="' + (i === 0 ? "small" : "small muted") + '" style="margin:' + (i ? "8px 0 0" : "0") + '">' + E.esc(p) + "</p>";
        }).join("") +
        '<div class="row wrap" style="gap:6px;margin-top:12px">' + sc.options.map(function (o) {
          return '<span class="pill gray">' + o.v + " 分 · " + E.esc(o.label) + "</span>";
        }).join("") + "</div>" +
        '<p class="tiny" style="margin:12px 0 0">共 ' + sc.items.length + " 题 · 一次只出一题，选完自动进入下一题 · 约 2 分钟</p>" +
        '<button class="btn" id="qstart" type="button" style="margin-top:14px">' + E.esc(prev ? sc.again : sc.start) + "</button>" +
        (prev ? '<div class="row between prev-rrs"><div><span class="tiny">上次结果</span><p class="small" style="margin:2px 0 0">RRS10 <b>' + prev.total + "</b> 分 · 消极沉思 <b>" + prev.brood + "</b> · 反省深思 <b>" + prev.reflect + "</b></p></div>" +
          '<button class="btn sm soft" id="qprevres" type="button">看上次结果</button></div>' : "") +
        "</div></section>" +
        '<section class="sec"><div class="card"><h2 style="margin:0 0 6px;font-size:15.5px">测评说明</h2>' +
        '<p class="small" style="margin:0">' + E.esc(sc.note) + "</p>" +
        '<p class="ref">' + E.esc(sc.credit) + "</p></div></section>" +
        '<p class="tiny" style="padding:0 2px;margin-top:-6px">不确定？先看 <a href="#/what">反刍是什么</a>，或跳过自测直接去 <a href="#/identify">第二环节</a>。</p>';
      $("#qstart").addEventListener("click", start);
      var pr = $("#qprevres");
      if (pr) pr.addEventListener("click", function () { st.phase = "result"; drawResult(); window.scrollTo(0, 0); });
    }

    function start() {
      st.phase = "quiz"; st.idx = 0; st.ans = {}; st.locked = false; st.gen++;
      drawQuiz();
      window.scrollTo(0, 0);
    }

    function drawQuiz() {
      var n = sc.items.length, i = st.idx, it = sc.items[i], picked = st.ans[i];
      view.innerHTML = stageBar(1) +
        '<section class="sec quiz">' +
        '<div class="row between"><span class="small muted">第 ' + (i + 1) + " / " + n + " 题</span>" +
        '<button class="btn sm ghost" id="qquit" type="button">退出</button></div>' +
        '<div class="bar"><i style="width:' + ((i + 1) / n * 100) + '%"></i></div>' +
        '<div class="card pad-lg quiz-card" id="qcard">' +
        '<p class="quiz-stem">请记住依据你通常的做法作答，而不是想当然自己会怎样做。</p>' +
        '<h2 class="quiz-q">' + it.n + "．" + E.esc(it.t) + "</h2>" +
        '<div class="quiz-opts">' + sc.options.map(function (o) {
          return '<button class="qopt' + (picked === o.v ? " on" : "") + '" type="button" data-v="' + o.v + '">' +
            '<b aria-hidden="true">' + o.v + "</b><span>" + E.esc(o.label) + '</span><em class="qopt-p">' + o.v + " 分</em></button>";
        }).join("") + "</div></div>" +
        '<div class="row between quiz-foot">' +
        (i > 0 ? '<button class="btn sm ghost" id="qprev" type="button">← 上一题</button>' : "<span></span>") +
        '<span class="tiny">选完自动进入下一题</span></div>' +
        "</section>";

      $("#qquit").addEventListener("click", function () {
        st.gen++; st.locked = false; st.phase = "intro"; drawIntro(); window.scrollTo(0, 0);
      });
      var prev = $("#qprev");
      if (prev) prev.addEventListener("click", function () {
        if (st.idx > 0) { st.gen++; st.locked = false; st.idx--; drawQuiz(); window.scrollTo(0, 0); }
      });
      $$(".qopt").forEach(function (b) {
        b.addEventListener("click", function () {
          if (st.locked) return;
          st.locked = true;
          st.ans[st.idx] = +b.dataset.v;
          $$(".qopt").forEach(function (x) { x.classList.remove("on"); });
          b.classList.add("on");
          var g = st.gen;
          later(260, function () {
            if (g !== st.gen || !$("#qcard")) return;
            st.locked = false;
            if (st.idx >= sc.items.length - 1) {
              finish();
              st.phase = "result";
              drawResult();
            } else {
              st.idx++;
              drawQuiz();
            }
            window.scrollTo(0, 0);
          });
        });
      });
    }

    function finish() {
      var r = E.rrsScore(st.ans);
      if (!r) return;
      S.journey.rrs = { ts: Date.now(), answers: st.ans, brood: r.brood, reflect: r.reflect, total: r.total };
      if (S.journey.step < 2) S.journey.step = 2;
      save();
    }

    function drawResult() {
      var r = S.journey.rrs;
      view.innerHTML = stageBar(1) +
        '<section class="sec"><p class="small muted" style="margin:0 0 8px">10 题做完了。下面是你的结果。</p>' + resHTML(r) + "</section>" +
        '<div class="btns" style="margin-bottom:12px"><a class="btn" href="#/identify">' + E.esc(sc.next) + '</a><button class="btn ghost" id="qagain" type="button">' + E.esc(sc.again) + "</button></div>" +
        '<section class="sec"><div class="card"><h2 style="margin:0 0 6px;font-size:15.5px">测评说明</h2>' +
        '<p class="small" style="margin:0">' + E.esc(sc.note) + "</p>" +
        '<p class="ref">' + E.esc(sc.credit) + "</p></div></section>" +
        '<p class="tiny" style="padding:0 2px;margin-top:-6px">结果只存在这台设备，不上传；不满意可以随时重测。</p>';
      $("#qagain").addEventListener("click", start);
    }

    drawIntro();
    clickHook = null;
  }

  /* ---------------- 第二环节：反刍思维识别互动 ---------------- */
  function vIdentify() {
    var id = D.identify;
    var st = { phase: "intro", idx: 0, picks: {}, locked: false };

    function drawIntro() {
      var prev = S.journey.identify;
      view.innerHTML = stageBar(2) +
        '<section class="sec"><div class="card pad-lg">' +
        '<span class="pill">' + E.esc(id.kicker) + "</span>" +
        '<h2 class="hero-q">' + E.esc(id.title) + "</h2>" +
        '<p class="small" style="margin:0 0 6px"><b>' + E.esc(id.lead) + "</b></p>" +
        id.intro.map(function (p) { return '<p class="small muted" style="margin:0 0 6px">' + E.esc(p) + "</p>"; }).join("") +
        "</div></section>" +
        '<section class="sec"><h2>三个概念</h2><div class="list">' + id.concepts.map(function (c) {
          return '<div class="card concept"><span class="ckey">' + c.k + "</span>" +
            '<div class="grow"><h3>' + E.esc(c.name) + ' <span class="tiny">' + E.esc(c.en) + "</span></h3>" +
            '<p class="small concept-short" style="margin:3px 0 0">' + E.esc(c.short) + "</p>" +
            '<p class="tiny" style="margin-top:4px">' + E.esc(c.def) + "</p></div></div>";
        }).join("") + "</div>" +
        '<p class="tiny" style="margin:10px 2px 0;font-style:italic">注：' + E.esc(id.note) + "</p>" +
        '<p class="tiny" style="margin:4px 2px 0">' + E.esc(id.note2) + "</p></section>" +
        '<section class="sec"><div class="card"><p class="small" style="margin:0">共 ' + id.questions.length + " 道情境题，每次展示 1 道；点选项后会立刻显示正确答案和简短解析。</p>" +
        '<button class="btn" id="istart" type="button" style="margin-top:12px">' + E.esc(id.start) + "</button>" +
        (prev ? '<p class="tiny" style="margin:10px 0 0;text-align:center">上次挑战：答对 ' + prev.correct + " / " + prev.total + " 题</p>" : "") +
        "</div></section>";
      $("#istart").addEventListener("click", start);
    }

    function start() {
      st.phase = "quiz"; st.idx = 0; st.picks = {}; st.locked = false;
      drawQuiz();
      window.scrollTo(0, 0);
    }

    function feedbackHTML(q, pick, right) {
      var ok = pick === q.ans;
      var mine = id.options.filter(function (o) { return o.k === pick; })[0] || { k: pick, label: "" };
      return '<div class="feedback ' + (ok ? "ok" : "no") + '">' +
        '<div class="fb-head">' + (ok ? "✓ 答对了" : "✕ 这题你选的是 " + mine.k + ". " + E.esc(mine.label)) + "</div>" +
        '<p class="small" style="margin:6px 0 0"><b>正确答案：' + right.k + ". " + E.esc(right.label) + "</b></p>" +
        '<p class="small" style="margin:4px 0 0">解析：' + E.esc(q.why) + "</p></div>";
    }

    function drawQuiz() {
      var n = id.questions.length, i = st.idx, q = id.questions[i];
      var pick = st.picks[i] || null;
      var right = id.options.filter(function (o) { return o.k === q.ans; })[0];
      view.innerHTML = stageBar(2) +
        '<section class="sec quiz">' +
        '<div class="row between"><span class="small muted">第 ' + (i + 1) + " 题 / 共 " + n + " 题</span>" +
        '<button class="btn sm ghost" id="iquit" type="button">退出</button></div>' +
        '<div class="bar"><i style="width:' + ((i + 1) / n * 100) + '%"></i></div>' +
        '<div class="card pad-lg quiz-card" id="icard">' +
        '<span class="pill gray">第' + (i + 1) + "题｜" + E.esc(q.scene) + "</span>" +
        '<p class="quiz-scene">' + E.esc(q.text) + "</p>" +
        '<div class="quiz-opts">' + id.options.map(function (o) {
          var cls = "qopt";
          if (pick) {
            if (o.k === q.ans) cls += " right";
            else if (o.k === pick) cls += " wrong";
          }
          return '<button class="' + cls + '" type="button" data-k="' + o.k + '"' + (pick ? " disabled" : "") + ">" +
            "<b>" + o.k + "</b><span>" + E.esc(o.label) + "</span></button>";
        }).join("") + "</div>" +
        (pick ? feedbackHTML(q, pick, right) : "") +
        "</div>" +
        (pick ? '<div class="btns" style="margin-top:12px"><button class="btn" id="inext" type="button">' + E.esc(i === n - 1 ? id.finish : id.next) + "</button></div>" : '<p class="tiny" style="text-align:center;margin-top:10px">点一个选项，立刻看到答案和解析</p>') +
        "</section>";

      $("#iquit").addEventListener("click", function () { st.phase = "intro"; drawIntro(); window.scrollTo(0, 0); });
      $$("#icard .qopt").forEach(function (b) {
        b.addEventListener("click", function () {
          if (st.locked || st.picks[st.idx]) return;
          st.locked = true;
          st.picks[st.idx] = b.dataset.k;
          drawQuiz();
        });
      });
      var nx = $("#inext");
      if (nx) nx.addEventListener("click", function () {
        st.locked = false;
        if (st.idx >= n - 1) {
          var r = E.identifyScore(st.picks);
          S.journey.identify = { ts: Date.now(), answers: st.picks, correct: r.correct, total: r.total };
          if (S.journey.step < 3) S.journey.step = 3;
          save();
          st.phase = "done";
          drawDone();
        } else {
          st.idx++;
          drawQuiz();
        }
        window.scrollTo(0, 0);
      });
    }

    function drawDone() {
      var r = S.journey.identify;
      view.innerHTML = stageBar(2) +
        '<section class="sec"><div class="card pad-lg center-card">' +
        '<p class="done-orb" aria-hidden="true">✦</p>' +
        '<h2 style="margin:6px 0 4px;font-size:22px">' + E.esc(id.doneTitle) + "</h2>" +
        '<p class="small" style="margin:0">你答对了 <b>' + r.correct + " / " + r.total + "</b> 题。</p></div></section>" +
        '<section class="sec"><h2>带走三句话</h2><div class="list">' + id.summary.map(function (s) {
          return '<div class="card sum-row"><span class="ckey">' + s.k + '</span><div class="grow"><b>' + E.esc(s.name) + '</b><p class="tiny" style="margin:2px 0 0">' + E.esc(s.text) + "</p></div></div>";
        }).join("") + "</div>" +
        '<blockquote style="margin-top:12px">' + E.esc(id.tip) + "</blockquote></section>" +
        '<div class="btns" style="margin-bottom:12px"><a class="btn" href="#/ground">' + E.esc(id.learn) + '</a><button class="btn ghost" id="iagain" type="button">' + E.esc(id.again) + "</button></div>" +
        '<section class="sec"><details class="fold card"><summary><strong style="font-size:15px">理论来源与说明</strong><span class="tiny">3 篇参考文献 · 教育性案例，不是标准化测验</span></summary>' +
        '<p class="tiny" style="padding:10px 15px 0;margin:0">' + E.esc(id.devNote) + "</p>" +
        '<div class="list" style="padding:10px 15px 14px">' + id.refs.map(function (s) {
          return '<div class="card"><p style="margin:0;font-size:13px">' + E.esc(s.t) + "</p>" +
            '<p class="tiny" style="margin-top:4px">应用：' + E.esc(s.w) + "</p>" +
            '<p style="margin:6px 0 0"><a href="' + s.u + '" target="_blank" rel="noopener">打开 ↗</a></p></div>';
        }).join("") + "</div></details></section>";
      $("#iagain").addEventListener("click", start);
    }

    drawIntro();
    clickHook = null;
  }

  /* ---------------- 第三环节：5-4-3-2-1 感官接地 ---------------- */
  function vGround() {
    var g = D.ground;
    var st = { phase: "intro", idx: 0, items: {}, help: 5 };
    g.steps.forEach(function (s) { st.items[s.key] = ""; });

    function drawIntro() {
      view.innerHTML = stageBar(3) +
        '<section class="sec"><div class="card pad-lg">' +
        '<span class="pill">' + E.esc(g.kicker) + "</span>" +
        '<h2 class="hero-q">' + E.esc(g.title) + "</h2>" +
        g.intro.map(function (p) { return '<p class="small muted" style="margin:0 0 6px">' + E.esc(p) + "</p>"; }).join("") +
        '<div class="gpreview" aria-hidden="true">' + g.steps.map(function (s) { return "<span>" + s.icon + "</span>"; }).join("") + "</div>" +
        '<button class="btn" id="gstart" type="button">' + E.esc(g.start) + "</button>" +
        '<p class="tiny" style="margin:10px 0 0;text-align:center">5 个步骤 · 不限时 · 每步都可以留空</p>' +
        (S.groundCards.length ? '<p class="tiny" style="margin:6px 0 0;text-align:center">已有 ' + S.groundCards.length + ' 张记录卡 · <a href="#/records">去个人记录看 →</a></p>' : "") +
        "</div></section>" +
        '<section class="sec"><div class="card"><p class="ref" style="margin:0"><a href="' + g.refUrl + '" target="_blank" rel="noopener">' + E.esc(g.ref) + " ↗</a></p>" +
        '<p class="ref" style="margin-top:6px">' + E.esc(g.disclaimer) + "</p></div></section>";
      $("#gstart").addEventListener("click", function () { st.phase = "step"; st.idx = 0; drawStep(); window.scrollTo(0, 0); });
    }

    function drawStep() {
      var n = g.steps.length, i = st.idx, s = g.steps[i];
      view.innerHTML = stageBar(3) +
        '<section class="sec quiz">' +
        '<div class="row between"><span class="small muted">' + E.esc(s.ord) + " · " + (i + 1) + " / " + n + "</span>" +
        '<button class="btn sm ghost" id="gquit" type="button">退出</button></div>' +
        '<div class="gseg" aria-hidden="true">' + g.steps.map(function (x, k) { return "<i" + (k < i ? ' class="on"' : k === i ? ' class="now"' : "") + "></i>"; }).join("") + "</div>" +
        '<div class="card pad-lg quiz-card gcard" id="gcard">' +
        '<div class="gicon" aria-hidden="true">' + s.icon + "</div>" +
        '<p class="tiny" style="margin:10px 0 0;letter-spacing:.1em">' + E.esc(s.ord) + "</p>" +
        '<h2 class="quiz-q" style="margin:4px 0 6px">' + E.esc(s.title) + "</h2>" +
        '<p class="small" style="margin:0 0 12px">' + E.esc(s.ask) + "</p>" +
        '<textarea id="gin" rows="4" placeholder="' + E.esc(s.hint) + '">' + E.esc(st.items[s.key] || "") + "</textarea>" +
        '<p class="tiny" style="margin:8px 0 0">' + E.esc(g.optional) + "</p></div>" +
        '<button class="btn" id="gnext" type="button">' + E.esc(g.next) + "</button>" +
        '<div class="row between" style="margin-top:8px">' +
        (i > 0 ? '<button class="btn sm ghost" id="gprev" type="button">' + E.esc(g.prev) + "</button>" : "<span></span>") +
        '<span class="tiny">' + (i === n - 1 ? "下一步：生成你的记录卡" : "不限时，按自己的节奏") + "</span></div>" +
        "</section>";
      var ta = $("#gin");
      ta.addEventListener("input", function () { st.items[s.key] = ta.value; });
      $("#gnext").addEventListener("click", function () {
        st.items[s.key] = ta.value;
        if (st.idx >= n - 1) { st.phase = "done"; drawDone(); }
        else { st.idx++; drawStep(); }
        window.scrollTo(0, 0);
      });
      var pv = $("#gprev");
      if (pv) pv.addEventListener("click", function () { st.items[s.key] = ta.value; st.idx--; drawStep(); window.scrollTo(0, 0); });
      $("#gquit").addEventListener("click", function () { st.phase = "intro"; drawIntro(); window.scrollTo(0, 0); });
    }

    function drawDone() {
      var now = Date.now();
      var card = { id: newId(), ts: now, day: E.dayKey(now), items: {}, help: st.help };
      view.innerHTML = stageBar(3) +
        '<section class="sec"><div class="card pad-lg gcard-final">' +
        '<div class="row between"><span class="pill">' + E.esc(g.cardTitle) + '</span><span class="tiny">' + new Date(now).toLocaleDateString("zh-CN") + "</span></div>" +
        '<div class="grows">' + g.steps.map(function (s) {
          var v = (st.items[s.key] || "").trim();
          return '<div class="grow-i"><span class="grow-ic" aria-hidden="true">' + s.icon + "</span>" +
            '<div class="grow"><b class="small">' + E.esc(s.title) + "</b>" +
            '<p class="small" style="margin:2px 0 0;white-space:pre-wrap">' + (v ? E.esc(v) : '<span class="muted">' + E.esc(g.cardEmpty) + "</span>") + "</p></div></div>";
        }).join("") + "</div></div></section>" +
        '<section class="sec"><div class="card pad-lg">' +
        '<h2 style="margin:0 0 6px;font-size:20px">' + E.esc(g.fbTitle) + "</h2>" +
        '<p class="small" style="margin:0 0 4px">' + E.esc(g.fbQ) + "</p>" +
        '<div class="row between" style="margin-top:8px"><span class="tiny">0</span><span class="big" id="helpNum" style="font-size:28px">' + st.help + '</span><span class="tiny">10</span></div>' +
        '<input class="slider" type="range" min="0" max="10" step="1" value="' + st.help + '" id="helpRange" aria-label="这个方法可能有多大帮助，0 到 10">' +
        '<div class="scalelabels"><span>' + E.esc(g.fbLow) + "</span><span>" + E.esc(g.fbHigh) + "</span></div>" +
        '<button class="btn" id="gdone" type="button" style="margin-top:14px">' + E.esc(g.fbBtn) + "</button>" +
        '<p class="tiny" style="margin:10px 0 0">' + E.esc(g.disclaimer) + " 记录卡和评分只存在这台设备。</p></div></section>";
      var rg = $("#helpRange");
      rg.addEventListener("input", function () { st.help = +rg.value; $("#helpNum").textContent = rg.value; });
      var saved = false;
      $("#gdone").addEventListener("click", function () {
        if (saved) return;
        saved = true;
        card.help = st.help;
        S.groundCards.push(card);
        if (S.journey.step < 4) S.journey.step = 4;
        save();
        toast("记录卡已存进「个人记录」");
        location.hash = "#/record";
      });
    }

    drawIntro();
    clickHook = null;
  }

  /* ---------------- 第四环节：思维与情绪记录 + 体验反馈 ---------------- */
  function vRecord() {
    var rc = D.record;
    var st = { phase: "form", mood: 5, fb: {} };

    function paintFb() {
      $$(".sb").forEach(function (b) { b.classList.toggle("on", st.fb[b.dataset.k] === +b.dataset.v); });
    }

    function finishThanks() {
      st.phase = "thanks";
      S.journey.step = 5;
      if (!S.journey.doneAt) S.journey.doneAt = Date.now();
      save();
      drawThanks();
      window.scrollTo(0, 0);
    }

    function drawThanks() {
      clickHook = null;
      view.innerHTML =
        '<section class="sec"><div class="card pad-lg center-card thanks">' +
        '<div class="thanks-orb" aria-hidden="true"><i></i><i></i><i></i><span>✦</span></div>' +
        '<h2 style="margin:12px 0 6px;font-size:22px">' + E.esc(rc.endTitle) + "</h2>" +
        '<p class="small muted" style="margin:0 0 16px">' + E.esc(rc.endText) + "</p>" +
        '<a class="btn" href="#/">' + E.esc(rc.endBtn) + "</a>" +
        '<div class="btns" style="margin-top:10px"><a class="btn ghost" href="#/records">看看我的记录</a><a class="btn ghost" href="#/break">去打断页</a></div>' +
        "</div></section>" +
        '<p class="tiny" style="text-align:center;padding:0 4px">' + E.esc(rc.privacy) + "</p>";
    }

    function drawForm() {
      clickHook = null;
      view.innerHTML = stageBar(4) +
        '<section class="sec"><div class="card pad-lg">' +
        '<span class="pill">' + E.esc(rc.kicker) + "</span>" +
        '<h2 class="hero-q">' + E.esc(rc.title) + "</h2>" +
        '<p class="small muted" style="margin:0">' + E.esc(rc.intro) + "</p></div></section>" +

        '<section class="sec" id="moodCard"><div class="card pad-lg">' +
        '<div class="row between"><h2 style="margin:0;font-size:17px">' + E.esc(rc.moodTitle) + '</h2><span class="pill gray">个人记录 · 不公开</span></div>' +
        '<label class="f" style="margin-top:14px" for="moodRange">' + E.esc(rc.moodQ1) + "</label>" +
        '<div class="row between"><span class="big" id="moodNum" style="font-size:28px">' + st.mood + '</span><span class="tiny">0–10</span></div>' +
        '<input class="slider" type="range" min="0" max="10" step="1" value="' + st.mood + '" id="moodRange" aria-label="今天的心情 0 到 10">' +
        '<div class="scalelabels"><span>' + E.esc(rc.moodLow) + "</span><span>" + E.esc(rc.moodHigh) + "</span></div>" +
        '<label class="f" style="margin-top:14px" for="mEvent">' + E.esc(rc.moodQ2) + ' <span class="opt-tag">' + E.esc(rc.optional) + "</span></label>" +
        '<textarea id="mEvent" rows="3"></textarea>' +
        '<label class="f" style="margin-top:12px" for="mThink">' + E.esc(rc.moodQ3) + ' <span class="opt-tag">' + E.esc(rc.optional) + "</span></label>" +
        '<textarea id="mThink" rows="3"></textarea>' +
        '<label class="f" style="margin-top:12px" for="mPlan">' + E.esc(rc.moodQ4) + ' <span class="opt-tag">' + E.esc(rc.optional) + "</span></label>" +
        '<textarea id="mPlan" rows="2" placeholder="' + E.esc(rc.moodQ4ph) + '"></textarea>' +
        '<div class="saved-note" id="moodSaved" hidden></div>' +
        '<div class="btns" style="margin-top:12px"><button class="btn" id="mSave" type="button">' + E.esc(rc.save) + '</button><a class="btn ghost" href="#/records">个人记录</a></div>' +
        '<p class="tiny" style="margin:10px 0 0">文字都是选填，可以跳过；保存后能在个人记录里按日期查看或删除。</p>' +
        "</div></section>" +

        '<section class="sec" id="fbCard"><div class="card pad-lg">' +
        '<div class="row between"><h2 style="margin:0;font-size:17px">' + E.esc(rc.fbTitle) + '</h2><span class="pill gray">与个人记录分开保存</span></div>' +
        '<p class="tiny" style="margin:6px 0 0">' + E.esc(rc.fbSub) + "</p>" +
        rc.fbItems.map(function (it) {
          return '<div class="fbq" data-q="' + it.key + '"><p class="small" style="margin:14px 0 8px">' + E.esc(it.q) + "</p>" +
            '<div class="scale15">' + [1, 2, 3, 4, 5].map(function (v) {
              return '<button type="button" class="sb" data-k="' + it.key + '" data-v="' + v + '" aria-label="' + v + ' 分">' + v + "</button>";
            }).join("") + "</div>" +
            '<div class="row between" style="margin-top:6px"><span class="tiny">' + E.esc(it.low) + '</span><span class="tiny">' + E.esc(it.high) + "</span></div></div>";
        }).join("") +
        '<label class="f" style="margin-top:16px" for="fbNote">' + E.esc(rc.fbQ4) + ' <span class="opt-tag">' + E.esc(rc.optional) + "</span></label>" +
        '<textarea id="fbNote" rows="3" placeholder="哪里好用、哪里别扭，都可以说"></textarea>' +
        '<button class="btn" id="fbGo" type="button" style="margin-top:12px">' + E.esc(rc.fbSubmit) + "</button>" +
        '<p class="tiny" style="margin:10px 0 0">可以跳过上面的思维记录，直接完成体验反馈。</p>' +
        '<p class="tiny" style="text-align:center;margin:10px 0 0"><button type="button" class="linkbtn" id="fbSkip">' + E.esc(rc.fbSkip) + "</button></p>" +
        "</div></section>" +
        '<section class="sec"><div class="card"><p class="tiny" style="margin:0">' + E.esc(rc.privacy) + "</p></div></section>";

      var mr = $("#moodRange");
      mr.addEventListener("input", function () { st.mood = +mr.value; $("#moodNum").textContent = mr.value; });

      $("#mSave").addEventListener("click", function () {
        var rec = {
          id: newId(), ts: Date.now(), day: E.dayKey(),
          mood: st.mood,
          event: $("#mEvent").value.trim(), think: $("#mThink").value.trim(), plan: $("#mPlan").value.trim()
        };
        S.mood.push(rec);
        save();
        var note = $("#moodSaved");
        note.hidden = false;
        note.innerHTML = "✓ " + E.esc(rc.saved) + "（" + timeHM(rec.ts) + " · 心情 " + rec.mood + ' / 10） <a href="#/records">' + E.esc(rc.viewRecords) + "</a>";
        toast(rc.saved);
      });

      $("#fbGo").addEventListener("click", function () {
        var miss = rc.fbItems.filter(function (it) { return !st.fb[it.key]; });
        if (miss.length) {
          toast("还有 " + miss.length + " 题没选");
          var first = $('.fbq[data-q="' + miss[0].key + '"]');
          if (first) first.scrollIntoView({ behavior: "smooth", block: "center" });
          return;
        }
        S.feedback.push({
          id: newId(), ts: Date.now(),
          helpful: st.fb.helpful, easy: st.fb.easy, reuse: st.fb.reuse,
          suggestion: ($("#fbNote").value || "").trim()
        });
        save();
        toast(rc.fbSaved);
        finishThanks();
      });
      $("#fbSkip").addEventListener("click", finishThanks);

      clickHook = function (ev) {
        var sb = ev.target.closest(".sb");
        if (!sb) return;
        st.fb[sb.dataset.k] = +sb.dataset.v;
        paintFb();
      };
    }

    drawForm();
  }

  /* ---------------- 个人记录（按日期查看 / 删除） ---------------- */
  function dayTitle(day) {
    var p = day.split("-"), d = new Date(+p[0], +p[1] - 1, +p[2]);
    var wd = ["周日", "周一", "周二", "周三", "周四", "周五", "周六"][d.getDay()];
    return (+p[0]) + "年" + (+p[1]) + "月" + (+p[2]) + "日 · " + wd;
  }
  function timeHM(ts) {
    return new Date(ts).toLocaleTimeString("zh-CN", { hour: "2-digit", minute: "2-digit" });
  }
  function groupByDay(list) {
    var map = {}, order = [];
    list.slice().sort(function (a, b) { return b.ts - a.ts; }).forEach(function (x) {
      var d = x.day || E.dayKey(x.ts);
      if (!map[d]) { map[d] = []; order.push(d); }
      map[d].push(x);
    });
    return { map: map, order: order };
  }
  function moodTrend() {
    var days = E.lastNDays(14);
    var vals = days.map(function (d) {
      var xs = S.mood.filter(function (m) { return (m.day || E.dayKey(m.ts)) === d; });
      return xs.length ? xs.reduce(function (a, m) { return a + m.mood; }, 0) / xs.length : null;
    });
    if (vals.filter(function (v) { return v !== null; }).length < 2) return "";
    return '<section class="sec"><h2>最近 14 天的心情</h2>' +
      '<p class="hint">每天取平均值：0 非常低落，10 非常愉快。只看自己的变化，不和别人比。</p>' +
      '<div class="card">' + spark(days, vals, null, "最近 14 天每日心情平均值（0 到 10）") + "</div></section>";
  }
  function moodCardHTML(m) {
    var rows = [["事", m.event], ["想", m.think], ["做", m.plan]].filter(function (r) { return r[1]; }).map(function (r) {
      return '<p class="small" style="margin:8px 0 0;white-space:pre-wrap"><span class="rec-tag">' + r[0] + "</span>" + E.esc(r[1]) + "</p>";
    }).join("");
    return '<div class="card rec-item"><div class="row between"><div class="row" style="gap:8px"><span class="pill">心情 ' + m.mood + " / 10</span>" +
      '<span class="tiny">' + timeHM(m.ts) + "</span></div>" +
      '<button class="btn sm ghost" type="button" data-del-mood="' + E.esc(m.id) + '">删</button></div>' + rows + "</div>";
  }
  function groundCardHTML(c) {
    return '<div class="card rec-item"><div class="row between"><div class="row wrap" style="gap:8px"><span class="pill blue">54321 记录卡</span>' +
      '<span class="tiny">' + timeHM(c.ts) + " · 当时觉得可能有帮助 " + c.help + " / 10</span></div>" +
      '<button class="btn sm ghost" type="button" data-del-ground="' + E.esc(c.id) + '">删</button></div>' +
      '<div class="grows" style="margin-top:8px">' + D.ground.steps.map(function (s) {
        var v = (c.items || {})[s.key] || "";
        return '<div class="grow-i"><span class="grow-ic" aria-hidden="true">' + s.icon + '</span><div class="grow"><b class="tiny">' + E.esc(s.title) + "</b>" +
          '<p class="small" style="margin:1px 0 0;white-space:pre-wrap">' + (v ? E.esc(v) : '<span class="muted">（留空）</span>') + "</p></div></div>";
      }).join("") + "</div></div>";
  }

  function vRecords() {
    var mg = groupByDay(S.mood), gg = groupByDay(S.groundCards);
    var total = S.mood.length + S.groundCards.length;
    view.innerHTML =
      '<section class="sec"><div class="card"><p class="small" style="margin:0">个人记录只存在这台设备，不公开、不上传后台。体验反馈单独存放，共 ' + S.feedback.length + " 条。</p>" +
      '<div class="btns" style="margin-top:10px"><a class="btn soft" href="#/record">写一条今天的记录</a><a class="btn ghost" href="#/ground">做 54321 练习</a></div></div></section>' +
      moodTrend() +
      '<section class="sec"><h2>情绪记录（' + S.mood.length + "）</h2>" +
      (S.mood.length ? mg.order.map(function (d) {
        return '<div class="day-group"><h3 class="day-h">' + dayTitle(d) + '</h3><div class="list">' + mg.map[d].map(moodCardHTML).join("") + "</div></div>";
      }).join("") : '<div class="empty">还没有情绪记录。在第四环节滑一下心情、写两句，就会出现在这里。</div>') +
      "</section>" +
      '<section class="sec"><h2>我的54321感官记录卡（' + S.groundCards.length + "）</h2>" +
      (S.groundCards.length ? gg.order.map(function (d) {
        return '<div class="day-group"><h3 class="day-h">' + dayTitle(d) + '</h3><div class="list">' + gg.map[d].map(groundCardHTML).join("") + "</div></div>";
      }).join("") : '<div class="empty">还没有 54321 记录卡。在第三环节走完五步，就会生成一张。</div>') +
      "</section>" +
      (total ? '<p class="tiny" style="text-align:center;padding:0 4px">删除只影响这台设备，删了不能恢复。</p>' : "");

    clickHook = function (ev) {
      var dm = ev.target.closest("[data-del-mood]");
      if (dm) {
        var mid = dm.dataset.delMood;
        openSheet('<h2>删掉这条情绪记录？</h2><p class="small muted">删了不能恢复，只影响这台设备。</p>' +
          '<div class="btns" style="margin-top:12px"><button class="btn warn" id="delMoodGo" type="button">确认删除</button><button class="btn ghost" type="button" data-close>算了</button></div>');
        $("#delMoodGo").addEventListener("click", function () {
          S.mood = S.mood.filter(function (x) { return x.id !== mid; });
          save(); closeSheet(); vRecords(); window.scrollTo(0, 0); toast("已删除");
        });
        return;
      }
      var dg = ev.target.closest("[data-del-ground]");
      if (dg) {
        var gid = dg.dataset.delGround;
        openSheet('<h2>删掉这张 54321 记录卡？</h2><p class="small muted">删了不能恢复，只影响这台设备。</p>' +
          '<div class="btns" style="margin-top:12px"><button class="btn warn" id="delGroundGo" type="button">确认删除</button><button class="btn ghost" type="button" data-close>算了</button></div>');
        $("#delGroundGo").addEventListener("click", function () {
          S.groundCards = S.groundCards.filter(function (x) { return x.id !== gid; });
          save(); closeSheet(); vRecords(); window.scrollTo(0, 0); toast("已删除");
        });
      }
    };
  }


  /* =========================================================
     打断：列表 + 单卡
  ========================================================= */
  function vBreak() {
    var today = E.dayKey();
    var used = S.breaks.filter(function (b) { return E.dayKey(b.ts) === today; });
    var lastCard = used.length ? (D.cards.filter(function (c) { return c.id === used[used.length - 1].cardId; })[0] || {}) : null;
    view.innerHTML =
      '<section class="sec"><div class="card"><strong style="font-size:15px">今天已经打断 ' + used.length + " 次</strong>" +
      '<p class="tiny" style="margin-top:3px">' + (used.length
        ? "最近一次：" + E.esc(lastCard.title || "") + "，" + used[used.length - 1].before + " → " + used[used.length - 1].after + " 分"
        : "从下面挑一张。不用等到最难堪的时候才用。") + "</p>" +
      '<div class="bar" style="margin-top:12px"><i style="width:' + Math.min(used.length / 5 * 100, 100) + '%"></i></div>' +
      '<p class="tiny">一天 3 次就比昨天好，5 次以内都算正常。</p></div></section>' +
      '<section class="sec"><h2>8 张卡</h2><p class="hint">强度 8 以上先做着陆或呼吸，别做要写字的。</p>' +
      '<div class="list">' + D.cards.map(cardItem).join("") + "</div></section>" +
      '<section class="sec"><h2>什么时候用哪张</h2><div class="card"><table style="width:100%;border-collapse:collapse;font-size:13.4px">' +
      [["上课中突然开始绕", "land / count（不出声的两个）"],
      ["放学回家路上反复", "move / place（身体先进）"],
      ["躺床上停不下来", "breath / worrytime（明天再想）"],
      ["一件事想了三遍以上", "camera / next（换机位，再翻译成一个动作）"]].map(function (r) {
        return '<tr><td style="padding:8px 0;border-bottom:1px solid var(--line);color:var(--muted)">' + E.esc(r[0]) +
          '</td><td style="padding:8px 0;border-bottom:1px solid var(--line);text-align:right">' + E.esc(r[1]) + "</td></tr>";
      }).join("") + "</table></div></section>" +
      '<div class="btns"><a class="btn soft" href="#/journal">写下来分流</a><a class="btn ghost" href="#/reset">60 秒重启</a></div>';
    clickHook = null;
  }

  function vCard(id) {
    var c = D.cards.filter(function (x) { return x.id === id; })[0];
    if (!c) { location.hash = "#/break"; return; }
    view.innerHTML =
      '<section class="sec"><div class="card pad-lg"><span class="pill">' + E.esc(c.time) + "</span>" +
      '<h2 style="margin:8px 0 2px;font-size:21px">' + E.esc(c.title) + "</h2>" +
      '<p class="small muted">' + E.esc(c.for) + '</p><p class="why">' + E.esc(c.why) + "</p></div></section>" +
      '<section class="sec"><div class="card"><h2 style="margin:0 0 6px;font-size:15.5px">怎么做</h2>' +
      '<ol class="steps">' + c.steps.map(function (s) { return "<li>" + E.esc(s) + "</li>"; }).join("") + "</ol>" +
      '<div id="toolBox" style="margin-top:14px"></div></div></section>' +
      '<section class="sec"><div class="card"><h2 style="margin:0 0 10px;font-size:15.5px">做完记一下</h2>' +
      '<label class="f">做之前 <b class="pill" id="b4v">5</b></label>' +
      '<input class="slider" type="range" min="0" max="10" value="5" id="before" aria-label="做之前强度">' +
      '<label class="f" style="margin-top:10px">做之后 <b class="pill" id="a4v">5</b></label>' +
      '<input class="slider" type="range" min="0" max="10" value="5" id="after" aria-label="做之后强度">' +
      '<button class="btn" id="record" type="button" style="margin-top:12px">存这一条</button>' +
      '<p class="tiny" style="margin-top:8px">降 1 分也算。别为了数字好看把前面打高。</p></div></section>' +
      '<section class="sec"><div class="card"><h2 style="margin:0 0 6px;font-size:15.5px">依据</h2>' +
      c.refs.map(function (r) { return '<p class="ref">' + E.esc(r) + "</p>"; }).join("") + "</div></section>" +
      '<div class="btns"><a class="btn ghost" href="#/break">换一张</a><a class="btn soft" href="#/talk">边做边聊</a></div>';

    var box = $("#toolBox");
    clearTimers();
    if (c.breath) breathUI(box, c);
    else if (c.id === "worrytime") worryUI(box);
    else if (c.id === "next") nextUI(box);
    else if (c.id === "land") timerUI(box, 120, "2 分钟");
    else timerUI(box, 60, "60 秒");

    var b = $("#before"), a = $("#after");
    b.addEventListener("input", function () { $("#b4v").textContent = b.value; });
    a.addEventListener("input", function () { $("#a4v").textContent = a.value; });
    $("#record").addEventListener("click", function () {
      S.breaks.push({ ts: Date.now(), cardId: c.id, before: +b.value, after: +a.value });
      save();
      enqueue("break", { before: +b.value, after: +a.value, card_id: c.id });
      toast("存下了，降 " + (+b.value - +a.value) + " 分");
      b.value = a.value; $("#b4v").textContent = a.value;
    });
    clickHook = null;
  }

  function timerUI(box, seconds, label) {
    var left = seconds, running = false;
    box.innerHTML = '<div class="ring"><button class="btn sm" id="tbtn" type="button">开始 ' + E.esc(label) + "</button>" +
      '<span class="num" id="tnum">' + fmt(seconds) + '</span><span class="tiny">做完再打分</span></div><div class="bar"><i id="tbar"></i></div>';
    $("#tbtn", box).addEventListener("click", function () {
      var btn = this;
      if (left <= 0) left = seconds;
      running = !running;
      btn.textContent = running ? "暂停" : "继续";
      if (!running) { clearTimers(); btn.textContent = "继续"; return; }
      every(250, function () {
        left = Math.max(0, left - 0.25);
        $("#tnum").textContent = fmt(left);
        $("#tbar").style.width = ((seconds - left) / seconds * 100) + "%";
        if (left === 0) {
          clearTimers(); running = false;
          btn.textContent = "再来一轮";
          toast("时间到，去打分");
        }
      });
    });
  }

  function breathUI(box, c) {
    var b = c.breath, period = b.inhale + b.exhale, left = b.seconds, on = false, t = 0;
    box.innerHTML = '<div class="breath"><div class="orb" id="orb">准备</div></div>' +
      '<div class="row between" style="margin-top:6px"><button class="btn sm" id="bstart" type="button">开始</button>' +
      '<span class="tiny" id="bleft">共 ' + b.seconds + " 秒 · 吸 " + b.inhale + " / 呼 " + b.exhale + "</span></div>";
    var orb = $("#orb", box), inhaling = null;
    $("#bstart", box).addEventListener("click", function () {
      var btn = this;
      on = !on;
      if (left <= 0) { left = b.seconds; }
      btn.textContent = on ? "停下" : "继续";
      if (!on) { clearTimers(); orb.textContent = "暂停"; orb.className = "orb"; return; }
      every(100, function () {
        t += 0.1; left = Math.max(0, left - 0.1);
        var ph = t % period, nowIn = ph < b.inhale;
        if (nowIn !== inhaling) {
          inhaling = nowIn;
          orb.style.transitionDuration = (nowIn ? b.inhale : b.exhale) + "s";
          orb.className = nowIn ? "orb in" : "orb out";
        }
        orb.textContent = nowIn ? "吸气 " + Math.ceil(b.inhale - ph) : "呼气 " + Math.ceil(period - ph);
        $("#bleft").textContent = "剩余 " + Math.ceil(left) + " 秒 · 吸 " + b.inhale + " / 呼 " + b.exhale;
        if (left === 0) { clearTimers(); on = false; orb.textContent = "好了"; orb.className = "orb"; btn.textContent = "再来一轮"; toast("呼吸练习完成，去打分"); }
      });
    });
  }

  function worryUI(box) {
    box.innerHTML = '<label class="f">把“专门想”约在几点</label><div class="row">' +
      '<input type="text" id="wt" style="flex:1"><button class="btn sm" id="wtsave" type="button">存这一页</button></div>' +
      '<p class="tiny" id="wtnote" style="margin-top:6px"></p><div class="divider"></div>' +
      '<label class="f">到点前冒出来的念头：只写一行标题，不展开</label>' +
      '<textarea id="wtlist" rows="5" placeholder="一行一个"></textarea>';
    $("#wt", box).value = S.worry.time;
    $("#wtlist", box).value = S.worry.list;
    function note() {
      $("#wtnote", box).textContent = "当前约定：" + S.worry.time + " · 已记 " +
        S.worry.list.split("\n").filter(function (x) { return x.trim(); }).length + " 条";
    }
    note();
    $("#wtsave", box).addEventListener("click", function () {
      S.worry.time = $("#wt", box).value.trim() || "19:30";
      S.worry.list = $("#wtlist", box).value;
      save(); note(); toast("约好了");
    });
    $("#wtlist", box).addEventListener("input", function () { S.worry.list = this.value; save(); note(); });
  }

  function nextUI(box) {
    var fields = [
      ["fixed", "已经定死了、改不了的部分", "例：分数已经出来了，改不了"],
      ["mine", "还在我手里的部分", "例：剩下两道题、明天怎么跟老师说"],
      ["act", "今天的最小动作（动词 + 时间 + 能判断做完没）", "例：20:30 做 15 分钟，只做前两问"]
    ];
    box.innerHTML = fields.map(function (f) {
      return '<label class="f">' + E.esc(f[1]) + '</label><input type="text" data-k="' + f[0] + '" value="' + E.esc(S.nextCard[f[0]] || "") + '" placeholder="' + E.esc(f[2]) + '" style="margin-bottom:10px">';
    }).join("") + '<button class="btn sm" id="nextcheck" type="button">检查这三句</button><p class="tiny" id="nextout" style="margin-top:8px"></p>';
    $$("input[data-k]", box).forEach(function (inp) {
      inp.addEventListener("input", function () { S.nextCard[inp.dataset.k] = inp.value; save(); });
    });
    $("#nextcheck", box).addEventListener("click", function () {
      var act = S.nextCard.act || "";
      var c = E.classify(act);
      var hasTime = /\d|今天|明天|晚上|上午|下午|点/.test(act);
      $("#nextout", box).innerHTML = !act.trim() ? "第三句还没写。" :
        (c.action.length && hasTime ? "可以 · 抓到「" + c.action.slice(0, 3).map(E.esc).join("、") + "」。放手机，先做 5 分钟。"
          : "还是偏愿望。缺" + (!hasTime ? "时间点" : "动作词") + "，改一下再存。");
      toast(act.trim() ? (c.action.length && hasTime ? "动作成立" : "再具体一点") : "先写第三句");
    });
  }

  /* =========================================================
     记录
  ========================================================= */
  function jRow(j) {
    var cls = j.kind === "repeat" ? "acc" : j.kind === "action" ? "" : "blue";
    var glyph = j.kind === "repeat" ? "↻" : j.kind === "action" ? "→" : "?";
    return '<div class="card item"><div class="glyph' + (j.kind === "repeat" ? " a" : j.kind === "action" ? " b" : "") + '">' + glyph + "</div>" +
      '<div class="grow"><div class="row between"><span class="pill ' + cls + '">' + E.KIND_LABEL[j.kind] + "</span>" +
      '<span class="tiny">' + new Date(j.ts).toLocaleString("zh-CN", { month: "numeric", day: "numeric", hour: "2-digit", minute: "2-digit" }) + "</span></div>" +
      '<p style="color:var(--ink);font-size:14px;margin:6px 0 0;white-space:pre-wrap">' + E.esc(j.text) + "</p>" +
      (j.words && j.words.length ? '<p class="tiny">命中：' + j.words.map(E.esc).join("、") + "</p>" : "") +
      (j.why && j.why.indexOf("陪练") > -1 ? '<p class="tiny">来源：陪练最后一步</p>' : "") +
      '<div class="row wrap" style="gap:8px;margin-top:8px">' +
      '<button class="btn sm ghost" type="button" data-set="' + j.ts + '" data-to="repeat">改成“在重复”</button>' +
      '<button class="btn sm ghost" type="button" data-set="' + j.ts + '" data-to="action">改成“可行动”</button>' +
      '<button class="btn sm ghost" type="button" data-del="' + j.ts + '">删</button></div></div></div>';
  }

  function vJournal() {
    view.innerHTML =
      '<section class="sec"><div class="card"><label class="f" for="jtext">刚才绕了一圈的事，写下来</label>' +
      '<textarea id="jtext" rows="4" placeholder="写得越原样越好，包括你觉得丢人的那句"></textarea>' +
      '<div id="jout" style="margin-top:10px"></div>' +
      '<div class="btns" style="margin-top:10px"><button class="btn" id="jsave" type="button">存进记录</button>' +
      '<a class="btn ghost" href="#/talk">找陪练聊聊</a></div></div></section>' +
      '<section class="sec"><h2>全部记录（' + S.journal.length + " 条）</h2>" +
      '<p class="hint">分类由词表规则给出，命中词直接显示；判得不准可以手动改。</p>' +
      '<div class="list" id="jlist">' + (S.journal.length ? S.journal.slice().reverse().map(jRow).join("") : '<div class="empty">还没有记录。上面写一条，就能看到规则怎么判。</div>') + "</div></section>" +
      '<section class="sec"><details class="fold card"><summary><strong style="font-size:15px">可选 · 4 天表达性书写</strong>' +
      '<span class="tiny">每次 15–20 分钟 · 写了更难受就停</span></summary>' +
      '<div class="list">' + D.writing.map(function (w, i) {
        var done = (S.writing[i] || {}).text;
        return '<div class="card item tap" data-w="' + i + '"><div class="glyph' + (done ? " b" : "") + '">' + (done ? "✓" : w.day) + "</div>" +
          '<div class="grow"><h3>第 ' + w.day + " 天：" + E.esc(w.title) + (done ? ' <span class="pill">写过</span>' : "") + "</h3>" +
          "<p>" + E.esc(w.prompt) + '</p></div><span class="chev">›</span></div>';
      }).join("") + "</div>" +
      '<p class="tiny" style="margin-top:10px">' + E.esc(D.writingNote) + "</p></details></section>";

    var ta = $("#jtext");
    function preview() {
      var t = ta.value;
      if (!t.trim()) { $("#jout").innerHTML = ""; return; }
      var crisis = E.isCrisis(t);
      if (crisis.length) {
        $("#jout").innerHTML = '<span class="pill warn">这些词让我先停下来：' + crisis.map(E.esc).join("、") + "</span>" + crisisHTML();
        return;
      }
      var c = E.classify(t);
      var cls = c.kind === "repeat" ? "acc" : c.kind === "action" ? "" : "blue";
      $("#jout").innerHTML = '<span class="pill ' + cls + '">' + E.KIND_LABEL[c.kind] + "</span> " +
        '<span class="tiny">' + E.esc(c.reason) + "</span>" +
        (c.repeat.length ? '<p class="tiny">重复：' + c.repeat.map(E.esc).join("、") + "</p>" : "") +
        (c.action.length ? '<p class="tiny">行动：' + c.action.map(E.esc).join("、") + "</p>" : "");
    }
    ta.addEventListener("input", preview);
    $("#jsave").addEventListener("click", function () {
      var t = ta.value.trim(); if (!t) { toast("先写两句"); return; }
      var c = E.classify(t);
      S.journal.push({ ts: Date.now(), text: t, kind: c.kind, why: c.reason, words: c.repeat.concat(c.action) });
      save(); ta.value = ""; preview(); vJournal(); toast("已存");
    });

    clickHook = function (ev) {
      var w = ev.target.closest("[data-w]");
      if (w) { openWriting(+w.dataset.w); return; }
      var del = ev.target.closest("[data-del]");
      if (del) {
        var i = S.journal.map(function (x) { return x.ts; }).indexOf(+del.dataset.del);
        if (i > -1) { S.journal.splice(i, 1); save(); vJournal(); }
        return;
      }
      var set = ev.target.closest("[data-set]");
      if (set) {
        var j = S.journal.filter(function (x) { return x.ts === +set.dataset.set; })[0];
        if (j) { j.kind = set.dataset.to; j.why = "手动改成" + E.KIND_LABEL[j.kind]; save(); vJournal(); }
      }
    };
  }

  function openWriting(i) {
    var w = D.writing[i], rec = S.writing[i] || {};
    openSheet('<h2>第 ' + w.day + " 天：" + E.esc(w.title) + '</h2><p class="small muted">' + E.esc(w.prompt) + "</p>" +
      '<textarea id="wtext" rows="10" placeholder="想到什么写什么，不用通顺，不用给别人看">' + E.esc(rec.text || "") + "</textarea>" +
      '<div class="btns" style="margin-top:12px"><button class="btn" id="wsave" type="button">存这一篇</button>' +
      '<button class="btn ghost" type="button" data-close>今天不写</button></div>' +
      '<p class="tiny" style="margin-top:10px">只存在这台设备的 localStorage。写完更难受，先去打断页做 5-4-3-2-1；如果持续变糟，考虑专业帮助。</p>');
    $("#wsave").addEventListener("click", function () {
      S.writing[i] = { day: w.day, title: w.title, text: $("#wtext").value, ts: Date.now() };
      save(); closeSheet(); vJournal(); toast("存下了");
    });
  }

  /* =========================================================
     陪练：AI 对话（DeepSeek / 豆包，经本站云函数转发）+ 本地 5 步流程
  ========================================================= */
  var TALK_MODELS = [
    { id: "deepseek", name: "DeepSeek" },
    { id: "doubao", name: "豆包" },
    { id: "local", name: "本地流程" }
  ];
  var chatStatus = null, chatStatusTried = false;

  function modelLabel(id) {
    var m = TALK_MODELS.filter(function (x) { return x.id === id; })[0];
    return m ? m.name : id;
  }
  function talkModel() {
    var m = S.chatModel;
    if (m !== "deepseek" && m !== "doubao" && m !== "local") m = CFG.apiBase ? "deepseek" : "local";
    return (!CFG.apiBase && m !== "local") ? "local" : m;
  }
  function chatChip(id, model) {
    var off = id !== "local" && CFG.apiBase && chatStatus && chatStatus[id] === false;
    var dim = id !== "local" && !CFG.apiBase;
    return '<button class="chip' + (id === model ? " on" : "") + (dim ? " dim" : "") + '" type="button" data-model="' + id + '">' +
      E.esc(modelLabel(id)) + (off ? " · 未配置" : "") + "</button>";
  }
  function modelNote(model) {
    if (!CFG.apiBase) return "这个地址是 GitHub 静态镜像：只有本地流程（不联网）。AI 对话只在正式站（qoder.zone）可用。";
    if (model === "local") return "本地预设流程：说清事件 → 判重复/新信息 → 换机位 → 一个动作 → 停止信号。不联网、不上传，也不会真的理解你。";
    var base = "AI 模式：你发的消息会经本站云函数转给「" + modelLabel(model) + "」生成回复，不保存到本站服务器；聊天只留在这台设备。它不是真人，也不是治疗师。";
    if (chatStatus && chatStatus[model] === false) return base + " 它目前还没有接上密钥（管理员要在 Sites 设置里填），可以先换一个模型。";
    return base;
  }
  function loadChatStatus() {
    if (!CFG.apiBase || chatStatusTried) return;
    chatStatusTried = true;
    fetch(CFG.apiBase + "/api/chat", { headers: { accept: "application/json" } })
      .then(function (r) { return r.ok ? r.json() : null; })
      .then(function (j) {
        if (!j || !j.models) { chatStatusTried = false; return; }
        chatStatus = j.models;
        var chips = $("#models");
        if (chips) chips.innerHTML = TALK_MODELS.map(function (m) { return chatChip(m.id, talkModel()); }).join("");
        var note = $("#modelNote");
        if (note) note.textContent = modelNote(talkModel());
      })
      .catch(function () { chatStatusTried = false; });
  }

  function vTalk() {
    var model = talkModel();
    if (S.chatModel !== model) S.chatModel = model;
    if (!Array.isArray(S.chat)) S.chat = [];
    loadChatStatus();

    view.innerHTML =
      '<section class="sec"><div class="card"><div class="row between"><strong style="font-size:15px">选一个陪练</strong>' +
      '<button class="btn sm ghost" id="reset" type="button">' + (model === "local" ? "重开" : "清空对话") + "</button></div>" +
      '<div class="chips" id="models" style="margin-top:10px">' + TALK_MODELS.map(function (m) { return chatChip(m.id, model); }).join("") + "</div>" +
      '<p class="tiny" id="modelNote" style="margin:10px 0 0">' + E.esc(modelNote(model)) + "</p></div></section>" +
      '<div class="chat" id="chat"></div>' +
      '<div class="compose"><textarea id="say" rows="1" placeholder="' + (model === "local" ? "接着写……" : "说说刚才那句停不下来的话……") + '"></textarea>' +
      '<button class="btn sm" id="go" type="button" style="width:76px">发送</button></div>';

    var box = $("#chat"), busy = false;
    function attached() { return $("#chat") === box; }
    function bubble(role, text) {
      var d = document.createElement("div");
      d.className = "msg " + role; d.textContent = text;
      box.appendChild(d);
      if (attached()) d.scrollIntoView({ block: "end" });
      return d;
    }
    function pushCoach(role, text) { S.coach.push({ role: role, text: text }); save(); }
    function appendCrisis() {
      var d = document.createElement("div");
      d.className = "crisis"; d.style.maxWidth = "100%";
      d.innerHTML = "<h3>先处理安全，再处理想法</h3><ol>" +
        D.help.steps.map(function (s) { return "<li>" + E.esc(s) + "</li>"; }).join("") + "</ol>" +
        D.help.lines.map(function (l) { return '<a class="hotline" href="' + l.tel + '">' + E.esc(l.num) + "</a>"; }).join("") +
        '<p class="tiny">这段话只存在这台设备，没有发出去。拨号是你手机自己的动作。</p>' +
        '<a class="btn warn" href="#/help" style="margin-top:10px">打开完整求助页</a>';
      box.appendChild(d);
      if (attached()) d.scrollIntoView({ block: "end" });
    }

    /* ---------- 本地流程 ---------- */
    function ask(nodeId) {
      var n = E.coach.nodes[nodeId];
      bubble("them", n.ask);
      if (n.hint) bubble("sys", "示例：" + n.hint);
    }
    function localStep(t) {
      var out = E.coachStep(S.coachState.node, t);
      if (out.finish) {
        bubble("them", out.say); pushCoach("them", out.say);
        S.coachState.done = true;
        S.journal.push({ ts: Date.now(), text: t, kind: E.classify(t).kind, why: "陪练最后一步", words: [] });
        save();
        var link = document.createElement("a");
        link.className = "btn soft"; link.href = "#/journal"; link.textContent = "去看这一轮的记录";
        link.style.maxWidth = "100%"; box.appendChild(link);
        if (attached()) link.scrollIntoView({ block: "end" });
        return;
      }
      if (out.stay) { bubble("them", out.say); pushCoach("them", out.say); return; }
      S.coachState.node = out.node; save();
      bubble("them", out.say);
      if (out.hint) bubble("sys", "示例：" + out.hint);
      pushCoach("them", out.say);
    }

    /* ---------- AI 模式 ---------- */
    function aiSend(t, isRetry) {
      if (!isRetry) {
        S.chat.push({ role: "user", text: t, ts: Date.now() });
        save();
        bubble("me", t);
      }
      busy = true;
      var goBtn = $("#go"); if (goBtn) goBtn.disabled = true;
      var pending = bubble("sys", "正在想…"); pending.classList.add("thinking");
      var msgs = S.chat.filter(function (m) { return m.role === "user" || m.role === "assistant"; })
        .slice(-12).map(function (m) { return { role: m.role, content: m.text }; });
      var ctl = ("AbortController" in window) ? new AbortController() : null;
      var timer = ctl ? setTimeout(function () { ctl.abort(); }, 20000) : null;
      function settle() {
        if (timer) clearTimeout(timer);
        busy = false;
        if (pending && pending.parentNode) pending.parentNode.removeChild(pending);
        var g = $("#go"); if (g) g.disabled = false;
      }
      fetch(CFG.apiBase + "/api/chat", {
        method: "POST", headers: { "content-type": "application/json" },
        body: JSON.stringify({ model: model, messages: msgs }),
        signal: ctl ? ctl.signal : undefined
      }).then(function (res) {
        return res.json().then(function (j) { return { ok: res.ok, status: res.status, j: j || {} }; },
          function () { return { ok: res.ok, status: res.status, j: {} }; });
      }).then(function (r) {
        settle();
        if (r.ok && r.j && r.j.ok && typeof r.j.reply === "string") {
          S.chat.push({ role: "assistant", text: r.j.reply, model: r.j.model || "", ts: Date.now() });
          save();
          bubble("them", r.j.reply);
          if (r.j.safety && r.j.safety.action === "route_help") appendCrisis();
          return;
        }
        aiFail(r.j && r.j.error);
      }).catch(function () { settle(); aiFail("network"); });
    }
    function aiFail(code) {
      var msg;
      if (code === "service_not_configured") msg = "这个模型的密钥还没填好（站点管理员要在 Sites 设置里填 " + (model === "doubao" ? "ARK_API_KEY" : "DEEPSEEK_API_KEY") + "）。可以先换另一个模型，或切到「本地流程」。";
      else if (code === "model_unavailable") msg = "AI 这次没有回话（可能超时、网络不好或额度用完了）。可以点下面再发一次，或切到「本地流程」。";
      else if (code === "invalid_input") msg = "这条消息没发出去（内容为空或太长）。再发一次试试。";
      else msg = "没连上 AI（网络不通或服务暂时不可用）。可以再发一次，或切到「本地流程」。";
      bubble("sys", msg);
      var btn = document.createElement("button");
      btn.type = "button"; btn.className = "btn sm ghost"; btn.textContent = "再发一次";
      btn.style.margin = "6px auto 0"; btn.style.display = "block";
      btn.addEventListener("click", function () {
        if (busy) return;
        var last = S.chat[S.chat.length - 1];
        if (last && last.role === "user") aiSend(last.text, true);
      });
      box.appendChild(btn);
      if (attached()) btn.scrollIntoView({ block: "end" });
    }

    /* ---------- 开屏 ---------- */
    if (model === "local") {
      if (!S.coach.length) {
        bubble("sys", "这是本地预设流程，不是 AI，也不是治疗师。命中危机词时它会立刻把求助页推给你，不再往下问。");
        pushCoach("sys", "（新开始一轮）");
        ask("s1");
      } else {
        S.coach.forEach(function (m) { bubble(m.role, m.text); });
        if (!S.coachState.done) ask(S.coachState.node);
        else bubble("sys", "这一轮已经走到“一个动作 + 停止信号”。做完动作可以重开一轮，或去记录里看这一轮。");
      }
    } else {
      if (!S.chat.length) {
        bubble("sys", "AI 陪练不是真人、不是治疗师，也不能替代你身边的成年人。它能听你说，然后一次只往前推一小步。");
        bubble("sys", "例：考砸了，我是不是就是不行，越想越停不下来");
      } else {
        S.chat.forEach(function (m) { bubble(m.role === "user" ? "me" : "them", m.text); });
      }
      if (chatStatus && chatStatus[model] === false) bubble("sys", modelLabel(model) + " 还没有接上密钥，现在发送会失败。可以先换另一个模型，或切到「本地流程」。");
    }

    function send() {
      var ta = $("#say"), t = ta.value.trim();
      if (!t || busy) return;
      ta.value = "";
      var crisis = E.isCrisis(t);
      if (model === "local") {
        bubble("me", t); pushCoach("me", t);
        if (crisis.length) {
          bubble("sys", "我停在这里，不接着问下去了。");
          pushCoach("sys", "（命中危机词：" + crisis.join("、") + "）");
          appendCrisis();
          return;
        }
        localStep(t);
        return;
      }
      // AI 模式：命中危机词的话不发出去，也不进历史
      if (crisis.length) {
        bubble("me", t);
        bubble("sys", "我停在这里，不接着问下去了。这段话没有发出去。");
        appendCrisis();
        return;
      }
      aiSend(t, false);
    }
    $("#go").addEventListener("click", send);
    $("#say").addEventListener("keydown", function (e) { if (e.key === "Enter" && !e.shiftKey && !e.isComposing) { e.preventDefault(); send(); } });
    $("#models").addEventListener("click", function (ev) {
      var b = ev.target.closest(".chip[data-model]"); if (!b) return;
      var id = b.dataset.model;
      if (!CFG.apiBase && id !== "local") { toast("这个地址是静态镜像，AI 对话只在正式站可用"); return; }
      if (busy) { toast("等这条回复出来再切换"); return; }
      S.chatModel = id; save(); vTalk();
    });
    $("#reset").addEventListener("click", function () {
      if (busy) { toast("等这条回复出来再操作"); return; }
      if (model === "local") { S.coach = []; S.coachState = { node: "s1", done: false }; save(); vTalk(); toast("重开一轮"); }
      else { S.chat = []; save(); vTalk(); toast("对话已清空"); }
    });
    clickHook = null;
  }

  /* =========================================================
     我的 / 求助 / 家长 / 来源 / 隐私
  ========================================================= */
  function vMore() {
    var cfg = window.RUMI_CONFIG || {};
    var jr = S.journey || {};
    var done = [!!jr.rrs, !!jr.identify, S.groundCards.length > 0, S.mood.length > 0 || S.feedback.length > 0];
    var doneStages = done.filter(Boolean).length;
    var nextHref = !done[0] ? "#/scale" : !done[1] ? "#/identify" : !done[2] ? "#/ground" : "#/record";
    var nextName = !done[0] ? "第一环节 · 反刍思维自测" : !done[1] ? "第二环节 · 反刍思维识别" : !done[2] ? "第三环节 · 54321 感官接地" : "第四环节 · 记录与反馈";
    var c = { breaks: S.breaks.length, journal: S.journal.length, ground: S.groundCards.length, mood: S.mood.length, fb: S.feedback.length,
      me: S.coach.filter(function (m) { return m.role === "me"; }).length + S.chat.filter(function (m) { return m.role === "user"; }).length,
      resets: (S.resets && S.resets.total) || 0 };
    var earned = E.resetBadges(S.resets);
    var earnedIds = earned.map(function (b) { return b.id; });
    view.innerHTML =
      '<section class="sec"><div class="card"><div class="row between"><div><strong style="font-size:16px">这台设备上的数据</strong>' +
      '<p class="tiny" style="margin-top:4px">探索 ' + doneStages + "/4 环节 · 情绪记录 " + c.mood + " · 54321 卡 " + c.ground + " · 反馈 " + c.fb + " · 打断 " + c.breaks + " · 陪练发言 " + c.me + " · 重启 " + c.resets + " 次</p></div>" +
      '<span class="pill" style="flex:none">' + (doneStages === 4 ? "完成探索" : doneStages > 0 ? "进行中" : "空") + "</span></div>" +
      '<div class="bar" style="margin-top:12px"><i style="width:' + (doneStages / 4 * 100) + '%"></i></div>' +
      '<p class="tiny">四个环节都走过一遍，算一轮完整探索；所有内容都只在这台设备上。</p>' +
      (doneStages < 4 ? '<a class="btn soft" href="' + nextHref + '" style="margin-top:12px">' + (doneStages ? "接着做：" + E.esc(nextName) : "开始探索四环节") + "</a>" : "") +
      "</div></section>" +
      '<section class="sec"><div class="card"><div class="row between"><strong style="font-size:15.5px">60 秒重启</strong>' +
      '<span class="pill">★ × ' + c.resets + "</span></div>" +
      '<p class="tiny" style="margin-top:4px">每完成一次 +1 颗专注星星；同一方式做到 3 次点亮称号。</p>' +
      '<div class="badges">' + RS.badges.map(function (b) {
        var on = earnedIds.indexOf(b.id) !== -1;
        return '<span class="bgd' + (on ? " on" : "") + '" title="' + E.esc(b.note) + '">' + (on ? "★ " : "") + E.esc(b.name) + "</span>";
      }).join("") + "</div>" +
      '<a class="btn soft" href="#/reset" style="margin-top:12px">现在按一下暂停键</a></div></section>' +
      '<section class="sec"><div class="list">' +
      menu("#/records", "记", "个人记录", "按日期查看或删除情绪记录与 54321 记录卡", "b") +
      menu("#/", "◎", "探索四环节", "自测 → 识别 → 54321 → 记录与反馈", "b") +
      menu("#/journal", "✎", "写下来分流", "把一句话分成“在重复 / 可行动” · 全部记录与表达性书写", "b") +
      menu("#/what", "？", "反刍是什么", "两个具体例子 + 三个当场判断的问题", "b") +
      menu("#/help", "热", "求助与热线", "现在就打 · 也教怎么判断该不该找专业帮助", "a") +
      menu("#/parents", "长", "家长 / 老师怎么说", "别陪着一起绕圈（共同反刍）", "b") +
      menu("#/privacy", "隐", "数据与隐私",
        cfg.apiBase ? (S.upload ? "匿名数字上报：已开启 · AI 陪练会联网 · 可在这一页关掉" : "匿名数字上报：已关闭 · AI 陪练会联网 · 其余都在本机")
          : "未配置后端 · 纯本地") +
      menu("#/sources", "※", "来源与局限", "每句话的出处，以及做不到什么") +
      "</div></section>" +
      (cfg.apiBase ? '<section class="sec"><h2>全站匿名趋势</h2><div class="card" id="siteTrend">' + siteTrendPlaceholder() + "</div></section>" : "") +
      '<section class="sec"><div class="card"><h2 style="margin:0 0 6px;font-size:15.5px">这个工具在做什么</h2>' +
      '<p class="small">反刍（rumination）指反复想负面事件的原因、含义和后果，而不去解决问题。它会让情绪低得更久，也和青少年的抑郁、焦虑症状相关。' +
      "四个探索环节陪你走一遍“了解 → 识别 → 安顿 → 记录”；停不下来时，还有 8 张当场能做的打断卡、60 秒重启和陪练。</p>" +
      '<p class="tiny" style="margin-top:8px">中科院心理所《中国国民心理健康发展报告（2019—2020）》：青少年抑郁症状检出率 24.6%（重度 7.4%）；小学约一成、初中约三成、高中接近四成。这是筛查阳性率，不等于确诊。</p></div></section>';
    clickHook = null;
    if (cfg.apiBase) renderSiteTrend();
  }

  function vHelp() {
    view.innerHTML = '<section class="sec">' + crisisHTML() + "</section>" +
      '<section class="sec"><div class="card"><h2 style="margin:0 0 6px;font-size:15.5px">打不通 / 不想打电话时</h2><ul class="steps">' +
      "<li>去学校心理咨询室，或直接跟班主任说一句“我需要心理老师”</li>" +
      "<li>拨 12356 时可以问本地的青少年心理资源在哪、怎么挂号</li>" +
      "<li>三甲医院精神科/心理科、当地精神卫生中心，都可以自己挂号</li>" +
      '<li>先在「写下来分流」里写一句“我现在最害怕的是……”，然后把这段给一个成年人看，比组织语言更省事</li></ul></div></section>' +
      '<section class="sec"><div class="card"><h2 style="margin:0 0 6px;font-size:15.5px">什么时候该找专业帮助</h2><ul class="steps">' +
      "<li>情绪低落或停不下来的想，连续两周以上</li><li>睡眠、吃饭、上学受到明显影响</li>" +
      "<li>出现自伤念头，或开始安排东西、写像告别的话</li><li>朋友全断了、原来喜欢的事也不做了</li></ul>" +
      '<p class="tiny">以上任一条成立，都不该只靠这个工具。这里没有“严重到才能求助”的门槛。</p></div></section>';
    clickHook = null;
  }

  function vParents() {
    var p = D.parent;
    view.innerHTML =
      '<section class="sec"><div class="card"><p class="small">' + E.esc(p.intro) + "</p></div></section>" +
      '<section class="sec"><h2>先别说这三句</h2><div class="list">' + p.dont.map(function (x) {
        return '<div class="card item"><div class="glyph a">✕</div><div class="grow"><h3>' + E.esc(x.t) + "</h3><p>" + E.esc(x.w) + "</p></div></div>";
      }).join("") + "</div></section>" +
      '<section class="sec"><h2>有用的动作</h2><div class="list">' + p.do.map(function (x) {
        return '<div class="card item"><div class="glyph b">✓</div><div class="grow"><h3>' + E.esc(x.t) + "</h3><p>" + E.esc(x.w) + "</p></div></div>";
      }).join("") + "</div></section>" +
      '<section class="sec"><div class="card"><h2 style="margin:0 0 6px;font-size:15.5px">孩子可能在反刍的信号</h2><ul class="steps">' +
      p.signs.map(function (s) { return "<li>" + E.esc(s) + "</li>"; }).join("") + "</ul></div></section>" +
      '<div class="btns"><a class="btn soft" href="#/help">求助入口</a><a class="btn ghost" href="#/sources">证据来源</a></div>';
    clickHook = null;
  }

  function vSources() {
    view.innerHTML =
      '<section class="sec"><h2>引用</h2><div class="list">' + D.sources.map(function (s) {
        return '<div class="card"><p style="margin:0;font-size:13.6px">' + E.esc(s.t) + "</p>" +
          '<p class="tiny" style="margin-top:5px">' + E.esc(s.w) + "</p>" + (s.u ? '<p style="margin:6px 0 0"><a href="' + s.u + '" target="_blank" rel="noopener">打开 ↗</a></p>' : "") + "</div>";
      }).join("") + "</div></section>" +
      '<section class="sec"><h2>做不到什么</h2><div class="card stack">' +
      D.limits.map(function (l) { return '<p class="small" style="margin:0">' + E.esc(l) + "</p>"; }).join("") + "</div></section>" +
      '<section class="sec"><div class="card"><h2 style="margin:0 0 6px;font-size:15.5px">词表（唯一会“判断”的东西）</h2>' +
      '<p class="tiny">重复标记：' + D.lexicon.repeat.join("、") + "</p>" +
      '<p class="tiny" style="margin-top:6px">行动标记：' + D.lexicon.action.join("、") + "</p>" +
      '<p class="tiny" style="margin-top:6px">危机词：' + D.crisisWords.join("、") + "</p>" +
      '<p class="ref">它不懂语义、也不学习，只做字符串包含匹配。判得不准就在「写下来分流」里改——这条路径本来就是设计的一部分。</p></div></section>';
    clickHook = null;
  }

  function vPrivacy() {
    var pCount = getPending().length;
    view.innerHTML =
      '<section class="sec"><div class="card"><h2 style="margin:0 0 6px;font-size:16px">默认：一切都在这台设备</h2>' +
      '<p class="small">自测答案、识别答题、54321 记录卡、情绪记录、体验反馈、打断记录、日志、书写、对话全部存在浏览器 localStorage（键名 <kbd>' + E.esc(K) + "</kbd>）。" +
      "没有账号、没有埋点、没有第三方脚本或 CDN。</p>" +
      (CFG.apiBase
        ? '<div class="switch" style="margin-top:14px"><input type="checkbox" id="upSwitch" ' + (S.upload ? "checked" : "") +
          ' aria-label="匿名数字上报开关"><div class="grow"><strong style="font-size:15px">匿名数字上报：' +
          (S.upload ? "已开启" : "已关闭") + "</strong>" +
          '<p class="tiny" style="margin-top:2px">开了之后，只把下面这几样数字发给本站后端；关了就一个字节都不发。</p></div></div>' +
          '<p class="tiny" style="margin-top:12px">匿名上报会发：日期、卡片编号、打断前后各几分、一个随机设备代号（<code>' + E.esc(deviceId().slice(0, 8)) + "…</code>）。<br>" +
          "匿名上报不会发：你写的任何文字、自测答案、识别答题、54321 记录、情绪记录、体验反馈、日志、书写、量表、陪练与 AI 对话内容、姓名、手机号、位置、通讯录。命中危机词的那一次即使开着也不发。</p>" +
          '<p class="tiny" style="margin-top:8px">后端只保留 30 天；全站汇总按人·日合并，开启上传的设备不足 5 台时不生成分组数字。' +
          (pCount ? "当前有 " + pCount + " 条在等设备联网补发。" : "当前没有待补发的数据。") + "</p>" +
          '<div class="btns" style="margin-top:12px"><a class="btn ghost" href="admin.html">看全站汇总页</a>' +
          '<button class="btn soft" id="dropPend" type="button">清掉待补发队列</button></div>'
        : '<p class="tiny" style="margin-top:8px">后端状态：这个地址（' + E.esc(location.hostname) + "）是静态演示，没有上报通道，页面不会发出任何网络请求。</p>") +
      "</div></section>" +
      '<section class="sec"><div class="list">' +
      '<div class="card item tap" id="exp"><div class="glyph">↓</div><div class="grow"><h3>导出成 JSON</h3><p>复制全部数据，自己存一份</p></div></div>' +
      '<div class="card item tap" id="imp"><div class="glyph a">↑</div><div class="grow"><h3>导入 / 换手机</h3><p>粘贴之前导出的 JSON</p></div></div>' +
      '<div class="card item tap" id="clr"><div class="glyph a">✕</div><div class="grow"><h3>立刻清空全部数据</h3><p>含设备代号与待补发队列，不可撤销</p></div></div>' +
      '<a class="card item tap" href="#/help"><div class="glyph b">☏</div><div class="grow"><h3>如果现在很难受</h3><p>求助入口</p></div></a>' +
      "</div></section>" +
      '<section class="sec"><div class="card"><h2 style="margin:0 0 6px;font-size:15.5px">AI 陪练会联网，其它功能不会</h2>' +
      (CFG.apiBase
        ? '<p class="small">在「陪练」里选 DeepSeek 或豆包时，你发出的每句话会经本站后端转给对应的大模型服务商，用来生成回复。本站后端不保存对话内容，但模型服务商会按其规则处理请求。回复由 AI 生成，不是真人，也不是治疗师，可能说错；别把它当诊断，也别在对话里写真实姓名、学校、电话这些能认出你的信息。</p>' +
          '<p class="tiny" style="margin-top:8px">命中危机词（如“不想活”）的那一句会在你手机上被拦下，不发出去，只引导你找真人和 12356。选「本地流程」就一个字节都不发，只是预设脚本。</p>'
        : '<p class="small">这个地址是纯静态镜像，没有 AI 通道：「陪练」只有本地流程（预设脚本，不联网、不上传）。AI 对话只在正式站 <a href="https://rumi-break-t3tamdheczu.qoder.zone/" target="_blank" rel="noopener">rumi-break-t3tamdheczu.qoder.zone</a> 可用。</p>') +
      "</div></section>" +
      '<section class="sec"><div class="card"><h2 style="margin:0 0 6px;font-size:15.5px">为什么坚持本地存</h2>' +
      '<p class="small">反刍的内容往往是一个孩子最不愿被别人看到的那部分。把它默认写进云端，等于让工具本身变成风险来源。所以上报是关的，要你自己开；开也只走数字。唯一会联网的文字，是你主动在 AI 陪练里发给大模型的那几句。</p>' +
      '<p class="tiny" style="margin-top:8px">后端代码在本仓库 <code>functions/</code> + <code>schema.sql</code>，另一条自建路径（阿里云函数计算）在 <code>docs/BACKEND-ALIYUN.md</code>。</p></div></section>';

    var sw = $("#upSwitch");
    if (sw) sw.addEventListener("change", function () {
      S.upload = !!sw.checked; save();
      sw.parentNode.querySelector("strong").textContent = "匿名数字上报：" + (S.upload ? "已开启" : "已关闭");
      toast(S.upload ? "已开启：只发数字" : "已关闭：不再发出任何数据");
      if (S.upload) flush();
    });
    var dp = $("#dropPend");
    if (dp) dp.addEventListener("click", function () { setPending([]); vPrivacy(); toast("待补发队列已清空"); });

    $("#exp").addEventListener("click", function () {
      var txt = JSON.stringify(S, null, 2);
      openSheet('<h2>导出</h2><p class="small muted">全选下面这段，自己存好。</p><textarea id="expt" rows="12">' + E.esc(txt) + "</textarea>");
      var done = false;
      try { navigator.clipboard.writeText(txt).then(function () { toast("已复制到剪贴板"); }, function () { toast("已展开，手动复制"); }); done = true; } catch (e) { }
      if (!done) toast("已展开，手动复制");
    });
    $("#imp").addEventListener("click", function () {
      openSheet('<h2>导入</h2><textarea id="impt" rows="12" placeholder="粘贴 JSON"></textarea>' +
        '<button class="btn warn" id="impgo" type="button" style="margin-top:12px">覆盖本机数据</button>');
      $("#impgo").addEventListener("click", function () {
        try {
          var obj = JSON.parse($("#impt").value);
          if (!obj || typeof obj !== "object" || !Array.isArray(obj.checks) || !Array.isArray(obj.breaks)) throw new Error("bad");
          obj = fillDefaults(obj, blank());
          // 上传开关只认这台设备上的这次操作，不从粘贴的 JSON 里继承。
          obj.upload = false;
          S = obj; save(); closeSheet(); location.hash = "#/"; toast("导入成功 · 上报仍是关闭状态");
        } catch (e) { toast("格式不对，没动你的数据"); }
      });
    });
    $("#clr").addEventListener("click", function () {
      openSheet('<h2>确认清空？</h2><p class="small">这会删掉这台设备上本工具的全部记录：自测、识别答题、54321 记录卡、情绪记录与体验反馈、打断、日志、书写、对话，以及随机设备代号和还没发出去的补发队列。删完不能恢复。</p>' +
        '<button class="btn warn" id="clrgo" type="button" style="margin-top:12px">确认清空</button>');
      $("#clrgo").addEventListener("click", function () {
        S = blank(); save(); setPending([]); closeSheet(); location.hash = "#/"; toast("已清空");
      });
    });
    clickHook = null;
  }

  /* =========================================================
     反刍是什么（科普页）
  ========================================================= */
  function vWhat() {
    var w = D.rumination;
    view.innerHTML =
      '<section class="sec"><div class="card pad-lg"><span class="pill">30 秒读完</span>' +
      '<h2 style="margin:8px 0 6px;font-size:20px">反刍不是“想太多”</h2>' +
      '<p class="small">' + E.esc(w.lede) + "</p>" +
      '<p class="why">' + E.esc(w.why) + "</p></div></section>" +
      '<section class="sec"><h2>两个具体例子</h2><div class="list">' + w.cases.map(function (c) {
        return '<div class="card"><h3 style="margin:0 0 6px;font-size:15.5px">' + E.esc(c.t) + "</h3>" +
          '<p class="small" style="margin:0">' + E.esc(c.body) + "</p>" +
          '<p class="tiny" style="margin-top:8px">' + E.esc(c.alt) + "</p></div>";
      }).join("") + "</div></section>" +
      '<section class="sec"><h2>三个问题，当场判断</h2><div class="card stack">' +
      w.check.map(function (q, i) { return '<p class="small" style="margin:0">' + (i + 1) + ". " + E.esc(q) + "</p>"; }).join("") +
      '<p class="tiny" style="margin:0">' + E.esc(w.checkNote) + "</p></div></section>" +
      '<section class="sec"><h2>' + E.esc(w.next) + '</h2><div class="btns">' +
      '<a class="btn" href="#/">去探索四环节</a><a class="btn ghost" href="#/break">看 8 张卡</a></div></section>' +
      '<p class="tiny" style="padding:0 2px">这一页只讲“怎么认出来”。它能做什么、不能做什么，在 <a href="#/sources">来源与局限</a>。</p>';
    clickHook = null;
  }

  /* =========================================================
     60 秒重启：开场 → 清空缓存 → 三选一 → 星星与称号
     全程本地，不联网、不上传；完成的次数只记在这台设备
  ========================================================= */
  var RS = D.reset;

  function vReset() {
    document.body.classList.add("imm-on");
    view.innerHTML = '<div class="imm" id="imm">' +
      '<div class="imm-top"><span class="imm-brand">' + E.esc(RS.trigger) + ' · 60 秒</span>' +
      '<a class="imm-close" href="#/break" aria-label="退出重启">×</a></div>' +
      '<div class="imm-body" id="immBody"></div><div class="imm-foot" id="immFoot"></div></div>';
    $("#imm").addEventListener("click", function (ev) {
      var m = ev.target.closest("[data-mode]");
      if (m) { immLoading(m.dataset.mode); return; }
      if (ev.target.closest("[data-again]")) resetOpening();
    });
    resetOpening();
    clickHook = null;
  }

  function immParts() { return { body: $("#immBody"), foot: $("#immFoot") }; }

  function resetOpening() {
    var p = immParts(), earned = E.resetBadges(S.resets).length;
    p.body.innerHTML =
      '<p class="imm-kicker">' + E.esc(RS.open) + "</p>" +
      '<h2 class="imm-choose">' + E.esc(RS.choose) + "</h2>" +
      '<div class="modes">' + RS.modes.map(function (m) {
        return '<button class="mode" type="button" data-mode="' + m.id + '">' +
          '<span class="mode-glyph">' + E.esc(m.glyph) + "</span>" +
          '<span class="mode-main"><strong>' + E.esc(m.name) + "</strong>" +
          "<span>" + E.esc(m.for) + "</span><i>" + E.esc(m.how) + "</i></span>" +
          '<span class="chev">›</span></button>';
      }).join("") + "</div>" +
      '<p class="imm-note">已点亮 <b>' + earned + "</b>/" + RS.badges.length + " 个称号 · 每完成一次 +1 颗专注星星</p>";
    p.foot.innerHTML = '<a class="btn ghost" href="#/break">先不用了，去打断页</a>';
  }

  function immLoading(mode) {
    var p = immParts();
    p.body.innerHTML = '<div class="imm-loading"><div class="water"><i></i></div><p>' + E.esc(RS.loading) + "</p></div>";
    p.foot.innerHTML = "";
    later(2300, function () {
      if (!$("#immBody")) return;
      if (mode === "scratch") immScratch();
      else if (mode === "breath") immBreath();
      else immLanding();
    });
  }

  function immScratch() {
    var p = immParts(), m = RS.scratch;
    p.body.innerHTML =
      '<p class="imm-lead">' + E.esc(RS.modes[0].lead) + "</p>" +
      '<div class="scratch" id="scr"><div class="sky"><span class="sun"></span><i class="cl c1"></i><i class="cl c2"></i><i class="cl c3"></i></div>' +
      '<canvas id="sk" aria-label="按住来回擦，擦掉灰色乱码"></canvas></div>' +
      '<div class="bar" style="margin-top:14px"><i id="sbar"></i></div>' +
      '<p class="tiny" style="text-align:center" id="spct">擦掉 0%</p>';
    p.foot.innerHTML = '<a class="imm-escape" href="#/break">先不做了，去打断页</a>';

    var cv = $("#sk"), ctx = cv.getContext("2d"), wrap = $("#scr");
    var cols = 14, rows = 20, grid = [], pct = 0, done = false;
    var W = wrap.clientWidth, H = wrap.clientHeight;
    var dpr = Math.min(window.devicePixelRatio || 1, 2);
    cv.width = Math.round(W * dpr); cv.height = Math.round(H * dpr);
    cv.style.width = W + "px"; cv.style.height = H + "px";
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    ctx.fillStyle = "#2A2420"; ctx.fillRect(0, 0, W, H);
    var chars = "▓▒░█▚▞#%&@*+=/\\|<>";
    for (var i = 0; i < 280; i++) {
      var x = Math.random() * W, y = Math.random() * H;
      var g = 90 + Math.floor(Math.random() * 75);
      ctx.fillStyle = "rgba(" + (g + 8) + "," + (g + 4) + "," + (g - 4) + ",.9)";
      if (Math.random() < .55) ctx.fillRect(x, y, 6 + Math.random() * 24, 4 + Math.random() * 10);
      else { ctx.font = (10 + Math.floor(Math.random() * 16)) + "px monospace"; ctx.fillText(chars[Math.floor(Math.random() * chars.length)], x, y); }
    }
    for (var r = 0; r < rows; r++) { var line = []; for (var c = 0; c < cols; c++) line.push(0); grid.push(line); }

    var on = false, last = null;
    function at(ev) { var b = cv.getBoundingClientRect(); return { x: ev.clientX - b.left, y: ev.clientY - b.top }; }
    function rub(pt) {
      ctx.globalCompositeOperation = "destination-out";
      ctx.lineWidth = 58; ctx.lineCap = "round"; ctx.lineJoin = "round";
      if (last) { ctx.beginPath(); ctx.moveTo(last.x, last.y); ctx.lineTo(pt.x, pt.y); ctx.stroke(); }
      else { ctx.beginPath(); ctx.arc(pt.x, pt.y, 29, 0, Math.PI * 2); ctx.fill(); }
      last = pt;
      var gx = Math.floor(pt.x / W * cols), gy = Math.floor(pt.y / H * rows);
      for (var dy = -1; dy <= 1; dy++) for (var dx = -1; dx <= 1; dx++) {
        if (grid[gy + dy] && grid[gy + dy][gx + dx] !== undefined) grid[gy + dy][gx + dx] = 1;
      }
      var hit = 0;
      for (var r2 = 0; r2 < rows; r2++) for (var c2 = 0; c2 < cols; c2++) hit += grid[r2][c2];
      pct = Math.round(hit / (cols * rows) * 100);
      $("#sbar").style.width = Math.min(pct, 100) + "%";
      $("#spct").textContent = "擦掉 " + pct + "%";
      if (pct >= 72 && !done) {
        done = true; last = null;
        cv.classList.add("clear");
        $("#spct").textContent = m.done;
        later(750, function () { immFinish("scratch"); });
      }
    }
    cv.addEventListener("pointerdown", function (ev) {
      ev.preventDefault(); on = true; last = null;
      if (cv.setPointerCapture) { try { cv.setPointerCapture(ev.pointerId); } catch (e) { } }
      rub(at(ev));
    });
    cv.addEventListener("pointermove", function (ev) { if (on) rub(at(ev)); });
    ["pointerup", "pointercancel", "pointerleave"].forEach(function (t) {
      cv.addEventListener(t, function () { on = false; last = null; });
    });
  }

  function immBreath() {
    var p = immParts(), b = RS.breath, m = RS.modes[1];
    p.body.innerHTML =
      '<p class="imm-lead">' + E.esc(m.lead) + "</p>" +
      '<div class="sea"><i class="bub b1"></i><i class="bub b2"></i><i class="bub b3"></i><i class="bub b4"></i>' +
      '<button class="bigbub" id="bub" type="button"><span id="bubTxt">按住</span></button></div>' +
      '<p class="imm-kicker" id="bphase"></p>';
    p.foot.innerHTML = '<a class="imm-escape" href="#/break">先不做了，去打断页</a>';

    var bub = $("#bub"), txt = $("#bubTxt"), phase = $("#bphase");
    // 按墙钟算按压时长：后台标签页会把 setInterval 降到 1s，逐次累加 0.1 会算慢
    var t0 = 0, held = 0, down = false, busy = false, cycles = 0, ticking = false;
    function say(html) { phase.innerHTML = html; }
    function idleLine() {
      say("按住 " + b.inhale + " 秒吸气，松开 " + b.exhale + " 秒呼气 · 已做 <b>" + cycles + "</b>/" + b.cycles + " 轮");
    }
    idleLine();

    bub.addEventListener("pointerdown", function (ev) {
      ev.preventDefault();
      if (busy || down) return;
      down = true; held = 0; t0 = Date.now();
      bub.style.transitionDuration = (b.inhale - .2) + "s";
      bub.style.transform = "scale(1.5)";
      txt.textContent = "吸气";
      if (ticking) return;
      ticking = true;
      every(100, function () {
        if (!down) return;
        held = (Date.now() - t0) / 1000;
        txt.textContent = "吸气 " + Math.max(1, Math.ceil(b.inhale - held));
        if (held > b.maxHold) {
          down = false; busy = true;
          bub.style.transitionDuration = "0s";
          bub.style.transform = "";
          bub.classList.add("pop");
          toast(b.tooLong);
          say("没关系，重新来：按住吸气，松开呼气。");
          later(750, function () {
            bub.classList.remove("pop"); busy = false; txt.textContent = "按住"; idleLine();
          });
        }
      });
    });

    function release() {
      if (!down) return;
      down = false;
      held = (Date.now() - t0) / 1000;
      if (held < .8) {
        bub.style.transitionDuration = ".4s";
        bub.style.transform = "";
        txt.textContent = "按住";
        toast(b.short);
        return;
      }
      busy = true;
      bub.style.transitionDuration = (b.exhale - .2) + "s";
      bub.style.transform = "scale(.72)";
      txt.textContent = "呼气";
      cycles++;
      say("呼气 " + b.exhale + " 秒… · 已做 <b>" + cycles + "</b>/" + b.cycles + " 轮");
      later(6200, function () {
        bub.style.transitionDuration = ".3s";
        bub.style.transform = "";
        busy = false;
        if (cycles >= b.cycles) { immFinish("breath"); return; }
        txt.textContent = "按住";
        say("很好。下一轮：按住 " + b.inhale + " 秒吸气，松开 " + b.exhale + " 秒呼气 · 已做 <b>" + cycles + "</b>/" + b.cycles + " 轮");
      });
    }
    bub.addEventListener("pointerup", release);
    bub.addEventListener("pointercancel", release);
    bub.addEventListener("pointerleave", release);
  }

  function immLanding() {
    var p = immParts(), steps = RS.steps, i = 0, secs = RS.stepSeconds;
    p.foot.innerHTML = '<a class="imm-escape" href="#/break">先不做了，去打断页</a>';
    function draw() {
      var s = steps[i];
      p.body.innerHTML =
        '<div class="dash"><span>感官降落</span><b>' + (i + 1) + " / " + steps.length + "</b></div>" +
        '<div class="dash-seg">' + steps.map(function (x, k) {
          return "<i" + (k < i ? ' class="on"' : k === i ? ' class="now"' : "") + "></i>";
        }).join("") + "</div>" +
        '<div class="land-card"><div class="land-n">' + s.n + '</div><div class="land-sense">' + E.esc(s.sense) + "</div>" +
        '<h2>' + E.esc(s.ask) + '</h2><p class="imm-kicker">' + E.esc(s.hint) + "</p></div>" +
        '<div class="bar"><i id="lbar" style="width:100%"></i></div>' +
        '<p class="tiny" id="ltip" style="text-align:center">慢慢来，找到了再点</p>' +
        '<button class="btn" id="lnext" type="button">' + E.esc(s.btn) + "</button>";
      var left = secs;
      $("#lnext").addEventListener("click", next);
      every(1000, function () {
        left = Math.max(0, left - 1);
        var bar = $("#lbar");
        if (!bar) return;
        bar.style.width = (left / secs * 100) + "%";
        if (left === 0) $("#ltip").textContent = "时间到也没关系——什么时候找到，什么时候点";
      });
    }
    function next() {
      i++;
      if (i >= steps.length) { immFinish("landing"); return; }
      clearTimers();
      draw();
    }
    draw();
  }

  function immFinish(mode) {
    var r = S.resets;
    r.total = (r.total || 0) + 1;
    r.byMode = r.byMode || {};
    r.byMode[mode] = (r.byMode[mode] || 0) + 1;
    r.badges = r.badges || [];
    var now = E.resetBadges(r);
    var fresh = now.filter(function (b) { return r.badges.indexOf(b.id) === -1; });
    fresh.forEach(function (b) { r.badges.push(b.id); });
    save();

    var p = immParts();
    p.body.innerHTML =
      '<div class="finish"><div class="flashlight"></div><div class="starfall">★</div>' +
      '<h2 class="finish-title">' + E.esc(RS.end.title) + "</h2>" +
      '<p class="finish-star">' + E.esc(RS.end.star) + "</p>" +
      (fresh.length ? '<p class="finish-badge">新称号 · ' + fresh.map(function (b) { return E.esc(b.name); }).join("、") + "</p>" : "") +
      '<blockquote class="finish-speech">' + E.esc(RS.end.speech) + "</blockquote>" +
      '<p class="tiny">已收集 <b>' + r.total + "</b> 颗专注星星 · 称号在「我的」里看</p>" +
      '<p class="tiny">' + E.esc(RS.end.local) + "</p></div>";
    p.foot.innerHTML = '<a class="btn" href="#/break">' + E.esc(RS.end.exit) + "</a>" +
      '<button class="btn ghost" type="button" data-again="1">' + E.esc(RS.end.again) + "</button>";
  }

  /* ---------------- 路由 ---------------- */
  var ROUTES = { explore: vExplore, scale: vScale, identify: vIdentify, ground: vGround, record: vRecord, records: vRecords, break: vBreak, journal: vJournal, talk: vTalk, more: vMore, help: vHelp, parents: vParents, sources: vSources, privacy: vPrivacy, reset: vReset, what: vWhat };
  var TABS = { explore: 1, break: 1, talk: 1, more: 1 };
  var TAB_OF = { explore: "#/", scale: "#/", identify: "#/", ground: "#/", record: "#/", reset: "#/", break: "#/break", talk: "#/talk", more: "#/more", records: "#/more", journal: "#/more", what: "#/more", help: "#/more", parents: "#/more", sources: "#/more", privacy: "#/more" };
  var BACK = { scale: "#/", identify: "#/", ground: "#/", record: "#/", records: "#/more", journal: "#/more", reset: "#/break", what: "#/more", help: "#/more", parents: "#/more", sources: "#/more", privacy: "#/more" };
  var curBack = "#/";

  function render() {
    var seg = (location.hash || "#/").replace(/^#\//, "").split("/");
    clearTimers();
    document.body.classList.remove("imm-on");
    if (seg[0] === "card" && seg[1]) {
      vCard(seg[1]);
      var c = D.cards.filter(function (x) { return x.id === seg[1]; })[0];
      pageTitle.textContent = "打断"; pageSub.textContent = c ? c.title : "";
      backBtn.hidden = false; curBack = "#/break"; markTab("#/break"); return;
    }
    var name = ROUTES[seg[0]] ? seg[0] : "explore";
    var meta = TITLES[name];
    pageTitle.textContent = meta[0]; pageSub.textContent = name === "explore" ? "" : meta[1];
    backBtn.hidden = !!TABS[name];
    curBack = BACK[name] || "#/";
    ROUTES[name]();
    markTab(TAB_OF[name] || "#/");
    window.scrollTo(0, 0);
    syncTopbar();
  }
  function syncTopbar() { document.body.classList.toggle("scrolled", (window.scrollY || 0) > 4); }
  window.addEventListener("scroll", syncTopbar, { passive: true });
  function markTab(href) {
    $$("#tabbar a").forEach(function (a) { a.classList.toggle("on", a.getAttribute("href") === href); });
  }
  backBtn.addEventListener("click", function () { location.hash = curBack; });
  window.addEventListener("hashchange", render);
  render();
})(window.RUMI_DATA, window.RUMI_ENGINE);
