(function () {
  'use strict';

  /* =========================================================
     翻个谱 · 曲谱库
     界面与交互语言对齐 Notein 2.0：
     抽屉 + 分段控件 / 悬浮封面卡片 / 右下 FAB / 长按多选 /
     磨砂工具栏阅读器 / 页面总览
     ========================================================= */

  var $ = function (sel) { return document.querySelector(sel); };
  var $$ = function (sel) { return Array.prototype.slice.call(document.querySelectorAll(sel)); };

  var pdfLib = window.pdfjsLib;
  if (pdfLib) {
  pdfLib.GlobalWorkerOptions.workerSrc = './vendor/pdf.worker.min.js';
  /* file:// 下 new Worker(路径) 会被 WebView 拦掉，pdf.js 于是退回「faster worker」——
     也就是把整页渲染搬回主线程（控制台会打印 "Setting up fake worker"）。
     一本 160 页的谱子：主线程渲染又慢又会卡住滚动。
     这里把 worker 源码读出来包成 Blob 再起线程，渲染就回到后台线程了。 */
  try {
    var wx = new XMLHttpRequest();
    wx.open('GET', './vendor/pdf.worker.min.js', false);
    wx.send();
    if (wx.status === 0 || wx.status === 200) {
      var wblob = new Blob([wx.responseText], { type: 'application/javascript' });
      pdfLib.GlobalWorkerOptions.workerPort = new Worker(URL.createObjectURL(wblob));
    }
  } catch (e) { /* 起不来就维持原来的主线程模式，不影响功能 */ }
}

  var DB_NAME = 'score-stand-v2';

  var ICONS = {
    all: '<rect x="4" y="4.5" width="6.5" height="6.5" rx="1.6"/><rect x="13.5" y="4.5" width="6.5" height="6.5" rx="1.6"/><rect x="4" y="13" width="6.5" height="6.5" rx="1.6"/><rect x="13.5" y="13" width="6.5" height="6.5" rx="1.6"/>',
    recent: '<circle cx="12" cy="12" r="8"/><path d="M12 7.6V12l3 1.9"/>',
    fav: '<path d="M12 3.6l2.6 5.4 5.9.8-4.3 4.1 1 5.8-5.2-2.8-5.2 2.8 1-5.8-4.3-4.1 5.9-.8z"/>',
    trash: '<path d="M5 7h14M9.5 7V4.5h5V7M7 7l1 12.5h8L17 7"/>',
    folder: '<path d="M3.8 7.2h6l2 2h8.4v9.6H3.8z"/>',
    folderPlus: '<path d="M3.8 7.2h6l2 2h8.4v9.6H3.8z"/><path d="M12 12v4.4M9.8 14.2h4.4"/>',
    pdf: '<path d="M6 3.5h8l4 4V20.5H6z"/><path d="M14 3.5V8h4"/>',
    pkg: '<path d="M12 3.2l8 4v9.6l-8 4-8-4V7.2z"/><path d="M4 7.2l8 4 8-4M12 11.2V20.8"/>',
    image: '<rect x="3.5" y="5.5" width="17" height="13" rx="2.5"/><circle cx="9" cy="10" r="1.6"/><path d="M5 16.5l4.5-4.5 3.5 3.5 2.5-2.5 3.5 3.5"/>',
    more: '<circle cx="5.5" cy="12" r="1.6" fill="currentColor" stroke="none"/><circle cx="12" cy="12" r="1.6" fill="currentColor" stroke="none"/><circle cx="18.5" cy="12" r="1.6" fill="currentColor" stroke="none"/>',
    edit: '<path d="M5 19h14M6.5 15.3l8.6-8.6 3 3-8.6 8.6H6.5z"/>',
    move: '<path d="M3.8 7.2h6l2 2h8.4v9.6H3.8z"/><path d="M12 11v5M9.6 13.4L12 11l2.4 2.4"/>',
    restore: '<path d="M4.8 11a7.5 7.5 0 1 1 2.2 6.2M4 5v6h6"/>',
    plus: '<path d="M12 5.5v13M5.5 12h13"/>',
    check: '<path d="M5 12.4l4.6 4.6L19 6.6"/>',
    close: '<path d="M6.5 6.5l11 11M17.5 6.5l-11 11"/>',
    info: '<circle cx="12" cy="12" r="8"/><path d="M12 11v5M12 8h.01"/>',
    settings: '<circle cx="12" cy="12" r="3"/><path d="M12.22 2h-.44a2 2 0 0 0-2 2v.18a2 2 0 0 1-1 1.73l-.43.25a2 2 0 0 1-2 0l-.15-.08a2 2 0 0 0-2.73.73l-.22.38a2 2 0 0 0 .73 2.73l.15.1a2 2 0 0 1 1 1.72v.51a2 2 0 0 1-1 1.74l-.15.09a2 2 0 0 0-.73 2.73l.22.38a2 2 0 0 0 2.73.73l.15-.08a2 2 0 0 1 2 0l.43.25a2 2 0 0 1 1 1.73V20a2 2 0 0 0 2 2h.44a2 2 0 0 0 2-2v-.18a2 2 0 0 1 1-1.73l.43-.25a2 2 0 0 1 2 0l.15.08a2 2 0 0 0 2.73-.73l.22-.39a2 2 0 0 0-.73-2.73l-.15-.08a2 2 0 0 1-1-1.74v-.5a2 2 0 0 1 1-1.74l.15-.09a2 2 0 0 0 .73-2.73l-.22-.38a2 2 0 0 0-2.73-.73l-.15.08a2 2 0 0 1-2 0l-.43-.25a2 2 0 0 1-1-1.73V4a2 2 0 0 0-2-2z"/>',
    sort: '<path d="M4 7h9M4 12h6M4 17h4M18 5v13M15 15l3 3 3-3"/>',
    grid: '<rect x="4" y="4.5" width="6.5" height="6.5" rx="1.6"/><rect x="13.5" y="4.5" width="6.5" height="6.5" rx="1.6"/><rect x="4" y="13" width="6.5" height="6.5" rx="1.6"/><rect x="13.5" y="13" width="6.5" height="6.5" rx="1.6"/>',
    list: '<path d="M4 7h16M4 12h16M4 17h16"/>',
    clock: '<circle cx="12" cy="12" r="8"/><path d="M12 7.6V12l3 1.9"/>',
    pages: '<rect x="4.5" y="3.8" width="11" height="15" rx="1.6"/><path d="M8.5 20h8.9a2 2 0 0 0 2-2V7.4"/>',
    share: '<path d="M12 15.6V4.2M8.4 7.8L12 4.2l3.6 3.6"/><path d="M5.2 12.8v5.6a1.6 1.6 0 0 0 1.6 1.6h10.4a1.6 1.6 0 0 0 1.6-1.6v-5.6"/>',
    copy: '<rect x="8.6" y="8.6" width="10.8" height="10.8" rx="2.2"/><path d="M5.6 15.4V6.4a1.8 1.8 0 0 1 1.8-1.8h8.2"/>',
    download: '<path d="M12 4.2v10.4M8.4 11L12 14.6 15.6 11"/><path d="M5 18.4h14"/>',
    select: '<circle cx="12" cy="12" r="8"/><path d="M8.4 12.2l2.6 2.6 4.8-5"/>',
    filter: '<path d="M4 5.4h16l-6.2 7.3v5.9l-3.6 1.9v-7.8z"/>',
    scores: '<path d="M9 17.2V6.2l9-2.2v11"/><ellipse cx="6.4" cy="17.6" rx="2.9" ry="2.2"/><ellipse cx="15.4" cy="15.5" rx="2.9" ry="2.2"/>',
    vocal: '<rect x="9" y="3.4" width="6" height="10.4" rx="3"/><path d="M6 11.2a6 6 0 0 0 12 0M12 17.4V21"/>',
    inst: '<rect x="3.6" y="6" width="16.8" height="12" rx="2.2"/><path d="M8.2 6v6.4M12 6v6.4M15.8 6v6.4M8.2 12.4v5.6M15.8 12.4v5.6"/>',
    lang: '<circle cx="12" cy="12" r="8"/><path d="M4.2 9.6h15.6M4.2 14.4h15.6"/><path d="M12 4c2.1 2.2 3.2 5 3.2 8s-1.1 5.8-3.2 8c-2.1-2.2-3.2-5-3.2-8s1.1-5.8 3.2-8z"/>',
    /* 书册：三本立着的书、中间那本带书脊 —— 用在「分类 / 文件夹」上 */
    volume: '<rect x="3.8" y="6.6" width="4" height="12.2" rx="1.1"/><rect x="9.4" y="4" width="4.8" height="14.8" rx="1.2"/><path d="M9.4 6.8h4.8M9.4 16h4.8"/><path d="M16.6 6.6l3.1.9a1 1 0 0 1 .7 1.2l-2.6 9.5"/>'
  };

  function icon(name) {
    return '<svg viewBox="0 0 24 24" aria-hidden="true">' + (ICONS[name] || '') + '</svg>';
  }

  var App = {
    /* 发版时改这里；导出诊断日志、关于弹窗都读它 */
    version: '5.2.0',
    docs: [],
    folders: [],
    view: 'library',
    collection: 'all',
    seg: 'scores',
    search: '',
    sort: 'recent',
    layout: 'grid',
    selecting: false,
    selected: [],
    longPressFired: false,
    libReady: false,
    currentId: null,
    readerPushed: false,
    transitionOrigin: null,
    enter: null,
    pages: [],
    notes: {},
    note: { on: false, tool: 'pen', color: '#d92d20', slot: 0, width: 3, hlWidth: 15, eraser: 6, eraserMode: 'range', prevColor: null },
    noteUndo: [],
    noteCur: null,
    noteSaveTimer: null,
    index: 0,
    zoom: 1,
    panX: 0,
    panY: 0,
    pdfDoc: null,
    renderToken: 0,
    heldCommits: null, heldToken: 0, volumeMode: false,
    syncing: false, taskCancelled: false, winkOn: false,
    inserting: false, deleteMark: null, lastInserted: -1, overviewBusy: false, longPressAt: 0,
    activeRenders: [],
    thumbCache: {},
    chromeTimer: null,
    toastTimer: null,
    saveTimer: null,
    persistWarned: false,
    shareSeq: 0,
    layerOpenedAt: 0,
    ctxId: null,
    ctxKind: null,
    prevView: 'library',
    prefs: {
      theme: 'auto', autoChrome: true, turnAnim: true,
      layout: 'grid', sort: 'recent', sortDir: 'desc', showRecent: true,
      noteColor: '#d92d20', noteWidth: 3, noteTool: 'pen',
      // 常用色四个槽 + 第五个自定义色：都可以被「保存常用」替换，下次启动还在
      noteColors: ['#d92d20', '#16181d', '#1668e3', '#1a9e57'],
      noteCustom: '#ff8a00',
      noteHlWidth: 15, noteEraser: 6, noteEraserMode: 'range',
      nasUrl: '', nasUser: '', nasPass: '', nasRemember: false, autoSync: false, onlineComposer: false, nasRecent: [],
      wink: false, winkSwap: false, winkDebug: false, sensLevel: 2,
      winkMode: 'blink', blinkSens: 1.0, blinkHold: 130, blinkCal: false, headCal: false, metroBpm: 80, metroBeats: 4, metroTop: 0, volTurn: false, metroDotTop: 0, showTerms: true,
    }
  };

  /* ---------------- 工具 ---------------- */

  function uid() {
    return 'd' + Date.now().toString(36) + Math.random().toString(36).slice(2, 7);
  }
  function clamp(v, min, max) { return Math.max(min, Math.min(max, v)); }
  function isLandscape() { return window.innerWidth > window.innerHeight; }
  function syncOrientation() {
    document.body.classList.toggle('landscape', isLandscape());
    try { applyAdaptiveLayout(); } catch (e) {}
  }
  /* 网格 / 列表一律自适应屏幕，不再做「小/中/大」或手势：
       手机 / 折叠屏外屏（最短边 < 600dp） → 一行 2 个
       折叠屏内屏 / 小平板（600 ~ 999dp）   → 一行 4 个
       大平板（≥ 1000dp）                   → 一行 5 个
     列表视图：平板两列，手机一列。 */
  function screenDpMin() {
    var dpr = window.devicePixelRatio || 1;
    var w = window.innerWidth || (window.screen && window.screen.width) || 0;
    var h = window.innerHeight || (window.screen && window.screen.height) || 0;
    return Math.min(w, h) / (dpr > 0 ? 1 : 1);
  }
  function applyAdaptiveLayout() {
    /* 用 screen（整块屏幕）而不是 innerWidth/Height 判断：
       innerHeight 会扣掉状态栏/导航栏，折叠屏内屏经常因此从 600dp 掉到 560dp 左右，
       被误判成「手机」，结果内屏只显示 3 个。 */
    var dpr = window.devicePixelRatio || 1;
    var sw = (window.screen && window.screen.width) || window.innerWidth || 0;
    var sh = (window.screen && window.screen.height) || window.innerHeight || 0;
    if (Math.max(sw, sh) > 2200) { sw = sw / dpr; sh = sh / dpr; }   // 少数机型 screen 给的是物理像素
    var dpMin = Math.min(sw, sh);
    var land = sw > sh;
    /* 竖屏基准：手机/外屏 2、折叠内屏/小平板 3、大平板 4；横屏永远比竖屏多一格 */
    /* dp 分类：≥900 大平板；600~899 折叠内屏/小平板；<600 手机/外屏 */
    var portrait = dpMin >= 900 ? 4 : (dpMin >= 600 ? 3 : 2);
    var cols = land ? portrait + 1 : portrait;
    /* 列表视图固定两列 */
    var listCols = 2;
    document.documentElement.style.setProperty('--lib-cols', String(cols));
    document.documentElement.style.setProperty('--list-cols', String(listCols));
    return cols;
  }
  function esc(s) {
    return String(s == null ? '' : s).replace(/[&<>"']/g, function (c) {
      return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c];
    });
  }
  function relativeDate(ts) {
    if (!ts) return '刚刚';
    var d = Math.floor((Date.now() - ts) / 86400000);
    if (d <= 0) return '今天';
    if (d === 1) return '昨天';
    if (d < 7) return d + ' 天前';
    return new Date(ts).toLocaleDateString('zh-CN', { month: 'numeric', day: 'numeric' });
  }
  function bytesText(n) {
    if (!n) return '0 KB';
    if (n < 1024 * 1024) return Math.max(1, Math.round(n / 1024)) + ' KB';
    return (n / 1024 / 1024).toFixed(n < 10 * 1024 * 1024 ? 1 : 0) + ' MB';
  }
  function toast(msg, ms) {
    var el = $('#toast');
    el.textContent = msg;
    el.classList.add('show');
    clearTimeout(App.toastTimer);
    App.toastTimer = setTimeout(function () { el.classList.remove('show'); }, ms || 1900);
  }
  function loading(on, text) {
    $('#loading-text').textContent = text || '处理中…';
    $('#loading').classList.toggle('hidden', !on);
  }

  /* 本地打开曲谱往往几十毫秒就完成：立刻弹一张「处理中」再立刻收掉，
     屏幕上就是闪一下。改成超过 220ms 才出现，收起时淡出。 */
  var loadingTimer = null;
  function loadingSoon(text) {
    clearTimeout(loadingTimer);
    loadingTimer = setTimeout(function () { loading(true, text); }, 220);
  }
  function loadingDone() {
    clearTimeout(loadingTimer);
    var el = $('#loading');
    if (!el || el.classList.contains('hidden')) return;
    el.classList.add('out');
    setTimeout(function () { el.classList.remove('out'); loading(false); }, 150);
  }
  function warnPersist() {
    if (App.persistWarned) return;
    App.persistWarned = true;
    toast('本地存储不可用，曲谱仅本次有效', 2600);
  }

  /* ---------------- 偏好与主题 ---------------- */

  var PREFS_KEY = 'scorestand.prefs';
  /* NAS 说明文档地址：仓库建好后改成真实链接 */
  var NAS_DOC_URL = 'https://github.com/Yubenyuart/Flipscore/blob/main/docs/nas-sync.md';

  function loadPrefs() {
    try {
      var raw = localStorage.getItem(PREFS_KEY);
      if (!raw) return;
      var p = JSON.parse(raw);
      if (!p || typeof p !== 'object') return;
      if (p.theme === 'auto' || p.theme === 'light' || p.theme === 'dark') App.prefs.theme = p.theme;
      if (typeof p.autoChrome === 'boolean') App.prefs.autoChrome = p.autoChrome;
      if (typeof p.turnAnim === 'boolean') App.prefs.turnAnim = p.turnAnim;
      if (p.layout === 'grid' || p.layout === 'list') App.prefs.layout = p.layout;
      if (p.sort === 'recent' || p.sort === 'name' || p.sort === 'pages' || p.sort === 'created') App.prefs.sort = p.sort;
      if (typeof p.showRecent === 'boolean') App.prefs.showRecent = p.showRecent;
      if (typeof p.noteColor === 'string' && /^#[0-9a-f]{6}$/i.test(p.noteColor)) App.prefs.noteColor = p.noteColor;
      if (typeof p.noteWidth === 'number') App.prefs.noteWidth = clamp(p.noteWidth, 1, 14);
      if (p.noteTool === 'pen' || p.noteTool === 'eraser' || p.noteTool === 'highlighter') App.prefs.noteTool = p.noteTool;
      if (Array.isArray(p.noteColors) && p.noteColors.length === 4) {
        var ok = p.noteColors.every(function (c) { return /^#[0-9a-f]{6}$/i.test(c); });
        if (ok) App.prefs.noteColors = p.noteColors.slice();
      }
      if (typeof p.noteCustom === 'string' && /^#[0-9a-f]{6}$/i.test(p.noteCustom)) App.prefs.noteCustom = p.noteCustom;
      if (typeof p.noteHlWidth === 'number') App.prefs.noteHlWidth = clamp(p.noteHlWidth, 6, 40);
      if (typeof p.noteEraser === 'number') App.prefs.noteEraser = clamp(p.noteEraser, 1, 14);
      if (p.noteEraserMode === 'stroke' || p.noteEraserMode === 'range') App.prefs.noteEraserMode = p.noteEraserMode;
      if (typeof p.nasUrl === 'string') App.prefs.nasUrl = p.nasUrl.slice(0, 200);
      if (typeof p.nasUser === 'string') App.prefs.nasUser = p.nasUser.slice(0, 80);
      /* 兼容旧版：明文 nasPass 不再读入，随后重写偏好会把它从 localStorage 里抹掉 */
      if (typeof p.nasRemember === 'boolean') App.prefs.nasRemember = p.nasRemember;
      if (Array.isArray(p.nasRecent)) {
        App.prefs.nasRecent = p.nasRecent.filter(function (u) {
          return typeof u === 'string' && /^https?:\/\//i.test(u) && u.length <= 300;
        }).slice(0, 8);
      }
      if (typeof p.onlineComposer === 'boolean') App.prefs.onlineComposer = p.onlineComposer;
      /* 眨眼翻页每次进入都默认关：不恢复「开」，只能手动打开 */
      if (typeof p.winkSwap === 'boolean') App.prefs.winkSwap = p.winkSwap;
      if (p.winkMode === 'head' || p.winkMode === 'blink') App.prefs.winkMode = p.winkMode;
      if (typeof p.blinkSens === 'number') {
        // 旧版本存的是「阈值(0.15~0.70)」，新版是「自动阈值倍数(0.6~1.5)」；小于 0.5 的一律当旧值重置
        App.prefs.blinkSens = p.blinkSens >= 0.5 ? p.blinkSens : 1.0;
      }
      if (typeof p.blinkHold === 'number') {
        // 旧默认 60ms 低于自然眨眼时长，等于没有门槛；新判据要 110ms。
        // 小于 70 的一律当旧值，重置成 110。
        App.prefs.blinkHold = p.blinkHold >= 110 ? p.blinkHold : 130;
      }
      if (typeof p.blinkCal === 'boolean') App.prefs.blinkCal = p.blinkCal;
      if (typeof p.winkDebug === 'boolean') App.prefs.winkDebug = p.winkDebug;
      if (typeof p.sensLevel === 'number') App.prefs.sensLevel = clamp(p.sensLevel, 1, 5);
    } catch (e) {}
    /* 旧版本可能把 NAS 密码明文存在 localStorage：重写一遍偏好就抹掉了 */
    try { savePrefs(); } catch (e) {}
  }

  function savePrefs() {
    try {
      localStorage.setItem(PREFS_KEY, JSON.stringify({
        theme: App.prefs.theme, autoChrome: App.prefs.autoChrome,
        turnAnim: App.prefs.turnAnim, layout: App.prefs.layout, sort: App.prefs.sort,
        showRecent: App.prefs.showRecent,
        noteColor: App.prefs.noteColor, noteWidth: App.prefs.noteWidth,
        noteTool: App.prefs.noteTool,
        noteColors: App.prefs.noteColors, noteCustom: App.prefs.noteCustom,
        noteHlWidth: App.prefs.noteHlWidth, noteEraser: App.prefs.noteEraser,
        noteEraserMode: App.prefs.noteEraserMode,
        nasUrl: App.prefs.nasUrl, nasUser: App.prefs.nasUser, autoSync: !!App.prefs.autoSync, nasRecent: App.prefs.nasRecent,
        nasRemember: App.prefs.nasRemember, onlineComposer: App.prefs.onlineComposer,
        wink: App.prefs.wink, winkSwap: App.prefs.winkSwap, winkDebug: App.prefs.winkDebug,
        winkMode: App.prefs.winkMode, blinkSens: App.prefs.blinkSens,
        blinkHold: App.prefs.blinkHold, blinkCal: App.prefs.blinkCal,
        sensLevel: App.prefs.sensLevel,
      }));
    } catch (e) {}
  }

  try { applyAdaptiveLayout(); } catch (e) {}

  var darkQuery = window.matchMedia ? window.matchMedia('(prefers-color-scheme: dark)') : null;

  function resolvedTheme() {
    if (App.prefs.theme === 'light' || App.prefs.theme === 'dark') return App.prefs.theme;
    // 安卓壳注入的 system dark 优先：WebView 的 media query 在部分 MIUI 上不跟手
    if (typeof window.__sysDark === 'boolean') return window.__sysDark ? 'dark' : 'light';
    return darkQuery && darkQuery.matches ? 'dark' : 'light';
  }

  function syncThemeMeta(theme) {
    var meta = $('#meta-theme');
    if (meta) meta.setAttribute('content', theme === 'dark' ? '#000000' : '#f2f2f7');
  }

  function applyTheme(animate) {
    var next = resolvedTheme();
    var cur = document.documentElement.getAttribute('data-theme');
    document.documentElement.setAttribute('data-theme', next);
    syncThemeMeta(next);
    /* 让原生状态栏/导航栏图标跟着明暗切换（浅色=白底深图标） */
    try {
      if (window.ScoreStand && typeof window.ScoreStand.setUiTheme === 'function') {
        window.ScoreStand.setUiTheme(next === 'light');
      }
    } catch (e) {}
    if (!animate || !cur || cur === next || !MOTION_ON) return;
    // 切换主题时盖一层旧底色再淡出，避免整屏属性硬跳
    var veil = document.createElement('div');
    veil.id = 'theme-veil';
    veil.style.background = cur === 'dark' ? '#000000' : '#f2f2f7';
    veil.style.opacity = '1';
    document.body.appendChild(veil);
    requestAnimationFrame(function () {
      veil.style.opacity = '0';
      setTimeout(function () { if (veil.parentNode) veil.parentNode.removeChild(veil); }, 340);
    });
}

  var SORT_LABELS = { recent: '最近打开', name: '名称', pages: '页数', created: '导入时间' };

  /* ---------------- IndexedDB ---------------- */

  function openDB() {
    return new Promise(function (resolve, reject) {
      if (!window.indexedDB) { reject(new Error('no indexedDB')); return; }
      var req = indexedDB.open(DB_NAME, 2);
      req.onupgradeneeded = function () {
        var db = req.result;
        if (!db.objectStoreNames.contains('docs')) db.createObjectStore('docs', { keyPath: 'id' });
        if (!db.objectStoreNames.contains('folders')) db.createObjectStore('folders', { keyPath: 'id' });
        /* 渲染好的页面图（低清 JPEG）落盘：第二次打开同一本书，翻页就是从磁盘读图，
           一次 pdf.js 栅格化都不用跑。键是「文档id|页」 */
        if (!db.objectStoreNames.contains('pages')) db.createObjectStore('pages', { keyPath: 'id' });
      };
      req.onsuccess = function () { resolve(req.result); };
      req.onerror = function () { reject(req.error); };
    });
  }

  function dbAll(storeName) {
    return openDB().then(function (db) {
      return new Promise(function (resolve, reject) {
        var req = db.transaction(storeName, 'readonly').objectStore(storeName).getAll();
        req.onsuccess = function () { resolve(req.result || []); };
        req.onerror = function () { reject(req.error); };
      }).finally(function () { db.close(); });
    });
  }

  function dbPut(storeName, record) {
    return openDB().then(function (db) {
      return new Promise(function (resolve, reject) {
        var tx = db.transaction(storeName, 'readwrite');
        tx.objectStore(storeName).put(record);
        tx.oncomplete = resolve;
        tx.onerror = function () { reject(tx.error); };
      }).finally(function () { db.close(); });
    });
  }

  function dbGet(storeName, id) {
    return openDB().then(function (db) {
      return new Promise(function (resolve, reject) {
        var req = db.transaction(storeName, 'readonly').objectStore(storeName).get(id);
        req.onsuccess = function () { resolve(req.result || null); };
        req.onerror = function () { reject(req.error); };
      }).finally(function () { db.close(); });
    });
  }

  function dbDelete(storeName, id) {
    return openDB().then(function (db) {
      return new Promise(function (resolve, reject) {
        var tx = db.transaction(storeName, 'readwrite');
        tx.objectStore(storeName).delete(id);
        tx.oncomplete = resolve;
        tx.onerror = function () { reject(tx.error); };
      }).finally(function () { db.close(); });
    });
  }

  function persistDoc(doc) { App.nasDirty = true; return dbPut('docs', doc).catch(warnPersist); }
  function persistFolder(folder) { App.nasDirty = true; return dbPut('folders', folder).catch(warnPersist); }

  /* ---------------- 演示曲谱 ---------------- */

  var THEMES = {
    blue: { ink: '#2c3442', accent: '#007aff', title: '练习曲集' },
    amber: { ink: '#423526', accent: '#c8893f', title: '钢琴小品' },
    green: { ink: '#263d35', accent: '#34c759', title: '合唱谱' }
  };

  function demoSvg(n, count, themeName) {
    var theme = THEMES[themeName] || THEMES.blue;
    var lines = '';
    for (var s = 0; s < 4; s++) {
      var y = 155 + s * 235;
      for (var l = 0; l < 5; l++) {
        lines += '<line x1="72" y1="' + (y + l * 11) + '" x2="728" y2="' + (y + l * 11) +
          '" stroke="' + theme.ink + '" stroke-opacity="0.62" stroke-width="1.4"/>';
      }
      lines += '<line x1="72" y1="' + y + '" x2="72" y2="' + (y + 44) + '" stroke="' + theme.ink + '" stroke-width="2"/>';
      lines += '<line x1="728" y1="' + y + '" x2="728" y2="' + (y + 44) + '" stroke="' + theme.ink + '" stroke-width="2"/>';
      for (var k = 0; k < 7; k++) {
        var nx = 118 + k * 88;
        var ny = y + ((k * 7 + n * 3 + s * 2) % 5) * 11;
        lines += '<ellipse cx="' + nx + '" cy="' + ny + '" rx="7" ry="5" fill="' + theme.ink + '"/>';
        lines += '<line x1="' + (nx + 6) + '" y1="' + ny + '" x2="' + (nx + 6) + '" y2="' + (ny - 32) +
          '" stroke="' + theme.ink + '" stroke-width="2"/>';
      }
      lines += '<circle cx="90" cy="' + (y + 22) + '" r="6" fill="' + theme.accent + '"/>';
    }
    return '<svg xmlns="http://www.w3.org/2000/svg" width="800" height="1130" viewBox="0 0 800 1130">' +
      '<rect width="800" height="1130" fill="#fbfaf6"/>' +
      '<text x="72" y="86" font-family="sans-serif" font-size="30" fill="' + theme.ink + '">' +
      esc(theme.title) + ' · 第 ' + n + ' 页</text>' +
      '<line x1="72" y1="104" x2="728" y2="104" stroke="' + theme.accent + '" stroke-width="2"/>' +
      lines +
      '<text x="400" y="1090" text-anchor="middle" font-family="sans-serif" font-size="22" fill="#767c86">' +
      n + ' / ' + count + '</text></svg>';
  }

  function demoPageUrl(doc, n) {
    return 'data:image/svg+xml;charset=utf-8,' + encodeURIComponent(demoSvg(n, doc.pageCount, doc.theme || 'blue'));
  }

  function makeDemoPages(doc) {
    var pages = [];
    for (var i = 0; i < doc.pageCount; i++) {
      pages.push({ kind: 'demo', url: demoPageUrl(doc, i + 1), width: 800, height: 1130 });
    }
    return pages;
  }

  function imageFromUrl(url) {
    return new Promise(function (resolve, reject) {
      var img = new Image();
      img.onload = function () { resolve(img); };
      img.onerror = reject;
      img.src = url;
      if (img.complete && img.naturalWidth > 0) resolve(img);
    });
  }

  function thumbFromImage(img) {
    var maxW = 260;
    var scale = Math.min(1, maxW / img.naturalWidth);
    var canvas = document.createElement('canvas');
    canvas.width = Math.max(1, Math.round(img.naturalWidth * scale));
    canvas.height = Math.max(1, Math.round(img.naturalHeight * scale));
    canvas.getContext('2d').drawImage(img, 0, 0, canvas.width, canvas.height);
    return canvas.toDataURL('image/jpeg', 0.74);
  }

  function pdfThumb(pdf) {
    return pdf.getPage(1).then(function (page) {
      var vp = page.getViewport({ scale: 1 });
      var view = page.getViewport({ scale: 260 / vp.width });
      var canvas = document.createElement('canvas');
      canvas.width = Math.max(1, Math.round(view.width));
      canvas.height = Math.max(1, Math.round(view.height));
      return page.render({ canvasContext: canvas.getContext('2d'), viewport: view, background: '#ffffff' }).promise
        .then(function () { return canvas.toDataURL('image/jpeg', 0.74); });
    });
  }

  /* 清掉老版本播种的演示曲谱：连同它们自带的文件夹（里面没有别的书才删） */
  async function purgeDemoDocs() {
    var demos = (App.docs || []).filter(function (d) { return d && d.kind === 'demo'; });
    if (!demos.length) return;
    demos.forEach(function (d) { try { dbDelete('docs', d.id); } catch (e) {} });
    App.docs = App.docs.filter(function (d) { return !d || d.kind !== 'demo'; });
    var fids = {};
    demos.forEach(function (d) { if (d.folder) fids[d.folder] = 1; });
    Object.keys(fids).forEach(function (fid) {
      var used = App.docs.some(function (d) { return d && d.folder === fid && !d.deletedAt; });
      if (used) return;
      App.folders = (App.folders || []).filter(function (f) { return f.id !== fid; });
      try { dbDelete('folders', fid); } catch (e) {}
    });
  }

  function seedDemo() {
    var now = Date.now();
    var folders = [
      { id: 'f_practice', name: '日常练习', createdAt: now - 86400000 * 12 },
      { id: 'f_stage', name: '演出曲目', createdAt: now - 86400000 * 5 }
    ];
    App.folders = folders.slice();
    var specs = [
      { name: '练习曲集', theme: 'blue', count: 8, folder: 'f_practice', ago: 2 },
      { name: '钢琴小品', theme: 'amber', count: 6, folder: 'f_stage', ago: 5 },
      { name: '合唱谱', theme: 'green', count: 10, folder: null, ago: 11 }
    ];
    App.docs = specs.map(function (s, i) {
      return {
        id: uid(), name: s.name, kind: 'demo', theme: s.theme, pageCount: s.count,
        thumb: '', folder: s.folder, favorite: i === 0, deletedAt: 0,
        createdAt: now - 86400000 * (s.ago + 20), updatedAt: now - 86400000 * s.ago,
        lastPage: i === 0 ? 2 : 0
      };
    });
    return Promise.all([
      Promise.all(folders.map(persistFolder)),
      Promise.all(App.docs.map(function (doc) {
        return imageFromUrl(demoPageUrl(doc, 1)).then(function (img) {
          doc.thumb = thumbFromImage(img);
          return persistDoc(doc);
        }).catch(function () {});
      }))
    ]);
  }

  /* ---------------- 第一页版式：标题 / 作曲 / 调号 ----------------
     谱子上印的字比文件名可靠：文件叫「雪花 快乐(1) - 副本」，
     页面上第一行大字才是「雪花的快乐」。有文本层（或 OCR 有行框）时，
     按字号挑最大的一行当标题，再用「作曲：」这类标签取作者，
     最后用正则找调号（降B大调 / B♭ major / d-Moll …）。
     没有文本层就退回文件名清洗，作者和调号留空。 */

  function cleanTitle(name) {
    var t = String(name || '');
    t = t.replace(/\.[A-Za-z0-9]{2,5}$/, '');
    t = t.replace(/[《》]/g, '');
    t = t.replace(/^\d{4}[-_.年]\d{1,2}[-_.月]?\d{0,2}日?\s*/, '');  // 2024-05 / 2024.5.1 这类日期前缀
    t = t.replace(/^[\s\d]*[.、，_\-]+\s*/, '');                 // 01. 02 - 这类编号前缀
    t = t.replace(/[（(\[【][^）)\]】]{0,24}[）)\]】]/g, ' ');        // (1) 【伴奏版】
    /* 「- 副本」「_伴奏」这类尾巴可能叠好几个，剥到不再变为止 */
    for (var i = 0; i < 3; i++) {
      var before = t;
      t = t.replace(/[-_—~\s]*(副本|复件|拷贝|copy|final|定稿|正谱|简谱|伴奏谱|钢琴伴奏|伴奏)\s*\d*\s*$/i, '');
      if (t === before) break;
    }
    t = t.replace(/[_\s]+/g, ' ').replace(/[-—~]\s*$/, '');
    return t.trim() || String(name || '');
  }

  /* ---------------- 调号 ----------------
     两种来源，优先看印在纸上的文本，其次数升降号：
       1) 中文谱常见的 `1=bB`、`降B调`、`降E大调`；
       2) 线谱开头那一串调号本身：几个降号 / 几个升号。
          2 个降号 = 降B 调，3 个降号 = 降E 调 …（升号同理：2 个升号 = D 调）
     数出来只给大调名，和简谱的 `1=bB` 说法一致 —— 这是中文用户最认的写法。 */

  var MAJOR_SHARP = ['C', 'G', 'D', 'A', 'E', 'B', '升F', '升C'];
  var MAJOR_FLAT = ['C', 'F', '降B', '降E', '降A', '降D', '降G', '降C'];

  function keyByCount(n, kind) {
    if (n < 1 || n > 7) return '';
    return (kind === 'sharp' ? MAJOR_SHARP : MAJOR_FLAT)[n] + '调';
  }

  /* 一整行几乎只有升降号（线谱开头的调号就是这样）才认，别把单词里的 b 当降号 */
  function keyFromAccidentalRun(line) {
    var t = String(line || '').trim();
    if (!t || t.length > 24) return '';
    var run = t.match(/[♭b]{2,7}/);
    if (run && !/[A-Za-z]/.test(t.replace(/[♭b]/g, ''))) return keyByCount(run[0].length, 'flat');
    run = t.match(/[♯#]{2,7}/);
    if (run && !/[A-Za-z]/.test(t.replace(/[♯#]/g, ''))) return keyByCount(run[0].length, 'sharp');
    return '';
  }

  function findKey(text) {
    var s = String(text || '');
    // 简谱：1=bB / 1 = bE / 1=B
    var m = s.match(/1\s*[=＝]\s*([b♭#♯]?)\s*([A-Ha-h])(?![A-Za-z])/);
    if (m) {
      var acc = m[1] === '#' || m[1] === '♯' ? '升' : (m[1] === 'b' || m[1] === '♭' ? '降' : '');
      var r = m[2].toUpperCase();
      if (r === 'H') r = 'B';
      return acc + r + '调';
    }
    // 中文：降B调 / 降E大调 / g小调
    m = s.match(/([升降#♯♭]?)\s*([A-Ga-g])\s*(大调|小调|调)/);
    if (m) {
      var a2 = m[1] === '#' || m[1] === '♯' ? '升' : (m[1] === '♭' ? '降' : (m[1] || ''));
      return a2 + m[2].toUpperCase() + (m[3] === '小调' ? '小调' : '调');
    }
    // 意大利唱名：Do/Re/Mi/Fa/Sol/La/Si + maggiore/minore
    var SOLFEGE = { do: 'C', re: 'D', mi: 'E', fa: 'F', sol: 'G', la: 'A', si: 'B' };
    m = s.match(/\b(Do|Re|Mi|Fa|Sol|La|Si)\s*(maggiore|minore)\b/i);
    if (m) return SOLFEGE[m[1].toLowerCase()] + (m[2].toLowerCase() === 'minore' ? '小调' : '调');
    // 欧洲写法：B major / B-Dur / d-Moll / Sol maggiore
    m = s.match(/\b([A-H][#♯b♭]?)\s*[-–]?\s*(major|minor|maj|min|dur|moll|maggiore|minore|majeur|mineur)\b/i);
    if (m) {
      var root = m[1].toUpperCase();
      var accid = root.length > 1 ? root.slice(1) : '';
      root = root[0];
      if (root === 'H') root = 'B';
      var flat = accid === 'B' || accid === '♭' || accid === 'b';
      var sharp = accid === '#' || accid === '♯';
      var minor = /min|moll|minore|mineur/i.test(m[2]);
      return (flat ? '降' : (sharp ? '升' : '')) + root + (minor ? '小调' : '调');
    }
    return keyFromAccidentalRun(s);
  }

  /* 先逐行找「文字写明的调」（1=bB 那种），找不到再数调号里的升降号 */
  function findKeyInLines(lines, fullText) {
    var i, k;
    for (i = 0; i < (lines || []).length; i++) {
      k = findKey(lines[i].t);
      if (k && /[=＝升降]|[A-H]\s*(major|minor|dur|moll)/i.test(lines[i].t)) return k;
    }
    k = findKey(fullText || '');
    if (k) return k;
    for (i = 0; i < (lines || []).length; i++) {
      k = keyFromAccidentalRun(lines[i].t);
      if (k) return k;
    }
    return '';
  }

  /* 作者：优先「作曲：X」这种标签；没有标签就找「X 曲」的落款（曲 比 词 优先，
     因为要的是作曲者）；英文认 music by / composed by */
  var COMPOSER_STOP = /(歌|舞|戏|乐|编|作|谱|插|配|全|套|组)$/;

  function composerFromLine(t) {
    var m = String(t || '').match(/(作\s*曲|作\s*词|词\s*曲|编\s*曲|译\s*配)\s*[:：]?\s*([^\s，,。;；、|]{2,14})/);
    if (m) return m[2];
    m = String(t || '').match(/([\u4e00-\u9fa5·]{2,8})\s*曲(?!\s*[子调目])/);
    if (m && !COMPOSER_STOP.test(m[1])) return m[1];
    m = String(t || '').match(/(?:music\s+by|composed\s+by)\s+([A-Z][A-Za-z.\- ]{2,24})/i);
    if (m) return m[1].trim();
    return '';
  }

  function findComposer(lines, fullText) {
    var i, got;
    for (i = 0; i < (lines || []).length; i++) {
      got = composerFromLine(lines[i].t);
      if (got) return got;
    }
    got = composerFromLine(fullText || '');
    return got || '';
  }

  /* 外国作曲家给中文名：中文用户不认 Puccini，认的是「普契尼」。
     只做常见姓氏的对照，认不出来就原样保留 —— 宁可显示原名，也不要乱译。 */
  var COMPOSER_CN = {
    puccini: '普契尼', verdi: '威尔第', donizetti: '多尼采蒂', bellini: '贝利尼', rossini: '罗西尼',
    leoncavallo: '莱翁卡瓦洛', mascagni: '马斯卡尼', giordano: '焦尔达诺', cilea: '奇莱亚',
    catalani: '卡塔拉尼', respighi: '雷斯庇基', tosti: '托斯蒂', scarlatti: '斯卡拉蒂',
    schubert: '舒伯特', schumann: '舒曼', brahms: '勃拉姆斯', wolf: '沃尔夫', strauss: '施特劳斯',
    mahler: '马勒', mozart: '莫扎特', beethoven: '贝多芬', bach: '巴赫', handel: '亨德尔',
    haydn: '海顿', weber: '韦伯', mendelssohn: '门德尔松', bruch: '布鲁赫', bruckner: '布鲁克纳',
    chopin: '肖邦', liszt: '李斯特', tchaikovsky: '柴可夫斯基', rachmaninoff: '拉赫玛尼诺夫',
    mussorgsky: '穆索尔斯基', borodin: '鲍罗丁', 'rimsky-korsakov': '里姆斯基-科萨科夫',
    debussy: '德彪西', ravel: '拉威尔', faure: '福雷', duparc: '迪帕克', hahn: '阿恩',
    gounod: '古诺', bizet: '比才', massenet: '马斯内', berlioz: '柏辽兹', franck: '弗朗克',
    chausson: '肖松', satie: '萨蒂', poulenc: '普朗克', delibes: '德利布', offenbach: '奥芬巴赫',
    britten: '布里顿', quilter: '奎尔特', butterworth: '巴特沃斯', barber: '巴伯', copland: '科普兰',
    gershwin: '格什温', bernstein: '伯恩斯坦', grieg: '格里格', sibelius: '西贝柳斯',
    dvorak: '德沃夏克', smetana: '斯美塔那', janacek: '亚纳切克', bartok: '巴托克', kodaly: '柯达伊',
    granados: '格拉纳多斯', falla: '法雅', rodrigo: '罗德里戈', obradors: '奥布拉多斯',
    'villa-lobos': '维拉-罗伯斯', piazzolla: '皮亚佐拉', gluck: '格鲁克', monteverdi: '蒙特威尔第',
    pergolesi: '佩尔戈莱西', vivaldi: '维瓦尔第', telemann: '泰勒曼', salieri: '萨列里',
    'saint-saens': '圣-桑', delius: '戴留斯', holst: '霍尔斯特', elgar: '埃尔加', walton: '沃尔顿'
  };
  var COMPOSER_RE = null;

  function cnComposer(name) {
    var s = String(name || '').trim();
    if (!s) return '';
    if (/[\u4e00-\u9fa5]/.test(s)) return s;                 // 本来就是中文，原样用
    if (!COMPOSER_RE) {
      var keys = Object.keys(COMPOSER_CN).sort(function (a, b) { return b.length - a.length; });
      COMPOSER_RE = new RegExp('(?:^|[^a-z])(' + keys.join('|') + ')(?![a-z])', 'i');
    }
    var m = s.match(COMPOSER_RE);
    if (m) return COMPOSER_CN[m[1].toLowerCase()] || s;
    return s;
  }

  /* 像人名的短行：中文 2~5 字（去掉「女高音」这类声部词）、拉丁名 1~4 个首字母大写单词 */
  var NAME_STOP = /^(女高音|男高音|女中音|男中音|钢琴|独唱|合唱|齐唱|简谱|正谱|五线谱|伴奏|声乐|艺术歌曲)$/;

  function nameLike(t) {
    var s = String(t || '').trim();
    if (!s || s.length > 40) return '';
    if (/\d/.test(s)) return '';
    if (/[，,。;；：:、]/.test(s)) return '';
    if (/^[\u4e00-\u9fa5·]{2,5}$/.test(s)) return NAME_STOP.test(s) ? '' : s;
    if (/^[A-Z][A-Za-z.'\-]*(\s+[A-Z][A-Za-z.'\-]*){0,3}$/.test(s)) return s;
    return '';
  }

  /* 一段一页的文字行（含字号）→ 标题 / 作者 / 调号 */
  function analyzePage(lines, fallbackName, fullText) {
    var list = lines || [];
    var out = { title: '', composer: '', key: findKeyInLines(list, fullText || list.map(function (l) { return l.t; }).join(' ')) };
    var best = null;
    list.forEach(function (l) {
      var t = String(l.t || '').replace(/^[《“"\s]+|[》”"\s]+$/g, '').trim();
      if (t.length < 2 || t.length > 40) return;
      if (!/[\u4e00-\u9fa5A-Za-z]/.test(t)) return;
      if (composerFromLine(t)) return;                   // 作者行不是标题
      if (findKey(t)) return;                            // 调号行不是标题
      if (/^(第\s*\d+\s*页|page\s*\d+)/i.test(t)) return;
      if (!best || (l.h || 0) > (best.h || 0) + 0.6) best = { t: t, h: l.h || 0, y: l.y || 0 };
    });
    out.title = best ? best.t : cleanTitle(fallbackName || '');
    out.composer = findComposer(list, fullText);
    /* 没有「作曲：」标签时，按版式猜：标题正下方、字号小一档、长得像人名的那一行 */
    if (!out.composer && best) {
      for (var i = 0; i < list.length; i++) {
        var l = list[i];
        if (l.y >= best.y || best.y - l.y > 170) continue;
        if (l.h && best.h && l.h > best.h * 0.98) continue;
        var nm = nameLike(l.t);
        if (nm) { out.composer = nm; break; }
      }
    }
    return out;
  }

  /* 卡片上显示的名字：
     **优先用 PDF 文件名**（用户自己起的中文名，比如「咪咪」），
     不要拿页面上印的外文原名去盖它 —— 面向中文用户，Nessun dorma 不如「今夜无人入睡」好认。
     只有文件名是 IMG_2031 这种没法看的时候，才退回页面标题。 */
  function displayTitle(d) {
    if (!d) return '';
    var byName = cleanTitle(d.name || '');
    var solid = byName.replace(/[^\u4e00-\u9fa5A-Za-z0-9]/g, '').length;
    /* 相机/扫描仪那种 IMG_2031、Screenshot、未命名 的名字没信息量，这时才用页面标题 */
    var junk = /^(img|dsc|dscn|pxl|mvimg|screenshot|scan|doc|untitled|文档|扫描|未命名|新建|无标题)/i.test(byName);
    if (solid >= 2 && !junk) return byName;
    return d.title || byName || '';
  }

  /* 第一页按「行」取出来，带字号：标题靠字号挑，不靠猜 */
  function pdfPageLines(pdf) {
    if (!pdf || !pdf.numPages) return Promise.resolve([]);
    return pdf.getPage(1).then(function (page) {
      return page.getTextContent().then(function (tc) {
        var rows = {};
        tc.items.forEach(function (it) {
          var str = String(it.str || '');
          if (!str.trim()) return;
          var tr = it.transform || [1, 0, 0, 1, 0, 0];
          var y = Math.round(tr[5]);
          var size = it.height || Math.abs(tr[3]) || 0;
          var k = Math.round(y / 7);
          var row = rows[k] || (rows[k] = { y: y, h: 0, parts: [] });
          row.h = Math.max(row.h, size);
          row.parts.push({ x: tr[4] || 0, s: str });
        });
        return Object.keys(rows).map(function (k) {
          var r = rows[k];
          r.parts.sort(function (a, b) { return a.x - b.x; });
          return {
            t: r.parts.map(function (p) { return p.s; }).join(' ').replace(/\s+/g, ' ').trim(),
            h: r.h, y: r.y
          };
        }).filter(function (l) { return l.t; })
          .sort(function (a, b) { return b.y - a.y; });
      });
    }).catch(function () { return []; });
  }

  function langSleep(ms) {
    return new Promise(function (r) { setTimeout(r, ms); });
  }

  /* ---------------- 扫描件：端上 OCR 补判 ----------------
     扫描版没有文本层，pdf.js 抽出来是空的。这时把第一页上半部分栅格化，
     交给原生侧的 ML Kit（离线，不联网）认字，认出来的文本仍然走上面同一套判别。
     没有原生桥（浏览器里、或安卓包还没更新）就自动跳过。 */
  var ocrPending = {};
  var ocrSeq = 0;
  var ocrCache = {};
  var ocrTried = {};   /* 只在内存里缓存，不写偏好：老用户升级后 prefs 里没有这个键 */
  var ocrFails = 0;
  var ocrDisabled = false;

  function ocrAvailable() {
    return !ocrDisabled && !!(window.ScoreStand && typeof window.ScoreStand.ocrImage === 'function');
  }

  window.__ocrResult = function (id, text) {
    var p = ocrPending[id];
    if (!p) return;
    delete ocrPending[id];
    ocrFails = 0;
    p.resolve(String(text || ''));
  };

  function ocrBase64(b64) {
    return new Promise(function (resolve) {
      if (!ocrAvailable()) { resolve(''); return; }
      var id = 'o' + (++ocrSeq);
      var timer = setTimeout(function () {
        delete ocrPending[id];
        /* 连续两次没回话：原生侧大概没接上（旧包、或桥挂了），
           这一轮剩下的谱子直接跳过，别让每本都白等 12 秒 */
        ocrFails++;
        if (ocrFails >= 2) ocrDisabled = true;
        resolve('');
      }, 12000);
      ocrPending[id] = { resolve: function (t) { clearTimeout(timer); resolve(t); } };
      try {
        window.ScoreStand.ocrImage(b64, id);
      } catch (e) {
        delete ocrPending[id]; clearTimeout(timer); resolve('');
      }
    });
  }

  /* 只截上半页：标题和歌词都在上面；下半页是线谱和力度/速度记号，
     认进来会拿一堆 Andante / dolce 把票投给意大利语 */
  function topSlice(canvas, ratio) {
    var h = Math.max(1, Math.round(canvas.height * (ratio || 0.6)));
    var out = document.createElement('canvas');
    out.width = canvas.width; out.height = h;
    out.getContext('2d').drawImage(canvas, 0, 0, canvas.width, h, 0, 0, canvas.width, h);
    return out;
  }

  /* 只认字，不做判断：声乐/器乐、语言、标题/作者都由上层统一裁决。
     返回 {text, lines}：线条带高度，标题就靠「谁的字最大」挑 */
  async function ocrTextOf(doc, pdf) {
    if (!ocrAvailable()) return { text: '', lines: [] };
    var canvas = null;
    try {
      if (doc.kind === 'pdf' && pdf) {
        var page = await pdf.getPage(1);
        var base = page.getViewport({ scale: 1 });
        var vp = page.getViewport({ scale: clamp(1100 / base.width, 1, 3) });
        var full = document.createElement('canvas');
        full.width = Math.round(vp.width); full.height = Math.round(vp.height);
        await page.render({ canvasContext: full.getContext('2d'), viewport: vp, background: '#ffffff' }).promise;
        try { page.cleanup(); } catch (e) {}
        canvas = topSlice(full, 0.6);
      } else if (doc.kind === 'images' && doc.blobs && doc.blobs[0]) {
        var url = URL.createObjectURL(doc.blobs[0]);
        try {
          var img = await imageFromUrl(url);
          var w = Math.min(1200, img.naturalWidth || 1000);
          var h = Math.round(w * (img.naturalHeight || 1400) / (img.naturalWidth || 1000));
          var c = document.createElement('canvas');
          c.width = w; c.height = h;
          c.getContext('2d').drawImage(img, 0, 0, w, h);
          canvas = topSlice(c, 0.6);
        } finally { URL.revokeObjectURL(url); }
      }
    } catch (e) { return { text: '', lines: [] }; }
    if (!canvas) return { text: '', lines: [] };
    var data = canvas.toDataURL('image/jpeg', 0.82);
    var raw = await ocrBase64(data.slice(data.indexOf(',') + 1));
    if (raw && raw.charAt(0) === '{') {
      try {
        var obj = JSON.parse(raw);
        var lines = (obj.lines || []).map(function (l) {
          return { t: String(l.t || ''), h: Number(l.h) || 0 };
        }).filter(function (l) { return l.t; });
        return { text: lines.map(function (l) { return l.t; }).join(' '), lines: lines };
      } catch (e) {}
    }
    return { text: raw || '', lines: [] };
  }

  /* 后台补课：老曲谱没算过「作曲 / 调号」，逐个读第一页补齐。
     一次只跑一本，读谱时让路（别跟翻页抢主线程）。 */
  var profQueue = [];
  var profScanning = false;
  App.profScan = { done: 0, total: 0 };

  function queueProfileScan(docs) {
    docs.forEach(function (d) {
      if (!d) return;
      if (d.kind === 'pdf' && d.buffer) profQueue.push(d);
      else if (d.kind === 'images' && d.blobs && d.blobs.length) profQueue.push(d);
    });
    App.profScan.total = Math.max(App.profScan.total, App.profScan.done + profQueue.length);
    runProfileScan();
  }

  /* ---------------- 联网补作曲 ----------------
     本地只认「作曲：X」「X 曲」这类落款；外文谱常常只印一个名字、或者压根没有中文。
     这时拿页面标题 / 文件名去 MusicBrainz 查一次，查到作曲者再用中文名表翻译。
     **调号完全不上网** —— 那是看谱面文字得出的本地结论。
     官方限速 1 次/秒，所以串行 + 间隔；连续失败两次就整轮关掉，别拿坏网拖住扫描。 */
  var onlineFails = 0;
  var onlineOff = false;
  var lastMbCall = 0;

  function msleep(ms) { return new Promise(function (r) { setTimeout(r, ms); }); }

  async function mbComposerOf(title) {
    if (onlineOff || onlineFails >= 2) return '';
    if (navigator.onLine === false) return '';
    var wait = 1300 - (Date.now() - lastMbCall);
    if (wait > 0) await msleep(wait);
    lastMbCall = Date.now();
    var url = 'https://musicbrainz.org/ws/2/work/?query=' +
      encodeURIComponent('work:"' + title + '"') + '&fmt=json&limit=4&inc=artist-rels';
    try {
      var ctrl = typeof AbortController === 'function' ? new AbortController() : null;
      var timer = ctrl ? setTimeout(function () { ctrl.abort(); }, 7000) : 0;
      var res = await fetch(url, { signal: ctrl ? ctrl.signal : undefined });
      if (timer) clearTimeout(timer);
      if (!res.ok) {
        // 503 多半是限速：等一拍再来一次，仍不行就记一次失败
        if (res.status === 503) {
          await msleep(1400);
          lastMbCall = Date.now();
          var res2 = await fetch(url);
          if (!res2.ok) { onlineFails++; return ''; }
          res = res2;
        } else { onlineFails++; return ''; }
      }
      var data = await res.json();
      var works = (data && data.works) || [];
      var norm = function (x) {
        return String(x || '').toLowerCase().replace(/[^a-z0-9\u4e00-\u9fa5]/g, '');
      };
      var want = norm(title);
      var best = null;
      for (var i = 0; i < works.length; i++) {
        var rels = works[i].relations || [];
        var who = '';
        for (var j = 0; j < rels.length; j++) {
          if (rels[j].type === 'composer' && rels[j].artist && rels[j].artist.name) {
            who = rels[j].artist.name;
            break;
          }
        }
        // 民歌/佚名不算作者，宁可不填
        if (!who || /^(\[|traditional|anonymous|unknown|various)/i.test(who)) continue;
        // 标题完全对上的排在前面，再看 MB 自己的匹配分
        var rank = (norm(works[i].title) === want ? 1000 : 0) + (Number(works[i].score) || 0);
        if (!best || rank > best.rank) best = { name: who, rank: rank };
      }
      onlineFails = 0;
      return best ? best.name : '';
    } catch (e) {
      onlineFails++;
      return '';
    }
  }

  async function onlineComposerFor(doc) {
    /* 默认关闭；设置里打开「联网识别作曲家」才会查 MusicBrainz */
    if (!App.prefs.onlineComposer) return '';
    var tries = [];
    if (doc.title) tries.push(doc.title);
    var byName = cleanTitle(doc.name || '');
    if (byName && tries.indexOf(byName) < 0) tries.push(byName);
    for (var i = 0; i < tries.length; i++) {
      var t = String(tries[i] || '').trim();
      if (t.length < 2 || t.length > 80) continue;
      /* 中文曲名在 MusicBrainz 里同名歌曲太多，查出来基本是误匹配 —— 只查拉丁文标题 */
      var latin = (t.match(/[A-Za-z]/g) || []).length;
      var cjk = (t.match(/[\u4e00-\u9fa5]/g) || []).length;
      if (latin < 3 || cjk > latin) continue;
      var name = await mbComposerOf(t);
      if (name) return name;
    }
    return '';
  }

  /* 本地没认出来、或者认出来了但不在中文名表里（还是外文），才值得上网 */
  function composerNeedsOnline(doc) {
    if (!doc.composer) return true;
    if (/[\u4e00-\u9fa5]/.test(doc.composer)) return false;
    return cnComposer(doc.composer) === doc.composer;
  }

  /* 一本书的结论：标题（兜底）/ 作曲 / 调号。
     有文本层直接读（快、准）；几乎没有字（扫描件）才让 OCR 认一遍 ——
     只对「基本没字」的走 OCR，免得整座库白跑。 */
  async function profileDoc(doc, pdf) {
    var lines = pdf ? await pdfPageLines(pdf) : [];
    var text = lines.map(function (l) { return l.t; }).join(' ');
    var src = 'pdf';
    if (text.replace(/\s/g, '').length < 6) {
      /* 读谱时不跑 OCR：它要把一整页栅格化再编码成 JPEG，全在主线程上，
         正好压在翻页那几帧就是「卡一下」。等回到库里再补 */
      if (App.view === 'reader' || App.opening) return { deferred: true };
      var ocr = await ocrTextOf(doc, pdf);
      if (ocr.text) { lines = ocr.lines; text = ocr.text; src = 'ocr'; }
      else src = 'none';
    }
    var layout = analyzePage(lines, doc.name, text);
    return { src: src, title: layout.title, composer: layout.composer, key: layout.key };
  }

  /* 识别结果单独存 localStorage：
     docs 里一条记录带着整本 PDF 的 buffer，改个作曲名就要把 20MB 重新结构化克隆一遍，
     扫 50 本等于写 1GB —— 那才是「有时候卡一下」的真凶。这里只存几百字节。 */
  function saveProfile(doc) {
    try {
      var all = {};
      try { all = JSON.parse(localStorage.getItem('profiles') || '{}') || {}; } catch (e) {}
      all[doc.id] = {
        title: doc.title || '', composer: doc.composer || '',
        key: doc.key || '', profiled: doc.profiled || 0, src: doc.profSrc || '',
        online: doc.composerSrc === 'online' ? 1 : 0
      };
      localStorage.setItem('profiles', JSON.stringify(all));
    } catch (e) {}
  }

  function loadProfiles() {
    var all = {};
    try { all = JSON.parse(localStorage.getItem('profiles') || '{}') || {}; } catch (e) { return; }
    App.docs.forEach(function (d) {
      var p2 = all[d.id];
      if (!p2) return;
      if (p2.title) d.title = p2.title;
      if (p2.composer) d.composer = p2.composer;
      if (p2.key) d.key = p2.key;
      if (p2.profiled) d.profiled = p2.profiled;
      if (p2.src) d.profSrc = p2.src;
      if (p2.online) d.composerSrc = 'online';
    });
  }

  function applyProfile(doc, prof) {
    doc.profiled = 2;
    doc.profSrc = prof.src;
    /* 只在页面上真读到东西时才覆盖：读到空串说明这本没文本层，别把已有信息抹掉 */
    if (prof.title && prof.title !== cleanTitle(doc.name)) doc.title = prof.title;
    doc.composer = cnComposer(prof.composer || doc.composer || '');
    doc.key = prof.key || doc.key || '';
  }

  async function runProfileScan() {
    if (profScanning) return;
    profScanning = true;
    while (profQueue.length) {
      if (App.view === 'reader' || App.opening) { await langSleep(1200); continue; }
      var doc = profQueue.shift();
      if (!doc || doc.deletedAt) continue;
      var pdf = null;
      try {
        if (doc.kind === 'pdf' && doc.buffer) {
          pdf = await pdfLib.getDocument({ data: doc.buffer.slice(0) }).promise;
        }
        var prof = await profileDoc(doc, pdf);
        if (prof && prof.deferred) {
          // 用户在读谱：这本放回队尾，等回到曲谱库再算
          if (pdf) { try { pdf.destroy(); } catch (e) {} }
          profQueue.push(doc);
          await langSleep(1200);
          continue;
        }
        applyProfile(doc, prof);
        if (pdf) { try { pdf.destroy(); } catch (e) {} }
        if (composerNeedsOnline(doc)) {
          var online = await onlineComposerFor(doc);
          if (online) { doc.composer = cnComposer(online); doc.composerSrc = 'online'; }
        }
        saveProfile(doc);
      } catch (e) {
        if (pdf) { try { pdf.destroy(); } catch (err) {} }
      }
      App.profScan.done++;
      scheduleLibRefresh();
      await langSleep(ocrAvailable() ? 160 : 80);
    }
    profScanning = false;
    scheduleLibRefresh();
  }

  var libRefreshTimer = 0;
  /* 识别结果陆续回来时别一本一本地重绘网格：攒 600ms 刷一次 */
  function scheduleLibRefresh() {
    clearTimeout(libRefreshTimer);
    libRefreshTimer = setTimeout(function () {
      if (App.view === 'library') renderLibrary();
      if (App.view === 'settings') renderSettings();
    }, 600);
  }

  /* ---------------- 导入 ---------------- */

  function sortFiles(files) {
    return files.slice().sort(function (a, b) {
      return a.name.localeCompare(b.name, undefined, { numeric: true, sensitivity: 'base' });
    });
  }

  function createPdfDoc(file) {
    var name = file.name.replace(/\.pdf$/i, '');
    return file.arrayBuffer().then(function (buffer) { return pdfDocFromBuffer(name, buffer); });
  }

  /* 从内存里的字节建一本书（导入文件、从 NAS 下载都走这里） */
  /* ---------------- 曲名标准化：常见古典曲目的通行中文译名 ----------------
     只用「大多数人公认」的叫法；拿不准就不改，保留原名。 */
  var STD_NUM = ['零','一','二','三','四','五','六','七','八','九','十','十一','十二','十三','十四','十五','十六','十七','十八','十九','二十','二十一','二十二','二十三','二十四'];
  function cnNum(n) {
    var i = parseInt(n, 10);
    if (!i || i < 0) return '';
    if (i < STD_NUM.length) return STD_NUM[i];
    return String(i);
  }
  /* c: 作曲家关键词（英文/中文都行）；re: 作品名匹配；z: 生成中文名 */
  var STD_RULES = [
    { c: ['liszt','李斯特'], re: /transcendental|超技|超级练习曲/i, z: function () { return '超技练习曲'; } },
    { c: ['liszt','李斯特'], re: /paganini|帕格尼尼/i, z: function () { return '帕格尼尼大练习曲'; } },
    { c: ['liszt','李斯特'], re: /hungarian rhapsod(?:y|ies)\s*(?:no\.?\s*)?(\d+)?/i, z: function (m) { return (m[1] ? '第' + cnNum(m[1]) + ' ' : '') + '匈牙利狂想曲'; } },
    { c: ['liszt','李斯特'], re: /liebestr(?:aum|äume)|爱之梦/i, z: function () { return '爱之梦'; } },
    { c: ['liszt','李斯特'], re: /campanella|钟声|^钟$/i, z: function () { return '钟'; } },
    { c: ['liszt','李斯特'], re: /piano concerto\s*(?:no\.?\s*)?(\d)?/i, z: function (m) { return '第' + cnNum(m[1] || '1') + '钢琴协奏曲'; } },
    { c: ['liszt','李斯特'], re: /sonata in b minor|b小调.*奏鸣曲/i, z: function () { return 'b小调钢琴奏鸣曲'; } },
    { c: ['liszt','李斯特'], re: /ann(?:é|e)es de p(?:è|e)lerinage|旅游岁月|巡礼之年/i, z: function () { return '旅游岁月'; } },
    { c: ['liszt','李斯特'], re: /totentanz|死之舞/i, z: function () { return '死之舞'; } },
    { c: ['liszt','李斯特'], re: /mephisto|梅菲斯特/i, z: function () { return '梅菲斯特圆舞曲'; } },
    { c: ['liszt','李斯特'], re: /consolations?|安慰曲/i, z: function () { return '安慰曲'; } },
    { c: ['beethoven','贝多芬'], re: /symphony\s*(?:no\.?\s*)?5|第五交响曲/i, z: function () { return '第五交响曲「命运」'; } },
    { c: ['beethoven','贝多芬'], re: /symphony\s*(?:no\.?\s*)?9|第九交响曲/i, z: function () { return '第九交响曲「合唱」'; } },
    { c: ['beethoven','贝多芬'], re: /symphony\s*(?:no\.?\s*)?3|第三交响曲/i, z: function () { return '第三交响曲「英雄」'; } },
    { c: ['beethoven','贝多芬'], re: /symphony\s*(?:no\.?\s*)?6|第六交响曲/i, z: function () { return '第六交响曲「田园」'; } },
    { c: ['beethoven','贝多芬'], re: /piano sonata\s*(?:no\.?\s*)?14|月光/i, z: function () { return '第十四钢琴奏鸣曲「月光」'; } },
    { c: ['beethoven','贝多芬'], re: /piano sonata\s*(?:no\.?\s*)?8|悲怆/i, z: function () { return '第八钢琴奏鸣曲「悲怆」'; } },
    { c: ['beethoven','贝多芬'], re: /piano sonata\s*(?:no\.?\s*)?23|热情/i, z: function () { return '第二十三钢琴奏鸣曲「热情」'; } },
    { c: ['beethoven','贝多芬'], re: /piano concerto\s*(?:no\.?\s*)?5|皇帝/i, z: function () { return '第五钢琴协奏曲「皇帝」'; } },
    { c: ['beethoven','贝多芬'], re: /f(?:ü|u)r elise|致爱丽丝/i, z: function () { return '致爱丽丝'; } },
    { c: ['chopin','肖邦'], re: /nocturne/i, z: function () { return '夜曲'; } },
    { c: ['chopin','肖邦'], re: /etudes?|练习曲/i, z: function () { return '练习曲'; } },
    { c: ['chopin','肖邦'], re: /pr(?:e|é)ludes?|前奏曲/i, z: function () { return '前奏曲'; } },
    { c: ['chopin','肖邦'], re: /waltz|圆舞曲/i, z: function () { return '圆舞曲'; } },
    { c: ['chopin','肖邦'], re: /ballade|叙事曲/i, z: function () { return '叙事曲'; } },
    { c: ['chopin','肖邦'], re: /scherzo|谐谑曲/i, z: function () { return '谐谑曲'; } },
    { c: ['chopin','肖邦'], re: /polonaise|波兰舞曲|波罗乃兹/i, z: function () { return '波兰舞曲'; } },
    { c: ['chopin','肖邦'], re: /mazurka|玛祖卡/i, z: function () { return '玛祖卡'; } },
    { c: ['chopin','肖邦'], re: /piano concerto\s*(?:no\.?\s*)?(\d)/i, z: function (m) { return '第' + cnNum(m[1] || '1') + '钢琴协奏曲'; } },
    { c: ['tchaikovsky','柴可夫斯基','chaikovsky'], re: /piano concerto\s*(?:no\.?\s*)?(\d)/i, z: function (m) { return '第' + cnNum(m[1] || '1') + '钢琴协奏曲'; } },
    { c: ['tchaikovsky','柴可夫斯基'], re: /nutcracker|胡桃夹子/i, z: function () { return '胡桃夹子'; } },
    { c: ['tchaikovsky','柴可夫斯基'], re: /swan lake|天鹅湖/i, z: function () { return '天鹅湖'; } },
    { c: ['tchaikovsky','柴可夫斯基'], re: /sleeping beauty|睡美人/i, z: function () { return '睡美人'; } },
    { c: ['tchaikovsky','柴可夫斯基'], re: /symphony\s*(?:no\.?\s*)?6|悲怆/i, z: function () { return '第六交响曲「悲怆」'; } },
    { c: ['tchaikovsky','柴可夫斯基'], re: /the seasons|四季/i, z: function () { return '四季'; } },
    { c: ['rachmaninoff','拉赫玛尼诺夫','rakhmaninov'], re: /piano concerto\s*(?:no\.?\s*)?(\d)/i, z: function (m) { return '第' + cnNum(m[1] || '2') + '钢琴协奏曲'; } },
    { c: ['rachmaninoff','拉赫玛尼诺夫'], re: /rhapsody on a theme of paganini|帕格尼尼主题狂想曲/i, z: function () { return '帕格尼尼主题狂想曲'; } },
    { c: ['bach','巴赫'], re: /well-tempered clavier|平均律/i, z: function () { return '平均律钢琴曲集'; } },
    { c: ['bach','巴赫'], re: /brandenburg|勃兰登堡/i, z: function () { return '勃兰登堡协奏曲'; } },
    { c: ['bach','巴赫'], re: /goldberg|哥德堡/i, z: function () { return '哥德堡变奏曲'; } },
    { c: ['bach','巴赫'], re: /cello suite|大提琴组曲/i, z: function () { return '无伴奏大提琴组曲'; } },
    { c: ['mozart','莫扎特'], re: /symphony\s*(?:no\.?\s*)?(40|41)/i, z: function (m) { return '第' + cnNum(m[1]) + '交响曲' + (m[1] === '41' ? '「朱庇特」' : ''); } },
    { c: ['mozart','莫扎特'], re: /turkish march|土耳其进行曲/i, z: function () { return '土耳其进行曲'; } },
    { c: ['mozart','莫扎特'], re: /requiem|安魂曲/i, z: function () { return '安魂曲'; } },
    { c: ['schubert','舒伯特'], re: /erlk(?:o|ö)nig|魔王/i, z: function () { return '魔王'; } },
    { c: ['schubert','舒伯特'], re: /winterreise|冬之旅/i, z: function () { return '冬之旅'; } },
    { c: ['schubert','舒伯特'], re: /unfinished|未完成/i, z: function () { return '第八交响曲「未完成」'; } },
    { c: ['schumann','舒曼'], re: /kinderszenen|童年情景/i, z: function () { return '童年情景'; } },
    { c: ['schumann','舒曼'], re: /tr(?:a|ä)umerei|梦幻曲/i, z: function () { return '梦幻曲'; } },
    { c: ['brahms','勃拉姆斯'], re: /hungarian dance|匈牙利舞曲/i, z: function () { return '匈牙利舞曲'; } },
    { c: ['brahms','勃拉姆斯'], re: /lullaby|摇篮曲/i, z: function () { return '摇篮曲'; } },
    { c: ['debussy','德彪西'], re: /clair de lune|月光/i, z: function () { return '月光'; } },
    { c: ['debussy','德彪西'], re: /la mer|大海/i, z: function () { return '大海'; } },
    { c: ['debussy','德彪西'], re: /pr(?:e|é)lude (?:a|à) l'apr(?:e|è)s-midi|牧神午后/i, z: function () { return '牧神午后前奏曲'; } },
    { c: ['ravel','拉威尔'], re: /bol(?:e|é)ro|波莱罗/i, z: function () { return '波莱罗'; } },
    { c: ['grieg','格里格'], re: /peer gynt|培尔·金特|培尔金特/i, z: function () { return '培尔·金特'; } },
    { c: ['vivaldi','维瓦尔第','维瓦尔蒂'], re: /four seasons|四季/i, z: function () { return '四季'; } },
    { c: ['handel','亨德尔','韩德尔'], re: /water music|水上音乐/i, z: function () { return '水上音乐'; } },
    { c: ['handel','亨德尔','韩德尔'], re: /messiah|弥赛亚/i, z: function () { return '弥赛亚'; } },
    { c: ['haydn','海顿'], re: /surprise|惊愕/i, z: function () { return '惊愕交响曲'; } },
    { c: ['mendelssohn','门德尔松'], re: /songs without words|无词歌/i, z: function () { return '无词歌'; } },
    { c: ['mendelssohn','门德尔松'], re: /midsummer night|仲夏夜之梦/i, z: function () { return '仲夏夜之梦'; } },
    { c: ['wagner','瓦格纳'], re: /ring (?:des nibelungen|of the nibelung)|尼伯龙根/i, z: function () { return '尼伯龙根的指环'; } },
    { c: ['wagner','瓦格纳'], re: /tristan|特里斯坦/i, z: function () { return '特里斯坦与伊索尔德'; } },
    { c: ['verdi','威尔第'], re: /la traviata|茶花女/i, z: function () { return '茶花女'; } },
    { c: ['verdi','威尔第'], re: /aida|阿依达/i, z: function () { return '阿依达'; } },
    { c: ['verdi','威尔第'], re: /rigoletto|弄臣/i, z: function () { return '弄臣'; } },
    { c: ['puccini','普契尼'], re: /turandot|图兰朵/i, z: function () { return '图兰朵'; } },
    { c: ['puccini','普契尼'], re: /madama butterfly|蝴蝶夫人/i, z: function () { return '蝴蝶夫人'; } },
    { c: ['puccini','普契尼'], re: /tosca|托斯卡/i, z: function () { return '托斯卡'; } },
    { c: ['puccini','普契尼'], re: /la boh(?:e|è)me|波希米亚人|波西米亚人/i, z: function () { return '波希米亚人'; } },
    { c: ['bizet','比才'], re: /carmen|卡门/i, z: function () { return '卡门'; } },
    { c: ['mussorgsky','穆索尔斯基'], re: /pictures at an exhibition|图画展览会/i, z: function () { return '图画展览会'; } },
    { c: ['rimsky-korsakov','里姆斯基'], re: /scheherazade|天方夜谭|舍赫拉查德/i, z: function () { return '天方夜谭'; } },
    { c: ['rimsky-korsakov','里姆斯基'], re: /flight of the bumble/i, z: function () { return '野蜂飞舞'; } },
    { c: ['dvorak','德沃夏克','dvo\u0159\u00e1k'], re: /new world|自新大陆/i, z: function () { return '第九交响曲「自新大陆」'; } },
    { c: ['dvorak','德沃夏克'], re: /slavonic dance|斯拉夫舞曲/i, z: function () { return '斯拉夫舞曲'; } },
    { c: ['saint-saens','圣-桑','saint-sa\u00ebns'], re: /carnival of the animals|动物狂欢节/i, z: function () { return '动物狂欢节'; } },
    { c: ['saint-saens','圣-桑'], re: /danse macabre|骷髅之舞/i, z: function () { return '骷髅之舞'; } },
    { c: ['prokofiev','普罗科菲耶夫'], re: /peter and the wolf|彼得与狼/i, z: function () { return '彼得与狼'; } },
    { c: ['stravinsky','斯特拉文斯基'], re: /rite of spring|春之祭/i, z: function () { return '春之祭'; } },
    { c: ['stravinsky','斯特拉文斯基'], re: /firebird|火鸟/i, z: function () { return '火鸟'; } },
    { c: ['gershwin','格什温'], re: /rhapsody in blue|蓝色狂想曲/i, z: function () { return '蓝色狂想曲'; } },
    { c: ['paganini','帕格尼尼'], re: /caprice|随想曲/i, z: function () { return '24首随想曲'; } },
    { c: ['czerny','车尔尼'], re: /(\d+)\s*(?:exercises|练习曲)/i, z: function (m) { return '车尔尼' + (m[1] ? cnNum(m[1]) + ' ' : '') + '钢琴练习曲'; } }
  ];

  function standardZhNameFor(doc) {
    if (!doc) return '';
    var text = [doc.name, doc.title, doc.nameEn, doc.srcName, doc.composer].filter(Boolean).join(' ').toLowerCase();
    var composerText = String(doc.composer || '') + ' ' + text;
    for (var i = 0; i < STD_RULES.length; i++) {
      var r = STD_RULES[i];
      var okC = false;
      for (var j = 0; j < r.c.length; j++) {
        if (composerText.indexOf(String(r.c[j]).toLowerCase()) >= 0) { okC = true; break; }
      }
      if (!okC) continue;
      var m = text.match(r.re);
      if (!m) continue;
      var zh = r.z(m);
      if (zh && !/[\u4e00-\u9fa5]/.test(zh)) continue;
      return zh;
    }
    return '';
  }

  /* 导入后自动改成通行中文名（认不出就保持原名） */
  function standardizeDocName(doc) {
    try {
      var zh = standardZhNameFor(doc);
      if (!zh) return false;
      if (doc.name === zh) return false;
      if (!doc.nameEn) doc.nameEn = doc.name;
      doc.name = zh;
      doc.updatedAt = Date.now();
      persistDoc(doc);
      return true;
    } catch (e) { return false; }
  }

  function pdfDocFromBuffer(name, buffer, meta) {
    var id = uid();
    var src = meta || {};
    var saved = buffer.slice(0);
    return pdfLib.getDocument({ data: buffer }).promise.then(function (pdf) {
      // 阅读器正开着别的书时别抢 App.pdfDoc：那只用来记住「当前打开的是哪一个」
      if (App.view !== 'reader') App.pdfDoc = { id: id, doc: pdf };
      return pdfThumb(pdf).then(function (thumb) {
        var now = Date.now();
        var doc = {
          id: id, name: name, kind: 'pdf', buffer: saved, pageCount: pdf.numPages, thumb: thumb,
          folder: null, favorite: false, deletedAt: 0, createdAt: now, updatedAt: now, lastPage: 0,
          // 谱别/语言等扫描结果：先留空（按器乐处理），正文一读出来就补上
          composer: '', key: '', profiled: 0,
          /* 来源识别码：NAS 上的原始文件名 + 字节数。本地改名不影响它，
             下次同步就靠它认出「这本已经在本地了」 */
          srcName: src.srcName || '', srcSize: src.srcSize || (saved.byteLength || 0)
        };
        App.docs.push(doc);
        return persistDoc(doc).then(function () {
          /* 这本 PDF 刚好已经解析过了，顺手定谱别和语言，不必再解压一遍；
             扫描件抽不出文本，会自动落到端上 OCR 那条路 */
          return profileDoc(doc, pdf).then(async function (prof) {
            applyProfile(doc, prof);
            if (composerNeedsOnline(doc)) {
              var online = await onlineComposerFor(doc);
              if (online) { doc.composer = cnComposer(online); doc.composerSrc = 'online'; }
            }
            saveProfile(doc);
            if (src.fromImslp) standardizeDocName(doc);
            scheduleLibRefresh();
          }).catch(function () {});
        }).then(function () { return doc; });
      });
    });
  }

  function createImagesDoc(files) {
    var items = sortFiles(files).map(function (f) { return { blob: f, name: f.name }; });
    var urls = [];
    return Promise.all(items.map(function (item) {
      var url = URL.createObjectURL(item.blob);
      urls.push(url);
      return imageFromUrl(url).then(function (img) {
        return { width: img.naturalWidth || 800, height: img.naturalHeight || 1130 };
      });
    })).then(function (sizes) {
      return imageFromUrl(urls[0]).then(function (img) {
        var thumb = thumbFromImage(img);
        urls.forEach(function (u) { URL.revokeObjectURL(u); });
        var now = Date.now();
        var doc = {
          id: uid(), name: files.length === 1 ? items[0].name.replace(/\.[^.]+$/, '') : (files.length + ' 张图片'),
          kind: 'images', blobs: items.map(function (i) { return i.blob; }),
          blobNames: items.map(function (i) { return i.name; }), sizes: sizes,
          pageCount: items.length, thumb: thumb, folder: null, favorite: false,
          deletedAt: 0, createdAt: now, updatedAt: now, lastPage: 0,
          composer: '', key: '', profiled: 0
        };
        App.docs.push(doc);
        return persistDoc(doc).then(function () {
          // 图片谱没有文本层，导入后排队让端上 OCR 认一次
          setTimeout(function () { queueProfileScan([doc]); }, 900);
          return doc;
        });
      });
    });
  }

  /* PPTX 暂不支持：导入/同步时给明确提示（10 分钟内不重复弹） */
  function warnPptxUnsupported(count, fromSync) {
    var now = Date.now();
    if (App.lastPptxWarnAt && now - App.lastPptxWarnAt < 10 * 60 * 1000) return;
    App.lastPptxWarnAt = now;
    try {
      openConfirm({
        title: '暂不支持 PPTX',
        text: (fromSync ? 'NAS 同步目录里有 ' + count + ' 个 PPT/PPTX 文件。\n\n' : '')
          + '请先在 PowerPoint / WPS / Keynote 里另存为 PDF，再导入或放到 NAS 同步目录。',
        confirmLabel: '我知道了'
      });
    } catch (e) {}
  }

  async function handleFiles(fileList) {
    var files = Array.prototype.slice.call(fileList || []);
    if (!files.length) return;
    var pptxFiles = files.filter(function (f) { return /\.(pptx?|key)$/i.test(f.name || ''); });
    if (pptxFiles.length) {
      files = files.filter(function (f) { return !/\.(pptx?|key)$/i.test(f.name || ''); });
      if (typeof warnPptxUnsupported === 'function') warnPptxUnsupported(pptxFiles.length, false);
      if (!files.length) return;
    }
    var fscores = files.filter(function (f) { return /\.fscore$/i.test(f.name); });
    var zips = files.filter(function (f) { return /\.zip$/i.test(f.name); });
    var pdfs = files.filter(function (f) { return /\.pdf$/i.test(f.name) || f.type === 'application/pdf'; });
    var images = files.filter(function (f) { return /^image\//.test(f.type); });
    if (!fscores.length && !zips.length && !pdfs.length && !images.length) {
      toast('请选择 PDF、图片、ZIP 或 .fscore 文件');
      return;
    }
    loading(true, '正在导入 ' + files.length + ' 个文件…');
    var imported = 0;
    try {
      for (var k = 0; k < fscores.length; k++) {
        await importFscore(new Uint8Array(await fscores[k].arrayBuffer()));
        imported++;
      }
      for (var z = 0; z < zips.length; z++) {
        imported += await importZipPdfs(new Uint8Array(await zips[z].arrayBuffer()));
      }
      for (var i = 0; i < pdfs.length; i++) { await createPdfDoc(pdfs[i]); imported++; }
      if (images.length) { await createImagesDoc(images); imported++; }
      App.collection = 'all';
      App.seg = 'scores';
      setSearch('');
      /* 刚导进来的那本要直接出现在第一个：切成「导入时间 + 逆序」 */
      App.sort = 'created'; App.sortDir = 'desc';
      App.prefs.sort = 'created'; App.prefs.sortDir = 'desc'; savePrefs();
      renderLibrary();
      toast('已导入 ' + imported + ' 本曲谱');
    } catch (e) {
      toast('导入失败：' + (e && e.message ? e.message : '未知错误'), 3200);
    } finally {
      loading(false);
      $('#file-input').value = '';
    }
  }

  /* ---------------- NAS 双向同步（WebDAV：拉取 + 上传） ----------------
     只有手动：点曲谱库顶栏的刷新，才去 NAS 列一次目录，把本地没有的谱子拉下来。
     不做轮询、不做实时 —— 家用 NAS 上的 WebDAV，够手动用就行。

     判重靠「名字 + 字节数」：同名但大小不同，说明 NAS 上那个文件被换过，
     按新文件导入，不做覆盖（宁可多一本，也不悄悄替换掉用户在读的那本）。 */

  /* 原生 WebDAV 桥：有就走原生的，绕开浏览器 CORS。
     原生侧是异步的（网络在后台线程），JS 用 Promise 等结果，界面不会卡。 */
  function davBridge() {
    var SB = window.ScoreStand;
    return (SB && typeof SB.davRequest === 'function') ? SB : null;
  }
  var davWait = {};
  window.__davDone = function (id, ok, err) {
    var p = davWait[id];
    if (!p) return;
    delete davWait[id];
    var SB = window.ScoreStand;
    try {
      if (ok) {
        var payload = SB.davResult(id) || '';
        SB.davFree(id);
        p.res(payload);
      } else {
        try { SB.davFree(id); } catch (e) {}
        p.rej(new Error(err || '连接失败'));
      }
    } catch (e) {
      p.rej(new Error('连接失败'));
    }
  };
  function davCall(kind, url, user, pass, name, b64) {
    return new Promise(function (res, rej) {
      var SB = window.ScoreStand;
      var id = SB.davRequest(kind, url || '', user || '', pass || '', name || '', b64 || '');
      davWait[id] = { res: res, rej: rej };
    });
  }
  function bytesToB64(u8) {
    var parts = [], step = 0x8000;
    for (var i = 0; i < u8.length; i += step) parts.push(String.fromCharCode.apply(null, u8.subarray(i, i + step)));
    return btoa(parts.join(''));
  }
  function b64ToBytes(b64) {
    var bin = atob(b64 || '');
    var out = new Uint8Array(bin.length);
    for (var i = 0; i < bin.length; i++) out[i] = bin.charCodeAt(i);
    return out;
  }

  function davCfg() {
    var url = String(App.prefs.nasUrl || '').trim().replace(/\/+$/, '');
    if (!url) return null;
    if (!/^https?:\/\//i.test(url)) {
      /* 默认 https：公网域名（花生壳/DDNS）基本都是 https；
         内网地址（192.168/10.x/172.16-31/localhost/.local）才默认 http */
      var host = url.split('/')[0].split(':')[0];
      var lan = /^(localhost|127\.|10\.|192\.168\.|172\.(1[6-9]|2\d|3[01])\.)/i.test(host) || /\.local$/i.test(host);
      url = (lan ? 'http://' : 'https://') + url;
    }
    return { url: url, user: App.prefs.nasUser || '', pass: App.prefs.nasPass || '' };
  }

  /* ---------- 最近使用的 NAS 地址 ---------- */
  function normalizeNasUrl(u) {
    var raw = String(u || '').trim();
    if (!raw) return '';
    if (!/^https?:\/\//i.test(raw)) {
      var host = raw.split('/')[0].split(':')[0];
      var lan = /^(localhost|127\.|10\.|192\.168\.|172\.(1[6-9]|2\d|3[01])\.)/i.test(host) || /\.local$/i.test(host);
      raw = (lan ? 'http://' : 'https://') + raw;
    }
    return raw.replace(/\/+$/, '');
  }
  function addRecentNas(u) {
    var url = normalizeNasUrl(u);
    if (!url) return;
    var list = Array.isArray(App.prefs.nasRecent) ? App.prefs.nasRecent.slice() : [];
    list = list.filter(function (x) { return x !== url; });
    list.unshift(url);
    App.prefs.nasRecent = list.slice(0, 8);
    savePrefs();
    renderNasHistory();
  }
  function renderNasHistory() {
    var box = $('#nas-url-list');
    if (!box) return;
    var list = Array.isArray(App.prefs.nasRecent) ? App.prefs.nasRecent : [];
    if (!list.length) {
      box.innerHTML = '<div class="nas-url-item"><span class="u">还没有记录，同步或测试成功一次后会记住</span></div>';
      return;
    }
    box.innerHTML = list.map(function (u) {
      return '<div class="nas-url-item" data-url="' + esc(u) + '">' +
        '<span class="u">' + esc(u) + '</span>' +
        '<button class="del" type="button" aria-label="删除这条记录">×</button></div>';
    }).join('');
  }

  /* btoa 只吃 latin1：账号密码里有中文时先转 UTF-8 再编码 */
  function davAuth(cfg) {
    return 'Basic ' + btoa(unescape(encodeURIComponent((cfg.user || '') + ':' + (cfg.pass || ''))));
  }

  function davOrigin(url) {
    var m = /^(https?:\/\/[^/]+)/i.exec(url);
    return m ? m[1] : url;
  }

  async function davList(cfg) {
    if (davBridge()) {
      var raw = await davCall('list', cfg.url, cfg.user, cfg.pass);
      var arr = [];
      try { arr = JSON.parse(raw || '[]'); } catch (e) { arr = []; }
      return arr.map(function (it) { return { name: it.name, size: it.size, href: it.href || '' }; });
    }
    var ctl = new AbortController();
    var timer = setTimeout(function () { ctl.abort(); }, 20000);
    try {
      var res = await fetch(cfg.url + '/', {
        method: 'PROPFIND',
        headers: {
          Authorization: davAuth(cfg),
          Depth: '1',
          'Content-Type': 'application/xml; charset=utf-8'
        },
        body: '<?xml version="1.0" encoding="utf-8"?><propfind xmlns="DAV:"><prop>' +
          '<displayname/><getcontentlength/><resourcetype/></prop></propfind>',
        signal: ctl.signal
      });
      if (res.status === 401) throw new Error('账号或密码不对');
      if (res.status === 404) throw new Error('地址不对，这个目录不存在');
      if (!res.ok) throw new Error('服务器返回 ' + res.status);
      var xml = new DOMParser().parseFromString(await res.text(), 'application/xml');
      var nodes = xml.getElementsByTagNameNS('DAV:', 'response');
      var out = [];
      for (var i = 0; i < nodes.length; i++) {
        if (nodes[i].getElementsByTagNameNS('DAV:', 'collection').length) continue;  // 目录自己
        var hrefEl = nodes[i].getElementsByTagNameNS('DAV:', 'href')[0];
        if (!hrefEl) continue;
        var href = hrefEl.textContent || '';
        var name = '';
        try { name = decodeURIComponent(href.replace(/\/+$/, '').split('/').pop()); }
        catch (e) { name = href.split('/').pop(); }
        if (name.charAt(0) === '.') continue;
        var lenEl = nodes[i].getElementsByTagNameNS('DAV:', 'getcontentlength')[0];
        out.push({ name: name, href: href, size: lenEl ? Number(lenEl.textContent) || 0 : 0 });
      }
      return out;
    } catch (e) {
      if (e && e.name === 'AbortError') throw new Error('连接超时，检查 NAS 是否开机、地址对不对');
      throw e;
    } finally { clearTimeout(timer); }
  }

  function davFileUrl(cfg, item) {
    if (item.href) {
      var path = item.href.charAt(0) === '/' ? item.href : '/' + item.href;
      return davOrigin(cfg.url) + path;
    }
    return cfg.url.replace(/\/+$/, '') + '/' + encodeURIComponent(item.name);
  }

  async function davFetchFile(cfg, item) {
    if (davBridge()) {
      var b64 = await davCall('get', davFileUrl(cfg, item), cfg.user, cfg.pass);
      if (!b64) throw new Error('下载失败');
      return b64ToBytes(b64).buffer;
    }
    var ctl = new AbortController();
    var timer = setTimeout(function () { ctl.abort(); }, 180000);
    try {
      var res = await fetch(davFileUrl(cfg, item), { headers: { Authorization: davAuth(cfg) }, signal: ctl.signal });
      if (!res.ok) throw new Error('下载失败 ' + res.status);
      return await res.arrayBuffer();
    } catch (e) {
      if (e && e.name === 'AbortError') throw new Error('下载超时');
      throw e;
    } finally { clearTimeout(timer); }
  }

  /* 上传：把本地新导入的谱写回 NAS（PUT 到同步目录） */
  async function davUpload(cfg, name, buf) {
    if (davBridge()) {
      var b64 = bytesToB64(new Uint8Array(buf));
      var r = await davCall('put', cfg.url, cfg.user, cfg.pass, name, b64);
      if (r === 'OK') return true;
      throw new Error('上传失败');
    }
    var ctl = new AbortController();
    var timer = setTimeout(function () { ctl.abort(); }, 180000);
    try {
      var url = cfg.url.replace(/\/+$/, '') + '/' + encodeURIComponent(name);
      var res = await fetch(url, {
        method: 'PUT',
        headers: { Authorization: davAuth(cfg), 'Content-Type': 'application/pdf' },
        body: buf,
        signal: ctl.signal
      });
      if (res.status === 401) throw new Error('账号或密码不对');
      if (res.status === 403) throw new Error('没有写入权限');
      if (res.status !== 201 && res.status !== 204 && !res.ok) throw new Error('上传失败 ' + res.status);
      return true;
    } catch (e) {
      if (e && e.name === 'AbortError') throw new Error('上传超时');
      throw e;
    } finally { clearTimeout(timer); }
  }


  /* ---------------- NAS 索引 / 笔记同步 / 自动同步 ---------------- */
  var NAS_INDEX_NAME = 'flipscore-index.json';
  var NAS_NOTES_PREFIX = 'flipscore-notes-';

  /* 同步的每个步骤都单独包一层：某一步失败只记日志，不影响其它步骤 */
  function nasStep(label, e) {
    try {
      App.syncErrors = App.syncErrors || [];
      var msg = e && e.message ? e.message : String(e || '');
      App.syncErrors.push(label + '：' + msg);
      console.warn('[NAS同步] ' + label + ' 失败: ' + msg);
    } catch (er) {}
  }
  async function nasGuard(label, fn) {
    try { return await fn(); } catch (e) { nasStep(label, e); return null; }
  }

  function nasKeyOf(d) {
    if (!d) return '';
    var base = String(d.srcName || d.name || '').trim();
    if (!base) return '';
    return base.replace(/[\\/:*?"<>|]/g, '_');
  }
  function nasPdfName(d) { return nasKeyOf(d) + '.pdf'; }
  function nasNotesName(d) { return NAS_NOTES_PREFIX + nasKeyOf(d) + '.json'; }
  function findDocByNasKey(key) {
    var k = String(key || '');
    if (!k) return null;
    for (var i = 0; i < App.docs.length; i++) {
      var d = App.docs[i];
      if (d && !d.deletedAt && nasKeyOf(d) === k) return d;
    }
    return null;
  }
  function emptyNasIndex() { return { v: 1, updatedAt: 0, folders: [], docs: {}, tomb: { docs: {}, folders: {} } }; }
  function normNasIndex(o) {
    var idx = emptyNasIndex();
    if (!o || typeof o !== 'object') return idx;
    idx.updatedAt = Number(o.updatedAt) || 0;
    if (Array.isArray(o.folders)) idx.folders = o.folders.filter(function (f) { return f && f.id && f.name; });
    if (o.docs && typeof o.docs === 'object') idx.docs = o.docs;
    if (o.tomb && o.tomb.docs && typeof o.tomb.docs === 'object') idx.tomb.docs = o.tomb.docs;
    if (o.tomb && o.tomb.folders && typeof o.tomb.folders === 'object') idx.tomb.folders = o.tomb.folders;
    return idx;
  }
  async function nasGetJson(cfg, name) {
    try {
      if (!davBridge()) return null;
      var b64 = await davCall('get', cfg.url.replace(/\/+$/, '') + '/' + encodeURIComponent(name), cfg.user, cfg.pass);
      if (!b64 || b64.indexOf('ERROR:') === 0) return null;
      return JSON.parse(new TextDecoder().decode(b64ToBytes(b64)));
    } catch (e) { return null; }
  }
  async function nasPutJson(cfg, name, obj) {
    var buf = new TextEncoder().encode(JSON.stringify(obj));
    await davUpload(cfg, name, buf.buffer);
  }
  async function nasDeleteFile(cfg, name) {
    try { await davCall('delete', cfg.url.replace(/\/+$/, '') + '/' + encodeURIComponent(name), cfg.user, cfg.pass); } catch (e) {}
  }

  /* 合并远端索引 → 本地（文件夹、归属、收藏、最近页、删除标记） */
  function mergeNasIndex(idx) {
    var changed = false;
    Object.keys(idx.tomb.docs).forEach(function (key) {
      var ts = Number(idx.tomb.docs[key]) || 0;
      var doc = findDocByNasKey(key);
      if (!doc || !ts) return;
      /* 别的设备已删除、本机也没改过：正在读的这本先不删，等用户退出阅读器时再问 */
      if ((doc.updatedAt || 0) <= ts) {
        if (doc.id === App.currentId && App.view === 'reader') {
          if (doc.pendingRemoteDelete !== ts) { doc.pendingRemoteDelete = ts; persistDoc(doc); changed = true; }
          return;
        }
        doc.deletedAt = ts || Date.now();
        persistDoc(doc);
        changed = true;
      }
    });
    idx.folders.forEach(function (rf) {
      if (idx.tomb.folders[rf.id]) return;
      var lf = findFolder(rf.id) || App.folders.find(function (f) { return f.name === rf.name; });
      if (!lf) {
        lf = { id: rf.id, name: rf.name, createdAt: Number(rf.createdAt) || Date.now(), updatedAt: Number(rf.updatedAt) || Date.now() };
        App.folders.push(lf); persistFolder(lf); changed = true;
      } else if ((Number(rf.updatedAt) || 0) > (lf.updatedAt || 0)) {
        lf.name = rf.name; lf.updatedAt = Number(rf.updatedAt) || Date.now(); persistFolder(lf); changed = true;
      }
    });
    Object.keys(idx.docs).forEach(function (key) {
      if (idx.tomb.docs[key]) return;
      var e = idx.docs[key] || {};
      var doc = findDocByNasKey(key);
      if (!doc) return;
      var ts = Number(e.updatedAt) || 0;
      var localTs = Math.max(doc.nasMetaAt || 0, doc.updatedAt || 0);
      /* 两边的修改以「最后修改时间」为准：远端更新才覆盖本地，本地更新更晚则保留并在下次上传 */
      if (ts > localTs) {
        if (Array.isArray(e.folders)) setDocFolders(doc, e.folders.filter(function (x) { return !!findFolder(x); }));
        if (typeof e.favorite === 'boolean') doc.favorite = e.favorite;
        if (typeof e.lastPage === 'number') doc.lastPage = e.lastPage;
        doc.nasMetaAt = ts;
        doc.updatedAt = Math.max(doc.updatedAt || 0, ts);
        persistDoc(doc);
        changed = true;
      }
    });
    return changed;
  }

  /* 每本谱一个 notes 文件，按 updatedAt 整本覆盖（LWW） */
  async function syncNasNotes(cfg, fileMap) {
    var up = 0, down = 0;
    if (!davBridge()) return { up: up, down: down };
    var active = App.docs.filter(function (d) { return d && !d.deletedAt && d.kind === 'pdf' && nasKeyOf(d); });
    for (var i = 0; i < active.length; i++) {
      var d = active[i];
      var key = nasKeyOf(d);
      var nm = NAS_NOTES_PREFIX + key + '.json';
      var localTs = d.notesUpdatedAt || d.updatedAt || 0;
      var hasLocal = d.notes && Object.keys(d.notes).length;
      if (fileMap[nm]) {
        var rj = await nasGetJson(cfg, nm);
        var rts = rj && Number(rj.updatedAt) || 0;
        if (rj && rts > localTs) {
          d.notes = rj.notes || {};
          if (Array.isArray(rj.bookmarks)) d.bookmarks = rj.bookmarks;
          d.updatedAt = Date.now();
          d.notesUpdatedAt = rts;
          persistDoc(d);
          down++;
          if (App.currentId === d.id) { App.notes = d.notes; try { renderReader(null); } catch (e) {} }
          continue;
        }
      }
      if (hasLocal) {
        try {
          await nasPutJson(cfg, nm, { updatedAt: localTs || Date.now(), notes: d.notes || {}, bookmarks: d.bookmarks || [] });
          up++;
        } catch (e) {}
      }
    }
    return { up: up, down: down };
  }

  function rebuildNasIndex() {
    var idx = emptyNasIndex();
    idx.updatedAt = Date.now();
    idx.folders = App.folders.map(function (f) {
      return { id: f.id, name: f.name, createdAt: f.createdAt || Date.now(), updatedAt: f.updatedAt || f.createdAt || Date.now() };
    });
    App.docs.forEach(function (d) {
      if (!d || d.deletedAt) return;
      var key = nasKeyOf(d);
      if (!key) return;
      idx.docs[key] = {
        folders: docFolders(d),
        favorite: !!d.favorite,
        lastPage: d.lastPage || 0,
        updatedAt: Math.max(d.updatedAt || 0, d.nasMetaAt || 0)
      };
    });
    return idx;
  }

  /* ---------- 自动同步 ---------- */
  var autoSyncTimer = 0;
  function scheduleAutoSync(delay) {
    if (!App.prefs.autoSync) return;
    clearTimeout(autoSyncTimer);
    autoSyncTimer = setTimeout(function () { runAutoSync(); }, delay == null ? 4000 : delay);
  }
  function runAutoSync() {
    if (!App.prefs.autoSync || !App.nasDirty || App.syncing) return;
    if (typeof navigator !== 'undefined' && navigator.onLine === false) return;
    if (!davCfg()) return;
    try { syncFromNas({ auto: true }); } catch (e) {}
  }

  async function syncFromNas(opts) {
    var autoSync = !!(opts && opts.auto);
    var metaOnly = !!(opts && opts.metaOnly);
    if (App.syncing) return;
    var cfg = davCfg();
    if (!cfg) {
      if (autoSync) return;
      toast('先在设置里填 NAS 地址', 2200);
      openSettingsView();
      return;
    }
    App.syncing = true;
    App.taskCancelled = false;
    App.syncErrors = [];
    addRecentNas(cfg.url);
    App.syncUI.visible = false;
    App.syncUI.text = '正在读取 NAS 目录…';
    App.syncUI.ratio = 0.02;
    if (!autoSync) toast('同步已在后台开始 · 点曲谱库右上角刷新可查看进度', 2600);
    try {
      syncProgressSet('正在读取 NAS 目录…', 0.02);
      var allFiles = await davList(cfg);
      var fileMap = {};
      allFiles.forEach(function (f) { fileMap[f.name] = f.size; });
      var list = allFiles.filter(function (f) { return /\.pdf$/i.test(f.name); });
      var pptxOnNas = allFiles.filter(function (f) { return /\.(pptx?|key)$/i.test(f.name); });
      if (pptxOnNas.length && typeof warnPptxUnsupported === 'function') warnPptxUnsupported(pptxOnNas.length, true);
      /* 读取并合并远端索引（文件夹 / 归属 / 收藏 / 最近页 / 删除标记） */
      var nasIdx = normNasIndex(await nasGetJson(cfg, NAS_INDEX_NAME));
      try { if (mergeNasIndex(nasIdx)) renderLibrary(); } catch (e) { nasStep('合并索引', e); }
      /* ---------- 快速同步：只合并索引 + 同步笔记，不扫 PDF ---------- */
      if (metaOnly) {
        try {
          syncProgressSet('正在同步笔记…', 0.6);
          var qn = await syncNasNotes(cfg, fileMap);
          await nasPutJson(cfg, NAS_INDEX_NAME, rebuildNasIndex());
          App.nasDirty = false;
          App.collection = 'all';
          App.seg = 'scores';
          renderLibrary();
          var qp = ['索引已更新'];
          if (qn.down) qp.push('拉取笔记 ' + qn.down + ' 本');
          if (qn.up) qp.push('上传笔记 ' + qn.up + ' 本');
          toast('快速同步完成 · ' + qp.join(' · '), 2400);
        } catch (e) {
          nasStep('快速同步', e);
          if (!autoSync) toast('快速同步失败：' + (e && e.message ? e.message : '未知错误'), 2600);
        }
        return;
      }

      /* ---------- 下载方向：NAS → 本地 ---------- */
      /* 判重不能只看本地显示名：本地改名（或标题被规整过）之后，
         名字和 NAS 上的文件对不上，就会把同一本再下一次。
         所以导入时记下「来源文件名 + 字节数」当识别码（srcName/srcSize），
         同步时先按识别码对，老数据再退回按显示名对，最后按体积兜一次。 */
      var have = {};
      var sizeSeen = {};
      App.docs.forEach(function (d) {
        if (d.deletedAt || d.kind !== 'pdf') return;
        var size = d.buffer ? d.buffer.byteLength : 0;
        if (d.srcName) have[d.srcName + '|' + size] = 1;
        have[d.name + '|' + size] = 1;
        if (size) sizeSeen[size] = (sizeSeen[size] || 0) + 1;
      });
      var todo = list.filter(function (it) {
        var stem = it.name.replace(/\.pdf$/i, '');
        if (nasIdx.tomb.docs[stem]) return false;   // 别的设备已删除，不再拉回来
        if (have[stem + '|' + it.size]) return false;
        // 体积唯一且本地有一本「没记来源」的同尺寸书：几乎肯定是同一份
        var legacy = App.docs.some(function (d) {
          return !d.deletedAt && d.kind === 'pdf' && !d.srcName &&
            d.buffer && d.buffer.byteLength === it.size;
        });
        return !(legacy && sizeSeen[it.size] === 1);
      });

      /* ---------- 上传方向：本地 → NAS ---------- */
      /* 只上传 NAS 上还没有的谱（按文件名判重）；同名但内容不同的不覆盖，避免把 NAS 上的旧版冲掉 */
      var remoteNames = {};
      list.forEach(function (it) { remoteNames[it.name] = it.size; });
      var uploads = [];
      App.docs.forEach(function (d) {
        if (d.deletedAt || d.kind !== 'pdf' || !d.buffer) return;
        var base = String(d.srcName || d.name || '').trim();
        if (!base) return;
        var fname = base.replace(/[\\/:*?"<>|]/g, '_') + '.pdf';
        if (remoteNames[fname] != null) return;
        var stem = fname.replace(/\.pdf$/i, '');
        var tombTs = Number(nasIdx.tomb.docs[stem]) || 0;
        if (tombTs && (d.updatedAt || 0) <= tombTs) return;   // 远端已删除，本地也没改过：不上传
        uploads.push({ name: fname, buf: d.buffer, key: stem });
      });

      var added = 0, failed = 0, uploaded = 0, upFailed = 0;
      var totalSteps = todo.length + uploads.length;
      var step = 0;
      for (var i = 0; i < todo.length; i++) {
        if (App.taskCancelled) break;
        var it = todo[i];
        step++;
        syncProgressSet('正在下载 ' + (i + 1) + ' / ' + todo.length + ' · ' + it.name,
          totalSteps ? 0.04 + 0.92 * (step / totalSteps) : 0.5);
        try {
          if (it.size > 30 * 1024 * 1024) throw new Error('文件超过 30MB，先跳过');
          var buf = await davFetchFile(cfg, it);
          await pdfDocFromBuffer(it.name.replace(/\.pdf$/i, ''), buf,
            { srcName: it.name.replace(/\.pdf$/i, ''), srcSize: it.size });
          added++;
        } catch (e) {
          failed++;
          nasStep('下载 ' + it.name, e);
        }
        await new Promise(function (r) { setTimeout(r, 0); });
      }
      for (var j = 0; j < uploads.length; j++) {
        if (App.taskCancelled) break;
        step++;
        syncProgressSet('正在上传 ' + (j + 1) + ' / ' + uploads.length + ' · ' + uploads[j].name,
          totalSteps ? 0.04 + 0.92 * (step / totalSteps) : 0.6);
        try {
          if (uploads[j].buf.byteLength > 30 * 1024 * 1024) throw new Error('文件超过 30MB，先跳过');
          await davUpload(cfg, uploads[j].name, uploads[j].buf);
          if (uploads[j].key) delete nasIdx.tomb.docs[uploads[j].key];
          uploaded++;
        } catch (e) {
          upFailed++;
          nasStep('上传 ' + uploads[j].name, e);
        }
        await new Promise(function (r) { setTimeout(r, 0); });
      }
      /* ---------- 删除方向：本地删掉的谱，删掉 NAS 上的 PDF 并记删除标记 ---------- */
      var deletedOnNas = 0;
      for (var k = 0; k < App.docs.length; k++) {
        var dd = App.docs[k];
        if (!dd || !dd.deletedAt) continue;
        var dk = nasKeyOf(dd);
        if (!dk) continue;
        var pdfName = dk + '.pdf';
        if (!fileMap[pdfName]) { nasIdx.tomb.docs[dk] = dd.deletedAt; continue; }
        if (App.taskCancelled) break;
        syncProgressSet('正在删除 NAS 上的 ' + pdfName, 0.97);
        await nasDeleteFile(cfg, pdfName);
        nasIdx.tomb.docs[dk] = dd.deletedAt;
        deletedOnNas++;
      }

      /* ---------- 笔记 / 书签：按本同步（LWW） ---------- */
      var noteRes = { up: 0, down: 0 };
      try {
        syncProgressSet('正在同步笔记…', 0.98);
        noteRes = await syncNasNotes(cfg, fileMap);
      } catch (e) { nasStep('同步笔记', e); }

      /* ---------- 写回索引 ---------- */
      try {
        syncProgressSet('正在写回索引…', 0.99);
        await nasPutJson(cfg, NAS_INDEX_NAME, rebuildNasIndex());
      } catch (e) { nasStep('写回索引', e); }

      App.nasDirty = false;
      App.collection = 'all';
      App.seg = 'scores';
      renderLibrary();
      if (App.taskCancelled) {
        toast('已停止 · 新增 ' + added + ' 本，上传 ' + uploaded + ' 本', 2600);
      } else {
        var parts = [];
        if (added) parts.push('新增 ' + added + ' 本');
        if (uploaded) parts.push('上传 ' + uploaded + ' 本');
        if (deletedOnNas) parts.push('删除 ' + deletedOnNas + ' 本');
        if (noteRes.up || noteRes.down) parts.push('笔记 ' + (noteRes.down ? '拉取 ' + noteRes.down : '上传 ' + noteRes.up));
        if (failed + upFailed) parts.push('失败 ' + (failed + upFailed) + ' 本');
        if (App.syncErrors && App.syncErrors.length) parts.push('异常 ' + App.syncErrors.length + ' 项');
        if (!parts.length) parts.push('已是最新');
        if (!autoSync || added || uploaded || deletedOnNas || noteRes.up || noteRes.down) {
          toast((autoSync ? '自动同步完成 · ' : '同步完成 · ') + parts.join(' · '), 2800);
        }
      }
    } catch (e) {
      var emsg = e && e.message ? e.message : '未知错误';
      if (autoSync) {
        var nowTs = Date.now();
        if (!App.lastAutoFailAt || nowTs - App.lastAutoFailAt > 10 * 60 * 1000) {
          App.lastAutoFailAt = nowTs;
          openConfirm({
            title: '自动同步失败',
            text: 'NAS 同步没有完成：' + emsg + '\n\n检查网络或 NAS 后可以重试。',
            confirmLabel: '重试', cancelLabel: '稍后',
            onConfirm: function () { syncFromNas({ auto: true }); }
          });
        }
      } else {
        toast('同步失败：' + emsg, 3200);
      }
    } finally {
      App.syncing = false;
      try {
        if (window.ScoreStand && typeof window.ScoreStand.syncProgressDone === 'function') window.ScoreStand.syncProgressDone();
      } catch (e) {}
      try { syncRing(false); } catch (e) {}
      if (App.syncUI.visible) hideSyncProgress();
      App.syncUI.text = '';
      App.syncUI.ratio = 0;
    }
  }

  /* ---------------- 备份包（ZIP，store-only） ----------------
     自己写一个「只存储不压缩」的 ZIP：PDF 本来就压过了，再 deflate 省不了几个字节，
     却要背一个压缩库。写和读各几十行，格式稳定、任何解压软件都能打开。

     备份内容：
       manifest.json      书库结构 + 每本书的元数据（不含 PDF 字节）
       notes/<id>.json    这一本的笔记，按页存
       thumbs/<id>.txt    封面（data URL，直接当文本存）
       files/<id>.pdf     原始 PDF —— 只在整库不超过 40MB 时才带，
                          否则包会大到没法经系统分享传出去
     恢复策略：按 id 认书；缺原文件的书先跳过，等从 NAS 同步回来再恢复一次即可。 */

  var BACKUP_MAX_FILES = 40 * 1024 * 1024;
  var CRC_TABLE = (function () {
    var t = new Uint32Array(256);
    for (var i = 0; i < 256; i++) {
      var c = i;
      for (var k = 0; k < 8; k++) c = (c & 1) ? (0xEDB88320 ^ (c >>> 1)) : (c >>> 1);
      t[i] = c >>> 0;
    }
    return t;
  })();

  function crc32(bytes) {
    var c = 0xFFFFFFFF;
    for (var i = 0; i < bytes.length; i++) c = CRC_TABLE[(c ^ bytes[i]) & 0xFF] ^ (c >>> 8);
    return (c ^ 0xFFFFFFFF) >>> 0;
  }

  function u8cat(list) {
    var n = 0, i;
    for (i = 0; i < list.length; i++) n += list[i].length;
    var out = new Uint8Array(n), at = 0;
    for (i = 0; i < list.length; i++) { out.set(list[i], at); at += list[i].length; }
    return out;
  }

  function le16(v) { return new Uint8Array([v & 255, (v >>> 8) & 255]); }
  function le32(v) { return new Uint8Array([v & 255, (v >>> 8) & 255, (v >>> 16) & 255, (v >>> 24) & 255]); }

  function zipBuild(entries) {
    var parts = [], central = [], offset = 0;
    entries.forEach(function (e) {
      var name = new TextEncoder().encode(e.name);
      var crc = crc32(e.data);
      var head = u8cat([
        le32(0x04034b50), le16(20), le16(0x0800), le16(0), le16(0), le16(0),
        le32(crc), le32(e.data.length), le32(e.data.length),
        le16(name.length), le16(0)
      ]);
      parts.push(head, name, e.data);
      central.push({ name: name, crc: crc, size: e.data.length, offset: offset });
      offset += head.length + name.length + e.data.length;
    });
    var cdStart = offset, cdSize = 0;
    central.forEach(function (c) {
      var rec = u8cat([
        le32(0x02014b50), le16(20), le16(20), le16(0x0800), le16(0), le16(0), le16(0),
        le32(c.crc), le32(c.size), le32(c.size),
        le16(c.name.length), le16(0), le16(0), le16(0), le16(0), le32(0), le32(c.offset)
      ]);
      parts.push(rec, c.name);
      cdSize += rec.length + c.name.length;
    });
    parts.push(u8cat([
      le32(0x06054b50), le16(0), le16(0), le16(central.length), le16(central.length),
      le32(cdSize), le32(cdStart), le16(0)
    ]));
    return u8cat(parts);
  }

  function zipRead(bytes) {
    var dv = new DataView(bytes.buffer, bytes.byteOffset, bytes.byteLength);
    var eocd = -1, floor = Math.max(0, bytes.length - 65558);
    for (var i = bytes.length - 22; i >= floor; i--) {
      if (bytes[i] === 0x50 && bytes[i + 1] === 0x4b && bytes[i + 2] === 0x05 && bytes[i + 3] === 0x06) { eocd = i; break; }
    }
    if (eocd < 0) throw new Error('不是有效的备份包');
    var count = dv.getUint16(eocd + 10, true);
    var p = dv.getUint32(eocd + 16, true);
    var out = {};
    for (var k = 0; k < count; k++) {
      if (p + 46 > bytes.length || dv.getUint32(p, true) !== 0x02014b50) break;
      var method = dv.getUint16(p + 10, true);
      var csize = dv.getUint32(p + 20, true);
      var nameLen = dv.getUint16(p + 28, true);
      var extraLen = dv.getUint16(p + 30, true);
      var commentLen = dv.getUint16(p + 32, true);
      var lho = dv.getUint32(p + 42, true);
      var name = new TextDecoder().decode(bytes.subarray(p + 46, p + 46 + nameLen));
      var lnameLen = dv.getUint16(lho + 26, true);
      var lextraLen = dv.getUint16(lho + 28, true);
      var start = lho + 30 + lnameLen + lextraLen;
      if (method !== 0) throw new Error('备份包用了不支持的压缩方式：' + name);
      out[name] = bytes.subarray(start, start + csize);
      p += 46 + nameLen + extraLen + commentLen;
    }
    return out;
  }

  function encText(str) { return new TextEncoder().encode(str); }
  function decText(b) { return new TextDecoder().decode(b); }

  /* ---------------- 普通 ZIP：把里面的 PDF 全导进来 ----------------
     备份包是 store-only（zipRead 处理）；普通 zip 一般是 deflate，
     用浏览器自带的 DecompressionStream('deflate-raw') 解，不引第三方库。 */
  function zipEntries(bytes) {
    var dv = new DataView(bytes.buffer, bytes.byteOffset, bytes.byteLength);
    var eocd = -1, floor = Math.max(0, bytes.length - 65558);
    for (var i = bytes.length - 22; i >= floor; i--) {
      if (bytes[i] === 0x50 && bytes[i + 1] === 0x4b && bytes[i + 2] === 0x05 && bytes[i + 3] === 0x06) { eocd = i; break; }
    }
    if (eocd < 0) throw new Error('不是有效的 ZIP');
    var count = dv.getUint16(eocd + 10, true);
    var p = dv.getUint32(eocd + 16, true);
    var out = [];
    for (var k = 0; k < count; k++) {
      if (p + 46 > bytes.length || dv.getUint32(p, true) !== 0x02014b50) break;
      var flags = dv.getUint16(p + 8, true);
      var method = dv.getUint16(p + 10, true);
      var csize = dv.getUint32(p + 20, true);
      var usize = dv.getUint32(p + 24, true);
      var nameLen = dv.getUint16(p + 28, true);
      var extraLen = dv.getUint16(p + 30, true);
      var commentLen = dv.getUint16(p + 32, true);
      var lho = dv.getUint32(p + 42, true);
      var name = new TextDecoder('utf-8').decode(bytes.subarray(p + 46, p + 46 + nameLen));
      var lnameLen = dv.getUint16(lho + 26, true);
      var lextraLen = dv.getUint16(lho + 28, true);
      out.push({
        name: name, method: method, csize: csize, usize: usize,
        enc: !!(flags & 1), start: lho + 30 + lnameLen + lextraLen
      });
      p += 46 + nameLen + extraLen + commentLen;
    }
    return out;
  }

  async function inflateRaw(u8) {
    if (typeof DecompressionStream === 'undefined') throw new Error('系统不支持解压 ZIP');
    var buf = await new Response(
      new Blob([u8]).stream().pipeThrough(new DecompressionStream('deflate-raw'))
    ).arrayBuffer();
    return new Uint8Array(buf);
  }

  async function zipEntryData(bytes, e) {
    var raw = bytes.subarray(e.start, e.start + e.csize);
    if (e.method === 0) return raw;
    if (e.method === 8) return await inflateRaw(raw);
    throw new Error('不支持的压缩方式 ' + e.method);
  }

  async function importZipPdfs(bytes) {
    var ents = zipEntries(bytes);
    /* 误把整库备份当普通 ZIP 拖进来时，给一句能看懂的提示 */
    var man = ents.filter(function (e) { return /(^|\/)manifest\.json$/i.test(e.name); })[0];
    if (man) {
      try {
        var m = JSON.parse(decText(await zipEntryData(bytes, man)));
        if (m && m.format === 'fscore') throw new Error('这是整库备份包，请到「设置 → 从备份恢复」里导入');
        if (m && m.app) throw new Error('这是整库备份包，请到「设置 → 从备份恢复」里导入');
      } catch (e) {
        if (e && /备份包/.test(e.message || '')) throw e;
      }
    }
    var pdfs = ents.filter(function (e) {
      return /\.pdf$/i.test(e.name) && !/\/$/.test(e.name) && e.usize > 0 && !e.enc;
    });
    if (!pdfs.length) throw new Error('ZIP 里没有 PDF');
    var done = 0;
    for (var i = 0; i < pdfs.length; i++) {
      var e2 = pdfs[i];
      var base = e2.name.split('/').pop().replace(/\.pdf$/i, '');
      loading(true, '正在解包 ' + (i + 1) + ' / ' + pdfs.length + '：' + base);
      try {
        var data = await zipEntryData(bytes, e2);
        await createPdfDoc(new File([data], base + '.pdf', { type: 'application/pdf' }));
        done++;
      } catch (err) {
        console.log('ZIP import fail ' + e2.name + ' ' + err);
      }
      await new Promise(function (r) { setTimeout(r, 0); });
    }
    if (!done) throw new Error('ZIP 里的 PDF 都没能导入');
    return done;
  }

  async function buildBackup() {
    // 演示曲谱是「首次启动自动生成」的，不进备份：恢复了反而会把用户删掉的样张塞回来
    var docs = App.docs.filter(function (d) { return !d.deletedAt && d.kind !== 'demo'; });
    var total = 0;
    docs.forEach(function (d) {
      if (d.kind === 'pdf' && d.buffer) total += d.buffer.byteLength;
      (d.blobs || []).forEach(function (b) { total += b.size || 0; });
    });
    var withFiles = total <= BACKUP_MAX_FILES;
    var entries = [];
    var manifest = {
      app: '翻个谱', format: 1, exportedAt: Date.now(), withFiles: withFiles,
      totalBytes: total,
      folders: App.folders.map(function (f) { return { id: f.id, name: f.name }; }),
      docs: []
    };

    for (var i = 0; i < docs.length; i++) {
      var d = docs[i];
      if (i % 12 === 0) {
        taskProgress(true, '正在打包 ' + (i + 1) + ' / ' + docs.length + '…', 0.05 + 0.85 * (i / Math.max(1, docs.length)));
        await new Promise(function (r) { setTimeout(r, 0); });
      }
      var rec = {
        id: d.id, name: d.name, kind: d.kind, pageCount: d.pageCount,
        folder: d.folder || null, folders: docFolders(d), favorite: !!d.favorite,
        createdAt: d.createdAt || 0, updatedAt: d.updatedAt || 0, lastPage: d.lastPage || 0,
        bookmarks: (d.bookmarks || []).slice(),
        pages: (Array.isArray(d.pages) && d.pages.length) ? d.pages : null
      };
      if (d.thumb) entries.push({ name: 'thumbs/' + d.id + '.txt', data: encText(d.thumb) });
      var notes = d.notes || (App.currentId === d.id ? App.notes : {}) || {};
      var noteKeys = Object.keys(notes).filter(function (k) { return notes[k] && notes[k].length; });
      if (noteKeys.length) {
        var packed = {};
        noteKeys.forEach(function (k) { packed[k] = notes[k]; });
        entries.push({ name: 'notes/' + d.id + '.json', data: encText(JSON.stringify(packed)) });
        rec.pagesWithNotes = noteKeys.length;
      }
      if (withFiles) {
        if (d.kind === 'pdf' && d.buffer) {
          entries.push({ name: 'files/' + d.id + '.pdf', data: new Uint8Array(d.buffer) });
          rec.file = 'files/' + d.id + '.pdf';
        } else if (d.kind === 'images' && (d.blobs || []).length) {
          rec.images = [];
          for (var b = 0; b < d.blobs.length; b++) {
            var buf = await d.blobs[b].arrayBuffer();
            var nm = 'images/' + d.id + '/' + b + '.bin';
            entries.push({ name: nm, data: new Uint8Array(buf) });
            rec.images.push({ path: nm, name: (d.blobNames || [])[b] || ('page' + (b + 1)) });
          }
        }
      }
      manifest.docs.push(rec);
    }

    entries.unshift({ name: 'manifest.json', data: encText(JSON.stringify(manifest)) });
    taskProgress(true, '正在生成备份包…', 0.96);
    var bytes = zipBuild(entries);
    return { bytes: bytes, withFiles: withFiles, docs: docs.length, total: total };
  }

  function backupFileName() {
    var d = new Date();
    var p2 = function (n) { return (n < 10 ? '0' : '') + n; };
    return '翻个谱备份-' + d.getFullYear() + p2(d.getMonth() + 1) + p2(d.getDate()) + '-' +
      p2(d.getHours()) + p2(d.getMinutes()) + '.zip';
  }

  async function exportBackup() {
    if (App.syncing) return;
    App.syncing = true;
    App.taskCancelled = false;
    try {
      var out = await buildBackup();
      if (App.taskCancelled) { toast('已取消', 1500); return; }
      taskProgress(true, '正在交给系统分享…', 0.99);
      deliverBase64(bufferToBase64(out.bytes), backupFileName(), 'application/zip');
      toast('备份已生成 · ' + out.docs + ' 本' + (out.withFiles ? '（含 PDF）' : '（不含 PDF）'), 3000);
    } catch (e) {
      toast('备份失败：' + (e && e.message ? e.message : '未知错误'), 3200);
    } finally {
      App.syncing = false;
      taskProgress(false);
    }
  }

  /* ---------------- 可编辑文件（.fscore） ----------------
     单本的完整工程：原始 PDF + 全部笔画 + 元数据，装在一个 zip 里。
     和整库备份共用同一套 ZIP 实现，只是粒度到「一本」。

     为什么单独做一个格式而不是复用备份包：备份是「整库 + 按 id 认书」，
     导入时是覆盖/合并；而 .fscore 是「一本书，拿出去、再拿回来」，
     导入一律当新书，不会偷偷改掉你库里那一本。 */

  async function buildFscore(doc) {
    var notes = doc.notes || {};
    var packed = {};
    Object.keys(notes).forEach(function (k) {
      if (notes[k] && notes[k].length) packed[k] = notes[k];
    });
    var man = {
      app: '翻个谱', format: 'fscore', v: 1,
      name: doc.name, kind: doc.kind, pageCount: doc.pageCount,
      createdAt: doc.createdAt || 0, updatedAt: doc.updatedAt || 0,
      lastPage: doc.lastPage || 0, favorite: !!doc.favorite,
      bookmarks: doc.bookmarks || [],
      // 页面序列（含插入的空白页）；没有就是纯 PDF
      pages: (Array.isArray(doc.pages) && doc.pages.length) ? doc.pages : null,
      notePages: Object.keys(packed).length
    };
    var entries = [
      { name: 'manifest.json', data: encText(JSON.stringify(man)) },
      { name: 'notes.json', data: encText(JSON.stringify(packed)) }
    ];
    if (doc.thumb) entries.push({ name: 'thumb.txt', data: encText(doc.thumb) });

    if (doc.kind === 'pdf' && doc.buffer) {
      entries.push({ name: 'original.pdf', data: new Uint8Array(doc.buffer) });
    } else if (doc.kind === 'images' && (doc.blobs || []).length) {
      man.images = [];
      for (var i = 0; i < doc.blobs.length; i++) {
        var buf = await doc.blobs[i].arrayBuffer();
        var nm = 'images/' + i + '.bin';
        entries.push({ name: nm, data: new Uint8Array(buf) });
        man.images.push({ path: nm, name: (doc.blobNames || [])[i] || ('page' + (i + 1)) });
      }
      // images 字段是后补的，manifest 要重写一次
      entries[0] = { name: 'manifest.json', data: encText(JSON.stringify(man)) };
    }
    return zipBuild(entries);
  }

  async function exportFscore(doc) {
    var bytes = await buildFscore(doc);
    deliverBase64(bufferToBase64(bytes), sanitizeName(doc.name) + '.fscore', 'application/zip');
  }

  /* 导入 .fscore：一律当成**新的一本**，新 id，不覆盖库里同名的 */
  async function importFscore(bytes) {
    var files = zipRead(bytes);
    var manRaw = files['manifest.json'];
    if (!manRaw) throw new Error('这个文件里没有 manifest.json');
    var man;
    try { man = JSON.parse(decText(manRaw)); } catch (e) { throw new Error('manifest.json 损坏'); }
    if (!man || man.format !== 'fscore') {
      throw new Error('这是整库备份包，请到「设置 → 从备份恢复」里导入');
    }

    var notes = {};
    if (files['notes.json']) {
      try { notes = JSON.parse(decText(files['notes.json'])) || {}; } catch (e) { notes = {}; }
    }
    var thumb = files['thumb.txt'] ? decText(files['thumb.txt']) : '';
    var doc = null;

    if (files['original.pdf']) {
      var src = files['original.pdf'];
      var saved = new Uint8Array(src.length);
      saved.set(src);
      // PDF.js 会把传入的 buffer **transfer 给 worker**，之后那个 TypedArray 就成空的了。
      // 所以留一份给书本身用，喂给 pdf.js 的是另一份拷贝 —— 否则存进去的就是 0 字节。
      var pdf = await pdfLib.getDocument({ data: saved.slice(0) }).promise;
      doc = {
        id: uid(), name: man.name || '未命名', kind: 'pdf',
        buffer: saved.buffer, pageCount: pdf.numPages, thumb: thumb,
        folder: null, favorite: !!man.favorite, deletedAt: 0,
        createdAt: man.createdAt || Date.now(), updatedAt: Date.now(),
        lastPage: man.lastPage || 0,
        bookmarks: Array.isArray(man.bookmarks) ? man.bookmarks.slice() : [],
        pages: (Array.isArray(man.pages) && man.pages.length) ? man.pages.slice() : null,
        notes: notes
      };
    } else if (Array.isArray(man.images) && man.images.length) {
      var blobs = [], names = [];
      for (var i = 0; i < man.images.length; i++) {
        var item = man.images[i];
        var data = files[item.path];
        if (!data) continue;
        blobs.push(new File([data], item.name || ('page' + (i + 1)), { type: 'image/*' }));
        names.push(item.name || ('page' + (i + 1)));
      }
      if (blobs.length) {
        doc = {
          id: uid(), name: man.name || '未命名', kind: 'images',
          blobs: blobs, blobNames: names, sizes: [], pageCount: blobs.length,
          thumb: thumb, folder: null, favorite: !!man.favorite, deletedAt: 0,
          createdAt: man.createdAt || Date.now(), updatedAt: Date.now(),
          lastPage: man.lastPage || 0,
          bookmarks: Array.isArray(man.bookmarks) ? man.bookmarks.slice() : [],
          notes: notes
        };
      }
    }

    if (!doc) throw new Error('文件里没有可用的页面内容');
    App.docs.push(doc);
    await persistDoc(doc);
    return doc;
  }

  /* 恢复：按 id 认书。同 id 已存在就只补笔记与元数据，不覆盖用户当前的谱面文件 */
  async function restoreBackup(bytes, mode) {
    var files = zipRead(bytes);
    var manRaw = files['manifest.json'];
    if (!manRaw) throw new Error('备份包里没有 manifest.json');
    var man = JSON.parse(decText(manRaw));
    if (!man || man.format !== 1) throw new Error('备份格式不认识（可能来自更新的版本）');
    var list = man.docs || [];

    if (mode === 'replace') {
      for (var r = 0; r < App.docs.length; r++) {
        try { await dbDelete('docs', App.docs[r].id); } catch (e) {}
      }
      App.docs = [];
      App.folders = [];
      App.notes = {};
      App.currentId = null;
      App.pdfDoc = null;
    }

    (man.folders || []).forEach(function (f) {
      if (!f || !f.id) return;
      if (!App.folders.some(function (x) { return x.id === f.id; })) {
        var nf = { id: f.id, name: f.name || '文件夹' };
        App.folders.push(nf);
        persistFolder(nf);
      }
    });

    var byId = {};
    App.docs.forEach(function (d) { byId[d.id] = d; });
    var added = 0, merged = 0, missing = 0;

    for (var i = 0; i < list.length; i++) {
      var rec = list[i];
      if (i % 8 === 0) {
        taskProgress(true, '正在恢复 ' + (i + 1) + ' / ' + list.length + '…', 0.05 + 0.85 * (i / Math.max(1, list.length)));
        await new Promise(function (res) { setTimeout(res, 0); });
      }
      if (App.taskCancelled) break;

      var notesBytes = files['notes/' + rec.id + '.json'];
      var notes = null;
      if (notesBytes) {
        try { notes = JSON.parse(decText(notesBytes)); } catch (e) { notes = null; }
      }
      var thumbBytes = files['thumbs/' + rec.id + '.txt'];
      var thumb = thumbBytes ? decText(thumbBytes) : null;

      var exist = byId[rec.id];
      if (exist) {
        if (notes) exist.notes = notes;
        if (thumb && !exist.thumb) exist.thumb = thumb;
        exist.favorite = !!rec.favorite;
        if (rec.folder) exist.folder = rec.folder;
        if (Array.isArray(rec.folders)) exist.folders = rec.folders.slice();
        if (!exist.lastPage && rec.lastPage) exist.lastPage = rec.lastPage;
        if (Array.isArray(rec.bookmarks) && rec.bookmarks.length) {
          // 书签按「跨页下标 + 名字」合并，同下标以备份里的名字为准
          var cur = Array.isArray(exist.bookmarks) ? exist.bookmarks : [];
          rec.bookmarks.forEach(function (b) {
            var hit = null;
            for (var q = 0; q < cur.length; q++) if (cur[q].i === b.i) hit = cur[q];
            if (hit) hit.label = b.label || hit.label;
            else cur.push({ i: b.i, label: b.label || '', at: b.at || Date.now() });
          });
          exist.bookmarks = cur;
        }
        if (rec.pages && Array.isArray(rec.pages) && rec.pages.length &&
            !(Array.isArray(exist.pages) && exist.pages.length)) {
          exist.pages = rec.pages.slice();
        }
        await persistDoc(exist);
        merged++;
        continue;
      }

      var doc = null;
      if (rec.file && files[rec.file]) {
        var buf = files[rec.file];
        try {
          var pdf = await pdfLib.getDocument({ data: buf.slice(0) }).promise;
          doc = {
            id: rec.id, name: rec.name, kind: 'pdf', buffer: buf.slice(0).buffer,
            pageCount: pdf.numPages, thumb: thumb || '', folder: rec.folder || null,
            folders: Array.isArray(rec.folders) ? rec.folders.slice() : (rec.folder ? [rec.folder] : []),
            favorite: !!rec.favorite, deletedAt: 0,
            createdAt: rec.createdAt || Date.now(), updatedAt: rec.updatedAt || Date.now(),
            lastPage: rec.lastPage || 0, bookmarks: Array.isArray(rec.bookmarks) ? rec.bookmarks.slice() : [],
            pages: (Array.isArray(rec.pages) && rec.pages.length) ? rec.pages.slice() : null
          };
        } catch (e) { doc = null; }
      } else if (rec.images && rec.images.length) {
        var blobs = [], names = [];
        for (var im = 0; im < rec.images.length; im++) {
          var item = rec.images[im];
          var data = files[item.path];
          if (!data) continue;
          blobs.push(new File([data], item.name || ('page' + (im + 1)), { type: 'image/*' }));
          names.push(item.name || ('page' + (im + 1)));
        }
        if (blobs.length) {
          doc = {
            id: rec.id, name: rec.name, kind: 'images', blobs: blobs, blobNames: names,
            sizes: [], pageCount: blobs.length, thumb: thumb || '', folder: rec.folder || null,
            folders: Array.isArray(rec.folders) ? rec.folders.slice() : (rec.folder ? [rec.folder] : []),
            favorite: !!rec.favorite, deletedAt: 0,
            createdAt: rec.createdAt || Date.now(), updatedAt: rec.updatedAt || Date.now(),
            lastPage: rec.lastPage || 0, bookmarks: Array.isArray(rec.bookmarks) ? rec.bookmarks.slice() : [],
            pages: (Array.isArray(rec.pages) && rec.pages.length) ? rec.pages.slice() : null
          };
        }
      }

      if (!doc) { missing++; continue; }
      if (notes) doc.notes = notes;
      App.docs.push(doc);
      byId[doc.id] = doc;
      await persistDoc(doc);
      added++;
    }

    renderLibrary();
    return { added: added, merged: merged, missing: missing };
  }

  async function importBackupFile(file, mode) {
    if (App.syncing) return;
    App.syncing = true;
    App.taskCancelled = false;
    try {
      taskProgress(true, '正在读取备份包…', 0.03);
      var buf = new Uint8Array(await file.arrayBuffer());
      var res = await restoreBackup(buf, mode);
      var msg = '已恢复 ' + res.added + ' 本';
      if (res.merged) msg += '，更新 ' + res.merged + ' 本';
      if (res.missing) msg += '，' + res.missing + ' 本缺原文件';
      toast(msg, 3200);
    } catch (e) {
      toast('恢复失败：' + (e && e.message ? e.message : '未知错误'), 3200);
    } finally {
      App.syncing = false;
      taskProgress(false);
    }
  }

  /* ---------------- 数据筛选 ---------------- */

  var COLLECTIONS = [
    { id: 'all', name: '所有曲谱', icon: 'all' },
    { id: 'fav', name: '我的收藏', icon: 'fav' }
  ];

  function activeDocs() {
    return App.docs.filter(function (d) { return !d.deletedAt; });
  }

  /* 一本谱可以同时放进好几个文件夹（练习曲 / 演出曲目 / 教学用）。
     老数据只有单个 folder 字段，读的时候补成数组，写的时候两个字段一起写 —— 兼容不迁移 */
  function docFolders(d) {
    if (!d) return [];
    if (Array.isArray(d.folders)) return d.folders;
    return d.folder ? [d.folder] : [];
  }

  function setDocFolders(d, ids) {
    var list = [];
    (ids || []).forEach(function (x) { if (x && list.indexOf(x) < 0) list.push(x); });
    d.folders = list;
    d.folder = list[0] || null;
  }

  function filteredDocs() {
    var list = App.docs.filter(function (d) {
      if (App.collection === 'trash') {
        if (!d.deletedAt) return false;
      } else if (d.deletedAt) return false;
      if (App.collection === 'fav' && !d.favorite) return false;
      if (App.collection === 'recent' && !d.lastPage) return false;
      if (App.collection.indexOf('f_') === 0 && docFolders(d).indexOf(App.collection) < 0) return false;
      if (App.search) {
        var q = App.search.toLowerCase();
        var hay = (d.name + ' ' + (d.title || '') + ' ' + (d.composer || '')).toLowerCase();
        if (hay.indexOf(q) < 0) return false;
      }
      return true;
    });
    /* 先按「正序」排（A→Z、早→晚、少→多），再按 sortDir 决定要不要反过来。
       默认 desc：最近打开/最新导入在前，和以前的观感一致。 */
    var cmp;
    if (App.sort === 'name') cmp = function (a, b) { return a.name.localeCompare(b.name, 'zh-CN'); };
    else if (App.sort === 'pages') cmp = function (a, b) { return (a.pageCount || 0) - (b.pageCount || 0); };
    else if (App.sort === 'created') cmp = function (a, b) { return (a.createdAt || 0) - (b.createdAt || 0); };
    else cmp = function (a, b) { return (a.updatedAt || 0) - (b.updatedAt || 0); };
    list.sort(cmp);
    if (App.sortDir !== 'asc') list.reverse();
    return list;
  }

  function collectionMeta() {
    if (App.seg === 'folders') return { title: '文件夹', sub: App.folders.length + ' 个文件夹' };
    if (App.collection === 'all') return { title: '所有曲谱', sub: activeDocs().length + ' 本曲谱' };
    if (App.collection === 'recent') return { title: '最近打开', sub: '接着上次的页码继续' };
    if (App.collection === 'fav') return { title: '我的收藏', sub: '常用曲谱一目了然' };
    if (App.collection === 'trash') return { title: '最近删除', sub: '可恢复或彻底删除' };
    var f = App.folders.find(function (x) { return x.id === App.collection; });
    return { title: f ? f.name : '文件夹', sub: '文件夹中的曲谱' };
  }

  /* ---------------- 侧边栏 ---------------- */

  function renderNav() {
    $('#collection-nav').innerHTML = COLLECTIONS.map(function (c) {
      var count = c.id === 'trash'
        ? App.docs.filter(function (d) { return !!d.deletedAt; }).length
        : App.docs.filter(function (d) {
          if (d.deletedAt) return false;
          if (c.id === 'fav') return d.favorite;
          if (c.id === 'recent') return !!d.lastPage;
          return true;
        }).length;
      var active = App.seg === 'scores' && App.collection === c.id;
      return '<button class="nav-row ' + (active ? 'active' : '') + '" data-collection="' + c.id + '" type="button">' +
        icon(c.icon) + '<span>' + c.name + '</span><b>' + count + '</b></button>';
    }).join('');

    var folderRows = App.folders.map(function (f) {
      var count = App.docs.filter(function (d) { return !d.deletedAt && docFolders(d).indexOf(f.id) >= 0; }).length;
      var active = App.seg === 'scores' && App.collection === f.id;
      return '<button class="nav-row ' + (active ? 'active' : '') + '" data-collection="' + f.id + '" type="button">' +
        '<i class="folder-swatch">' + icon('folder') + '</i><span>' + esc(f.name) + '</span><b>' + count + '</b></button>';
    }).join('');
    $('#folder-nav').innerHTML = folderRows || '<button class="nav-row" type="button" disabled style="color:var(--label-3);font-size:13px">还没有文件夹</button>';

    var trashActive = App.seg === 'scores' && App.collection === 'trash';
    $('#other-nav').innerHTML =
      '<button class="nav-row ' + (trashActive ? 'active' : '') + '" data-collection="trash" type="button">' +
      icon('trash') + '<span>最近删除</span><b>' + App.docs.filter(function (d) { return !!d.deletedAt; }).length + '</b></button>' +
      '<button class="nav-row" id="btn-settings" type="button">' + icon('settings') + '<span>设置</span></button>';

    document.body.classList.toggle('in-trash', App.collection === 'trash' && App.seg === 'scores');
    document.body.classList.toggle('in-fav', App.collection === 'fav' && App.seg === 'scores');
    // 在某个文件夹内部时，顶栏才给「删除当前文件夹」的入口
    document.body.classList.toggle('in-folder', App.seg === 'scores' && App.collection.indexOf('f_') === 0);
    renderStorage();
  }

  function renderStorage() {
    var bytes = storageBytes();
    var pct = clamp(Math.round(bytes / (256 * 1024 * 1024) * 100), 1, 100);
    $('#storage-size').textContent = bytesText(bytes);
    $('#storage-fill').style.width = pct + '%';
    $('#storage-note').textContent = activeDocs().length + ' 本曲谱 · ' + App.folders.length + ' 个文件夹';
    var ss = $('#settings-storage');
    if (ss) ss.textContent = bytesText(bytes);
  }

  /* ---------------- 曲谱库渲染 ---------------- */

  function docCardHtml(d) {
    var kind = d.kind === 'pdf' ? 'pdf' : (d.kind === 'images' ? 'image' : 'demo');
    var label = kind === 'pdf' ? 'PDF' : (kind === 'image' ? '图片' : '曲谱');
    var cover = d.thumb
      ? '<img src="' + d.thumb + '" alt="">'
      : '<div class="cover-fallback"></div>';
    var badges = '';
    if (d.lastPage) badges += '<span class="cover-badge">' + icon('clock') + '第 ' + (d.lastPage + 1) + ' 页</span>';
    else if (kind !== 'demo') badges += '<span class="cover-badge">' + label + '</span>';
    var fav = d.favorite ? '<i class="fav-dot">' + icon('fav') + '</i>' : '';
    /* 第二行：左边作曲、右边调号（都是页面上读出来的）。
       两样都没读到时退回原来的「页数 · 日期」，卡片不至于空一条 */
    var sub = '';
    if (d.key) {
      sub = '<div class="doc-sub"><span class="doc-key">' + esc(d.key) + '</span></div>';
    } else {
      sub = '<div class="doc-meta">' + d.pageCount + ' 页 · ' + relativeDate(d.updatedAt) + '</div>';
    }
    return '<article class="doc-card" data-card="' + d.id + '" tabindex="0" role="button">' +
      '<div class="doc-cover">' + cover + badges + fav +
      '<i class="check-dot">' + icon('check') + '</i></div>' +
      '<div class="doc-body"><div class="doc-name">' + esc(displayTitle(d)) + '</div>' +
      sub + '</div>' +
      '</article>';
  }

  function folderCardHtml(f) {
    var kids = App.docs.filter(function (d) { return !d.deletedAt && docFolders(d).indexOf(f.id) >= 0; });
    var cls = 'doc-cover folder-cover';
    var inner;
    if (kids.length >= 2) {
      inner = '';
      for (var i = 0; i < 4; i++) {
        var kid = kids[i];
        inner += kid && kid.thumb
          ? '<div><img src="' + kid.thumb + '" alt=""></div>'
          : '<div class="empty-cell"></div>';
      }
    } else if (kids.length === 1 && kids[0].thumb) {
      cls += ' single';
      inner = '<div><img src="' + kids[0].thumb + '" alt=""></div>';
    } else {
      cls += ' empty';
      inner = '<i class="folder-glyph">' +
        '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M3.4 7.4a1 1 0 0 1 1-1h5.2l2 2h8a1 1 0 0 1 1 1v9.2a1 1 0 0 1-1 1H4.4a1 1 0 0 1-1-1z"/></svg>' +
        '</i>';
    }
    var badge = kids.length ? '<span class="cover-badge folder-badge">' + icon('folder') + kids.length + '</span>' : '';
    return '<article class="doc-card" data-folder="' + f.id + '" tabindex="0" role="button">' +
      '<div class="' + cls + '">' + inner + badge + '</div>' +
      '<div class="doc-body"><div class="doc-name"><i class="name-folder">' + icon('folder') + '</i>' + esc(f.name) + '</div>' +
      '<div class="doc-meta">' + kids.length + ' 本曲谱</div></div>' +
      '</article>';
  }

  function renderLibrary() {
    try { updateViewIcon(); } catch (e) {}
    /* 冷启动时 IndexedDB 还没读完：先给加载动画，别闪一下「还没有曲谱」 */
    if (!App.libReady) {
      var grid0 = $('#doc-grid');
      var empty0 = $('#empty-state');
      if (empty0) empty0.classList.add('hidden');
      if (grid0 && !App.docs.length) {
        grid0.innerHTML = '<div class="lib-loading"><span class="spinner"></span><small>正在加载曲谱库…</small></div>';
        return;
      }
    }
    var meta = collectionMeta();
    $('#collection-title').textContent = meta.title;
    var subText = meta.sub;
    $('#collection-subtitle').textContent = subText;
    renderNav();

    var grid = $('#doc-grid');
    grid.classList.toggle('list-mode', App.layout === 'list');

    var html = '';
    if (App.seg === 'folders') {
      html = App.folders.map(folderCardHtml).join('');
    } else {
      // 文件夹只在「文件夹」页展示，曲谱主页保持纯曲谱
      html = filteredDocs().map(docCardHtml).join('');
    }
    grid.innerHTML = html;

    var empty = $('#empty-state');
    var nothing = !html;
    empty.classList.toggle('hidden', !nothing);
    grid.classList.toggle('hidden', nothing);
    if (nothing) {
      var isTrash = App.collection === 'trash';
      var isFolders = App.seg === 'folders';
      var eTitle = '', eText = '';
      if (App.search) { eTitle = '没有匹配的曲谱'; eText = '换个关键词试试。'; }
      else if (isTrash) { eTitle = '回收站是空的'; eText = '删除的曲谱会暂时放在这里。'; }
      else if (isFolders) { eTitle = '还没有文件夹'; eText = '用右下角的加号新建一个文件夹。'; }
      else { eTitle = '还没有曲谱'; eText = '导入 PDF 或多张图片，开始整理你的曲谱。'; }
      $('#empty-title').textContent = eTitle;
      $('#empty-text').textContent = eText;
      $('#empty-action').textContent = '导入曲谱';
      $('#empty-action').classList.toggle('hidden', !!App.search || isTrash || isFolders);
    }
    refreshSelectionUI();
    playEnterAnim();
  }

  function setCollection(id) {
    var prev = App.collection;
    var fromFolder = !!findFolder(prev);
    App.seg = 'scores';
    App.collection = id;
    App.enter = (fromFolder && !findFolder(id)) ? 'back' : 'fwd';
    setSearch('');
    if (id === 'trash') exitSelection();
    closeDrawer();
    renderSegmented();
    renderLibrary();
  }

  function setSeg(seg) {
    var from = App.seg;
    App.seg = seg;
    App.collection = 'all';
    App.enter = null;               /* 不用老的进入动画，改成整块平移 */
    setSearch('');
    document.body.classList.remove('searching');
    exitSelection();
    renderSegmented();
    renderLibrary();
    if (from !== seg) animateSegSlide(seg === 'folders' ? 1 : -1);
  }

  /* 曲谱 ↔ 文件夹：新的那一屏从右边/左边平移进来 */
  function animateSegSlide(dir) {
    if (!MOTION_ON) return;
    var main = $('#library-main');
    if (!main || !main.animate) return;
    var dist = dir > 0 ? 56 : -56;
    try {
      var a = main.animate([
        { transform: 'translate3d(' + dist + 'px,0,0)' },
        { transform: 'translate3d(0px,0,0)' }
      ], { duration: 340, easing: MOTION_EASE, fill: 'both' });
      a.onfinish = function () { try { a.cancel(); } catch (e) {} };
    } catch (e) {}
  }

  function renderSegmented() {
    $$('#drawer-seg button').forEach(function (b) {
      b.classList.toggle('on', b.getAttribute('data-seg') === App.seg);
    });
    document.body.classList.toggle('seg-folders', App.seg === 'folders');
    var btn = $('#btn-folders');
    if (btn) {
      var on = App.seg === 'folders';
      btn.classList.toggle('on', on);
      btn.setAttribute('aria-label', on ? '返回曲谱' : '文件夹');
      // 曲谱页显示「文件夹」（进入文件夹分类），文件夹页显示音符（回曲谱）
      btn.innerHTML = on
        ? '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M9 17.4V6.4l9-1.7v10.7"/><circle cx="6.5" cy="17.7" r="2.5"/><circle cx="15.5" cy="15.2" r="2.5"/></svg>'
        : '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M3.4 7.1a2 2 0 0 1 2-2h4.1l2.2 2.3h6.9a2 2 0 0 1 2 2V17a2 2 0 0 1-2 2H5.4a2 2 0 0 1-2-2z"/><path d="M3.4 9.9h17.2"/></svg>';
    }
  }

  /* 安卓返回键 / 侧边返回会先调这里。
     返回 true = 已经关掉了一层，原生就别再退；false = 没东西可关，正常退出。
     顺序是「最上层优先」，和视觉堆叠一致。 */
  window.__backPressed = function () {
    function shown(id) {
      var el = document.getElementById(id);
      return !!el && !el.classList.contains('hidden');
    }
    try {
      if (App.syncUI && App.syncUI.visible) { hideSyncProgress(); return true; }
      if (shown('sub-page')) { closeSubPage(); return true; }
      if (shown('dup-page')) { closeDupPage(); return true; }
      if (shown('imslp-page')) { closeImslpAnimated(); return true; }
      if (shown('wink-cal')) { closeWinkCal(); return true; }
      if (shown('modal-backdrop')) { closeModal(); return true; }
      if (shown('sheet-backdrop')) { closeSheet(); return true; }
      if (shown('share-backdrop')) { closeShareSheet(); return true; }
      if (shown('ctx-backdrop')) { closeContextMenu(false); return true; }
      if (shown('overview-backdrop')) {
        closeOverview();
        return true;
      }
      if (document.body.classList.contains('drawer-open')) { closeDrawer(); return true; }
      /* 阅读器：手势返回要退回缩略图（曲谱库），不能直接退出到桌面。
         之前只靠 WebView 的 history 兜底，有些进入路径没压历史，就会一路退出。 */
      if (App.selecting) { exitSelection(); return true; }
      if (App.view === 'reader') { closeReader(); return true; }
      if (App.view === 'settings') { backFromSettings(); return true; }
    } catch (e) {}
    return false;
  };

  function closeDrawer() {
    document.body.classList.remove('drawer-open');
  }

  function setSearch(value) {
    App.search = value;
    var input = $('#search-input');
    if (input) input.value = value;
    var field = document.querySelector('.search-field');
    if (field) field.classList.toggle('filled', !!value);
  }

  /* ---------------- 多选 ---------------- */


  /* 曲谱库右上角「多选」入口：和文件夹 icon 并排，点击进入多选 */
  (function bindMultiSelectButton() {
    var btn = $('#btn-multiselect');
    if (!btn) return;
    btn.innerHTML = icon('select');
    btn.addEventListener('click', function () {
      if (App.selecting) { exitSelection(); return; }
      if (App.seg === 'folders') { toast('先进入一个文件夹，再选择里面的曲谱', 1900); return; }
      enterSelection(null);
      toast('点曲谱卡片选择，选好后用下方按钮操作', 1800);
    });
  })();

  function enterSelection(id) {
    App.selecting = true;
    App.selected = id ? [id] : [];
    document.body.classList.add('selecting');
    refreshSelectionUI();
  }

  function exitSelection() {
    App.selecting = false;
    App.selected = [];
    document.body.classList.remove('selecting');
    refreshSelectionUI();
  }

  function toggleSelected(id) {
    var i = App.selected.indexOf(id);
    if (i >= 0) App.selected.splice(i, 1);
    else App.selected.push(id);
    if (!App.selected.length) { exitSelection(); return; }
    refreshSelectionUI();
  }

  function refreshSelectionUI() {
    var n = App.selected.length;
    $('#sel-count').textContent = '已选 ' + n + ' 项';
    $('#sel-all').textContent = n >= filteredDocs().length && n > 0 ? '取消全选' : '全选';
    $$('.doc-card').forEach(function (card) {
      var id = card.getAttribute('data-card');
      card.classList.toggle('selected', !!id && App.selected.indexOf(id) >= 0);
    });
  }

  /* ---------------- 弹层 ---------------- */

  /* ---------------- 弹窗从图标处弹出、收回图标处 ---------------- */
  var popAnchorRect = null;
  document.addEventListener('pointerdown', function (e) {
    try {
      var t = e.target && e.target.closest ? e.target.closest('button, [role="button"], .bar-btn, .sheet-item, .row-btn, .row') : null;
      if (!t) return;
      var r = t.getBoundingClientRect();
      if (r.width && r.height) popAnchorRect = { left: r.left, top: r.top, width: r.width, height: r.height };
    } catch (er) {}
  }, true);

  /* 一般弹窗：从点击的图标位置弹出来、关闭缩回图标 */
  function popupFromAnchor(el, anchor) {
    if (!el || !el.animate) return;
    if (!anchor) { popupFromBottom(el); return; }
    var pr = el.getBoundingClientRect();
    if (!pr.width || !pr.height) { popupFromBottom(el); return; }
    var ax = anchor.left + anchor.width / 2, ay = anchor.top + anchor.height / 2;
    var cx = pr.left + pr.width / 2, cy = pr.top + pr.height / 2;
    var k = Math.max(0.12, Math.min(0.92, Math.sqrt((anchor.width * anchor.height) / (pr.width * pr.height))));
    try {
      var a = el.animate([
        { transform: 'translate(' + (ax - cx) + 'px,' + (ay - cy) + 'px) scale(' + k + ')', opacity: 0.35 },
        { transform: 'translate(0px,0px) scale(1)', opacity: 1 }
      ], { duration: 300, easing: 'cubic-bezier(0.22, 1, 0.36, 1)', fill: 'both' });
      a.onfinish = function () { try { a.cancel(); } catch (e) {} };
    } catch (e) { popupFromBottom(el); }
  }
  function popupToAnchor(el, anchor, done) {
    var finished = false;
    var fin = function () { if (finished) return; finished = true; try { done && done(); } catch (e) {} };
    if (!el || !anchor || !el.animate) { popupToBottom(el, fin); return; }
    var pr = el.getBoundingClientRect();
    if (!pr.width || !pr.height) { popupToBottom(el, fin); return; }
    var ax = anchor.left + anchor.width / 2, ay = anchor.top + anchor.height / 2;
    var cx = pr.left + pr.width / 2, cy = pr.top + pr.height / 2;
    var k = Math.max(0.12, Math.min(0.92, Math.sqrt((anchor.width * anchor.height) / (pr.width * pr.height))));
    try {
      var a = el.animate([
        { transform: 'translate(0px,0px) scale(1)', opacity: 1 },
        { transform: 'translate(' + (ax - cx) + 'px,' + (ay - cy) + 'px) scale(' + k + ')', opacity: 0.25 }
      ], { duration: 200, easing: 'cubic-bezier(0.45, 0, 0.25, 1)', fill: 'both' });
      a.onfinish = function () { try { a.cancel(); } catch (e) {} fin(); };
    } catch (e) { popupToBottom(el, fin); }
    setTimeout(fin, 300);
  }
  /* 设置里的弹层：从下往上淡入，关闭往下淡出 */
  function popupFromBottom(el) {
    if (!el || !el.animate) return;
    try {
      var a = el.animate([
        { transform: 'translateY(22px)', opacity: 0 },
        { transform: 'translateY(0px)', opacity: 1 }
      ], { duration: 280, easing: 'cubic-bezier(0.22, 1, 0.36, 1)', fill: 'both' });
      a.onfinish = function () { try { a.cancel(); } catch (e) {} };
    } catch (e) {}
  }
  function popupToBottom(el, done) {
    var finished = false;
    var fin = function () { if (finished) return; finished = true; try { done && done(); } catch (e) {} };
    if (!el || !el.animate) { fin(); return; }
    try {
      var a = el.animate([
        { transform: 'translateY(0px)', opacity: 1 },
        { transform: 'translateY(22px)', opacity: 0 }
      ], { duration: 220, easing: 'cubic-bezier(0.45, 0, 0.25, 1)', fill: 'both' });
      a.onfinish = function () { try { a.cancel(); } catch (e) {} fin(); };
    } catch (e) {}
    setTimeout(fin, 300);
  }
  var sheetAnchor = null, modalAnchor = null;
  var sheetMode = 'anchor', modalMode = 'anchor';
  function showSheetAnimated() {
    sheetMode = 'anchor';
    sheetAnchor = popAnchorRect;
    $('#sheet-backdrop').classList.remove('hidden');
    var el = $('#sheet');
    requestAnimationFrame(function () { popupFromAnchor(el, sheetAnchor); });
  }
  function showModalAnimated() {
    modalMode = 'anchor';
    modalAnchor = popAnchorRect;
    $('#modal-backdrop').classList.remove('hidden');
    var el = $('#modal');
    requestAnimationFrame(function () { popupFromAnchor(el, modalAnchor); });
  }

  function closeSheet() {
    closeSubSheet();
    var bd = $('#sheet-backdrop'), el = $('#sheet');
    var hide = function () {
      bd.classList.add('hidden');
      el.innerHTML = '';
      syncVolumeMode();
      sheetAnchor = null;
    };
    if (!bd.classList.contains('hidden') && sheetMode === 'bottom') popupToBottom(el, hide);
    else if (!bd.classList.contains('hidden') && sheetAnchor) popupToAnchor(el, sheetAnchor, hide);
    else hide();
  }
  /* ---------------- 设置的三级页面 ---------------- */
  var subPageCtx = null;
  function openSubPage(title, buildFn, onClose) {
    var el = $('#sub-page');
    var body = $('#sub-page-body');
    if (!el || !body) return;
    $('#sub-page-title').textContent = title || '';
    body.innerHTML = '';
    subPageCtx = { onClose: onClose || null };
    try { if (typeof buildFn === 'function') buildFn(body); } catch (e) {}
    slideInRight(el);
  }
  function closeSubPage() {
    var el = $('#sub-page');
    if (!el || el.classList.contains('hidden')) return;
    var ctx = subPageCtx;
    subPageCtx = null;
    slideOutRight(el, function () {
      if (ctx && ctx.onClose) { try { ctx.onClose(); } catch (e) {} }
    });
  }
  function openSettingsItemsPage(title, items) {
    openSubPage(title, function (body) {
      items.forEach(function (item) {
        var btn = document.createElement('button');
        btn.type = 'button';
        btn.className = 'row row-btn' + (item.danger ? ' danger' : '');
        btn.innerHTML = '<div class="row-main"><b>' + esc(item.label) + '</b>' +
          (item.desc ? '<small>' + esc(item.desc) + '</small>' : '') + '</div>';
        btn.addEventListener('click', function () {
          closeSubPage();
          try { if (item.action) item.action(); } catch (e) {}
          try { renderSettings(); } catch (e) {}
        });
        body.appendChild(btn);
      });
    });
  }

  function openSheet(title, items) {
    /* 设置里的二级菜单（排序等）走整页，不再用弹窗 */
    if (App.view === 'settings' && items && items.length) {
      openSettingsItemsPage(title, items);
      return;
    }
    var html = '<div class="sheet-title">' + esc(title) + '</div>';
    items.forEach(function (item, i) {
      var btn = '<button class="sheet-item ' + (item.danger ? 'danger ' : '') + (item.on ? 'check ' : '') +
        '" data-sheet="' + i + '" type="button">' + icon(item.icon || 'check') +
        '<span>' + esc(item.label) + '</span>' +
        (item.desc ? '<small>' + esc(item.desc) + '</small>' : '') + '</button>';
      if (item.arrow) {
        html += '<div class="sheet-row">' + btn +
          '<button class="sheet-arrow" data-arrow="' + i + '" type="button" aria-label="更多选项">›</button></div>';
        if (item.subItems && item.subItems.length) {
          html += '<div class="sheet-sub hidden" data-subbox="' + i + '">' +
            item.subItems.map(function (sub, j) {
              return '<button class="sheet-item ' + (sub.on ? 'check ' : '') + '" data-sub="' + j + '" data-parent="' + i + '" type="button">' +
                icon(sub.icon || 'check') + '<span>' + esc(sub.label) + '</span></button>';
            }).join('') + '</div>';
        }
      } else {
        html += btn;
      }
    });
    html += '<button class="sheet-cancel" id="sheet-cancel" type="button">取消</button>';
    $('#sheet').innerHTML = html;
    App.layerOpenedAt = Date.now();
    showSheetAnimated();
    $$('#sheet [data-sheet]').forEach(function (btn) {
      btn.addEventListener('click', function () {
        var item = items[Number(btn.getAttribute('data-sheet'))];
        closeSheet();
        if (item && item.action) item.action();
      });
    });
    $$('#sheet [data-arrow]').forEach(function (btn) {
      btn.addEventListener('click', function (e) {
        e.preventDefault();
        e.stopPropagation();
        var idx = Number(btn.getAttribute('data-arrow'));
        var item = items[idx];
        var box = document.querySelector('#sheet [data-subbox="' + idx + '"]');
        if (!box) { if (item && item.onArrow) item.onArrow(btn); return; }
        var opening = box.classList.contains('hidden');
        // 其他展开的直接收起，保持只有一个二级菜单
        $$('#sheet .sheet-sub').forEach(function (el) { el.classList.add('hidden'); });
        box.classList.toggle('hidden', !opening);
        if (opening && !box.__bound) {
          box.__bound = 1;
          $$('[data-subbox="' + idx + '"] [data-sub]').forEach(function (sb) {
            sb.addEventListener('click', function (ev) {
              ev.preventDefault();
              ev.stopPropagation();
              var sub = (item.subItems || [])[Number(sb.getAttribute('data-sub'))];
              if (sub && sub.action) sub.action();
            });
          });
        }
      });
    });
    $('#sheet-cancel').addEventListener('click', closeSheet);
    syncVolumeMode();
  }

  /* 右侧弹出的小菜单（小/中/大视图）：挂在 sheet-backdrop 里，绝对定位到箭头右边 */
  function openSubSheet(title, items, anchorEl) {
    closeSubSheet();
    var bd = $('#sheet-backdrop');
    if (!bd) return;
    var html = '<div class="sheet-title">' + esc(title) + '</div>';
    items.forEach(function (item, i) {
      html += '<button class="sheet-item ' + (item.on ? 'check ' : '') + '" data-sub="' + i + '" type="button">' +
        icon(item.icon || 'check') +
        '<span>' + esc(item.label) + '</span>' +
        (item.desc ? '<small>' + esc(item.desc) + '</small>' : '') + '</button>';
    });
    var box = document.createElement('div');
    box.className = 'sub-sheet';
    box.id = 'subsheet';
    box.setAttribute('role', 'dialog');
    box.innerHTML = html;
    bd.appendChild(box);
    try {
      var r = anchorEl.getBoundingClientRect();
      var w = box.offsetWidth || 216, h = box.offsetHeight || 180;
      var left = r.right + 8;
      if (left + w > window.innerWidth - 8) left = Math.max(8, r.left - w - 8);
      var top = Math.min(Math.max(8, r.top - 40), window.innerHeight - h - 8);
      box.style.left = left + 'px';
      box.style.top = top + 'px';
    } catch (e) {}
    box.addEventListener('click', function (e) { e.stopPropagation(); });
    $$('#subsheet [data-sub]').forEach(function (btn) {
      btn.addEventListener('click', function (e) {
        e.stopPropagation();
        var item = items[Number(btn.getAttribute('data-sub'))];
        closeSubSheet();
        if (item && item.action) item.action();
      });
    });
  }
  function closeSubSheet() {
    var el = document.getElementById('subsheet');
    if (el && el.parentNode) el.parentNode.removeChild(el);
  }

  function closeModal() {
    var bd = $('#modal-backdrop'), el = $('#modal');
    var hide = function () { bd.classList.add('hidden'); modalAnchor = null; };
    if (!bd.classList.contains('hidden') && modalMode === 'bottom') popupToBottom(el, hide);
    else if (!bd.classList.contains('hidden') && modalAnchor) popupToAnchor(el, modalAnchor, hide);
    else hide();
  }

  function openPrompt(opts) {
    $('#modal').className = 'modal prompt';
    $('#modal').innerHTML = '<h3>' + esc(opts.title) + '</h3>' +
      (opts.text ? '<p>' + esc(opts.text) + '</p>' : '') +
      '<input id="modal-input" type="text" value="' + esc(opts.value || '') + '" placeholder="' + esc(opts.placeholder || '') + '">' +
      '<div class="modal-actions"><button id="modal-cancel" type="button">取消</button>' +
      '<button id="modal-ok" class="confirm" type="button">确定</button></div>';
    App.layerOpenedAt = Date.now();
    showModalAnimated();
    var input = $('#modal-input');
    input.focus();
    input.select();
    function confirm() {
      var value = input.value.trim();
      if (!value) { toast('名称不能为空'); return; }
      closeModal();
      opts.onConfirm(value);
    }
    $('#modal-ok').addEventListener('click', confirm);
    $('#modal-cancel').addEventListener('click', closeModal);
    input.addEventListener('keydown', function (e) { if (e.key === 'Enter') confirm(); });
  }

  /* iOS 警示框：破坏性操作按钮在左，取消在右；信息框只有一颗按钮 */
  function openConfirm(opts) {
    $('#modal').className = 'modal alert';
    var actions = opts.cancelLabel
      ? '<button id="modal-ok" class="confirm" type="button">' + esc(opts.confirmLabel || '好') + '</button>' +
        '<button id="modal-cancel" type="button">' + esc(opts.cancelLabel) + '</button>'
      : (opts.destructive
        ? '<button id="modal-ok" class="destructive" type="button">' + esc(opts.confirmLabel || '删除') + '</button>' +
          '<button id="modal-cancel" type="button">取消</button>'
        : '<button id="modal-ok" class="confirm" type="button">' + esc(opts.confirmLabel || '好') + '</button>');
    $('#modal').innerHTML = '<h3>' + esc(opts.title) + '</h3>' +
      (opts.name ? '<p class="modal-name">' + esc(opts.name) + '</p>' : '') +
      (opts.text ? '<p>' + esc(opts.text) + '</p>' : '') +
      '<div class="modal-actions">' + actions + '</div>';
    App.layerOpenedAt = Date.now();
    showModalAnimated();
    $('#modal-ok').addEventListener('click', function () { closeModal(); if (opts.onConfirm) opts.onConfirm(); });
    var cancel = $('#modal-cancel');
    if (cancel) cancel.addEventListener('click', closeModal);
  }

  /* ---------------- 曲谱操作 ---------------- */

  function findDoc(id) { return App.docs.find(function (d) { return d.id === id; }); }
  function findFolder(id) { return App.folders.find(function (f) { return f.id === id; }); }

  function toggleFavorite(id) {
    var doc = findDoc(id);
    if (!doc) return;
    doc.favorite = !doc.favorite;
    doc.updatedAt = Date.now();
    persistDoc(doc);
    renderLibrary();
    if (App.currentId === id) updateFavoriteButton();
    toast(doc.favorite ? '已加入收藏' : '已取消收藏', 1200);
  }

  function renameDoc(id) {
    var doc = findDoc(id);
    if (!doc) return;
    openPrompt({ title: '重命名', value: doc.name, onConfirm: function (value) {
      doc.name = value;
      // 用户手打的名字优先：把从页面上读来的旧标题丢掉，卡片回到「按文件名规整」
      doc.title = '';
      doc.updatedAt = Date.now();
      persistDoc(doc);
      renderLibrary();
      if (App.currentId === id) $('#reader-name').textContent = displayTitle(doc);
      toast('已重命名', 1200);
    } });
  }

  /* 把曲谱「追加」进某个文件夹：保留原来已在的文件夹，不覆盖 */
  function addDocsToFolder(ids, folderId) {
    ids.forEach(function (id) {
      var doc = findDoc(id);
      if (!doc) return;
      var list = docFolders(doc).slice();
      if (list.indexOf(folderId) < 0) list.push(folderId);
      setDocFolders(doc, list);
      doc.updatedAt = Date.now();
      persistDoc(doc);
    });
    renderLibrary();
  }

  function moveDocs(ids, folderIds) {
    ids.forEach(function (id) {
      var doc = findDoc(id);
      if (!doc) return;
      setDocFolders(doc, folderIds);
      doc.updatedAt = Date.now();
      persistDoc(doc);
    });
    renderLibrary();
  }

  /* 归类：多选。一本谱可以同时在「练习曲」「演出曲目」里，不必二选一 */
  function moveDoc(id) {
    openFolderPick([id]);
  }

  function openFolderPick(ids) {
    var picked = {};
    if (ids.length === 1) docFolders(findDoc(ids[0])).forEach(function (f) { picked[f] = 1; });
    var html = '<div class="sheet-title">' + (ids.length > 1 ? '归类 ' + ids.length + ' 本曲谱' : '归类') + '</div>' +
      '<div class="pick-hint">可以同时放进多个文件夹</div>' +
      '<div class="pick-list" id="folder-pick"></div>' +
      '<div class="pick-actions">' +
        '<button id="folder-pick-new" class="ghost-btn" type="button">新建文件夹</button>' +
        '<button id="folder-pick-done" class="pill-btn" type="button">完成</button>' +
      '</div>';
    $('#sheet').innerHTML = html;
    App.layerOpenedAt = Date.now();
    showSheetAnimated();

    function paint() {
      var rows = App.folders.map(function (f) {
        var on = !!picked[f.id];
        var n = App.docs.filter(function (d) { return !d.deletedAt && docFolders(d).indexOf(f.id) >= 0; }).length;
        return '<button class="pick-row ' + (on ? 'on' : '') + '" data-pick="' + f.id + '" type="button">' +
          '<span class="pick-name">' + esc(f.name) + '</span>' +
          '<small>' + n + '</small>' +
          '<i class="pick-check">' + icon('check') + '</i></button>';
      }).join('');
      var box = $('#folder-pick');
      if (!box) return;
      box.innerHTML = rows || '<div class="pick-empty">还没有文件夹，先新建一个</div>';
    }

    paint();
    $('#folder-pick').onclick = function (e) {
      var btn = e.target.closest('[data-pick]');
      if (!btn) return;
      var fid = btn.getAttribute('data-pick');
      if (picked[fid]) delete picked[fid]; else picked[fid] = 1;
      var list = Object.keys(picked);
      moveDocs(ids, list);
      paint();
    };
    $('#folder-pick-new').addEventListener('click', function () {
      createFolder(function (folder) {
        picked[folder.id] = 1;
        moveDocs(ids, Object.keys(picked));
        paint();
      });
    });
    $('#folder-pick-done').addEventListener('click', function () {
      var n = Object.keys(picked).length;
      closeSheet();
      toast(ids.length > 1 ? '已归类 ' + ids.length + ' 本' : (n ? '已归入 ' + n + ' 个文件夹' : '已移出所有文件夹'), 1400);
    });
  }

  /* ---------------- 曲谱库工具：重复检测 / 批量重命名 / 封面 ---------------- */
  /* ---------------- 重复曲谱处理页 ---------------- */
  var dupState = { groups: [] };

  function dupKeyOf(d) {
    var size = d.buffer ? d.buffer.byteLength : 0;
    if (!size && d.blobs) d.blobs.forEach(function (b) { size += (b && b.size) || 0; });
    return [String(d.name || '').trim().toLowerCase(), size, d.pageCount || 0].join('|');
  }
  function scanDuplicates() {
    var map = {};
    App.docs.forEach(function (d) {
      if (!d || d.deletedAt) return;
      var k = dupKeyOf(d);
      (map[k] = map[k] || []).push(d);
    });
    return Object.keys(map).filter(function (k) { return map[k].length > 1; }).map(function (k) {
      var arr = map[k].slice().sort(function (a, b) { return (b.createdAt || 0) - (a.createdAt || 0); });
      return { docs: arr, selected: arr.length ? arr[0].id : null };   /* 默认勾选最左边（最新导入） */
    });
  }
  function openDuplicatePage() {
    dupState.groups = scanDuplicates();
    renderDupPage();
    slideInRight($('#dup-page'));
    App.layerOpenedAt = Date.now();
    if (!dupState.groups.length) toast('没有发现重复曲谱', 1500);
  }
  function closeDupPage() {
    var el = $('#dup-page');
    if (el && !el.classList.contains('hidden')) slideOutRight(el, function () { dupState.groups = []; });
    else { if (el) el.classList.add('hidden'); dupState.groups = []; }
  }
  function renderDupPage() {
    var body = $('#dup-body'), cnt = $('#dup-count');
    var groups = dupState.groups || [];
    var total = groups.reduce(function (n, g) { return n + g.docs.length; }, 0);
    if (cnt) cnt.textContent = groups.length ? groups.length + ' 组 · ' + total + ' 本' : '';
    if (!body) return;
    if (!groups.length) {
      body.innerHTML = '<div class="dup-empty">没有发现重复曲谱<br><small>判重条件：名称、文件大小、页数都相同</small></div>';
      return;
    }
    body.innerHTML = groups.map(function (g, gi) {
      var head = g.docs[0];
      return '<div class="dup-group"><div class="dup-group-head"><b>' + esc(head.name || '') + '</b><small>' +
        g.docs.length + ' 本 · 同名同大小同页数</small></div><div class="dup-cards">' +
        g.docs.map(function (d) {
          var on = g.selected === d.id;
          var thumb = d.thumb
            ? '<img src="' + esc(d.thumb) + '" alt="" draggable="false">'
            : '<div class="ph">无封面</div>';
          var size = (d.buffer && d.buffer.byteLength) ? (d.buffer.byteLength / 1048576).toFixed(1) + ' MB' : '';
          return '<button class="dup-card' + (on ? ' on' : '') + '" type="button" data-dup="' + gi + '" data-doc="' + esc(d.id) + '">' +
            '<span class="dup-check">' + (on ? '✓' : '') + '</span>' + thumb +
            '<b>' + esc(displayTitle(d)) + '</b><small>' + (d.pageCount || 0) + ' 页' + (size ? ' · ' + size : '') + '</small></button>';
        }).join('') + '</div></div>';
    }).join('');
    $$('#dup-body [data-dup]').forEach(function (btn) {
      btn.addEventListener('click', function () {
        var gi = Number(btn.getAttribute('data-dup'));
        var id = btn.getAttribute('data-doc');
        var g = dupState.groups[gi];
        if (!g) return;
        /* 组内单选；再点一次已选中的 → 取消选择（两个都保留） */
        g.selected = (g.selected === id) ? null : id;
        renderDupPage();
      });
    });
  }
  function confirmDupCleanup() {
    var toDelete = [];
    (dupState.groups || []).forEach(function (g) {
      /* 逻辑：勾选的删除，未勾选的保留 */
      g.docs.forEach(function (d) { if (g.selected === d.id) toDelete.push(d); });
    });
    if (!toDelete.length) { closeDupPage(); toast('没有勾选要删除的曲谱', 1500); return; }
    openConfirm({
      title: '删除勾选的 ' + toDelete.length + ' 本',
      text: '勾选的曲谱会移到「最近删除」，可随时恢复；未勾选的会保留。',
      confirmLabel: '删除', destructive: true,
      onConfirm: function () {
        toDelete.forEach(function (d) { d.deletedAt = Date.now(); persistDoc(d); });
        App.nasDirty = true;
        closeDupPage();
        renderLibrary();
        toast('已清理 ' + toDelete.length + ' 本', 1600);
      }
    });
  }

  /* ---------------- 在线搜索曲谱（IMSLP） ---------------- */
  var httpWait = {}, httpSeq = 0;
  window.__httpDone = function (id, ok, payload) {
    var p = httpWait[id]; if (!p) return; delete httpWait[id];
    if (ok) p.res(payload); else p.rej(new Error(payload || '网络请求失败'));
  };
  function httpGetText(url) {
    return new Promise(function (res, rej) {
      try {
        var SB = window.ScoreStand;
        if (!SB || typeof SB.httpGet !== 'function') { rej(new Error('当前版本不支持联网搜索')); return; }
        var id = SB.httpGet(url);
        httpWait[id] = { res: res, rej: rej };
      } catch (e) { rej(e); }
    });
  }

  var IMSLP_BASE = 'https://cn.imslp.org';
  var ZH_SEARCH_TERMS = {
    '超级练习曲': 'transcendental etudes', '超级技巧练习曲': 'transcendental etudes',
    '练习曲': 'etudes', '奏鸣曲': 'sonata', '交响曲': 'symphony', '协奏曲': 'concerto',
    '夜曲': 'nocturne', '圆舞曲': 'waltz', '前奏曲': 'prelude', '变奏曲': 'variations',
    '叙事曲': 'ballade', '谐谑曲': 'scherzo', '组曲': 'suite', '赋格': 'fugue',
    '狂想曲': 'rhapsody', '匈牙利': 'hungarian', '平均律': 'well-tempered clavier',
    '钢琴': 'piano', '小提琴': 'violin', '大提琴': 'cello', '声乐': 'vocal'
  };
  var ZH_COMPOSER_INV = (function () {
    var inv = {};
    Object.keys(COMPOSER_CN).forEach(function (en) { inv[COMPOSER_CN[en]] = en; });
    inv['巴赫'] = 'bach'; inv['贝多芬'] = 'beethoven'; inv['李斯特'] = 'liszt';
    return inv;
  })();

  async function imslpEnglishQuery(q) {
    var text = String(q || '').trim();
    if (!/[\u4e00-\u9fa5]/.test(text)) return text;
    var out = text;
    Object.keys(ZH_COMPOSER_INV).forEach(function (zh) {
      if (out.indexOf(zh) >= 0) { out = out.split(zh).join(' ' + ZH_COMPOSER_INV[zh] + ' '); }
    });
    Object.keys(ZH_SEARCH_TERMS).forEach(function (zh) {
      if (out.indexOf(zh) >= 0) { out = out.split(zh).join(' ' + ZH_SEARCH_TERMS[zh] + ' '); }
    });
    out = out.replace(/[\u4e00-\u9fa5]+/g, ' ').replace(/\s+/g, ' ').trim();
    if (out) return out;
    /* 词典翻不出来：走翻译接口 */
    try {
      var r = await httpGetText('https://api.mymemory.translated.net/get?q=' + encodeURIComponent(text) + '&langpair=zh-CN|en');
      var j = JSON.parse(r);
      var t = j && j.responseData && j.responseData.translatedText || '';
      if (t && !/MYMEMORY/i.test(t)) return String(t).trim();
    } catch (e) {}
    return text;
  }

  var IMSLP_FORM_ZH = [
    ['transcendental etudes','超技练习曲'], ['transcendental etude','超技练习曲'],
    ["etudes d'execution transcendante",'超技练习曲'],
    ['piano concerto','钢琴协奏曲'], ['violin concerto','小提琴协奏曲'], ['cello concerto','大提琴协奏曲'],
    ['piano sonata','钢琴奏鸣曲'], ['violin sonata','小提琴奏鸣曲'], ['cello sonata','大提琴奏鸣曲'],
    ['songs without words','无词歌'], ['song without words','无词歌'],
    ['hungarian rhapsody','匈牙利狂想曲'], ['rhapsody','狂想曲'], ['symphony','交响曲'],
    ['concerto','协奏曲'], ['sonata','奏鸣曲'], ['prelude','前奏曲'], ['nocturne','夜曲'],
    ['etude','练习曲'], ['waltz','圆舞曲'], ['ballade','叙事曲'], ['polonaise','波罗乃兹舞曲'],
    ['mazurka','玛祖卡舞曲'], ['variations','变奏曲'], ['suite','组曲'], ['fugue','赋格'],
    ['impromptu','即兴曲'], ['scherzo','谐谑曲'], ['fantasy','幻想曲'], ['overture','序曲'],
    ['march','进行曲'], ['romance','浪漫曲'], ['serenade','小夜曲'], ['toccata','托卡塔'],
    ['intermezzo','间奏曲'], ['aria','咏叹调'], ['rondo','回旋曲']
  ];
  var imslpTitleCache = {};
  function keyZhOf(work) {
    var m = String(work || '').match(/(?:in\s+)?([A-G])\s*([#b]?)\s*(?:[- ]?\s*(sharp|flat))?\s*(major|minor)/i);
    if (!m) return '';
    var note = m[1].toUpperCase();
    var acc = '';
    if (/^(#|sharp)$/i.test(m[2] || '') || /sharp/i.test(m[3] || '')) acc = '升';
    else if (/^(b|flat)$/i.test(m[2] || '') || /flat/i.test(m[3] || '')) acc = '降';
    var minor = /minor/i.test(m[4] || '');
    return acc + (minor ? note.toLowerCase() : note) + (minor ? '小调' : '大调');
  }
  async function enToZh(text) {
    try {
      var r = await httpGetText('https://api.mymemory.translated.net/get?q=' + encodeURIComponent(text) + '&langpair=en|zh-CN');
      var j = JSON.parse(r);
      var t = j && j.responseData && j.responseData.translatedText || '';
      t = String(t).trim();
      if (!t || /MYMEMORY/i.test(t)) return '';
      return /[\u4e00-\u9fa5]/.test(t) ? t.replace(/[\r\n]+/g, ' ') : '';
    } catch (e) { return ''; }
  }
  /* IMSLP 的标题（多为英文）→ 中文显示：有调号就带调号，没调号就只写中文名 */
  async function zhImslpTitle(title) {
    var en = String(title || '').trim();
    if (!en) return { zh: '', en: en };
    if (imslpTitleCache[en]) return imslpTitleCache[en];
    var composerRaw = '';
    var cm = en.match(/\(([^)]+)\)\s*$/);
    if (cm) composerRaw = String(cm[1]).split(',')[0].trim();
    var work = en.replace(/\s*\([^)]*\)\s*$/, '').trim();
    var low = ' ' + work.toLowerCase().replace(/[()\[\]]/g, ' ') + ' ';
    var keyZh = keyZhOf(work);
    var form = '';
    for (var i = 0; i < IMSLP_FORM_ZH.length; i++) {
      if (low.indexOf(IMSLP_FORM_ZH[i][0]) >= 0) { form = IMSLP_FORM_ZH[i][1]; break; }
    }
    var composerZh = composerRaw ? cnComposer(composerRaw) : '';
    var numM = work.match(/(?:no\.?|nr\.?)\s*(\d+)/i) || work.match(/^(\d+)\s/);
    var num = numM ? numM[1] : '';
    var out = '';
    if (form) {
      out = (keyZh ? keyZh + ' ' : '') + (num ? (/练习曲/.test(form) ? num + '首' : '第' + num) : '') + form;
    } else {
      /* 词典认不出曲式：联网翻译作品名（只发曲名文字） */
      var tr = await enToZh(work);
      out = (keyZh ? keyZh + ' ' : '') + (tr || work);
    }
    if (composerZh) out += ' · ' + composerZh;
    var res = { zh: out, en: en };
    imslpTitleCache[en] = res;
    return res;
  }

  function parseImslpLinks(html) {
    var out = [], seen = {};
    var re = /href="([^"]+?(?:\.pdf|Special:IMSLPDisclaimerAccept\/[^"]+))"/gi, m;
    while ((m = re.exec(html)) && out.length < 6) {
      var u = m[1];
      if (u.indexOf('/wiki/') === 0) u = IMSLP_BASE + u;
      /* 页面里常有 imslp.org 的绝对链接：统一改到国内镜像，验证 Cookie 才是同一个域 */
      u = u.replace(/^https?:\/\/(?:www\.)?imslp\.org/i, IMSLP_BASE);
      u = u.replace(/^\/\/(?:www\.)?imslp\.org/i, IMSLP_BASE);
      if (!/^https?:/i.test(u)) continue;
      if (seen[u]) continue;
      seen[u] = 1;
      out.push(u);
    }
    return out;
  }
  function parseFirstImage(html) {
    var m = html.match(/<img[^>]+src="(https?:\/\/[^"]+?(?:\.jpg|\.jpeg|\.png)[^"]*)"/i);
    return m ? m[1] : '';
  }
  function fileLabelOf(url) {
    try {
      var base = decodeURIComponent(url.split('?')[0].split('/').pop() || '');
      return base || 'PDF';
    } catch (e) { return 'PDF'; }
  }

  async function imslpSearch(q) {
    var box = $('#imslp-results');
    if (!box) return;
    box.innerHTML = '<div class="imslp-loading"><span class="spinner"></span><small>正在搜索 IMSLP…</small></div>';
    try {
      var en = await imslpEnglishQuery(q);
      var api = IMSLP_BASE + '/api.php?action=query&list=search&srsearch=' +
        encodeURIComponent(en) + '&format=json&srlimit=5&srnamespace=0';
      var txt = await httpGetText(api);
      var j = JSON.parse(txt || '{}');
      var hits = (j.query && j.query.search) || [];
      if (!hits.length) {
        box.innerHTML = '<div class="imslp-empty">没有搜到（英文关键词：' + esc(en) + '）<br>换个写法再试试</div>';
        return;
      }
      var cards = '';
      for (var i = 0; i < hits.length; i++) {
        var title = hits[i].title || '';
        var pageUrl = IMSLP_BASE + '/wiki/' + encodeURIComponent(title.replace(/ /g, '_'));
        var html = '', links = [], thumb = '';
        try { html = await httpGetText(pageUrl); links = parseImslpLinks(html); thumb = parseFirstImage(html); } catch (e) {}
        var trTitle = await zhImslpTitle(title);
        cards += '<div class="imslp-card"><div class="imslp-card-head">' +
          (thumb ? '<img src="' + esc(thumb) + '" alt="">' : '') +
          '<div class="t"><b>' + esc(trTitle.zh || title) + '</b><small>' +
          esc(trTitle.en) + ' · ' + links.length + ' 个可下载版本</small></div></div>' +
          '<div class="imslp-links">' +
          (links.length
            ? links.map(function (u) {
                return '<button class="imslp-link" type="button" data-imslp="' + esc(u) +
                  '" data-work="' + esc(trTitle.zh || '') + '" data-en="' + esc(title) + '">' +
                  '<span>' + esc(fileLabelOf(u)) + '</span><em>打开 ›</em></button>';
              }).join('')
            : '<div class="imslp-empty" style="padding:12px 0">这一条没找到直链，点下面按钮在应用内打开作品页找</div>' +
              '<button class="imslp-link" type="button" data-imslp="' + esc(pageUrl) +
              '" data-work="' + esc(trTitle.zh || '') + '" data-en="' + esc(title) + '"><span>打开作品页</span><em>打开 ›</em></button>') +
          '</div></div>';
      }
      box.innerHTML = cards;
      $$('#imslp-results .imslp-card').forEach(function (card, i) {
        card.classList.add('imslp-in');
        card.style.animationDelay = (i * 70) + 'ms';
      });
      $$('#imslp-results [data-imslp]').forEach(function (btn) {
        btn.addEventListener('click', function () {
          var u = btn.getAttribute('data-imslp');
          /* 记住这条作品的中文名：下载完成导入时直接用它当曲名 */
          App.imslpPending = {
            zh: btn.getAttribute('data-work') || '',
            en: btn.getAttribute('data-en') || ''
          };
          try { window.ScoreStand.openBrowser(u); } catch (e) { toast('无法打开内置浏览器', 1800); }
        });
      });
    } catch (e) {
      box.innerHTML = '<div class="imslp-empty">搜索失败：' + esc(e && e.message ? e.message : '网络错误') + '</div>';
    }
  }

  /* 联网搜谱动画：
     - 黑色遮罩从入口边框扩展到整屏；
     - 入口那一行「IMSLP 联网搜索 🔍」原样平移到搜索页标题区（只略微放大一点，不带背景框）；
     - 落地后就是页面标题，不再跳。 */
  var imslpMorphEl = null;
  var imslpMorphRect = null;
  var imslpFlyRowEl = null;
  var imslpEntryRect = null;

  function makeBlackMask(rect) {
    var el = document.createElement('div');
    el.id = 'imslp-morph';
    el.style.left = rect.left + 'px';
    el.style.top = rect.top + 'px';
    el.style.width = rect.width + 'px';
    el.style.height = rect.height + 'px';
    el.style.borderRadius = rect.radius || '10px';
    el.style.opacity = '1';
    document.body.appendChild(el);
    return el;
  }
  function isLightTheme() {
    try { return document.documentElement.getAttribute('data-theme') === 'light'; } catch (e) { return false; }
  }
  /* 遮罩颜色随深浅色自动切换：深色=黑罩白字，浅色=白罩黑字 */
  function makePageMask(rect) {
    var m = makeBlackMask(rect);
    if (isLightTheme()) m.style.background = '#ffffff';
    return m;
  }
  function fullRect() {
    return { left: 0, top: 0, width: window.innerWidth, height: window.innerHeight, radius: '0px' };
  }
  /* ---------------- 二级页面打开动画：标题从侧边栏那一行飞到左上角 ---------------- */
  var PAGE_EASE = 'cubic-bezier(0.45, 0, 0.25, 1)';
  var pageFlyBusy = false;

  /* 元素文字范围：位置要按「最终布局」算，去掉正在播放的父级位移动画
     （设置页进场是 translate3d(30px,0,0)，不去掉的话动画会落偏 30px） */
  function rectWithoutAncestorTranslate(el) {
    var r = el.getBoundingClientRect();
    var dx = 0, dy = 0, node = el;
    while (node && node.nodeType === 1) {
      var t = '';
      try { t = window.getComputedStyle(node).transform; } catch (e) { t = ''; }
      if (t && t !== 'none') {
        try {
          var m = new DOMMatrixReadOnly(t);
          dx += m.m41; dy += m.m42;
        } catch (e) {}
      }
      node = node.parentElement;
    }
    return { left: r.left - dx, top: r.top - dy, width: r.width, height: r.height };
  }
  function textBoxOf(el) {
    if (!el) return null;
    try {
      var rg = document.createRange();
      rg.selectNodeContents(el);
      var r = rg.getBoundingClientRect();
      if (r && r.width) {
        var fixed = rectWithoutAncestorTranslate(el);
        return { left: r.left - (el.getBoundingClientRect().left - fixed.left),
                 top: r.top - (el.getBoundingClientRect().top - fixed.top),
                 width: r.width, height: r.height };
      }
    } catch (e) {}
    return el.getBoundingClientRect().width ? rectWithoutAncestorTranslate(el) : null;
  }

  /* originRow：侧边栏里被点的那一行；getTarget：返回页面左上角标题元素 */
  /* 遮罩扩大 与 文字长大+上飞 同时进行；
     背景在遮罩铺满后才真正切换（测量目标时用 visibility:hidden 预排版，不露背景）。 */
  function runPageOpenAnim(originRow, action, getTarget, prepHidden) {
    if (pageFlyBusy) return;
    if (!originRow) { try { action(); } catch (e) {} return; }
    var reduce = window.matchMedia && window.matchMedia('(prefers-reduced-motion: reduce)').matches;
    var span = originRow.querySelector('span') || originRow;
    var start = textBoxOf(span);
    var rowRect = originRow.getBoundingClientRect();
    if (reduce || !start || !rowRect.width) { try { action(); } catch (e) {} return; }
    pageFlyBusy = true;

    var text = (span.textContent || '').trim();

    /* 预排版目标页（不可见）以便同时得到最终位置 */
    if (prepHidden) { try { prepHidden(); } catch (e) {} }
    var target = getTarget();
    var tRect = target ? textBoxOf(target) : null;
    var prepDone = false;

    var clone = document.createElement('div');
    clone.className = 'page-fly-text';
    clone.textContent = text;
    var cs0 = window.getComputedStyle(span);
    clone.style.fontSize = cs0.fontSize;
    clone.style.fontWeight = cs0.fontWeight;
    clone.style.letterSpacing = cs0.letterSpacing;
    clone.style.color = cs0.color;
    clone.style.lineHeight = cs0.lineHeight;
    document.body.appendChild(clone);

    /* 浅色模式要把黑白反过来：白色遮罩 + 黑色文字；深色模式保持黑罩白字 */
    var lightMode = document.documentElement.getAttribute('data-theme') === 'light';
    if (lightMode && typeof resolvedTheme === 'function') {
      try { lightMode = resolvedTheme() === 'light'; } catch (e) {}
    }
    var mask = makeBlackMask({ left: rowRect.left, top: rowRect.top, width: rowRect.width, height: rowRect.height });
    if (lightMode) mask.style.background = '#ffffff';
    try {
      mask.animate([{
        left: rowRect.left + 'px', top: rowRect.top + 'px', width: rowRect.width + 'px', height: rowRect.height + 'px', borderRadius: '10px'
      }, {
        left: '0px', top: '0px', width: window.innerWidth + 'px', height: window.innerHeight + 'px', borderRadius: '0px'
      }], { duration: 360, easing: PAGE_EASE, fill: 'forwards' });
    } catch (e) {}

    /* 文字：一开始就是标题样式，从入口位置/大小同时长大并飞向标题位置 */
    if (target && tRect) {
      var cs = window.getComputedStyle(target);
      clone.style.fontSize = cs.fontSize;
      clone.style.fontWeight = cs.fontWeight;
      clone.style.letterSpacing = cs.letterSpacing;
      clone.style.color = lightMode ? '#0a0a0a' : cs.color;
      clone.style.lineHeight = cs.lineHeight;
      clone.style.left = tRect.left + 'px';
      clone.style.top = tRect.top + 'px';
      var k = start.width / Math.max(1, tRect.width);
      var dx = start.left - tRect.left;
      var dy = start.top - tRect.top;
      try {
        clone.animate([
          { transform: 'translate(' + dx + 'px,' + dy + 'px) scale(' + k + ')' },
          { transform: 'translate(0px,0px) scale(1)' }
        ], { duration: 360, easing: PAGE_EASE, fill: 'forwards' });
      } catch (e) {}
    } else {
      clone.style.left = start.left + 'px';
      clone.style.top = start.top + 'px';
    }

    var cleanupPrep = function () {
      if (prepHidden && !prepDone) {
        prepDone = true;
        try {
          var v = $('#settings-view');
          if (v) v.style.visibility = '';
        } catch (e) {}
      }
    };

    setTimeout(function () {
      /* 铺满后真正切页；文字已在目标位置，直接衔接 */
      try { action(); } catch (e) {}
      /* 目标页这时被遮罩完全盖住，可以恢复可视 */
      if (prepHidden) {
        prepDone = true;
        try { var pv = $('#settings-view'); if (pv) pv.style.visibility = ''; } catch (e) {}
      }
      if (target) target.style.visibility = 'hidden';
      setTimeout(function () {
        try {
          var fade = mask.animate([{ opacity: 1 }, { opacity: 0 }], { duration: 200, fill: 'forwards' });
          fade.onfinish = function () {
            try { if (mask.parentNode) mask.parentNode.removeChild(mask); } catch (e) {}
            if (target) target.style.visibility = '';
            try { if (clone.parentNode) clone.parentNode.removeChild(clone); } catch (e) {}
            cleanupPrep();
            pageFlyBusy = false;
          };
        } catch (e) {
          try { if (mask.parentNode) mask.parentNode.removeChild(mask); } catch (er) {}
          if (target) target.style.visibility = '';
          try { if (clone.parentNode) clone.parentNode.removeChild(clone); } catch (er) {}
          cleanupPrep();
          pageFlyBusy = false;
        }
      }, 120);
    }, 380);
    setTimeout(function () {
      try { if (mask.parentNode) mask.parentNode.removeChild(mask); } catch (e) {}
      if (target) target.style.visibility = '';
      try { if (clone.parentNode) clone.parentNode.removeChild(clone); } catch (e) {}
      cleanupPrep();
      pageFlyBusy = false;
    }, 1000);
  }

  function bindPageOpenAnims() {
    var handler = function (e) {
      var row = e.target.closest ? e.target.closest('[data-collection]') : null;
      var settingsRow = e.target.closest ? e.target.closest('#btn-settings') : null;
      if (!row && !settingsRow) return;
      var reduce = window.matchMedia && window.matchMedia('(prefers-reduced-motion: reduce)').matches;
      if (reduce) return;                       /* 减弱动态时交给原逻辑直接切 */
      e.preventDefault();
      e.stopPropagation();
      if (settingsRow) {
        runPageOpenAnim(settingsRow, function () { openSettings(); }, function () {
          return document.querySelector('#settings-view .settings-bar b');
        }, function () {
          /* 设置页先不可见地排版，量完位置再藏起来，等遮罩铺满才切 */
          var v = $('#settings-view');
          if (v) { v.classList.add('active'); v.style.visibility = 'hidden'; }
        });
      } else if (row && row.getAttribute('data-collection')) {
        var id = row.getAttribute('data-collection');
        runPageOpenAnim(row, function () { setCollection(id); }, function () {
          return document.getElementById('collection-title');
        });
      }
    };
    ['#collection-nav', '#folder-nav', '#other-nav'].forEach(function (sel) {
      var el = $(sel);
      if (el) el.addEventListener('click', handler, true);
    });
  }

  function cleanupImslpOverlays() {
    try {
      var m = document.getElementById('imslp-morph');
      if (m && m.parentNode) m.parentNode.removeChild(m);
      var fr = document.querySelectorAll('.imslp-fly-row');
      for (var i = 0; i < fr.length; i++) fr[i].parentNode.removeChild(fr[i]);
    } catch (e) {}
    imslpMorphEl = null;
    imslpFlyRowEl = null;
  }
  /* 入口里「字 + 图标」的实际范围（不含按钮背景/内边距） */
  function entryRowRect(entryEl) {
    if (!entryEl) return null;
    var b = entryEl.querySelector('.imslp-word');
    var svg = entryEl.querySelector('svg');
    if (!b || !svg) return null;
    var rb = b.getBoundingClientRect(), rs = svg.getBoundingClientRect();
    if (!rb.width || !rs.width) return null;
    return {
      left: rb.left, top: Math.min(rb.top, rs.top),
      width: rs.right - rb.left, height: Math.max(rb.height, rs.height)
    };
  }
  function titleRowRect() {
    var t = $('#imslp-brand');
    if (!t) return null;
    var b = t.querySelector('b');
    var svg = t.querySelector('svg');
    if (!b || !svg) return null;
    var rb = b.getBoundingClientRect(), rs = svg.getBoundingClientRect();
    if (!rb.width || !rs.width) return null;
    return {
      left: rb.left, top: Math.min(rb.top, rs.top),
      width: rs.right - rb.left, height: Math.max(rb.height, rs.height)
    };
  }
  function makeFlyRow() {
    var el = document.createElement('div');
    el.className = 'imslp-fly-row';
    el.innerHTML = '<b>IMSLP</b><span>联网搜索</span>' +
      '<svg viewBox="0 0 24 24" aria-hidden="true"><circle cx="11" cy="11" r="6.2"/><path d="M15.6 15.6L20 20"/></svg>';
    document.body.appendChild(el);
    imslpFlyRowEl = el;
    return el;
  }

  function openImslpAnimated(originEl) {
    var page = $('#imslp-page');
    if (!page) { openImslpPage(); return; }
    var reduce = window.matchMedia && window.matchMedia('(prefers-reduced-motion: reduce)').matches;
    var origin = originEl && originEl.getBoundingClientRect ? originEl.getBoundingClientRect() : null;
    var startRect = entryRowRect(originEl);
    if (reduce || !origin || !origin.width || !startRect) { openImslpPage(); return; }

    imslpMorphRect = { left: origin.left, top: origin.top, width: origin.width, height: origin.height };
    imslpEntryRect = { left: startRect.left, top: startRect.top, width: startRect.width, height: startRect.height };
    cleanupImslpOverlays();
    openImslpPage();
    try { closeDrawer(); } catch (e) {}

    var title = $('#imslp-brand');
    var target = titleRowRect();
    if (title) title.style.opacity = '0';

    var mask = makePageMask(imslpMorphRect);
    try {
      mask.animate([{
        left: origin.left + 'px', top: origin.top + 'px', width: origin.width + 'px', height: origin.height + 'px', borderRadius: '10px'
      }, {
        left: '0px', top: '0px', width: window.innerWidth + 'px', height: window.innerHeight + 'px', borderRadius: '0px'
      }], { duration: 500, easing: 'cubic-bezier(0.45, 0, 0.25, 1)', fill: 'forwards' });
    } catch (e) {}

    if (target) {
      /* 克隆行直接用标题样式，先平移到入口的位置，再原地动回来 —— 大小全程不变，落地零误差 */
      var fly = makeFlyRow();
      fly.style.left = target.left + 'px';
      fly.style.top = target.top + 'px';
      var dx0 = startRect.left - target.left;
      var dy0 = startRect.top - target.top;
      try {
        fly.animate([
          { transform: 'translate(' + dx0 + 'px,' + dy0 + 'px)' },
          { transform: 'translate(0px, 0px)' }
        ], { duration: 560, easing: 'cubic-bezier(0.45, 0, 0.25, 1)', fill: 'forwards' });
      } catch (e) {}
    }

    /* 遮罩铺满、页面加载完 → 淡出遮罩；标题替换成页面里的同一行 */
    setTimeout(function () {
      try {
        var fade = mask.animate([{ opacity: 1 }, { opacity: 0 }], { duration: 280, fill: 'forwards' });
        fade.onfinish = function () {
          if (mask.parentNode) mask.parentNode.removeChild(mask);
          if (title) title.style.opacity = '';
          if (imslpFlyRowEl && imslpFlyRowEl.parentNode) imslpFlyRowEl.parentNode.removeChild(imslpFlyRowEl);
          imslpFlyRowEl = null;
        };
      } catch (e) {
        if (mask.parentNode) mask.parentNode.removeChild(mask);
        if (title) title.style.opacity = '';
        if (imslpFlyRowEl && imslpFlyRowEl.parentNode) imslpFlyRowEl.parentNode.removeChild(imslpFlyRowEl);
        imslpFlyRowEl = null;
      }
    }, 640);

    /* 兜底：不管动画回调有没有触发，1 秒后一定清掉遮罩和飞行层，页面标题恢复 */
    setTimeout(function () {
      cleanupImslpOverlays();
      if (title) title.style.opacity = '';
    }, 1050);
  }

  /* 取消/返回：同一行缩回侧边栏入口，遮罩缩回；侧边栏打开 */
  function closeImslpAnimated() {
    var page = $('#imslp-page');
    if (!page || page.classList.contains('hidden')) return;
    var reduce = window.matchMedia && window.matchMedia('(prefers-reduced-motion: reduce)').matches;
    if (reduce || !imslpMorphRect) { closeImslpPage(); return; }

    var from = titleRowRect();
    var seed = imslpMorphRect;
    try { document.body.classList.add('drawer-open'); } catch (e) {}
    cleanupImslpOverlays();
    closeImslpPage();

    /* 用打开时记下的入口位置：抽屉正在滑入时实时量会量到屏幕外 */
    var to = imslpEntryRect;
    if (!to) {
      var entry = $('#drawer-imslp');
      to = entryRowRect(entry);
    }
    var mask = makePageMask(fullRect());
    try {
      mask.animate([{
        left: '0px', top: '0px', width: window.innerWidth + 'px', height: window.innerHeight + 'px', borderRadius: '0px'
      }, {
        left: seed.left + 'px', top: seed.top + 'px', width: seed.width + 'px', height: seed.height + 'px', borderRadius: '10px'
      }], { duration: 470, easing: 'cubic-bezier(0.45, 0, 0.25, 1)', fill: 'forwards' });
    } catch (e) {}

    if (from && to) {
      var fly = makeFlyRow();
      fly.style.left = from.left + 'px';
      fly.style.top = from.top + 'px';
      var dx = to.left - from.left;
      var dy = to.top - from.top;
      try {
        fly.animate([
          { transform: 'translate(0px, 0px)' },
          { transform: 'translate(' + dx + 'px,' + dy + 'px)' }
        ], { duration: 430, easing: 'cubic-bezier(0.45, 0, 0.25, 1)', fill: 'forwards' });
      } catch (e) {}
    }
    setTimeout(function () {
      cleanupImslpOverlays();
    }, 500);
    setTimeout(cleanupImslpOverlays, 800);
  }

  function openImslpPage() {
    $('#imslp-page').classList.remove('hidden');
    App.layerOpenedAt = Date.now();
    setTimeout(function () { try { $('#imslp-input').focus(); } catch (e) {} }, 120);
  }
  function closeImslpPage() { $('#imslp-page').classList.add('hidden'); }

  /* 原生内置浏览器下载完成后回调：直接入库 */
  window.__importImslpPdf = async function (name, b64) {
    try {
      var bin = atob(b64 || '');
      var u8 = new Uint8Array(bin.length);
      for (var i = 0; i < bin.length; i++) u8[i] = bin.charCodeAt(i);
      var fallback = String(name || 'IMSLP 曲谱')
        .replace(/\.pdf$/i, '')
        .replace(/^File:/i, '')
        .replace(/^IMSLP\d+[-_ ]*/i, '')
        .trim() || 'IMSLP 曲谱';

      /* 曲名：优先用搜索结果里的中文名；没有就联网翻译（对照表只是兜底） */
      var pending = App.imslpPending || null;
      var title = '';
      if (pending && pending.zh) {
        title = String(pending.zh).split('·')[0].trim();
      }
      if (!title && pending && pending.en) {
        var t1 = await enToZh(pending.en);
        if (t1) title = t1.split('·')[0].trim();
      }
      if (!title) {
        var t2 = await enToZh(fallback);
        if (t2) title = t2;
      }
      if (!title) title = fallback;
      App.imslpPending = null;

      loading(true, '正在导入 ' + title + '…');
      /* 只有 IMSLP 下载的这份走中文名；用户自己导入的曲谱不改名 */
      pdfDocFromBuffer(title, u8.buffer, { srcName: fallback, srcSize: u8.buffer.byteLength, fromImslp: true }).then(function () {
        loadingDone();
        App.nasDirty = true;
        renderLibrary();
        toast('已导入：' + title, 1800);
      }, function (e) {
        loadingDone();
        toast('导入失败：' + (e && e.message ? e.message : '未知错误'), 2400);
      });
    } catch (e) {
      loadingDone();
      toast('导入失败', 2000);
    }
  };

  function startCoverPick(docId) {
    var doc = findDoc(docId);
    if (!doc) return;
    closeContextMenu();
    App.coverPick = { id: docId };
    openOverview();
    toast('点一页设为封面 · 点「完成」取消', 2200);
  }

  function pickCoverFor(docId, pageIdx) {
    var doc = findDoc(docId);
    if (!doc) { App.coverPick = null; return; }
    ensureThumbCanvas(pageIdx).then(function (cv) {
      if (!cv) { toast('无法生成封面', 1600); return; }
      try { doc.thumb = cv.toDataURL('image/jpeg', 0.82); } catch (e) {}
      doc.updatedAt = Date.now();
      persistDoc(doc);
      App.nasDirty = true;
      App.coverPick = null;
      closeOverview();
      renderLibrary();
      toast('封面已更新', 1500);
    }, function () { toast('无法生成封面', 1600); });
  }

  /* 通知栏「取消」按钮 → 回到应用后走这里 */
  window.__cancelSync = function () {
    if (!App.syncing) return;
    App.taskCancelled = true;
    toast('正在取消同步…', 1600);
    try { if (window.ScoreStand && ScoreStand.davAbort) ScoreStand.davAbort(); } catch (e) {}
  };

  function trashDoc(id) {
    var doc = findDoc(id);
    if (!doc) return;
    doc.deletedAt = Date.now();
    persistDoc(doc);
    if (App.currentId === id) closeReader();
    renderLibrary();
    toast('已移到最近删除', 1400);
  }

  function restoreDoc(id) {
    var doc = findDoc(id);
    if (!doc) return;
    doc.deletedAt = 0;
    persistDoc(doc);
    renderLibrary();
    toast('已恢复', 1200);
  }

  function deleteDocForever(id) {
    var gone = findDoc(id);
    openConfirm({
      title: '确定要彻底删除吗？', name: gone ? gone.name : '', text: '删除后无法恢复，本地文件也会一并移除。',
      confirmLabel: '删除', destructive: true, onConfirm: function () {
        App.docs = App.docs.filter(function (d) { return d.id !== id; });
        dbDelete('docs', id).catch(warnPersist);
        deletePagesOfDoc(id);
        renderLibrary();
        toast('已彻底删除', 1400);
      }
    });
  }

  function createFolder(after) {
    openPrompt({ title: '新建文件夹', placeholder: '文件夹名称', onConfirm: function (value) {
      var folder = { id: 'f_' + uid(), name: value, createdAt: Date.now() };
      App.folders.push(folder);
      persistFolder(folder);
      renderLibrary();
      if (after) after(folder);
      else { App.seg = 'folders'; renderSegmented(); renderLibrary(); toast('文件夹已创建', 1200); }
    } });
  }

  function renameFolder(id) {
    var folder = findFolder(id);
    if (!folder) return;
    openPrompt({ title: '重命名文件夹', value: folder.name, onConfirm: function (value) {
      folder.name = value;
      persistFolder(folder);
      renderLibrary();
      toast('已重命名', 1200);
    } });
  }

  function deleteFolder(id) {
    var folder = findFolder(id);
    if (!folder) return;
    openConfirm({
      title: '确定要删除吗？', name: folder.name, text: '文件夹里的曲谱会回到「所有曲谱」，不会被删除。',
      confirmLabel: '删除', destructive: true, onConfirm: function () {
        App.folders = App.folders.filter(function (f) { return f.id !== id; });
        App.docs.forEach(function (d) {
          var had = docFolders(d);
          if (had.indexOf(id) < 0) return;
          setDocFolders(d, had.filter(function (x) { return x !== id; }));
          persistDoc(d);
        });
        dbDelete('folders', id).catch(warnPersist);
        if (App.collection === id) App.collection = 'all';
        renderLibrary();
        toast('文件夹已删除', 1400);
      }
    });
  }

  function showDocMenu(id) {
    var doc = findDoc(id);
    if (!doc) return;
    if (doc.deletedAt) {
      openSheet(doc.name, [
        { icon: 'restore', label: '恢复', action: function () { restoreDoc(id); } },
        { icon: 'trash', label: '彻底删除', danger: true, action: function () { deleteDocForever(id); } }
      ]);
      return;
    }
    openSheet(displayTitle(doc), [
      { icon: 'edit', label: '重命名', action: function () { renameDoc(id); } },
      { icon: 'move', label: '移动到文件夹', action: function () { moveDoc(id); } },
      { icon: 'fav', label: doc.favorite ? '取消收藏' : '加入收藏', action: function () { toggleFavorite(id); } },
      { icon: 'info', label: '共 ' + doc.pageCount + ' 页 · ' + relativeDate(doc.createdAt) + '导入', action: function () {} },
      { icon: 'trash', label: '删除', danger: true, action: function () { trashDoc(id); } }
    ]);
  }

  function showFolderMenu(id) {
    var folder = findFolder(id);
    if (!folder) return;
    openSheet(folder.name, [
      { icon: 'folder', label: '打开文件夹', action: function () { setCollection(id); } },
      { icon: 'edit', label: '重命名', action: function () { renameFolder(id); } },
      { icon: 'trash', label: '删除文件夹', danger: true, action: function () { deleteFolder(id); } }
    ]);
  }

  /* ---------------- 长按上下文菜单 ---------------- */

  function closeContextMenu(animate) {
    var ctx = $('#ctx');
    var bd = $('#ctx-backdrop');
    if (!ctx || ctx.classList.contains('hidden')) return;
    var id = App.ctxId;
    var kind = App.ctxKind;
    App.ctxId = null;
    App.ctxKind = null;
    var sel = kind === 'folder' ? '[data-folder="' + id + '"]' : '[data-card="' + id + '"]';
    var src = document.querySelector(sel);
    // 归位目标要在摘掉 .ctx-source 之前量：缩略图是飞回这张卡片，不是原地消失
    var srcRect = null;
    if (src) {
      var cover = src.querySelector('.doc-cover') || src;
      var r = cover.getBoundingClientRect();
      if (r.width > 4) srcRect = { left: r.left, top: r.top, width: r.width, height: r.height };
      src.classList.remove('ctx-source');
    }
    // 每次关闭发一个代号：如果期间又打开了别的菜单，过期的收尾不能把新菜单清掉
    var gen = (App.ctxGen = (App.ctxGen || 0) + 1);
    var finish = function () {
      if (App.ctxGen !== gen) return;
      ctx.classList.add('hidden');
      ctx.innerHTML = '';
      ctx.style.visibility = '';
      bd.classList.remove('out');
      bd.classList.add('hidden');
    };
    if (animate === false || !ctx.animate || !MOTION_ON) { finish(); return; }

    var menu = ctx.querySelector('.ctx-menu');
    var pv = ctx.querySelector('.ctx-preview');
    var wait = 200;
    if (menu && menu.animate) {
      menu.animate([
        { opacity: 1, transform: 'scale(1)' },
        { opacity: 0, transform: 'scale(0.88)' }
      ], { duration: 200, easing: 'cubic-bezier(0.4,0,0.9,0.2)', fill: 'both' });
    }
    if (pv && pv.animate && srcRect) {
      // 反向播放开场的那段飞行：缩略图沿着原路缩回被长按的卡片
      // 原点同样按到左上角，否则收尾会残留 (w - w*sc)/2 的右下偏移（见 openContextMenu）
      pv.style.transformOrigin = '0 0';
      var fr = pv.getBoundingClientRect();
      var sc = Math.max(0.12, Math.min(srcRect.width / fr.width, 1.8));
      var dx = (srcRect.left - fr.left) + (srcRect.width - fr.width * sc) / 2;
      var dy = (srcRect.top - fr.top) + (srcRect.height - fr.height * sc) / 2;
      pv.animate([
        { transform: 'translate(0px,0px) scale(1)', opacity: 1 },
        { transform: 'translate(' + dx.toFixed(1) + 'px,' + dy.toFixed(1) + 'px) scale(' + sc.toFixed(3) + ')', opacity: 0.85 }
      ], { duration: 300, easing: MOTION_EASE, fill: 'both' });
      wait = 292;
    } else if (pv && pv.animate) {
      pv.animate([{ opacity: 1 }, { opacity: 0 }], { duration: 170, easing: 'linear', fill: 'both' });
    }
    bd.classList.add('out');
    setTimeout(finish, wait);
  }

  function ctxDocPreview(doc) {
    if (!doc.thumb) return '';
    return '<div class="ctx-preview"><img src="' + doc.thumb + '" alt=""></div>';
  }

  function ctxFolderPreview(folder) {
    var kids = App.docs.filter(function (d) { return !d.deletedAt && docFolders(d).indexOf(folder.id) >= 0 && d.thumb; });
    if (!kids.length) return '';
    if (kids.length === 1) return '<div class="ctx-preview"><img src="' + kids[0].thumb + '" alt=""></div>';
    var cells = '';
    for (var i = 0; i < 4; i++) {
      var kid = kids[i % kids.length];
      cells += '<div><img src="' + kid.thumb + '" alt=""></div>';
    }
    return '<div class="ctx-preview folder">' + cells + '</div>';
  }

  function openContextMenu(id, kind, anchor) {
    var doc = kind === 'folder' ? null : findDoc(id);
    var folder = kind === 'folder' ? findFolder(id) : null;
    if (kind === 'folder' ? !folder : !doc) return;
    // 已经有菜单开着时直接换内容，不做收起动画，否则两个菜单的动画会互相打架
    closeContextMenu(false);
    App.ctxId = id;
    App.ctxKind = kind;

    var items = [];
    var headHtml;
    if (folder) {
      var kids = App.docs.filter(function (d) { return !d.deletedAt && docFolders(d).indexOf(id) >= 0; });
      headHtml = '<div class="ctx-head"><b>' + esc(folder.name) + '</b><small>' + kids.length + ' 本曲谱</small></div>';
      items = [
        { icon: 'folder', label: '打开文件夹', action: function () { setCollection(id); } },
        { icon: 'edit', label: '重命名', action: function () { renameFolder(id); } },
        { icon: 'trash', label: '删除文件夹', danger: true, action: function () { deleteFolder(id); } }
      ];
    } else if (doc.deletedAt) {
      headHtml = '<div class="ctx-head"><b>' + esc(doc.name) + '</b><small>最近删除 · ' + doc.pageCount + ' 页</small></div>';
      items = [
        { icon: 'restore', label: '恢复', action: function () { restoreDoc(id); } },
        { icon: 'trash', label: '彻底删除', danger: true, action: function () { deleteDocForever(id); } }
      ];
    } else {
      headHtml = '<div class="ctx-head"><b>' + esc(doc.name) + '</b><small>' + doc.pageCount + ' 页 · ' + relativeDate(doc.updatedAt) + '</small></div>';
      items = [
        { icon: 'share', label: '分享', action: function () { openShareSheet(id); } },
        { icon: 'edit', label: '重命名', action: function () { renameDoc(id); } },
        { icon: 'move', label: '移动到文件夹', action: function () { moveDoc(id); } },
        { icon: 'image', label: '设置封面', action: function () { startCoverPick(id); } },
        { icon: doc.favorite ? 'fav' : 'fav', label: doc.favorite ? '取消收藏' : '加入收藏', action: function () { toggleFavorite(id); } },
        { icon: 'select', label: '选择', action: function () { enterSelection(id); } },
        { icon: 'trash', label: '删除', danger: true, action: function () { deleteDocsFlow([id]); } }
      ];
    }

    var ctx = $('#ctx');
    var bd = $('#ctx-backdrop');
    /* 大屏 / 横屏同样给预览：竖向放不下时改成「预览在左、菜单在右」的横向排布，
       这样长按的飞行缩略图在任何屏幕尺寸下都在 */
    var wide = window.innerWidth >= 680;
    var showPreview = !!anchor && (wide || window.innerHeight >= 560);
    var preview = '';
    if (showPreview) preview = folder ? ctxFolderPreview(folder) : ctxDocPreview(doc);

    App.ctxGen = (App.ctxGen || 0) + 1;
    ctx.innerHTML = preview + '<div class="ctx-menu">' + headHtml +
      items.map(function (it, i) {
        return '<button type="button" data-ctx="' + i + '" class="' + (it.danger ? 'danger' : '') +
          '" style="animation-delay:' + (10 + i * 18) + 'ms">' + icon(it.icon) +
          '<span>' + esc(it.label) + '</span></button>';
      }).join('') + '</div>';

    ctx.classList.toggle('wide', wide && !!preview);
    if (anchor) ctx.classList.toggle('flip', anchor.left + anchor.width / 2 > window.innerWidth / 2);
    bd.classList.remove('hidden');
    ctx.style.visibility = 'hidden';
    ctx.classList.remove('hidden');

    var W = window.innerWidth;
    var H = window.innerHeight;
    var mw = ctx.offsetWidth || 254;
    var mh = ctx.offsetHeight || 300;
    // 实在放不下封面预览时，退回只有菜单，并把宽度重新量一遍
    if (preview && mh > H - 24) {
      var pv0 = ctx.querySelector('.ctx-preview');
      if (pv0) pv0.remove();
      preview = '';
      ctx.classList.remove('wide');
      mh = ctx.offsetHeight;
      mw = ctx.offsetWidth || mw;
    }
    var left = W / 2 - mw / 2;
    var top = clamp(H / 2 - mh / 2, 12, Math.max(12, H - mh - 12));
    var ox = mw / 2;
    var oy = mh / 2;
    if (anchor) {
      left = clamp(anchor.left + anchor.width / 2 - mw / 2, 12, W - mw - 12);
      var below = anchor.top + anchor.height + 14;
      var above = anchor.top - 14 - mh;
      if (below + mh <= H - 16) top = below;
      else if (above >= 12) top = above;
      else top = clamp(below, 12, H - mh - 12);
      ox = clamp(anchor.left + anchor.width / 2 - left, 20, mw - 20);
      oy = clamp(anchor.top + anchor.height / 2 - top, 0, mh);
    }
    ctx.style.left = Math.round(left) + 'px';
    ctx.style.top = Math.round(top) + 'px';
    ctx.style.transformOrigin = Math.round(ox) + 'px ' + Math.round(oy) + 'px';
    ctx.style.visibility = '';

    var menu = ctx.querySelector('.ctx-menu');
    var pv = ctx.querySelector('.ctx-preview');
    // 菜单从锚点那一侧长出来，而不是整块硬邦邦地缩放
    var menuBelow = true;
    if (menu) {
      var mr = menu.getBoundingClientRect();
      menuBelow = anchor ? mr.top >= anchor.top + anchor.height * 0.5 : true;
      var oxx = anchor ? clamp(anchor.left + anchor.width / 2 - mr.left, 14, Math.max(14, mr.width - 14)) : mr.width / 2;
      menu.style.transformOrigin = Math.round(oxx) + 'px ' + (menuBelow ? '0' : '100') + '%';
    }

    var srcSel = kind === 'folder' ? '[data-folder="' + id + '"]' : '[data-card="' + id + '"]';
    var src = document.querySelector(srcSel);
    if (src) src.classList.add('ctx-source');

    if (MOTION_ON && menu && menu.animate) {
      var lift = menuBelow ? -6 : 6;
      var ma = menu.animate([
        { opacity: 0, transform: 'scale(0.88) translateY(' + lift + 'px)' },
        { opacity: 1, transform: 'scale(1) translateY(0px)' }
      ], { duration: 340, easing: 'cubic-bezier(0.21, 0.9, 0.24, 1)', fill: 'both' });
      ma.onfinish = function () { ma.cancel(); };
    }
    // 缩略图从被长按的那张卡片上「抬」进弹窗：起点与卡片重合，不再凭空出现
    if (MOTION_ON && pv && anchor && pv.animate) {
      /* FLIP 的经典坑：scale 是绕 transform-origin 缩的。CSS 里写的是 50% 50%，
         也就是往自己的中心收 —— 只把左上角对齐，就会残留 (w - w*sc)/2 的偏移，
         方向恒定朝右下（用户看到的「偏一丁点右下」就是它）。
         这里把原点按到左上角：缩放不再挪动左上角，位移算出来的就是真位置 */
      pv.style.transformOrigin = '0 0';
      var fr = pv.getBoundingClientRect();
      if (fr.width > 4 && anchor.width > 4) {
        var sc = Math.min(anchor.width / fr.width, 1.8);
        var dx = (anchor.left - fr.left) + (anchor.width - fr.width * sc) / 2;
        var dy = (anchor.top - fr.top) + (anchor.height - fr.height * sc) / 2;
        var pa = pv.animate([
          { transform: 'translate(' + dx.toFixed(1) + 'px,' + dy.toFixed(1) + 'px) scale(' + sc.toFixed(3) + ')', opacity: 0.92 },
          { transform: 'translate(0px,0px) scale(1)', opacity: 1 }
        ], { duration: 440, easing: MOTION_EASE, fill: 'both' });
        pa.onfinish = function () { pa.cancel(); };
      }
    }

    $$('#ctx [data-ctx]').forEach(function (btn) {
      btn.addEventListener('click', function () {
        var item = items[Number(btn.getAttribute('data-ctx'))];
        closeContextMenu(false);
        if (item && item.action) setTimeout(item.action, 40);
      });
    });
  }

  /* 统一的删除入口：在文件夹里先问「从该文件夹内删除 / 从所有位置删除」，
     选后者才弹通用的「确定要删除吗？」 */
  function removeDocsFromFolder(ids, folder) {
    ids.forEach(function (id) {
      var doc = findDoc(id);
      if (!doc) return;
      var list = docFolders(doc).filter(function (x) { return x !== folder.id; });
      setDocFolders(doc, list);
      doc.updatedAt = Date.now();
      persistDoc(doc);
    });
    renderLibrary();
    toast('已从「' + folder.name + '」移除 ' + ids.length + ' 本', 1600);
  }

  function confirmTrashDocs(ids) {
    var n = ids.length;
    var one = n === 1 ? findDoc(ids[0]) : null;
    openConfirm({
      title: '确定要删除吗？',
      name: one ? one.name : ('这 ' + n + ' 本曲谱'),
      text: '曲谱会移到「最近删除」，之后仍可恢复。',
      confirmLabel: '删除', destructive: true,
      onConfirm: function () {
        ids.forEach(function (id) {
          var doc = findDoc(id);
          if (!doc) return;
          doc.deletedAt = Date.now();
          persistDoc(doc);
          if (App.currentId === id) closeReader();
        });
        exitSelection();
        renderLibrary();
        toast('已移到最近删除', 1400);
      }
    });
  }

  function deleteDocsFlow(ids) {
    if (!ids || !ids.length) return;
    /* 最近删除里：直接永久删除，提示语按用户要求 */
    if (App.collection === 'trash') {
      openConfirm({
        title: '确定要删除吗？',
        text: '将会在本机永久删除该文件。',
        confirmLabel: '删除', destructive: true,
        onConfirm: function () { permanentlyDeleteDocs(ids.slice()); }
      });
      return;
    }
    var folder = findFolder(App.collection);
    if (folder) {
      openSheet('删除 ' + ids.length + ' 项', [
        { icon: 'trash', label: '从该文件夹内删除', danger: true, action: function () {
          removeDocsFromFolder(ids.slice(), folder);
          exitSelection();
        } },
        { icon: 'trash', label: '从所有位置删除', danger: true, action: function () {
          confirmTrashDocs(ids.slice());
        } }
      ]);
      return;
    }
    confirmTrashDocs(ids);
  }

  function permanentlyDeleteDocs(ids) {
    var n = 0;
    ids.forEach(function (id) {
      var doc = findDoc(id);
      if (!doc) return;
      App.docs = App.docs.filter(function (d) { return d.id !== id; });
      try { dbDelete('docs', id).catch(warnPersist); } catch (e) {}
      try { deletePagesOfDoc(id); } catch (e) {}
      n++;
    });
    exitSelection();
    renderLibrary();
    toast('已永久删除 ' + n + ' 本', 1500);
  }

  function askTrashDoc(id) {
    var doc = findDoc(id);
    if (!doc) return;
    openConfirm({
      title: '确定要删除吗？',
      name: doc.name,
      text: '曲谱会移到「最近删除」，之后仍可恢复。',
      confirmLabel: '删除', destructive: true,
      onConfirm: function () { trashDoc(id); }
    });
  }

  /* ---------------- 分享 ---------------- */

  function sanitizeName(name) {
    return String(name || '曲谱').replace(/[\\/:*?"<>|\n\r]/g, '_').slice(0, 60);
  }

  function bufferToBase64(buffer) {
    var bytes = new Uint8Array(buffer);
    var chunk = 0x8000;
    var out = '';
    for (var i = 0; i < bytes.length; i += chunk) {
      out += String.fromCharCode.apply(null, bytes.subarray(i, i + chunk));
    }
    return btoa(out);
  }

  function downloadBase64(b64, fileName, mime) {
    var a = document.createElement('a');
    a.href = 'data:' + mime + ';base64,' + b64;
    a.download = fileName;
    a.click();
    toast('已保存到下载目录', 1900);
  }

  function deliverBase64(b64, fileName, mime) {
    if (window.ScoreStand && typeof window.ScoreStand.shareFile === 'function') {
      try {
        if (window.ScoreStand.shareFile(b64, fileName, mime)) { toast('已打开系统分享', 1500); return true; }
      } catch (e) {}
    }
    try {
      var bin = atob(b64);
      var arr = new Uint8Array(bin.length);
      for (var i = 0; i < bin.length; i++) arr[i] = bin.charCodeAt(i);
      var file = new File([arr], fileName, { type: mime });
      if (navigator.canShare && navigator.canShare({ files: [file] })) {
        navigator.share({ files: [file], title: fileName }).catch(function (err) {
          if (err && err.name === 'AbortError') return;
          downloadBase64(b64, fileName, mime);
        });
        toast('已打开分享', 1500);
        return true;
      }
    } catch (e) {}
    downloadBase64(b64, fileName, mime);
    return false;
  }

  function deliverDataUrl(dataUrl, fileName, mime) {
    var i = dataUrl.indexOf(',');
    return deliverBase64(i >= 0 ? dataUrl.slice(i + 1) : dataUrl, fileName, mime || 'image/png');
  }

  function rasterize(url, maxW) {
    return imageFromUrl(url).then(function (img) {
      var scale = Math.min(2, maxW / (img.naturalWidth || maxW));
      var c = document.createElement('canvas');
      c.width = Math.max(1, Math.round((img.naturalWidth || maxW) * scale));
      c.height = Math.max(1, Math.round((img.naturalHeight || maxW) * scale));
      var g = c.getContext('2d');
      g.fillStyle = '#ffffff';
      g.fillRect(0, 0, c.width, c.height);
      g.drawImage(img, 0, 0, c.width, c.height);
      return c.toDataURL('image/png');
    });
  }

  /* ---------------- 导出带笔记的 PDF ----------------
     做法：逐页把 PDF 渲染成位图、把这一页的笔记烙上去，压成 JPEG，
     再用下面这个手写的极简 PDF 容器把页拼起来。

     为什么不用 pdf-lib：为了「往页面里塞一张图」多背几百 KB 依赖不划算。
     为什么不矢量叠加：那要自己解析并改写页面内容流，字体、变换矩阵、裁剪路径
     全都要管，出错就是整页空白 —— 先做稳的位图版，够交作业、够发老师。 */

  function asciiBytes(str) {
    var out = new Uint8Array(str.length);
    for (var i = 0; i < str.length; i++) out[i] = str.charCodeAt(i) & 0xff;
    return out;
  }

  function jpegFromCanvas(canvas, q) {
    var url = canvas.toDataURL('image/jpeg', q || 0.82);
    var b64 = url.slice(url.indexOf(',') + 1);
    var bin = atob(b64);
    var bytes = new Uint8Array(bin.length);
    for (var i = 0; i < bin.length; i++) bytes[i] = bin.charCodeAt(i);
    return bytes;
  }

  /* 极简 PDF 1.4：Catalog / Pages / 每页一组 (Page + 内容流 + DCTDecode 图像)。
     所有对象按顺序写，最后补 xref 与 trailer —— 阅读器只认这个偏移表。 */
  function buildPdfFromJpegs(pages) {
    var objs = [];
    var kids = [];
    function obj(body) { objs.push(body); return objs.length; }

    obj('<< /Type /Catalog /Pages 2 0 R >>');
    obj(null);  // 2 号先占位，等所有页号出来再回填

    pages.forEach(function (pg) {
      var content = 'q ' + pg.w.toFixed(2) + ' 0 0 ' + pg.h.toFixed(2) + ' 0 0 cm /Im0 Do Q';
      var cid = obj({ dict: '<< /Length ' + content.length + ' >>', stream: asciiBytes(content) });
      var iid = obj({
        dict: '<< /Type /XObject /Subtype /Image /Width ' + pg.iw + ' /Height ' + pg.ih +
          ' /ColorSpace /DeviceRGB /BitsPerComponent 8 /Filter /DCTDecode /Length ' + pg.jpeg.length + ' >>',
        stream: pg.jpeg
      });
      var pid = obj('<< /Type /Page /Parent 2 0 R /MediaBox [0 0 ' + pg.w.toFixed(2) + ' ' + pg.h.toFixed(2) +
        '] /Resources << /XObject << /Im0 ' + iid + ' 0 R >> >> /Contents ' + cid + ' 0 R >>');
      kids.push(pid + ' 0 R');
    });
    objs[1] = '<< /Type /Pages /Kids [' + kids.join(' ') + '] /Count ' + kids.length + ' >>';

    var out = [];
    var total = 0;
    var offsets = [];
    function write(bytes) { out.push(bytes); total += bytes.length; }

    // 第二行四个 >=128 的字节是规范要求的「二进制文件」标记
    write(asciiBytes('%PDF-1.4\n%\u00E2\u00E3\u00CF\u00D3\n'));
    objs.forEach(function (body, i) {
      offsets[i] = total;
      write(asciiBytes((i + 1) + ' 0 obj\n'));
      if (typeof body === 'string') {
        write(asciiBytes(body + '\n'));
      } else {
        write(asciiBytes(body.dict + '\nstream\n'));
        write(body.stream);
        write(asciiBytes('\nendstream\n'));
      }
      write(asciiBytes('endobj\n'));
    });
    var xref = total;
    write(asciiBytes('xref\n0 ' + (objs.length + 1) + '\n0000000000 65535 f \n'));
    offsets.forEach(function (o) {
      write(asciiBytes(('0000000000' + o).slice(-10) + ' 00000 n \n'));
    });
    write(asciiBytes('trailer\n<< /Size ' + (objs.length + 1) + ' /Root 1 0 R >>\nstartxref\n' + xref + '\n%%EOF\n'));

    var all = new Uint8Array(total);
    var at = 0;
    for (var k = 0; k < out.length; k++) { all.set(out[k], at); at += out[k].length; }
    return all;
  }

  /* 同步时在顶栏「同步」按钮上转一圈进度：圈走满 = 这一轮同步结束。
     只有 NAS 同步会点亮它；导出 / 备份也走 taskProgress，但它们没有 App.syncing。 */
  var syncRingTimer = 0;
  function syncRing(on, ratio) {
    var b = $('#btn-sync');
    if (!b) return;
    clearTimeout(syncRingTimer);
    if (on && App.syncing) {
      b.classList.add('syncing');
      b.style.setProperty('--p', String(Math.max(0.03, Math.min(1, ratio || 0))));
      return;
    }
    if (!b.classList.contains('syncing')) return;
    b.style.setProperty('--p', '1');
    syncRingTimer = setTimeout(function () {
      b.classList.remove('syncing');
      b.style.setProperty('--p', '0');
    }, 450);
  }

  /* 同步进度页：默认不弹；只有用户点开同步时才显示，其余时间在后台跑 */
  App.syncUI = App.syncUI || { visible: false, text: '', ratio: 0 };
  function syncProgressSet(text, ratio) {
    App.syncUI.text = text || '';
    App.syncUI.ratio = ratio || 0;
    syncRing(true, App.syncUI.ratio);
    if (App.syncUI.visible) taskProgress(true, App.syncUI.text, App.syncUI.ratio);
    /* 进度同时发到通知栏：首次大量同步时用户可以在后台看进度，不用停在前台 */
    try {
      if (window.ScoreStand && typeof window.ScoreStand.syncProgress === 'function') {
        window.ScoreStand.syncProgress(Math.round((App.syncUI.ratio || 0) * 100), App.syncUI.text || '同步中…');
      }
    } catch (e) {}
  }
  function showSyncProgress() {
    if (!App.syncing) return;
    App.syncUI.visible = true;
    taskProgress(true, App.syncUI.text || '同步中…', App.syncUI.ratio || 0.02);
  }
  function hideSyncProgress() {
    App.syncUI.visible = false;
    taskProgress(false);
  }
  /* 点进度页以外的任何地方：收回到后台继续同步（不取消） */
  document.addEventListener('pointerdown', function (e) {
    if (!App.syncUI || !App.syncUI.visible) return;
    var box = document.getElementById('loading');
    if (box && box.contains(e.target)) return;
    hideSyncProgress();
    /* 只是把进度页收起来，别让这一次点击再去触发下层按钮 */
    try { e.stopPropagation(); e.preventDefault(); } catch (err) {}
  }, true);

  function taskProgress(on, text, ratio) {
    var bar = $('#loading-bar');
    var btn = $('#loading-cancel');
    syncRing(on, ratio);
    if (on) {
      loading(true, text);
      if (bar) { bar.classList.remove('hidden'); bar.firstElementChild.style.width = Math.round(clamp(ratio, 0, 1) * 100) + '%'; }
      if (btn) btn.classList.remove('hidden');
    } else {
      if (bar) { bar.classList.add('hidden'); bar.firstElementChild.style.width = '0%'; }
      if (btn) btn.classList.add('hidden');
      loadingDone();
    }
  }

  /* 一页：渲染 + 叠笔记 → JPEG。返回 null 表示这页没内容可导 */
  async function exportPageJpeg(doc, pdf, idx, dpi) {
    var notes = (doc.notes || {})[String(idx)] || [];
    var canvas, wPt, hPt;
    var seqItem = doc.kind === 'pdf' ? pageSeqOf(doc)[idx] : null;
    if (doc.kind === 'pdf' && seqItem && seqItem.t === 'b') {
      // 插入的空白页：按这本书第一页的尺寸画一张白纸，打印出来和前后页一致
      var dim = (doc.pageSizes && doc.pageSizes[0]) || [595, 842];
      wPt = dim[0]; hPt = dim[1];
      canvas = document.createElement('canvas');
      canvas.width = Math.max(1, Math.round(wPt * dpi / 72));
      canvas.height = Math.max(1, Math.round(hPt * dpi / 72));
      var bgc = canvas.getContext('2d');
      bgc.fillStyle = '#ffffff';
      bgc.fillRect(0, 0, canvas.width, canvas.height);
    } else if (doc.kind === 'pdf') {
      var page = await pdf.getPage((seqItem && seqItem.n) || idx + 1);
      var base = page.getViewport({ scale: 1 });
      wPt = base.width; hPt = base.height;
      var vp = page.getViewport({ scale: dpi / 72 });
      canvas = document.createElement('canvas');
      canvas.width = Math.max(1, Math.round(vp.width));
      canvas.height = Math.max(1, Math.round(vp.height));
      await page.render({ canvasContext: canvas.getContext('2d'), viewport: vp, background: '#ffffff' }).promise;
    } else {
      var blob = (doc.blobs || [])[idx];
      if (!blob) return null;
      var url = URL.createObjectURL(blob);
      try {
        var img = await imageFromUrl(url);
        var iw = img.naturalWidth || 1000, ih = img.naturalHeight || 1400;
        var k = Math.min(2400 / Math.max(iw, ih), dpi / 96);
        canvas = document.createElement('canvas');
        canvas.width = Math.max(1, Math.round(iw * k));
        canvas.height = Math.max(1, Math.round(ih * k));
        var g = canvas.getContext('2d');
        g.fillStyle = '#ffffff';
        g.fillRect(0, 0, canvas.width, canvas.height);
        g.drawImage(img, 0, 0, canvas.width, canvas.height);
        wPt = canvas.width * 72 / dpi;
        hPt = canvas.height * 72 / dpi;
      } finally { URL.revokeObjectURL(url); }
    }
    if (notes.length) {
      // 笔记坐标是按纸宽归一化的，直接按这张画布的尺寸重画就是等比缩放
      var ctx = canvas.getContext('2d');
      for (var i = 0; i < notes.length; i++) paintStroke(ctx, notes[i], canvas.width, canvas.height);
    }
    return { jpeg: jpegFromCanvas(canvas), iw: canvas.width, ih: canvas.height, w: wPt, h: hPt };
  }

  async function exportAnnotatedPdf(doc) {
    // 按「页面序列」算，插过空白页的话总页数会多于 PDF 本身
    var total = doc.kind === 'pdf' ? pageSeqOf(doc).length : (doc.blobs || []).length;
    if (!total) throw new Error('这本曲谱没有页面');
    // 页多就降一档：120 页 150dpi 的 JPEG 会到十几 MB，分享面板和桥接都吃力
    var dpi = total > 40 ? 120 : 150;
    var pdf = doc.kind === 'pdf' ? await pdfDocFor(doc) : null;
    var pages = [];
    App.taskCancelled = false;
    try {
      for (var i = 0; i < total; i++) {
        if (App.taskCancelled) throw new Error('__cancel__');
        taskProgress(true, '正在导出 ' + (i + 1) + ' / ' + total + ' 页…', i / total);
        // 让出一帧：进度条才画得动，长任务也不会把界面卡死
        await new Promise(function (r) { requestAnimationFrame(function () { setTimeout(r, 0); }); });
        var pg = await exportPageJpeg(doc, pdf, i, dpi);
        if (pg) pages.push(pg);
      }
      if (!pages.length) throw new Error('没有可导出的页面');
      taskProgress(true, '正在打包 PDF…', 0.99);
      await new Promise(function (r) { setTimeout(r, 20); });
      return { bytes: buildPdfFromJpegs(pages), count: pages.length, dpi: dpi };
    } finally {
      taskProgress(false);
    }
  }

  async function pdfDocFor(doc) {
    if (doc.kind !== 'pdf' || !doc.buffer) throw new Error('没有可导出的 PDF');
    if (App.pdfDoc && App.pdfDoc.id === doc.id) return App.pdfDoc.doc;
    return pdfLib.getDocument({ data: doc.buffer.slice(0) }).promise;
  }

  async function pageImageDataUrl(doc, index) {
    var seqLen = doc.kind === 'pdf' ? pageSeqOf(doc).length : (doc.pageCount || 1);
    var target = clamp(index || 0, 0, Math.max(0, seqLen - 1));
    if (doc.kind === 'demo') return rasterize(demoPageUrl(doc, target + 1), 1500);
    if (doc.kind === 'pdf') {
      var sItem = pageSeqOf(doc)[target];
      if (sItem && sItem.t === 'b') {
        var dim2 = (doc.pageSizes && doc.pageSizes[0]) || [595, 842];
        var bc = document.createElement('canvas');
        bc.width = Math.max(1, Math.round(dim2[0] * 2));
        bc.height = Math.max(1, Math.round(dim2[1] * 2));
        var g2 = bc.getContext('2d');
        g2.fillStyle = '#ffffff';
        g2.fillRect(0, 0, bc.width, bc.height);
        return bc.toDataURL('image/png');
      }
      index = pageSeqOf(doc).length ? target : index;
    }
    if (doc.kind === 'images') {
      var blob = (doc.blobs || [])[target];
      if (!blob) throw new Error('找不到这一页');
      var url = URL.createObjectURL(blob);
      try { return await rasterize(url, 1700); }
      finally { URL.revokeObjectURL(url); }
    }
    var pdf = await pdfDocFor(doc);
    var sItem2 = pageSeqOf(doc)[target];
    var page = await pdf.getPage((sItem2 && sItem2.n) || target + 1);
    var base = page.getViewport({ scale: 1 });
    var view = page.getViewport({ scale: Math.min(3, 1700 / base.width) });
    var canvas = document.createElement('canvas');
    canvas.width = Math.max(1, Math.round(view.width));
    canvas.height = Math.max(1, Math.round(view.height));
    await page.render({ canvasContext: canvas.getContext('2d'), viewport: view, background: '#ffffff' }).promise;
    return canvas.toDataURL('image/png');
  }

  function openShareSheet(id) {
    var doc = findDoc(id);
    if (!doc) return;
    var inked = doc.notes && Object.keys(doc.notes).some(function (k) {
      return doc.notes[k] && doc.notes[k].length;
    });

    var pageNo = (App.view === 'reader' && App.currentId === doc.id ? App.index : (doc.lastPage || 0)) + 1;
    var cover = doc.thumb ? '<img src="' + doc.thumb + '" alt="">' : '<div class="ph"></div>';

    /* 三种产物语义差别太大，必须每行带一行副标题。
       原来那套图标网格全靠名字区分，「带标注 PDF」和「原 PDF」根本看不出差别。 */
    var exports = [{
      key: 'fscore', icon: 'pkg', label: '可编辑文件',
      desc: '原始 PDF + 全部笔记，以后能导入回来继续批注'
    }];
    if (inked) {
      exports.push({
        key: 'inked', icon: 'pdf', label: '带标注 PDF',
        desc: '笔记已烙进页面，任何设备都能看，但不能再擦'
      });
    }
    if (doc.kind === 'pdf' && doc.buffer) {
      exports.push({ key: 'pdf', icon: 'pdf', label: '原 PDF', desc: '原始文件，不含笔记' });
    }

    var sends = [{ key: 'page', icon: 'image', label: '当前页图片', desc: '第 ' + pageNo + ' 页 · PNG' }];
    if (doc.thumb) sends.push({ key: 'cover', icon: 'grid', label: '封面图', desc: 'JPG' });
    sends.push({ key: 'name', icon: 'copy', label: '复制名称', desc: '' });

    function row(o) {
      return '<button class="share-row" type="button" data-share="' + o.key + '">' +
        '<i>' + icon(o.icon) + '</i>' +
        '<div class="sr-main"><b>' + o.label + '</b>' +
        (o.desc ? '<small>' + o.desc + '</small>' : '') + '</div>' +
        '<svg class="chev" viewBox="0 0 24 24" aria-hidden="true"><path d="M9.5 5.5l6.5 6.5-6.5 6.5"/></svg>' +
        '</button>';
    }

    $('#share-sheet').innerHTML =
      '<div class="share-head"><b>分享</b><button id="share-close" type="button" aria-label="关闭">' +
      icon('close') + '</button></div>' +
      '<div class="share-doc">' + cover + '<div class="txt"><b>' + esc(doc.name) + '</b>' +
      '<small>' + doc.pageCount + ' 页 · 第 ' + pageNo + ' 页</small></div></div>' +
      '<div class="share-group-label">导出</div>' +
      '<div class="share-list">' + exports.map(row).join('') + '</div>' +
      '<div class="share-group-label">发送</div>' +
      '<div class="share-list">' + sends.map(row).join('') + '</div>' +
      '<button class="share-cancel" id="share-cancel" type="button">取消</button>';
    $('#share-backdrop').classList.remove('hidden');
    syncVolumeMode();
    App.shareSeq++;

    $('#share-close').addEventListener('click', closeShareSheet);
    $('#share-cancel').addEventListener('click', closeShareSheet);

    $$('#share-sheet [data-share]').forEach(function (btn) {
      btn.addEventListener('click', async function () {
        var key = btn.getAttribute('data-share');
        if (key === 'name') {
          var text = doc.name;
          if (window.ScoreStand && typeof window.ScoreStand.copyText === 'function') {
            try {
              if (window.ScoreStand.copyText(text)) { toast('名称已复制', 1200); closeShareSheet(); return; }
            } catch (e) {}
          }
          try {
            if (navigator.clipboard && navigator.clipboard.writeText) await navigator.clipboard.writeText(text);
            else throw new Error('no clipboard');
            toast('名称已复制', 1200);
          } catch (e) {
            var ta = document.createElement('textarea');
            ta.value = text;
            ta.style.cssText = 'position:fixed;opacity:0';
            document.body.appendChild(ta);
            ta.select();
            try { document.execCommand('copy'); toast('名称已复制', 1200); }
            catch (err) { toast('无法访问剪贴板', 1600); }
            document.body.removeChild(ta);
          }
          closeShareSheet();
          return;
        }
        closeShareSheet();
        loading(true, '正在准备分享…');
        try {
          if (key === 'fscore') {
            await exportFscore(doc);
          } else if (key === 'inked') {
            var out = await exportAnnotatedPdf(doc);
            deliverBase64(bufferToBase64(out.bytes), sanitizeName(doc.name) + '-批注.pdf', 'application/pdf');
          } else if (key === 'pdf') {
            if (doc.buffer.byteLength > 12 * 1024 * 1024) throw new Error('PDF 超过 12MB，请改为分享当前页图片');
            deliverBase64(bufferToBase64(doc.buffer), sanitizeName(doc.name) + '.pdf', 'application/pdf');
          } else if (key === 'cover') {
            deliverDataUrl(doc.thumb, sanitizeName(doc.name) + '-封面.jpg', 'image/jpeg');
          } else {
            var idx = App.view === 'reader' && App.currentId === doc.id ? App.index : (doc.lastPage || 0);
            var dataUrl = await pageImageDataUrl(doc, idx);
            deliverDataUrl(dataUrl, sanitizeName(doc.name) + '-第' + (idx + 1) + '页.png', 'image/png');
          }
        } catch (e) {
          if (e && e.message === '__cancel__') toast('已取消导出', 1500);
          else toast(e && e.message ? e.message : '分享失败', 2400);
        } finally {
          loading(false);
        }
      });
    });
  }

  function closeShareSheet() {
    var bd = $('#share-backdrop');
    var sh = $('#share-sheet');
    if (!bd || bd.classList.contains('hidden')) return;
    var seq = ++App.shareSeq;
    var finish = function () {
      if (seq !== App.shareSeq) return;
      bd.classList.add('hidden');
      sh.innerHTML = '';
      syncVolumeMode();
    };
    if (MOTION_ON && sh.animate) {
      var a = sh.animate([
        { transform: 'translateY(0)', opacity: 1 },
        { transform: 'translateY(110%)', opacity: 1 }
      ], { duration: 220, easing: MOTION_EASE, fill: 'both' });
      var b = bd.animate([{ opacity: 1 }, { opacity: 0 }], { duration: 220, easing: 'ease', fill: 'both' });
      a.onfinish = function () { a.cancel(); b.cancel(); finish(); };
    } else finish();
  }

  /* ---------------- 设置页 ---------------- */

  function storageBytes() {
    var bytes = 0;
    App.docs.forEach(function (d) {
      bytes += (d.thumb ? d.thumb.length * 0.75 : 0);
      if (d.buffer && d.buffer.byteLength) bytes += d.buffer.byteLength;
      if (d.blobs) d.blobs.forEach(function (b) { bytes += b.size || 0; });
    });
    return bytes;
  }

  function renderSettings() {
    $$('#theme-seg button').forEach(function (b) {
      b.classList.toggle('on', b.getAttribute('data-theme') === App.prefs.theme);
    });
    $$('#layout-seg button').forEach(function (b) {
      b.classList.toggle('on', b.getAttribute('data-layout') === App.layout);
    });
    (function () {
      var input = $('#pref-chrome');
      if (!input) return;
      input.checked = !!App.prefs.autoChrome;
      var sw = input.closest('.switch');
      if (sw) sw.classList.toggle('on', input.checked);
    })();
    var av = $('#about-version');
    if (av) av.textContent = App.version || '';
    var sv = $('#sort-value');
    if (sv) sv.textContent = (SORT_LABELS[App.sort] || '最近打开') +
      ((App.sortDir || 'desc') === 'asc' ? ' · 正序' : ' · 逆序');
    var ss = $('#settings-storage');
    if (ss) ss.textContent = bytesText(storageBytes());
    var rpd = $('#reprofile-detail');
    if (rpd) {
      rpd.textContent = profScanning
        ? '正在识别 ' + App.profScan.done + ' / ' + App.profScan.total + ' 本…'
        : '按每本谱第一页的文字重算一遍';
    }
    var sd = $('#storage-detail');
    if (sd) sd.textContent = activeDocs().length + ' 本曲谱 · ' + App.folders.length + ' 个文件夹';
    var winkSwap = $('#pref-wink-swap');
    if (winkSwap) { winkSwap.checked = !!App.prefs.winkSwap; var w2 = winkSwap.closest('.switch'); if (w2) w2.classList.toggle('on', winkSwap.checked); }
    syncTriggerUI();
    pushTurnCfg();
    syncWinkButton();
    if (window.ScoreStand && typeof window.ScoreStand.setWinkSwap === 'function') {
      try { window.ScoreStand.setWinkSwap(!!App.prefs.winkSwap); } catch (e) {}
    }
    var nu = $('#nas-url'), nuser = $('#nas-user'), npass = $('#nas-pass');
    if (nu) nu.value = App.prefs.nasUrl || '';
    if (nuser) nuser.value = App.prefs.nasUser || '';
    if (npass) {
      var saved = '';
      if (App.prefs.nasRemember) {
        try { saved = window.ScoreStand.loadNasPassword() || ''; } catch (e) { saved = ''; }
      }
      npass.value = App.prefs.nasPass || saved || '';
      App.prefs.nasPass = npass.value;
    }
    var nrem = $('#nas-remember');
    if (nrem) {
      nrem.checked = !!App.prefs.nasRemember;
      var nsw = nrem.closest('.switch');
      if (nsw) nsw.classList.toggle('on', nrem.checked);
    }
    var histBtn = $('#nas-url-history');
    var histBox = $('#nas-url-list');
    if (histBtn && histBox) {
      histBtn.addEventListener('click', function (e) {
        e.preventDefault();
        e.stopPropagation();
        if (histBox.classList.contains('hidden')) {
          renderNasHistory();
          histBox.classList.remove('hidden');
        } else {
          histBox.classList.add('hidden');
        }
      });
      histBox.addEventListener('click', function (e) {
        var del = e.target.closest ? e.target.closest('.del') : null;
        var item = e.target.closest ? e.target.closest('.nas-url-item') : null;
        if (!item) return;
        e.preventDefault();
        e.stopPropagation();
        var url = item.getAttribute('data-url') || '';
        if (del) {
          App.prefs.nasRecent = (App.prefs.nasRecent || []).filter(function (x) { return x !== url; });
          savePrefs();
          renderNasHistory();
          return;
        }
        if (!url) return;
        App.prefs.nasUrl = url;
        var nu = $('#nas-url');
        if (nu) nu.value = url;
        savePrefs();
        histBox.classList.add('hidden');
        toast('已填入 ' + url, 1600);
      });
      document.addEventListener('click', function (e) {
        if (!histBox.classList.contains('hidden') &&
            !histBox.contains(e.target) && e.target !== histBtn && !histBtn.contains(e.target)) {
          histBox.classList.add('hidden');
        }
      });
    }

    var asw = $('#pref-auto-sync');
    if (asw) {
      /* 开关的「亮/灭」是靠 .switch.on 这个 class 控制的，光改 checked 不会变色 */
      var autoSw = asw.closest('.switch');
      var paintAutoSw = function () {
        asw.checked = !!App.prefs.autoSync;
        if (autoSw) autoSw.classList.toggle('on', !!App.prefs.autoSync);
      };
      paintAutoSw();
      /* 不用 label 的原生激活：点一下会触发两次 change（先 true 再 false），看起来就是「点不亮」。
         改成自己接管点击，一次点击只切换一次。 */
      var autoRow = asw.closest('label') || asw.closest('.row');
      if (autoRow && !autoRow.__autoBound) {
        autoRow.__autoBound = 1;
        autoRow.addEventListener('click', function (e) {
          e.preventDefault();
          e.stopPropagation();
          App.prefs.autoSync = !App.prefs.autoSync;
          savePrefs();
          paintAutoSw();
          if (App.prefs.autoSync) { toast('已开启自动同步', 1400); scheduleAutoSync(1200); }
          else toast('已关闭自动同步', 1400);
        });
      }
    }
    var noc = $('#pref-online-composer');
    if (noc) {
      noc.checked = !!App.prefs.onlineComposer;
      var osw = noc.closest('.switch');
      if (osw) osw.classList.toggle('on', noc.checked);
    }
  }

  /* 把设置页里那三个框写回偏好。测试连接前先调一次，
     这样用户刚打完字就点测试也能生效，不用先失焦 */
  function readNasInputs() {
    var nu = $('#nas-url'), nuser = $('#nas-user'), npass = $('#nas-pass');
    var changed = false;
    if (nu) { var v = nu.value.trim(); if (v !== App.prefs.nasUrl) { App.prefs.nasUrl = v; changed = true; } }
    if (nuser) { var u = nuser.value.trim(); if (u !== App.prefs.nasUser) { App.prefs.nasUser = u; changed = true; } }
    if (npass) { var p2 = npass.value; if (p2 !== App.prefs.nasPass) { App.prefs.nasPass = p2; changed = true; } }
    if (changed) savePrefs();
    persistNasPassword();
    return changed;
  }

  /* NAS 密码：只在内存里用；要记住时交给原生用 Android Keystore 加密保存 */
  function persistNasPassword() {
    try {
      if (!window.ScoreStand) return;
      if (App.prefs.nasRemember && App.prefs.nasPass) {
        window.ScoreStand.saveNasPassword(App.prefs.nasPass);
      } else if (!App.prefs.nasRemember) {
        window.ScoreStand.clearNasPassword();
      }
    } catch (e) {}
  }

  function openSettingsView() {
    if (App.view === 'settings') return;
    closeDrawer();
    closeContextMenu();
    renderSettings();
    var v = $('#settings-view');
    v.classList.add('active');
    App.prevView = App.view;
    App.view = 'settings';
    try { history.pushState({ settings: true }, '', location.href); } catch (e) {}
    if (MOTION_ON && v.animate) {
      var a = v.animate([
        { opacity: 0, transform: 'translate3d(30px,0,0)' },
        { opacity: 1, transform: 'translate3d(0,0,0)' }
      ], { duration: 340, easing: MOTION_EASE, fill: 'both' });
      a.onfinish = function () { a.cancel(); };
    }
  }

  /* 设置页返回：和联网搜索一样 —— 黑罩从整屏缩回侧边栏那一行，
     「设置」两个字飞回侧边栏，侧边栏打开并保持打开。 */
  function closeSettingsView() {
    if (App.view !== 'settings') return;
    var v = $('#settings-view');
    var done = function () {
      v.classList.remove('active');
      App.view = App.prevView || 'library';
      App.prevView = 'library';
    };
    if (!MOTION_ON) { done(); return; }

    var title = v.querySelector('.settings-bar b');
    var from = textBoxOf(title);
    var entryRow = document.getElementById('btn-settings');
    var toEl = entryRow ? (entryRow.querySelector('span') || entryRow) : null;
    var to = toEl ? textBoxOf(toEl) : null;

    /* 侧边栏打开并保持 */
    try { document.body.classList.add('drawer-open'); } catch (e) {}
    var mask = makePageMask(fullRect());
    done();                              /* 页面先藏到遮罩后面 */

    if (from && to) {
      var cs = window.getComputedStyle(title);
      var clone = document.createElement('div');
      clone.className = 'page-fly-text';
      clone.textContent = (title.textContent || '').trim();
      clone.style.fontSize = cs.fontSize;
      clone.style.fontWeight = cs.fontWeight;
      clone.style.letterSpacing = cs.letterSpacing;
      clone.style.color = isLightTheme() ? '#0a0a0a' : cs.color;
      clone.style.lineHeight = cs.lineHeight;
      clone.style.left = from.left + 'px';
      clone.style.top = from.top + 'px';
      document.body.appendChild(clone);
      var k = to.width / Math.max(1, from.width);
      try {
        clone.animate([
          { transform: 'translate(0px, 0px) scale(1)' },
          { transform: 'translate(' + (to.left - from.left) + 'px,' + (to.top - from.top) + 'px) scale(' + k + ')' }
        ], { duration: 470, easing: PAGE_EASE, fill: 'forwards' });
      } catch (e) {}
      setTimeout(function () { try { if (clone.parentNode) clone.parentNode.removeChild(clone); } catch (e) {} }, 520);
      setTimeout(function () { try { if (clone.parentNode) clone.parentNode.removeChild(clone); } catch (e) {} }, 850);
    }

    var rowRect = entryRow ? rectWithoutAncestorTranslate(entryRow) : null;
    try {
      if (rowRect) {
        mask.animate([{
          left: '0px', top: '0px', width: window.innerWidth + 'px', height: window.innerHeight + 'px', borderRadius: '0px'
        }, {
          left: rowRect.left + 'px', top: rowRect.top + 'px', width: rowRect.width + 'px', height: rowRect.height + 'px', borderRadius: '10px'
        }], { duration: 470, easing: PAGE_EASE, fill: 'forwards' });
      }
    } catch (e) {}
    setTimeout(function () { try { if (mask.parentNode) mask.parentNode.removeChild(mask); } catch (e) {} }, 520);
    setTimeout(function () { try { if (mask.parentNode) mask.parentNode.removeChild(mask); } catch (e) {} }, 850);
  }

  function backFromSettings() {
    if (window.history.state && window.history.state.settings) history.back();
    else closeSettingsView();
  }

  /* ---------------- 设置 / 排序 ---------------- */


  function openSortSheet() {
    /* 正序 / 逆序 放在最上面：先定方向，再选按什么排 */
    var dirItems = [
      { key: 'asc', icon: 'sort', label: '正序', desc2: '早→晚 / A→Z' },
      { key: 'desc', icon: 'sort', label: '逆序', desc2: '晚→早 / Z→A' }
    ].map(function (d) {
      var cur = (App.sortDir || 'desc') === d.key;
      return { icon: d.icon, label: d.label, desc: cur ? '当前' : d.desc2, on: cur,
        action: function () { App.sortDir = d.key; App.prefs.sortDir = d.key; savePrefs(); renderLibrary(); } };
    });
    var sortItems = [
      { key: 'recent', icon: 'recent', label: '最近打开' },
      { key: 'name', icon: 'sort', label: '名称' },
      { key: 'pages', icon: 'pages', label: '页数' },
      { key: 'created', icon: 'clock', label: '导入时间' }
    ].map(function (s) {
      return { icon: s.icon, label: s.label, desc: App.sort === s.key ? '当前' : '', on: App.sort === s.key,
        action: function () { App.sort = s.key; App.prefs.sort = s.key; savePrefs(); renderLibrary(); renderSettings(); } };
    });
    var viewItems = [];
    var items = dirItems.concat(sortItems, viewItems);
    if (App.collection === 'trash' && App.seg === 'scores') {
      items.push({ icon: 'trash', label: '清空回收站', danger: true, action: function () {
        openConfirm({ title: '清空回收站', text: '其中的曲谱会被彻底删除，无法恢复。', confirmLabel: '清空', destructive: true, onConfirm: function () {
          var ids = App.docs.filter(function (d) { return !!d.deletedAt; }).map(function (d) { return d.id; });
          App.docs = App.docs.filter(function (d) { return !d.deletedAt; });
          ids.forEach(function (id) { dbDelete('docs', id).catch(warnPersist); deletePagesOfDoc(id); });
          renderLibrary();
          toast('回收站已清空', 1400);
        } });
      } });
    }
    openSheet('排序', items);
  }

  function openViewSheet() {
    var items = [
      { key: 'grid', icon: 'grid', label: '网格视图', desc: App.layout === 'grid' ? '当前' : '',
        on: App.layout === 'grid',
        action: function () { App.layout = 'grid'; App.prefs.layout = 'grid'; savePrefs(); App.enter = 'fade'; renderLibrary(); renderSettings(); } },
      { key: 'list', icon: 'list', label: '列表视图', desc: App.layout === 'list' ? '当前' : '',
        on: App.layout === 'list',
        action: function () { App.layout = 'list'; App.prefs.layout = 'list'; savePrefs(); App.enter = 'fade'; renderLibrary(); renderSettings(); } }
    ];
    openSheet('视图', items);
  }
  function updateViewIcon() {
    var btn = document.getElementById('btn-view');
    if (!btn) return;
    var name = App.layout === 'list' ? 'list' : 'grid';
    btn.innerHTML = icon(name);
    btn.setAttribute('aria-label', App.layout === 'list' ? '列表视图' : '网格视图');
  }

  function openSettings() {
    openSettingsView();
  }

  /* ---------------- 阅读器：页面渲染 ---------------- */

  async function loadPages(doc) {
    if (doc.kind === 'demo') return makeDemoPages(doc);
    if (doc.kind === 'images') {
      return (doc.blobs || []).map(function (blob, i) {
        var size = (doc.sizes && doc.sizes[i]) || { width: 800, height: 1130 };
        return { kind: 'image', url: URL.createObjectURL(blob), width: size.width, height: size.height };
      });
    }
    if (doc.kind === 'pdf') {
      var pdf;
      if (App.pdfDoc && App.pdfDoc.id === doc.id) pdf = App.pdfDoc.doc;
      else {
        pdf = await pdfLib.getDocument({ data: doc.buffer.slice(0) }).promise;
        App.pdfDoc = { id: doc.id, doc: pdf };
      }
      /* 以前这里会把每一页都 getPage 一遍才肯打开阅读器：
         一本 200 页的谱子光量尺寸就要几百毫秒，表现就是「点开卡死」。
         现在只量第一页，其余按同样尺寸先摆好（绝大多数谱子开本一致），
         真正翻到那一页时再校正 —— 打开耗时和页数无关。 */
      var sizes = doc.pageSizes || [];
      var pages = [];
      var baseW = (sizes[0] && sizes[0][0]) || 595;
      var baseH = (sizes[0] && sizes[0][1]) || 842;
      if (!sizes.length) {
        var first = await pdf.getPage(1);
        var fvp = first.getViewport({ scale: 1 });
        baseW = fvp.width; baseH = fvp.height;
        doc.pageSizes = [[Math.round(baseW), Math.round(baseH)]];
      }
      /* doc.pages 是我们自己的页面序列（可以夹着插入的空白页），
         存成 [{t:'p',n:1}, {t:'b'}, {t:'p',n:2}]。
         没有这个字段的老书按 PDF 的 1..N 原样排，用户看不到迁移过程。 */
      var seq = (Array.isArray(doc.pages) && doc.pages.length) ? doc.pages : null;
      if (seq) {
        for (var k = 0; k < seq.length; k++) {
          var it = seq[k] || {};
          if (it.t === 'b') {
            // 空白页不是 PDF 页，但尺寸跟书保持一致，打印出来才对得上
            pages.push({ kind: 'blank', slot: k, width: baseW, height: baseH });
          } else {
            var pn = clamp(it.n || 1, 1, pdf.numPages);
            var ps = sizes[pn - 1];
            pages.push({
              kind: 'pdf', pageNo: pn, slot: k,
              width: (ps && ps[0]) || baseW,
              height: (ps && ps[1]) || baseH,
              sized: !!(ps && ps[0])
            });
          }
        }
        return pages;
      }
      for (var i = 1; i <= pdf.numPages; i++) {
        var s = sizes[i - 1];
        pages.push({
          kind: 'pdf', pageNo: i, slot: i - 1,
          width: (s && s[0]) || baseW,
          height: (s && s[1]) || baseH,
          sized: !!(s && s[0])
        });
      }
      return pages;
    }
    return [];
  }

  /* ---------------- 页面编辑：删除 / 加入新页面 / 调整页序 ----------------
     插一页会让后面所有页的「第几页」都变，所以笔记、lastPage、书签必须
     跟着一起偏移。漏一个就会出现「插一页之后笔记全串位」——而且看起来
     很像用户自己记错了，很难查。 */

  function pageSeqOf(doc) {
    if (Array.isArray(doc.pages) && doc.pages.length) return doc.pages.slice();
    var out = [];
    var n = Math.max(1, doc.pageCount || 1);
    for (var i = 1; i <= n; i++) out.push({ t: 'p', n: i });
    return out;
  }

  /* 笔记按「显示页序」存：插一页之后 >= at 的全部 +1 */
  function remapNotesOnInsert(doc, at) {
    var src = doc.notes || {};
    var out = {};
    Object.keys(src).forEach(function (k) {
      var i = Number(k);
      if (!isFinite(i)) return;
      out[String(i >= at ? i + 1 : i)] = src[k];
    });
    doc.notes = out;
    if (App.currentId === doc.id) { App.notes = out; App.noteUndo = []; }
    if (typeof doc.lastPage === 'number' && doc.lastPage >= at) doc.lastPage += 1;
    if (Array.isArray(doc.bookmarks)) {
      doc.bookmarks = doc.bookmarks.map(function (b) {
        if (!b || typeof b.i !== 'number' || b.i < at) return b;
        return { i: b.i + 1, label: b.label, at: b.at };
      });
    }
  }

  /* 删第 index 页：那一页的笔记丢掉，后面的整体 -1 */
  function remapNotesOnRemove(doc, index) {
    var src = doc.notes || {};
    var out = {};
    Object.keys(src).forEach(function (k) {
      var i = Number(k);
      if (!isFinite(i) || i === index) return;
      out[String(i > index ? i - 1 : i)] = src[k];
    });
    doc.notes = out;
    if (App.currentId === doc.id) { App.notes = out; App.noteUndo = []; }
    if (typeof doc.lastPage === 'number') {
      if (doc.lastPage > index) doc.lastPage -= 1;
      else if (doc.lastPage === index) doc.lastPage = Math.max(0, index - 1);
    }
    if (Array.isArray(doc.bookmarks)) {
      doc.bookmarks = doc.bookmarks.map(function (b) {
        if (!b || typeof b.i !== 'number') return b;
        if (b.i === index) return null;
        return b.i > index ? { i: b.i - 1, label: b.label, at: b.at } : b;
      }).filter(Boolean);
    }
  }

  /* afterIndex = -1 表示插到最前面。返回新页的下标 */
  async function insertBlank(doc, afterIndex) {
    var before = snapshotDocState(doc);
    var seq = pageSeqOf(doc);
    var at = clamp(afterIndex + 1, 0, seq.length);
    seq.splice(at, 0, { t: 'b' });
    doc.pages = seq;
    remapNotesOnInsert(doc, at);
    doc.updatedAt = Date.now();
    await persistDoc(doc);
    var after = snapshotDocState(doc);
    pushAction('加入新页面',
      function () { return restoreDocState(doc, before); },
      function () { return restoreDocState(doc, after); });
    return at;
  }

  async function removeBlank(doc, index) {
    var seq = pageSeqOf(doc);
    if (!seq[index] || seq[index].t !== 'b') return false;
    seq.splice(index, 1);
    // 全删光了就退回「没有自定义序列」，免得存一个空数组
    doc.pages = seq.length ? seq : null;
    remapNotesOnRemove(doc, index);
    doc.updatedAt = Date.now();
    await persistDoc(doc);
    return true;
  }

  /* ---- 插入模式的界面 ---- */

  function syncReaderMeta() {
    var meta = $('#reader-meta');
    if (meta) meta.textContent = App.pages.length + ' 页';
  }

  /* ---- 页面总览里的长按菜单：删除 / 加入新页面 ----
     旧的「插入模式」（每张卡挂一个 ＋、长按空白页才冒 ×、只能删空白页）已经去掉。
     现在：长按任意一页 → 弹出两项菜单；按住继续滑动 → 直接拖动排序。 */

  function closeThumbMenu() {
    var m = document.getElementById('thumb-menu');
    if (m) m.parentNode.removeChild(m);
    $$('#thumb-list .thumb-item').forEach(function (b) { b.classList.remove('lifted'); });
  }

  function openThumbMenu(index, anchorEl) {
    if (thumbSelect.on) return;
    closeThumbMenu();
    if (anchorEl) anchorEl.classList.add('lifted');
    var panel = document.getElementById('page-overview') || document.body;
    var menu = document.createElement('div');
    menu.id = 'thumb-menu';
    menu.className = 'thumb-menu';
    menu.innerHTML = '<button type="button" data-act="del">删除</button>' +
      '<button type="button" data-act="add">加入新页面</button>';
    panel.appendChild(menu);

    var pr = panel.getBoundingClientRect();
    var r = anchorEl ? anchorEl.getBoundingClientRect()
      : { left: pr.left + 20, top: pr.top + 100, width: 96, height: 130, bottom: pr.top + 230 };
    var mw = menu.offsetWidth || 132;
    var mh = menu.offsetHeight || 84;
    var left = clamp(r.left - pr.left + r.width / 2 - mw / 2, 8, Math.max(8, pr.width - mw - 8));
    var top = r.bottom - pr.top + 8;
    if (top + mh > pr.height - 8) top = Math.max(8, r.top - pr.top - mh - 8);
    menu.style.left = left + 'px';
    menu.style.top = top + 'px';

    menu.addEventListener('click', function (e) {
      var b = e.target && e.target.closest ? e.target.closest('[data-act]') : null;
      if (!b) return;
      e.preventDefault();
      e.stopPropagation();
      var act = b.getAttribute('data-act');
      closeThumbMenu();
      if (act === 'del') onThumbDelete(index);
      else onThumbInsert(index);
    });
  }

  /* 任意页都能删（旧版只能删空白页），至少留一页 */
  async function removePageAt(doc, index) {
    var seq = pageSeqOf(doc);
    if (!seq[index]) return false;
    if (seq.length <= 1) { toast('至少留一页', 1200); return false; }
    var before = snapshotDocState(doc);
    seq.splice(index, 1);
    doc.pages = seq;
    remapNotesOnRemove(doc, index);
    doc.updatedAt = Date.now();
    await persistDoc(doc);
    var after = snapshotDocState(doc);
    pushAction('删除页面',
      function () { return restoreDocState(doc, before); },
      function () { return restoreDocState(doc, after); });
    return true;
  }

  function remapIndexOnMove(i, from, to) {
    if (i === from) return to;
    if (from < to && i > from && i <= to) return i - 1;
    if (from > to && i >= to && i < from) return i + 1;
    return i;
  }

  /* 页序调整：笔记 / 书签 / 上次读到第几页都跟着那一页一起搬 */
  function remapNotesOnMove(doc, from, to) {
    var src = doc.notes || {};
    var out = {};
    Object.keys(src).forEach(function (k) {
      var i = Number(k);
      if (!isFinite(i)) return;
      out[String(remapIndexOnMove(i, from, to))] = src[k];
    });
    doc.notes = out;
    if (App.currentId === doc.id) { App.notes = out; App.noteUndo = []; }
    if (typeof doc.lastPage === 'number') doc.lastPage = remapIndexOnMove(doc.lastPage, from, to);
    if (Array.isArray(doc.bookmarks)) {
      doc.bookmarks = doc.bookmarks.map(function (b) {
        if (!b || typeof b.i !== 'number') return b;
        return { i: remapIndexOnMove(b.i, from, to), label: b.label, at: b.at };
      });
    }
  }

  async function movePage(doc, from, to) {
    var seq = pageSeqOf(doc);
    if (from === to || !seq[from] || to < 0 || to >= seq.length) return false;
    var before = snapshotDocState(doc);
    var item = seq.splice(from, 1)[0];
    seq.splice(to, 0, item);
    doc.pages = seq;
    remapNotesOnMove(doc, from, to);
    doc.updatedAt = Date.now();
    await persistDoc(doc);
    var after = snapshotDocState(doc);
    pushAction('调整页序',
      function () { return restoreDocState(doc, before); },
      function () { return restoreDocState(doc, after); });
    return true;
  }

  /* ---------------- 撤销 / 重做 ----------------
     一条统一的操作栈：页面增删、调整页序、落笔，都往这里压一条。
     每条自带「怎么撤回」「怎么重做」两个闭包，状态用快照保存，
     所以不用为每种操作单独写反向逻辑。 */
  var undoLog = [], redoLog = [], UNDO_MAX = 40, undoBusy = false;

  function snapshotDocState(doc) {
    return {
      pages: doc.pages ? JSON.parse(JSON.stringify(doc.pages)) : null,
      notes: doc.notes ? JSON.parse(JSON.stringify(doc.notes)) : {},
      bookmarks: doc.bookmarks ? JSON.parse(JSON.stringify(doc.bookmarks)) : [],
      lastPage: doc.lastPage,
      pageCount: doc.pageCount,
      index: App.index
    };
  }

  async function restoreDocState(doc, s0) {
    doc.pages = s0.pages;
    doc.notes = s0.notes || {};
    doc.bookmarks = s0.bookmarks || [];
    doc.lastPage = s0.lastPage;
    if (s0.pageCount != null) doc.pageCount = s0.pageCount;
    doc.updatedAt = Date.now();
    await persistDoc(doc);
    if (App.currentId !== doc.id) return;
    App.notes = doc.notes || {};
    App.noteUndo = [];
    App.pages = await loadPages(doc);
    App.index = clamp(s0.index == null ? App.index : s0.index, 0, Math.max(0, App.pages.length - 1));
    App.zoom = 1; App.panX = 0; App.panY = 0;
    syncReaderMeta();
    renderReader(null);
    highlightThumb();
    renderThumbList();
    scheduleSave();
  }

  function pushAction(label, doUndo, doRedo) {
    undoLog.push({ label: label, undo: doUndo, redo: doRedo });
    if (undoLog.length > UNDO_MAX) undoLog.shift();
    redoLog.length = 0;
    syncUndoButtons();
  }

  function syncUndoButtons() {
    var u = $('#btn-undo'), r = $('#btn-redo');
    if (u) u.disabled = !undoLog.length;
    if (r) r.disabled = !redoLog.length;
  }

  async function doUndo() {
    if (undoBusy || !undoLog.length) return;
    undoBusy = true;
    try {
      var a = undoLog.pop();
      await a.undo();
      redoLog.push(a);
      syncUndoButtons();
      toast('已撤销：' + a.label, 900);
    } catch (e) {
      toast('撤销失败：' + (e && e.message ? e.message : '未知错误'), 2200);
    } finally { undoBusy = false; syncUndoButtons(); }
  }

  async function doRedo() {
    if (undoBusy || !redoLog.length) return;
    undoBusy = true;
    try {
      var a = redoLog.pop();
      await a.redo();
      undoLog.push(a);
      syncUndoButtons();
      toast('已重做：' + a.label, 900);
    } catch (e) {
      toast('重做失败：' + (e && e.message ? e.message : '未知错误'), 2200);
    } finally { undoBusy = false; syncUndoButtons(); }
  }

  /* 笔迹的撤销/重做：整页笔迹数组换掉再重画 */
  function applyNoteStrokes(page, strokes) {
    var arr = JSON.parse(JSON.stringify(strokes || []));
    var doc = findDoc(App.currentId);
    if (doc) {
      doc.notes = doc.notes || {};
      if (arr.length) doc.notes[String(page)] = arr; else delete doc.notes[String(page)];
      doc.updatedAt = Date.now();
      persistDoc(doc);
    }
    App.notes[String(page)] = arr;
    App.noteUndo = [];
    var layer = noteLayerForPage(page);
    if (layer) renderNoteLayer(layer, page);
    updateNoteButtons();
    scheduleNoteSave();
    return Promise.resolve();
  }

  async function onThumbInsert(afterIndex) {
    var doc = findDoc(App.currentId);
    if (!doc || App.overviewBusy) return;
    App.overviewBusy = true;
    try {
      var before = App.index;
      var at = await insertBlank(doc, afterIndex);
      App.pages = await loadPages(doc);
      App.index = clamp(at <= before ? before + 1 : before, 0, Math.max(0, App.pages.length - 1));
      syncReaderMeta();
      renderReader(null);
      renderThumbList();
      highlightThumb();
      var el = $('#thumb-list [data-thumb="' + at + '"]');
      if (el && el.scrollIntoView) el.scrollIntoView({ block: 'center' });
      toast('已加入新页面', 1100);
    } catch (e) {
      toast('加入失败：' + (e && e.message ? e.message : '未知错误'), 2400);
    } finally {
      App.overviewBusy = false;
    }
  }

  async function onThumbDelete(index) {
    var doc = findDoc(App.currentId);
    if (!doc || App.overviewBusy) return;
    App.overviewBusy = true;
    try {
      var before = App.index;
      var ok = await removePageAt(doc, index);
      if (!ok) return;
      App.pages = await loadPages(doc);
      App.index = clamp(index < before ? before - 1 : before, 0, Math.max(0, App.pages.length - 1));
      syncReaderMeta();
      renderReader(null);
      renderThumbList();
      highlightThumb();
      toast('已删除这一页', 1100);
    } catch (e) {
      toast('删除失败：' + (e && e.message ? e.message : '未知错误'), 2400);
    } finally {
      App.overviewBusy = false;
    }
  }

  /* ---- 长按 → 菜单；长按后滑动 → 排序 ---- */
  var thumbPress = null;
  var thumbDragBound = false;

  function thumbHitTest(x, y, self) {
    var els = $$('#thumb-list .thumb-item');
    for (var i = 0; i < els.length; i++) {
      if (els[i] === self) continue;
      var r = els[i].getBoundingClientRect();
      if (x >= r.left && x <= r.right && y >= r.top && y <= r.bottom) return els[i];
    }
    return null;
  }

  function endThumbPress(st) {
    try { if (st.el.releasePointerCapture && st.pid != null) st.el.releasePointerCapture(st.pid); } catch (e) {}
    if (st.onMove) st.el.removeEventListener('pointermove', st.onMove);
    if (st.onUp) {
      st.el.removeEventListener('pointerup', st.onUp);
      st.el.removeEventListener('pointercancel', st.onUp);
    }
  }

  function onThumbMove(e, st) {
    if (!st || thumbPress !== st) return;
    var dx = e.clientX - st.x0, dy = e.clientY - st.y0;
    if (!st.armed) {
      if (Math.abs(dx) > 10 || Math.abs(dy) > 10) {
        clearTimeout(st.timer);
        thumbPress = null;
        endThumbPress(st);
      }
      return;
    }
    if (!st.dragging && (Math.abs(dx) > 8 || Math.abs(dy) > 8)) {
      st.dragging = true;
      closeThumbMenu();
      st.el.classList.add('dragging');
      var list = document.getElementById('thumb-list');
      if (list) list.classList.add('sorting');
    }
    if (!st.dragging) return;
    if (e.cancelable && e.preventDefault) e.preventDefault();
    var hit = thumbHitTest(e.clientX, e.clientY, st.el);
    var box = document.getElementById('thumb-list');
    if (hit && box) {
      var rect = hit.getBoundingClientRect();
      var after = e.clientY > rect.top + rect.height / 2;
      box.insertBefore(st.el, after ? hit.nextSibling : hit);
    }
  }

  function onThumbUp(e, st) {
    if (!st || thumbPress !== st) return;
    clearTimeout(st.timer);
    thumbPress = null;
    endThumbPress(st);
    st.el.classList.remove('dragging');
    var list = document.getElementById('thumb-list');
    if (list) list.classList.remove('sorting');
    /* 只是长按没动：菜单留着等用户点 */
    if (!st.dragging) return;
    var els = list ? Array.prototype.slice.call(list.querySelectorAll('.thumb-item')) : [];
    var to = els.indexOf(st.el);
    if (to >= 0 && to !== st.index) commitThumbMove(st.index, to);
    else renderThumbList();
  }

  /* 按下时只给**这一张卡**挂 move/up，抬手就摘掉。
     绝不能往 document 挂非 passive 的 pointermove：那会让浏览器每次手势移动
     都等一次 JS 回调才敢滚动，页码滑条和翻页手势会一起变钝。 */
  function bindThumbPress() {
    $$('#thumb-list .thumb-item').forEach(function (el) {
      el.addEventListener('pointerdown', function (e) {
        if (e.button != null && e.button !== 0) return;
        closeThumbMenu();
        var idx = Number(el.getAttribute('data-thumb'));
        if (!(idx >= 0)) return;
        var st = thumbPress = {
          el: el, index: idx, x0: e.clientX, y0: e.clientY,
          pid: e.pointerId, armed: false, dragging: false, timer: null
        };
        st.timer = setTimeout(function () {
          if (thumbPress !== st) return;
          st.armed = true;
          App.longPressAt = Date.now();
          openThumbMenu(st.index, st.el);
        }, 420);
        try { el.setPointerCapture(e.pointerId); } catch (err) {}
        st.onMove = function (ev) { onThumbMove(ev, st); };
        st.onUp = function (ev) { onThumbUp(ev, st); };
        el.addEventListener('pointermove', st.onMove, { passive: false });
        el.addEventListener('pointerup', st.onUp);
        el.addEventListener('pointercancel', st.onUp);
      });
    });
  }

  function indicesForSpread() { return indicesAt(App.index); }

  function pageInfoText() {
    var n = App.pages.length;
    if (!n) return '0 / 0';
    if (isLandscape()) {
      var idxs = indicesForSpread();
      var last = Math.min(idxs[1], n - 1);
      return (idxs[0] + 1) + '–' + (last + 1) + ' / ' + n;
    }
    return (App.index + 1) + ' / ' + n;
  }

  function updatePageInfo() {
    var text = pageInfoText();
    $('#page-info').textContent = text;
    paintBadge();
    syncBookmarkUI();
  }

  /* ---------------- 页码胶囊：拖动快速跳页 ----------------
     照 Noten 的做法：平时胶囊里只有一个「当前页」，按住左右拖的时候展开成一条轨道，
     白点跟手、填色表示进度，松手就落在那一页。轻点（没拖动）还是输入页码。 */
  var scrubState = null;

  function paintBadge() {
    var box = $('#page-badge');
    if (!box) return;
    var n = Math.max(1, App.pages.length);
    var cur = clamp(App.index + 1, 1, n);
    var curEl = $('#pb-cur'), totalEl = $('#pb-total');
    if (curEl) curEl.textContent = String(cur);
    if (totalEl) totalEl.textContent = '/ ' + n;
    if (box.classList.contains('scrub')) {
      var pct = n > 1 ? (cur - 1) / (n - 1) : 0;
      var fill = box.querySelector('.pb-fill');
      var knob = box.querySelector('.pb-knob');
      if (fill) fill.style.width = (pct * 100).toFixed(1) + '%';
      if (knob) knob.style.left = (pct * 100).toFixed(1) + '%';
    }
  }

  function openPagePrompt() {
    if (App.pages.length < 2) return;
    openPrompt({
      title: '跳到第几页',
      text: '共 ' + App.pages.length + ' 页',
      value: String(App.index + 1),
      onConfirm: function (val) {
        var n = parseInt(String(val).replace(/[^0-9]/g, ''), 10);
        if (!n) return;
        gotoPage(n);
      }
    });
  }

  /* ---------------- 胶片模式 ----------------
     照 Notein：按住页码左右拖，整本书变成一条横排缩略页。
     拖动只改 track 的 transform，主线程一行像素都不画；
     松手落到正中那一页。页图走低清缓存（可能来自磁盘），所以一进来就有东西看。 */
  var stripState = null;
  var dragState = null;

  function stripGeom() {
    var stage = $('#stage');
    var vw = stage ? stage.clientWidth : window.innerWidth;
    var vh = stage ? stage.clientHeight : window.innerHeight;
    var page = App.pages[App.index];
    var ratio = (page && page.width && page.height) ? page.width / page.height : 0.72;
    /* 一屏约 3.5 页：够扫读、又不至于小到看不清是第几页（视频里那台机器更宽，放了 6 页） */
    /* 基准还是一屏 5.2 页；**只有屏幕本身偏窄时**才按比例放大每块，
       让手机上也能看清谱面。高度系数保持 0.52 不动 ——
       抬高度会让每块多出成倍像素，拖动时合成变重、直接卡顿。 */
    /* 目标是"快速滑动时也能大致看清这一页是什么"，所以块尽量大；
       上限交给屏幕：窄屏一屏约 2.9 页，宽屏约 4 页，高度最多占屏幕 58%。 */
    var perScreen = vw < 430 ? 2.5 : (vw < 640 ? 3.2 : 4.0);
    var itemW = Math.max(72, Math.round(vw / perScreen));
    var itemH = Math.round(Math.min(vh * 0.58, itemW / ratio));
    return { vw: vw, vh: vh, itemH: itemH, ratio: ratio, itemW: Math.round(itemH * ratio), gap: 10 };
  }

  /* 轨道布局只量一次：拖动时每帧读 offsetWidth 会强制同步布局，这是卡顿的根因 */
  function stripLayoutData() {
    if (stripState && stripState.offsets) return stripState.offsets;
    var out = [], x = 0, gap = stripState ? stripState.gap : 10;
    var track = $('#strip-track');
    if (!track) return out;
    for (var i = 0; i < track.children.length; i++) {
      var el = track.children[i];
      var w = el.offsetWidth;
      out.push({ x: x, w: w, center: x + w / 2 });
      x += w + gap;
    }
    if (stripState) stripState.offsets = out;
    return out;
  }

  function layoutStrip() {
    var track = $('#strip-track');
    if (!track || !stripState) return;
    var data = stripLayoutData();
    if (!data.length) return;
    var i = clamp(stripState.baseIdx, 0, data.length - 1);
    /* 方向按「滚动条」来：手指往右 = 页码变大 = 往后翻，
       带子则朝反方向滚（跟手指相反），这样数字和手指同向、内容仍是清晰的次序 */
    var off = stripState.vw / 2 - data[i].center - stripState.dx * stripState.gain;
    var offMax = stripState.vw / 2 - data[0].center;                    // 第 1 页居中
    var offMin = stripState.vw / 2 - data[data.length - 1].center;      // 最后一页居中
    if (off > offMax) off = offMax;
    if (off < offMin) off = offMin;
    var tf = 'translate3d(' + off.toFixed(1) + 'px,0,0)';
    if (stripState.lastTf !== tf) { track.style.transform = tf; stripState.lastTf = tf; }
    stripState.offset = off;
  }

  function stripTargetByDx() {
    if (!stripState) return App.index;
    var data = stripLayoutData();
    if (!data.length) return App.index;
    var centerInTrack = stripState.vw / 2 - stripState.offset;
    var best = 0, bestD = Infinity;
    for (var i = 0; i < data.length; i++) {
      var d = Math.abs(data[i].center - centerInTrack);
      if (d < bestD) { bestD = d; best = i; }
    }
    return best;
  }

  var stripFillTimer = 0;
  function scheduleFillStrip(delay) {
    clearTimeout(stripFillTimer);
    stripFillTimer = setTimeout(function () { try { fillStrip(); } catch (e) {} }, delay == null ? 80 : delay);
  }

  function fillStrip() {
    if (!stripState) return;
    var t = stripState.target, n = App.pages.length;
    for (var i = Math.max(0, t - 12); i <= Math.min(n - 1, t + 12); i++) {
      (function (idx) {
        var el = document.querySelector('#strip-track .strip-item[data-strip="' + idx + '"]');
        if (!el || el.__filled) return;
        el.__filled = 1;
        var img = el.querySelector('img');
        ensureLow(App.pages[idx]).then(function (low) {
          if (low && img && stripState) img.src = low.url;
        });
      })(i);
    }
  }

  /* 只改上一个/当前这一个：164 页的书每次拖动都遍历一遍 DOM 太浪费 */
  var stripOnEl = null;
  function markStripOn(idx) {
    var next = document.querySelector('#strip-track .strip-item[data-strip="' + idx + '"]');
    if (stripOnEl === next) return;
    if (stripOnEl) stripOnEl.classList.remove('on');
    if (next) next.classList.add('on');
    stripOnEl = next;
  }

  function paintStripLabel(idx) {
    var box = $('#page-badge');
    if (!box) return;
    var n = Math.max(1, App.pages.length);
    var curEl = $('#pb-cur'), totalEl = $('#pb-total');
    var curTxt = String(idx + 1), totalTxt = '/ ' + n;
    if (curEl && curEl.textContent !== curTxt) curEl.textContent = curTxt;
    if (totalEl && totalEl.textContent !== totalTxt) totalEl.textContent = totalTxt;
    var pct = n > 1 ? idx / (n - 1) : 0;
    var fill = box.querySelector('.pb-fill'), knob = box.querySelector('.pb-knob');
    if (fill) fill.style.width = (pct * 100).toFixed(1) + '%';
    if (knob) knob.style.left = (pct * 100).toFixed(1) + '%';
  }

  /* 拖动时白点严格跟手：直接按指针在胶囊里的百分比画，不经过页码取整 */
  function paintScrub(pct) {
    var box = $('#page-badge');
    if (!box) return;
    var v = clamp(pct, 0, 1);
    var fill = box.querySelector('.pb-fill'), knob = box.querySelector('.pb-knob');
    if (fill) fill.style.width = (v * 100).toFixed(2) + '%';
    if (knob) knob.style.left = (v * 100).toFixed(2) + '%';
  }

  function openStrip() {
    if (App.view !== 'reader' || App.pages.length < 2) return;
    var track = $('#strip-track'), box = $('#page-strip');
    if (!track || !box) return;
    var g = stripGeom();
    /* 布局数据边建边算，省掉开滑条时对 100+ 个块逐个读 offsetWidth（会强制同步布局，开头一顿卡） */
    var xs = [], x = 0;
    track.innerHTML = App.pages.map(function (p, i) {
      var ratio = (p.width && p.height) ? p.width / p.height : g.ratio;
      var h = g.itemH, w = Math.round(h * ratio);
      xs.push({ x: x, w: w, center: x + w / 2 });
      x += w + g.gap;
      return '<div class="strip-item" data-strip="' + i + '" style="width:' + w + 'px;height:' + h + 'px">' +
        '<img alt="" draggable="false">' +
        '<span class="strip-num">' + (i + 1) + '</span></div>';
    }).join('');
    /* 1:1 跟手：手指移多少，带子就移多少，不做任何加速 —— 
       加速会让「手在动、带子按倍率冲」，跟手感直接断掉 */
    stripOnEl = null;
    stripState = { baseIdx: App.index, target: App.index, dx: 0, vw: g.vw, offset: 0, gap: g.gap, gain: 1, offsets: xs };
    box.classList.add('show');
    box.setAttribute('aria-hidden', 'false');
    layoutStrip();
    fillStrip();
    markStripOn(App.index);
    paintStripLabel(App.index);
    var badge = $('#page-badge');
    if (badge) badge.classList.add('scrub');
  }

  /* 上方只显示：按胶囊给出的位置，把带子直接居中到那一页（不做跟手位移） */
  function stripShowPage(idx) {
    if (!stripState) return;
    var n = App.pages.length;
    var i = clamp(idx, 0, n - 1);
    if (i !== stripState.target) {
      stripState.target = i;
      scheduleFillStrip();
      markStripOn(i);
    }
    stripState.baseIdx = i;
    stripState.dx = 0;
    layoutStrip();
    paintStripLabel(i);
  }

  /* 手指在胶囊那条轨道上的位置 → 页码（绝对映射：整条轨道 = 整本书） */
  function stripShowByPct(pct) {
    var n = App.pages.length;
    if (!n) return;
    stripShowPage(Math.round(clamp(pct, 0, 1) * (n - 1)));
  }

  function closeStrip(jump) {
    var box = $('#page-strip'), track = $('#strip-track');
    var target = stripState ? stripState.target : App.index;
    stripState = null;
    if (box) { box.classList.remove('show'); box.setAttribute('aria-hidden', 'true'); }
    var badge = $('#page-badge');
    if (badge) badge.classList.remove('scrub');
    if (jump && target !== App.index) gotoPage(target + 1);
    paintBadge();
    setTimeout(function () { if (track && !stripState) track.innerHTML = ''; }, 220);
  }

  function bindPageBadge() {
    var box = $('#page-badge');
    if (!box) return;
    box.addEventListener('pointerdown', function (ev) {
      if (App.pages.length < 2 || App.zoom > 1.01) return;
      ev.preventDefault();
      ev.stopPropagation();
      dragState = { id: ev.pointerId, x0: ev.clientX, opened: false, startIdx: App.index, trackW: 240, startPct: 0 };
      try { box.setPointerCapture(ev.pointerId); } catch (e) {}
    });
    box.addEventListener('pointermove', function (ev) {
      if (!dragState || ev.pointerId !== dragState.id) return;
      ev.stopPropagation();
      var dx = ev.clientX - dragState.x0;
      if (!dragState.opened && Math.abs(dx) > 8) {
        dragState.opened = true;
        openStrip();
        try { dragState.rect = box.getBoundingClientRect(); } catch (e) { dragState.rect = null; }
        dragState.trackW = Math.max(180, Math.min(window.innerWidth - 48, 460));
        dragState.startPct = (App.pages.length > 1) ? dragState.startIdx / (App.pages.length - 1) : 0;
      }
      if (!dragState.opened) return;
      dragState.clientX = ev.clientX;
      /* 一帧只算一次：拖动事件比帧还密，逐条处理反而更卡 */
      if (dragState.raf) return;
      dragState.raf = requestAnimationFrame(function () {
        if (!dragState) return;
        dragState.raf = 0;
        var pct;
        /* 胶囊在拖动开始时有一个「变宽」动画，缓存的旧 rect 会又窄又偏，
           导致手指只动一点点、白点/页码却冲出去很多。这里每帧取最新位置。 */
        var rect = null;
        try { rect = box.getBoundingClientRect(); } catch (err) { rect = null; }
        if (rect && rect.width > 20) {
          /* 胶囊整条 = 整本书：指针在哪，白点就在哪（左右各让出半个白点） */
          var pad = 9;
          pct = (dragState.clientX - rect.left - pad) / Math.max(1, rect.width - pad * 2);
        } else {
          pct = dragState.startPct + (dragState.clientX - dragState.x0) / dragState.trackW;
        }
        pct = clamp(pct, 0, 1);
        /* 手指明显慢下来了就先补几张图，不用等完全停手 */
        var now = (window.performance && performance.now) ? performance.now() : Date.now();
        var px = Math.abs((dragState.clientX || 0) - (dragState.lastX || dragState.clientX || 0));
        var dt = Math.max(1, now - (dragState.lastT || now));
        var speed = px / dt;   // px / ms
        dragState.lastX = dragState.clientX;
        dragState.lastT = now;
        if (speed > 0 && speed < 0.12) scheduleFillStrip(60);
        /* 上面那条带子：按页取整显示；白点：连续跟手 */
        stripShowByPct(pct);
        paintScrub(pct);
      });
    });
    function end(ev) {
      if (!dragState || (ev && ev.pointerId !== dragState.id)) return;
      if (ev && ev.stopPropagation) ev.stopPropagation();
      var opened = dragState.opened;
      if (dragState.raf) { try { cancelAnimationFrame(dragState.raf); } catch (e) {} }
      dragState = null;
      try { box.releasePointerCapture(ev.pointerId); } catch (e) {}
      if (opened) closeStrip(true);
      else if (App.pages.length > 1) openPagePrompt();
    }
    box.addEventListener('pointerup', end);
    window.addEventListener('resize', function () {
      if (!stripState) return;
      stripState.offsets = null;
      var g = stripGeom();
      stripState.vw = g.vw;
      layoutStrip();
    });
    box.addEventListener('pointercancel', function (ev) {
      if (!dragState) return;
      dragState = null;
      if (stripState) closeStrip(false);
      box.classList.remove('scrub');
    });
  }

  function gotoPage(num) {
    var n = App.pages.length;
    if (!n) return;
    var idx = clamp(Math.round(num) - 1, 0, n - 1);
    if (idx === App.index) { updatePageInfo(); return; }
    App.index = idx;
    App.zoom = 1; App.panX = 0; App.panY = 0;
    renderReader(null);
    highlightThumb();
    scheduleSave();
    updatePageInfo();
  }

  /* 缩放作用于整张跨页（#spread），不是每一页各缩各的：
     两页在视觉上是同一张纸，缩放时中心固定在接缝中点，永远不会分开 */
  function clampPan() {
    var el = spreadEl || $('#spread');
    if (!el) return;
    var maxX = Math.max(0, el.offsetWidth * (App.zoom - 1) / 2);
    var maxY = Math.max(0, el.offsetHeight * (App.zoom - 1) / 2);
    App.panX = clamp(App.panX, -maxX, maxX);
    App.panY = clamp(App.panY, -maxY, maxY);
  }

  function spreadTransform(dx) {
    var x = App.panX + (dx || 0);
    // translate3d 强制走合成层：缩放过程中不再带着整棵子树重新参与布局
    return 'translate3d(' + x.toFixed(2) + 'px,' + App.panY.toFixed(2) + 'px,0) scale(' + App.zoom.toFixed(4) + ')';
  }

  /* 缩放读数：夹在 − 和 + 中间，双指捏合时这个函数每帧都在跑，
     所以只在数字真的变了才写一次 textContent —— 每帧改 DOM 是白送的主线程开销 */
  function applyTransform() {
    var el = spreadEl || $('#spread');
    if (el) el.style.transform = spreadTransform(0);
    var out = $('#zoom-value');
    if (out) {
      var txt = Math.round(App.zoom * 100) + '%';
      if (out.textContent !== txt) out.textContent = txt;
    }
    var reset = $('#btn-zoom-reset');
    if (reset) {
      var atOne = Math.abs(App.zoom - 1) < 0.005;
      if (reset.disabled !== atOne) reset.disabled = atOne;
    }
    /* 缩放/平移时标签跟着页面走；手停下来 1 秒再考虑重新识别 */
    if (termsOn) { schedulePaint(); scheduleTermScan(1000); }
  }

  /* 页面位图缓存：翻页时直接复用已渲染好的那一页，
     否则拖动过程中会先看到底色，然后谱子才「冒」出来。

     只有一档：屏幕实际分辨率 ×1.15。低清那一档（760px）连同它的升级队列
     一起拆了 —— 两档要维护两套 key、两套在途合并、两套队列，换来的只是
     「快翻时先糊一下再变清」；而「不空白」靠白纸占位 + 相邻页预取就够了。
     一页 2000×2800 的位图就是 22MB，所以下面有像素预算，防止把位图池吃光。 */
  var pageCache = new Map();
  var pageCachePx = 0;
  var PAGE_CACHE_COUNT = 10;  // 横屏一屏 2 页 + 前后各一屏，留两页余量
  var PAGE_CACHE_PX = 22e6;   // 约 88MB RGBA：够放 7~8 页，翻页不用重画
  /* 位图精度：翻页顺不顺，取决于「这一页在不在缓存里」。
     以前每页按 DPR2×1.15 栅格化，一页 4.2MP≈17MB，缓存只装得下 3 页，
     一翻页就挤掉、就得重新栅格化 —— 那就是卡的主因。
     现在按 DPR1.6、无富余系数算，一页约 2.6MP，缓存能装 7~8 页；
     屏幕上只是从「2.75 倍像素」降到「1.9 倍」，缩放时另有重绘，肉眼看不出软。 */
  var PAGE_RASTER = 1.0;
  var PAGE_MAX_PX = 3.0e6;    // 单页位图上限（约 1500×2000）

  function entryPx(entry) {
    if (!entry || !entry.el) return 0;
    return (entry.el.width || 0) * (entry.el.height || 0);
  }

  function cacheGet(key) {
    var hit = pageCache.get(key);
    if (!hit) return null;
    // 触一下 LRU：最近用过的排到最后
    pageCache.delete(key);
    pageCache.set(key, hit);
    return hit;
  }

  function cachePut(key, entry) {
    if (!entry) return;
    if (pageCache.has(key)) {
      pageCachePx -= entryPx(pageCache.get(key));
      pageCache.delete(key);
    }
    pageCache.set(key, entry);
    pageCachePx += entryPx(entry);
    while (pageCache.size > PAGE_CACHE_COUNT || (pageCachePx > PAGE_CACHE_PX && pageCache.size > 1)) {
      var oldest = pageCache.keys().next().value;
      pageCachePx -= entryPx(pageCache.get(oldest));
      pageCache.delete(oldest);
    }
  }

  function clearPageCache() {
    pageCache.clear();
    pageCachePx = 0;
    if (typeof pendingRender !== 'undefined' && pendingRender) pendingRender.clear();
  }

  /* 页尺寸是懒加载的：打开时只量第一页，翻到别的页再按需校正。
     校正结果写回 doc.pageSizes，下次打开直接可用 */
  async function ensurePageBox(page, docId) {
    if (!page || page.kind !== 'pdf') return page;
    if (!App.pdfDoc) return page;
    try {
      /* 这个函数在每一页的绘制路径上，必须快：量过就立刻返回，不要再 getPage。
         之前为了查「内容只填满页框一角」，改成每次都对一遍尺寸 ——
         结果每翻一页都多一次异步，renderReader 又是「等所有页画完才起动画」，
         动画就被拖到内容替换之后，表现就是翻页卡一下、动画像没了。
         画布尺寸已经强制跟 pdf.js viewport 同基准（见 paintSharp / renderLow），
         所以存档里的旧尺寸也不会再画出白边，这里不需要每次校验。 */
      if (page.sized) return page;
      var pdfPage = await App.pdfDoc.doc.getPage(page.pageNo);
      var vp = pdfPage.getViewport({ scale: 1 });
      page.width = vp.width; page.height = vp.height; page.sized = true;
      var doc = findDoc(docId || App.currentId);
      if (doc) {
        doc.pageSizes = doc.pageSizes || [];
        doc.pageSizes[page.pageNo - 1] = [Math.round(vp.width), Math.round(vp.height)];
        clearTimeout(App.sizeSaveTimer);
        App.sizeSaveTimer = setTimeout(function () {
          var d = findDoc(App.currentId);
          if (d) persistDoc(d);
        }, 600);
      }
    } catch (e) {}
    return page;
  }

  function fitFor(page, rect) {
    var availW = Math.max(40, rect.width - 12);
    var availH = Math.max(40, rect.height - 12);
    var fit = Math.min(availW / page.width, availH / page.height);
    if (!isFinite(fit) || fit <= 0) fit = 1;
    return {
      fit: fit, cssW: page.width * fit, cssH: page.height * fit,
      dpr: Math.min(window.devicePixelRatio || 1, 1.6)
    };
  }

  function pageKey(page, cssW, cssH) {
    // PDF 页用页号（插空白页不会让它们失效）；空白页用槽位；图片用 blob url
    var id = page.kind === 'pdf' ? 'p' + page.pageNo
      : (page.kind === 'blank' ? 'b' + (page.slot || 0) : page.url);
    return App.currentId + '|' + id + '|' + Math.round(cssW) + 'x' + Math.round(cssH) + '|v2';
  }

  /* ---------------- 低清层（渐进呈现） ----------------
     100 多页的书，高清位图不可能都常驻。翻页时先用一张 620px 的 JPEG 顶上：
     一页 60~90KB，整本书才几 MB，栅格化也就十几毫秒，动画立刻就能开始；
     停下来之后再把高清位图淡进来。低清用 JPEG 而不是 canvas 位图，
     解码交给浏览器按需做，内存占用小一个量级。 */
  var LOW_W = 620;
  var LOW_MAX = 260;
  var lowCache = new Map();
  var lowPending = new Map();

  function pageIdOf(page) {
    return page.kind === 'pdf' ? 'p' + page.pageNo
      : (page.kind === 'blank' ? 'b' + (page.slot || 0) : page.url);
  }

  async function renderLow(page) {
    await ensurePageBox(page);
    var c = document.createElement('canvas');
    var g;
    if (page.kind === 'pdf') {
      var pp = await App.pdfDoc.doc.getPage(page.pageNo);
      /* 尺寸一律以 PDF 原生 viewport 为准。以前用 page.width（可能来自存档、
         未必等于原生）算缩放，画布开大了、内容只占一角，白边就烤进这张 JPEG，
         还会被存进 IndexedDB 反复复用 —— 这就是「页面缩在左上角」的根源之一 */
      var base = pp.getViewport({ scale: 1 });
      var sPdf = Math.max(0.12, Math.min(3, LOW_W / base.width));
      var vp = pp.getViewport({ scale: sPdf });
      c.width = Math.max(1, Math.round(vp.width));
      c.height = Math.max(1, Math.round(vp.height));
      g = c.getContext('2d');
      g.fillStyle = '#ffffff';
      g.fillRect(0, 0, c.width, c.height);
      await pp.render({ canvasContext: g, viewport: vp, background: '#ffffff' }).promise;
      return { url: c.toDataURL('image/jpeg', 0.7) };
    }
    var sImg = Math.max(0.12, Math.min(3, LOW_W / (page.width || 595)));
    c.width = Math.max(1, Math.round(page.width * sImg));
    c.height = Math.max(1, Math.round(page.height * sImg));
    g = c.getContext('2d');
    g.fillStyle = '#ffffff';
    g.fillRect(0, 0, c.width, c.height);
    if (page.kind !== 'blank') {
      var img = await imageFromUrl(page.url);
      g.drawImage(img, 0, 0, c.width, c.height);
    }
    return { url: c.toDataURL('image/jpeg', 0.7) };
  }

  /* 页面图落盘：低清 JPEG 存进 IndexedDB，第二次打开这本书就直接读图，
     一次 pdf.js 栅格化都不用跑。总量按条数封顶，写够一批就清最老的。 */
  var PAGE_STORE_MAX = 1500;   // 1500 页 ≈ 100MB
  var pageWrites = 0;

  /* v2：旧版本把白边烤进了页面图，加版本号让它自然失效 */
  function lowKeyOf(page) { return (App.currentId || '') + '|' + pageIdOf(page) + '|v2'; }

  function pageStorePut(id, url) {
    dbPut('pages', { id: id, url: url, at: Date.now() }).catch(function () {});
    if (++pageWrites % 60 === 0) trimPageStore();
  }

  function trimPageStore() {
    dbAll('pages').then(function (rows) {
      if (!rows || rows.length <= PAGE_STORE_MAX) return;
      rows.sort(function (a, b) { return (a.at || 0) - (b.at || 0); });
      var drop = rows.slice(0, rows.length - PAGE_STORE_MAX);
      var chain = Promise.resolve();
      drop.forEach(function (r) {
        chain = chain.then(function () { return dbDelete('pages', r.id).catch(function () {}); });
      });
      return chain;
    }).catch(function () {});
  }

  function deletePagesOfDoc(docId) {
    if (!docId) return;
    openDB().then(function (db) {
      var tx = db.transaction('pages', 'readwrite');
      var store = tx.objectStore('pages');
      var req = store.openKeyCursor(IDBKeyRange.bound(docId + '|', docId + '|\uffff'));
      req.onsuccess = function () {
        var c = req.result;
        if (!c) return;
        store.delete(c.primaryKey);
        c.continue();
      };
      tx.oncomplete = function () { db.close(); };
    }).catch(function () {});
  }

  function ensureLow(page) {
    if (!page || page.kind === 'blank') return Promise.resolve(null);
    var id = lowKeyOf(page);
    if (lowCache.has(id)) return Promise.resolve(lowCache.get(id));
    if (lowPending.has(id)) return lowPending.get(id);
    var job = dbGet('pages', id).then(function (rec) {
      if (rec && rec.url) return { url: rec.url, disk: true };
      return renderLow(page).then(function (e) {
        if (e && e.url) pageStorePut(id, e.url);
        return e;
      });
    }).then(function (e) {
      lowPending.delete(id);
      if (e) {
        lowCache.set(id, e);
        while (lowCache.size > LOW_MAX) lowCache.delete(lowCache.keys().next().value);
      }
      return e;
    }, function () { lowPending.delete(id); return null; });
    lowPending.set(id, job);
    return job;
  }

  function lowNode(low, m) {
    var img = document.createElement('img');
    img.className = 'page-bitmap low';
    img.src = low.url;
    img.draggable = false;
    img.style.width = m.cssW + 'px';
    img.style.height = m.cssH + 'px';
    return img;
  }

  /* 高清补图：翻页落定后统一做一次，按当时真正在屏幕上的节点来找，
     不走「提前抓 media 引用」那条路 —— 连翻几页时那个引用早就被换掉了 */
  var upgTimer = 0;

  function scheduleUpgrade() {
    clearTimeout(upgTimer);
    upgTimer = setTimeout(upgradeVisible, 60);    // 手指离开 60ms 就开始补清晰
  }

  /* 静止全清：手一停就把当前这一屏按「真·屏幕分辨率」分块重画。
     翻动时用低清/1.6 倍速图保流畅，停下来再补细节 —— 两件事不打架。
     分块（2×2）而不是一整张：每块单独分配，低端机不会因为一次要 40MB 而失败；
     块画完一块贴一块，也不必等整页。 */
  var SHARP_MAX_PX = 6.8e6;   // 单页上限，约 27MB（高 DPR 机型在 sharpScaleFor 里放宽到 9MP）
  var sharpToken = 0;

  function sharpScaleFor(page, rect) {
    var m = fitFor(page, rect);
    var dpr = Math.min(window.devicePixelRatio || 1, 3);
    /* 高分屏才值这份内存：DPR≥2.5 时放宽到 9MP（约 36MB/页），
       低端机维持 6.8MP，免得跟别的页抢 */
    var cap = dpr >= 2.5 ? 9.0e6 : 6.8e6;
    var z = clamp(App.zoom || 1, 1, 2.4);
    var scale = m.fit * dpr * z;
    var px = page.width * scale * page.height * scale;
    if (px > cap) scale *= Math.sqrt(cap / px);
    return scale;
  }

  function clearSharp(media) {
    if (!media) return;
    var layer = media.querySelector('.sharp-layer');
    if (layer) layer.remove();
    media.__sharpScale = 0;
  }


  /* ---------------- 音乐术语翻译 ----------------
     不识字、不做 OCR：直接读 PDF 的**文字层**（getTextContent），
     拿里面的英文/意大利文短语去查词典。歌词是中文，天然被过滤掉，
     所以「不要把歌词也算进来」这一条不需要额外规则。
     扫描件没有文字层，这里就什么都不显示，不影响阅读。 */
  /* 去重音：più → piu、mässig → massig、très → tres，保证带重音的谱面也能查表 */
  function deaccent(t) {
    return String(t || '')
      .replace(/[àáâãäåā]/g, 'a').replace(/[èéêëē]/g, 'e').replace(/[ìíîïī]/g, 'i')
      .replace(/[òóôõöøō]/g, 'o').replace(/[ùúûüū]/g, 'u').replace(/ç/g, 'c')
      .replace(/ñ/g, 'n').replace(/ß/g, 'ss').replace(/æ/g, 'ae').replace(/œ/g, 'oe');
  }

  var TERMS = {
    'conanima':'有生气地','con anima':'有生气地','con animo':'有精神地',
    'affrettando':'渐快','affrettando assai':'很快地渐快','affrett':'渐快',
    'col canto':'跟随声乐旋律','colla parte':'跟随主旋律','colla voce':'跟随人声',
    'sotto voce':'轻声','mezza voce':'半声','a piacere':'自由处理',
    'con gioia':'欢欣地','con dolore':'悲痛地','animando':'逐渐活跃',
    'adagio':'柔板','adagio molto':'很慢的柔板','adagietto':'小柔板','largo':'广板','larghetto':'小广板',
    'lento':'慢板','grave':'庄板','andante':'行板','andantino':'小行板','moderato':'中板',
    'allegretto':'小快板','allegro':'快板','vivace':'活泼的快板','presto':'急板','prestissimo':'最急板',
    'tempo':'速度','a tempo':'回原速','rubato':'自由节奏','accelerando':'渐快','accel':'渐快',
    'ritardando':'渐慢','rit':'渐慢','rallentando':'减慢','rall':'减慢','ritenuto':'突慢',
    'stringendo':'加紧','meno mosso':'稍慢','piu mosso':'稍快','pesante':'沉重地','sostenuto':'持续地',
    'leggiero':'轻巧地','grazioso':'优雅地','cantabile':'如歌地','dolce':'柔美地','espressivo':'富有表情地',
    'con brio':'有活力地','con fuoco':'热情如火地','tranquillo':'安静地','agitato':'激动地','appassionato':'热情地',
    'maestoso':'庄严地','solenne':'庄重地','marcato':'强调地','deciso':'果断地','risoluto':'坚决地',
    'scherzando':'诙谐地','giocoso':'欢快地','brillante':'辉煌地','animato':'有生气地','con moto':'稍带运动感',
    'staccato':'断奏','legato':'连奏','portato':'断连奏','tenuto':'保持','fermata':'延长','glissando':'滑音',
    'arpeggio':'琶音','tremolo':'震音','trill':'颤音','pizzicato':'拨弦','arco':'用弓','con sordino':'加弱音器',
    'p':'弱','pp':'很弱','ppp':'极弱','mp':'中弱','mf':'中强','f':'强','ff':'很强','fff':'极强','sf':'突强','fp':'强后突弱','pf':'弱后强','piano':'弱','pianissimo':'很弱','mezzo piano':'中弱','mezzo forte':'中强','forte':'强','fortissimo':'很强',
    'crescendo':'渐强','cresc':'渐强','decrescendo':'渐弱','diminuendo':'渐弱','dim':'渐弱','sforzando':'突强',
    'sfz':'突强','fp':'强后突弱','rinforzando':'加强','smorzando':'渐弱消失','calando':'渐慢渐弱',
    'da capo':'从头反复','dal segno':'从记号处反复','fine':'结束','coda':'尾奏','segno':'反复记号',
    'tacet':'休止','solo':'独奏','tutti':'全奏','divisi':'分奏','unisono':'齐奏','ossia':'或可奏',
    'dolce e espressivo':'柔美而有表情地','molto':'很','poco':'稍','subito':'突然','sempre':'始终',
    'con pedale':'用踏板','senza pedale':'不用踏板','m.d.':'右手','m.s.':'左手','r.h.':'右手','l.h.':'左手',
    'lento assai':'十分缓慢','andante cantabile':'如歌的行板','allegro moderato':'中庸的快板',
    'largo ma non troppo':'广板，但不过分','temp di marcia':'进行曲速度','alla marcia':'进行曲风格',
    'andante con moto':'稍快的行板','molto allegro':'很快的快板','ad libitum':'速度自由',
    /* —— 2026-12-09 补：常见组合与表情术语（OCR 常把空格吞掉，查表时会按无空格再对一次） —— */
    'poco a poco':'一点点地','cresc sempre':'渐强并保持','sempre cresc':'一直渐强',
    'poco rit':'稍稍渐慢','molto rit':'大幅渐慢','rit molto':'大幅渐慢',
    'tempo primo':'回原速','tempo i':'回原速','come prima':'如初','come sopra':'如上',
    'stesso tempo':'同速','lo stesso tempo':'同速','ma non troppo':'但不过分','non troppo':'不太过',
    'con espressione':'有表情地','con expressione':'有表情地','dolcemente':'柔美地',
    'soavemente':'温柔地','doloroso':'悲痛地','misterioso':'神秘地','religioso':'虔诚地',
    'nobile':'高贵地','energico':'有力地','vigoroso':'强有力地','spiritoso':'精神饱满地',
    'comodo':'舒适地','calmato':'平静下来','placido':'宁静地','lusingando':'抚慰地',
    'rinf':'加强','martellato':'棰击般','staccatissimo':'极断奏','portamento':'滑音',
    'con sordina':'加弱音器','senza sordino':'去掉弱音器','sul ponticello':'靠近琴马',
    'attacca':'紧接下一段','da capo al fine':'从头反复到 Fine','d c al fine':'从头反复到 Fine',
    'dal segno al coda':'从记号处反复到 Coda','d s al coda':'从记号处反复到 Coda',
    '8va':'高八度','8vb':'低八度','loco':'恢复原位','ped':'踩踏板','senza ped':'松开踏板',
    'assai':'很','meno':'较少','piu':'更','quasi':'几乎','con delicatezza':'精致地',
    /* —— 2026-12-09 第二批：速度/性格/奏法，按「谱面上真会印」的写法收，不做生僻词 —— */
    'tempo di valse':'圆舞曲速度','tempo di bolero':'波莱罗速度','tempo giusto':'正确速度',
    'alla breve':'二二拍','alla polacca':'波兰舞曲风格','in tempo':'按原速','a battuta':'严格按拍',
    'largo assai':'十分宽广','adagio assai':'十分缓慢','presto assai':'十分急速',
    'vivacissimo':'极其活泼','allegrissimo':'极快','largamente':'宽广地','lentamente':'缓慢地',
    'rapidamente':'迅速地','dolcissimo':'极其柔美','leggierissimo':'极其轻巧','delicatamente':'精致地',
    'appassionatamente':'热情地','affettuoso':'深情地','amoroso':'柔情地','ardente':'炽热地',
    'brioso':'活泼有生气','calmo':'平静地','cantando':'如歌地','capriccioso':'随想地',
    'con abbandono':'放纵地','con affetto':'深情地','con amore':'充满爱意地','con calore':'热情地',
    'con dolcezza':'柔美地','con forza':'有力地','con passione':'充满激情地','con slancio':'奔放地',
    'con tristezza':'悲伤地','declamando':'朗诵般地','delicato':'精致地','drammatico':'戏剧性地',
    'elegiaco':'哀歌般地','fervido':'热烈地','festivo':'节日般地','fiero':'骄傲地',
    'funebre':'葬礼般地','furioso':'狂怒地','grandioso':'宏伟地','impetuoso':'猛烈地',
    'lacrimoso':'含泪地','lamentoso':'哀诉地','leggiadro':'优美地','lirico':'抒情地',
    'lugubre':'阴郁地','maestosamente':'庄严地','malinconico':'忧郁地',
    'marcatissimo':'极强调','mormorando':'低语般地','narrante':'叙述般地',
    'pastorale':'田园风','patetico':'悲怆地','pensieroso':'沉思地','pomposo':'华丽地',
    'quieto':'安静地','rigoroso':'严谨地','rustico':'乡土风','semplice':'朴素地',
    'serioso':'严肃地','sognando':'如梦般地','sonoro':'响亮地','sospirando':'叹息般地',
    'spensierato':'无忧无虑地','straziante':'撕心裂肺地','tempestoso':'暴风雨般地',
    'teneramente':'温柔地','tristamente':'悲伤地','veemente':'强烈地','volando':'飞驰般地',
    'spiccato':'跳弓','saltando':'跳弓','sul tasto':'靠指板','coll arco':'用弓',
    'segue':'紧接下一段','bis':'再来一遍','volti subito':'赶快翻页','v s':'赶快翻页',
    'smorz':'渐弱消失','sfp':'突强后立即转弱','soli':'独奏声部','uniti':'合奏',
    'piu f':'更强','meno f':'稍弱','poco f':'稍强','cresc molto':'大幅渐强','dim molto':'大幅渐弱',
    'cresc a poco a poco':'一点一点地渐强','a poco a poco':'一点一点地','poco a poco cresc':'一点点渐强',
    'armonioso':'和谐地','armonioso e cantabile':'和谐而如歌地','con armonia':'和谐地',
    'legato assai':'十分连奏','molto espressivo':'极富表情地','piu forte':'更强','meno forte':'稍弱',
    'un poco piu mosso':'稍快一点','poco piu mosso':'稍快一点','piu lento':'更慢','poco piu lento':'稍慢一点',
    'ritard':'渐慢','rallent':'渐慢','riten':'突慢','accel':'渐快','string':'加紧'
  };


  /* —— 2026-12-12 大扩充：常见速度/表情/奏法（意/法/德），键统一去重音、小写 —— */
  Object.assign(TERMS, {
    /* 速度与变化（含 più/meno/un poco 组合） */
    'piu mosso':'稍快','poco piu mosso':'稍快一点','un poco piu mosso':'稍快一点',
    'molto piu mosso':'大幅加快','assai piu mosso':'明显加快','piu vivo':'更活泼',
    'un poco piu vivo':'稍更活泼','piu lento':'更慢','poco piu lento':'稍慢一点',
    'molto piu lento':'大幅放慢','un poco meno mosso':'稍慢一点','poco meno mosso':'稍慢一点',
    'molto meno mosso':'大幅放慢','meno vivo':'不那么活泼','tempo comodo':'舒适的速度',
    'tempo ordinario':'常速','tempo solito':'按通常速度','a tempo comodo':'舒适地回原速',
    'senza tempo':'不按拍','ad lib':'自由处理','a discrezione':'按演奏者处理',
    'incalzando':'步步紧逼','serrando':'加紧','string. e cresc.':'加紧并渐强',
    'slargando':'逐渐放宽','slentando':'逐渐放慢','trattenuto':'延住','trattenendo':'拖住',
    'sostenendo':'保持并延续','allargando':'逐渐宽广','allarg.':'逐渐宽广',
    'affrett.':'渐快','accel. e cresc.':'渐快并渐强','rit. e dim.':'渐慢并渐弱',
    'rall. e dim.':'渐慢并渐弱','dim. e rall.':'渐弱并渐慢','cresc. e rall.':'渐强并渐慢',
    /* 均匀、连贯、表情 */
    'con egualmente':'均匀地','egualmente':'均匀地','eguale':'均匀','con uguale':'均匀地',
    'equabile':'平稳均匀','uniforme':'均匀','uniformemente':'均匀地',
    'dolce':'柔美地','dolcissimo':'极其柔美','dolcezza':'柔美','con dolcezza':'柔美地',
    'soave':'温柔','soavita':'温柔','soavemente':'温柔地','gentile':'温雅','gentilmente':'温雅地',
    'vezzoso':'娇柔','vezzosamente':'娇柔地','semplice':'朴素地','semplicemente':'朴实地',
    'modesto':'谦和','modestamente':'谦和地','schietto':'纯真','schiettezza':'纯真',
    'tenero':'温柔','teneramente':'温柔地','amabile':'和蔼','amabilmente':'和蔼地',
    'affettuoso':'深情地','affettuosamente':'深情地','amoroso':'柔情地','amorosamente':'柔情地',
    'appassionato':'热情地','appassionatamente':'热情地','con passione':'充满激情地',
    'con affetto':'深情地','con amore':'充满爱意地','con calore':'热情地','ardente':'炽热地',
    'fervido':'热烈地','con fuoco':'热情如火地','fuocoso':'火热地','impetuoso':'猛烈地',
    'irato':'愤怒地','collerico':'暴躁地','furente':'狂怒地','furioso':'狂怒地',
    'frenetico':'狂热地','delirante':'发狂地','tempestoso':'暴风雨般地','tumultuoso':'喧嚣地',
    'tranquillo':'安静地','tranquillamente':'安静地','quieto':'安静地','quiete':'安静',
    'calmo':'平静地','calmato':'平静下来','calmando':'逐渐平静','placido':'宁静地',
    'riposato':'安详地','riposo':'休止','sognando':'如梦般地','estatico':'出神地',
    'rapito':'入迷地','contemplativo':'沉思地','meditativo':'冥想地','pensieroso':'沉思地',
    'misterioso':'神秘地','misteriosamente':'神秘地','mistico':'神秘地','religioso':'虔诚地',
    'sacro':'神圣地','liturgico':'礼仪地','celestiale':'天国般地','angelico':'天使般地',
    'drammatico':'戏剧性地','patetico':'悲怆地','tragico':'悲剧性地','funebre':'葬礼般地',
    'lacrimoso':'含泪地','lamentoso':'哀诉地','elegiaco':'哀歌般地','doloroso':'悲痛地',
    'dolente':'痛苦地','triste':'悲伤地','tristamente':'悲伤地','malinconico':'忧郁地',
    'lugubre':'阴郁地','mesto':'哀伤地','mestamente':'哀伤地','addolorato':'悲痛地',
    'deciso':'果断地','decisamente':'果断地','risoluto':'坚决地','risolutamente':'坚决地',
    'fermo':'坚定地','fermamente':'坚定地','energico':'有力地','energicamente':'有力地',
    'vigoroso':'强有力地','vigorosamente':'强有力地','robusto':'雄壮地','possente':'强有力地',
    'maestoso':'庄严地','maestosamente':'庄严地','solenne':'庄重地','solenne e maestoso':'庄严而宏伟',
    'grandioso':'宏伟地','grandiosamente':'宏伟地','pomposo':'华丽地','trionfale':'凯旋地',
    'vittorioso':'胜利地','marziale':'进行曲风格','guerriero':'尚武地','bellicoso':'好战地',
    'nobile':'高贵地','nobilmente':'高贵地','superbo':'傲慢地','altero':'高傲地','sdegnoso':'蔑视地',
    'fiero':'骄傲地','orgoglioso':'自豪地','franco':'坦率地','francamente':'坦率地',
    'declamando':'朗诵般地','narrante':'叙述般地','parlando':'说话般地','recitando':'吟诵般地',
    'mormorando':'低语般地','sospirando':'叹息般地','singhiozzando':'抽泣般地',
    'brillante':'辉煌地','brillantemente':'辉煌地','luminoso':'明亮地','sonoro':'响亮地',
    'risuonante':'回响地','squillante':'嘹亮地','campanellante':'如钟声般',
    'giocoso':'欢快地','giubiloso':'欢欣地','festoso':'节日般地','festivo':'节日般地',
    'tripudiante':'狂喜地','gioioso':'喜悦地','con gioia':'欢欣地','allegramente':'愉快地',
    'scherzando':'诙谐地','scherzosamente':'诙谐地','capriccioso':'随想地','bizzarro':'古怪地',
    'leggiero':'轻巧地','leggierissimo':'极其轻巧','leggiadro':'优美地','grazioso':'优雅地',
    'graziosamente':'优雅地','agile':'敏捷地','agilmente':'敏捷地','volante':'飞驰般地',
    'volando':'飞驰般地','corrente':'流畅地','scorrevole':'流畅地','fluente':'流畅地',
    'pastorale':'田园风','pastorale e semplice':'田园而朴素','campestre':'田园风','bucolico':'牧歌风',
    'notturno':'夜曲风','mattutino':'晨间地','vespertino':'黄昏地','autunnale':'秋意地',
    'lusingando':'抚慰地','carezzevole':'爱抚地','con delicatezza':'精致地','delicato':'精致地',
    'delicatamente':'精致地','grazia':'优雅','con grazia':'优雅地','con eleganza':'典雅地',
    'elegante':'典雅地','raffinato':'精致地','squisito':'精美地',
    /* 演奏法/弓法/踏板 */
    'spiccato':'跳弓','saltando':'跳弓','staccatissimo':'极断奏','martellato':'棰击般',
    'portamento':'滑音','gliss.':'滑音','arpegg.':'琶音','trem.':'震音','ferm.':'延长',
    'sul tasto':'靠指板','sul ponticello':'靠近琴马','coll arco':'用弓','archet':'用弓',
    'con sordina':'加弱音器','senza sordina':'去掉弱音器','con sordino':'加弱音器',
    'senza sordino':'去掉弱音器','sourdine':'弱音器','sans sourdine':'去掉弱音器',
    'ped.':'踩踏板','senza ped.':'松开踏板','con pedale':'用踏板','senza pedale':'不用踏板',
    'mit pedal':'用踏板','ohne pedal':'不用踏板','una corda':'弱音踏板','tre corde':'放开弱音踏板',
    'mano sinistra':'左手','mano destra':'右手','m.s.':'左手','m.d.':'右手',
    'div.':'分奏','divisi':'分奏','uniti':'合奏','tutti':'全奏','soli':'独奏声部',
    'ossia':'或可奏','come sopra':'如上','come prima':'如初','segue':'紧接下一段',
    'attacca':'紧接下一段','volti subito':'赶快翻页','v.s.':'赶快翻页',
    'da capo':'从头反复','d.c.':'从头反复','dal segno':'从记号处反复','d.s.':'从记号处反复',
    'al fine':'到结束','al coda':'到尾声','fine':'结束','coda':'尾声',
    /* 法语（常见于法国版乐谱） */
    'doucement':'柔美地','tres doux':'非常柔和','tres douce':'非常柔和',
    'modere':'中速','moderement':'中速地','vif':'活泼','vite':'快速','lent':'慢','lentement':'缓慢地',
    'anime':'活跃地','avec expression':'有表情地','avec mouvement':'带运动感',
    'au mouvement':'回原速','en mesure':'按拍','plus vite':'更快','moins vite':'更慢',
    'retenu':'放慢','cedez':'渐慢','serrez':'加紧','leger':'轻巧','legerement':'轻巧地',
    'gracieux':'优雅','chaleureux':'温暖地','douloureux':'痛苦地','mysterieux':'神秘地',
    'soutenu':'持续地','marque':'强调','detache':'断奏','lie':'连奏','pique':'跳音',
    'glisse':'滑音','sans rigueur':'不严格按拍','avec abandon':'纵情地','avec ivresse':'陶醉地',
    /* 德语（常见于德国/奥地利版乐谱） */
    'massig':'中速','lebhaft':'活泼地','langsam':'缓慢地','schnell':'快速地','zart':'轻柔地',
    'mit ausdruck':'有表情地','bewegt':'流动地','ruhig':'安静地','kraftig':'有力地',
    'allmahlich':'逐渐地','immer schneller':'越来越快','immer langsamer':'越来越慢',
    'nach und nach':'逐渐地','ausdrucksvoll':'富有表情地','lieblich':'可爱地',
    'getragen':'庄重徐缓地','fliessend':'流畅地','sehr':'很','etwas':'稍','mehr':'更','weniger':'较少',
    'nicht zu schnell':'不要太快','nicht zu langsam':'不要太慢','wieder':'再现','wie oben':'如上',
    'wie fruher':'如初','zeitmass':'速度','hauptzeitmass':'主要速度','ohne':'没有','mit':'带'
  });

  /* 编辑距离 1 的模糊匹配：OCR 常把字母认错（ANDANTE → ANDENTE）。
     命中唯一候选 → 用黄色标出并提示确认；多个候选 → 全部列出来让用户选。 */
  function edit1(a, b) {
    if (a === b) return true;
    if (Math.abs(a.length - b.length) > 1) return false;
    var i = 0, j = 0, diff = 0;
    while (i < a.length && j < b.length) {
      if (a[i] === b[j]) { i++; j++; continue; }
      if (++diff > 1) return false;
      if (a.length > b.length) i++;
      else if (a.length < b.length) j++;
      else { i++; j++; }
    }
    return diff + (a.length - i) + (b.length - j) <= 1;
  }

  var TERM_KEYS = null;
  var TERM_FLAT = null;
  function flatKeys() {
    if (!TERM_FLAT) {
      TERM_FLAT = {};
      Object.keys(TERMS).forEach(function (k) {
        var f = deaccent(k).replace(/[^a-z]/g, '');   // 去空格/标点/重音：col canto → colcanto
        if (f && !TERM_FLAT[f]) TERM_FLAT[f] = TERMS[k];
      });
    }
    return TERM_FLAT;
  }

  /* OCR 的固定误读：rn→m、vv→w、0→o、1→l、5→s、8→b。
     词典和 OCR 词都过同一条归一化，再比对；这样 "C0L CANTO"、"a FFRETT." 这类
     只差错字的写法也能精确命中，不必落到模糊匹配（模糊匹配会误伤歌词）。 */
  function ocrSkel(s) {
    return String(s || '').toLowerCase().replace(/[^a-z0-9]/g, '')
      .replace(/rn/g, 'm').replace(/vv/g, 'w')
      .replace(/0/g, 'o').replace(/1/g, 'l').replace(/5/g, 's').replace(/8/g, 'b');
  }
  var TERM_SKEL = null;
  function skelKeys() {
    if (!TERM_SKEL) {
      TERM_SKEL = {};
      Object.keys(TERMS).forEach(function (k) {
        var s = ocrSkel(deaccent(k));
        if (s && !TERM_SKEL[s]) TERM_SKEL[s] = TERMS[k];
      });
    }
    return TERM_SKEL;
  }
  /* 音标/发音标注的识别特征：带变音符号或 IPA 字符。
     音乐术语（意大利语为主）不会用这些字符，命中就一律不当术语处理。 */
  function looksPhonetic(raw) {
    var t = String(raw || '');
    if (/[^\x00-\x7F]/.test(t)) return true;                 // ä ö ü ß é è ê 等
    if (/[əʃʒŋθðɪːˈˌæɑɔʊʌɜɐɑ̃]/.test(t)) return true;          // IPA
    return false;
  }

  function termCandidates(word) {
    if (looksPhonetic(word)) return [];
    var w = String(word || '').toLowerCase().replace(/[^a-z]/g, '');
    /* 模糊匹配只对「足够长、且开头三个字母一致」的词开放：
       短词（Wir/ich/die）和发音标注一律不参与，避免误标 */
    if (w.length < 6) return [];
    if (!TERM_KEYS) TERM_KEYS = Object.keys(TERMS);
    var out = [];
    for (var i = 0; i < TERM_KEYS.length; i++) {
      var k = TERM_KEYS[i];
      if (/[^a-z]/.test(k)) continue;
      if (Math.abs(k.length - w.length) > 1) continue;
      var kf = k.replace(/[^a-z]/g, '');
      var wf = w.replace(/[^a-z]/g, '');
      if (edit1(kf, wf) && Math.min(kf.length, wf.length) >= 5 && kf.slice(0, 3) === wf.slice(0, 3)) {
        out.push(k); if (out.length >= 4) break; else continue;
      }
      var sameHead = k.slice(0, 3) === w.slice(0, 3);
      if (!sameHead && /^[aeiou]/.test(k)) sameHead = k.slice(1, 4) === w.slice(0, 3);
      if (!sameHead) continue;
      if (edit1(k, w)) {
        out.push(k);
        if (out.length >= 4) break;
      }
    }
    return out;
  }

  function termZh(raw, strict) {
    if (!raw) return '';
    if (/[\u3400-\u9fff\uf900-\ufaff]/.test(raw)) return '';        // 有中文 → 是歌词，跳过
    var k = raw.toLowerCase()
      .replace(/[.,;:()\[\]'"]/g, ' ')
      .replace(/\s+/g, ' ')
      .trim();
    if (!k || k.length > 48) return '';
    k = deaccent(k);
    if (TERMS[k]) return TERMS[k];
    /* OCR 经常把词间空格吞掉（col canto → colcnnto），去掉空格再查一遍 */
    var flat = deaccent(k).replace(/[^a-z]/g, '');
    var fk = flatKeys();
    if (fk[flat]) return fk[flat];
    /* 再容忍固定的 OCR 误读（rn/m、0/o、1/l …）：归一化后再比一次 */
    var sk = ocrSkel(deaccent(k));
    var sm = skelKeys();
    if (sk && sm[sk]) return sm[sk];
    /* 短语里带修饰词时（poco cresc. 等）退一步查核心词。
       拼接相邻词时不能走这条：否则 "cresc. a" 会先命中「渐强」，
       把整句 "cresc. a poco a poco" 截断成一地碎片。 */
    if (strict) return '';
    /* 短语优先：从最长组合开始找，例如 "un poco piu mosso" / "con egualmente" */
    var parts = k.split(' ').filter(function (x) { return !!x; });
    for (var n = Math.min(5, parts.length); n >= 2; n--) {
      for (var i2 = 0; i2 + n <= parts.length; i2++) {
        var ph = parts.slice(i2, i2 + n).join(' ');
        if (TERMS[ph]) return TERMS[ph];
        var phf = deaccent(ph).replace(/[^a-z]/g, '');
        if (fk[phf]) return fk[phf];
      }
    }
    /* 再退到单词级：取先出现的已知词 */
    for (var j = 0; j < parts.length; j++) {
      var w = parts[j];
      if (TERMS[w]) return TERMS[w];
      var wf = deaccent(w).replace(/[^a-z]/g, '');
      if (fk[wf]) return fk[wf];
    }
    return '';
  }


  /* 扫描件没有文字层：把当前页渲成一张 JPEG 交给原生做 OCR（ML Kit 拉丁模型），
     按页缓存结果，翻回去不再重算。 */
  var ocrSeq = 0;
  var ocrPending = {};

  function ocrKey(page) { return (App.currentId || '') + ':' + page.pageNo + ':' + (page.url || ''); }


  /* OCR 有时会把一个词按字母拆开（"A n d a n t e"）——那是字距被当成了空格。
     规则：连续的单/双字符碎片，如果在同一行、且水平间距小于自身高度，就并回一个词。
     并完之后先整词查词典，查不到再按空格切开逐词查。 */
  function groupOcrWords(words) {
    var out = [], cur = null;
    var list = (words || []).slice().sort(function (a, b) {
      return Math.abs(a.y - b.y) > 0.012 ? a.y - b.y : a.x - b.x;
    });
    list.forEach(function (w) {
      var t = String(w.t || '').replace(/\s+/g, '');
      if (!t) return;
      /* 只有「不在词典里的」短碎片才当成分裂字母去合并；
         mf / mp / sf 这类两字母力度记号必须原样保留 */
      var known = !!(TERMS[t.toLowerCase()] || TERMS[t.toLowerCase().replace(/[^a-z]/g, '')]);
      var frag = t.length <= 2 && !known;
      if (frag && cur && Math.abs(cur.y - w.y) < 0.02 &&
          (w.x - (cur.x + cur.w)) < Math.max(cur.h, w.h) * 1.2) {
        cur.t += t;
        cur.w = (w.x + w.w) - cur.x;
        cur.h = Math.max(cur.h, w.h);
        return;
      }
      cur = { t: t, x: w.x, y: w.y, w: w.w, h: w.h };
      out.push(cur);
    });
    return out;
  }

  /* 常见速度记号的大致 BPM 区间（教科书通行范围）；点标签可直接把节拍器设成这个速度 */
  var TEMPO_BPM = {
    'grave': [25, 45], 'largo': [40, 60], 'larghetto': [60, 66], 'lento': [40, 60],
    'adagio': [66, 76], 'adagietto': [66, 76], 'largo assai': [35, 50], 'adagio assai': [60, 72],
    'andante': [76, 108], 'andantino': [80, 108], 'andante moderato': [92, 112],
    'andante con moto': [92, 112], 'andante cantabile': [76, 100],
    'moderato': [108, 120], 'allegretto': [112, 120], 'allegro': [120, 156],
    'allegro moderato': [116, 132], 'allegro con brio': [132, 156], 'allegro vivace': [140, 168],
    'vivace': [156, 176], 'presto': [168, 200], 'prestissimo': [178, 208],
    'tempo di marcia': [112, 120], 'alla marcia': [112, 126], 'marziale': [104, 120],
    'stringendo': [132, 168], 'accelerando': [120, 168], 'ritardando': [60, 96],
    'rallentando': [56, 88], 'meno mosso': [66, 88], 'piu mosso': [120, 150]
  };

  /* 把 OCR 里「词 + 后面的中文说明」拆开，只用开头这段拉丁字母做匹配 */
  function latinLead(t) {
    var m = String(t || '').match(/^[\s"'(\[]*([A-Za-z][A-Za-z .\-']*)/);
    if (!m) return '';
    return m[1].replace(/[\s.\-'"]+$/, '').trim();
  }

  /* 术语识别被「过滤掉」时，能说清是哪一条规则干的。
     长按顶栏「译」650ms 开关；打开后 logcat 里会出现 TERM drop[规则] 词。 */
  var TERM_DEBUG = false;
  function tdbg(why, t) {
    if (TERM_DEBUG) console.log('TERM drop[' + why + '] ' + t);
  }

  function termsFromWords(words, zones) {
    var hits = [];
    var list = groupOcrWords(words);

    /* 标题行不标：页首同一条 y 带上挤着好几个词、字号又明显大于正文 → 那是曲名/题头。
       「正文基准」只取页面下半部分（y>0.15）的词高，避免标题自己把基准抬上去。
       歌词行字号与记号差不多，不会被这条误杀。 */
    var hs = list.map(function (w) { return w.h || 0; })
      .filter(function (v) { return v > 0; }).sort(function (a, b) { return a - b; });
    var medH = hs.length ? hs[Math.floor(hs.length / 2)] : 0;
    var bodyHs = list.filter(function (w) { return w.y > 0.15 && w.h > 0; })
      .map(function (w) { return w.h; }).sort(function (a, b) { return a - b; });
    var bodyH = bodyHs.length ? bodyHs[Math.floor(bodyHs.length / 2)] : medH;
    var bandWords = {};
    var bandSpan = {};
    list.forEach(function (w) {
      var k = Math.round(w.y / 0.022);
      bandWords[k] = (bandWords[k] || 0) + 1;
      var b = bandSpan[k] || (bandSpan[k] = { min: 1, max: 0 });
      b.min = Math.min(b.min, w.x);
      b.max = Math.max(b.max, w.x + w.w);
    });
    function isTitle(w) {
      if (!w) return false;
      if (w.y > 0.12) return false;                                   // 只看页首
      var k = Math.round(w.y / 0.022);
      if ((bandWords[k] || 0) < 3) return false;                      // 标题是一整行字
      var sp = bandSpan[k];
      if (!sp || (sp.max - sp.min) < 0.30) return false;              // 还得横跨大半行
      /* 最后一道：标题的字号明显大于正文。第一行谱表左上角的 Adagio/Moderato
         和标题挤在同一条带上，但它是小字，靠这条保住。 */
      return !bodyH || (w.h || 0) >= bodyH * 1.3;
    }

    /* 歌词 / 拼音行整行不标：一行拉丁词 ≥4 个、横向跨度 ≥45% 页宽的，几乎不可能是表情术语
       —— 最长的 "cresc. a poco a poco col canto" 也就占 20–30%，再长也铺不满一行。
       这条只按「行」判，不按谱表位置，所以谱表上方/下方的记号不会因为位置被误杀。 */
    var lyricBands = {};
    list.forEach(function (w) {
      if (!/^[A-Za-z]/.test(String(w.t || ''))) return;
      var k = Math.round(w.y / 0.022);
      var b = lyricBands[k] || (lyricBands[k] = { n: 0, min: 1, max: 0 });
      b.n++;
      b.min = Math.min(b.min, w.x);
      b.max = Math.max(b.max, w.x + w.w);
    });
    function isLyricLine(y) {
      var b = lyricBands[Math.round(y / 0.022)];
      return !!b && b.n >= 4 && (b.max - b.min) >= 0.45;
    }

    /* 短歌词行（只占小半行）密度规则管不到，再补两条更细的证据：
       ① 音节连字符：歌词按音节断开（dol - ce / u n'a-mi-ca / tor - na），记号从不这么断；
       ② 中文行紧邻：这些谱子是「中文译词 + 意大利语原文」两行叠在一起，
          紧挨着中文行的拉丁词若本身是常用词（dolce / piano / solo / fine…），判为歌词。 */
    var hyphenBands = {}, cjkBands = {};
    var AMBIG = { dolce: 1, piano: 1, forte: 1, solo: 1, fine: 1, tempo: 1, prima: 1,
                  anima: 1, amor: 1, amore: 1, voce: 1, canto: 1, lento: 1, vivo: 1 };
    list.forEach(function (w) {
      var t = String(w.t || '').trim();
      var k = Math.round(w.y / 0.022);
      if (/^[-–—]$/.test(t) || /[A-Za-z][-–—][A-Za-z]/.test(t) || /[A-Za-z][-–—]$/.test(t)) hyphenBands[k] = 1;
      if (/[\u3400-\u9fff]/.test(t)) cjkBands[k] = 1;
    });
    function isLyricHit(h) {
      var k = Math.round(h.y / 0.022);
      if (hyphenBands[k]) return true;
      var word = String(h.t || '').toLowerCase().replace(/[^a-z]/g, '');
      if (AMBIG[word] && (cjkBands[k] || cjkBands[k - 1] || cjkBands[k + 1])) return true;
      return false;
    }

    /* 谱面自带的拍速：Moderato (♩ = 46)。同一条带上找 "= 46" / "J=46" / "M.M. 46"，
       找不到再由调用方退回教科书区间。 */
    var bandText = {};
    list.forEach(function (w) {
      var k = Math.round(w.y / 0.022);
      bandText[k] = (bandText[k] || '') + ' ' + String(w.t || '');
    });
    function bpmOf(y) {
      var t = bandText[Math.round(y / 0.022)] || '';
      /* 必须有 "=" / ♩ / M.M. 这类锚点：光靠"这一带有个两位数"会把小节号（24）
         当成拍速 —— 青玉案第 24 小节就被读成 "行板 ♩=24"。 */
      var m = t.match(/(?:=|:|♩|j|q|m\.?m\.?)\s*(\d{2,3})(?!\d)/i);
      var v = m ? parseInt(m[1], 10) : 0;
      return (v >= 20 && v <= 240) ? v : 0;
    }

    /* 多词术语被 OCR 拆开时（con anima → "con"+"anima"），把相邻 2~5 个词拼起来再查；
       命中就把标签框成这几个词的整体宽度。 */
    var joined = [];
    for (var qi = 0; qi < list.length; qi++) {
      var base = list[qi];
      if (isTitle(base)) { tdbg('title-join', base.t); continue; }
      var acc = String(base.t || '');
      var x0 = base.x, x1 = base.x + base.w;
      for (var qj = qi + 1; qj < list.length && qj <= qi + 4; qj++) {
        var nx = list[qj];
        if (!nx || Math.abs(nx.y - base.y) > 0.022) break;
        if (nx.x - x1 > base.h * 6) break;              // 间隔太大，不是同一个短语
        acc += ' ' + String(nx.t || '');
        x1 = nx.x + nx.w;
        var zj = termZh(acc, true);                     // 整句命中才算，别截半句
        if (zj) {
          var jkey = acc.toLowerCase().replace(/[^a-z ]+/g, ' ').replace(/\s+/g, ' ').trim();
          joined.push({ t: acc, zh: zj, x: x0, y: base.y, w: x1 - x0, h: Math.max(base.h, nx.h),
                        fuzzy: false, tempo: TEMPO_BPM[jkey] || null, bpm: bpmOf(base.y) });
          break;
        }
      }
    }
    hits = hits.concat(joined);
    groupOcrWords(words).forEach(function (w) {
      if (hits.length >= 24) return;
      if (isTitle(w)) { tdbg('title', w.t); return; }
      var full = String(w.t || '').trim();
      if (!full) return;
      /* 单独的 tempo 几乎都是 "a tempo" 被 OCR 切掉一半，标个「速度」只是噪声；
         真正常见的写法是 Tempo I / tempo giusto，那些会被整句匹配吃掉 */
      if (/^tempo$/i.test(full)) return;
      var lead = latinLead(full) || full;
      var latinOnly = lead.length < full.length;          // 后面跟着中文 → 只截拉丁那段
      var boxW = latinOnly ? w.w * Math.min(1, Math.max(0.15, lead.length / Math.max(1, full.length))) : w.w;

      /* 1) 整段拉丁（可能多词）精确匹配 */
      var zh = termZh(lead);
      if (zh) {
        /* key 只留字母：Moderato(= 46) → moderato，才能查到拍速区间 */
        var leadKey = lead.toLowerCase().replace(/[^a-z ]+/g, ' ').replace(/\s+/g, ' ').trim();
        var tempo = TEMPO_BPM[leadKey] || null;
        hits.push({ t: lead, zh: zh, x: w.x, y: w.y, w: boxW, h: w.h,
                    tempo: tempo, bpm: bpmOf(w.y), fuzzy: false });
        return;
      }
      /* 2) 逐个词精确匹配（取最长的那个） */
      var parts = lead.split(/\s+/).filter(function (x) { return x.length >= 2; });
      parts.sort(function (a, b) { return b.length - a.length; });
      for (var i2 = 0; i2 < parts.length; i2++) {
        if (/^tempo$/i.test(parts[i2])) continue;       // 单独的 tempo 同上，跳过
        var z2 = termZh(parts[i2]);
        if (z2) {
          var k2 = parts[i2].toLowerCase();
          hits.push({ t: parts[i2], zh: z2, x: w.x, y: w.y, w: boxW, h: w.h,
                      tempo: TEMPO_BPM[k2] || null, bpm: bpmOf(w.y), fuzzy: false });
          return;
        }
      }
      /* 3) 仍没有 → 编辑距离 1 的模糊匹配，标黄等用户确认 */
      var cands = termCandidates(lead.split(/\s+/)[0] || lead);
      if (cands.length) {
        hits.push({ t: lead, zh: TERMS[cands[0]], x: w.x, y: w.y, w: boxW, h: w.h,
                    fuzzy: true, cands: cands });
      }
    });

    /* 歌词 / 拼音行整行不标。
       有谱线检测结果时以它为准：落在「唱与伴奏之间那条大缝」里的拉丁文一律丢掉；
       其余位置只用密度 + 连字符 + 中文邻近三条证据兜底。 */
    hits = hits.filter(function (h) {
      var cy = h.y + (h.h || 0) * 0.5;
      /* 页顶 12% 不参与歌词区裁剪：第一行谱表上方的 Adagio/Moderato 就住在这里，
         而谱表检测偶尔会把第一行谱表认错，把这片误算成歌词缝。 */
      if (zones && zones.lyric && zones.lyric.length && cy >= 0.12 && inZones(zones.lyric, cy)) {
        tdbg('lyric-zone', h.t); return false;
      }
      if (isLyricLine(h.y)) { tdbg('lyric-line', h.t); return false; }
      if (isLyricHit(h)) { tdbg('lyric-hit', h.t); return false; }
      return true;
    });

    /* 整行抑制：发音标注（音标/拼音）是成行的，同一水平带上会连着出现好几个拉丁词。
       真正的力度/表情记号在一行里通常只有一两个，且不会与别的术语挤在同一条带子上。
       所以：同一条 y 带上命中 ≥2 个，且其中有单/双字母词 → 判定为发音行，整行丢弃。 */
    var bands = {};
    hits.forEach(function (h) {
      var k = Math.round(h.y / 0.022);
      (bands[k] = bands[k] || []).push(h);
    });
    var keep = [];
    Object.keys(bands).forEach(function (k) {
      var arr = bands[k];
      var shorts = arr.filter(function (h) { return h.t.length <= 2; }).length;
      /* 发音/注音行是「一串短碎片」；只有 pp + ritenuto 这种一条真实记号行不能被误杀，
         所以要求：至少两个短词，或三个以上命中且含短词 */
      if (shorts >= 2 || (arr.length >= 3 && shorts >= 1)) {
        arr.forEach(function (h) { tdbg('short-band', h.t); });
        return;
      }
      keep = keep.concat(arr);
    });
    return dedupeHits(keep);
  }

  /* 同一处只留一条：短语命中（cresc. sempre / col canto）会把被它盖住的单词命中一起吞掉，
     否则一个位置叠两三层标签，既互相遮挡，也看不清底下的原文。 */
  function dedupeHits(list) {
    var arr = (list || []).slice().sort(function (a, b) {
      return (b.w * b.h) - (a.w * a.h);          // 大框（整短语）优先
    });
    var keep = [];
    arr.forEach(function (h) {
      var clash = keep.some(function (k) {
        var ix = Math.min(h.x + h.w, k.x + k.w) - Math.max(h.x, k.x);
        var iy = Math.min(h.y + h.h, k.y + k.h) - Math.max(h.y, k.y);
        if (ix <= 0 || iy <= 0) return false;
        var small = Math.min(h.w * h.h, k.w * k.h) || 1;
        return (ix * iy) / small > 0.5;
      });
      if (!clash) keep.push(h);
      else tdbg('duplicate', h.t);
    });
    return keep.sort(function (a, b) {
      return Math.abs(a.y - b.y) > 0.012 ? a.y - b.y : a.x - b.x;
    });
  }


  /* 模糊结果的确认弹窗：先显示 OCR 原文，再列出候选，用户点一个即定为正确答案 */
  var termDlgCtx = null;
  function openTermDialog(word, cands, chip) {
    var box = $('#term-dialog');
    if (!box) return;
    termDlgCtx = { word: word, chip: chip };
    $('#term-raw').textContent = word;
    var list = $('#term-cands');
    list.innerHTML = '';
    cands.forEach(function (k) {
      var b = document.createElement('button');
      b.type = 'button';
      b.className = 'term-cand';
      b.innerHTML = '<b>' + k + '</b><small>' + (TERMS[k] || '') + '</small>';
      b.addEventListener('click', function () {
        if (chip) { chip.textContent = TERMS[k] || chip.textContent; chip.classList.remove('fuzzy'); }
        App.termFix = App.termFix || {};
        App.termFix[String(word).toLowerCase()] = k;
        box.classList.add('hidden');
        toast('已记为 ' + k + ' · ' + (TERMS[k] || ''), 1400);
      });
      list.appendChild(b);
    });
    box.classList.remove('hidden');
  }
  window.__termDialogClose = function () {
    var box = $('#term-dialog');
    if (box) box.classList.add('hidden');
  };


  /* ===== 术语翻译：常开开关 + 停稳后才识别 =====
     蓝灯亮 = 开着。翻页/缩放/拖动时只重画已有标签；
     手停下来（默认 1 秒）才去识别这一屏还没算过的页面 —— 连续翻页不触发 OCR。 */
  var termsOn = false;
  var termScanTimer = 0;

  function visibleTermPages() {
    var out = [];
    $$('#spread .page-media').forEach(function (m) {
      var pg = App.pages[Number(m.dataset.pageIdx)];
      if (pg) out.push({ media: m, page: pg });
    });
    return out;
  }

  function scheduleTermScan(ms) {
    clearTimeout(termScanTimer);
    if (!termsOn || App.view !== 'reader') return;
    termScanTimer = setTimeout(function () {
      if (!termsOn || App.view !== 'reader') return;
      visibleTermPages().forEach(function (it) {
        if (termHits[ocrKey(it.page)]) return;         // 算过的直接用缓存
        renderTermLayer(it.media, it.page).catch(function (e) { console.log('TERM err ' + e); });
      });
      paintTerms();
    }, ms == null ? 1000 : ms);
  }

  function updateTermsBtn() {
    var b = $('#btn-terms');
    if (b) b.classList.toggle('on', termsOn);
  }

  var _renderReaderOrig = renderReader;
  renderReader = function () {
    var r = _renderReaderOrig.apply(this, arguments);
    schedulePaint();
    scheduleTermScan(1000);
    return r;
  };

  /* 覆盖层跟着滚动/缩放重画；关着就清空 */
  setInterval(function () {
    if (!termsOn || App.view !== 'reader') { clearTerms(); return; }
    schedulePaint();
  }, 1200);

  var _paintTimer = 0;
  function schedulePaint() {
    clearTimeout(_paintTimer);
    _paintTimer = setTimeout(paintTerms, 120);
  }

  /* 翻页：立刻把缓存里的标签贴上；停稳 1 秒后再识别新页 */
  var _turnOrig = turn;
  turn = function () {
    var r = _turnOrig.apply(this, arguments);
    paintTerms();
    scheduleTermScan(1000);
    return r;
  };

  function termsBusy(on) {
    var b = $('#btn-terms');
    var el = document.getElementById('term-spin');
    if (on && b) {
      if (!el) {
        el = document.createElement('div');
        el.id = 'term-spin';
        document.body.appendChild(el);
      }
      var r = b.getBoundingClientRect();
      el.style.left = (r.left + 6) + 'px';
      el.style.top = (r.top + 6) + 'px';
      el.style.display = 'block';
    } else if (el) {
      el.style.display = 'none';
    }
  }

  /* ===== 术语：屏幕坐标渲染 =====
     一次定位：OCR 给的是页面归一化坐标，这里用 media.getBoundingClientRect()
     换算成屏幕像素，直接画到 fixed 覆盖层上。翻页/缩放只重算矩形，逻辑不变。 */
  var termHits = {};      // pageKey -> hits

  function clearTerms() {
    var ov = document.getElementById('term-overlay');
    if (ov) ov.innerHTML = '';
    $$('.term-layer').forEach(function (n) { n.remove(); });
  }

  function overlayEl() {
    var el = document.getElementById('term-overlay');
    if (!el) {
      el = document.createElement('div');
      el.id = 'term-overlay';
      el.className = 'term-overlay';
      var host = document.getElementById('reader-view') || document.body;
      host.appendChild(el);
    }
    return el;
  }

  function paintTerms() {
    var ov = overlayEl();
    ov.innerHTML = '';
    if (!termsOn || App.view !== 'reader') return;
    /* 页面往上卷到顶栏底下时，页首那几个标签会画到顶栏按钮上。
       把覆盖层裁在顶栏下沿以内：栏背后的谱面本来也看不见，标签跟着藏起来才对。 */
    var bar = document.querySelector('.reader-top');
    var chromeHidden = document.body.classList.contains('reader-chrome-hidden');
    if (bar && !chromeHidden) {
      var br = bar.getBoundingClientRect();
      ov.style.clipPath = 'inset(' + Math.max(0, Math.round(br.bottom)) + 'px 0 0 0)';
    } else {
      ov.style.clipPath = '';      // 顶栏藏起来时不裁，否则页首的术语会跟着消失
    }
    var n = 0;
    $$('#spread .page-media').forEach(function (m) {
      var idx = Number(m.dataset.pageIdx);
      var pg = App.pages[idx];
      if (!pg) return;
      var key2 = ocrKey(pg);
      var hits = termHits[key2];
      if (!hits || !hits.length) return;
      var r = m.getBoundingClientRect();
      if (!r.width || !r.height) return;
      var placed = [];
      hits.forEach(function (h) {
        if (n++ > 30) return;
        var d = document.createElement('span');
        d.className = 'term-tip' + (h.fuzzy ? ' fuzzy' : '') + (h.tempo ? ' tempo' : '');
        d.textContent = h.label;
        var w = Math.max(10, h.w * r.width);
        var ht = Math.max(10, h.h * r.height);
        var left = r.left + h.x * r.width;
        var top = r.top + h.y * r.height;
        d.style.left = left + 'px';
        d.style.top = top + 'px';
        d.style.minWidth = w + 'px';
        d.style.height = ht + 'px';
        d.style.fontSize = Math.max(9, Math.round(ht * 0.8)) + 'px';
        if (h.fuzzy) d.addEventListener('click', function (e) { e.stopPropagation(); openTermDialog(h.t, h.cands || [], d); });
        ov.appendChild(d);
        /* 两个相邻记号离得近时，标签会互相压住：被压的那条往上挪一行（最多三次），
           保证两条都能看清。位置只在绘制时算，不进缓存。 */
        var box = d.getBoundingClientRect();
        for (var k = 0; k < 3; k++) {
          var clash = false;
          for (var pi = 0; pi < placed.length; pi++) {
            var q = placed[pi];
            var ix = Math.min(box.right, q.right) - Math.max(box.left, q.left);
            var iy = Math.min(box.bottom, q.bottom) - Math.max(box.top, q.top);
            if (ix > 2 && iy > 2 &&
                (ix * iy) > 0.3 * Math.min(box.width * box.height, q.width * q.height)) {
              clash = true; break;
            }
          }
          if (!clash) break;
          top -= (box.height + 3);
          d.style.top = top + 'px';
          box = d.getBoundingClientRect();
        }
        placed.push(box);
      });
    });
    console.log('TERM paint chips=' + ov.children.length);
    logTermLabels(ov);
    if (n > 0) termsBusy(false);
  }

  var lastTermLog = '';
  function logTermLabels(ov) {
    var labels = Array.prototype.map.call(ov.children, function (c) { return c.textContent; }).join(' | ');
    if (labels !== lastTermLog) { lastTermLog = labels; console.log('TERM labels :: ' + labels); }
  }

  /* 分块结果合并：左右两块有 12% 重叠，同一行字会各出现一次，按「文字+位置」去重 */
  function mergeTileWords(list) {
    var seen = {}, out = [];
    (list || []).forEach(function (w) {
      var k = String(w.t || '').replace(/\s+/g, '') + '|' +
        Math.round(w.x * 300) + '|' + Math.round(w.y * 300);
      if (seen[k]) return;
      seen[k] = 1;
      out.push(w);
    });
    return out;
  }

  /* 红色手写注音刷白：只动送识别的那份副本，屏幕上的谱面不动 */
  function redClean(ctx, w, h) {
    try {
      var id = ctx.getImageData(0, 0, w, h);
      var px = id.data;
      for (var i = 0; i < px.length; i += 4) {
        var rr = px[i], gg = px[i + 1], bb = px[i + 2];
        if (rr > 110 && rr - gg > 40 && rr - bb > 40) {
          px[i] = 255; px[i + 1] = 255; px[i + 2] = 255;
        }
      }
      ctx.putImageData(id, 0, 0);
    } catch (e) {}
  }

  function finishOcr(shared, words) {
    termsBusy(false);
    var wl = words || [];
    console.log('TERM words=' + wl.length + (wl.length ? ' :: ' +
      wl.slice(0, 10).map(function (w) { return w.t; }).join(' | ') : ''));
    var hits = termsFromWords(wl, shared.zones || null);
    console.log('TERM hits=' + hits.length +
      (shared.zones ? ' zones=' + (shared.zones.lyric ? shared.zones.lyric.length : 0) + ' lyric' : '') +
      ' :: ' + hits.map(function (h) { return h.t + '@' + h.x.toFixed(3) + ',' + h.y.toFixed(3); }).join(' | '));
    termHits[shared.key] = hits.map(toChip);
    ocrCache[shared.key] = termHits[shared.key];
    paintTerms();
  }

  /* 从渲染出来的整页图上找五线谱：
     - 谱线是横贯页面的细黑线 → 每行统计暗像素比例，>50% 的算候选线
     - 连续 5 条、间距均匀（误差 <40%）→ 一行谱表
     - 相邻谱表间距小于 5.5 个谱表高 → 同一系统
     声乐谱一个系统三行谱：第一行唱、后两行钢琴伴奏。
     唱与伴奏之间那条大缝就是歌词区（音译/拼音也在里面），拉丁文一律不标；
     伴奏谱表内外则是记号，照标。 */
  function detectStaffZones(cv, ctx) {
    try {
      var w = cv.width, h = cv.height;
      var data = ctx.getImageData(0, 0, w, h).data;
      var rows = new Float32Array(h);
      for (var y = 0; y < h; y++) {
        var n = 0, base = y * w * 4;
        for (var x = 0; x < w; x += 2) {
          var i = base + x * 4;
          if (data[i] < 120 && data[i + 1] < 120 && data[i + 2] < 120) n++;
        }
        rows[y] = n / (w / 2);
      }
      var lines = [];
      for (var y2 = 0; y2 < h; y2++) {
        if (rows[y2] > 0.45) {
          if (lines.length && y2 - lines[lines.length - 1] <= 2) lines[lines.length - 1] = y2;
          else lines.push(y2);
        }
      }
      if (lines.length < 8) return null;
      /* 用「相邻谱线的中位间距」当基准：小于 1.8 倍的一串算一行谱表。
         比「必须正好 5 条、间距一致」稳 —— 扫描件常有一条线被压掉或糊成两像素。 */
      var gaps = [];
      for (var qi = 1; qi < lines.length; qi++) gaps.push(lines[qi] - lines[qi - 1]);
      gaps.sort(function (a, b) { return a - b; });
      var medGap = gaps[Math.floor(gaps.length / 2)] || 10;
      var staves = [];
      for (var li = 0; li < lines.length;) {
        var grp = [lines[li]];
        while (li + 1 < lines.length && lines[li + 1] - lines[li] < medGap * 1.8) {
          li++;
          grp.push(lines[li]);
        }
        if (grp.length >= 4) {
          staves.push({ top: grp[0], bottom: grp[grp.length - 1], h: grp[grp.length - 1] - grp[0] });
        }
        li++;
      }
      if (staves.length < 4) return null;          // 至少要有一个「唱谱 + 钢琴两行」的系统

      /* 不去猜「系统」：直接找钢琴大谱表——相邻两行谱、间距很近（<2 个谱表高）。
         钢琴大谱表正上方那一行就是演唱谱表，两者之间的大缝就是歌词区。
         这样不会把「两套系统之间的空白」误当成歌词区。 */
      var lyric = [];
      for (var gi2 = 0; gi2 < staves.length - 1; gi2++) {
        var gap = staves[gi2 + 1].top - staves[gi2].bottom;
        var hh = staves[gi2].h;
        if (gap < hh * 2.2 || gap > hh * 9) continue;
        /* 判断这个「大缝」是歌词缝还是系统之间的空白：
           歌词缝下面紧跟着一对贴得很近的钢琴谱表（小缝）；
           系统之间的空白下面，下一个缝也是大的。 */
        if (gi2 + 2 < staves.length) {
          var nextGap = staves[gi2 + 2].top - staves[gi2 + 1].bottom;
          if (nextGap >= staves[gi2 + 1].h * 2.2) continue;
        }
        lyric.push([(staves[gi2].bottom + gap * 0.12) / h, (staves[gi2 + 1].top - gap * 0.12) / h]);
      }

      var total = 0;
      lyric.forEach(function (z) { total += z[1] - z[0]; });
      console.log('TERM staff lines=' + lines.length + ' staves=' + staves.length +
        ' lyric=' + lyric.length + ' cover=' + total.toFixed(2));
      /* 检出来一大片（超过半页）说明谱线判错了：宁可不用，退回按行密度兜底 */
      if (!lyric.length || total > 0.55) return null;
      return { lyric: lyric };
    } catch (e) { return null; }
  }

  function inZones(zones, y) {
    for (var i = 0; i < zones.length; i++) {
      if (y >= zones[i][0] && y <= zones[i][1]) return true;
    }
    return false;
  }

  window.__ocrDone = function (token, words) {
    var ent = ocrPending[token];
    if (!ent) { termsBusy(false); console.log('TERM ocr done (no job) ' + token); return; }
    delete ocrPending[token];
    var shared = ent.job;
    if (ent.tile) {
      /* 分块坐标 → 整页坐标：每块是整页的一块（x0,y0 是像素偏移，PW/PH 是整页像素） */
      var T = ent.tile;
      (words || []).forEach(function (tw) {
        shared.bucket.push({
          t: tw.t,
          x: (T.x0 + tw.x * T.w) / T.PW,
          y: (T.y0 + tw.y * T.h) / T.PH,
          w: (tw.w * T.w) / T.PW,
          h: (tw.h * T.h) / T.PH
        });
      });
      shared.done++;
      if (shared.done < shared.total) return;        // 还有分块没回来
      words = mergeTileWords(shared.bucket);
    }
    finishOcr(shared, words);
  };

  async function ocrTerms(media, page) {
    if (App.prefs.showTerms === false) return;
    if (!window.ScoreStand || typeof window.ScoreStand.ocrPage !== 'function') return;
    var key = ocrKey(page);
    if (ocrTried[key]) return;
    ocrTried[key] = 1;
    var cached = ocrCache[key];
    if (cached) { if (cached.length) { termHits[key] = cached; paintTerms(); } return; }
    console.log('TERM ocr start page=' + page.pageNo);
    termsBusy(true);
    /* 整页一张大图时，ML Kit 的版面分析会把孤立的小记号（p / mf / f）直接丢掉。
       改成「2×2 分块、每块单独送识别」：每个字符的像素翻倍，孤立符号才认得出来；
       块之间留 10% 重叠，拼回去按位置去重。这是按需触发的高清路径，慢一点没关系。 */
    var shared = { key: key, bucket: [], done: 0, total: 0 };
    try {
      var pdfPage = await App.pdfDoc.doc.getPage(page.pageNo);
      var vp = pdfPage.getViewport({ scale: 1 });

      /* 先用一张 900px 小图找谱线 / 歌词区（比在高清图上扫便宜得多） */
      try {
        var zs = 900 / vp.width;
        var zv = pdfPage.getViewport({ scale: zs });
        var zc = document.createElement('canvas');
        zc.width = Math.max(1, Math.round(zv.width));
        zc.height = Math.max(1, Math.round(zv.height));
        var zx = zc.getContext('2d');
        zx.fillStyle = '#fff'; zx.fillRect(0, 0, zc.width, zc.height);
        await pdfPage.render({ canvasContext: zx, viewport: zv }).promise;
        shared.zones = detectStaffZones(zc, zx);
      } catch (e) { shared.zones = null; }

      /* 2 块（左右各半）是这台机器上稳定的并发数：4 块同时送 ML Kit 会有回调不回来。
         页宽 3400 比之前的 2200 高 1.5 倍，小记号的字形像素也够用。 */
      var COLS = 2, ROWS = 1, PAGE_W = 3400, OV = 1.1;
      var view = pdfPage.getViewport({ scale: PAGE_W / vp.width });
      var PW = Math.round(view.width), PH = Math.round(view.height);
      var tw = Math.min(PW, Math.ceil(PW / COLS * OV));
      var th = Math.min(PH, Math.ceil(PH / ROWS * OV));
      var tiles = [];
      for (var r = 0; r < ROWS; r++) {
        for (var c = 0; c < COLS; c++) {
          tiles.push({
            x0: Math.round(c * (PW - tw) / Math.max(1, COLS - 1)),
            y0: Math.round(r * (PH - th) / Math.max(1, ROWS - 1)),
            w: tw, h: th, PW: PW, PH: PH
          });
        }
      }
      shared.total = tiles.length;

      for (var ti = 0; ti < tiles.length; ti++) {
        var t = tiles[ti];
        var cv = document.createElement('canvas');
        cv.width = t.w; cv.height = t.h;
        var ctx = cv.getContext('2d');
        ctx.fillStyle = '#fff'; ctx.fillRect(0, 0, t.w, t.h);
        await pdfPage.render({
          canvasContext: ctx,
          viewport: view,
          transform: [1, 0, 0, 1, -t.x0, -t.y0]
        }).promise;
        redClean(ctx, t.w, t.h);
        var token = 'o' + (++ocrSeq);
        ocrPending[token] = { job: shared, tile: t };
        var ok = ScoreStand.ocrPage(cv.toDataURL('image/jpeg', 0.94), token);
        if (!ok) {
          delete ocrPending[token];
          shared.done++;
          console.log('TERM ocr rejected tile ' + ti + ' page=' + page.pageNo);
        }
      }
      if (shared.done >= shared.total) {     // 全部被拒：桥不在 / 解码失败
        delete ocrTried[key];
        termsBusy(false);
        return;
      }
      /* 原生只有成功回调，失败时可能永远不回来：20 秒兜底，拿已收到的块收尾 */
      setTimeout(function () {
        if (shared.done >= shared.total || !shared.done) return;
        shared.total = shared.done;
        finishOcr(shared, mergeTileWords(shared.bucket));
        console.log('TERM ocr timeout, partial blocks=' + shared.done);
      }, 20000);
    } catch (e) {
      delete ocrTried[key];
      termsBusy(false);
      console.log('TERM ocr err ' + e);
    }
  }

  /* 有文字层的 PDF：直接读文字层 —— 比 OCR 快一个数量级，而且印刷的每个词都在。
     坐标一律用 viewport.convertToViewportRectangle 换算：PDF 的 y 轴朝上、
     页面还可能带 /Rotate，自己写 top = y 会把标签整体挪到半页之外（上一版就栽在这）。 */
  function textWords(pdfPage, view) {
    return pdfPage.getTextContent().then(function (tc) {
      var words = [];
      tc.items.forEach(function (it) {
        var raw = String(it.str || '').trim();
        if (!raw) return;
        var m = it.transform || [1, 0, 0, 1, 0, 0];
        var fs = Math.hypot(m[2], m[3]) || it.height || 10;
        var w = it.width || (raw.length * fs * 0.5);
        var h = it.height || fs;
        var r = view.convertToViewportRectangle([m[4], m[5], m[4] + w, m[5] + h]);
        var bw = Math.abs(r[2] - r[0]), bh = Math.abs(r[3] - r[1]);
        if (!(bw > 0.5 && bh > 0.5)) return;
        words.push({
          t: raw,
          x: Math.min(r[0], r[2]) / view.width,
          y: Math.min(r[1], r[3]) / view.height,
          w: bw / view.width,
          h: bh / view.height
        });
      });
      return words;
    });
  }

  function toChip(h) {
    /* 速度记号：谱面印了拍速就用谱面的（Moderato ♩=46）；
       没印就取教科书区间的中值（中板 ♩≈114），给出一个能直接用的数字。 */
    var label = h.zh;
    if (h.tempo) {
      label += h.bpm ? ' ♩=' + h.bpm
                     : ' ♩≈' + Math.round((h.tempo[0] + h.tempo[1]) / 2);
    }
    console.log('TERM chip t=' + h.t + ' label=' + label + ' bpm=' + (h.bpm || 0) +
      ' tempo=' + (h.tempo ? 'y' : 'n'));
    return { t: h.t, label: label, x: h.x, y: h.y, w: h.w, h: h.h,
             fuzzy: h.fuzzy, cands: h.cands, bpm: h.bpm, tempo: !!h.tempo };
  }

  async function renderTermLayer(media, page) {
    console.log('TERM enter showTerms=' + App.prefs.showTerms + ' kind=' + (page && page.kind) + ' pdf=' + !!App.pdfDoc);
    if (App.prefs.showTerms === false) return;
    if (!media || page.kind !== 'pdf' || !App.pdfDoc) return;
    var key = ocrKey(page);
    if (termHits[key]) { paintTerms(); return; }
    var pdfPage = null;
    try { pdfPage = await App.pdfDoc.doc.getPage(page.pageNo); } catch (e) { return; }
    var view = pdfPage.getViewport({ scale: 1 });
    var words = [];
    try { words = await textWords(pdfPage, view); } catch (e) { words = []; }
    if (!words.length) { ocrTerms(media, page); return; }    // 完全没有文字层（纯扫描件）→ OCR
    var hits = termsFromWords(words);                        // 与 OCR 同一套匹配：拼接、模糊、去重
    console.log('TERM text words=' + words.length + ' hits=' + hits.length + ' :: ' +
      hits.map(function (h) { return h.t + '@' + h.x.toFixed(3) + ',' + h.y.toFixed(3); }).join(' | '));
    /* 有文字层≠有术语：很多扫描件只带「歌词」这一层（扫描仪 OCR 出来的），
       谱面上的 Moderato / dolcissimo 是图形，文字层里根本没有。
       这种页面必须退回 OCR，否则一个字都标不出来——这就是《我怀着满腔热情》第 1 页的样子。 */
    if (!hits.length) { ocrTerms(media, page); return; }
    termHits[key] = hits.map(toChip);
    paintTerms();
  }

  async function paintSharp(media, page, rect, idx) {
    if (!media || !page || !media.isConnected) return;
    var gen = media.__gen || 0;
    var stale = function () {
      return !media.isConnected || (media.__gen || 0) !== gen ||
        (idx != null && media.dataset.pageIdx !== String(idx));
    };
    var scale = sharpScaleFor(page, rect);
    var rounded = Math.round(scale * 100) / 100;
    if (media.__sharpScale === rounded) return;      // 这一档已经清过了
    var token = ++sharpToken;
    var layer = document.createElement('div');
    layer.className = 'sharp-layer';
    var pdfPage = null;
    try {
      if (page.kind === 'pdf') pdfPage = await App.pdfDoc.doc.getPage(page.pageNo);
    } catch (e) { return; }
    if (token !== sharpToken || stale()) return;

    var pw = Math.max(1, Math.round(page.width * scale));
    var ph = Math.max(1, Math.round(page.height * scale));
    /* 画布像素尺寸必须和「真正画进去的内容」同一个基准。
       pdf.js 的 viewport 用 PDF 原生尺寸，page.width 可能来自存档；
       两者不等时内容只填满画布的一角（页面缩在左上角就是这个）。有 pdfPage 就以它为准 */
    if (pdfPage) {
      try {
        var vpBase = pdfPage.getViewport({ scale: 1 });
        pw = Math.max(1, Math.round(vpBase.width * scale));
        ph = Math.max(1, Math.round(vpBase.height * scale));
      } catch (e) {}
    }
    var cols = pw > 1100 ? 2 : 1;
    var rows = ph > 1100 ? 2 : 1;
    var tw = Math.ceil(pw / cols), th = Math.ceil(ph / rows);

    for (var r = 0; r < rows; r++) {
      for (var c = 0; c < cols; c++) {
        if (token !== sharpToken || stale()) { layer.remove(); return; }
        var cv = document.createElement('canvas');
        cv.width = tw; cv.height = th;
        cv.style.position = 'absolute';
        cv.style.left = (c * 100 / cols) + '%';
        cv.style.top = (r * 100 / rows) + '%';
        cv.style.width = (100 / cols) + '%';
        cv.style.height = (100 / rows) + '%';
        cv.style.opacity = '0';
        cv.style.transition = 'opacity 140ms ease';
        try {
          if (pdfPage) {
            var vp = pdfPage.getViewport({ scale: scale });
            var task = pdfPage.render({
              canvasContext: cv.getContext('2d'),
              viewport: vp,
              background: '#ffffff',
              transform: [1, 0, 0, 1, -c * tw, -r * th]
            });
            App.activeRenders.push(task);
            await task.promise;
          } else if (page.kind !== 'blank') {
            var img = await imageFromUrl(page.url);
            cv.getContext('2d').drawImage(img, c * tw, r * th, tw, th, 0, 0, tw, th);
          } else {
            var g = cv.getContext('2d');
            g.fillStyle = '#fff';
            g.fillRect(0, 0, tw, th);
          }
        } catch (e) {
          if (!e || e.name !== 'RenderingCancelledException') { layer.remove(); return; }
          layer.remove(); return;
        }
        layer.appendChild(cv);
        if (!media.querySelector('.sharp-layer')) media.appendChild(layer);
        requestAnimationFrame(function (el) { el.style.opacity = '1'; }.bind(null, cv));
        /* 只有用户在这一屏点过 IA，才顺带把术语算出来；否则翻页时不跑任何识别 */
        if (termsOn) renderTermLayer(media, page);
      }
    }
    if (token !== sharpToken || stale()) { layer.remove(); return; }
    media.__sharpScale = rounded;
    /* 高清块铺满之后再撤掉底下那张速图，中间不会露白 */
    setTimeout(function () {
      if (media.__sharpScale !== rounded) return;
      var coarse = media.querySelector(':scope > .page-bitmap');
      if (coarse) coarse.remove();
    }, 180);
  }

  function upgradeVisible() {
    if (App.view !== 'reader') return;
    var medias = $$('#spread .page-media, #spread-next .page-media');
    medias.forEach(function (media) {
      if (!media.dataset || media.dataset.pageIdx == null) return;
      var page = App.pages[Number(media.dataset.pageIdx)];
      var slot = media.closest('.page-slot');
      if (!page || !slot) return;
      paintSharp(media, page, slotBox(slot), Number(media.dataset.pageIdx)).catch(function () {});
    });
  }

  /* 低清预热：先把前后几页备好，翻页时不用现生成；
     再按顺序把整本铺满，拖胶囊时每一页都是现成的 */
  var lowWarmTimer = 0;
  var lowWarmQueue = [];

  /* 预热让路：翻页后先补高清，用户停下来（220ms 没再翻）才开始铺低清 */
  function scheduleLowWarm(list) {
    lowWarmQueue = list;
    clearTimeout(lowWarmTimer);
    lowWarmTimer = setTimeout(pumpLowWarm, 1400);
  }

  function pumpLowWarm() {
    clearTimeout(lowWarmTimer);
    if (App.view !== 'reader' || !lowWarmQueue.length) return;
    var page = lowWarmQueue.shift();
    ensureLow(page).then(function () {
      lowWarmTimer = setTimeout(pumpLowWarm, 16);
    });
  }

  function warmAround(center, radius) {
    if (App.view !== 'reader' || App.pages.length < 2) return;
    var n = App.pages.length, r = radius || 8, list = [], i;
    for (i = 1; i <= r; i++) if (center + i < n) list.push(App.pages[center + i]);
    for (i = 1; i <= r; i++) if (center - i >= 0) list.push(App.pages[center - i]);
    for (i = 0; i < n; i++) if (i !== center) list.push(App.pages[i]);
    scheduleLowWarm(list);
  }

  /* 位图一律按屏幕分辨率 ×1.15 画，用 canvas 承载（图片也画进 canvas），
     这样内存可预期、也能受像素预算约束 */
  async function renderPageNode(page, rect, collect) {
    await ensurePageBox(page);
    var m = fitFor(page, rect);
    var scale = m.fit * m.dpr * PAGE_RASTER;
    if (!(scale > 0)) scale = m.fit;
    // 单页像素封顶：超大屏 + 3200px 宽的 PDF 不至于一口气吃掉 40MB
    var px = page.width * scale * page.height * scale;
    if (px > PAGE_MAX_PX) scale *= Math.sqrt(PAGE_MAX_PX / px);
    if (page.kind === 'pdf') {
      var pdfPage = await App.pdfDoc.doc.getPage(page.pageNo);
      var viewport = pdfPage.getViewport({ scale: scale });
      var canvas = document.createElement('canvas');
      canvas.width = Math.max(1, Math.round(viewport.width));
      canvas.height = Math.max(1, Math.round(viewport.height));
      var task = pdfPage.render({ canvasContext: canvas.getContext('2d'), viewport: viewport, background: '#ffffff' });
      if (collect) App.activeRenders.push(task);
      try { await task.promise; }
      catch (e) { if (!e || e.name !== 'RenderingCancelledException') throw e; return null; }
      return { kind: 'canvas', el: canvas, w: m.cssW, h: m.cssH };
    }
    if (page.kind === 'blank') {
      var bc = document.createElement('canvas');
      bc.width = Math.max(1, Math.round(page.width * scale));
      bc.height = Math.max(1, Math.round(page.height * scale));
      var bg = bc.getContext('2d');
      bg.fillStyle = '#ffffff';
      bg.fillRect(0, 0, bc.width, bc.height);
      return { kind: 'canvas', el: bc, w: m.cssW, h: m.cssH };
    }
    var img = await imageFromUrl(page.url);
    var c = document.createElement('canvas');
    c.width = Math.max(1, Math.round(page.width * scale));
    c.height = Math.max(1, Math.round(page.height * scale));
    try { c.getContext('2d').drawImage(img, 0, 0, c.width, c.height); }
    catch (e) { return null; }
    return { kind: 'canvas', el: c, w: m.cssW, h: m.cssH };
  }

  /* 同一个页面可能被「当前页 / 预取 / 补高清」同时要一遍。
     按 key 合并在途请求：一次 PDF 渲染只跑一份，谁先要谁等它的结果。 */
  var pendingRender = new Map();

  async function renderPageKeyed(page, rect, collect) {
    // 尺寸是懒加载的：先校正再算 key，键和实际渲染比例才对得上
    await ensurePageBox(page);
    var m = fitFor(page, rect);
    var key = pageKey(page, m.cssW, m.cssH);
    var hit = cacheGet(key);
    if (hit) return Promise.resolve(hit);
    var inflight = pendingRender.get(key);
    if (inflight) return inflight;
    var p = renderPageNode(page, rect, collect).then(function (entry) {
      pendingRender.delete(key);
      if (entry) cachePut(key, entry);
      return entry;
    }, function (err) {
      pendingRender.delete(key);
      throw err;
    });
    pendingRender.set(key, p);
    return p;
  }

  function nodeFromEntry(entry) {
    var node;
    if (entry.kind === 'canvas' && entry.el && !entry.el.isConnected) {
      /* 位图已经在缓存里、又没挂在 DOM 上：直接把这块画布搬过去。
         以前每翻一页都要 drawImage 复制一整页（200 万像素 ×2），
         主线程全花在拷贝像素上，这才是「翻起来卡」的元凶 */
      node = entry.el;
    } else if (entry.kind === 'canvas') {
      node = document.createElement('canvas');
      node.width = entry.el.width;
      node.height = entry.el.height;
      try { node.getContext('2d').drawImage(entry.el, 0, 0); } catch (e) {}
    } else {
      node = entry.el.cloneNode(true);
    }
    node.className = 'page-bitmap';
    node.style.width = entry.w + 'px';
    node.style.height = entry.h + 'px';
    node.draggable = false;
    return node;
  }

  function rememberPage(key, entry) { cachePut(key, entry); }

  /* #spread 带缩放时，槽位的矩形也被一起放大了；量尺寸前先除回去，
     否则每放大一次就按放大后的尺寸重排一次页面 */
  function slotBox(slot) {
    var r = slot.getBoundingClientRect();
    var z = App.zoom > 0 ? App.zoom : 1;
    return { width: r.width / z, height: r.height / z };
  }

  function bitmapOf(media) { return media ? media.querySelector(':scope > .page-bitmap') : null; }

  /* 高清补图队列：只跑一条，避免快速翻页时同时有七八个 PDF 渲染任务
     抢同一个 worker，反而谁都出不来（那几页「挤在一起反应不过来」就是这么来的） */
  function makeMediaShell(m, pageIndex, slot) {
    var w = Math.round(m.cssW), h = Math.round(m.cssH);
    var media = slot && slot.__media;
    if (media && (media.__w !== w || media.__h !== h)) media = null;   // 旋屏 / 尺寸变了才重来
    if (!media) {
      media = document.createElement('div');
      media.className = 'page-media';
      media.__w = w;
      media.__h = h;
      if (slot) slot.__media = media;
    }
    /* 关键：翻页复用同一块容器。以前每翻一页都新建 .page-media，
       它上面挂着 40px 模糊的 box-shadow —— 合成器每帧都得重新烤一次阴影，
       这就是「翻页那一下特别卡」的一大半。节点复用后阴影只在第一帧画一次。 */
    /* 不再在这里清空：旧页要一直留到新页画好，否则中间会有一帧空白 —— 
       那就是翻页时“闪一下”的来源。清空/替换交给 paintPage 的原子交换 */
    media.style.width = m.cssW + 'px';
    media.style.height = m.cssH + 'px';
    if (pageIndex != null) {
      media.setAttribute('data-page', String(pageIndex));
      /* 没有笔迹的页面不建手写层：那是一张 2 倍分辨率、十几 MB 的画布，
         99% 的谱子一个笔记都没有，每翻一页白建两张纯属烧内存 */
      if (pageStrokes(pageIndex).length) attachNoteLayer(media, pageIndex, m.cssW, m.cssH);
    }
    return media;
  }

  /* 画一页。
       placeholder —— 立刻放一张白纸进槽位（开谱扩张用：裁切框里不能是空的）
       hold        —— 位图先画好但不挂进 DOM，等 commitHeld() 再落地（开谱用）
     换页用「原子替换」：新内容先攒在 parts 里，一次性 replaceChildren，
     旧页在这之前一直留在屏幕上 —— 中间不会出现空白帧（那下“闪”就是这么来的）。 */
  async function paintPage(page, slot, token, pageIndex, opts) {
    var o = opts || {};
    await ensurePageBox(page);
    if (token !== App.renderToken) return null;
    var rect = slotBox(slot);
    if (rect.width < 4 || rect.height < 4) return null;
    var m = fitFor(page, rect);
    var key = pageKey(page, m.cssW, m.cssH);
    var media = makeMediaShell(m, pageIndex, slot);

    var parts = [];
    if (pageIndex != null && pageStrokes(pageIndex).length) {
      parts.push(buildNoteLayer(pageIndex, m.cssW, m.cssH));
    }

    var applyParts = function () {
      if (pageIndex != null) {
        media.setAttribute('data-page', String(pageIndex));
        media.dataset.pageIdx = String(pageIndex);
      }
      /* 内容换代：这一屏上没跑完的高清分块任务全部作废，
         否则旧页的清晰块会在新页上补进来，看着就像「翻页没反应」 */
      media.__gen = (media.__gen || 0) + 1;
      media.__sharpScale = 0;
      media.replaceChildren.apply(media, parts);
    };

    /* 翻页落定时，这一屏的节点会被搬进 #spread，原来的 slot 就成了游离节点。
       位图晚到的话还要能「补进现在真正在用的那个槽位」 */
    var commit = function () {
      if (token !== App.renderToken) return false;
      var target = slot;
      if (!target.isConnected) {
        var si = slot.getAttribute('data-slot');
        target = si == null ? null : document.querySelector('#spread .page-slot[data-slot="' + si + '"]');
      }
      if (!target || !target.isConnected) return false;
      applyParts();
      if (target.firstChild !== media) target.replaceChildren(media);
      return true;
    };

    var hold = !!o.hold;
    var land = function () {
      if (hold) { applyParts(); return media; }
      return commit() ? media : null;
    };
    if (hold) media.__commit = commit;

    var cached = cacheGet(key);
    if (cached) {
      parts.push(nodeFromEntry(cached));
      return land();
    }
    var low = await ensureLow(page);
    if (token !== App.renderToken) return null;
    if (low) {
      var img = lowNode(low, m);
      /* 先解码再上场：插进去的那一帧就有内容，不会「灰一帧再出来」 */
      try { await img.decode(); } catch (e) {}
      if (token !== App.renderToken) return null;
      parts.push(img);
      media.dataset.lowKey = key;
      if (!land()) return null;
      scheduleUpgrade();
      return media;
    }
    if (o.placeholder && !hold) {
      if (!commit()) return null;
      var e0 = await renderPageKeyed(page, rect, true);
      if (token !== App.renderToken || !e0 || !media.isConnected) return null;
      if (!bitmapOf(media)) { parts.push(nodeFromEntry(e0)); applyParts(); }
      return media;
    }
    var entry = await renderPageKeyed(page, rect, true);
    if (token !== App.renderToken || !entry) return null;
    parts.push(nodeFromEntry(entry));
    return land();
  }

  /* 兜底：极慢的书还没画完就先亮起来时，槽位里塞一张白纸 ——
     位图到了 replaceChildren 会把它换掉，总比亮出一片底色强 */
  function paperFallback() {
    $$('#spread .page-slot').forEach(function (slot) {
      if (!slot.querySelector('.page-media')) {
        var b = document.createElement('div');
        b.className = 'page-media page-blank';
        slot.replaceChildren(b);
      }
    });
  }

  /* 把 hold 住的位图一次性挂进槽位（开谱交叉淡化前那一步） */
  function commitHeld() {
    var list = App.heldCommits || [];
    App.heldCommits = null;
    list.forEach(function (fn) { try { fn(); } catch (e) {} });
  }

  /* 提前把前后两页渲染好：手指开始拖动时 next spread 已经是有内容的。
     再往后两屏也备着，连续快翻时不至于落到白纸上（缓存有像素预算，放不下会自己淘汰） */
  var prefetchQueue = [];
  var prefetchRunning = false;

  function pumpPrefetch() {
    if (prefetchRunning || !prefetchQueue.length) return;
    var job = prefetchQueue.shift();
    var token = App.renderToken;
    prefetchRunning = true;
    renderPageKeyed(job.page, job.rect, false).then(function (entry) {
      prefetchRunning = false;
      if (entry && token === App.renderToken) cachePut(job.key, entry);
      pumpPrefetch();
    }).catch(function () { prefetchRunning = false; pumpPrefetch(); });
  }

  function prefetchAround() {
    if (!App.currentId || !App.pages.length) return;
    var slots = $$('#spread .page-slot');
    if (!slots.length) return;
    var step = isLandscape() ? 2 : 1;
    prefetchQueue.length = 0;
    var push = function (pi) {
      if (pi == null || pi < 0 || pi >= App.pages.length) return;
      var slot = slots[0];
      var rect = slotBox(slot);
      if (rect.width < 20 || rect.height < 20) return;
      var page = App.pages[pi];
      var m = fitFor(page, rect);
      var key = pageKey(page, m.cssW, m.cssH);
      if (pageCache.has(key)) return;
      prefetchQueue.push({ page: page, rect: rect, key: key });
    };
    // 相邻两屏先来：翻过去就是成品
    [App.index + step, App.index - step].forEach(function (idx) {
      if (idx < 0 || idx >= App.pages.length) return;
      indicesAt(idx).forEach(push);
    });
    // 再往后两屏：排在同一队的后面，快翻时少白一次
    for (var k = 2; k <= 3; k++) {
      [App.index + step * k, App.index - step * k].forEach(function (idx) {
        if (idx < 0 || idx >= App.pages.length) return;
        indicesAt(idx).forEach(push);
      });
    }
    pumpPrefetch();
  }

  /* 重画当前这一屏。
       opts.reset       —— 先把槽位清空（换书 / 首次打开时用）
       opts.placeholder —— 立刻放白纸占位（开谱扩张用：裁切框里不能是空的）
       opts.hold        —— 位图先画好但不挂进 DOM，等 commitHeld() 再落地（开谱用）
     不传 reset 时，旧页会一直留在槽位里，直到新页的位图真的画好才被换掉 ——
     这就是「翻页黑屏」的根治点：中间任何时刻屏幕上都有内容。 */
  async function renderReader(animDir, opts) {
    var o = opts || {};
    var token = ++App.renderToken;
    /* 一有新的翻页，就把「静止后才该做的事」全部取消：
       补高清、预取下一屏、铺低清。它们都很重，跟翻页抢主线程就是那下卡顿 */
    sharpToken++;
    clearTimeout(upgTimer);
    clearTimeout(App.prefetchTimer);
    clearTimeout(lowWarmTimer);
    lowWarmQueue = [];
    App.activeRenders.forEach(function (t) { try { t.cancel(); } catch (e) {} });
    App.activeRenders = [];
    var landscape = isLandscape();
    syncOrientation();
    var idxs = indicesForSpread();

    if (o.reset) {
      $$('.page-slot').forEach(function (slot) { slot.replaceChildren(); });
    }

    var jobs = $$('.page-slot').map(function (slot, i) {
      var idx = idxs[i];
      if (idx == null || idx >= App.pages.length) {
        var empty = slot.querySelector('.page-empty');
        if (!empty) {
          empty = document.createElement('div');
          empty.className = 'page-empty';
          empty.textContent = landscape && i === 1 ? '末页' : '';
          slot.replaceChildren(empty);
        }
        return Promise.resolve();
      }
      return paintPage(App.pages[idx], slot, token, idx, o).catch(function (e) {
        if (token !== App.renderToken) return;
        toast('页面渲染失败：' + (e && e.message ? e.message : '未知错误'));
      });
    });

    var results = await Promise.allSettled(jobs);
    if (token !== App.renderToken) return;
    if (o.hold) {
      App.heldToken = token;
      App.heldCommits = results.map(function (r) {
        return r.status === 'fulfilled' && r.value && r.value.__commit ? r.value.__commit : null;
      }).filter(Boolean);
    }
    updatePageInfo();
    applyTransform();
    highlightThumb();
    if (animDir) animateSpread(animDir);
    clearTimeout(App.prefetchTimer);
    /* 预取是「下一屏」的活，不用抢翻页那一瞬间：翻完 260ms 再开始，
       手感上完全听不出来，但翻页那几帧的主线程就干净了 */
    App.prefetchTimer = setTimeout(prefetchAround, 620);
    scheduleUpgrade();
    warmAround(App.index, 8);
  }

  /* ---------------- 动效 ---------------- */

  var MOTION_EASE = 'cubic-bezier(0.32, 0.72, 0, 1)';
  var MORPH_EASE = 'cubic-bezier(0.4, 0, 0.2, 1)';
  var MOTION_ON = !window.matchMedia || !window.matchMedia('(prefers-reduced-motion: reduce)').matches;

  /* 集合切换的 iOS 推送式过渡：进入右滑、返回左滑、切换淡入 */
  function playEnterAnim() {
    var kind = App.enter;
    App.enter = null;
    if (!kind || !MOTION_ON) return;
    var grid = $('#doc-grid');
    var title = $('#collection-title');
    var sub = $('#collection-subtitle');
    if (!grid) return;
    grid.classList.remove('anim-fwd', 'anim-back', 'anim-fade');
    if (title) title.classList.remove('anim-title');
    if (sub) sub.classList.remove('anim-title');
    void grid.offsetWidth; // 强制回流，保证动画可重复触发
    grid.classList.add('anim-' + kind);
    if (title) title.classList.add('anim-title');
    if (sub) sub.classList.add('anim-title');
    // 动画结束后摘掉类，避免残留的 transform 影响后续合成
    var done = function () {
      grid.classList.remove('anim-fwd', 'anim-back', 'anim-fade');
      if (title) title.classList.remove('anim-title');
      if (sub) sub.classList.remove('anim-title');
    };
    clearTimeout(App.enterTimer);
    App.enterTimer = setTimeout(done, 380);
  }

  function runMotion(el, keyframes, duration, key) {
    if (!MOTION_ON || !el || !el.animate) return;
    var prev = el[key];
    if (prev) { try { prev.cancel(); } catch (e) {} }
    el[key] = el.animate(keyframes, { duration: duration, easing: MOTION_EASE });
  }

  function animateSpread(dir) {
    /* 100ms、单层：只动 #spread 一个元素，位移 90px 封顶 + 淡入。
       以前是两屏同时在动，合成器每帧要处理两张整页纹理，
       时长一长就掉帧；现在这点位移连一帧都省得算 */
    var z = App.zoom > 0 ? App.zoom : 1;
    var distance = Math.min(90, Math.max(40, stageEl.clientWidth * 0.12)) / z;
    /* 只做位移、不做透明度：以前从 0.45 淡入，页刚换上去先灰一下，
       看起来就像“闪”。现在全程 opacity 1，只有方向感 */
    runMotion(spreadEl, [
      { transform: spreadTransform(dir * distance) },
      { transform: spreadTransform(0) }
    ], 100, '_turnAnim');
  }

  /* ---------------- 共享元素过渡：卡片 → 阅读器 ---------------- */

  /* el 传进来就用它：同一本书可能在「最近打开」横条和主网格里各有一份，
     只用 querySelector 会拿到 DOM 顺序靠前的那个（横条），动画起点就跑偏了 */
  function cardRectFor(id, el) {
    var card = el || document.querySelector('[data-card="' + id + '"]');
    if (!card) return null;
    var cover = card.querySelector('.doc-cover') || card;
    var r = cover.getBoundingClientRect();
    if (!r.width || !r.height) return null;
    var img = cover.querySelector('img');
    var bg = '';
    try { bg = window.getComputedStyle(cover).backgroundColor; } catch (e) {}
    return {
      left: r.left, top: r.top, width: r.width, height: r.height,
      // 没有缩略图的书（demo / 封面还没生成）：用卡片自己的底色，起点才不会跳
      thumb: img ? img.src : null, bg: bg
    };
  }

  /* ---------------- 开谱 / 收谱：整块缩略图当遮罩 ----------------

     以前是拿阅读器本身做 clip-path 扩张：每帧重写 inset 裁切，同时改
     left/top/width/height 撑出一圈边界，再给曲谱库挂一个 filter: brightness。
     这三样分别是「整层重裁」「四个布局属性」「离屏滤镜」，只要 PDF 解析占住
     主线程（解压是同步的），动画立刻掉帧 —— 那就是「卡」的来源。

     现在只有一块遮罩：一个铺满整屏的 fixed 层，里面一张 contain 的缩略图，
     靠 transform + border-radius 从卡片那块长到整屏。这两个属性都在合成线程
     上推进，主线程去解析 PDF 也推得动；遮罩后面同步渲染阅读器，画好之后只做
     一次 opacity 交叉。退出反向：整块遮罩缩回卡片，全程不碰排版。 */

  var COVER_OPEN_MS = 420;
  var COVER_CLOSE_MS = 340;
  var COVER_FADE_MS = 180;
  /* 前后都留了加速段：曲线太陡（原来那版前 1/4 就跑完 9 成）看起来像「一下弹开」，
     看不出矩形在长大；这条在 340ms 里把「小 → 大」均匀摊开，末段再软收 */
  var COVER_EASE = 'cubic-bezier(0.5, 0, 0.18, 1)';   /* 慢-快-慢：开/关缩略图都用这一条 */
  var COVER_RADIUS = 7;       // 与 .doc-cover 一致：起点那一帧四角严丝合缝

  /* 遮罩层：整屏容器，背景就是阅读器底色。缩到卡片那块时背景一起被缩掉，
     露出来的正好是卡片自己的封面，所以起点和卡片完全重合 */
  function coverLayer(src, bg) {
    var el = document.createElement('div');
    el.className = 'cover-morph';
    if (bg) el.style.background = bg;
    var list = Array.isArray(src) ? src : (src ? [src] : []);
    // 横屏是两页并排：一张图盖不满整屏，左右各放一张，交叉时右边不会「凭空冒出来」
    var count = isLandscape() ? 2 : 1;
    for (var i = 0; i < count; i++) {
      var node = null;
      src = list[i] || list[0] || null;
      if (src && src.tagName === 'CANVAS') {
        // cloneNode 只复制属性、不复制位图内容，得重新画一遍
        node = document.createElement('canvas');
        node.width = src.width; node.height = src.height;
        try { node.getContext('2d').drawImage(src, 0, 0); } catch (e) { node = null; }
      } else if (src) { node = new Image(); node.src = src; }
      if (!node) continue;
      node.className = 'cover-morph-paper';
      node.setAttribute('alt', '');
      el.appendChild(node);
    }
    document.body.appendChild(el);
    return el;
  }

  /* 铺满整屏 → 某个矩形：transform-origin 是 0 0，左上角跟着 translate 走 */
  /* 把卡片的位置换算成「动画层的位移 + 缩放」。
   *
   *  关键：不要假设动画层正好贴在视口原点 (0,0)、尺寸等于 innerWidth/innerHeight。
   *  它挂在 body 下，WebView 的安全区、缩放、状态栏都可能让它整体偏一个固定量
   *  （表现就是动画从卡片上方一点点开始，结束时又「闪」回原位）。
   *  所以先把它自己的 transform 清掉量一次，用这个真实基准去算偏移 —— 偏移从哪来都能抵消。 */
  function coverMatrix(rect, layer) {
    var base = null;
    if (layer) {
      var prev = layer.style.transform;
      layer.style.transform = 'none';
      var lr = layer.getBoundingClientRect();
      if (lr.width > 1 && lr.height > 1) {
        base = { left: lr.left, top: lr.top, width: lr.width, height: lr.height };
      }
      layer.style.transform = prev;
    }
    if (!base) {
      base = { left: 0, top: 0, width: window.innerWidth || 1, height: window.innerHeight || 1 };
    }
    var W = Math.max(1, base.width), H = Math.max(1, base.height);
    var sx = Math.max(1e-4, rect.width / W), sy = Math.max(1e-4, rect.height / H);
    return {
      sx: sx, sy: sy,
      text: 'translate3d(' + (rect.left - base.left).toFixed(2) + 'px,' +
        (rect.top - base.top).toFixed(2) + 'px,0) scale(' + sx.toFixed(5) + ',' + sy.toFixed(5) + ')'
    };
  }

  /* 元素被 scale 了，border-radius 也跟着放大：起点想要 r 的视觉圆角，
     写在样式里就得是 r / scale。

     这个值是**常数**，动画期间不动 —— 动 border-radius 等于每帧重烤整块遮罩，
     dpr3 的手机上直接掉到 20 多帧。代价是「圆角随放大一起长」：
     起点正好是卡片的 7px，中途看起来就是一块圆角矩形在长大（要的就是这个感觉），
     到终点会长到 7/sx ≈ 42px，所以这里压了个 16px 的上限：
     铺满时纸面离边才 18px，圆角再大就会啃掉纸角 */
  var COVER_RADIUS_MAX = 16;
  function coverRadiusCss(m, px) {
    var rx = Math.min(px / m.sx, COVER_RADIUS_MAX);
    var ry = Math.min(px / m.sy, COVER_RADIUS_MAX);
    return rx.toFixed(2) + 'px / ' + ry.toFixed(2) + 'px';
  }

  /* 当前页的缩略图：直接从屏幕上那张已经画好的位图缩一张，
     零 PDF 渲染、零 base64 编码，几毫秒 */
  /* 当前屏上每一页（横屏两页）各缩一张：收谱时遮罩左右各盖一页，
     缩回去的过程中内容与正在看的那一屏一致，不会左右张冠李戴 */
  function currentPageImages() {
    var out = [];
    $$('#spread .page-media').forEach(function (media) {
      var bmp = media.querySelector('.page-bitmap');
      if (!bmp || !bmp.width) return;
      var w = Math.min(420, bmp.width);
      var h = Math.max(1, Math.round(w * bmp.height / bmp.width));
      var c = document.createElement('canvas');
      c.width = w; c.height = h;
      try { c.getContext('2d').drawImage(bmp, 0, 0, w, h); out.push(c); } catch (e) {}
    });
    if (out.length) return out;
    var doc = findDoc(App.currentId);
    return doc && doc.thumb ? [doc.thumb] : [];
  }

  /* 控件错峰浮出：先看到纸，再看到上下栏（收起时反向淡没） */
  /* 顶部工具栏从上方慢慢滑下、底部工具栏从下方慢慢升上来，同时渐入 */
  function fadeReaderChrome(delay, duration, fadeOut) {
    $$('#reader-view .reader-bar').forEach(function (bar) {
      if (!bar.animate) return;
      var isTop = bar.classList.contains('reader-top');
      var off = isTop ? -28 : 28;
      var a = bar.animate(fadeOut
        ? [{ opacity: 1, transform: 'translateY(0)' }, { opacity: 0, transform: 'translateY(' + (-off * 0.5) + 'px)' }]
        : [{ opacity: 0, transform: 'translateY(' + off + 'px)' }, { opacity: 1, transform: 'translateY(0)' }],
        { duration: duration, delay: delay, easing: 'cubic-bezier(0.22, 1, 0.36, 1)', fill: 'both' });
      a.onfinish = function () { try { a.cancel(); } catch (e) {} };
    });
  }

  /* 起遮罩：首帧就落位，然后交给合成线程。
     返回的 when() 在遮罩铺满（或兜底超时）之后才回调，用来安排交叉淡化 */
  function openCover(origin) {
    var layer = coverLayer(origin.thumb, origin.bg);
    var m = coverMatrix(origin, layer);
    var r = Math.max(0, Math.min(COVER_RADIUS, origin.width / 2, origin.height / 2));
    var startT = m.text;
    var startR = coverRadiusCss(m, r);
    layer.style.transform = startT;
    layer.style.borderRadius = startR;

    var settled = false;
    var waiters = [];
    var timer = 0;
    function settle() {
      if (settled) return;
      settled = true;
      clearTimeout(timer);
      waiters.splice(0).forEach(function (fn) { fn(); });
    }

    var anim = null;
    if (MOTION_ON && layer.animate) {
      /* 先让遮罩画出一帧再起动画：这块整屏图层第一次成层要把位图传上去，
         那笔开销正好压在动画头两帧上，看起来就是「起步顿一下」。
         等两帧（遮罩已经可见、和卡片严丝合缝）再动，代价只是晚 16ms 起步 */
      requestAnimationFrame(function () {
        requestAnimationFrame(function () {
          if (!layer.isConnected) { settle(); return; }
          /* 只动 transform：圆角是常数（见 .cover-morph 的注释），
             一旦把 borderRadius 也塞进关键帧，合成线程每帧都要整块重烤，
             dpr3 的手机上直接掉到 20 多帧 */
          anim = layer.animate([
            { transform: startT },
            { transform: 'translate3d(0,0,0) scale(1,1)' }
          ], { duration: COVER_OPEN_MS, easing: COVER_EASE, fill: 'both' });
          anim.onfinish = settle;
        });
      });
      // onfinish 被系统打断时不保证来，留个兜底，别让阅读器一直被盖着
      timer = setTimeout(settle, COVER_OPEN_MS + 220);
    } else {
      layer.style.transform = 'translate3d(0,0,0) scale(1,1)';
      settle();
    }
    return {
      el: layer,
      when: function (fn) { if (settled) fn(); else waiters.push(fn); }
    };
  }

  /* 等「画面静止」的一小段时间，再继续。
     不能写死 rAF×2：@60Hz 两帧是 33ms，@120Hz 只有 16.6ms ——
     高刷屏上那点时间不够位图落地 + 纹理上传（20~30ms），卡顿会重新漏到动画里。
     按时间等，两种刷新率都有足够窗口，且高刷屏不会白等太久。 */
  function settleWindow(ms, fn) {
    var t0 = performance.now();
    (function tick() {
      requestAnimationFrame(function () {
        if (performance.now() - t0 >= ms) fn();
        else tick();
      });
    })();
  }

  /* 遮罩铺满之后换阅读器：终点姿态和阅读器完全一致，只淡 opacity */
  function fadeCoverOut(layer, onDone) {
    var finished = false;
    function done() {
      if (finished) return;
      finished = true;
      if (layer && layer.parentNode) layer.parentNode.removeChild(layer);
      if (onDone) onDone();
    }
    if (layer && MOTION_ON && layer.animate) {
      var a = layer.animate([{ opacity: 1 }, { opacity: 0 }],
        { duration: COVER_FADE_MS, easing: 'linear', fill: 'both' });
      a.onfinish = done;
    }
    setTimeout(done, COVER_FADE_MS + 130);
  }

  /* 收谱：整块遮罩从整屏缩回卡片，圆角 0 → 7。
     遮罩插进文档先画一帧、再藏阅读器，所以「藏 reader 露出曲谱库」这一步
     永远不会被看见 */
  function morphClose(id, done) {
    var reader = $('#reader-view');
    var lib = $('#library-view');
    /* 优先用打开时记下的位置：那就是用户点的那张卡。
       重新 querySelector 可能取到「最近打开」横条里的另一份，收谱会飞到错误的地方。 */
    var origin = (App.transitionOrigin && App.transitionOrigin.width)
      ? App.transitionOrigin
      : cardRectFor(id);
    var finished = false;
    function finish() {
      if (finished) return;
      finished = true;
      if (reader) { reader.style.opacity = ''; reader.style.zIndex = ''; }
      showView('library');
      App.readerPushed = false;
      App.transitionOrigin = null;
      if (done) done();
    }
    if (!MOTION_ON || !origin || !origin.width || !origin.height || !reader) { finish(); return; }
    /* 那张卡已经滚出视口了（比如用户停在很后面才返回）：
       起点在屏幕外，动画看起来就是「从空白处飞回来」。这种时候直接切更干净 */
    if (origin.left + origin.width < 0 || origin.top + origin.height < 0 ||
        origin.left > (window.innerWidth || 0) || origin.top > (window.innerHeight || 0)) {
      finish();
      return;
    }

    var layer = coverLayer(currentPageImages(), null);
    layer.style.transform = 'translate3d(0,0,0) scale(1,1)';
    lib.classList.add('active');

    var m = coverMatrix(origin, layer);
    var r = Math.max(0, Math.min(COVER_RADIUS, origin.width / 2, origin.height / 2));
    // 半径一次性按终点的 scale 换算好，全程不动：收尾那一刻正好是卡片的 7px
    layer.style.borderRadius = coverRadiusCss(m, r);
    var removed = false;
    function end() {
      if (removed) return;
      removed = true;
      if (layer.parentNode) layer.parentNode.removeChild(layer);
      finish();
    }

    requestAnimationFrame(function () {
      if (reader) reader.style.opacity = '0';
      if (!layer.animate) { end(); return; }
      // 再等一帧，让这块整屏遮罩先画出来，动画才不会被「首次成层」拖慢
      requestAnimationFrame(function () {
        var a = layer.animate([
          { transform: 'translate3d(0,0,0) scale(1,1)' },
          { transform: m.text }
        ], { duration: COVER_CLOSE_MS, easing: COVER_EASE, fill: 'both' });
        a.onfinish = end;
      });
      setTimeout(end, COVER_CLOSE_MS + 180);
    });
  }

  /* ---------------- 滑动翻页 ---------------- */

  function indicesAt(index) {
    var n = App.pages.length;
    if (!n) return [];
    if (isLandscape()) {
      var left = index - (index % 2);
      return [left, left + 1];
    }
    return [index];
  }

  var turnState = null;

  function cancelTurn() {
    if (!turnState) return;
    var st = turnState;
    turnState = null;
    st.dead = true;
    clearTimeout(st.finishTimer);
    /* 动画必须一起取消：否则它带着 fill:forwards 继续覆盖 inline transform，
       手指怎么拖屏幕都不动 */
    if (st.anim1) { try { st.anim1.cancel(); } catch (e) {} }
    if (st.anim2) { try { st.anim2.cancel(); } catch (e) {} }
    // 取消翻页时保留当前的缩放姿态（双指接管时不能把放大状态一起清掉）
    applyTransform();
    if (st.nextSpread && st.nextSpread.parentNode) st.nextSpread.remove();
  }

  /* ---------------- 阅读会话 ----------------
     折叠屏从外屏切到内屏时，部分 ROM 会重建 Activity / WebView（configChanges 未必拦得住），
     页面一重载就退回曲谱库。这里把「正在读哪本、第几页」写进 localStorage，
     重载后 5 分钟内自动接回原来的页；正常退出阅读器会清掉，
     所以下次冷启动不会莫名其妙跳进某本谱子。 */
  var SESSION_KEY = 'scorestand.session';
  var SESSION_TTL = 5 * 60 * 1000;

  function saveSession() {
    if (!App.currentId || !App.pages.length) return;
    try {
      localStorage.setItem(SESSION_KEY, JSON.stringify({
        id: App.currentId, index: App.index, at: Date.now()
      }));
    } catch (e) {}
  }

  function clearSession() {
    try { localStorage.removeItem(SESSION_KEY); } catch (e) {}
  }

  function restoreSession() {
    var raw = null;
    try { raw = localStorage.getItem(SESSION_KEY); } catch (e) { return false; }
    if (!raw) return false;
    var s = null;
    try { s = JSON.parse(raw); } catch (e) {}
    if (!s || !s.id || !(Date.now() - (s.at || 0) < SESSION_TTL)) { clearSession(); return false; }
    var doc = findDoc(s.id);
    if (!doc) { clearSession(); return false; }
    doc.lastPage = s.index || 0;
    openDoc(s.id, null);
    return true;
  }

  function scheduleSave() {
    clearTimeout(App.saveTimer);
    saveSession();
    App.saveTimer = setTimeout(function () {
      var doc = findDoc(App.currentId);
      if (!doc) return;
      doc.lastPage = App.index;
      doc.updatedAt = Date.now();
      persistDoc(doc);
    }, 350);
  }

  /* 一次跳 N 页：不做「纸跟手」的双屏拖动，直接落页 + 一段很短的换页动画 */
  function jumpTurn(dir, pages) {
    var n = App.pages.length;
    if (!n) return;
    var step = isLandscape() ? 2 : 1;
    var next = App.index + dir * step * Math.max(1, pages || 1);
    next = clamp(next, 0, n - 1);
    if (isLandscape()) next -= next % 2;
    if (next === App.index) {
      toast(dir > 0 ? '已经是最后一页' : '已经是第一页', 900);
      return;
    }
    cancelTurn();
    App.index = next;
    renderReader(dir);
    highlightThumb();
    scheduleSave();
    paintBadge();
  }

  function turn(delta) {
    if (!App.pages.length) return;
    var n = App.pages.length;
    var step = isLandscape() ? 2 : 1;
    var dir = delta > 0 ? 1 : -1;
    var next = App.index + dir * step;
    if (next < 0 || next >= n) { toast(dir > 0 ? '已经是最后一页' : '已经是第一页', 900); return; }
    // 上一屏还在收尾滑动时先收干净，再起新的一屏
    cancelTurn();
    App.index = next;
    // 翻页不主动弹上下栏：只有点击画面中部才切换
    // 旧页一直留着，直到新页位图真的画好才换掉，中间不会空
    renderReader(dir);
    highlightThumb();
    scheduleSave();
    paintBadge();
  }

  function zoomBy(delta) {
    var before = App.zoom;
    App.zoom = clamp(App.zoom + delta, 0.5, 3.5);
    if (App.zoom <= 1.03) {
      App.zoom = 1; App.panX = 0; App.panY = 0;
    } else {
      // 以跨页中心为基点放大，平移量同比放大后才不会「越缩越偏」
      var r = App.zoom / before;
      App.panX *= r; App.panY *= r;
      clampPan();
    }
    applyTransform();
    showReaderChrome(true);
    scheduleUpgrade();
  }

  /* ---------------- 页面总览 ----------------

     缩略图以前是「打开就 requestIdleCallback 把整本渲完 + toDataURL」：
     一本几十页的谱子会在同一批空闲回调里连做几十次 PDF 渲染和 JPEG 编码，
     主线程直接堵死（第一次打开卡住）；之后每次命中缓存又把 img 重新塞进
     innerHTML，节点重建 + 图片解码就是那下「闪」。

     现在：
       · 只渲滚到眼前的那几张（IntersectionObserver，滚动时再补）
       · 一张一帧，串行排队，主线程始终有喘息
       · 缓存里直接放 canvas，不再 base64 编码再解码回图片
       · 屏幕上有现成位图的页，直接从位图缩一张，零渲染
       · 面板滑上来 340ms 期间先摆骨架，落定后 160ms 淡入 */

  var thumbToken = 0;
  var thumbIO = null;
  var thumbQueue = [];
  var thumbActive = 0;     // 正在渲的张数（原来是 1，一本 160 页要串行 6~8 秒）
  var thumbTimer = 0;
  var thumbSweep = 0;
  var thumbRetry = {};
  var THUMB_W = 170;
  var THUMB_PARALLEL = 2;   // 渲染已经在 pdf.js 的 worker 线程上，两路并发是安全的  // 三路并发：pdf.js 每页是独立任务，互不干扰
  var THUMB_MAX = 200;     // attachThumb 改成「移动」之后，缓存和 DOM 共用同一张画布，
                           // 不再是一份缓存 + 一份 DOM 拷贝，200 张约 26MB

  function thumbKey(i) {
    var p = App.pages[i];
    var id = !p ? 'x'
      : (p.kind === 'pdf' ? 'p' + p.pageNo
        : (p.kind === 'blank' ? 'b' : 'i' + p.url));
    return (App.currentId || '') + ':' + id;
  }

  /* ---------------- 页面总览：多选 ---------------- */
  var thumbSelect = { on: false, ids: {} };

  function thumbSelCount() { return Object.keys(thumbSelect.ids).length; }
  function syncThumbSelectUI() {
    var n = thumbSelCount();
    var title = $('#overview-title'); if (title) title.textContent = thumbSelect.on ? '已选 ' + n + ' 页' : '页面总览';
    var cnt = $('#overview-count'); if (cnt) cnt.classList.toggle('hidden', thumbSelect.on);
    var all = $('#btn-thumb-all'), del = $('#btn-thumb-del');
    if (all) all.classList.toggle('hidden', !thumbSelect.on);
    if (del) del.classList.toggle('hidden', !thumbSelect.on || n === 0);
    var b = $('#btn-thumb-select');
    if (b) b.classList.toggle('on', thumbSelect.on);
    $$('#thumb-list .thumb-item').forEach(function (el) {
      el.classList.toggle('sel', !!thumbSelect.ids[el.getAttribute('data-thumb')]);
    });
  }
  function setThumbSelectMode(on) {
    thumbSelect.on = !!on;
    if (on) {
      thumbSelect.ids = {};
      var cur = String(App.index);
      thumbSelect.ids[cur] = 1;   // 默认选中当前页，少点一次
    } else {
      thumbSelect.ids = {};
    }
    closeThumbMenu();
    syncThumbSelectUI();
  }
  function toggleThumbSelect(i) {
    var k = String(i);
    if (thumbSelect.ids[k]) delete thumbSelect.ids[k]; else thumbSelect.ids[k] = 1;
    syncThumbSelectUI();
  }

  async function deleteSelectedPages() {
    var doc = findDoc(App.currentId);
    if (!doc) return;
    var idx = Object.keys(thumbSelect.ids).map(Number).filter(function (x) { return x >= 0; }).sort(function (a, b) { return a - b; });
    if (!idx.length) { toast('先选择要删除的页面', 1200); return; }
    var total = pageSeqOf(doc).length;
    if (total - idx.length < 1) { toast('至少留一页', 1400); return; }
    openConfirm({
      title: '删除 ' + idx.length + ' 页',
      text: '删除后可以用撤销（↶）恢复。', confirmLabel: '删除', destructive: true,
      onConfirm: function () { doDeleteSelected(doc, idx); }
    });
  }

  async function doDeleteSelected(doc, idx) {
    try {
      var before = snapshotDocState(doc);
      var seq = pageSeqOf(doc);
      var keep = [], map = {};
      for (var i = 0; i < seq.length; i++) {
        if (idx.indexOf(i) >= 0) continue;
        map[i] = keep.length; keep.push(seq[i]);
      }
      doc.pages = keep;
      var notes = {};
      Object.keys(doc.notes || {}).forEach(function (k) {
        var oi = Number(k);
        if (map[oi] !== undefined) notes[String(map[oi])] = doc.notes[k];
      });
      doc.notes = notes;
      if (Array.isArray(doc.bookmarks)) {
        doc.bookmarks = doc.bookmarks.filter(function (bk) { return bk && map[bk.i] !== undefined; })
          .map(function (bk) { return { i: map[bk.i], label: bk.label, at: bk.at }; });
      }
      if (typeof doc.lastPage === 'number') doc.lastPage = map[doc.lastPage] !== undefined ? map[doc.lastPage] : 0;
      doc.updatedAt = Date.now();
      await persistDoc(doc);
      var after = snapshotDocState(doc);
      pushAction('删除 ' + idx.length + ' 页',
        function () { return restoreDocState(doc, before); },
        function () { return restoreDocState(doc, after); });
      App.notes = doc.notes || {};
      App.noteUndo = [];
      App.pages = await loadPages(doc);
      App.index = clamp(map[App.index] !== undefined ? map[App.index] : 0, 0, Math.max(0, App.pages.length - 1));
      setThumbSelectMode(false);
      syncReaderMeta();
      renderReader(null);
      renderThumbList();
      highlightThumb();
      scheduleSave();
      toast('已删除 ' + idx.length + ' 页', 1400);
    } catch (e) {
      toast('删除失败：' + (e && e.message ? e.message : '未知错误'), 2400);
    }
  }

  (function bindThumbSelect() {
    var b = $('#btn-thumb-select');
    if (b) {
      b.innerHTML = icon('select');
      b.addEventListener('click', function () { setThumbSelectMode(!thumbSelect.on); });
    }
    var all = $('#btn-thumb-all');
    if (all) all.addEventListener('click', function () {
      thumbSelect.ids = {};
      for (var i = 0; i < App.pages.length; i++) thumbSelect.ids[String(i)] = 1;
      syncThumbSelectUI();
    });
    var del = $('#btn-thumb-del');
    if (del) del.addEventListener('click', deleteSelectedPages);
    var closeBtn = $('#btn-close-overview');
    if (closeBtn) closeBtn.addEventListener('click', function (e) {
      if (thumbSelect.on) { e.stopImmediatePropagation(); e.preventDefault(); setThumbSelectMode(false); }
    }, true);
  })();

  function renderThumbList() {
    thumbToken++;
    thumbQueue.length = 0;
    thumbActive = 0;
    thumbRetry = {};
    clearTimeout(thumbTimer);
    clearTimeout(thumbSweep);
    if (thumbIO) { try { thumbIO.disconnect(); } catch (e) {} thumbIO = null; }
    var list = $('#thumb-list');
    if (!list) return;
    list.innerHTML = App.pages.map(function (p, i) {
      var blank = p.kind === 'blank' ? ' blank' : '';
      return '<button class="thumb-item' + blank + '" data-thumb="' + i + '" type="button">' +
        '<span class="thumb-frame"><span class="thumb-sk"></span></span>' +
        '<span class="thumb-foot"><span class="thumb-num">' + (i + 1) + '</span></span>' +
        '</button>';
    }).join('');
    var oc = $('#overview-count');
    if (oc) oc.textContent = App.pages.length + ' 页';
    syncThumbBookmarks();
    $$('#thumb-list [data-thumb]').forEach(function (btn) {
      btn.addEventListener('click', function (e) {
        /* 长按刚触发过（菜单已弹出）：这次松手不当作跳转 */
        if (document.getElementById('thumb-menu')) { closeThumbMenu(); return; }
        if (Date.now() - (App.longPressAt || 0) < 700) return;
        var target = Number(btn.getAttribute('data-thumb'));
        if (App.coverPick) { pickCoverFor(App.coverPick.id, target); return; }
        if (thumbSelect.on) { toggleThumbSelect(target); return; }
        var dir = target === App.index ? 0 : (target > App.index ? 1 : -1);
        App.index = target;
        App.zoom = 1; App.panX = 0; App.panY = 0;
        closeOverview();
        renderReader(dir); highlightThumb(); scheduleSave();
      });
    });
    bindThumbPress();
    /* 头几张直接排队：IntersectionObserver 在容器高度为 0、或刚显示出来的那一帧
       可能一帧都不回调，靠它兜底会看到一屏灰框 */
    for (var q = 0; q < Math.min(16, App.pages.length); q++) enqueueThumb(q, true);
    /* 首屏排完之后，后台把**剩下的全部**补齐 —— 不这么做的话，只有滚到眼前的才会渲，
       快速滑到中间那一屏会一直是骨架。放到队尾，滚动的优先级仍然更高。 */
    /* 不做后台全量补全：一本 164 页要 30 秒，而且会和眼前这几页抢渲染。
       只渲可见范围（IntersectionObserver + 较大预读边距），滚到哪儿补到哪儿，
       正常使用不会被"等它全部生成完"卡住。 */
    if ('IntersectionObserver' in window) {
      thumbIO = new IntersectionObserver(function (entries) {
        entries.forEach(function (en) {
          if (en.isIntersecting) enqueueThumb(Number(en.target.getAttribute('data-thumb')), true);
        });
      }, { root: list, rootMargin: '520px 0px' });
      $$('[data-thumb]').forEach(function (b) { thumbIO.observe(b); });
    } else {
      for (var i = 0; i < App.pages.length; i++) enqueueThumb(i);
    }
    highlightThumb();
  }

  function enqueueThumb(i, front) {
    if (!(i >= 0) || !App.pages[i]) return;
    var k = thumbKey(i);
    if (App.thumbCache[k]) { attachThumb(i, App.thumbCache[k]); return; }
    if (thumbQueue.indexOf(i) < 0) { if (front) thumbQueue.unshift(i); else thumbQueue.push(i); }
    pumpThumbs();
  }

  function pumpThumbs() {
    while (thumbActive < THUMB_PARALLEL && thumbQueue.length) {
      var i = thumbQueue.shift();
      var key = thumbKey(i);
      if (App.thumbCache[key]) { attachThumb(i, App.thumbCache[key]); continue; }
      startThumb(i, key);
    }
  }

  function startThumb(i, key) {
    thumbActive++;
    var token = thumbToken;
    ensureThumbCanvas(i).then(function (cv) {
      thumbActive--;
      if (token === thumbToken && cv) {
        App.thumbCache[key] = cv;
        trimThumbCache();
        attachThumb(i, cv);
      }
      if (thumbQueue.length) thumbTimer = setTimeout(pumpThumbs, 0);   // 让浏览器先画这一帧，再渲下一张
    }, function () {
      thumbActive--;
      /* 失败一次不算数：重排回队尾，最多试两轮，避免某一页永远停在骨架 */
      var tries = (thumbRetry[i] || 0);
      if (token === thumbToken && tries < 2) {
        thumbRetry[i] = tries + 1;
        setTimeout(function () { enqueueThumb(i, false); }, 200 + tries * 400);
      }
      if (thumbQueue.length) thumbTimer = setTimeout(pumpThumbs, 40);
    });
  }

  function trimThumbCache() {
    var keys = Object.keys(App.thumbCache);
    for (var i = 0; i < keys.length - THUMB_MAX; i++) delete App.thumbCache[keys[i]];
  }

  function attachThumb(i, src) {
    var btn = $('[data-thumb="' + i + '"]');
    if (!btn || !src) return;
    var frame = btn.querySelector('.thumb-frame');
    if (!frame || frame.querySelector('canvas,img')) return;
    var node;
    if (src.tagName === 'CANVAS') {
      /* 直接把缓存那张画布挪进 DOM：复制一份的话，同一张图在内存里会存两遍 */
      node = src;
    } else {
      node = document.createElement('img');
      node.src = src;
    }
    node.className = 'thumb-img';
    var sk = frame.querySelector('.thumb-sk');
    if (sk) sk.remove();
    frame.appendChild(node);
    // 下一帧再上透明度：先让它完成首次绘制，淡入不会读到一张空白位图
    requestAnimationFrame(function () { node.classList.add('in'); });
  }

  /* 当前屏上的页已经有位图了：直接缩一张，瞬间就有图，不碰 PDF */
  function thumbFromOnScreen(i) {
    var media = document.querySelector('#spread .page-media[data-page="' + i + '"]');
    var bmp = media ? media.querySelector('.page-bitmap') : null;
    if (!bmp || !bmp.width || !bmp.height) return null;
    var w = THUMB_W;
    var h = Math.max(1, Math.round(w * bmp.height / bmp.width));
    var c = document.createElement('canvas');
    c.width = w; c.height = h;
    try { c.getContext('2d').drawImage(bmp, 0, 0, w, h); } catch (e) { return null; }
    return c;
  }

  function ensureThumbCanvas(i) {
    var page = App.pages[i];
    if (!page) return Promise.resolve(null);
    if (page.kind === 'blank') {
      var bc = document.createElement('canvas');
      bc.width = THUMB_W;
      bc.height = Math.max(1, Math.round(THUMB_W * (page.height || 842) / (page.width || 595)));
      var bg = bc.getContext('2d');
      bg.fillStyle = '#ffffff';
      bg.fillRect(0, 0, bc.width, bc.height);
      return Promise.resolve(bc);
    }
    var onScreen = thumbFromOnScreen(i);
    if (onScreen) return Promise.resolve(onScreen);
    if (page.kind === 'pdf' && App.pdfDoc) {
      return ensurePageBox(page).then(function () {
        return App.pdfDoc.doc.getPage(page.pageNo);
      }).then(function (pdfPage) {
        var vp = pdfPage.getViewport({ scale: 1 });
        var view = pdfPage.getViewport({ scale: THUMB_W / vp.width });
        var w = Math.max(1, Math.round(view.width));
        var h = Math.max(1, Math.round(view.height));
        var c = document.createElement('canvas');
        c.width = w; c.height = h;
        return pdfPage.render({ canvasContext: c.getContext('2d'), viewport: view, background: '#ffffff' })
          .promise.then(function () { return c; });
      });
    }
    return imageFromUrl(page.url).then(function (im) {
      var c = document.createElement('canvas');
      c.width = THUMB_W;
      c.height = Math.max(1, Math.round(THUMB_W * (im.naturalHeight || 1) / (im.naturalWidth || 1)));
      c.getContext('2d').drawImage(im, 0, 0, c.width, c.height);
      return c;
    });
  }

  function highlightThumb() {
    var active = null;
    $$('[data-thumb]').forEach(function (btn) {
      var on = Number(btn.getAttribute('data-thumb')) === App.index;
      btn.classList.toggle('active', on);
      if (on) active = btn;
    });
    // 只滚动总览列表自身：面板隐藏时不做任何滚动，避免把 #app 横向带偏
    var list = $('#thumb-list');
    var backdrop = $('#overview-backdrop');
    if (!list || !backdrop || backdrop.classList.contains('hidden') || !active) return;
    var ar = active.getBoundingClientRect();
    var lr = list.getBoundingClientRect();
    if (ar.top < lr.top) list.scrollTop -= (lr.top - ar.top);
    else if (ar.bottom > lr.bottom) list.scrollTop += (ar.bottom - lr.bottom);
  }

  var overviewAnchorRect = null;
  function openOverview() {
    try { setBarsMode('normal'); } catch (e) {}
    if (thumbSelect.on) setThumbSelectMode(false);
    // 开谱时为了不压帧，缩略图列表是延后建的；万一还没建就直接补一次
    if (!$('#thumb-list').children.length) renderThumbList();
    overviewAnchorRect = popAnchorRect;
    $('#overview-backdrop').classList.remove('hidden');
    requestAnimationFrame(function () {
      try {
        var ov = document.querySelector('#overview-backdrop .page-overview');
        popupFromAnchor(ov, overviewAnchorRect);
      } catch (e) {}
    });
    highlightThumb();
    /* 面板先滑上来（340ms），落定后再开始补图：
       既不会在滑入过程中一张张往外蹦，也不会把主线程堵在开面板这一帧 */
    clearTimeout(thumbTimer);
    thumbTimer = setTimeout(pumpThumbs, 320);
    syncVolumeMode();
  }

  function closeOverview() {
    if (App.coverPick) App.coverPick = null;
    try { syncBarsForReader(); } catch (e) {}
    closeThumbMenu();
    thumbQueue.length = 0;
    clearTimeout(thumbTimer);
    syncVolumeMode();
    var bd = $('#overview-backdrop');
    var ov = document.querySelector('#overview-backdrop .page-overview');
    if (ov && overviewAnchorRect && !bd.classList.contains('hidden')) {
      var anchor = overviewAnchorRect;
      overviewAnchorRect = null;
      popupToAnchor(ov, anchor, function () { bd.classList.add('hidden'); });
    } else {
      bd.classList.add('hidden');
    }
  }

  /* ---------------- 阅读器开合 ---------------- */

  var spreadEl = $('#spread');
  var stageEl = $('#stage');

  /* 有弹层开着的时候不要让音量键去翻页：用户可能正在改音量 / 选菜单 */
  function anyOverlayOpen() {
    if (calState) return true;
    return ['#overview-backdrop', '#share-backdrop', '#ctx-backdrop', '#sheet-backdrop', '#modal-backdrop']
      .some(function (sel) {
        var el = $(sel);
        return el && !el.classList.contains('hidden');
      });
  }

  /* 告诉安卓壳：现在按音量键要不要翻页。
     只在「阅读器里、没在写字、没有弹层」的时候接管，
     其余状态还是老老实实调音量 —— 不然用户想调音量却发现屏幕在翻页 */
  function syncVolumeMode() {
    var on = App.view === 'reader' && !App.note.on && !anyOverlayOpen();
    if (on === App.volumeMode) return;
    App.volumeMode = on;
    if (window.ScoreStand && typeof window.ScoreStand.setReaderActive === 'function') {
      try { window.ScoreStand.setReaderActive(on); } catch (e) {}
    }
    syncWinkMode();
  }

  /* ---------------- 眨眼校准 ----------------
     让用户眨右眼 5 次、左眼 5 次，看每次识别落在哪个「通道」上。
     如果用户以为在眨右眼、识别却一直落在左通道，就说明映射反了 —— 自动把 swap 打开。
     这比让人手动猜「左右眼对调」可靠得多。 */

  var calState = null;
  var calTimer = 0;

  function buildCalDots() {
    var box = $('#wcal-dots');
    if (!box || box.children.length) return;
    var html = '';
    for (var i = 0; i < 5; i++) html += '<i style="--a:' + (i * 72) + 'deg"></i>';
    box.innerHTML = html;
  }

  function setCalPhase(phase) {
    calState.phase = phase;
    calState.count = 0;
    $$('#wcal-dots i').forEach(function (d) { d.classList.remove('on'); });
    $('#wcal-arrow-l').classList.toggle('active', phase === 'left');
    $('#wcal-arrow-r').classList.toggle('active', phase === 'right');
    $('#wcal-title').textContent = phase === 'right' ? '向右快速转头' : '向左快速转头';
    $('#wcal-sub').textContent = phase === 'right'
      ? '对着屏幕，像甩一下头那样转到右边，再回来'
      : '换成左边，再来五次';
  }

  function openWinkCal() {
    buildCalDots();
    calState = { phase: 'right', count: 0, ch: { right: [], left: [] }, done: false };
    var el = $('#wink-cal');
    el.classList.remove('hidden');
    el.classList.add('show');
    try {
      var ca = el.animate([{ transform: 'translateX(100%)' }, { transform: 'translateX(0)' }],
        { duration: 360, easing: 'cubic-bezier(0.22, 1, 0.36, 1)', fill: 'both' });
      ca.onfinish = function () { try { ca.cancel(); } catch (e) {} };
    } catch (e) {}
    $('#wcal-check').classList.remove('show');
    setCalPhase('right');
    if (window.ScoreStand && typeof window.ScoreStand.setWinkCalibrate === 'function') {
      var ok = false;
      try { ok = window.ScoreStand.setWinkCalibrate(true); } catch (e) {}
      if (!ok) $('#wcal-sub').textContent = '需要相机权限：在系统弹窗里允许后，取消再试一次';
    } else {
      $('#wcal-sub').textContent = '这个安装包还不支持校准，请更新到最新版';
    }
    clearTimeout(calTimer);
    calTimer = setTimeout(function () {
      if (calState && !calState.done && calState.count === 0) {
        toast('还没检测到眨眼：靠近一点，或到设置里打开「戴眼镜」', 3000);
      }
    }, 9000);
  }

  function closeWinkCal() {
    clearTimeout(calTimer);
    var el = $('#wink-cal');
    calState = null;
    if (window.ScoreStand && typeof window.ScoreStand.setWinkCalibrate === 'function') {
      try { window.ScoreStand.setWinkCalibrate(false); } catch (e) {}
    }
    // 设置页里本来不该开相机，校准完就关；在阅读器里交回正常逻辑
    var keep = !!App.prefs.wink && App.view === 'reader' && !App.note.on;
    if (!keep && window.ScoreStand && typeof window.ScoreStand.setWink === 'function') {
      try { window.ScoreStand.setWink(false); } catch (e) {}
    }
    App.winkOn = keep;
    try {
      var co = el.animate([{ transform: 'translateX(0)' }, { transform: 'translateX(100%)' }],
        { duration: 320, easing: 'cubic-bezier(0.45, 0, 0.25, 1)', fill: 'both' });
      co.onfinish = function () {
        try { co.cancel(); } catch (e) {}
        el.classList.add('hidden');
        el.classList.remove('show');
      };
    } catch (e) { el.classList.add('hidden'); el.classList.remove('show'); }
  }

  /* 原生报的是「画面方向」，不一定等于用户以为的方向 —— 正好用来暴露映射反了 */
  function flashCalArrow(channel) {
    var g = channel < 0 ? $('#wcal-arrow-l') : $('#wcal-arrow-r');
    if (!g) return;
    g.classList.remove('hit-l', 'hit-r');
    void g.offsetWidth;
    g.classList.add(channel < 0 ? 'hit-l' : 'hit-r');
  }

  function finishWinkCal() {
    calState.done = true;
    var r = calState.ch;
    function tally(list) {
      var l = 0, rr = 0;
      list.forEach(function (v) { if (v < 0) l++; else rr++; });
      return { left: l, right: rr };
    }
    var R = tally(r.right);    // 「向右转」时识别到的方向分布
    var L = tally(r.left);
    // 右转那一组是主判据：大部分落在「朝画面左」→ 映射反了
    var swapped = R.left > R.right;
    var consistent = (L.right > L.left) === swapped;
    App.prefs.winkSwap = swapped;
    App.prefs.headCal = true;      /* 扭头也走过校准了：阈值由原生按实测幅度落定 */
    savePrefs();
    if (window.ScoreStand && typeof window.ScoreStand.setWinkSwap === 'function') {
      try { window.ScoreStand.setWinkSwap(swapped); } catch (e) {}
    }
    $$('#wcal-dots i').forEach(function (d) { d.classList.add('on'); });
    $('#wcal-check').classList.add('show');
    $('#wcal-arrow-l').classList.remove('active');
    $('#wcal-arrow-r').classList.remove('active');
    $('#wcal-title').textContent = swapped ? '校准完成 · 方向已对调' : '校准完成';
    $('#wcal-sub').innerHTML =
      '向右转：识别为「右」' + R.right + ' 次、「左」' + R.left + ' 次<br>' +
      '向左转：识别为「左」' + L.left + ' 次、「右」' + L.right + ' 次' +
      (consistent ? '' : '<br>两组不一致，按向右转那组为准');
    clearTimeout(calTimer);
    calTimer = setTimeout(function () {
      closeWinkCal();
      toast(swapped ? '已按你的习惯对调方向' : '转头翻页已校准', 2400);
    }, 1500);
  }

  /* 校准期间，原生每识别到一次转头就调这里；side 是画面方向（-1 左 / +1 右） */
  window.__calHit = function (side) {
    if (!calState || calState.done) return;
    var phase = calState.phase;
    calState.ch[phase].push(side);
    calState.count++;
    flashCalArrow(side);
    var dots = $$('#wcal-dots i');
    if (dots[calState.count - 1]) dots[calState.count - 1].classList.add('on');
    if (calState.count >= 5) {
      if (phase === 'right') {
        setTimeout(function () { if (calState && !calState.done) setCalPhase('left'); }, 380);
      } else {
        setTimeout(function () { if (calState && !calState.done) finishWinkCal(); }, 380);
      }
    }
  };

  var SENS_TEXT = ['很难触发', '偏稳', '适中', '偏灵敏', '很容易触发'];

  /* 原生默认 2 档，网页里的偏好必须推过去对齐 */
  var pushedSens = null;
  var pushedMode = '', pushedBlinkSens = -1, pushedBlinkHold = -1;

  function pushTurnCfg() {
    var SB = window.ScoreStand || {};
    var lv = App.prefs.sensLevel || 2;
    if (pushedSens !== lv && typeof SB.setSensitivity === 'function') {
      try { SB.setSensitivity(lv); pushedSens = lv; } catch (e) {}
    }
    var mode = App.prefs.winkMode === 'head' ? 'head' : 'blink';
    if (pushedMode !== mode && typeof SB.setWinkMode === 'function') {
      try { SB.setWinkMode(mode); pushedMode = mode; } catch (e) {}
    }
    var bs = Number(App.prefs.blinkSens) || 1.0;
    if (pushedBlinkSens !== bs && typeof SB.setBlinkSensitivity === 'function') {
      try { SB.setBlinkSensitivity(bs); pushedBlinkSens = bs; } catch (e) {}
    }
    var bh = Number(App.prefs.blinkHold) || 80;
    if (pushedBlinkHold !== bh && typeof SB.setBlinkHold === 'function') {
      try { SB.setBlinkHold(bh); pushedBlinkHold = bh; } catch (e) {}
    }
  }

  /* 识别方式切换：眨眼 / 扭头 / 动嘴角 —— 只影响阅读时的相机分析器 */
  function syncWinkModeUI() {
    var seg = $('#wink-mode');
    if (seg) {
      var m = App.prefs.winkMode;
      var mode = (m === 'head') ? m : 'blink';
      $$('#wink-mode button').forEach(function (b) {
        b.classList.toggle('on', b.getAttribute('data-mode') === mode);
      });
      var bs = $('#row-blink-sens'), bh = $('#row-blink-hold'), hd = $('#row-head-sens');
      if (bs) bs.style.display = mode === 'blink' ? '' : 'none';
      if (bh) bh.style.display = mode !== 'head' ? '' : 'none';
      if (hd) hd.style.display = mode === 'head' ? '' : 'none';
    }
    var sens = $('#pref-blink-sens');
    if (sens && String(sens.value) !== String(Math.round((App.prefs.blinkSens || 1.0) * 100))) {
      sens.value = String(Math.round((App.prefs.blinkSens || 1.0) * 100));
    }
    var sh = $('#blink-sens-hint');
    if (sh) sh.textContent = '灵敏度 × ' + (App.prefs.blinkSens || 1.0).toFixed(2) + ' · 越大越容易触发';
    var hold = $('#pref-blink-hold');
    if (hold && String(hold.value) !== String(App.prefs.blinkHold || 130)) {
      hold.value = String(App.prefs.blinkHold || 130);
    }
    var hh = $('#blink-hold-hint');
    if (hh) hh.textContent = (App.prefs.blinkHold || 130) + 'ms · 眨眼保持这么久才算数（宁可不翻，也不乱翻）';
    var ch = $('#blink-cal-hint');
    if (ch) {
      var isHead = App.prefs.winkMode === 'head';
      var done = isHead ? App.prefs.headCal : App.prefs.blinkCal;
      ch.textContent = done
        ? '已校准 · 想重做就再点一次'
        : (isHead
            ? '还没校准 · 跟着引导左右各甩头 5 次，按你的幅度定阈值'
            : '还没校准 · 左右各眨 5 次，按你的幅度定阈值');
    }
  }

  function syncTriggerUI() {
    syncWinkModeUI();
    var lv = App.prefs.sensLevel || 2;
    var sl = $('#pref-sens');
    if (sl && String(sl.value) !== String(lv)) sl.value = String(lv);
    var sh = $('#sens-hint');
    if (sh) sh.textContent = lv + ' 档 · ' + SENS_TEXT[lv - 1];
  }

  function syncWinkButton() {
    var btn = $('#btn-wink');
    if (btn) btn.classList.toggle('on', !!App.prefs.wink);
    var d = $('#wink-detail');
    if (d) d.textContent = App.prefs.wink ? (App.winkOn ? '相机已开启' : '待开启') : '未开启';
  }

  /* 顶栏那只眼睛：开 / 关眨眼翻页。设置页不再放开关，读谱时随手就能切 */
  function toggleWink() {
    App.prefs.wink = !App.prefs.wink;
    savePrefs();
    // 强制重算，关掉时要真的通知原生停相机
    App.winkOn = !App.prefs.wink;
    syncWinkMode();
    syncWinkButton();
    if (App.prefs.wink) {
      if (App.prefs.winkMode === 'blink') {
        toast('左眼上一页 · 右眼下一页', 1600);
      } else {
        toast('快速转头翻页：向左 = 上一页 · 向右 = 下一页', 2600);
      }
      if (App.view !== 'reader') toast('进到曲谱里才会开启相机', 1800);
    } else {
      toast('自动翻页：关', 1400);
    }
  }

  /* 眨眼翻页：只在阅读器里、不写字、没有弹层时让相机跑起来。
     和音量键同一套开关时机，避免"在设置页里眨眼把书翻了"这种事 */
  function syncWinkMode() {
    pushTurnCfg();
    var on = !!App.prefs.wink && App.view === 'reader' && !App.note.on && !anyOverlayOpen();
    if (on === App.winkOn) return;
    App.winkOn = on;
    if (window.ScoreStand && typeof window.ScoreStand.setWink === 'function') {
      try { window.ScoreStand.setWink(on); } catch (e) {}
    }
    if (!on && window.ScoreStand && typeof window.ScoreStand.setMesh === 'function') {
      try { window.ScoreStand.setMesh(false); } catch (e) {}
    }
    syncWinkButton();
  }

  /* 识别校准：按当前识别方式分发。
     眨眼 → 原生 Face ID 式引导（定位 → 睁眼基线 → 左 5 次 → 右 5 次），
            量出每个人两只眼各自的阈值；
     扭头 → 网页这边的引导层（左右各甩 5 次），原生顺便量出你的转头幅度，
            不用再让用户去猜 1~5 档灵敏度。 */
  function startCalibration() {
    App.prefs.wink = true;
    savePrefs();
    if (App.prefs.winkMode === 'head') {
      openWinkCal();
      return;
    }
    if (window.ScoreStand && typeof window.ScoreStand.calibrateBlink === 'function') {
      var ok = false;
      try { ok = window.ScoreStand.calibrateBlink(); } catch (e) {}
      if (!ok) toast('需要相机权限：允许后再点一次', 2600);
    } else {
      toast('这个安装包还不支持校准，请更新到最新版', 2200);
    }
  }

  /* 原生校准完成：把算出来的灵敏度写回偏好 */
  /* 拼一份诊断快照（已脱敏）；设置里的页面直接显示，复制按钮再调 exportLog */
  function buildDiagnosticLog() {
    var SB = window.ScoreStand || {};
    var diag = '';
    if (typeof SB.getWinkDiag === 'function') {
      try { diag = SB.getWinkDiag(); } catch (e) {}
    }
    /* 脱敏：隐藏 NAS 地址/账号、曲谱文件名、长数字串，只保留排查问题需要的信息 */
    function maskText(t) {
      return String(t || '')
        .replace(/https?:\/\/[^\s]+/gi, '***')
        .replace(/[^\s:：]*\.(pdf|png|jpe?g|zip|fscore)/gi, '***.$1')
        .replace(/\b\d{5,}\b/g, '***');
    }
    var syncErr = (App.syncErrors || []).map(function (x) { return maskText(String(x).split('：')[0]); });
    var recentErr = (window.__diagErrors || []).slice(-10).map(function (x) {
      return maskText(x.msg) + ' @' + maskText(x.src);
    });
    var lines = [
      '翻个谱诊断日志（已脱敏）',
      '版本: ' + (App.version || '?'),
      '时间: ' + new Date().toString(),
      'UA: ' + navigator.userAgent,
      '屏幕: ' + screen.width + 'x' + screen.height + ' @' + (window.devicePixelRatio || 1),
      '识别方式: ' + (App.prefs.winkMode || 'blink'),
      '眨眼灵敏度(倍数): ' + (App.prefs.blinkSens || 1.0),
      '闭眼时间: ' + (App.prefs.blinkHold || 80) + 'ms',
      '扭头灵敏度: ' + (App.prefs.sensLevel || 2),
      '方向对调: ' + (App.prefs.winkSwap ? '是' : '否'),
      '已校准: ' + (App.prefs.blinkCal ? '是' : '否'),
      '书库: ' + (App.docs || []).filter(function (d) { return !d.deletedAt; }).length + ' 本 · ' + (App.folders || []).length + ' 个文件夹',
      'NAS: ' + (App.prefs.nasUrl ? '已配置（地址已脱敏）' : '未配置'),
      '自动同步: ' + (App.prefs.autoSync ? '开' : '关'),
      '同步错误: ' + (syncErr.length ? syncErr.join(' | ') : '无'),
      '最近错误: ' + (recentErr.length ? '\n  ' + recentErr.join('\n  ') : '无'),
      '原生: ' + maskText(diag || '无')
    ].join('\n');
    return lines;
  }
  function exportLog() {
    var SB = window.ScoreStand || {};
    var lines = buildDiagnosticLog();
    if (typeof SB.copyText === 'function') {
      try { SB.copyText(lines); toast('日志已复制到剪贴板', 1800); return; } catch (e) {}
    }
    if (navigator.clipboard && navigator.clipboard.writeText) {
      navigator.clipboard.writeText(lines).then(function () { toast('日志已复制到剪贴板', 1800); })
        .catch(function () { toast('复制失败', 1500); });
    } else {
      toast('当前环境不支持剪贴板', 1500);
    }
  }

  window.__blinkCalDone = function (th) {
    App.prefs.blinkCal = true;
    savePrefs();
    syncWinkModeUI();
    // 校准时相机是强开的；如果不在阅读器里，收掉
    App.winkOn = false;
    syncWinkMode();
    toast('校准完成：左右眼平衡已自动更新', 2200);
  };

  /* 原生侧眨眼识别到一次 wink 就调这里：+1 下一页 / -1 上一页 */
  window.__winkTurn = function (dir) {
    if (!App.prefs.wink) return false;
    if (App.view !== 'reader' || App.note.on || anyOverlayOpen()) return false;
    turn(dir > 0 ? 1 : -1);
    /* 不再弹"上页/下页"的 toast（每次翻都弹太吵）。改成两种更安静的反馈：
       震动节奏 + 屏幕对应边缘的一道细光 —— 不用看也知道往哪翻了。 */
    try {
      if (navigator.vibrate) navigator.vibrate(dir > 0 ? 14 : [14, 60, 14]);
    } catch (e) {}
    flashTurn(dir);
    return true;
  };

  /* 翻页方向的一闪：下一页在底部，上一页在顶部，260ms 淡出 */
  var flashTimer = 0;
  function flashTurn(dir) {
    var el = document.getElementById('turn-flash');
    if (!el) return;
    el.classList.remove('up', 'down', 'on');
    void el.offsetWidth;
    el.classList.add(dir > 0 ? 'down' : 'up');
    el.classList.add('on');
    clearTimeout(flashTimer);
    flashTimer = setTimeout(function () { el.classList.remove('on'); }, 260);
  }

  /* 原生侧每 200ms 报一次左右眼的睁开概率，只在长按开启调试浮标时才显示 */
  /* 原生每 200ms 报一次头部角度，只在长按顶栏那只眼睛开启调试时显示。
     y = 左右偏转，pitch = 俯仰（低头为正/负），roll = 歪头。
     调阈值时就靠这三个数：正常看谱时记下 y 的波动范围，甩头时看能到多少。 */
  function sgn(v) {
    var n = Number(v) || 0;
    return (n >= 0 ? '+' : '') + n.toFixed(1);
  }
  window.__winkDebug = function (a, b, c, reason) {
    var el = $('#wink-debug');
    if (!el || !App.prefs.winkDebug) return;
    el.classList.toggle('hidden', App.view !== 'reader');
    if (reason === '没看到脸') { el.textContent = '没看到脸'; return; }
    el.textContent = '转 ' + sgn(a) + '°　俯 ' + sgn(b) + '°　歪 ' + sgn(c) + '°' +
      (reason ? '　· ' + reason : '');
  };

  /* 原生侧回报相机状态 */
  window.__winkState = function (state) {
    var detail = $('#wink-detail');
    if (state === 'on') {
      if (detail) detail.textContent = '相机已开启 · 快速转头翻页';
    } else if (state === 'denied') {
      if (detail) detail.textContent = '缺少相机权限';
      if (App.prefs.wink) { App.prefs.wink = false; savePrefs(); }
      toast('没有相机权限，自动翻页已关闭', 2600);
    } else if (state === 'error') {
      if (detail) detail.textContent = '相机启动失败';
      toast('相机没起来，自动翻页暂时不可用', 2600);
    }
    syncWinkButton();
  };

  /* 安卓的实体音量键会调到这里（长按连翻靠系统的重复事件） */
  window.__volumeTurn = function (dir) {
    if (App.view !== 'reader' || App.note.on || anyOverlayOpen()) return false;
    turn(dir > 0 ? 1 : -1);
    return true;
  };

  /* 外接踏板 / 蓝牙键盘：原生在阅读器里拦下 PageUp/PageDown、方向键、媒体键后调这里，
     语义和音量键完全一致，直接复用同一个入口 */
  window.__pedalTurn = window.__volumeTurn;

  /* 第一次收到外接按键时提示一次：配好踏板按一下就知道认没认到 */
  window.__pedalSeen = function () {
    toast('已识别外接翻页键', 1800);
  };

  function showView(name) {
    if (name === 'library') {
      try {
        termsOn = false;
        App.prefs.showTerms = false;
        clearTimeout(termScanTimer);
        clearTerms();
        termsBusy(false);
        syncTermsBtn();
      } catch (e) {}
    }
    App.view = name;
    $('#library-view').classList.toggle('active', name === 'library');
    $('#reader-view').classList.toggle('active', name === 'reader');
    /* 进阅读器 / 回曲谱库时，都把「译」按钮状态和实际开关对齐：
       否则上次开着翻译退出后，图标会亮蓝但其实没生效 */
    try {
      /* 每次进入阅读器一律从「关」开始；只有用户亲手点「译」才亮蓝 */
      termsOn = false;
      App.prefs.showTerms = false;
      clearTimeout(termScanTimer);
      clearTerms();
      termsBusy(false);
      syncTermsBtn();
    } catch (e) {}
    if (name === 'reader') balanceReaderBar();
    try { syncBarsForReader(); } catch (e) {}
    syncVolumeMode();
  }

  /* 收藏按钮已经收进「更多」，这里保留一个空实现，只用于刷新菜单里的文案 */
  function updateFavoriteButton() {
    var doc = findDoc(App.currentId);
    var btn = $('#btn-reader-fav');
    if (btn) btn.classList.toggle('fav-on', !!(doc && doc.favorite));
  }

  async function openDoc(id, origin) {
    var doc = findDoc(id);
    if (!doc) return;
    try { termsOn = false; App.prefs.showTerms = false; syncTermsBtn(); termsBusy(false); } catch (e) {}
    if (App.selecting) return;
    /* 卡片是一次 tap，但手势层可能同时送出 click / touchend：
       以前会并发跑两遍 openDoc，两次 morph 互相抢同一个 clip-path 和 z-index，
       表现就是「第一次点开卡住」。这里直接上锁，开到一半的重复请求丢掉 */
    if (App.opening) return;
    if (App.view === 'reader' && App.currentId === id && App.pages.length && !origin) return;
    App.opening = true;
    /* 遮罩先起来再干活：动画一开始跑就不受主线程摆布了。
       同步解析 PDF、读 IndexedDB 都在它后面进行，掉不掉帧与它无关 */
    var cover = (origin && origin.width && MOTION_ON) ? openCover(origin) : null;
    loadingSoon('正在打开曲谱…');
    try {
      var pages = await loadPages(doc);
      if (!pages.length) throw new Error('曲谱没有页面');
      App.currentId = id;
      App.transitionOrigin = origin || null;
      App.pages = pages;
      App.notes = doc.notes || (doc.notes = {});
      App.noteUndo = [];
      setNoteMode(false);
      App.heldCommits = null;
      clearPageCache();
      prefetchQueue.length = 0;
      App.index = clamp(doc.lastPage || 0, 0, pages.length - 1);
      App.zoom = 1; App.panX = 0; App.panY = 0;
      // 读数与「恢复」立刻回到初始态（100% / 不可点），别等首页画完
      applyTransform();
      App.thumbCache = {};
      /* 总览的缩略图列表是上一本留下的：不清掉的话，换一本书打开总览，
         看到的还是上一本的那几页（用户看到的「只显示五页」就是这个） */
      var tl = $('#thumb-list');
      if (tl) tl.innerHTML = '';
      $('#reader-name').textContent = displayTitle(doc);
      $('#reader-meta').textContent = pages.length + ' 页';
      updateFavoriteButton();
      document.body.classList.remove('reader-chrome-hidden');
      $('#reader-view').style.opacity = '';
      if (cover) {
        /* 遮罩起点只有卡片那么大，四周必须还是曲谱库（不能是底色），
           所以库保持 active；阅读器在遮罩底下同步铺好，铺满后再换上来 */
        App.view = 'reader';
        syncVolumeMode();
        $('#library-view').classList.add('active');
        $('#reader-view').classList.add('active');
        $('#reader-view').style.zIndex = '40';
        balanceReaderBar();
        /* 遮罩现在只盖住卡片那一块：阅读器要是可见的，四周露出来的就是
           已经画好的整屏谱面，「从卡片长大」就不成立了。先藏起来，
           铺满整屏那一刻再亮，遮罩挡着，这一步看不出来 */
        $('#reader-view').style.opacity = '0';
      } else {
        showView('reader');
      }
      if ($('#app').scrollLeft) $('#app').scrollLeft = 0;
      try {
        history.pushState({ reader: id }, '', location.href);
        App.readerPushed = true;
      } catch (e) { App.readerPushed = false; }
      showReaderChrome(true);
      saveSession();
      // 等一帧再量尺寸：刚切完横竖屏时，同步读取可能拿到切换前的槽位
      requestAnimationFrame(function () {
        if (App.view !== 'reader') return;
        var revealed = false;
        var reveal = function () {
          if (revealed || App.view !== 'reader') return;
          revealed = true;
          if (!cover) {
            commitHeld();
            paperFallback();
            renderThumbList();
            fadeReaderChrome(0, 300, false);
            return;
          }
          // 遮罩已经铺满整屏：底下的纸画好了才交叉，绝不把白纸或底色露出来
          cover.when(function () {
            /* 此刻遮罩刚好铺满整屏，姿态和阅读器逐像素重合。
               位图在这里才挂进 DOM、reader 在这里才亮：这两步都要
               在合成线程上传一整屏纹理（20~30ms），正好压在淡出上就是一帧 28ms。
               所以先落位、再空跑两帧让这一下发生完 —— 这 33ms 画面完全不动，
               掉的帧谁也看不见 —— 然后才开始淡出 */
            commitHeld();
            paperFallback();
            $('#reader-view').style.opacity = '';
            var go = function () {
              if (App.view !== 'reader') return;
              // 控件跟遮罩一起浮出来，不能提前淡入——那是淡在遮罩底下，白做
              fadeReaderChrome(80, 380, false);
              fadeCoverOut(cover.el, function () {
                showView('reader');
                scheduleThumbList();
                /* 兜底：开谱那 300ms 里要是转了屏，renderToken 会换掉，
                   hold 住的位图就落地失败（只留下白纸）。这里补画一次 */
                if (!$('#spread .page-media .page-bitmap')) renderReader(null, {});
              });
            };
            settleWindow(42, go);
          });
        };
        /* 起手先让遮罩自己跑：第一页位图是 1~2.6M 像素的一整张 canvas，
           这一步的光栅化会让合成线程停一帧，正好压在动画头两帧上就是「起步顿一下」。
           推到 130ms 再开工 —— 遮罩已经动了，它只需要在 340ms 的交叉淡化前画好 */
        setTimeout(function () {
          if (App.view !== 'reader') return;
          renderReader(null, { reset: true, hold: true }).then(reveal, reveal);
        }, 130);
        setTimeout(reveal, 2400);
      });
    } catch (e) {
      toast('打开失败：' + (e && e.message ? e.message : '未知错误'), 3200);
      if (cover && cover.el.parentNode) cover.el.parentNode.removeChild(cover.el);
      commitHeld();
      paperFallback();
      $('#reader-view').style.opacity = '';
    } finally {
      App.opening = false;
      loadingDone();
    }
  }

  function closeReader() {
    if (App.view !== 'reader') return;
    /* 退出阅读器立刻关翻译：按钮回白、标签清空 */
    try {
      termsOn = false;
      App.prefs.showTerms = false;
      clearTimeout(termScanTimer);
      clearTerms();
      termsBusy(false);
      syncTermsBtn();
    } catch (e) {}
    dropCovers();
    cancelTurn();
    closeOverview();
    setNoteMode(false);
    flushNoteSave();
    clearSession();
    scheduleAutoSync(3500);
    var closingId = App.currentId;
    if (App.readerPushed && history.state && history.state.reader) {
      history.back();
    } else {
      morphClose(App.currentId, function () {
        showView('library');
        App.readerPushed = false;
      });
    }
    setTimeout(function () { maybePromptRemoteDeleted(closingId); }, 750);
  }

  /* 正在读的谱被其他设备在云端删掉：退出阅读器后问「保留 / 删除」 */
  function maybePromptRemoteDeleted(id) {
    var doc = findDoc(id);
    if (!doc || !doc.pendingRemoteDelete) return;
    var ts = doc.pendingRemoteDelete;
    delete doc.pendingRemoteDelete;
    persistDoc(doc);
    openConfirm({
      title: '检测到云同步已删除该文档',
      name: doc.name,
      text: '其他设备在云同步里删除了这本谱。\n\n保留：本机继续保留，下次同步会重新上传；\n删除：放进「最近删除」，之后仍可恢复。',
      confirmLabel: '删除', cancelLabel: '保留', destructive: true, confirmRight: true,
      onCancel: function () {
        doc.updatedAt = Date.now();
        doc.nasMetaAt = 0;
        persistDoc(doc);
        App.nasDirty = true;
        toast('已保留，下次同步会重新上传', 1900);
      },
      onConfirm: function () {
        doc.deletedAt = Date.now();
        persistDoc(doc);
        renderLibrary();
        toast('已删除', 1400);
      }
    });
  }

  /* 总览的缩略图列表（一本 120 页就是 120 个节点 + 120 次监听）不在进场时建：
     推到进场结束 500ms 之后、主线程空闲那一拍。压在前一帧上就是「偶尔顿一下」。 */
  function scheduleThumbList() {
    clearTimeout(App.thumbListTimer);
    App.thumbListTimer = setTimeout(function () {
      if (App.view !== 'reader') return;
      if (!$('#thumb-list').children.length) renderThumbList();
    }, 500);
  }

  /* 开谱动画还没走完就要退出：把在飞的那块摘掉，别叠第二块 */
  function dropCovers() {
    $$('.cover-morph').forEach(function (el) { if (el.parentNode) el.parentNode.removeChild(el); });
  }

  function showReaderChrome(auto) {
    document.body.classList.remove('reader-chrome-hidden');
    try { syncBarsForReader(); } catch (e) {}
    clearTimeout(App.chromeTimer);
    if (auto && App.prefs.autoChrome) {
      App.chromeTimer = setTimeout(function () {
        document.body.classList.add('reader-chrome-hidden');
        try { syncBarsForReader(); } catch (e) {}
      }, 3200);
    }
  }

  function toggleReaderChrome() {
    if (document.body.classList.contains('reader-chrome-hidden')) showReaderChrome(true);
    else {
      document.body.classList.add('reader-chrome-hidden');
      clearTimeout(App.chromeTimer);
      try { syncBarsForReader(); } catch (e) {}
    }
  }

  /* ---------------- 笔记（手写批注） ----------------

     结构：每一页 paper 上盖一张同尺寸的透明 canvas（.note-layer），
     笔迹以「纸面归一化坐标 + 压感」存进 doc.notes[页码]，
     所以换方向、放大缩小、翻页回来都能按同一份数据重画。 */

  var NOTE_MAX_UNDO = 40;

  function noteScale() { return Math.min(window.devicePixelRatio || 1, 2); }

  function pageStrokes(idx) {
    var list = App.notes[String(idx)];
    return Array.isArray(list) ? list : [];
  }

  function noteLayerForPage(page) {
    var media = document.querySelector('#spread .page-media[data-page="' + page + '"]');
    return media ? media.querySelector('.note-layer') : null;
  }

  /* 压感已去掉：笔画一律等宽，粗细只由滑杆决定。
     每个点的第三位还照旧存着（老笔记的格式不变），只是不再参与计算 */
  function strokeWidthFactor() { return 1; }

  /* 荧光笔：半透明 + 平头笔帽，横着压在字上就是记号笔的效果。
     透明度放在笔画自己身上（不是整层），所以叠涂两次会自然加深 */
  var NOTE_HL_ALPHA = 0.34;

  function brushSetup(ctx, st) {
    var hl = !!st.hl;
    var color = st.c || '#16181d';
    ctx.strokeStyle = color;
    ctx.fillStyle = color;
    ctx.globalAlpha = hl ? NOTE_HL_ALPHA : 1;
    ctx.lineCap = hl ? 'butt' : 'round';
    ctx.lineJoin = hl ? 'miter' : 'round';
    return hl;
  }

  function paintStroke(ctx, st, W, H) {
    var pts = st && st.p;
    if (!pts || !pts.length) return;
    var base = (st.w || 0.008) * W;
    brushSetup(ctx, st);
    if (pts.length === 1) {
      var r0 = Math.max(0.6, base * strokeWidthFactor(pts[0][2]) / 2);
      ctx.beginPath();
      ctx.arc(pts[0][0] * W, pts[0][1] * H, r0, 0, Math.PI * 2);
      ctx.fill();
      ctx.globalAlpha = 1;
      return;
    }
    // 相邻点取中点做二次曲线：手指快速划过时折线不会一段一段发毛
    var prevX = pts[0][0] * W, prevY = pts[0][1] * H;
    for (var i = 1; i < pts.length; i++) {
      var a = pts[i - 1], b = pts[i];
      var mx = (a[0] + b[0]) / 2 * W, my = (a[1] + b[1]) / 2 * H;
      ctx.beginPath();
      ctx.lineWidth = Math.max(0.5, base * strokeWidthFactor((a[2] + b[2]) / 2));
      ctx.moveTo(prevX, prevY);
      ctx.quadraticCurveTo(a[0] * W, a[1] * H, mx, my);
      ctx.stroke();
      prevX = mx; prevY = my;
    }
    var last = pts[pts.length - 1];
    ctx.beginPath();
    ctx.lineWidth = Math.max(0.5, base * strokeWidthFactor(last[2]));
    ctx.moveTo(prevX, prevY);
    ctx.lineTo(last[0] * W, last[1] * H);
    ctx.stroke();
    ctx.globalAlpha = 1;
  }

  function renderNoteLayer(cv, page) {
    if (!cv) return;
    var ctx = cv.getContext('2d');
    ctx.clearRect(0, 0, cv.width, cv.height);
    var strokes = pageStrokes(page);
    for (var i = 0; i < strokes.length; i++) paintStroke(ctx, strokes[i], cv.width, cv.height);
  }

  function buildNoteLayer(page, cssW, cssH) {
    var cv = document.createElement('canvas');
    cv.className = 'note-layer';
    var s = noteScale();
    cv.width = Math.max(1, Math.round(cssW * s));
    cv.height = Math.max(1, Math.round(cssH * s));
    cv.style.width = cssW + 'px';
    cv.style.height = cssH + 'px';
    renderNoteLayer(cv, page);
    return cv;
  }

  function attachNoteLayer(media, page, cssW, cssH) {
    media.setAttribute('data-page', String(page));
    media.appendChild(buildNoteLayer(page, cssW, cssH));
  }

  /* ---------------- 橡皮范围圈 ----------------
     空心圆、双色描边（白圈垫底 + 深色内圈），压在白纸或深色背景上都看得清。
     圈的直径 = 擦除半径 × 2，和命中判定用的是同一个数：
     圈画多大，擦掉的就是多大，放大到 300% 也一样（都按屏幕像素算）。
     用 transform 而不是 left/top 移动，避免每帧触发一次布局。 */

  function eraserRingEl() { return $('#eraser-ring'); }

  /* 橡皮半径（屏幕像素）：1 → 11px，6 → 28px，14 → 56px。
     下限要能擦掉一根符干的边，上限要能一把抹掉一整行 —— 两头都放宽过。
     粗细滑杆在「橡皮」工具下就是这根轴，改的是 App.note.eraser */
  function eraserRadius() { return 8 + clamp(App.note.eraser || 6, 1, 14) * 3.4; }

  var eraserRingR = -1;
  var eraserPreviewTimer = null;
  var eraserPreviewRing = false;

  function sizeEraserRing(el, r) {
    var d = Math.round(r * 2);
    el.style.width = d + 'px';
    el.style.height = d + 'px';
    el.style.margin = -r + 'px 0 0 ' + -r + 'px';
  }

  function syncEraserRingSize() {
    var el = eraserRingEl();
    if (!el) return;
    var r = eraserRadius();
    if (r === eraserRingR) return;
    eraserRingR = r;
    sizeEraserRing(el, r);
  }

  function showEraserRing(x, y) {
    var el = eraserRingEl();
    if (!el) return;
    // 手指已经落在纸上：预览状态作废，否则预览的定时器会把圈收走
    clearTimeout(eraserPreviewTimer);
    eraserPreviewRing = false;
    syncEraserRingSize();
    el.style.transform = 'translate3d(' + x.toFixed(1) + 'px,' + y.toFixed(1) + 'px,0)';
    el.classList.add('on');
  }

  function hideEraserRing() {
    clearTimeout(eraserPreviewTimer);
    eraserPreviewRing = false;
    var el = eraserRingEl();
    if (el) el.classList.remove('on');
  }

  /* 拖「粗细」或刚切到橡皮时，把圈停在画面中心亮一下：
     不用真的下笔就知道现在能擦多宽 */
  function previewEraserRing() {
    var el = eraserRingEl();
    if (!el) return;
    syncEraserRingSize();
    var c = stageCenter();
    el.style.transform = 'translate3d(' + c.x.toFixed(1) + 'px,' + c.y.toFixed(1) + 'px,0)';
    el.classList.add('on');
    eraserPreviewRing = true;
    clearTimeout(eraserPreviewTimer);
    eraserPreviewTimer = setTimeout(function () {
      if (eraserPreviewRing) hideEraserRing();
    }, 900);
  }

  function noteTargetAt(x, y) {
    var medias = $$('#spread .page-media');
    for (var i = 0; i < medias.length; i++) {
      var m = medias[i];
      var r = m.getBoundingClientRect();
      if (r.width < 8 || r.height < 8) continue;
      if (x >= r.left - 1 && x <= r.right + 1 && y >= r.top - 1 && y <= r.bottom + 1) {
        var layer = m.querySelector('.note-layer');
        if (!layer) {
          /* 没笔记的页面平时不建手写层（省十几 MB），真要落笔了才补一张 */
          var pw = parseFloat(m.style.width) || r.width;
          var ph = parseFloat(m.style.height) || r.height;
          attachNoteLayer(m, Number(m.getAttribute('data-page')), pw, ph);
          layer = m.querySelector('.note-layer');
        }
        return { media: m, page: Number(m.getAttribute('data-page')), rect: r, layer: layer };
      }
    }
    return null;
  }

  function segDistance(px, py, ax, ay, bx, by) {
    var dx = bx - ax, dy = by - ay;
    var len = dx * dx + dy * dy;
    var t = len ? ((px - ax) * dx + (py - ay) * dy) / len : 0;
    t = clamp(t, 0, 1);
    return Math.hypot(px - (ax + dx * t), py - (ay + dy * t));
  }

  /* 命中判定在「以纸宽为 1」的坐标系里做，橡皮的半径也换算到同一尺度，
     这样放大到 300% 时橡皮在屏幕上不会变小 */
  function strokeHit(st, nx, ny, aspect, tol) {
    var pts = st.p;
    if (!pts || !pts.length) return false;
    var qu = nx, qv = ny * aspect;
    var half = Math.max(0.0015, (st.w || 0.008) * 0.35);
    if (pts.length === 1) return Math.hypot(pts[0][0] - qu, pts[0][1] * aspect - qv) <= tol + half;
    for (var i = 1; i < pts.length; i++) {
      if (segDistance(qu, qv, pts[i - 1][0], pts[i - 1][1] * aspect, pts[i][0], pts[i][1] * aspect) <= tol + half) return true;
    }
    return false;
  }

  function drawLiveDot(layer, stroke, nx, ny, p) {
    if (!layer) return;
    var ctx = layer.getContext('2d');
    var r = Math.max(0.5, stroke.w * layer.width * strokeWidthFactor(p) / 2);
    brushSetup(ctx, stroke);
    ctx.beginPath();
    ctx.arc(nx * layer.width, ny * layer.height, r, 0, Math.PI * 2);
    ctx.fill();
    ctx.globalAlpha = 1;
  }

  function drawLiveSegment(layer, stroke, x0, y0, x1, y1, p0, p1) {
    if (!layer) return;
    var ctx = layer.getContext('2d');
    var W = layer.width, H = layer.height;
    brushSetup(ctx, stroke);
    ctx.lineWidth = Math.max(0.45, stroke.w * W * strokeWidthFactor((p0 + (p1 == null ? p0 : p1)) / 2));
    ctx.beginPath();
    ctx.moveTo(x0 * W, y0 * H);
    ctx.lineTo(x1 * W, y1 * H);
    ctx.stroke();
    ctx.globalAlpha = 1;
  }

  function noteBegin(e, target) {
    var page = target.page;
    if (!isFinite(page)) return false;
    var strokes = pageStrokes(page);
    App.noteUndo.push({ page: page, before: strokes.slice() });
    if (App.noteUndo.length > NOTE_MAX_UNDO) App.noteUndo.shift();
    var r = target.rect;
    var nx = (e.clientX - r.left) / r.width;
    var ny = (e.clientY - r.top) / r.height;
    App.noteCur = {
      page: page, tool: App.note.tool, layer: target.layer, rect: r,
      stroke: null, last: null, changed: false, t0: Date.now()
    };
    if (App.note.tool === 'eraser') {
      noteEraseAt(nx, ny);
      return true;
    }
    /* 笔迹粗细按「未缩放时的纸宽」归一：这样 200% 下写的字，
       回到 100% 仍然是同样的物理粗细，不会因为量的是放大后的矩形而变细 */
    var paperW = Math.max(1, r.width / (App.zoom > 0 ? App.zoom : 1));
    var hl = App.note.tool === 'highlighter';
    var baseW = hl ? App.note.hlWidth : App.note.width;
    var w = clamp(baseW, 0.6, 40) / paperW;
    var st = { c: App.note.color, w: w, p: [[nx, ny, 0.5]] };
    // hl 标记会写进数据里：以后换色、重画、擦除都按「荧光」重新算透明度
    if (hl) st.hl = 1;
    App.noteCur.stroke = st;
    App.noteCur.last = [nx, ny, st.p[0][2]];
    App.notes[String(page)] = strokes.concat([st]);
    App.noteCur.changed = true;
    drawLiveDot(target.layer, st, nx, ny, st.p[0][2]);
    updateNoteButtons();
    return true;
  }

  /* 范围擦：把一条笔画里落在圆内的部分剪掉，留下的每一段是一条新笔画。
     一条线被擦中间，就会变成「左半段 + 右半段」两条，圆外的墨迹一点不动。

     坐标统一换算到 (x, y*aspect) 再算距离 —— 和命中判定 strokeHit 用的是
     同一套度量，圆才是正圆，放大到 300% 也不会擦出椭圆。
     没被碰到时返回 null（调用方据此判断「这一笔不用换」）。 */
  function clipStroke(st, nx, ny, aspect, tol) {
    var pts = st && st.p;
    if (!pts || !pts.length) return null;
    var cx = nx, cy = ny * aspect;
    var rad = tol + Math.max(0.0015, (st.w || 0.008) * 0.35);
    var r2 = rad * rad;
    function inCircle(p) {
      var dx = p[0] - cx, dy = p[1] * aspect - cy;
      return dx * dx + dy * dy <= r2;
    }
    // 线段 a→b 落在圆周上的交点（t 在两套坐标里是同一个，直接线性插值）
    function crossT(a, b) {
      var ax = a[0] - cx, ay = a[1] * aspect - cy;
      var bx = b[0] - cx, by = b[1] * aspect - cy;
      var dx = bx - ax, dy = by - ay;
      var A = dx * dx + dy * dy;
      if (A < 1e-12) return 0.5;
      var B = 2 * (ax * dx + ay * dy);
      var C = ax * ax + ay * ay - r2;
      var disc = B * B - 4 * A * C;
      if (disc < 0) return 0.5;
      var sq = Math.sqrt(disc);
      var t1 = (-B - sq) / (2 * A), t2 = (-B + sq) / (2 * A);
      var t = (t1 > 0.001 && t1 < 0.999) ? t1 : t2;
      return clamp(t, 0.001, 0.999);
    }
    function at(a, b, t) { return [a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t, (a[2] + b[2]) / 2]; }

    var parts = [];
    var run = null;
    var touched = false;
    for (var i = 0; i < pts.length; i++) {
      var p = pts[i];
      if (!inCircle(p)) {
        if (!run) {
          run = [];
          // 上一点在圆内：这一段从圆周起笔
          if (i > 0 && inCircle(pts[i - 1])) { run.push(at(pts[i - 1], p, crossT(pts[i - 1], p))); touched = true; }
        }
        run.push(p);
      } else {
        touched = true;
        if (run) {
          // 走出去的那一刻：收到圆周上
          run.push(at(pts[i - 1], p, crossT(pts[i - 1], p)));
          parts.push(run);
          run = null;
        }
      }
    }
    if (run) parts.push(run);
    if (!touched) return null;
    var out = [];
    for (var k = 0; k < parts.length; k++) {
      var seg = parts[k];
      if (!seg.length) continue;
      var copy = { c: st.c, w: st.w, p: seg };
      if (st.hl) copy.hl = 1;
      out.push(copy);
    }
    return out;
  }

  function noteEraseAt(nx, ny) {
    var cur = App.noteCur;
    if (!cur) return;
    var r = cur.rect;
    var list = App.notes[String(cur.page)];
    if (!Array.isArray(list) || !list.length) return;
    // 圈多大就擦多大：r.width 是放大后的纸宽，除下来正好是屏幕像素半径
    var tol = eraserRadius() / Math.max(1, r.width);
    var aspect = r.height / Math.max(1, r.width);
    var next = [];
    var changed = false;
    for (var i = 0; i < list.length; i++) {
      if (App.note.eraserMode === 'stroke') {
        // 笔画模式：圈碰到哪条，那条整根消失
        if (strokeHit(list[i], nx, ny, aspect, tol)) changed = true;
        else next.push(list[i]);
        continue;
      }
      // 范围模式：只剪掉圆里那一段
      var parts = clipStroke(list[i], nx, ny, aspect, tol);
      if (!parts) { next.push(list[i]); continue; }
      changed = true;
      for (var k = 0; k < parts.length; k++) next.push(parts[k]);
    }
    if (!changed) return;
    App.notes[String(cur.page)] = next;
    cur.changed = true;
    renderNoteLayer(cur.layer, cur.page);
    updateNoteButtons();
  }

  function noteMove(e) {
    var cur = App.noteCur;
    if (!cur) return;
    var r = cur.rect;
    if (cur.tool === 'eraser') {
      showEraserRing(e.clientX, e.clientY);
      noteEraseAt((e.clientX - r.left) / r.width, (e.clientY - r.top) / r.height);
      return;
    }
    var evs = (e.getCoalescedEvents && e.getCoalescedEvents()) || [e];
    for (var i = 0; i < evs.length; i++) {
      var ev = evs[i] || e;
      var nx = (ev.clientX - r.left) / r.width;
      var ny = (ev.clientY - r.top) / r.height;
      if (cur.last &&
          Math.abs(nx - cur.last[0]) * r.width < 0.35 &&
          Math.abs(ny - cur.last[1]) * r.height < 0.35) continue;
      var p = 0.5;
      var pPrev = cur.last ? cur.last[2] : p;
      var xPrev = cur.last ? cur.last[0] : nx;
      var yPrev = cur.last ? cur.last[1] : ny;
      cur.stroke.p.push([nx, ny, p]);
      drawLiveSegment(cur.layer, cur.stroke, xPrev, yPrev, nx, ny, pPrev, p);
      cur.last = [nx, ny, p];
      cur.changed = true;
    }
  }

  function noteEnd() {
    var cur = App.noteCur;
    App.noteCur = null;
    hideEraserRing();
    if (!cur) return;
    if (!cur.changed) {
      var top = App.noteUndo[App.noteUndo.length - 1];
      if (top && top.page === cur.page) App.noteUndo.pop();
      updateNoteButtons();
      return;
    }
    // 手指离开后按平滑曲线整页重画一遍，消掉逐段描出来的棱角
    renderNoteLayer(noteLayerForPage(cur.page) || cur.layer, cur.page);
    updateNoteButtons();
    scheduleNoteSave();
    /* 这一笔也进统一操作栈，跟页面增删共用同一对撤销/重做按钮 */
    var prev = App.noteUndo.length ? App.noteUndo[App.noteUndo.length - 1] : null;
    if (prev && prev.page === cur.page) {
      var beforeS = prev.before.slice();
      var afterS = pageStrokes(cur.page).slice();
      pushAction(cur.tool === 'eraser' ? '擦除' : '笔迹',
        function () { return applyNoteStrokes(cur.page, beforeS); },
        function () { return applyNoteStrokes(cur.page, afterS); });
    }
  }

  /* 双指缩放的第一根手指落在纸上，会先画出一个点 / 一小段。
     第二根手指紧跟着落下（200ms 内、笔迹还很短）说明用户是要缩放，
     这一笔整笔撤掉，不在谱面上留脏点。 */
  function noteAbortForPinch() {
    var cur = App.noteCur;
    if (!cur) return;
    var quick = Date.now() - (cur.t0 || 0) < 200;
    var tiny = !cur.stroke || cur.stroke.p.length <= 4;
    if (quick && (cur.tool === 'eraser' ? cur.changed : tiny)) {
      var top = App.noteUndo.pop();
      if (top && top.page === cur.page) App.notes[String(cur.page)] = top.before;
      App.noteCur = null;
      renderNoteLayer(noteLayerForPage(cur.page) || cur.layer, cur.page);
      updateNoteButtons();
      return;
    }
    noteEnd();
  }

  function noteUndoStep() {
    var entry = App.noteUndo.pop();
    if (!entry) { toast('没有可撤销的笔迹', 1200); return; }
    App.notes[String(entry.page)] = entry.before;
    renderNoteLayer(noteLayerForPage(entry.page), entry.page);
    updateNoteButtons();
    scheduleNoteSave();
  }

  /* ---------------- 颜色槽 + 调色盘 ----------------
     前四个是可被替换的常用色，第五个是自定义色（铅笔图标）。
     选中第五个可以自己调色；调好后「保存常用」再挑一个槽位覆盖，
     想留成第五个也点它自己 —— 全部写进 prefs，下次启动还在。 */

  function slotColor(i) {
    if (i >= 4) return App.prefs.noteCustom;
    return App.prefs.noteColors[i] || '#16181d';
  }

  function slotOfColor(c) {
    var s = String(c || '').toLowerCase();
    for (var i = 0; i < 5; i++) if (slotColor(i).toLowerCase() === s) return i;
    return 4;
  }

  /* 颜色的明度：切到荧光笔时如果当前是深色（黑/蓝），自动换一支荧光黄，
     不然涂出来是一条灰带。切回笔时再还原原来的笔色。 */
  function lumaOf(hex) {
    var m = /^#([0-9a-f]{2})([0-9a-f]{2})([0-9a-f]{2})$/i.exec(hex || '');
    if (!m) return 0;
    var r = parseInt(m[1], 16) / 255, g = parseInt(m[2], 16) / 255, b = parseInt(m[3], 16) / 255;
    return 0.2126 * r + 0.7152 * g + 0.0722 * b;
  }

  function paintColorSlots() {
    $$('#note-colors [data-color-slot]').forEach(function (b) {
      var i = Number(b.getAttribute('data-color-slot'));
      b.style.setProperty('--c', slotColor(i));
      // 按「当前选的是哪个槽」判定，不按颜色值：保存常用后两个槽撞色也不会一起亮
      b.classList.toggle('on', i === App.note.slot);
    });
  }

  function selectColor(c, slot) {
    App.note.color = c;
    App.prefs.noteColor = c;
    App.note.slot = (slot == null) ? slotOfColor(c) : slot;
    if (App.note.tool === 'eraser') App.note.tool = 'pen';
    savePrefs();
    paintColorSlots();
    updateNoteButtons();
    syncWidthSlider();
  }

  var PALETTE_COLORS = [
    '#d92d20', '#e8590c', '#f08c00', '#f5c518',
    '#94c000', '#1a9e57', '#0ca678', '#0d9488',
    '#1668e3', '#3b5bdb', '#7048e8', '#ae3ec9',
    '#d6336c', '#8a5a44', '#868e96', '#16181d'
  ];

  function buildPalette() {
    var grid = $('#np-swatches');
    if (!grid || grid.childNodes.length) return;
    grid.innerHTML = PALETTE_COLORS.map(function (c) {
      return '<button type="button" class="np-swatch" data-np-color="' + c + '" style="--c:' + c + '" aria-label="' + c + '"></button>';
    }).join('');
  }

  function openPalette() {
    buildPalette();
    var p = $('#note-palette');
    if (p) p.classList.remove('hidden');
    var t = $('#np-targets');
    if (t) t.classList.add('hidden');
    var inp = $('#np-native');
    if (inp && /^#[0-9a-f]{6}$/i.test(App.note.color)) inp.value = App.note.color;
  }

  function closePalette() {
    var p = $('#note-palette');
    if (p) p.classList.add('hidden');
    var t = $('#np-targets');
    if (t) t.classList.add('hidden');
  }

  function saveColorToSlot(i) {
    App.prefs.noteColors = App.prefs.noteColors.slice();
    if (i >= 4) App.prefs.noteCustom = App.note.color;
    else App.prefs.noteColors[i] = App.note.color;
    savePrefs();
    paintColorSlots();
    closePalette();
    var name = i >= 4 ? '第五色' : ['红', '黑', '蓝', '绿'][i];
    toast('已保存到「' + name + '」', 1200);
  }

  function syncWidthSlider() {
    var w = $('#note-width');
    if (!w) return;
    var lab = $('#note-width-label');
    if (App.note.tool === 'eraser') {
      // 选橡皮时同一根滑杆改的是橡皮大小，笔粗细留着不动
      // 标签写「大小」而不是「橡皮」：前面那个工具按钮已经写着橡皮了
      w.min = '1'; w.max = '14'; w.step = '0.5';
      w.value = String(App.note.eraser);
      if (lab) lab.textContent = '大小';
      return;
    }
    var hl = App.note.tool === 'highlighter';
    w.min = hl ? '6' : '1';
    w.max = hl ? '40' : '14';
    w.step = '0.5';
    w.value = String(hl ? App.note.hlWidth : App.note.width);
    if (lab) lab.textContent = hl ? '荧光粗细' : '粗细';
  }

  function setNoteTool(tool) {
    var next = (tool === 'eraser' || tool === 'highlighter') ? tool : 'pen';
    var prev = App.note.tool;
    App.note.tool = next;
    App.prefs.noteTool = next;
    if (next !== prev) {
      if (next === 'highlighter') {
        App.note.prevColor = App.note.color;
        if (lumaOf(App.note.color) < 0.5) {
          App.prefs.noteCustom = '#f5c518';
          selectColor('#f5c518', 4);
        }
      } else if (prev === 'highlighter' && App.note.prevColor && lumaOf(App.note.color) < 0.85) {
        // 只在「荧光笔把颜色改成浅色」时才还原，用户手动选的颜色不去覆盖
        if (App.note.color === '#f5c518') selectColor(App.note.prevColor);
        App.note.prevColor = null;
      }
    }
    savePrefs();
    updateNoteButtons();
    syncWidthSlider();
    // 刚切到橡皮：先把圈亮一下，顺手告诉用户现在这个大小
    if (next === 'eraser') previewEraserRing();
    else hideEraserRing();
  }

  function updateNoteButtons() {
    var tool = App.note.tool;
    var pen = $('#note-pen');
    var er = $('#note-eraser');
    var hl = $('#note-highlighter');
    if (pen) pen.classList.toggle('on', tool === 'pen');
    if (hl) hl.classList.toggle('on', tool === 'highlighter');
    if (er) er.classList.toggle('on', tool === 'eraser');
    var undo = $('#note-undo');
    if (undo) undo.disabled = !App.noteUndo.length;
    var mode = $('#eraser-mode');
    if (mode) {
      mode.classList.toggle('hidden', tool !== 'eraser');
      var want = App.note.eraserMode === 'stroke' ? 'stroke' : 'range';
      $$('#eraser-mode .seg-btn').forEach(function (b) {
        b.classList.toggle('on', b.getAttribute('data-eraser-mode') === want);
      });
    }
    paintColorSlots();
  }

  function syncNoteUI() {
    paintColorSlots();
    syncWidthSlider();
    updateNoteButtons();
  }

  function setNoteMode(on) {
    App.note.on = !!on;
    document.body.classList.toggle('noting', App.note.on);
    var bar = $('#note-bar');
    if (bar) {
      if (App.note.on) {
        bar.classList.remove('hidden');
        try {
          var ai = bar.animate([
            { transform: 'translateY(110%)', opacity: 0.55 },
            { transform: 'translateY(0)', opacity: 1 }
          ], { duration: 340, easing: 'cubic-bezier(0.22, 1, 0.36, 1)', fill: 'both' });
          ai.onfinish = function () { try { ai.cancel(); } catch (e) {} };
        } catch (e) {}
      } else if (!bar.classList.contains('hidden')) {
        try {
          var ao = bar.animate([
            { transform: 'translateY(0)', opacity: 1 },
            { transform: 'translateY(110%)', opacity: 0 }
          ], { duration: 260, easing: 'cubic-bezier(0.45, 0, 0.25, 1)', fill: 'both' });
          ao.onfinish = function () { try { ao.cancel(); bar.classList.add('hidden'); } catch (e) { bar.classList.add('hidden'); } };
        } catch (e) { bar.classList.add('hidden'); }
      }
    }
    var btn = $('#btn-note');
    if (btn) btn.classList.toggle('on', App.note.on);
    if (App.note.on) {
      // 写字时工具栏常驻：不然刚下笔就被自动隐藏收走
      clearTimeout(App.chromeTimer);
      showReaderChrome(false);
      syncNoteUI();
    } else {
      App.noteCur = null;
      closePalette();
      hideEraserRing();
      showReaderChrome(true);
    }
    syncVolumeMode();
  }

  function scheduleNoteSave() {
    clearTimeout(App.noteSaveTimer);
    App.noteSaveTimer = setTimeout(flushNoteSave, 500);
  }

  function flushNoteSave() {
    clearTimeout(App.noteSaveTimer);
    var d = findDoc(App.currentId);
    if (!d) return;
    // 被撤销干净的页不留下空数组，数据保持干净
    Object.keys(App.notes).forEach(function (k) {
      if (!App.notes[k] || !App.notes[k].length) delete App.notes[k];
    });
    d.notes = App.notes;
    d.updatedAt = Date.now();
    d.notesUpdatedAt = d.updatedAt;
    persistDoc(d);
  }

  /* ---------------- 书签 / 段落跳转 ----------------
     按「跨页」存：竖屏一格就是一页，横屏一格是左右两页。
     用跨页下标而不是页码，是因为横屏翻页的粒度本来就是两页，
     存页码反而要在跳转时反推回第几屏。 */

  function docBookmarks(doc) {
    if (!doc) return [];
    if (!Array.isArray(doc.bookmarks)) doc.bookmarks = [];
    return doc.bookmarks;
  }

  function bmAt(doc, i) {
    var list = docBookmarks(doc);
    for (var k = 0; k < list.length; k++) if (list[k].i === i) return list[k];
    return null;
  }

  /* 「第 3 页」/ 横屏「第 5–6 页」：给书签显示和默认命名用 */
  function spreadPageLabel(i) {
    var idxs = indicesAt(i);
    if (!idxs.length) return '';
    var last = Math.min(idxs[idxs.length - 1], App.pages.length - 1);
    if (idxs.length > 1 && last !== idxs[0]) return (idxs[0] + 1) + '–' + (last + 1);
    return String(idxs[0] + 1);
  }

  /* 顶栏标题要真的在屏幕正中：右边有几个按钮，左边就补多宽的空。
     窄屏放不下时退回 0（宁可标题偏左，也不挤成一两个字） */
  function balanceReaderBar() {
    var bar = $('#reader-top');
    var pad = $('#reader-pad');
    if (!bar || !pad) return;
    var back = $('#btn-back');
    var first = $('#btn-wink');
    if (!back || !first) return;
    var barRect = bar.getBoundingClientRect();
    var rightW = barRect.right - first.getBoundingClientRect().left;
    var want = Math.max(0, rightW - back.getBoundingClientRect().width);
    var room = bar.clientWidth - back.getBoundingClientRect().width - rightW - 12;
    var w = room >= 96 ? Math.max(0, Math.min(want, room - 96)) : 0;
    // 只在真的变了才写：这个函数会在每次切进阅读器时跑，别每帧改样式
    if (pad.getAttribute('data-w') !== String(w)) {
      pad.setAttribute('data-w', String(w));
      pad.style.width = w + 'px';
    }
  }

  function syncBookmarkUI() {
    var doc = findDoc(App.currentId);
    var btn = $('#btn-bookmark');
    var strip = $('#bm-strip');
    if (!doc) {
      if (btn) btn.classList.remove('on');
      if (strip) strip.classList.add('hidden');
      return;
    }
    var list = docBookmarks(doc).slice().sort(function (a, b) { return a.i - b.i; });
    if (btn) btn.classList.toggle('on', !!bmAt(doc, App.index));
    if (strip) {
      strip.classList.toggle('hidden', !list.length);
      if (list.length) {
        strip.innerHTML = list.map(function (b) {
          var def = '第 ' + spreadPageLabel(b.i) + ' 页';
          // 名字就是默认的「第 N 页」时不再重复一遍
          var name = (b.label && b.label !== def) ? '<span class="bm-name">' + esc(b.label) + '</span>' : '';
          return '<button class="bm-chip" type="button" data-bm="' + b.i + '">' +
            '<span class="bm-num">' + def + '</span>' + name + '</button>';
        }).join('');
        $$('#bm-strip [data-bm]').forEach(function (chip) {
          var idx = Number(chip.getAttribute('data-bm'));
          var hold = null, fired = false;
          chip.addEventListener('pointerdown', function () {
            fired = false;
            clearTimeout(hold);
            hold = setTimeout(function () {
              fired = true;
              askDeleteBookmark(idx);
            }, 480);
          });
          ['pointerup', 'pointerleave', 'pointercancel'].forEach(function (ev) {
            chip.addEventListener(ev, function () { clearTimeout(hold); });
          });
          chip.addEventListener('click', function () {
            if (fired) { fired = false; return; }
            jumpToSpread(idx);
          });
        });
      } else strip.innerHTML = '';
    }
    syncThumbBookmarks();
  }

  /* 缩略图上挂一个小书签角 */
  function syncThumbBookmarks() {
    var doc = findDoc(App.currentId);
    if (!doc) return;
    var marks = {};
    docBookmarks(doc).forEach(function (b) { marks[b.i] = 1; });
    $$('#thumb-list [data-thumb]').forEach(function (btn) {
      btn.classList.toggle('bm', !!marks[Number(btn.getAttribute('data-thumb'))]);
    });
  }

  function jumpToSpread(i) {
    if (!App.pages.length) return;
    var target = clamp(i, 0, App.pages.length - 1);
    var dir = target === App.index ? 0 : (target > App.index ? 1 : -1);
    App.index = target;
    App.zoom = 1; App.panX = 0; App.panY = 0;
    closeOverview();
    renderReader(dir);
    highlightThumb();
    scheduleSave();
  }

  function toggleBookmark(i, label) {
    var doc = findDoc(App.currentId);
    if (!doc) return;
    var list = docBookmarks(doc);
    var hit = null, idx = -1;
    for (var k = 0; k < list.length; k++) if (list[k].i === i) { hit = list[k]; idx = k; }
    if (hit && !label) {
      list.splice(idx, 1);
      toast('已取消书签', 1200);
    } else if (hit) {
      hit.label = label;
      hit.at = Date.now();
      toast('书签已改名', 1200);
    } else {
      list.push({ i: i, label: label || ('第 ' + spreadPageLabel(i) + ' 页'), at: Date.now() });
      toast('已加书签', 1200);
    }
    persistDoc(doc);
    syncBookmarkUI();
    highlightThumb();
  }

  function askBookmarkName() {
    var doc = findDoc(App.currentId);
    if (!doc) return;
    var hit = bmAt(doc, App.index);
    openPrompt({
      title: hit ? '给书签改名' : '加一个书签',
      text: '给这一段起个名字，比如「第二段」「华彩」',
      value: hit ? hit.label : ('第 ' + spreadPageLabel(App.index) + ' 页'),
      onConfirm: function (name) { toggleBookmark(App.index, name); }
    });
  }

  function openBookmarkMenu() {
    var doc = findDoc(App.currentId);
    if (!doc) return;
    var hit = bmAt(doc, App.index);
    var items = [];
    if (hit) {
      items.push({ icon: 'edit', label: '给书签改名', desc: hit.label || '', action: function () { askBookmarkName(); } });
      items.push({ icon: 'trash', label: '取消这个书签', desc: '第 ' + spreadPageLabel(App.index) + ' 页', danger: true,
        action: function () { toggleBookmark(App.index); } });
    } else {
      items.push({ icon: 'fav', label: '给这一屏加书签', desc: '可以起个名字，比如「第二段」',
        action: function () { askBookmarkName(); } });
    }
    items.push({ icon: 'pages', label: '书签列表', desc: '在页面总览顶部那一条', action: function () { openOverview(); } });
    openSheet('书签 · 第 ' + spreadPageLabel(App.index) + ' 页', items);
  }

  function askDeleteBookmark(i) {
    var doc = findDoc(App.currentId);
    var hit = doc ? bmAt(doc, i) : null;
    if (!hit) return;
    openSheet('书签 · 第 ' + spreadPageLabel(i) + ' 页', [
      { icon: 'trash', label: '删除这个书签', desc: hit.label || '', danger: true,
        action: function () { toggleBookmark(i); } }
    ]);
  }

  /* ---------------- 阅读器手势 ---------------- */

  var pointers = new Map();
  var gesture = null;
  function dist(a, b) { return Math.hypot(a.x - b.x, a.y - b.y); }
  function markDragging(on) {
    var el = spreadEl || $('#spread');
    if (el) el.classList.toggle('dragging', on);
  }

  /* 缩放原点固定在舞台中心（= #spread 的 transform-origin）。
     不能用 #spread 自己的 rect：它已经把 translate 算进去了，一动坐标系就跟着动 */
  function stageCenter() {
    var r = stageEl.getBoundingClientRect();
    return { x: r.left + r.width / 2, y: r.top + r.height / 2 };
  }

  stageEl.addEventListener('pointerdown', function (e) {
    if (e.pointerType === 'mouse' && e.button !== 0) return;
    e.preventDefault();
    try { stageEl.setPointerCapture(e.pointerId); } catch (err) {}
    pointers.set(e.pointerId, { x: e.clientX, y: e.clientY });
    markDragging(true);
    if (pointers.size === 1) {
      /* 笔记模式下单指写字，不再翻页；点到纸外就什么也不做，
         避免在纸边留白处一划就跳页 */
      if (App.note.on) {
        var hit = noteTargetAt(e.clientX, e.clientY);
        if (hit && noteBegin(e, hit)) {
          if (App.note.tool === 'eraser') showEraserRing(e.clientX, e.clientY);
          gesture = { mode: 'note', t0: Date.now(), startX: e.clientX, startY: e.clientY, lastX: e.clientX, lastY: e.clientY };
          return;
        }
        gesture = { mode: 'idle', idle: true, t0: Date.now(), startX: e.clientX, startY: e.clientY, lastX: e.clientX, lastY: e.clientY };
        return;
      }
      /* 单指永远只做翻页。放大与否都不改变这一点：
         放大状态下的页内挪动交给双指，单指横滑就是翻页 */
      gesture = {
        startX: e.clientX, startY: e.clientY, lastX: e.clientX, lastY: e.clientY,
        t0: Date.now(), mode: 'turn-ready',
        basePanX: App.panX, basePanY: App.panY,
        // 速度用最近几次位移的滑动平均：小幅度但很快的一划也要算翻页
        lastT: e.timeStamp || Date.now(), lastPx: e.clientX, vx: 0
      };
    } else if (pointers.size === 2) {
      // 正写着的时候落下第二根手指：多半是要缩放，把刚起的那一笔撤掉再交给缩放
      if (gesture && gesture.mode === 'note') noteAbortForPinch();
      cancelTurn();
      var pts = Array.from(pointers.values());
      var c0 = stageCenter();
      // 舞台的布局尺寸在手势期间不会变，先量一次存着：
      // clampPan 里每帧读 offsetWidth 会强制同步布局，那就是缩放掉帧的大头
      var layoutEl = spreadEl || $('#spread');
      gesture = {
        startDist: Math.max(1, dist(pts[0], pts[1])), startZoom: App.zoom,
        startPanX: App.panX, startPanY: App.panY, mode: 'pinch', t0: Date.now(),
        baseW: layoutEl ? layoutEl.offsetWidth : stageEl.clientWidth,
        baseH: layoutEl ? layoutEl.offsetHeight : stageEl.clientHeight,
        // 舞台中心在整段手势里不会动，量一次存着：每帧再读一次 rect 会强制同步布局
        cx: c0.x, cy: c0.y,
        // 双指落点相对舞台中心的位置：缩放锚点和双指平移都靠它算
        startMidX: (pts[0].x + pts[1].x) / 2 - c0.x,
        startMidY: (pts[0].y + pts[1].y) / 2 - c0.y
      };
    }
  });

  /* 两指的坐标是分两条 pointermove 送来的：如果来一条算一次，
     就会拿「一根手指的新位置 + 另一根手指的旧位置」去量间距，缩放会跳。
     这里把结算推到下一帧（rAF）：一批事件只写一次 transform，
     既拿到两边都刷新的坐标，又不会一帧里重复触发样式重算 —— 掉帧就是这么止住的。 */
  var pinchRaf = 0;
  function schedulePinchApply() {
    if (!gesture || pinchRaf) return;
    var token = gesture;
    pinchRaf = requestAnimationFrame(function () {
      pinchRaf = 0;
      if (gesture !== token || token.mode !== 'pinch' || pointers.size < 2) return;
      applyPinchNow(token);
    });
  }

  function applyPinchNow(g) {
    var pts = Array.from(pointers.values());
    if (pts.length < 2 || !(g.startDist > 0)) return;
    var nextZoom = clamp(g.startZoom * dist(pts[0], pts[1]) / g.startDist, 0.5, 3.5);
    /* 以两指中点为锚点：缩放时中点在纸面上对应的那一点不动；
       两指一起平移时（间距不变 → ratio = 1）这里退化成「画面跟着手指走」 */
    var mid = { x: (pts[0].x + pts[1].x) / 2, y: (pts[0].y + pts[1].y) / 2 };
    var mx = mid.x - (g.cx != null ? g.cx : stageCenter().x);
    var my = mid.y - (g.cy != null ? g.cy : stageCenter().y);
    var ratio = nextZoom / g.startZoom;
    App.zoom = nextZoom;
    App.panX = mx - (g.startMidX - g.startPanX) * ratio;
    App.panY = my - (g.startMidY - g.startPanY) * ratio;
    // 用按下时量好的布局尺寸算边界，不再每帧读 offsetWidth
    var maxX = Math.max(0, (g.baseW || 0) * (App.zoom - 1) / 2);
    var maxY = Math.max(0, (g.baseH || 0) * (App.zoom - 1) / 2);
    App.panX = clamp(App.panX, -maxX, maxX);
    App.panY = clamp(App.panY, -maxY, maxY);
    applyTransform();
  }

  stageEl.addEventListener('pointermove', function (e) {
    if (!pointers.has(e.pointerId)) return;
    pointers.set(e.pointerId, { x: e.clientX, y: e.clientY });
    if (gesture && gesture.mode === 'note' && pointers.size === 1) {
      noteMove(e);
      return;
    }
    if (pointers.size >= 2 && gesture && gesture.mode === 'pinch') {
      schedulePinchApply();
      return;
    }
    if (pointers.size === 1 && gesture && gesture.mode !== 'pinch') {
      var totalDx = e.clientX - gesture.startX;
      var totalDy = e.clientY - gesture.startY;
      // 滑动速度（px/ms，左负右正）：用来区分「慢慢挪一点」和「快速一划」
      var nowT = e.timeStamp || Date.now();
      if (gesture.lastT && gesture.lastPx != null) {
        var dt = Math.max(1, nowT - gesture.lastT);
        var inst = (e.clientX - gesture.lastPx) / dt;
        gesture.vx = gesture.vx ? (gesture.vx * 0.55 + inst * 0.45) : inst;
      }
      gesture.lastT = nowT;
      gesture.lastPx = e.clientX;
      gesture.lastX = e.clientX; gesture.lastY = e.clientY;

      gesture.totalDx = totalDx;
      /* 立刻响应：横向一动就翻，不等抬手。
         阈值压到 5px（轻微一划也算），快速短划只要 2px；
         方向必须明显偏横向，避免上下滑滚误翻。 */
      if (gesture.mode === 'turn-ready') {
        var ax = Math.abs(totalDx);
        var ay = Math.abs(totalDy);
        var fast = Math.abs(gesture.vx || 0) > 0.12;
        var swipeNow = (ax >= 5 && ax > ay * 1.15) || (fast && ax >= 2 && ax > ay);
        if (swipeNow) {
          gesture.mode = 'turned';
          jumpTurn(totalDx < 0 ? 1 : -1, 1);
          return;
        }
      }
    }
  });

  function endPointer(e) {
    if (!pointers.has(e.pointerId)) return;
    var last = pointers.get(e.pointerId) || { x: e.clientX, y: e.clientY };
    var mode = gesture ? gesture.mode : null;
    if (mode === 'note') noteEnd();
    pointers.delete(e.pointerId);
    markDragging(false);
    if (pointers.size > 0) {
      /* 双指松开一只后，剩下那只不再接管翻页：
         缩放手势收尾时手指的惯性位移会误翻页，必须等重新按下才算一次新的单指手势。
         但「这轮手势原本是什么」要记下来：最后一根手指抬起时还得按它收尾
         （否则缩放回弹、平移回弹都不会执行）。 */
      var p = Array.from(pointers.values())[0];
      gesture = {
        startX: p.x, startY: p.y, lastX: p.x, lastY: p.y, t0: Date.now(), mode: 'idle', idle: true,
        releaseMode: (gesture && (gesture.mode === 'pinch' || gesture.mode === 'turn')) ? gesture.mode : null
      };
      return;
    }
    if (!gesture) return;
    hideEraserRing();
    var rel = gesture.releaseMode || mode;
    if (rel === 'pinch') {
      if (App.zoom < 1.03) { App.zoom = 1; App.panX = 0; App.panY = 0; }
      else clampPan();
      applyTransform();
    } else if (rel === 'turned') {
      /* 已经在 pointermove 里翻过了，抬手不再重复翻 */
    } else if (rel === 'swipe') {
      var d = gesture.totalDx || 0;
      if (Math.abs(d) >= 3) jumpTurn(d < 0 ? 1 : -1, 1);
    } else if (mode !== 'note' && !gesture.idle && !gesture.releaseMode) {
      /* 轻点：左右两侧边缘区翻页，只有中间那块才唤出工具栏。
         边缘区按屏宽 18% 算，最小 52px、最大 140px：
         手机上拇指够得着，折叠屏展开后也不会让「中间」只剩一条缝 */
      var dx = last.x - gesture.startX;
      var dy = last.y - gesture.startY;
      var dt = Date.now() - gesture.t0;
      if (Math.abs(dx) < 6 && Math.abs(dy) < 6 && dt < 400) {
        var box = stageEl.getBoundingClientRect();
        var zone = Math.min(140, Math.max(52, box.width * 0.18));
        var leftEdge = last.x < box.left + zone;
        var rightEdge = last.x > box.right - zone;
        if (leftEdge) turn(-1);
        else if (rightEdge) turn(1);
        else toggleReaderChrome();
      }
    }
    gesture = null;
  }
  stageEl.addEventListener('pointerup', endPointer);
  stageEl.addEventListener('pointercancel', endPointer);
  stageEl.addEventListener('dragstart', function (e) { e.preventDefault(); });
  stageEl.addEventListener('dragover', function (e) { e.preventDefault(); });
  stageEl.addEventListener('drop', function (e) {
    e.preventDefault();
    if (e.dataTransfer && e.dataTransfer.files.length) handleFiles(e.dataTransfer.files);
  });

  /* ---------------- 长按 ---------------- */

  var pressTimer = null;
  var pressStart = null;
  var LONGPRESS_MS = 420;

  function fireLongPress(info) {
    if (!info || !info.el) return;
    if (App.ctxId) return;
    App.longPressFired = true;
    clearTimeout(pressTimer);
    pressStart = null;
    var cover = info.el.querySelector('.doc-cover') || info.el;
    var r = cover.getBoundingClientRect();
    openContextMenu(info.id, info.kind, { left: r.left, top: r.top, width: r.width, height: r.height });
    if (navigator.vibrate) { try { navigator.vibrate(12); } catch (err) {} }
  }

  function bindLongPress() {
    var grid = $('#doc-grid');

    function startPress(target, x, y) {
      var card = target.closest('[data-card]');
      var folder = target.closest('[data-folder]');
      // 每一次新的触摸都先复位「刚长按过」标记，长按产生的那一次 click 才需要吞掉
      App.longPressFired = false;
      if (App.selecting || (!card && !folder) || App.view !== 'library') return;
      var el = card || folder;
      pressStart = {
        x: x, y: y, el: el,
        id: card ? card.getAttribute('data-card') : folder.getAttribute('data-folder'),
        kind: card ? 'doc' : 'folder'
      };
      clearTimeout(pressTimer);
      pressTimer = setTimeout(function () {
        if (!pressStart) return;
        fireLongPress(pressStart);
      }, LONGPRESS_MS);
    }

    function movePress(x, y) {
      if (!pressStart) return;
      // 阈值放宽到 14px：真机按住时手指会有轻微抖动
      if (Math.abs(x - pressStart.x) > 14 || Math.abs(y - pressStart.y) > 14) {
        clearTimeout(pressTimer);
        pressStart = null;
      }
    }

    function endPress() {
      clearTimeout(pressTimer);
      pressStart = null;
    }

    /* 鼠标：走 pointer；触摸：走 touch。
       分开的原因：安卓 WebView 在长按被系统接管时会补发 pointercancel，
       若和触摸共用 pointer 计时，定时器会被提前清掉，菜单永远不出现。 */
    grid.addEventListener('pointerdown', function (e) {
      if (e.pointerType === 'touch') return;
      startPress(e.target, e.clientX, e.clientY);
    });
    grid.addEventListener('pointermove', function (e) {
      if (e.pointerType === 'touch') return;
      movePress(e.clientX, e.clientY);
    });
    grid.addEventListener('pointerup', function (e) {
      if (e.pointerType === 'touch') return;
      endPress();
    });

    grid.addEventListener('touchstart', function (e) {
      if (e.touches.length !== 1) { endPress(); return; }
      var t = e.touches[0];
      startPress(e.target, t.clientX, t.clientY);
    }, { passive: true });
    grid.addEventListener('touchmove', function (e) {
      if (e.touches.length === 1) movePress(e.touches[0].clientX, e.touches[0].clientY);
    }, { passive: true });
    grid.addEventListener('touchend', function () { endPress(); }, { passive: true });
    grid.addEventListener('touchcancel', function () {
      // 系统接管长按（文本选择）会发 touchcancel，此时不能取消已经触发的菜单
      if (!App.longPressFired) endPress();
    }, { passive: true });

    // WebView 兜底：长按若先被系统转成 contextmenu，直接用它触发
    grid.addEventListener('contextmenu', function (e) {
      e.preventDefault();
      if (App.longPressFired || !pressStart) return;
      fireLongPress(pressStart);
    });
  }

  /* 侧边栏里的小文件夹：长按直接删除（走同一套二次确认），第二个删除入口 */
  function bindFolderNavPress() {
    var nav = $('#folder-nav');
    var timer = null;
    var start = null;

    function clearPress() {
      clearTimeout(timer);
      timer = null;
      if (start && start.el) start.el.classList.remove('pressing');
      start = null;
    }

    function fire() {
      if (!start) return;
      var id = start.id;
      App.navPressFired = true;
      clearPress();
      if (navigator.vibrate) { try { navigator.vibrate(12); } catch (e) {} }
      deleteFolder(id);
    }

    function down(target, x, y) {
      var row = target.closest ? target.closest('[data-collection]') : null;
      if (!row) return;
      var id = row.getAttribute('data-collection');
      if (!id || id.indexOf('f_') !== 0) return;
      App.navPressFired = false;
      clearTimeout(timer);
      start = { x: x, y: y, id: id, el: row };
      row.classList.add('pressing');
      timer = setTimeout(fire, LONGPRESS_MS);
    }

    function move(x, y) {
      if (!start) return;
      // 侧边栏本身是可以滚的，超过一点位移就当滚动，不再算长按
      if (Math.abs(x - start.x) > 12 || Math.abs(y - start.y) > 12) clearPress();
    }

    nav.addEventListener('pointerdown', function (e) {
      if (e.pointerType === 'mouse' && e.button !== 0) return;
      down(e.target, e.clientX, e.clientY);
    });
    nav.addEventListener('pointermove', function (e) { move(e.clientX, e.clientY); });
    nav.addEventListener('pointerup', clearPress);
    nav.addEventListener('pointercancel', function () { if (!App.navPressFired) clearPress(); });
    nav.addEventListener('contextmenu', function (e) {
      e.preventDefault();
      fire();
    });
  }

  /* ---------------- 事件绑定 ---------------- */

  function setupSegThumb(segEl) {
    if (!segEl || segEl.__thumbReady) return;
    segEl.__thumbReady = 1;
    segEl.classList.add('has-thumb');
    var thumb = document.createElement('i');
    thumb.className = 'seg-thumb';
    segEl.appendChild(thumb);
    var move = function () {
      var on = segEl.querySelector('.on');
      if (!on) return;
      var cr = segEl.getBoundingClientRect(), r = on.getBoundingClientRect();
      thumb.style.width = r.width + 'px';
      thumb.style.transform = 'translateX(' + (r.left - cr.left) + 'px)';
    };
    segEl.__moveThumb = move;
    requestAnimationFrame(move);
    try {
      new MutationObserver(move).observe(segEl, { subtree: true, attributes: true, attributeFilter: ['class'] });
    } catch (e) {}
  }
  function setupAllSegThumbs() {
    ['theme-seg', 'layout-seg', 'wink-mode'].forEach(function (id) { setupSegThumb(document.getElementById(id)); });
  }

  /* 二级页面：从右往左切入 / 从左往右切回 */
  function slideInRight(el) {
    if (!el) return;
    el.classList.remove('hidden');
    try {
      var a = el.animate([{ transform: 'translateX(100%)' }, { transform: 'translateX(0)' }],
        { duration: 340, easing: PAGE_EASE, fill: 'both' });
      a.onfinish = function () { try { a.cancel(); } catch (e) {} };
    } catch (e) {}
  }
  function slideOutRight(el, done) {
    if (!el) { if (done) done(); return; }
    try {
      var a = el.animate([{ transform: 'translateX(0)' }, { transform: 'translateX(100%)' }],
        { duration: 300, easing: 'cubic-bezier(0.45, 0, 0.25, 1)', fill: 'both' });
      a.onfinish = function () { try { a.cancel(); } catch (e) {} el.classList.add('hidden'); if (done) done(); };
    } catch (e) { el.classList.add('hidden'); if (done) done(); }
  }

  function bindEvents() {
    setupAllSegThumbs();
    bindPageOpenAnims();
    $('#drawer-seg').addEventListener('click', function (e) {
      var btn = e.target.closest('[data-seg]');
      if (btn) setSeg(btn.getAttribute('data-seg'));
    });

    $('#collection-nav').addEventListener('click', function (e) {
      var btn = e.target.closest('[data-collection]');
      if (btn) setCollection(btn.getAttribute('data-collection'));
    });
    $('#folder-nav').addEventListener('click', function (e) {
      // 长按删除刚刚触发过的那一次 click 要吞掉，否则删完还会跳进这个文件夹
      if (App.navPressFired) { App.navPressFired = false; return; }
      var btn = e.target.closest('[data-collection]');
      if (btn) setCollection(btn.getAttribute('data-collection'));
    });
    bindFolderNavPress();
    var delFolderBtn = $('#btn-del-folder');
    if (delFolderBtn) delFolderBtn.addEventListener('click', function () {
      if (App.collection.indexOf('f_') === 0) deleteFolder(App.collection);
    });
    $('#other-nav').addEventListener('click', function (e) {
      if (e.target.closest('#btn-settings')) { openSettings(); return; }
      var btn = e.target.closest('[data-collection]');
      if (btn) setCollection(btn.getAttribute('data-collection'));
    });

    $('#doc-grid').addEventListener('click', function (e) {
      var folderCard = e.target.closest('[data-folder]');
      var card = e.target.closest('[data-card]');
      if (App.longPressFired) { App.longPressFired = false; return; }
      if (App.selecting) {
        if (card) { toggleSelected(card.getAttribute('data-card')); return; }
        return;
      }
      if (folderCard) { setCollection(folderCard.getAttribute('data-folder')); return; }
      if (card) {
        var id = card.getAttribute('data-card');
        openDoc(id, cardRectFor(id, card));
      }
    });
    $('#doc-grid').addEventListener('dblclick', function (e) {
      var card = e.target.closest('[data-card]');
      if (card && !App.selecting) showDocMenu(card.getAttribute('data-card'));
    });
    $('#doc-grid').addEventListener('keydown', function (e) {
      if (e.key !== 'Enter') return;
      var card = e.target.closest('[data-card]');
      if (card) { var id = card.getAttribute('data-card'); openDoc(id, cardRectFor(id, card)); }
      var folderCard = e.target.closest('[data-folder]');
      if (folderCard) setCollection(folderCard.getAttribute('data-folder'));
    });
    bindLongPress();


    $('#btn-menu').addEventListener('click', function () {
      document.body.classList.add('drawer-open');
    });
    $('#drawer-backdrop').addEventListener('click', closeDrawer);
    $('#btn-drawer-folder').addEventListener('click', function () { createFolder(); });

    $('#btn-search').addEventListener('click', function () {
      document.body.classList.toggle('searching');
      if (document.body.classList.contains('searching')) setTimeout(function () { $('#search-input').focus(); }, 120);
      else setSearch('');
    });
    $('#btn-search-cancel').addEventListener('click', function () {
      document.body.classList.remove('searching');
      setSearch('');
      renderLibrary();
    });
    $('#btn-search-clear').addEventListener('click', function () {
      setSearch('');
      $('#search-input').focus();
      renderLibrary();
    });
    $('#search-input').addEventListener('input', function () {
      setSearch(this.value.trim());
      renderLibrary();
    });
    $('#btn-sort').addEventListener('click', openSortSheet);
  var vBtn = $('#btn-view');
  if (vBtn) vBtn.addEventListener('click', openViewSheet);
    var syncBtn = $('#btn-sync');
    if (syncBtn) syncBtn.addEventListener('click', function () {
      if (App.syncing) { showSyncProgress(); return; }
      syncFromNas();
    });
    $('#empty-action').addEventListener('click', function () {
      $('#file-input').value = ''; $('#file-input').click();
    });
    $('#file-input').addEventListener('change', function () { handleFiles(this.files); });

    $('#fab').addEventListener('click', function () {
      // 文件夹页的加号就是「新建文件夹」
      if (App.seg === 'folders') { createFolder(); return; }
      document.body.classList.toggle('fab-open');
    });
    $('#fab-menu').addEventListener('click', function (e) {
      var btn = e.target.closest('[data-fab]');
      if (!btn) return;
      var kind = btn.getAttribute('data-fab');
      document.body.classList.remove('fab-open');
      if (kind === 'folder') { createFolder(); return; }
      $('#file-input').setAttribute('accept', kind === 'pdf' ? 'application/pdf,.pdf,application/zip,.zip,.fscore' : 'image/*');
      $('#file-input').value = '';
      $('#file-input').click();
    });
    document.addEventListener('click', function (e) {
      if (!document.body.classList.contains('fab-open')) return;
      if (e.target.closest('#fab-wrap')) return;
      document.body.classList.remove('fab-open');
    });

    var trashClear = $('#btn-trash-clear');
    if (trashClear) trashClear.addEventListener('click', function () {
      var trashIds = App.docs.filter(function (d) { return !!d.deletedAt; }).map(function (d) { return d.id; });
      if (!trashIds.length) { toast('最近删除是空的', 1400); return; }
      openConfirm({
        title: '清空最近删除',
        text: '将会在本机永久删除最近删除中的 ' + trashIds.length + ' 本曲谱，无法恢复。',
        confirmLabel: '清空', destructive: true,
        onConfirm: function () { permanentlyDeleteDocs(trashIds); }
      });
    });
    $('#sel-cancel').addEventListener('click', function () { exitSelection(); });
    $('#sel-all').addEventListener('click', function () {
      if (App.seg === 'folders') { toast('请先进入文件夹再选择曲谱', 1700); return; }
      var list = filteredDocs();
      if (!list.length) {
        toast(findFolder(App.collection) ? '目前文件夹内没有曲谱' : '当前列表没有曲谱', 1600);
        return;
      }
      var ids = list.map(function (d) { return d.id; });
      if (App.selected.length >= ids.length) { exitSelection(); return; }
      App.selected = ids;
      refreshSelectionUI();
    });
    $('#sel-actions').addEventListener('click', function (e) {
      var btn = e.target.closest('[data-sel-action]');
      if (!btn) return;
      var action = btn.getAttribute('data-sel-action');
      var ids = App.selected.slice();
      if (!ids.length) return;
      if (action === 'fav') {
        ids.forEach(function (id) { var d = findDoc(id); if (d) { d.favorite = true; d.updatedAt = Date.now(); persistDoc(d); } });
        exitSelection(); renderLibrary(); toast('已加入收藏', 1200);
      } else if (action === 'move') {
        var items = [{ icon: 'all', label: '归类到文件夹…', action: function () { exitSelection(); openFolderPick(ids); } }];
        App.folders.forEach(function (f) {
          items.push({ icon: 'folder', label: f.name, action: function () {
          addDocsToFolder(ids, f.id);
          exitSelection();
          toast('已移动到「' + f.name + '」', 1500);
        } });
        });
        items.push({ icon: 'folderPlus', label: '新建文件夹', action: function () {
          createFolder(function (f) {
            addDocsToFolder(ids, f.id);
            exitSelection();
            toast('已移动到「' + f.name + '」', 1500);
          });
        } });
        openSheet('移动 ' + ids.length + ' 项到', items);
      } else if (action === 'restore') {
        ids.forEach(restoreDoc);
        exitSelection();
        renderLibrary();
      } else if (action === 'delete') {
        deleteDocsFlow(ids);
      }
    });

    /* 长按抬手时系统会补发一次 click，落点正是刚弹出来的遮罩：
       刚打开 420ms 内的这一下不算「点空白关闭」，否则弹层会一闪就没 */
    function justOpened() { return Date.now() - App.layerOpenedAt < 420; }
    $('#sheet-backdrop').addEventListener('click', function (e) { if (e.target === this && !justOpened()) closeSheet(); });
    $('#modal-backdrop').addEventListener('click', function (e) { if (e.target === this && !justOpened()) closeModal(); });
    // 用 pointerdown 而不是 click：长按抬手时系统会合成一次 click，
    // 那一下会正好落在刚出现的遮罩上，导致菜单「闪一下就消失」
    $('#ctx-backdrop').addEventListener('pointerdown', function (e) {
      e.preventDefault();
      closeContextMenu();
    });
    $('#share-backdrop').addEventListener('click', function (e) { if (e.target === this && !justOpened()) closeShareSheet(); });

    // 设置页
    $('#btn-settings-back').addEventListener('click', backFromSettings);
    var subBack = $('#sub-page-back');
    if (subBack) subBack.addEventListener('click', closeSubPage);
    $('#theme-seg').addEventListener('click', function (e) {
      var b = e.target.closest('[data-theme]');
      if (!b) return;
      App.prefs.theme = b.getAttribute('data-theme');
      savePrefs();
      applyTheme(true);
      renderSettings();
    });
    $('#layout-seg').addEventListener('click', function (e) {
      var b = e.target.closest('[data-layout]');
      if (!b) return;
      App.layout = b.getAttribute('data-layout');
      App.prefs.layout = App.layout;
      savePrefs();
      App.enter = 'fade';
      renderLibrary();
      renderSettings();
    });
    $('#row-sort').addEventListener('click', openSortSheet);
    var chromeToggle = $('#pref-chrome');
    if (chromeToggle) chromeToggle.addEventListener('change', function () {
      App.prefs.autoChrome = this.checked;
      savePrefs();
      renderSettings();
      if (this.checked && App.view === 'reader') showReaderChrome(true);
      else clearTimeout(App.chromeTimer);
    });
    $('#row-empty-trash').addEventListener('click', function () {
      var n = App.docs.filter(function (d) { return !!d.deletedAt; }).length;
      if (!n) { toast('最近删除是空的', 1400); return; }
      openConfirm({
        title: '清空最近删除？',
        text: '其中的 ' + n + ' 本曲谱会被彻底删除，无法恢复。',
        confirmLabel: '清空', destructive: true,
        onConfirm: function () {
          var ids = App.docs.filter(function (d) { return !!d.deletedAt; }).map(function (d) { return d.id; });
          App.docs = App.docs.filter(function (d) { return !d.deletedAt; });
          ids.forEach(function (id) { dbDelete('docs', id).catch(warnPersist); });
          renderLibrary();
          renderSettings();
          toast('最近删除已清空', 1400);
        }
      });
    });
    ['#nas-url', '#nas-user', '#nas-pass'].forEach(function (sel) {
      var el = $(sel);
      if (!el) return;
      el.addEventListener('input', function () {
        clearTimeout(App.nasSaveTimer);
        App.nasSaveTimer = setTimeout(readNasInputs, 400);
      });
      el.addEventListener('change', readNasInputs);
    });
    var winkBtn = $('#btn-wink');
    if (winkBtn) {
      var wTimer = null, wFired = false;
      winkBtn.addEventListener('pointerdown', function () {
        wFired = false;
        clearTimeout(wTimer);
        wTimer = setTimeout(function () {
          wFired = true;
          App.prefs.winkDebug = !App.prefs.winkDebug;
          savePrefs();
          var el = $('#wink-debug');
          if (el && !App.prefs.winkDebug) el.classList.add('hidden');
          /* 长按眼睛图标 = 打开「识别情况」：原生的线条人脸小窗 + 左右眼数值。
             小窗里不显示摄像头画面，只有关键点连成的轮廓，方便看什么时候认错 */
          var showMesh = !!App.prefs.winkDebug;
          if (window.ScoreStand && typeof window.ScoreStand.setMesh === 'function') {
            try { window.ScoreStand.setMesh(showMesh); } catch (e) {}
          }
          toast(showMesh ? '已显示人脸线条与数值' : '已隐藏识别画面', 1500);
        }, 600);
      });
      ['pointerup', 'pointerleave', 'pointercancel'].forEach(function (ev) {
        winkBtn.addEventListener(ev, function () { clearTimeout(wTimer); });
      });
      winkBtn.addEventListener('click', function () {
        if (wFired) { wFired = false; return; }
        toggleWink();
      });
    }
    var winkSwapInput = $('#pref-wink-swap');
    if (winkSwapInput) {
      winkSwapInput.addEventListener('change', function () {
        App.prefs.winkSwap = this.checked;
        App.prefs.winkCalibrated = false;
        var sw = this.closest('.switch');
        if (sw) sw.classList.toggle('on', this.checked);
        savePrefs();
        if (window.ScoreStand && typeof window.ScoreStand.setWinkSwap === 'function') {
          try { window.ScoreStand.setWinkSwap(this.checked); } catch (e) {}
        }
      });
    }

    var sens = $('#pref-sens');
    if (sens) {
      // 拖动时只更新文字，松手（change）才落盘并推给原生，避免每动一格都过桥
      sens.addEventListener('input', function () {
        var lv = Number(this.value) || 2;
        var sh = $('#sens-hint');
        if (sh) sh.textContent = lv + ' 档 · ' + SENS_TEXT[lv - 1];
      });
      sens.addEventListener('change', function () {
        App.prefs.sensLevel = Number(this.value) || 2;
        savePrefs();
        pushTurnCfg();
        syncTriggerUI();
      });
    }

    // 识别方式
    $$('#wink-mode button').forEach(function (b) {
      b.addEventListener('click', function () {
        App.prefs.winkMode = b.getAttribute('data-mode') === 'head' ? 'head' : 'blink';
        savePrefs();
        syncWinkModeUI();
        pushTurnCfg();
        // 切模式要重开相机才会换分析器
        if (App.winkOn) {
          App.winkOn = false;
          syncWinkMode();
        }
      });
    });

    // 眨眼：灵敏度
    var bs = $('#pref-blink-sens');
    if (bs) {
      bs.addEventListener('input', function () {
        var v = (Number(this.value) || 100) / 100;
        var h = $('#blink-sens-hint');
        if (h) h.textContent = '自动阈值 × ' + v.toFixed(2);
      });
      bs.addEventListener('change', function () {
        App.prefs.blinkSens = (Number(this.value) || 100) / 100;
        savePrefs(); pushTurnCfg(); syncWinkModeUI();
      });
    }

    // 眨眼：闭眼时间
    var bh = $('#pref-blink-hold');
    if (bh) {
      bh.addEventListener('input', function () {
        var h = $('#blink-hold-hint');
        if (h) h.textContent = this.value + 'ms · 短于它的算瞬目，不算眨眼';
      });
      bh.addEventListener('change', function () {
        App.prefs.blinkHold = Number(this.value) || 80;
        savePrefs(); pushTurnCfg(); syncWinkModeUI();
      });
    }

    var calBtn = $('#row-blink-cal');
    if (calBtn) calBtn.addEventListener('click', startCalibration);
    var expBtn = $('#row-export-log');
    if (expBtn) expBtn.addEventListener('click', function () {
      var text = '';
      try { text = buildDiagnosticLog(); } catch (e) { text = '日志生成失败'; }
      openSubPage('导出诊断日志', function (body) {
        body.innerHTML = '<p class="sub-page-note">已脱敏：不包含 NAS 地址、账号、曲谱文件名。</p>' +
          '<pre class="diag-pre"></pre>' +
          '<button class="pill-btn diag-copy" type="button">复制到剪贴板</button>';
        body.querySelector('.diag-pre').textContent = text;
        body.querySelector('.diag-copy').addEventListener('click', exportLog);
      });
    });
    var calCancel = $('#wcal-cancel');
    if (calCancel) calCancel.addEventListener('click', closeWinkCal);

    var bkExport = $('#row-backup-export');
    if (bkExport) bkExport.addEventListener('click', function () { exportBackup(); });
    var bkImport = $('#row-backup-import');
    var bkInput = $('#backup-input');
    if (bkImport && bkInput) {
      bkImport.addEventListener('click', function () { bkInput.value = ''; bkInput.click(); });
      bkInput.addEventListener('change', function () {
        var f = this.files && this.files[0];
        if (!f) return;
        openSheet('恢复备份', [
          { icon: 'restore', label: '合并到现有书库', desc: '同 id 的只补笔记与元数据，不动原有文件',
            action: function () { importBackupFile(f, 'merge'); } },
          { icon: 'trash', label: '清空后恢复', desc: '先删掉现在所有曲谱，再按备份重建', danger: true,
            action: function () { importBackupFile(f, 'replace'); } }
        ]);
      });
    }

    var nasTest = $('#row-nas-test');
    if (nasTest) nasTest.addEventListener('click', async function () {
      readNasInputs();
      var cfg = davCfg();
      var detail = $('#nas-test-detail');
      if (!cfg) { if (detail) detail.textContent = '先填服务器地址'; return; }
      if (detail) detail.textContent = '正在连接…';
      try {
        if (davBridge()) {
          var t = await davCall('test', cfg.url, cfg.user, cfg.pass);
          if (t !== 'OK') throw new Error(t || '连接失败');
        }
        var allNow = await davList(cfg);
        var list = allNow.filter(function (f) { return /\.pdf$/i.test(f.name); });
        addRecentNas(cfg.url);
        if (detail) detail.textContent = '连接成功 · ' + list.length + ' 个 PDF';
        toast('连接成功 · ' + list.length + ' 个 PDF', 2000);
      } catch (e) {
        if (detail) detail.textContent = '连接失败：' + (e && e.message ? e.message : '未知错误');
        toast('连接失败：' + (e && e.message ? e.message : '未知错误'), 2600);
      }
    });

    var quickRow = $('#row-nas-quick');
    if (quickRow) quickRow.addEventListener('click', function () {
      if (App.syncing) { toast('正在同步中…', 1400); return; }
      if (!davCfg()) { toast('先在设置里填 NAS 地址', 2000); return; }
      syncFromNas({ metaOnly: true });
    });
    var drawerImslp = $('#drawer-imslp');
    if (drawerImslp) drawerImslp.addEventListener('click', function () {
      openImslpAnimated(drawerImslp);
    });
    var imslpCancel = $('#imslp-cancel');
    if (imslpCancel) imslpCancel.addEventListener('click', closeImslpAnimated);
    var imslpGo = $('#imslp-go');
    if (imslpGo) imslpGo.addEventListener('click', function () {
      var qq = ($('#imslp-input').value || '').trim();
      if (!qq) { toast('先输入曲名', 1400); return; }
      imslpSearch(qq);
    });
    var imslpInput = $('#imslp-input');
    if (imslpInput) imslpInput.addEventListener('keydown', function (e) {
      if (e.key === 'Enter') { e.preventDefault(); imslpGo && imslpGo.click(); }
    });
    var dupRow = $('#row-find-dup');
    if (dupRow) dupRow.addEventListener('click', openDuplicatePage);
    var dupCancel = $('#dup-cancel');
    if (dupCancel) dupCancel.addEventListener('click', closeDupPage);
    var dupConfirm = $('#dup-confirm');
    if (dupConfirm) dupConfirm.addEventListener('click', confirmDupCleanup);
    var privRow = $('#row-privacy'), privDlg = $('#privacy-dialog');
    if (privRow && privDlg) {
      var privCard = privDlg.querySelector('.privacy-card');
      privRow.addEventListener('click', function () {
        openSubPage('隐私政策', function (body) {
          if (privCard) body.appendChild(privCard);
        }, function () {
          if (privCard && privDlg) privDlg.appendChild(privCard);
        });
      });
    }

    $('#row-about').addEventListener('click', function () {
      openSubPage('关于 FlipScore', function (body) {
        body.innerHTML = '<div class="about-page">' +
          '<img class="about-icon" src="icons/app-icon.png" alt="">' +
          '<h2>翻个谱</h2>' +
          '<p class="about-ver">版本 ' + esc(App.version || '') + '</p>' +
          '<p>把曲谱收进一个干净的架子：竖屏单页、横屏双页、轻划翻页，长按可分享或删除。</p>' +
          '<h4>开源组件</h4>' +
          '<ul><li>pdf.js（Apache-2.0）</li>' +
          '<li>MediaPipe Face Landmarker（Apache-2.0）</li>' +
          '<li>ML Kit（Google 服务条款）</li>' +
          '<li>CameraX / AndroidX（Apache-2.0）</li></ul>' +
          '<h4>联网服务</h4>' +
          '<ul><li>IMSLP（Petrucci Music Library）：在线搜谱、公有领域曲谱 PDF</li>' +
          '<li>MyMemory：曲名中文翻译</li></ul>' +
          '<h4>字体</h4><p>MiSans（小米，免费商用，仅引用系统字体）。</p>' +
          '<p class="about-note">完整许可见安装包内 assets/THIRD_PARTY_NOTICES.txt</p>' +
          '</div>';
      });
    });

    if (darkQuery) {
      var onScheme = function (e) {
        // 浏览器里靠 media query；壳层会给 __sysDark 直接赋值
        if (e && typeof e.matches === 'boolean') window.__sysDark = e.matches;
        if (App.prefs.theme === 'auto') applyTheme(true);
      };
      if (darkQuery.addEventListener) darkQuery.addEventListener('change', onScheme);
      else if (darkQuery.addListener) darkQuery.addListener(onScheme);
    }
    // 安卓壳在系统深浅色切换时调用（MIUI/HyperOS 的 WebView 不一定更新 media query）
    window.__onSystemTheme = function () { applyTheme(true); };

    /* 原生把设备屏幕圆角半径（CSS px）推过来。底栏最外侧的按钮压在弧线上
       会被切掉一块，所以左右内边距要加上这个半径；拿不到就保持 0。 */
    window.__setAndroidInsets = function (top, bottom, gesture) {
      try {
        var st = document.documentElement.style;
        st.setProperty('--safe-top', Math.max(0, Math.round(Number(top) || 0)) + 'px');
        st.setProperty('--safe-bottom', Math.max(0, Math.round(Number(bottom) || 0)) + 'px');
        App.insets = { top: Number(top) || 0, bottom: Number(bottom) || 0, gesture: !!gesture };
      } catch (e) {}
    };
    /* 系统栏模式：reader = 状态栏常驻 + 导航栏沉浸；normal = 状态栏和导航栏都显示 */
    function setBarsMode(mode) {
      try { if (window.ScoreStand && window.ScoreStand.setBarsMode) window.ScoreStand.setBarsMode(mode); } catch (e) {}
    }
    function syncBarsForReader() {
      if (App.view !== 'reader') { setBarsMode('normal'); return; }
      var ov = document.getElementById('overview-backdrop');
      var overviewOpen = !!ov && !ov.classList.contains('hidden');
      var chromeHidden = document.body.classList.contains('reader-chrome-hidden');
      /* 和工具栏同一个时刻切换：工具栏收起 → 两条栏一起收；工具栏唤出 → 一起出现 */
      setBarsMode((chromeHidden && !overviewOpen) ? 'immersive' : 'normal');
    }
    try {
      new MutationObserver(function () { try { syncBarsForReader(); } catch (e) {} })
        .observe(document.body, { attributes: true, attributeFilter: ['class'] });
    } catch (e) {}
    window.__setCorners = function (l, r) {
      var st = document.documentElement.style;
      var L = Math.max(0, Math.round(Number(l) || 0));
      var R = Math.max(0, Math.round(Number(r) || 0));
      st.setProperty('--corner-l', L + 'px');
      st.setProperty('--corner-r', R + 'px');
    };

    $('#btn-back').addEventListener('click', closeReader);
    // 收藏与书签都收进了「更多」：顶栏只留三个按钮，标题才能真正居中
  
  /* ---------------- 节拍器 ----------------
     用 WebAudio 的时钟做「提前排程」：每 25ms 排一次未来 120ms 内的拍子，
     不靠 setInterval 直接发声 —— 后者在 WebView 里抖动能到 ±30ms，弹琴没法用。
     重音：每小节第一拍音高更高、音量更大，按 2/3/4/6 分组。 */
  var metro = {
    ctx: null, timer: 0, on: false, bpm: 80, beats: 4,
    next: 0, beat: 0, uiTimer: 0
  };

  function metroCtx() {
    if (!metro.ctx) {
      var AC = window.AudioContext || window.webkitAudioContext;
      if (!AC) return null;
      metro.ctx = new AC();
    }
    if (metro.ctx.state === 'suspended') metro.ctx.resume();
    return metro.ctx;
  }

  /* 一拍就是一声很短的「哒」：正弦波 + 快速衰减，重音 1760Hz，弱拍 1180Hz */
  function metroClick(at, accent) {
    var ctx = metro.ctx;
    var osc = ctx.createOscillator();
    var gain = ctx.createGain();
    osc.type = 'square';
    osc.frequency.value = accent ? 1760 : 1180;
    gain.gain.setValueAtTime(0.0001, at);
    gain.gain.exponentialRampToValueAtTime(accent ? 0.28 : 0.13, at + 0.004);
    gain.gain.exponentialRampToValueAtTime(0.0001, at + (accent ? 0.055 : 0.035));
    osc.connect(gain); gain.connect(ctx.destination);
    osc.start(at); osc.stop(at + 0.08);
  }

  function metroSchedule() {
    var ctx = metro.ctx;
    if (!ctx) return;
    var spb = 60 / metro.bpm;
    while (metro.next < ctx.currentTime + 0.12) {
      var accent = metro.beat === 0;
      metroClick(metro.next, accent);
      var idx = metro.beat, t = metro.next;
      setTimeout(function () { metroFlash(idx); }, Math.max(0, (t - ctx.currentTime) * 1000));
      metro.next += spb;
      metro.beat = (metro.beat + 1) % metro.beats;
    }
  }

  function metroFlash(idx) {
    metroBeatBtn(idx === 0);
    metroDot(idx === 0);
    var dots = document.querySelectorAll('#metro-dots i');
    if (!dots.length) return;
    for (var i = 0; i < dots.length; i++) dots[i].classList.toggle('on', i === idx);
  }

  function metroRenderDots() {
    var box = $('#metro-dots');
    if (!box) return;
    var html = '';
    for (var i = 0; i < metro.beats; i++) html += '<i' + (i === 0 ? ' class="acc"' : '') + '></i>';
    box.innerHTML = html;
  }

  function metroStart() {
    var ctx = metroCtx();
    if (!ctx) return;
    metro.on = true;
    metro.beat = 0;
    metro.next = ctx.currentTime + 0.08;
    clearInterval(metro.timer);
    metro.timer = setInterval(metroSchedule, 25);
    metroSchedule();
  }

  function metroStop() {
    metro.on = false;
    clearInterval(metro.timer);
    metro.timer = 0;
    var dots = document.querySelectorAll('#metro-dots i');
    for (var i = 0; i < dots.length; i++) dots[i].classList.remove('on');
  }

  function metroSyncUI() {
    var v = $('#metro-bpm-val'), r = $('#metro-range'), t = $('#metro-toggle');
    if (v) v.textContent = String(metro.bpm);
    if (r && Number(r.value) !== metro.bpm) r.value = String(metro.bpm);
    if (t) t.textContent = metro.on ? '停止' : '开始';
    metroSyncBtn();
    $$('#metro-beats button').forEach(function (b) {
      b.classList.toggle('on', Number(b.getAttribute('data-beats')) === metro.beats);
    });
    metroRenderDots();
  }

  function metroSetBpm(v) {
    metro.bpm = clamp(Math.round(v), 40, 220);
    App.prefs.metroBpm = metro.bpm;
    savePrefs();
    metroSyncUI();
    if (metro.on) { metroStop(); metroStart(); }   // 重新排程，避免旧速度残留
  }

  var metroAnchorRect = null;
  function openMetro() {
    var panel = $('#metro-panel');
    if (!panel) return;
    if (App.prefs.metroBeats) metro.beats = App.prefs.metroBeats;
    if (App.prefs.metroBpm) metro.bpm = App.prefs.metroBpm;
    metroSyncUI();
    metroAnchorRect = popAnchorRect;
    panel.classList.remove('hidden');
    /* 小尖角对准节拍器按钮 */
    try {
      var btn = $('#btn-metronome');
      if (btn) {
        var pr = panel.getBoundingClientRect(), br = btn.getBoundingClientRect();
        if (pr.width && br.width) {
          var right = pr.right - (br.left + br.width / 2) - 5.5;
          panel.style.setProperty('--metro-arrow-right', Math.max(8, right) + 'px');
        }
      }
    } catch (e) {}
    requestAnimationFrame(function () { popupFromAnchor(panel, metroAnchorRect); });
  }

  /* keep = true：只收起面板，节拍器继续走（点谱面时的行为）
     keep = false：真的停止（点 × 或「停止」） */
  function closeMetro(keep) {
    if (!keep) metroStop();
    var panel = $('#metro-panel');
    if (panel) {
      if (metroAnchorRect && !panel.classList.contains('hidden')) {
        popupToAnchor(panel, metroAnchorRect, function () { panel.classList.add('hidden'); });
      } else {
        panel.classList.add('hidden');
      }
    }
    metroAnchorRect = null;
    metroSyncBtn();
    metroSyncDot();
  }

  /* 节拍器：工具栏按钮打开面板；面板收起但还在响时，右侧浮出一个小圆点，
     跟着拍子闪（重音更亮更大），点它再打开面板把它关掉。
     不响的时候屏幕上什么都不多 —— 不占谱面位置。 */
  var metroDotTimer = 0;
  function metroDot(accent) {
    var d = $('#metro-dot');
    if (!d || !metro.on) return;
    d.classList.add('beat');
    clearTimeout(metroDotTimer);
    metroDotTimer = setTimeout(function () { d.classList.remove('beat'); }, 110);
  }

  function metroSyncDot() {
    var d = $('#metro-dot'), panel = $('#metro-panel');
    if (!d) return;
    var closed = !panel || panel.classList.contains('hidden');
    d.classList.toggle('show', metro.on && closed);
  }

  function openMetroPanel() {
    openMetro();
    metroSyncBtn();
  }

  /* 节拍器的持久指示只在工具栏图标上：开跑后图标变蓝并跟着拍子跳一下，
     屏幕上不再有任何浮标挡谱子。点图标可随时重开面板调整或暂停。 */
  function metroBeatBtn(accent) {
    var b = $('#btn-metronome');
    if (!b || !metro.on) return;
    b.classList.add('beat');
    setTimeout(function () { b.classList.remove('beat'); }, 90);
  }

  function metroSyncBtn() {
    var b = $('#btn-metronome');
    if (b) b.classList.toggle('on', metro.on);
  }


  /* 点面板外面的任何地方（谱面、工具栏）都把它收起来 —— 节拍器继续走 */
  document.addEventListener('pointerdown', function (e) {
    var panel = $('#metro-panel');
    if (!panel || panel.classList.contains('hidden')) return;
    if (panel.contains(e.target)) return;
    var b = $('#btn-metronome');
    if (b && b.contains(e.target)) return;
    closeMetro(true);   // 只收面板，继续响
  }, true);


  /* 浮标可上下拖动；松手记住位置，轻点（没移动）则打开面板 */
  (function () {
    var d = $('#metro-dot');
    if (!d) return;
    var drag = null;
    d.addEventListener('pointerdown', function (e) {
      drag = { y: e.clientY, top: parseFloat(d.style.top) || (window.innerHeight * 0.47), moved: false, id: e.pointerId };
      try { d.setPointerCapture(e.pointerId); } catch (err) {}
      e.preventDefault();
    });
    d.addEventListener('pointermove', function (e) {
      if (!drag) return;
      var dy = e.clientY - drag.y;
      if (Math.abs(dy) > 4) drag.moved = true;
      var top = clamp(drag.top + dy, 80, window.innerHeight - 120);
      d.style.top = top + 'px';
    });
    function up(e) {
      if (!drag) return;
      var moved = drag.moved;
      drag = null;
      try { d.releasePointerCapture(e.pointerId); } catch (err) {}
      App.prefs.metroDotTop = parseFloat(d.style.top) || 0;
      savePrefs();
      if (!moved) openMetro();
    }
    d.addEventListener('pointerup', up);
    d.addEventListener('pointercancel', up);
    if (App.prefs.metroDotTop) d.style.top = App.prefs.metroDotTop + 'px';
  })();

  if ($('#btn-metronome')) {
    $('#btn-metronome').addEventListener('click', function () {
      var panel = $('#metro-panel');
      if (panel && !panel.classList.contains('hidden')) closeMetro(false);
      else openMetro();
    });
  }
    var mx = $('#metro-close'); if (mx) mx.addEventListener('click', function () { closeMetro(false); });
    var mt = $('#metro-toggle');
    if (mt) mt.addEventListener('click', function () { metro.on ? metroStop() : metroStart(); metroSyncUI(); });
    var md = $('#metro-down'); if (md) md.addEventListener('click', function () { metroSetBpm(metro.bpm - 1); });
    var mu = $('#metro-up'); if (mu) mu.addEventListener('click', function () { metroSetBpm(metro.bpm + 1); });
    var mr = $('#metro-range');
    if (mr) mr.addEventListener('input', function () { metroSetBpm(Number(mr.value)); });
    $$('#metro-beats button').forEach(function (b) {
      b.addEventListener('click', function () {
        metro.beats = Number(b.getAttribute('data-beats'));
        App.prefs.metroBeats = metro.beats;
        savePrefs();
        metro.beat = 0;
        metroSyncUI();
        if (metro.on) { metroStop(); metroStart(); }
      });
    });


  /* 音量键翻页：只在接了踏板时开。关着时音量键正常调音量/节拍器音量。 */
  function pushVolTurn() {

  }
  (function () {
    var el = $('#pref-vol-turn');
    if (!el) return;
    el.checked = !!App.prefs.volTurn;
    el.addEventListener('change', function () {
      App.prefs.volTurn = !!el.checked;
      savePrefs();
      pushVolTurn();
    });
    pushVolTurn();
  })();


  (function () {
    var el = $('#pref-show-terms');
    if (el) {
      el.checked = App.prefs.showTerms !== false;
      el.addEventListener('change', function () {
        App.prefs.showTerms = !!el.checked;
        termsOn = App.prefs.showTerms;
        savePrefs();
        $$('.term-layer').forEach(function (n) { n.remove(); });
        updateTermsBtn();
        if (termsOn) scheduleTermScan(400);
        else { clearTimeout(termScanTimer); clearTerms(); }
      });
    }
  })();

  /* 术语翻译：工具栏一键开关 */
  /* 按钮的「亮」= 当前这一屏有翻译在显示；不再跟持久化的开关走 */
  function syncTermsBtn() {
    var b = $('#btn-terms');
    if (b) b.classList.toggle('on', termsOn);
  }
  if ($('#btn-terms')) {
    var termLpTimer = 0, termLpFired = false;
    $('#btn-terms').addEventListener('pointerdown', function () {
      termLpFired = false;
      clearTimeout(termLpTimer);
      termLpTimer = setTimeout(function () {
        termLpFired = true;
        TERM_DEBUG = !TERM_DEBUG;
        toast(TERM_DEBUG ? '术语调试 开（会打印被丢弃的词）' : '术语调试 关', 1600);
      }, 650);
    });
    ['pointerup', 'pointercancel', 'pointerleave'].forEach(function (ev) {
      $('#btn-terms').addEventListener(ev, function () { clearTimeout(termLpTimer); });
    });
    function toggleTermsFromButton() {
      if (App.view !== 'reader') { toast('打开曲谱后可用', 1200); return; }
      termsOn = !termsOn;                         // 常开开关：蓝 = 开，灭 = 关
      App.prefs.showTerms = termsOn;
      savePrefs();
      syncTermsBtn();
      if (termsOn) {
        termsBusy(true);                          /* 按钮原位显示转圈，等文字出现再撤 */
        scheduleTermScan(400);                    // 开的时候马上识别当前这屏
        clearTimeout(window.__termBusyTimer);
        window.__termBusyTimer = setTimeout(function () { termsBusy(false); }, 12000);
        toast('术语翻译 开', 1000);
      } else {
        termsBusy(false);
        clearTimeout(termScanTimer);
        clearTerms();
        toast('术语翻译 关', 1000);
      }
    }
    $('#btn-terms').addEventListener('click', function () {
      if (termLpFired) return;
      toggleTermsFromButton();
    });
  }
/* ---- NAS 同步面板（唯一入口） ---- */
  (function () {
    function openNas() {
      var d = $('#nas-backdrop');
      if (!d) return;
      if (App.view === 'settings') {
        App.nasAsPage = true;
        var sheet = d.querySelector('.cloud-sheet');
        if (sheet) sheet.classList.add('in-page');
        openSubPage('NAS 双向同步', function (body) {
          if (sheet) body.appendChild(sheet);
        }, function () {
          if (sheet) sheet.classList.remove('in-page');
          App.nasAsPage = false;
          var back = $('#nas-backdrop');
          var sh = document.querySelector('#sub-page-body .cloud-sheet');
          if (back && sh) back.appendChild(sh);
        });
        var np2 = $('#nas-pass');
        if (np2 && !np2.value && App.prefs.nasRemember) {
          try { var v2 = window.ScoreStand.loadNasPassword(); if (v2) np2.value = v2; } catch (e) {}
        }
        syncNasDocLink();
        return;
      }
      d.classList.remove('hidden');
      var np = $('#nas-pass');
      if (np && !np.value && App.prefs.nasRemember) {
        try { var v = window.ScoreStand.loadNasPassword(); if (v) np.value = v; } catch (e) {}
      }
      syncNasDocLink();
    }
    function closeNas() {
      if (App.nasAsPage) {
        App.nasAsPage = false;
        var sh = document.querySelector('#sub-page-body .cloud-sheet');
        var back = $('#nas-backdrop');
        if (back && sh) back.appendChild(sh);
        closeSubPage();
        return;
      }
      var d = $('#nas-backdrop');
      if (d) d.classList.add('hidden');
    }
    var row = $('#row-nas-sync');
    if (row) row.addEventListener('click', openNas);
    var x = $('#nas-x');
    if (x) x.addEventListener('click', closeNas);
    var bd = $('#nas-backdrop');
    if (bd) bd.addEventListener('click', function (e) { if (e.target === bd) closeNas(); });
    var go = $('#nas-sync-now');
    if (go) go.addEventListener('click', function () {
      if (App.syncing) { closeNas(); showSyncProgress(); return; }
      readNasInputs();
      if (!davCfg()) { toast('先填服务器地址', 1800); return; }
      closeNas();
      syncFromNas();
    });
    var doc = $('#nas-doc');
    if (doc) doc.addEventListener('click', function (e) {
      var url = NAS_DOC_URL;
      var ok = false;
      try { ok = window.ScoreStand.openUrl(url); } catch (err) { ok = false; }
      /* 桥没起来就让链接走默认导航，WebViewClient 会交给系统浏览器 */
      if (ok) e.preventDefault();
    });
    syncNasDocLink();

    var nrem = $('#nas-remember');
    if (nrem) {
      nrem.addEventListener('change', function () {
        App.prefs.nasRemember = !!nrem.checked;
        var sw = nrem.closest('.switch');
        if (sw) sw.classList.toggle('on', nrem.checked);
        var np = $('#nas-pass');
        if (nrem.checked) {
          if (np) App.prefs.nasPass = np.value || App.prefs.nasPass || '';
          persistNasPassword();
        } else {
          App.prefs.nasPass = '';
          if (np) np.value = '';
          try { window.ScoreStand.clearNasPassword(); } catch (e) {}
        }
        savePrefs();
      });
    }
    var npw = $('#nas-pass');
    if (npw) {
      npw.addEventListener('input', function () {
        App.prefs.nasPass = npw.value;
        if (App.prefs.nasRemember) {
          try { window.ScoreStand.saveNasPassword(npw.value); } catch (e) {}
        }
      });
    }
    var noc = $('#pref-online-composer');
    if (noc) {
      noc.addEventListener('change', function () {
        App.prefs.onlineComposer = !!noc.checked;
        var sw = noc.closest('.switch');
        if (sw) sw.classList.toggle('on', noc.checked);
        savePrefs();
      });
    }
  })();

  function syncNasDocLink() {
    var a = $('#nas-doc-url');
    if (a) a.textContent = NAS_DOC_URL.replace(/^https?:\/\//, '');
    var link = $('#nas-doc');
    if (link) link.href = NAS_DOC_URL;
  }

  /* ---------------- 检查更新（GitHub Releases） ---------------- */
  var updWait = {};
  var updState = { busy: false, pendingUri: '' };
  function updateBridgeOk() {
    return !!(window.ScoreStand && typeof window.ScoreStand.checkUpdate === 'function');
  }
  function parseV(v) {
    var a = String(v || '').replace(/^v/i, '').split('.').map(function (x) { return parseInt(x, 10) || 0; });
    while (a.length < 3) a.push(0);
    return a;
  }
  function cmpV(a, b) {
    var x = parseV(a), y = parseV(b);
    /* 支持 5.1.42.1 这种四段版本号：逐段比较，缺的按 0 算 */
    var n = Math.max(x.length, y.length);
    for (var i = 0; i < n; i++) {
      var xi = x[i] || 0, yi = y[i] || 0;
      if (xi !== yi) return xi - yi;
    }
    return 0;
  }
  window.__updateChecked = function (id, ok, payload) {
    var p = updWait[id]; if (!p) return; delete updWait[id];
    if (ok) p.res(payload); else p.rej(new Error(payload || '检查更新失败'));
  };
  /* 进度走系统通知栏，页面里不再显示下载弹窗 */
  window.__updateProgress = function (id, pct) {};
  window.__updateDone = function (id, ok, payload) {
    var p = updWait[id]; if (!p) return; delete updWait[id];
    if (ok) p.res(payload); else p.rej(new Error(payload || '下载失败'));
  };
  function promptInstallApk(uri) {
    /* 安装入口在通知栏（点通知即安装）；回到应用只做提醒，不弹窗挡住阅读 */
    if (!uri) return;
    updState.pendingUri = uri;
    toast('更新已下载完成，可在通知栏点按安装', 2600);
  }
  window.__updateInstallPrompt = function (uri) { promptInstallApk(uri); };
  /* 通知里的「重试」按钮 → 回到应用后直接重新下载 */
  window.__updateRetry = function () {
    var info = updState.lastInfo;
    if (!info || !(info.url || (info.urls && info.urls.length))) {
      try { info = JSON.parse(localStorage.getItem('upd_last') || '{}'); } catch (e) { info = {}; }
    }
    if (info && (info.url || (info.urls && info.urls.length))) startUpdateDownload(info);
    else checkUpdateFlow();
  };
  /* 点「进度/失败」通知回到应用时，定位到设置里的「关于」 */
  window.__openAbout = function () {
    try { openSettings(); } catch (e) {}
    setTimeout(function () {
      var r = document.getElementById('row-version');
      if (r && r.scrollIntoView) r.scrollIntoView({ block: 'center' });
    }, 420);
  };
  /* Android 13+ 通知权限被拒绝时的一次性说明 */
  window.__notifDenied = function () {
    openConfirm({
      title: '通知权限被拒绝',
      text: '拒绝后，下载进度和「下载完成」提醒不会出现在通知栏，更新会静默下载到「下载」目录。\n\n建议允许通知，下载进度更清楚。',
      confirmLabel: '去开启', cancelLabel: '知道了',
      onConfirm: function () {
        try { if (window.ScoreStand && ScoreStand.openNotifSettings) ScoreStand.openNotifSettings(); } catch (e) {}
      }
    });
  };
  function startUpdateDownload(info) {
    updState.lastInfo = info;
    var urls = info.urls && info.urls.length ? info.urls : (info.url ? [info.url] : []);
    var name = 'FlipScore-' + String(info.tag || 'latest').replace(/[^0-9A-Za-z._-]/g, '') + '.apk';
    try {
      localStorage.setItem('upd_last', JSON.stringify({ urls: urls, tag: info.tag || '', sha256: info.sha256 || '', size: info.size || 0, name: name }));
    } catch (e) {}
    toast('已开始下载更新，进度见通知栏', 2200);
    var id = window.ScoreStand.downloadUpdate(JSON.stringify(urls), name, info.sha256 || '', info.size || 0);
    updWait[id] = {
      res: function (uri) {
        updState.pendingUri = uri || '';
        toast('下载完成，可在通知栏点按安装', 2600);
      },
      rej: function (e) {
        var msg = e && e.message ? e.message : '网络错误';
        openConfirm({
          title: '更新下载失败',
          text: msg + '\n\n请连接加速器后重试。',
          confirmLabel: '重试', cancelLabel: '取消',
          onConfirm: function () { startUpdateDownload(updState.lastInfo || info); }
        });
      }
    };
  }
  async function checkUpdateFlow() {
    var det = $('#version-detail');
    if (updState.busy) return;
    if (!updateBridgeOk()) { toast('当前版本不支持检查更新', 1800); return; }
    updState.busy = true;
    if (det) det.textContent = '正在检查更新…';
    var id = window.ScoreStand.checkUpdate(App.version || '');
    updWait[id] = {
      res: function (raw) {
        updState.busy = false;
        if (det) det.textContent = '点一下检查更新';
        var info = {};
        try { info = JSON.parse(raw || '{}'); } catch (e) { info = {}; }
        if (!info.url) {
          openConfirm({ title: '没有可下载的安装包', text: 'Release ' + (info.tag || '') + ' 里没有 .apk 资源。' });
          return;
        }
        var d = cmpV(info.tag, App.version);
        if (d <= 0) {
          openConfirm({ title: '已是最新版本', text: '当前 v' + App.version + '，最新版是 ' + (info.tag || '?') + '。' });
          return;
        }
        var notes = String(info.notes || '').split('\n').slice(0, 6).join('\n');
        openConfirm({
          title: '发现新版本 ' + (info.tag || ''),
          text: notes || '是否下载更新？',
          confirmLabel: '下载', cancelLabel: '稍后',
          onConfirm: function () { startUpdateDownload(info); }
        });
      },
      rej: function (e) {
        updState.busy = false;
        if (det) det.textContent = '点一下检查更新';
        var msg = e && e.message ? e.message : '网络不可用';
        if (msg.indexOf('404') >= 0) {
          openConfirm({ title: '还没有发布过版本', text: 'GitHub 仓库上还没有 Release，发布一个带 APK 的版本后就能在这里检查更新。' });
        } else {
          openConfirm({
            title: '检查更新失败',
            text: msg + '\n\n如果一直失败，请连接加速器后重试。',
            confirmLabel: '重试', cancelLabel: '取消',
            onConfirm: function () { checkUpdateFlow(); }
          });
        }
      }
    };
  }
  (function bindVersion() {
    var row = $('#row-version');
    if (row) row.addEventListener('click', function () { checkUpdateFlow(); });
  })();

  $('#btn-pages').addEventListener('click', openOverview);
    var uBtn = $('#btn-undo'), rBtn = $('#btn-redo');
    if (uBtn) uBtn.addEventListener('click', doUndo);
    if (rBtn) rBtn.addEventListener('click', doRedo);
    syncUndoButtons();

    bindPageBadge();
    $('#btn-close-overview').addEventListener('click', function () {
      closeOverview();
    });
    $('#overview-backdrop').addEventListener('click', function (e) { if (e.target === this) closeOverview(); });
    $('#btn-reader-more').addEventListener('click', function () {
      var doc = findDoc(App.currentId);
      if (!doc) return;
      openSheet(doc.name, [
        { icon: 'share', label: '分享', action: function () { openShareSheet(doc.id); } },
        { icon: 'edit', label: '重命名', action: function () { renameDoc(doc.id); } },
        { icon: 'move', label: '移动到文件夹', action: function () { moveDoc(doc.id); } },
        { icon: 'fav', label: doc.favorite ? '取消收藏' : '加入收藏', action: function () { toggleFavorite(doc.id); } },
        { icon: 'fav', label: '书签', desc: '给这一屏加书签，或管理已有书签', action: openBookmarkMenu },
        { icon: 'pages', label: '页面总览', action: openOverview },
        { icon: 'info', label: '共 ' + doc.pageCount + ' 页 · 当前第 ' + (App.index + 1) + ' 页', action: function () {} },
        { icon: 'trash', label: '删除', danger: true, action: function () { deleteDocsFlow([doc.id]); } }
      ]);
    });
    $('#btn-prev').addEventListener('click', function () { turn(-1); });
    $('#btn-next').addEventListener('click', function () { turn(1); });
    $('#btn-note').addEventListener('click', function () { setNoteMode(!App.note.on); });
    $('#note-done').addEventListener('click', function () { setNoteMode(false); });
    $('#note-colors').addEventListener('click', function (e) {
      var b = e.target.closest('[data-color-slot]');
      if (b) {
        var i = Number(b.getAttribute('data-color-slot'));
        selectColor(slotColor(i), i);
        if (i >= 4) { openPalette(); }   // 点第五个：先选上，再把调色盘打开
        else closePalette();
        return;
      }
      if (e.target.closest('#note-custom')) { openPalette(); return; }
    });
    $('#note-pen').addEventListener('click', function () { setNoteTool('pen'); });
    $('#note-highlighter').addEventListener('click', function () { setNoteTool('highlighter'); });
    $('#note-eraser').addEventListener('click', function () { setNoteTool('eraser'); });
    $$('#eraser-mode .seg-btn').forEach(function (b) {
      b.addEventListener('click', function () {
        var m = b.getAttribute('data-eraser-mode') === 'stroke' ? 'stroke' : 'range';
        App.note.eraserMode = m;
        App.prefs.noteEraserMode = m;
        savePrefs();
        updateNoteButtons();
        // 换模式时把圈亮一下：大小没变，但「现在这一圈会怎么擦」值得提醒
        previewEraserRing();
      });
    });
    $('#note-undo').addEventListener('click', noteUndoStep);
    var cancelBtn = $('#loading-cancel');
    if (cancelBtn) cancelBtn.addEventListener('click', function () {
      if (!App.syncing) { hideSyncProgress(); return; }
      App.taskCancelled = true;
      try { window.ScoreStand.davAbort(); } catch (e) {}
      toast('正在取消同步…', 1800);
      syncProgressSet('正在取消…', App.syncUI.ratio);
    });
    $('#note-width').addEventListener('input', function () {
      var v = Number(this.value);
      if (App.note.tool === 'eraser') {
        App.note.eraser = clamp(v || 6, 1, 14);
        App.prefs.noteEraser = App.note.eraser;
        // 边拖边把圈亮出来：改多大，一眼就看见
        previewEraserRing();
      } else if (App.note.tool === 'highlighter') {
        App.note.hlWidth = clamp(v || 15, 6, 40);
        App.prefs.noteHlWidth = App.note.hlWidth;
      } else {
        App.note.width = v || 3;
        App.prefs.noteWidth = App.note.width;
      }
      savePrefs();
    });

    // 调色盘
    $('#np-swatches').addEventListener('click', function (e) {
      var b = e.target.closest('[data-np-color]');
      if (!b) return;
      var c = b.getAttribute('data-np-color');
      App.prefs.noteCustom = c;
      selectColor(c, 4);
      var inp = $('#np-native');
      if (inp) inp.value = c;
    });
    $('#np-native').addEventListener('input', function () {
      var c = this.value;
      if (!/^#[0-9a-f]{6}$/i.test(c)) return;
      App.prefs.noteCustom = c;
      selectColor(c, 4);
    });
    $('#np-save').addEventListener('click', function () {
      var t = $('#np-targets');
      if (t) t.classList.toggle('hidden');
    });
    $('#np-targets').addEventListener('click', function (e) {
      var b = e.target.closest('[data-np-target]');
      if (!b) return;
      saveColorToSlot(Number(b.getAttribute('data-np-target')));
    });
    $('#btn-zoom-out').addEventListener('click', function () { zoomBy(-0.15); });
    $('#btn-zoom-in').addEventListener('click', function () { zoomBy(0.15); });
    $('#btn-zoom-reset').addEventListener('click', function () {
      App.zoom = 1; App.panX = 0; App.panY = 0; applyTransform(); showReaderChrome(true);
    });

    window.addEventListener('popstate', function () {
      /* 有弹窗开着时，返回键只关弹窗，停留在当前页面（不要把设置页一起关掉） */
      function vis(id) { var el = document.getElementById(id); return !!el && !el.classList.contains('hidden'); }
      var hadOverlay = false;
      try {
        if (vis('sub-page')) {
          closeSubPage();
          try { if (App.view === 'settings') history.pushState({ settings: true }, '', location.href); } catch (e) {}
          return;
        }
        /* NAS 面板属于「从设置进入的二级页面」：返回时一起退出设置，回到侧边栏 */
        if (vis('nas-backdrop')) {
          closeNas();
          if (App.view === 'settings') closeSettingsView();
          return;
        }
        if (vis('modal-backdrop')) { closeModal(); hadOverlay = true; }
        else if (vis('sheet-backdrop')) { closeSheet(); hadOverlay = true; }
        else if (vis('ctx-backdrop')) { closeContextMenu(false); hadOverlay = true; }
        else if (vis('nas-backdrop')) { closeNas(); hadOverlay = true; }
        else if (vis('share-backdrop')) { closeShareSheet(); hadOverlay = true; }
        else if (vis('wink-cal')) { closeWinkCal(); hadOverlay = true; }
        else if (document.body.classList.contains('drawer-open')) { closeDrawer(); hadOverlay = true; }
      } catch (e) {}
      if (hadOverlay) {
        /* 弹窗关掉后把历史状态补回去，避免下一次返回直接退出/跳层 */
        try {
          if (App.view === 'settings') history.pushState({ settings: true }, '', location.href);
        } catch (e) {}
        return;
      }
      if (App.view === 'settings') { closeSettingsView(); return; }
      if (App.view === 'reader') {
        try {
          termsOn = false;
          App.prefs.showTerms = false;
          clearTimeout(termScanTimer);
          clearTerms();
          termsBusy(false);
          syncTermsBtn();
        } catch (e) {}
        dropCovers();
        cancelTurn();
        closeOverview();
        clearSession();
        morphClose(App.currentId, function () {
          showView('library');
          App.readerPushed = false;
        });
      }
    });

    window.addEventListener('keydown', function (e) {
      if (App.view === 'settings') {
        if (e.key === 'Escape') backFromSettings();
        return;
      }
      if (App.view !== 'reader') {
        if (e.key === 'Escape') {
          closeContextMenu(); closeShareSheet(); closeSheet(); closeModal(); closeDrawer();
          document.body.classList.remove('fab-open');
          if (App.selecting) exitSelection();
        }
        return;
      }
      if (e.key === 'ArrowRight' || e.key === ' ' || e.key === 'PageDown') { e.preventDefault(); turn(1); }
      else if (e.key === 'ArrowLeft' || e.key === 'PageUp') { e.preventDefault(); turn(-1); }
      else if (e.key === '+' || e.key === '=') zoomBy(0.15);
      else if (e.key === '-') zoomBy(-0.15);
      else if (e.key === 'h' || e.key === 'H') toggleReaderChrome();
      else if (e.key === 'Escape') {
        if (!$('#overview-backdrop').classList.contains('hidden')) closeOverview();
        else closeReader();
      }
    });

    var resizeTimer = null;
    function onResize() {
      clearTimeout(resizeTimer);
      resizeTimer = setTimeout(function () {
        cancelTurn();
        closeContextMenu(false);
        syncOrientation();
        balanceReaderBar();
        if (App.view === 'reader') {
          App.zoom = 1; App.panX = 0; App.panY = 0;
          // 旋屏 / 折叠屏展开：旧页留在屏幕上，新尺寸的页画好再换，中间不黑屏
          renderReader(null);
        }
      }, 140);
    }
    window.addEventListener('resize', onResize);
    balanceReaderBar();
    window.addEventListener('orientationchange', onResize);
    /* 退到后台/切走 App：把还没同步的改动补一次 */
    document.addEventListener('visibilitychange', function () {
      if (document.visibilityState === 'hidden') runAutoSync();
    });
    window.addEventListener('pagehide', function () { runAutoSync(); });
  }

  /* ---------------- 启动 ---------------- */

  /* 外部「用翻个谱打开」可能比 init() 里读库还早。
     等启动完成再入库，否则 App.docs 会被 init 的赋值覆盖，书就"没导进来"。 */
  var appReadyResolve = null;
  var appReady = new Promise(function (r) { appReadyResolve = r; });

  async function init() {
    syncOrientation();
    loadPrefs();
    App.sort = App.prefs.sort;
    App.sortDir = App.prefs.sortDir || 'desc';
    App.layout = App.prefs.layout;
    /* 术语翻译：每次重开 App 一律默认关（用户要求），不沿用上次 */
    termsOn = false;
    App.prefs.showTerms = false;
    applyTheme(false);
    bindEvents();
    /* 底栏要避开设备屏幕圆角：原生知道半径，这里问一次（拿不到就保持 0） */
    try {
      if (window.ScoreStand && typeof ScoreStand.corners === 'function') {
        var cv = String(ScoreStand.corners() || '0,0').split(',');
        if (cv.length === 2) window.__setCorners(cv[0], cv[1]);
      }
    } catch (e) {}
    // 笔记的旋钮跟着偏好走：颜色 / 粗细 / 橡皮大小 / 工具
    App.note.color = App.prefs.noteColor;
    App.note.slot = slotOfColor(App.note.color);
    App.note.width = App.prefs.noteWidth;
    App.note.eraser = App.prefs.noteEraser;
    App.note.eraserMode = App.prefs.noteEraserMode || 'range';
    App.note.tool = App.prefs.noteTool;
    syncNoteUI();
    renderSegmented();
    renderSettings();
    renderLibrary();
    showView('library');
    try { setBarsMode('normal'); } catch (e) {}
    try {
      var docs = await dbAll('docs');
      var folders = await dbAll('folders');
      App.docs = docs || [];
      App.folders = folders || [];
    } catch (e) {
      App.docs = [];
      App.folders = [];
    }
    /* 内置演示曲谱已移除。那些页是 SVG 样张，尺寸写死 800x1130、
       绘制却按 1500 宽栅格化，和真实 PDF 的尺寸基准不一致，会把阅读器排版搞坏。
       老设备上播种过的样张在这里彻底清掉，默认就是空库。 */
    await purgeDemoDocs();
    loadProfiles();
    App.libReady = true;
    renderLibrary();
    renderSettings();
    if (App.docs.length && !restoreSession()) showView('library');
    startLangMaintenance();
    if (appReadyResolve) { appReadyResolve(); appReadyResolve = null; }
  }

  /* 启动后补一次语言标签：新导入的当场就有文件名猜的结果，
     老曲谱（没有 lang 字段）和只有文件名猜测的，排队在空闲时抽文本层重判。
     扫描完写回库里，之后启动不再重复。 */
  function startLangMaintenance() {
    /* 还没扫过的书先按「器乐、无语言」处理（vocal 必须有证据）；
       老版本扫过的书没有 genre 字段，也要重扫一遍 */
    var todo = App.docs.filter(function (d) {
      if (d.deletedAt || d.profiled >= 2) return false;
      return (d.kind === 'pdf' && d.buffer) || (d.kind === 'images' && d.blobs && d.blobs.length);
    });
    if (!todo.length) return;
    // 慢半拍再开工：先把首屏画完，别跟渲染抢
    setTimeout(function () { queueProfileScan(todo); }, 1200);
  }

  window.__diagErrors = [];
  window.addEventListener('error', function (e) {
    try {
      window.__diagErrors.push({ t: Date.now(), msg: String(e.message || e.error || ''), src: String(e.filename || '') + ':' + String(e.lineno || 0) });
      if (window.__diagErrors.length > 30) window.__diagErrors.shift();
    } catch (er) {}
  });

  init();

  // 开发模式（?dev=1）不注册 Service Worker，避免调试时命中旧缓存
  var DEV_MODE = /[?&]dev=1/.test(location.search);
  // 调试模式下把内部状态挂出来，方便在控制台 / 自动化里核对
  if (DEV_MODE) {
    window.App = App;
    // 导出是条长链路（渲染 → 叠笔记 → 组 PDF），单独挂出来方便在控制台/自动化里跑
    window.__dev = {
      exportPdf: exportAnnotatedPdf,
      findDoc: findDoc,
      pageLines: pdfPageLines,
      analyze: analyzePage,
      profile: profileDoc,
      onlineComposer: onlineComposerFor,
      lowStats: function () { return { lows: lowCache.size, high: pageCache.size }; },
      stripInfo: function () {
        if (!stripState) return null;
        var xs = stripOffsets();
        var track = $('#strip-track');
        var el = track.children[stripState.baseIdx];
        return {
          vw: stripState.vw, base: stripState.baseIdx, dx: stripState.dx,
          off: Math.round(stripState.offset), xs: Math.round(xs[stripState.baseIdx]),
          itemW: el ? el.offsetWidth : -1, gap: stripState.gap,
          stageW: $('#stage').clientWidth, innerW: window.innerWidth
        };
      },
      docInfo: function () { return App.docs.map(function (d) { return d.name + ' → ' + (d.composer || '-') + ' / ' + (d.key || '-'); }); },
      backup: function () { return buildBackup(); },
      fscore: function (id) { return buildFscore(findDoc(id)); },
      insertBlank: function (id, after) { return insertBlank(findDoc(id), after); },
      removeBlank: function (id, i) { return removeBlank(findDoc(id), i); },
      importFscore: function (b64) {
        var bin = atob(b64), arr = new Uint8Array(bin.length);
        for (var i = 0; i < bin.length; i++) arr[i] = bin.charCodeAt(i);
        return importFscore(arr);
      },
      restoreB64: function (b64, mode) {
        var bin = atob(b64), arr = new Uint8Array(bin.length);
        for (var i = 0; i < bin.length; i++) arr[i] = bin.charCodeAt(i);
        return restoreBackup(arr, mode || 'merge');
      },
      wipe: async function () {
        for (var i = 0; i < App.docs.length; i++) { try { await dbDelete('docs', App.docs[i].id); } catch (e) {} }
        App.docs = []; App.currentId = null; App.pdfDoc = null; App.notes = {}; renderLibrary();
        return 0;
      }
    };
  }

  /* ===== 系统「用翻个谱打开」=====
     原生把文件分块（base64）推过来，这里拼回字节，走正常导入流程并直接打开。 */
  var extJobs = {};
  window.__extBegin = function (id, name, mime, total) {
    console.log('EXT begin ' + name + ' chunks=' + total);
    extJobs[id] = { name: name, mime: mime, total: total, parts: [], got: 0 };
  };
  window.__extChunk = function (id, idx, b64) {
    var j = extJobs[id];
    if (!j) return;
    j.parts[idx] = b64;
    j.got++;
  };
  window.__extEnd = async function (id) {
    var j = extJobs[id];
    if (!j) return;
    delete extJobs[id];
    /* 外部打开一律当作「导入」：同名文件在不同目录很常见，强行去重会把另一本当成这本，
       所以不去重、每次都入库（要删自己删）。这里只等启动读完库，避免被 init 覆盖。 */
    try { await appReady; } catch (e) {}
    var bin;
    console.log('EXT end ' + j.name + ' got=' + j.got + '/' + j.total);
    try { bin = atob(j.parts.join('')); } catch (e) { toast('文件解析失败', 2200); return; }
    var bytes = new Uint8Array(bin.length);
    for (var i = 0; i < bin.length; i++) bytes[i] = bin.charCodeAt(i);
    var name = j.name || '导入的曲谱.pdf';
    if (!/\.pdf$/i.test(name)) name += '.pdf';
    try {
      var file = new File([bytes], name, { type: 'application/pdf' });
      var doc = await createPdfDoc(file);
      if (!doc) throw new Error('导入失败');
      App.collection = 'all'; App.seg = 'scores'; setSearch('');
      renderLibrary();
      openDoc(doc.id);
      toast('已打开「' + doc.name + '」', 1600);
    } catch (e) {
      console.log('EXT open err ' + e);
      toast('打开失败：' + (e && e.message ? e.message : '未知错误'), 2600);
    }
  };

  if (DEV_MODE && 'serviceWorker' in navigator) {
    navigator.serviceWorker.getRegistrations().then(function (rs) {
      rs.forEach(function (r) { r.unregister(); });
    }).catch(function () {});
  }
  if (!DEV_MODE && 'serviceWorker' in navigator && /^https?:$/.test(location.protocol)) {
    window.addEventListener('load', function () {
      navigator.serviceWorker.register('./sw.js').catch(function () {});
    });
  }
})();
