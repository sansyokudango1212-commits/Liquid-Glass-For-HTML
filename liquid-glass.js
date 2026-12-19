/*! liquid-glass.js v1.0.1 | MIT License | Credit: OSAYU®
 *  ご利用の際は、サイトのクレジットに「OSAYU®」を記載してください。
 *  <script> を1行貼って data-liquid-glass を付けるだけで、Apple Liquid Glass風の「屈折」を実装する。
 *  屈折が効くのは Chromium系 (Chrome / Edge / Opera / Brave など)。
 *  Safari / Firefox では自動でぼかしのガラスに切り替わる。
 */
(function (global) {
  'use strict';
  if (global.LiquidGlass || typeof document === 'undefined') return;

  var VERSION = '1.0.1';
  var doc = document, root = doc.documentElement;
  var ATTR = 'data-liquid-glass';
  var OPT_ATTRS = ['data-lg-strength', 'data-lg-bezel', 'data-lg-blur', 'data-lg-saturate', 'data-lg-aberration', 'data-lg-fallback-blur'];
  var STORE_KEY = 'liquidGlassMode';
  var NS = 'http://www.w3.org/2000/svg';
  var BASE_SHIFT = 64;      // strength=1 のときの、縁での最大ずらし量(px)
  var MIN_SIZE = 40;        // これより小さい要素には屈折をかけない
  var MAX_AREA = 1500000;   // これより大きい要素には屈折をかけない(マップ生成が重くなる)

  // ── 設定 ──
  var cfg = { strength: 1, bezel: 56, aberration: 1, lite: 'auto', mode: 'auto', selector: '' };
  var script = doc.currentScript;
  if (script) {
    var ds = script.dataset || {};
    if (ds.selector) cfg.selector = ds.selector;
    if (ds.mode) cfg.mode = ds.mode;
    if (ds.lite) cfg.lite = ds.lite === 'true' ? true : ds.lite === 'false' ? false : 'auto';
  }
  try { var saved = localStorage.getItem(STORE_KEY); if (saved === 'on' || saved === 'off' || saved === 'auto') cfg.mode = saved; } catch (e) {}

  // ── ブラウザ判定 ──
  // backdrop-filter に SVGフィルタ(url())を渡せるのは Chromium系だけ。機能検出ができないのでUAで判定する。
  var brands = (navigator.userAgentData && navigator.userAgentData.brands) || [];
  var ua = navigator.userAgent || '';
  var chromium = brands.some(function (b) { return /Chromium/.test(b.brand); }) ||
    (/\b(Chrome|Chromium|Edg)\//.test(ua) && !/\b(CriOS|EdgiOS|FxiOS|Firefox)\b/.test(ua));
  var backdropOK = !!(global.CSS && CSS.supports && (CSS.supports('backdrop-filter', 'blur(1px)') || CSS.supports('-webkit-backdrop-filter', 'blur(1px)')));
  var supported = chromium && backdropOK;

  function mq(q) { return global.matchMedia ? global.matchMedia(q) : { matches: false }; }
  var reducedTransp = mq('(prefers-reduced-transparency: reduce)');
  var coarse = mq('(hover: none) and (pointer: coarse)').matches;

  var active = false, booted = false;
  function computeActive() {
    if (cfg.mode === 'off') return false;
    if (!supported) return false;
    if (cfg.mode === 'on') return true;
    return !reducedTransp.matches;
  }
  // タッチ端末では色収差なしの「軽量屈折」にする(強制ONならフル品質)
  function isLite() { return cfg.lite === 'auto' ? (coarse && cfg.mode !== 'on') : !!cfg.lite; }
  function scrollGuard() { return coarse && cfg.mode !== 'on'; }

  // ── CSS(自動注入) ──
  // 見た目の既定値は :where() で詳細度0にしてあるので、自分のCSSで簡単に上書きできる。
  var CSS_TEXT =
    '@property --lg-url{syntax:"*";inherits:false}' +
    '[data-liquid-glass]{' +
      '-webkit-backdrop-filter:blur(var(--lg-fallback-blur,14px)) saturate(var(--lg-saturate,1.8));' +
      'backdrop-filter:blur(var(--lg-fallback-blur,14px)) saturate(var(--lg-saturate,1.8))}' +
    'html[data-lg="on"] [data-liquid-glass]{' +
      '-webkit-backdrop-filter:var(--lg-url,) blur(var(--lg-blur,3px)) saturate(var(--lg-saturate,1.8));' +
      'backdrop-filter:var(--lg-url,) blur(var(--lg-blur,3px)) saturate(var(--lg-saturate,1.8))}' +
    'html[data-lg="on"].lg-scrolling [data-liquid-glass]{' +
      '-webkit-backdrop-filter:blur(var(--lg-blur,3px)) saturate(var(--lg-saturate,1.8));' +
      'backdrop-filter:blur(var(--lg-blur,3px)) saturate(var(--lg-saturate,1.8))}' +
    ':where([data-liquid-glass]:not([data-lg-unstyled])){' +
      'background:var(--lg-bg,rgba(255,255,255,.10));' +
      'border:1px solid var(--lg-border,rgba(255,255,255,.28));' +
      'border-radius:var(--lg-radius,24px);' +
      'box-shadow:var(--lg-shadow,0 8px 32px rgba(0,0,0,.18),inset 0 1px 0 rgba(255,255,255,.35))}';
  var styleEl = doc.createElement('style');
  styleEl.setAttribute('data-liquid-glass-style', '');
  styleEl.textContent = CSS_TEXT;
  (doc.head || root).appendChild(styleEl);

  // ── 変位マップ(SDF) ──
  function sgn(v) { return v < 0 ? -1 : 1; }
  function makeMap(w, h, r, bezel, D) {
    var mw = Math.max(2, Math.ceil(w / D)), mh = Math.max(2, Math.ceil(h / D));
    var hw = mw / 2, hh = mh / 2;
    var rr = Math.min(r / D, hw, hh), bw = Math.min(bezel / D, hw, hh);
    var c = doc.createElement('canvas'); c.width = mw; c.height = mh;
    var cx = c.getContext('2d'), img = cx.createImageData(mw, mh), d = img.data;
    for (var y = 0; y < mh; y++) {
      for (var x = 0; x < mw; x++) {
        var px = x + 0.5 - hw, py = y + 0.5 - hh;
        var qx = Math.abs(px) - (hw - rr), qy = Math.abs(py) - (hh - rr);
        var ox = Math.max(qx, 0), oy = Math.max(qy, 0), len = Math.hypot(ox, oy);
        var dist = -(len + Math.min(Math.max(qx, qy), 0) - rr);   // 縁からの内向き距離
        var R = 128, G = 128;
        if (dist >= 0 && dist < bw) {
          var t = dist / bw, mag = (1 - t) * (1 - t);              // 縁ほど強く、中心はほぼ歪まない凸レンズ形
          var nx, ny;
          if (len > 0) { nx = ox / len * sgn(px); ny = oy / len * sgn(py); }
          else if (qx > qy) { nx = sgn(px); ny = 0; } else { nx = 0; ny = sgn(py); }
          R = 128 - nx * mag * 127; G = 128 - ny * mag * 127;
        }
        var k = (y * mw + x) * 4;
        d[k] = R; d[k + 1] = G; d[k + 2] = 128; d[k + 3] = 255;
      }
    }
    cx.putImageData(img, 0, 0);
    return c.toDataURL('image/png');
  }

  // ── SVGフィルタ ──
  var svg = null, defs = null, made = {};
  function ensureSvg() {
    if (svg || !doc.body) return;
    svg = doc.createElementNS(NS, 'svg');
    svg.setAttribute('width', '0'); svg.setAttribute('height', '0'); svg.setAttribute('aria-hidden', 'true');
    svg.style.cssText = 'position:absolute;pointer-events:none';
    defs = doc.createElementNS(NS, 'defs');
    svg.appendChild(defs);
    doc.body.appendChild(svg);
  }
  function ensureFilter(w, h, r, o) {
    var lite = isLite();
    var key = [w, h, r, o.bezel, o.strength.toFixed(2), o.aberration.toFixed(2), lite ? 'L' : 'F'].join('_');
    var id = 'lg-' + key.replace(/[^\w]/g, '_');
    if (made[key]) return id;
    var S = BASE_SHIFT * 2 * o.strength;
    var disp = function (sc, res) {
      return '<feDisplacementMap in="SourceGraphic" in2="map" scale="' + sc.toFixed(2) + '" xChannelSelector="R" yChannelSelector="G" result="' + res + '"/>';
    };
    var mat = function (src, values, res) {
      return '<feColorMatrix in="' + src + '" type="matrix" values="' + values + '" result="' + res + '"/>';
    };
    var D = lite ? 3 : 2;
    var head = '<filter id="' + id + '" x="0" y="0" width="' + w + '" height="' + h + '" filterUnits="userSpaceOnUse" primitiveUnits="userSpaceOnUse" color-interpolation-filters="sRGB">' +
      '<feImage href="' + makeMap(w, h, r, o.bezel, D) + '" x="0" y="0" width="' + w + '" height="' + h + '" preserveAspectRatio="none" result="map"/>';
    var body;
    if (lite || o.aberration <= 0.001) {
      body = disp(S * 0.94, 'out');
    } else {
      // R/G/Bで変位量を変えて色収差を作る(中心はほぼ歪まないので色ずれも出ない)
      var a = o.aberration;
      body = disp(S, 'dr') + disp(S * Math.max(0.2, 1 - 0.06 * a), 'dg') + disp(S * Math.max(0.2, 1 - 0.12 * a), 'db') +
        mat('dr', '1 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 1 0', 'r') +
        mat('dg', '0 0 0 0 0 0 1 0 0 0 0 0 0 0 0 0 0 0 1 0', 'g') +
        mat('db', '0 0 0 0 0 0 0 0 0 0 0 0 1 0 0 0 0 0 1 0', 'b') +
        '<feBlend in="r" in2="g" mode="screen" result="rg"/><feBlend in="rg" in2="b" mode="screen"/>';
    }
    defs.insertAdjacentHTML('beforeend', head + body + '</filter>');
    made[key] = id;
    return id;
  }

  // ── 要素ごとの処理 ──
  function clamp(v, a, b) { return Math.min(b, Math.max(a, v)); }
  function readNum(el, name, def) {
    var v = parseFloat(el.getAttribute('data-lg-' + name));
    return isFinite(v) ? v : def;
  }
  function setVar(el, cssName, attrName, unit) {
    var v = parseFloat(el.getAttribute('data-lg-' + attrName));
    if (isFinite(v)) el.style.setProperty(cssName, v + unit); else el.style.removeProperty(cssName);
  }
  function readRadius(el, w, h) {
    var v = getComputedStyle(el).borderTopLeftRadius, n = parseFloat(v) || 0;
    if (/%/.test(v)) n = Math.min(w, h) * n / 100;
    return Math.round(Math.min(n, w / 2, h / 2));
  }
  function applyEl(el) {
    setVar(el, '--lg-blur', 'blur', 'px');
    setVar(el, '--lg-saturate', 'saturate', '');
    setVar(el, '--lg-fallback-blur', 'fallback-blur', 'px');
    var o = {
      strength: clamp(readNum(el, 'strength', cfg.strength), 0, 4),
      bezel: clamp(Math.round(readNum(el, 'bezel', cfg.bezel)), 4, 240),
      aberration: clamp(readNum(el, 'aberration', cfg.aberration), 0, 3)
    };
    var w = el.offsetWidth, h = el.offsetHeight;
    if (!active || o.strength <= 0 || w < MIN_SIZE || h < MIN_SIZE || w * h > MAX_AREA) {
      el.style.removeProperty('--lg-url');
      return;
    }
    ensureSvg();
    el.style.setProperty('--lg-url', 'url(#' + ensureFilter(w, h, readRadius(el, w, h), o) + ')');
  }
  function clearEl(el) {
    el.style.removeProperty('--lg-url');
    ['--lg-blur', '--lg-saturate', '--lg-fallback-blur'].forEach(function (p) { el.style.removeProperty(p); });
  }

  // 使われなくなったフィルタを掃除する
  function gc() {
    var keys = Object.keys(made);
    if (keys.length <= 40) return;
    var used = {};
    els.forEach(function (el) {
      var v = el.style.getPropertyValue('--lg-url'); if (v) used[v.slice(5, -1)] = 1;
    });
    keys.forEach(function (k) {
      if (used[made[k]]) return;
      var f = defs.querySelector('#' + made[k]); if (f) f.remove();
      delete made[k];
    });
  }

  // ── 監視 ──
  var els = new Set(), pending = new Set(), timer = 0, ro = null, mo = null;
  function schedule(ms) { clearTimeout(timer); timer = setTimeout(flush, ms); }
  function flush() {
    timer = 0;
    pending.forEach(function (el) { if (els.has(el)) applyEl(el); });
    pending.clear();
    if (defs) gc();
  }
  function watch(el) {
    if (els.has(el)) return;
    els.add(el); if (ro) ro.observe(el);
    pending.add(el); schedule(0);
  }
  function unwatch(el) {
    if (!els.has(el)) return;
    els.delete(el); pending.delete(el); if (ro) ro.unobserve(el);
    clearEl(el);
  }
  function tag(el) { if (!el.hasAttribute(ATTR)) el.setAttribute(ATTR, ''); }
  function scan(node) {
    if (node.nodeType !== 1) return;
    if (cfg.selector && node.matches(cfg.selector)) tag(node);
    if (node.hasAttribute(ATTR)) watch(node);
    if (!node.querySelectorAll) return;
    if (cfg.selector) node.querySelectorAll(cfg.selector).forEach(tag);
    node.querySelectorAll('[' + ATTR + ']').forEach(watch);
  }

  function recompute() {
    active = computeActive();
    root.setAttribute('data-lg', active ? 'on' : 'off');
    if (!scrollGuard()) root.classList.remove('lg-scrolling');
    if (!booted) return;
    els.forEach(function (el) { pending.add(el); });
    schedule(0);
  }

  function boot() {
    if (booted) return;
    booted = true;
    ensureSvg();
    ro = new ResizeObserver(function (entries) {
      entries.forEach(function (e) { pending.add(e.target); });
      schedule(100);
    });
    mo = new MutationObserver(function (list) {
      list.forEach(function (rec) {
        if (rec.type === 'childList') {
          rec.addedNodes.forEach(scan);
          rec.removedNodes.forEach(function (n) {
            if (n.nodeType !== 1) return;
            if (els.has(n)) unwatch(n);
            n.querySelectorAll && n.querySelectorAll('[' + ATTR + ']').forEach(function (c) { if (!c.isConnected) unwatch(c); });
          });
        } else if (rec.type === 'attributes') {
          var t = rec.target;
          if (rec.attributeName === ATTR) {
            if (t.hasAttribute(ATTR)) watch(t); else unwatch(t);
          } else if (els.has(t)) { pending.add(t); schedule(0); }
        }
      });
    });
    mo.observe(doc.body, { childList: true, subtree: true, attributes: true, attributeFilter: [ATTR].concat(OPT_ATTRS) });
    scan(doc.body);
    recompute();
  }

  // タッチ端末はスクロール中だけ屈折を外して通常のぼかしにする(止まって160ms後に戻る)。
  // スクロール中は背景が毎フレーム変わり、SVGフィルタ付きbackdrop-filterが最も重くなるため。
  if (coarse) {
    var scrollTimer = 0, scrolling = false;
    global.addEventListener('scroll', function () {
      if (!active || !scrollGuard()) return;
      if (!scrolling) { scrolling = true; root.classList.add('lg-scrolling'); }
      clearTimeout(scrollTimer);
      scrollTimer = setTimeout(function () { scrolling = false; root.classList.remove('lg-scrolling'); }, 160);
    }, { passive: true, capture: true });
  }
  if (reducedTransp.addEventListener) reducedTransp.addEventListener('change', recompute);
  else if (reducedTransp.addListener) reducedTransp.addListener(recompute);

  // ── 公開API ──
  var OPT_MAP = { strength: 'strength', bezel: 'bezel', blur: 'blur', saturate: 'saturate', aberration: 'aberration', fallbackBlur: 'fallback-blur' };
  var api = {
    version: VERSION,
    get supported() { return supported; },   // この環境で屈折が使えるか
    get active() { return active; },          // いま屈折が有効か
    get mode() { return cfg.mode; },          // 'auto' | 'on' | 'off'
    // 要素にガラスを適用する。opts は strength / bezel / blur / saturate / aberration / fallbackBlur
    apply: function (el, opts) {
      el.setAttribute(ATTR, '');
      if (opts) Object.keys(opts).forEach(function (k) {
        if (OPT_MAP[k]) el.setAttribute('data-lg-' + OPT_MAP[k], String(opts[k]));
      });
      if (booted) watch(el);
      return el;
    },
    remove: function (el) {
      el.removeAttribute(ATTR);
      OPT_ATTRS.forEach(function (a) { el.removeAttribute(a); });
      unwatch(el);
    },
    // 全要素のフィルタを作り直す(要素の見た目をJSで変えたあとなどに)
    refresh: function () { if (!booted) return; els.forEach(function (el) { pending.add(el); }); schedule(0); },
    // 'auto'(既定) / 'on'(強制ON) / 'off'(屈折を使わずぼかしのみ)。persist=true でlocalStorageに保存
    setMode: function (m, persist) {
      if (m !== 'auto' && m !== 'on' && m !== 'off') return;
      cfg.mode = m;
      if (persist) { try { localStorage.setItem(STORE_KEY, m); } catch (e) {} }
      recompute();
    },
    // 全体の既定値を変える。例: LiquidGlass.configure({ strength: 1.4, blur: 2 })
    configure: function (o) {
      o = o || {};
      ['strength', 'bezel', 'aberration'].forEach(function (k) { if (isFinite(o[k])) cfg[k] = +o[k]; });
      if (o.lite !== undefined) cfg.lite = o.lite;
      if (isFinite(o.blur)) root.style.setProperty('--lg-blur', o.blur + 'px');
      if (isFinite(o.saturate)) root.style.setProperty('--lg-saturate', String(o.saturate));
      if (isFinite(o.fallbackBlur)) root.style.setProperty('--lg-fallback-blur', o.fallbackBlur + 'px');
      if (typeof o.selector === 'string') { cfg.selector = o.selector; if (booted) scan(doc.body); }
      api.refresh();
    }
  };
  global.LiquidGlass = api;

  active = computeActive();
  root.setAttribute('data-lg', active ? 'on' : 'off');
  if (!supported && global.console) console.info('[LiquidGlass] この環境では屈折が使えないため、ぼかしのガラスで表示します (屈折: Chrome / Edge など Chromium系のみ)');

  if (doc.readyState === 'loading') doc.addEventListener('DOMContentLoaded', boot); else boot();
})(typeof window !== 'undefined' ? window : this);
