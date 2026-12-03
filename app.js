/* Osonbor PWA — ekranlar runtime'i va native uslubdagi navigatsiya.
   Ekranlar screens.json da: canvas'dagi .dc.html fayllardan build.py yig'adi. */
(function () {
  'use strict';

  var TABS = ['Main', 'Tarix', 'Profil'];
  var DARK = { MainTun: 1, NarxlarTun: 1 };
  var FLOWS = [
    ['Taksi', 'sv-taxi', 'car', 'Qidiruv', 'marshrut → narxlar'],
    ['Yetkazish', 'sv-dost', 'box', 'YetkazishBosh', 'kuryer narxlari'],
    ['Ovqat', 'sv-food', 'utensils', 'OvqatBosh', 'bir taom, 3 kanal'],
    ['Aviachipta', 'sv-avia', 'plane', 'AviaBosh', 'bagaj bilan jami'],
    ['Onboarding', '', 'sparkle', 'Splash', 'birinchi kirish'],
    ['Tungi rejim', '', 'moon', 'MainTun', 'bosh sahifa'],
    ['Holatlar', '', 'wifi-off', 'InternetYoq', 'internet yo‘q']
  ];

  var S = null;                 // ekranlar ma'lumoti
  var stage = document.getElementById('stage');
  var device = document.getElementById('device');
  var H = 844, SC = 1, desk = false;
  var standalone = (window.matchMedia && matchMedia('(display-mode: standalone)').matches) || navigator.standalone === true;
  var ios = /iphone|ipad|ipod/i.test(navigator.userAgent);
  var store = {
    get: function (k) { try { return localStorage.getItem('osb.' + k); } catch (e) { return null; } },
    set: function (k, v) { try { localStorage.setItem('osb.' + k, v); } catch (e) { /* xususiy rejim */ } }
  };

  /* ================= DC runtime ================= */
  function DCLogic(props) { this.props = props || {}; this.state = {}; }
  DCLogic.prototype.setState = function (s) {
    var n = typeof s === 'function' ? s(this.state, this.props) : s;
    this.state = Object.assign({}, this.state, n);
    if (this.__schedule) this.__schedule();
  };
  DCLogic.prototype.forceUpdate = function () { if (this.__schedule) this.__schedule(); };

  var classes = {}, templates = {};
  function compile(name) {
    if (classes[name]) return classes[name];
    var C;
    try { C = new Function('DCLogic', S[name].code + '\n;return Component;')(DCLogic); }
    catch (e) { console.error('[osb] ' + name, e); C = function (p) { DCLogic.call(this, p); }; C.prototype = Object.create(DCLogic.prototype); C.prototype.renderVals = function () { return {}; }; }
    return (classes[name] = C);
  }
  function template(name) {
    if (!templates[name]) { var t = document.createElement('template'); t.innerHTML = S[name].tpl; templates[name] = t.content; }
    return templates[name];
  }

  var ONE = /^\{\{\s*([^}]*?)\s*\}\}$/, ANY = /\{\{\s*([^}]*?)\s*\}\}/g;
  function lookup(expr, scope) {
    if (expr === 'true') return true;
    if (expr === 'false') return false;
    if (expr === 'null') return null;
    if (/^-?\d+(\.\d+)?$/.test(expr)) return +expr;
    if (/^(['"]).*\1$/.test(expr)) return expr.slice(1, -1);
    var v = scope, parts = expr.split('.');
    for (var i = 0; i < parts.length; i++) { if (v == null) return undefined; v = v[parts[i]]; }
    return v;
  }
  function interp(str, scope) {
    var m = str.match(ONE);
    if (m) return lookup(m[1], scope);
    return str.replace(ANY, function (_, e) { var v = lookup(e, scope); return v == null ? '' : String(v); });
  }
  function camel(s) { return s.replace(/-([a-z])/g, function (_, c) { return c.toUpperCase(); }); }

  function build(node, scope, out) {
    if (node.nodeType === 3) {
      var t = node.data;
      out.appendChild(document.createTextNode(t.indexOf('{{') >= 0 ? String(interp(t, scope) == null ? '' : interp(t, scope)) : t));
      return;
    }
    if (node.nodeType !== 1) return;
    var tag = node.localName, i, c;
    if (tag === 'sc-for') {
      var list = interp(node.getAttribute('list') || '', scope);
      var as = node.getAttribute('as') || 'item';
      if (Array.isArray(list)) list.forEach(function (it, idx) {
        var s = Object.create(scope); s[as] = it; s.$index = idx;
        for (var j = 0; j < node.childNodes.length; j++) build(node.childNodes[j], s, out);
      });
      return;
    }
    if (tag === 'sc-if') {
      if (interp(node.getAttribute('value') || '', scope)) for (i = 0; i < node.childNodes.length; i++) build(node.childNodes[i], scope, out);
      return;
    }
    if (tag === 'helmet') return;
    if (tag === 'dc-import') {
      var props = {};
      for (i = 0; i < node.attributes.length; i++) {
        var at = node.attributes[i];
        if (at.name === 'name' || at.name.indexOf('hint-') === 0) continue;
        props[camel(at.name)] = interp(at.value, scope);
      }
      var host = document.createElement('div');
      host.className = 'dc-import';
      host.__import = { name: node.getAttribute('name'), props: props };
      out.appendChild(host);
      return;
    }
    var el = node.namespaceURI === 'http://www.w3.org/1999/xhtml' ? document.createElement(tag) : document.createElementNS(node.namespaceURI, node.localName);
    for (i = 0; i < node.attributes.length; i++) {
      var a = node.attributes[i], n = a.name;
      if (n.indexOf('hint-') === 0) continue;
      if (n.length > 2 && n.slice(0, 2).toLowerCase() === 'on' && a.value.indexOf('{{') >= 0) {
        (el.__h || (el.__h = {}))[n.slice(2).toLowerCase()] = interp(a.value, scope);
        continue;
      }
      var v = a.value.indexOf('{{') >= 0 ? interp(a.value, scope) : a.value;
      if (v === false || v == null) continue;
      el.setAttribute(n, v === true ? '' : String(v));
    }
    for (c = 0; c < node.childNodes.length; c++) build(node.childNodes[c], scope, el);
    out.appendChild(el);
  }

  function bind(el) {
    if (!el.__h) return;
    el.__bt = el.__bt || {};
    Object.keys(el.__h).forEach(function (type) {
      if (el.__bt[type]) return;
      el.__bt[type] = 1;
      el.addEventListener(type, function (ev) {
        var f = el.__h && el.__h[type];
        if (typeof f === 'function') { if (type === 'click') haptic(); f(ev); }
      });
    });
  }
  function bindTree(n) {
    if (n.nodeType !== 1) return;
    bind(n);
    var all = n.querySelectorAll('*');
    for (var i = 0; i < all.length; i++) bind(all[i]);
  }
  function same(o, n) {
    return o.nodeType === n.nodeType && (o.nodeType !== 1 || (o.localName === n.localName && o.namespaceURI === n.namespaceURI && !!o.__import === !!n.__import));
  }
  function morphChildren(parent, src) {
    var nk = Array.prototype.slice.call(src.childNodes), ok = Array.prototype.slice.call(parent.childNodes), i;
    for (i = 0; i < nk.length; i++) {
      var n = nk[i], o = ok[i];
      if (!o) { parent.appendChild(n); bindTree(n); }
      else if (same(o, n)) morphNode(o, n);
      else { parent.replaceChild(n, o); bindTree(n); }
    }
    for (; i < ok.length; i++) parent.removeChild(ok[i]);
  }
  function morphNode(o, n) {
    if (o.nodeType === 3) { if (o.data !== n.data) o.data = n.data; return; }
    if (o.nodeType !== 1) return;
    var i, a;
    for (i = o.attributes.length - 1; i >= 0; i--) { a = o.attributes[i].name; if (!n.hasAttribute(a)) o.removeAttribute(a); }
    for (i = 0; i < n.attributes.length; i++) { a = n.attributes[i]; if (o.getAttribute(a.name) !== a.value) o.setAttribute(a.name, a.value); }
    o.__h = n.__h; bind(o);
    if (o.__mount) { o.__mount.update(n.__import.props); return; }
    morphChildren(o, n);
  }

  function Mount(name, props, host) {
    this.name = name; this.host = host; this.pending = false;
    var C = compile(name);
    this.inst = new C(Object.assign({}, S[name].defaults, props));
    var self = this;
    this.inst.__schedule = function () { self.schedule(); };
    this.render();
  }
  Mount.prototype.schedule = function () {
    var self = this;
    if (this.pending) return;
    this.pending = true;
    Promise.resolve().then(function () { self.pending = false; self.render(); });
  };
  Mount.prototype.update = function (props) { this.inst.props = Object.assign({}, S[this.name].defaults, props); this.schedule(); };
  Mount.prototype.render = function () {
    var vals;
    try { vals = this.inst.renderVals() || {}; } catch (e) { console.error('[osb] renderVals ' + this.name, e); vals = {}; }
    var frag = document.createDocumentFragment(), tpl = template(this.name);
    for (var i = 0; i < tpl.childNodes.length; i++) build(tpl.childNodes[i], vals, frag);
    morphChildren(this.host, frag);
    var hosts = this.host.querySelectorAll('.dc-import');
    for (var j = 0; j < hosts.length; j++) if (!hosts[j].__mount && hosts[j].__import && S[hosts[j].__import.name]) hosts[j].__mount = new Mount(hosts[j].__import.name, hosts[j].__import.props, hosts[j]);
  };

  /* ================= navigatsiya ================= */
  var stack = [], busy = false;
  var EASE = 'cubic-bezier(.2,.85,.25,1)';
  function top() { return stack[stack.length - 1]; }
  function makeLayer(name) {
    var layer = document.createElement('div');
    layer.className = 'layer';
    layer.setAttribute('data-screen', name);
    var host = document.createElement('div');
    host.className = 'host';
    layer.appendChild(host);
    var shade = document.createElement('div');
    shade.className = 'shade';
    layer.appendChild(shade);
    stage.appendChild(layer);
    var mount = new Mount(name, {}, host);
    return { name: name, layer: layer, mount: mount, shade: shade, sheet: !!layer.querySelector('.scrim') && !!layer.querySelector('.sheet') };
  }
  function anim(el, frames, dur, easing) {
    if (!el || !el.animate) return Promise.resolve();
    var a = el.animate(frames, { duration: dur, easing: easing || EASE, fill: 'forwards' });
    return a.finished.then(function () { return a; }, function () { return a; });
  }
  function clear(el) { if (el && el.getAnimations) el.getAnimations().forEach(function (a) { a.cancel(); }); }

  function enterAnim(cur, next) {
    if (next.sheet) {
      var sh = next.layer.querySelector('.sheet');
      return Promise.all([
        anim(next.layer, [{ opacity: 0 }, { opacity: 1 }], 220, 'ease-out'),
        anim(sh, [{ transform: 'translateY(100%)' }, { transform: 'translateY(0)' }], 420)
      ]).then(function () { clear(next.layer); clear(sh); });
    }
    return Promise.all([
      anim(next.layer, [{ transform: 'translateX(100%)' }, { transform: 'translateX(0)' }], 380),
      cur ? anim(cur.layer, [{ transform: 'translateX(0)' }, { transform: 'translateX(-28%)' }], 380) : null,
      cur ? anim(cur.shade, [{ opacity: 0 }, { opacity: 0.14 }], 380) : null
    ]).then(function () { clear(next.layer); });
  }
  function exitAnim(cur, prev, fromX) {
    prev.layer.hidden = false;
    if (cur.sheet) {
      var sh = cur.layer.querySelector('.sheet');
      clear(prev.layer); clear(prev.shade);
      return Promise.all([
        anim(sh, [{ transform: 'translateY(0)' }, { transform: 'translateY(100%)' }], 300, 'cubic-bezier(.4,0,1,1)'),
        anim(cur.layer, [{ opacity: 1 }, { opacity: 0 }], 300, 'ease-in')
      ]);
    }
    var x = fromX || 0, w = 390, dur = Math.max(160, 340 * (1 - x / w));
    return Promise.all([
      anim(cur.layer, [{ transform: 'translateX(' + x + 'px)' }, { transform: 'translateX(100%)' }], dur),
      anim(prev.layer, [{ transform: 'translateX(' + (-0.28 * (w - x)) + 'px)' }, { transform: 'translateX(0)' }], dur),
      anim(prev.shade, [{ opacity: 0.14 * (1 - x / w) }, { opacity: 0 }], dur)
    ]).then(function () { clear(prev.layer); clear(prev.shade); });
  }

  function go(name, opts) {
    opts = opts || {};
    if (!S[name] || busy) return Promise.resolve();
    var cur = top();
    if (cur && cur.name === name && !opts.tab) return Promise.resolve();
    var idx = -1;
    for (var i = 0; i < stack.length; i++) if (stack[i].name === name) idx = i;
    busy = true;
    var p;
    if (opts.tab || opts.replace) {
      var next = makeLayer(name);
      var old = opts.tab ? stack.slice() : [cur];
      if (opts.tab) stack.length = 0; else stack.pop();
      stack.push(next);
      p = anim(next.layer, [{ opacity: 0 }, { opacity: 1 }], opts.tab ? 140 : 260, 'ease-out').then(function () {
        clear(next.layer);
        old.forEach(function (e) { if (e) e.layer.remove(); });
      });
    } else if (idx >= 0) {
      p = popTo(idx);
    } else {
      var nx = makeLayer(name);
      stack.push(nx);
      p = enterAnim(cur, nx).then(function () { if (cur) { cur.layer.hidden = true; clear(cur.layer); clear(cur.shade); } });
    }
    return p.then(function () { busy = false; entered(); }, function () { busy = false; });
  }
  function popTo(idx, fromX) {
    var cur = top(), prev = stack[idx];
    return exitAnim(cur, prev, fromX).then(function () {
      stack.splice(idx + 1).forEach(function (e) { e.layer.remove(); });
    });
  }
  function back() { if (stack.length > 1 && !busy) { busy = true; return popTo(stack.length - 2).then(function () { busy = false; entered(); }); } return Promise.resolve(); }
  function resetTo(names) {
    stack.splice(0).forEach(function (e) { e.layer.remove(); });
    names.forEach(function (n, i) { var e = makeLayer(n); if (i < names.length - 1) e.layer.hidden = true; stack.push(e); });
    entered();
  }

  var splashTimer = null;
  function entered() {
    var name = top().name;
    try { history.replaceState(history.state, '', '#/' + name); } catch (e) { /* sandbox */ }
    document.title = 'Osonbor · ' + (S[name].title || name);
    var meta = document.querySelector('meta[name="theme-color"]');
    if (meta) meta.setAttribute('content', DARK[name] ? '#0B0C0E' : (top().sheet ? '#6B6C6E' : '#F6F6F4'));
    document.getElementById('device').style.setProperty('--app-bg', DARK[name] ? '#0B0C0E' : '#F6F6F4');
    clearTimeout(splashTimer);
    if (name === 'Splash') splashTimer = setTimeout(function () { if (top().name === 'Splash') go(store.get('onboarded') ? 'Main' : 'Intro1', { replace: true }); }, store.get('onboarded') ? 900 : 1800);
    if (name === 'Main') { store.set('onboarded', '1'); maybeInstallTip(); }
  }

  /* havolalar: <a href="X.dc.html"> */
  document.addEventListener('click', function (e) {
    var a = e.target.closest && e.target.closest('a[href]');
    if (!a || !stage.contains(a)) return;
    var m = (a.getAttribute('href') || '').match(/^(?:\.\/)?([A-Za-z0-9]+)\.dc\.html$/);
    if (!m) return;
    e.preventDefault();
    haptic();
    var cur = top() ? top().name : '';
    var txt = (a.textContent || '').replace(/\s+/g, ' ').trim();
    if (/Otish$/.test(cur) && /ochish/i.test(txt)) {
      var who = txt.replace(/\s*saytini ochish.*$/i, ' sayti').replace(/[’']?ni ochish.*$/i, '').trim();
      toast('Demo rejim: haqiqiy ilovada ' + who + ' ochiladi');
    }
    go(m[1], { tab: !!a.closest('.tabbar') });
  });

  /* havola orqali hash o'zgarsa (masalan, shortcut) */
  window.addEventListener('hashchange', function () {
    var h = decodeURIComponent(location.hash.replace(/^#\/?/, ''));
    if (S && S[h] && top() && top().name !== h) go(h);
  });

  /* Android "orqaga" tugmasi va brauzer tarixi */
  function trap() { try { history.pushState({ osb: 1 }, '', location.hash); } catch (e) { /* sandbox */ } }
  window.addEventListener('popstate', function () {
    if (stack.length > 1) { back(); trap(); }
    else if (top() && top().name !== 'Main' && TABS.indexOf(top().name) >= 0) { go('Main', { tab: true }); trap(); }
  });

  /* iOS uslubidagi chetdan surib orqaga qaytish */
  (function () {
    var x0 = 0, y0 = 0, t0 = 0, dx = 0, on = false, prev = null, cur = null;
    function pt(e) { var r = device.getBoundingClientRect(), t = e.touches ? e.touches[0] : e; return { x: (t.clientX - r.left) / SC, y: (t.clientY - r.top) / SC }; }
    stage.addEventListener('touchstart', function (e) {
      if (busy || stack.length < 2 || top().sheet) return;
      var p = pt(e);
      if (p.x > 24) return;
      on = true; x0 = p.x; y0 = p.y; t0 = Date.now(); dx = 0;
      cur = top(); prev = stack[stack.length - 2];
      prev.layer.hidden = false;
    }, { passive: true });
    stage.addEventListener('touchmove', function (e) {
      if (!on) return;
      var p = pt(e);
      dx = Math.max(0, p.x - x0);
      if (dx < 6 && Math.abs(p.y - y0) > 12) { cancel(); return; }
      cur.layer.style.transform = 'translateX(' + dx + 'px)';
      prev.layer.style.transform = 'translateX(' + (-0.28 * (390 - dx)) + 'px)';
      prev.shade.style.opacity = String(0.14 * (1 - dx / 390));
    }, { passive: true });
    function reset() { cur.layer.style.transform = ''; prev.layer.style.transform = ''; prev.shade.style.opacity = ''; }
    function cancel() {
      if (!on) return;
      on = false;
      var c = cur, p = prev, d = dx;
      reset();
      busy = true;
      Promise.all([
        anim(c.layer, [{ transform: 'translateX(' + d + 'px)' }, { transform: 'translateX(0)' }], 220),
        anim(p.layer, [{ transform: 'translateX(' + (-0.28 * (390 - d)) + 'px)' }, { transform: 'translateX(-28%)' }], 220)
      ]).then(function () { clear(c.layer); clear(p.layer); p.layer.hidden = true; busy = false; });
    }
    stage.addEventListener('touchend', function () {
      if (!on) return;
      var v = dx / Math.max(1, Date.now() - t0);
      if (dx > 120 || (v > 0.45 && dx > 30)) {
        on = false; reset(); busy = true;
        popTo(stack.length - 2, dx).then(function () { busy = false; entered(); });
      } else cancel();
    });
    stage.addEventListener('touchcancel', cancel);
  })();

  /* ================= qurilma va o'lcham ================= */
  function fit() {
    var vw = window.innerWidth, vh = window.innerHeight, left = 0;
    desk = vw >= 820 && vh >= 560 && !standalone;
    document.body.classList.toggle('desk', desk);
    document.getElementById('desk').hidden = !desk;
    if (desk) {
      H = 844; SC = Math.min(1, (vh - 72) / 844);
      var w = 390 * SC, panel = Math.min(440, vw * 0.42);
      device.style.setProperty('--dx', Math.round(panel + (vw - panel - w) / 2) + 'px');
      device.style.setProperty('--dy', Math.round((vh - 844 * SC) / 2) + 'px');
      device.style.setProperty('--s', SC);
    } else {
      SC = vw / 390; H = vh / SC;
      if (H < 760) { SC = vh / 844; H = 844; left = (vw - 390 * SC) / 2; }
      H = Math.round(H);
    }
    document.documentElement.style.setProperty('--h', H + 'px');
    stage.style.transform = 'translateX(' + left + 'px) scale(' + SC + ')';
  }
  window.addEventListener('resize', fit);
  window.addEventListener('orientationchange', function () { setTimeout(fit, 250); });

  function haptic() { if (navigator.vibrate && !desk) try { navigator.vibrate(6); } catch (e) { /* yo'q */ } }

  var toastTimer = null;
  function toast(msg) {
    var t = document.getElementById('toast');
    t.textContent = msg; t.hidden = false;
    t.classList.remove('show'); void t.offsetWidth; t.classList.add('show');
    clearTimeout(toastTimer);
    toastTimer = setTimeout(function () { t.hidden = true; }, 2600);
  }

  /* ================= o'rnatish ================= */
  var deferred = null;
  window.addEventListener('beforeinstallprompt', function (e) {
    e.preventDefault(); deferred = e;
    document.getElementById('deskInstall').hidden = false;
  });
  window.addEventListener('appinstalled', function () { hideTip(); toast('Osonbor bosh ekranga qo‘shildi'); });
  function promptInstall() {
    if (!deferred) return;
    deferred.prompt();
    deferred.userChoice.then(function () { deferred = null; hideTip(); document.getElementById('deskInstall').hidden = true; });
  }
  function hideTip() { document.getElementById('installTip').hidden = true; }
  function maybeInstallTip() {
    if (standalone || desk || store.get('tip') || !(deferred || ios)) return;
    setTimeout(function () {
      if (standalone || store.get('tip') || !top() || top().name !== 'Main') return;
      var tip = document.getElementById('installTip');
      if (ios && !deferred) {
        document.getElementById('itBody').textContent = 'Safari’da “Ulashish” → “Bosh ekranga qo‘shish” ni bosing.';
        document.getElementById('itGo').hidden = true;
      }
      tip.hidden = false;
    }, 2500);
  }
  document.getElementById('itGo').addEventListener('click', promptInstall);
  document.getElementById('deskInstall').addEventListener('click', promptInstall);
  document.getElementById('itClose').addEventListener('click', function () { store.set('tip', '1'); hideTip(); });

  /* ================= kompyuter paneli ================= */
  function flows() {
    var box = document.getElementById('flows');
    FLOWS.forEach(function (f) {
      var b = document.createElement('button');
      b.type = 'button';
      b.className = f[1];
      b.innerHTML = (f[1] ? '<span class="svc-ic"><span class="ic ic-' + f[2] + ' s20"></span></span>' : '<span class="svc-ic" style="background:#F1F2F0;color:#0E0F12"><span class="ic ic-' + f[2] + ' s20"></span></span>') + f[0] + '<small>' + f[4] + '</small>';
      b.addEventListener('click', function () { if (!busy) resetTo(f[3] === 'Splash' || TABS.indexOf(f[3]) >= 0 ? [f[3]] : ['Main', f[3]]); });
      box.appendChild(b);
    });
    var u = document.getElementById('deskUrl');
    if (location.protocol.indexOf('http') === 0) u.textContent = location.origin + location.pathname;
  }

  /* ================= ishga tushirish ================= */
  function start() {
    var h = decodeURIComponent(location.hash.replace(/^#\/?/, ''));
    if (S[h] && h !== 'Splash' && h !== 'Main' && TABS.indexOf(h) < 0) resetTo(['Main', h]);
    else resetTo([S[h] ? h : 'Splash']);
    trap();
  }
  stage.innerHTML = '<div class="boot"><span class="mk"></span></div>';
  fit();
  var ready = fetch('screens.json').then(function (r) { return r.json(); }).then(function (data) {
    S = data;
    stage.innerHTML = '';
    flows();
    start();
  }).catch(function (e) {
    console.error(e);
    stage.innerHTML = '<div class="boot" style="flex-direction:column;gap:12px;font:600 15px Onest,sans-serif;color:#3D4148"><span class="mk"></span>Yuklab bo‘lmadi. Internetni tekshirib, qayta oching.</div>';
  });

  if ('serviceWorker' in navigator && /^https?:/.test(location.protocol)) {
    var hadController = !!navigator.serviceWorker.controller;
    window.addEventListener('load', function () {
      navigator.serviceWorker.register('sw.js').then(function (reg) {
        reg.addEventListener('updatefound', function () {
          var w = reg.installing;
          if (w) w.addEventListener('statechange', function () { if (w.state === 'activated' && hadController) toast('Yangi versiya tayyor: keyingi ochishda yangilanadi'); });
        });
      }).catch(function () { /* SW ishlamasa ham ilova ishlaydi */ });
    });
  }

  window.OSB = { go: go, back: back, resetTo: resetTo, stack: stack, ready: ready, screens: function () { return S; }, busy: function () { return busy; } };
})();
