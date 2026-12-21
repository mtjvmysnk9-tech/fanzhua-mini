/* 视图层：路由、存储、卡片交互、计时、图表、陪练对话 */
(function (D, E) {
  "use strict";

  /* ---------------- 存储 ---------------- */
  var K = D.storageKey;
  function blank() {
    return { checks: [], breaks: [], journal: [], actions: [], writing: [], scale: null, coach: [], coachState: { node: "s1", done: false }, chat: [], chatModel: "", worry: { time: "19:30", list: "" }, nextCard: { fixed: "", mine: "", act: "" }, resets: { total: 0, byMode: {}, badges: [] }, device: "", upload: false };
  }
  var S = (function () {
    try {
      var raw = localStorage.getItem(K);
      if (!raw) return blank();
      var s = JSON.parse(raw), b = blank();
      Object.keys(b).forEach(function (k) { if (s[k] === undefined) s[k] = b[k]; });
      return s;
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
    today: ["今天", "此刻能做什么：量一量，然后选一个动作"],
    break: ["打断", "停不下来时，挑一张现在就能做的卡"],
    journal: ["写下来分流", "看看这句是在绕圈，还是能变成一个动作"],
    scale: ["自评", "10 道题，看清自己常做哪一种“想”"],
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
  function last14() {
    var days = E.lastNDays(14);
    return {
      days: days,
      levels: days.map(function (d) {
        var xs = S.checks.filter(function (c) { return c.day === d; });
        return xs.length ? xs.reduce(function (a, c) { return a + c.level; }, 0) / xs.length : null;
      }),
      breaks: days.map(function (d) { return S.breaks.filter(function (b) { return E.dayKey(b.ts) === d; }).length; })
    };
  }
  function spark(days, values, breaks) {
    var W = 320, H = 110, P = 10, n = days.length;
    var x = function (i) { return P + i * (W - 2 * P) / (n - 1); };
    var y = function (v) { return H - P - (v / 10) * (H - 2 * P); };
    var pts = [];
    values.forEach(function (v, i) { if (v !== null) pts.push({ cx: x(i), cy: y(v) }); });
    var barW = (W - 2 * P) / n * 0.55;
    var bars = breaks.map(function (b, i) {
      var h = Math.min(b, 4) / 4 * (H - 2 * P) * 0.45;
      return h > 0 ? '<rect class="barx" x="' + (x(i) - barW / 2).toFixed(1) + '" y="' + (H - P - h).toFixed(1) + '" width="' + barW.toFixed(1) + '" height="' + h.toFixed(1) + '" rx="2"/>' : "";
    }).join("");
    var line = pts.length > 1 ? '<polyline class="line" points="' + pts.map(function (p) { return p.cx.toFixed(1) + "," + p.cy.toFixed(1); }).join(" ") + '"/>' : "";
    var dots = pts.map(function (p) { return '<circle class="dot" cx="' + p.cx.toFixed(1) + '" cy="' + p.cy.toFixed(1) + '" r="3.2"/>'; }).join("");
    return '<svg class="chart" viewBox="0 0 ' + W + ' ' + H + '" role="img" aria-label="最近 14 天：折线为每日反刍强度均值，柱子为每日打断次数">' +
      bars + '<line class="axis" x1="' + P + '" y1="' + (H - P) + '" x2="' + (W - P) + '" y2="' + (H - P) + '"/>' +
      '<line class="axis" x1="' + P + '" y1="' + y(5) + '" x2="' + (W - P) + '" y2="' + y(5) + '" stroke-dasharray="3 4"/>' + line + dots + "</svg>";
  }
  function trendBlock() {
    var g = last14();
    var vals = g.levels.filter(function (v) { return v !== null; });
    var brkTotal = g.breaks.reduce(function (a, b) { return a + b; }, 0);
    var scored = S.breaks.filter(function (b) { return typeof b.after === "number"; });
    var drop = scored.length ? (scored.reduce(function (a, b) { return a + (b.before - b.after); }, 0) / scored.length).toFixed(1) : "—";
    if (!vals.length && !brkTotal) return '<div class="empty">还没有数据。打一次卡、用一次卡片，这里就有东西。</div>';
    return spark(g.days, g.levels, g.breaks) +
      '<div class="stats"><div class="stat"><b>' + (vals.length ? (vals.reduce(function (a, b) { return a + b; }, 0) / vals.length).toFixed(1) : "—") + "</b><span>两周平均强度</span></div>" +
      '<div class="stat"><b>' + brkTotal + "</b><span>两周打断次数</span></div>" +
      '<div class="stat"><b>' + drop + "</b><span>每次平均降(分)</span></div></div>";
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
     今天
  ========================================================= */
  var ACT_SUGGEST = [
    { kind: "愉悦", t: "下楼走 10 分钟，不戴耳机" },
    { kind: "愉悦", t: "放一首以前的歌，听完再干别的" },
    { kind: "愉悦", t: "给一个朋友发条消息，只发一句" },
    { kind: "成就", t: "把最烦的那件事做 10 分钟" },
    { kind: "成就", t: "整理桌面 5 分钟" },
    { kind: "成就", t: "重做昨天错的那道题的前两问" }
  ];

  function vToday() {
    var today = E.dayKey();
    var checks = S.checks.filter(function (c) { return c.day === today; });
    var last = checks[checks.length - 1];
    var level = last ? last.level : 4;
    var band = E.levelBand(level);
    var chosen = last ? last.trigger : "";

    var now = new Date();
    var hh = now.getHours();
    var greet = hh < 6 ? "夜深了" : hh < 11 ? "早上好" : hh < 14 ? "中午好" : hh < 18 ? "下午好" : "晚上好";
    var week = ["周日", "周一", "周二", "周三", "周四", "周五", "周六"][now.getDay()];

    view.innerHTML =
      '<section class="hero">' +
      '<p class="hero-date">' + (now.getMonth() + 1) + " 月 " + now.getDate() + " 日 · " + week + "</p>" +
      '<h2 class="hero-hello">' + greet + "</h2>" +
      '<p class="hero-sub">先量一下，再决定要不要接着想</p>' +
      '<button class="hero-hint" id="heroMore" type="button">往下看 <span aria-hidden="true">↓</span></button>' +
      "</section>" +

      '<section class="sec" id="nowSec">' +
      '<h2 class="now-head"><span class="sp" aria-hidden="true">✧</span>现在可以</h2>' +
      '<div class="now-row">' +
      '<a class="tile sand" href="#/reset"><span class="tile-i"><span class="sosdot" aria-hidden="true"></span></span>' +
      '<span class="tile-t">我脑子好乱</span><span class="tile-s">60 秒重启 · 不用写字，不用出声</span></a>' +
      '<button class="tile" type="button" data-scroll="#lvCard"><span class="tile-i" aria-hidden="true">◎</span>' +
      '<span class="tile-t">量一下强度</span><span class="tile-s">0–10，先看清再决定</span></button>' +
      '<a class="tile" href="#/talk"><span class="tile-i" aria-hidden="true">✧</span>' +
      '<span class="tile-t">和 AI 聊聊</span><span class="tile-s">DeepSeek · 豆包 · 本地流程</span></a>' +
      "</div>" +
      '<p class="now-first"><a href="#/what">第一次来？先看反刍是什么</a></p>' +
      "</section>" +

      '<section class="sec" id="lvCard"><div class="card pad-lg">' +
      '<div class="row between"><div><span class="small muted">现在脑子里绕圈的强度</span>' +
      '<div class="big" id="lvNum">' + level + '<span class="small" style="font-weight:400"> / 10</span></div>' +
      '<span class="pill" id="lvPill">' + E.esc(band.label) + "</span></div>" +
      '<div style="text-align:right"><span class="small muted">今天打卡</span><div class="big" id="todayCount">' + checks.length + "</div></div></div>" +
      '<input class="slider" type="range" min="0" max="10" step="1" value="' + level + '" id="lv" aria-label="反刍强度 0 到 10">' +
      '<div class="scalelabels"><span>0 很清醒</span><span>5 在绕</span><span>10 全被占住</span></div>' +
      '<p class="small" id="lvTip" style="margin:10px 0 0">' + E.esc(band.tip) + "</p></div></section>" +

      '<section class="sec"><h2>是什么在让你绕</h2><p class="hint">选一个就好，不用准。选完再写下面那句。</p>' +
      '<div class="chips" id="trig">' + D.triggers.map(function (t) {
        return '<span class="chip' + (t === chosen ? " on" : "") + '" data-t="' + E.esc(t) + '">' + E.esc(t) + "</span>";
      }).join("") + "</div>" +
      '<div class="card" style="margin-top:12px"><label class="f" for="said">这两分钟里，脑子里那句话是什么？</label>' +
      '<textarea id="said" rows="3" placeholder="照原样写，包括你觉得最难听的那句。例：考砸了，我是不是就是不行，越想越停不下来"></textarea>' +
      '<div id="saidOut" style="margin-top:10px"></div>' +
      '<div class="btns" style="margin-top:12px"><button class="btn" id="saveCheck" type="button">存下这次打卡</button>' +
      '<a class="btn ghost" href="#/talk">找陪练聊聊</a></div>' +
      '<p class="tiny" style="margin:10px 0 0"><a href="#/journal">看全部记录 / 表达性书写 →</a></p></div></section>' +

      '<section class="sec" id="suggestBox"></section>' +

      '<section class="sec"><h2>今天的一件小事</h2><p class="hint">反刍的反面常常不是“想通”，是“做了点别的”。挑一个或自己写。</p>' +
      '<div class="chips" id="actChip">' + ACT_SUGGEST.map(function (a, i) {
        return '<span class="chip" data-i="' + i + '">' + E.esc(a.kind) + "：" + E.esc(a.t) + "</span>";
      }).join("") + "</div>" +
      '<div class="card" style="margin-top:12px"><div class="row between"><div class="grow">' +
      '<strong id="actTxt" style="font-size:15px">还没选</strong><p class="tiny" id="actMeta"></p></div>' +
      '<button class="btn sm" id="actSave" type="button">加上</button></div>' +
      '<input type="text" id="actOwn" placeholder="或自己写一件，带动词和时间" style="margin-top:10px"></div>' +
      '<div class="list" style="margin-top:10px" id="actList"></div></section>';

    var lv = $("#lv"), said = $("#said");
    $("#heroMore").addEventListener("click", function () { $("#nowSec").scrollIntoView({ behavior: "smooth", block: "start" }); });
    $$(".tile[data-scroll]").forEach(function (t) {
      t.addEventListener("click", function () {
        var el = $(t.dataset.scroll);
        if (el) el.scrollIntoView({ behavior: "smooth", block: "start" });
      });
    });
    lv.addEventListener("input", function () {
      var b = E.levelBand(+lv.value);
      $("#lvNum").innerHTML = lv.value + '<span class="small" style="font-weight:400"> / 10</span>';
      $("#lvPill").textContent = b.label;
      $("#lvTip").textContent = b.tip;
      renderSaid();
    });
    $("#trig").addEventListener("click", function (ev) {
      var c = ev.target.closest(".chip"); if (!c) return;
      $$("#trig .chip").forEach(function (x) { x.classList.remove("on"); });
      c.classList.add("on"); chosen = c.dataset.t;
    });

    function renderSaid() {
      var text = said.value;
      var box = $("#saidOut"), sg = $("#suggestBox");
      if (!text.trim()) { box.innerHTML = ""; sg.innerHTML = ""; return; }
      var crisis = E.isCrisis(text);
      if (crisis.length) {
        box.innerHTML = '<span class="pill warn">我注意到这些词：' + crisis.map(E.esc).join("、") + "</span>";
        sg.innerHTML = "<h2>这一段先交给人</h2>" + crisisHTML() +
          '<p class="tiny" style="margin-top:8px">这一轮不给你卡片。这段文字只存在本机，没有发出去；拨号是你手机自己的动作。</p>';
        return;
      }
      var c = E.classify(text);
      var cls = c.kind === "repeat" ? "acc" : c.kind === "action" ? "" : "blue";
      box.innerHTML = '<span class="pill ' + cls + '">' + E.KIND_LABEL[c.kind] + "</span> " +
        '<span class="tiny">' + E.esc(c.reason) + "</span>" +
        (c.repeat.length ? '<p class="tiny">重复标记：' + c.repeat.map(E.esc).join("、") + "</p>" : "") +
        (c.action.length ? '<p class="tiny">行动标记：' + c.action.map(E.esc).join("、") + "</p>" : "");
      var s = E.suggest(+lv.value, text);
      sg.innerHTML = "<h2>现在最省力的两个动作</h2><div class=\"list\">" +
        s.cards.map(function (id) { return cardItem(D.cards.filter(function (x) { return x.id === id; })[0]); }).join("") + "</div>";
    }
    said.addEventListener("input", renderSaid);
    renderSaid();

    $("#saveCheck").addEventListener("click", function () {
      var text = said.value.trim();
      S.checks.push({ ts: Date.now(), day: E.dayKey(), level: +lv.value, trigger: chosen || "", note: text, kind: text ? E.classify(text).kind : "" });
      save();
      // 命中危机词的这一条不上报，哪怕开关是开的。
      if (!E.isCrisis(text).length) enqueue("check", { level: +lv.value });
      $("#todayCount").textContent = S.checks.filter(function (c) { return c.day === E.dayKey(); }).length;
      said.value = ""; renderSaid();
      toast("已存下：强度 " + lv.value + "/10");
    });

    var picked = null;
    $("#actChip").addEventListener("click", function (ev) {
      var c = ev.target.closest(".chip"); if (!c) return;
      $$("#actChip .chip").forEach(function (x) { x.classList.remove("on"); });
      c.classList.add("on");
      picked = { kind: ACT_SUGGEST[+c.dataset.i].kind, t: ACT_SUGGEST[+c.dataset.i].t };
      $("#actTxt").textContent = picked.t;
      $("#actMeta").textContent = picked.kind + " · 今天";
    });
    $("#actOwn").addEventListener("input", function () {
      var v = $("#actOwn").value.trim();
      if (!v) return;
      picked = { kind: "自己写的", t: v };
      $("#actTxt").textContent = v; $("#actMeta").textContent = "自己写的 · 今天";
    });
    $("#actSave").addEventListener("click", function () {
      if (!picked) { toast("先挑一个，或在框里写一句"); return; }
      S.actions.push({ id: Date.now(), day: E.dayKey(), kind: picked.kind, t: picked.t, done: false });
      save(); picked = null;
      $("#actOwn").value = "";
      $$("#actChip .chip").forEach(function (x) { x.classList.remove("on"); });
      $("#actTxt").textContent = "还没选"; $("#actMeta").textContent = "";
      renderActions(); toast("加进今天了");
    });
    function renderActions() {
      var list = S.actions.filter(function (a) { return a.day === E.dayKey(); }).reverse();
      $("#actList").innerHTML = list.length ? list.map(function (a) {
        return '<div class="card item tap" data-id="' + a.id + '"><div class="glyph' + (a.kind === "成就" ? " b" : a.done ? " b" : "") + '">' + (a.done ? "✓" : "·") + "</div>" +
          '<div class="grow"><h3 style="' + (a.done ? "opacity:.55;text-decoration:line-through" : "") + '">' + E.esc(a.t) + "</h3>" +
          '<p class="tiny">' + E.esc(a.kind) + (a.done ? " · 已完成" : " · 点一下算完成") + "</p></div></div>";
      }).join("") : '<div class="empty">今天还没有小动作。强度高的日子，做成一件 5 分钟的事比想通一件事有用。</div>';
    }
    renderActions();
    $("#actList").addEventListener("click", function (ev) {
      var it = ev.target.closest(".item"); if (!it) return;
      var a = S.actions.filter(function (x) { return String(x.id) === it.dataset.id; })[0];
      if (!a) return;
      a.done = !a.done; if (a.done) a.doneTs = Date.now();
      save(); renderActions();
    });

    clickHook = null;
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
      '<div class="btns"><a class="btn soft" href="#/journal">写下来分流</a><a class="btn ghost" href="#/talk">和陪练聊聊</a></div>';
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
     自评
  ========================================================= */
  function resHTML(r) {
    var band = D.scale.bands.filter(function (b) { return r.brood <= b.max; })[0] || D.scale.bands[D.scale.bands.length - 1];
    var ratio = Math.round(r.brood / (r.brood + r.reflect) * 100);
    return '<div class="card pad-lg"><div class="row between"><div><span class="small muted">总分（只作参考）</span>' +
      '<div class="big">' + r.total + '<span class="tiny" style="font-weight:400"> / 40</span></div>' +
      '<span class="pill acc">忧思分级：' + E.esc(band.label) + "</span></div>" +
      '<div style="text-align:right"><span class="tiny">' + new Date(r.ts).toLocaleDateString("zh-CN") + " 测</span></div></div>" +
      '<div class="divider"></div>' +
      '<p class="small" style="margin:0 0 4px">忧思（被动纠结、拿标准和现状比） ' + r.brood + " / 20</p>" +
      '<div class="bar"><i style="width:' + (r.brood / 20 * 100) + '%;background:var(--accent)"></i></div>' +
      '<p class="small" style="margin:12px 0 4px">反省（主动分析、找办法） ' + r.reflect + " / 20</p>" +
      '<div class="bar"><i style="width:' + (r.reflect / 20 * 100) + '%"></i></div>' +
      '<p class="tiny" style="margin-top:12px">忧思占 ' + ratio + "%。" + E.esc(band.tip) + "</p>" +
      '<p class="ref" style="margin-top:8px">' + E.esc(D.scale.bandNote) + "</p>" +
      '<p class="ref">数据依据：Treynor, Gonzalez &amp; Nolen-Hoeksema (2003) 的 RRS-10 二因子；Burwell &amp; Shirk (2007) 在青少年样本上的跟踪结果。</p></div>';
  }

  /* 自评向导：入口 → 一次一题（选完自动下一题）→ 结果。全部在内存里，测完才写入 S.scale */
  function vScale() {
    var sc = D.scale;
    var st = { phase: "intro", idx: 0, ans: {}, locked: false, gen: 0 };

    function drawIntro() {
      view.innerHTML =
        '<section class="sec"><div class="card pad-lg"><span class="pill gray">不联网 · 不上传 · 不是诊断</span>' +
        '<h2 style="margin:10px 0 6px;font-size:19px">' + E.esc(sc.name) + "</h2>" +
        '<p class="small muted" style="margin:0">' + E.esc(sc.stem) + "</p>" +
        '<p class="tiny" style="margin:10px 0 0">共 ' + sc.items.length + " 题 · 约 2 分钟 · 一次只出一题，选完自动下一题</p>" +
        '<button class="btn" id="qstart" type="button" style="margin-top:14px">开始自评</button></div></section>' +
        (S.scale ? '<section class="sec"><h2>你的结果</h2>' + resHTML(S.scale) + "</section>" : "") +
        '<section class="sec"><h2>最近两周的打卡</h2><p class="hint">折线=每日强度均值，柱子=每日打断次数。趋势比某一天重要。</p>' +
        '<div class="card">' + trendBlock() + "</div></section>" +
        '<section class="sec"><div class="card"><h2 style="margin:0 0 6px;font-size:15.5px">出处与免责</h2>' +
        '<p class="ref">' + E.esc(sc.credit) + '</p><p class="ref">' + E.esc(sc.disclaimer) + "</p></div></section>";
      $("#qstart").addEventListener("click", start);
    }

    function start() {
      st.phase = "quiz"; st.idx = 0; st.ans = {}; st.locked = false; st.gen++;
      drawQuiz();
      window.scrollTo(0, 0);
    }

    function drawQuiz() {
      var n = sc.items.length, i = st.idx, it = sc.items[i], picked = st.ans[i];
      view.innerHTML =
        '<section class="sec quiz">' +
        '<div class="row between"><span class="small muted">第 ' + (i + 1) + " / " + n + " 题</span>" +
        '<button class="btn sm ghost" id="qquit" type="button">退出</button></div>' +
        '<div class="bar"><i style="width:' + ((i + 1) / n * 100) + '%"></i></div>' +
        '<div class="card pad-lg quiz-card" id="qcard">' +
        '<p class="quiz-stem">' + E.esc(sc.stem) + "</p>" +
        '<h2 class="quiz-q">' + E.esc(it.t) + "</h2>" +
        '<div class="quiz-opts">' + sc.options.map(function (o, k) {
          return '<button class="qopt' + (picked === o.v ? " on" : "") + '" type="button" data-v="' + o.v + '">' +
            '<b aria-hidden="true">' + "ABCD"[k] + "</b><span>" + E.esc(o.label) + "</span></button>";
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
          b.classList.add("on");
          var g = st.gen;
          later(260, function () {
            if (g !== st.gen || !$("#qcard")) return;
            st.locked = false;
            if (st.idx >= sc.items.length - 1) { finish(); st.phase = "result"; drawResult(); }
            else { st.idx++; drawQuiz(); }
            window.scrollTo(0, 0);
          });
        });
      });
    }

    function finish() {
      var brood = 0, reflect = 0;
      sc.items.forEach(function (it, i) { if (it.d === "brood") brood += st.ans[i]; else reflect += st.ans[i]; });
      S.scale = { ts: Date.now(), answers: st.ans, brood: brood, reflect: reflect, total: brood + reflect };
      save();
    }

    function drawResult() {
      var r = S.scale;
      view.innerHTML =
        '<section class="sec"><p class="small muted" style="margin:0 0 8px">测完了。下面是你的结果，分数只作参考。</p>' + resHTML(r) + "</section>" +
        '<div class="btns" style="margin-bottom:14px"><button class="btn" id="qagain" type="button">再测一次</button>' +
        '<a class="btn soft" href="#/break">去挑一张打断卡</a></div>' +
        '<section class="sec"><div class="card"><h2 style="margin:0 0 6px;font-size:15.5px">出处与免责</h2>' +
        '<p class="ref">' + E.esc(sc.credit) + '</p><p class="ref">' + E.esc(sc.disclaimer) + "</p></div></section>";
      $("#qagain").addEventListener("click", start);
    }

    drawIntro();
    clickHook = null;
  }

  /* =========================================================
     陪练
  ========================================================= */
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
    var c = { checks: S.checks.length, breaks: S.breaks.length, journal: S.journal.length,
      me: S.coach.filter(function (m) { return m.role === "me"; }).length + S.chat.filter(function (m) { return m.role === "user"; }).length,
      resets: (S.resets && S.resets.total) || 0 };
    var earned = E.resetBadges(S.resets);
    var earnedIds = earned.map(function (b) { return b.id; });
    view.innerHTML =
      '<section class="sec"><div class="card"><div class="row between"><div><strong style="font-size:16px">这台设备上的数据</strong>' +
      '<p class="tiny" style="margin-top:4px">打卡 ' + c.checks + " · 打断 " + c.breaks + " · 记录 " + c.journal + " · 陪练发言 " + c.me + " · 重启 " + c.resets + " 次</p></div>" +
      '<span class="pill">' + (c.breaks + c.journal > 0 ? "有内容" : "空") + "</span></div>" +
      '<div class="bar" style="margin-top:12px"><i style="width:' + Math.min((c.breaks + c.checks) / 30 * 100, 100) + '%"></i></div>' +
      '<p class="tiny">30 次动作算一轮完整使用；两周平均强度自己会画在自评页。</p></div></section>' +
      '<section class="sec"><div class="card"><div class="row between"><strong style="font-size:15.5px">60 秒重启</strong>' +
      '<span class="pill">★ × ' + c.resets + "</span></div>" +
      '<p class="tiny" style="margin-top:4px">每完成一次 +1 颗专注星星；同一方式做到 3 次点亮称号。</p>' +
      '<div class="badges">' + RS.badges.map(function (b) {
        var on = earnedIds.indexOf(b.id) !== -1;
        return '<span class="bgd' + (on ? " on" : "") + '" title="' + E.esc(b.note) + '">' + (on ? "★ " : "") + E.esc(b.name) + "</span>";
      }).join("") + "</div>" +
      '<a class="btn soft" href="#/reset" style="margin-top:12px">现在按一下暂停键</a></div></section>' +
      '<section class="sec"><div class="list">' +
      menu("#/journal", "✎", "写下来分流", "把一句话分成“在重复 / 可行动” · 全部记录与表达性书写", "b") +
      menu("#/what", "？", "反刍是什么", "两个具体例子 + 三个当场判断的问题", "b") +
      menu("#/help", "12356", "求助与热线", "现在就打 · 也教怎么判断该不该找专业帮助", "a") +
      menu("#/parents", "长", "家长 / 老师怎么说", "别陪着一起绕圈（共同反刍）", "b") +
      menu("#/privacy", "隐", "数据与隐私",
        cfg.apiBase ? (S.upload ? "匿名数字上报：已开启 · AI 陪练会联网 · 可在这一页关掉" : "匿名数字上报：已关闭 · AI 陪练会联网 · 其余都在本机")
          : "未配置后端 · 纯本地") +
      menu("#/sources", "※", "来源与局限", "每句话的出处，以及做不到什么") +
      "</div></section>" +
      (cfg.apiBase ? '<section class="sec"><h2>全站匿名趋势</h2><div class="card" id="siteTrend">' + siteTrendPlaceholder() + "</div></section>" : "") +
      '<section class="sec"><div class="card"><h2 style="margin:0 0 6px;font-size:15.5px">这个工具在做什么</h2>' +
      '<p class="small">反刍（rumination）指反复想负面事件的原因、含义和后果，而不去解决问题。它会让情绪低得更久，也和青少年的抑郁、焦虑症状相关。' +
      "本工具只做三件事：让你察觉“我在绕”，给一个马上能做的打断动作，把“为什么”翻译成“下一步”。</p>" +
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
          '<p class="tiny" style="margin-top:5px">' + E.esc(s.w) + '</p><p style="margin:6px 0 0"><a href="' + s.u + '" target="_blank" rel="noopener">打开 ↗</a></p></div>';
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
      '<p class="small">打卡、卡片记录、日志、书写、量表、对话全部存在浏览器 localStorage（键名 <kbd>' + E.esc(K) + "</kbd>）。" +
      "没有账号、没有埋点、没有第三方脚本或 CDN。</p>" +
      (CFG.apiBase
        ? '<div class="switch" style="margin-top:14px"><input type="checkbox" id="upSwitch" ' + (S.upload ? "checked" : "") +
          ' aria-label="匿名数字上报开关"><div class="grow"><strong style="font-size:15px">匿名数字上报：' +
          (S.upload ? "已开启" : "已关闭") + "</strong>" +
          '<p class="tiny" style="margin-top:2px">开了之后，只把下面这几样数字发给本站后端；关了就一个字节都不发。</p></div></div>' +
          '<p class="tiny" style="margin-top:12px">匿名上报会发：日期、强度 0–10、卡片编号、打断前后各几分、一个随机设备代号（<code>' + E.esc(deviceId().slice(0, 8)) + "…</code>）。<br>" +
          "匿名上报不会发：你写的任何文字、日志、书写、量表答题、陪练与 AI 对话内容、姓名、手机号、位置、通讯录。命中危机词的那一次即使开着也不发。</p>" +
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
          var b = blank();
          Object.keys(b).forEach(function (k) { if (obj[k] === undefined) obj[k] = b[k]; });
          // 上传开关只认这台设备上的这次操作，不从粘贴的 JSON 里继承。
          obj.upload = false;
          S = obj; save(); closeSheet(); location.hash = "#/today"; toast("导入成功 · 上报仍是关闭状态");
        } catch (e) { toast("格式不对，没动你的数据"); }
      });
    });
    $("#clr").addEventListener("click", function () {
      openSheet('<h2>确认清空？</h2><p class="small">这会删掉这台设备上本工具的全部记录：打卡、打断、日志、书写、量表、对话，以及随机设备代号和还没发出去的补发队列。删完不能恢复。</p>' +
        '<button class="btn warn" id="clrgo" type="button" style="margin-top:12px">确认清空</button>');
      $("#clrgo").addEventListener("click", function () {
        S = blank(); save(); setPending([]); closeSheet(); location.hash = "#/today"; toast("已清空");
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
      '<a class="btn" href="#/reset">60 秒重启</a><a class="btn ghost" href="#/break">看 8 张卡</a></div></section>' +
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
      '<a class="imm-close" href="#/today" aria-label="退出重启">×</a></div>' +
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
    p.foot.innerHTML = '<a class="btn ghost" href="#/today">先不用了，回今天</a>';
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
    p.foot.innerHTML = '<a class="imm-escape" href="#/today">先不做了，回今天</a>';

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
    p.foot.innerHTML = '<a class="imm-escape" href="#/today">先不做了，回今天</a>';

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
    p.foot.innerHTML = '<a class="imm-escape" href="#/today">先不做了，回今天</a>';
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
    p.foot.innerHTML = '<a class="btn" href="#/today">' + E.esc(RS.end.exit) + "</a>" +
      '<button class="btn ghost" type="button" data-again="1">' + E.esc(RS.end.again) + "</button>";
  }

  /* ---------------- 路由 ---------------- */
  var ROUTES = { today: vToday, break: vBreak, journal: vJournal, scale: vScale, talk: vTalk, more: vMore, help: vHelp, parents: vParents, sources: vSources, privacy: vPrivacy, reset: vReset, what: vWhat };
  var TABS = { today: 1, break: 1, scale: 1, more: 1 };

  function render() {
    var seg = (location.hash || "#/today").replace(/^#\//, "").split("/");
    clearTimers();
    document.body.classList.remove("imm-on");
    if (seg[0] === "card" && seg[1]) {
      vCard(seg[1]);
      var c = D.cards.filter(function (x) { return x.id === seg[1]; })[0];
      pageTitle.textContent = "打断"; pageSub.textContent = c ? c.title : "";
      backBtn.hidden = false; markTab("#/break"); return;
    }
    var name = ROUTES[seg[0]] ? seg[0] : "today";
    var meta = TITLES[name];
    pageTitle.textContent = meta[0]; pageSub.textContent = name === "today" ? "" : meta[1];
    backBtn.hidden = !!TABS[name];
    ROUTES[name]();
    markTab(name === "talk" || name === "journal" ? "#/more" : "#/" + name);
    window.scrollTo(0, 0);
  }
  function markTab(href) {
    $$("#tabbar a").forEach(function (a) { a.classList.toggle("on", a.getAttribute("href") === href); });
  }
  backBtn.addEventListener("click", function () { history.back(); });
  window.addEventListener("hashchange", render);
  render();
})(window.RUMI_DATA, window.RUMI_ENGINE);
