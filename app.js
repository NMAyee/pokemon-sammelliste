(function(){
  var APP_VERSION = 162;   // keep equal to VERSION in sw.js
  var KEY = 'sammelliste', OLD = 'pkmn-sammelliste';
  function lsGet(k){ try { return localStorage.getItem(k); } catch(e){ return null; } }
  function lsSet(k, v){ try { localStorage.setItem(k, v); if (/^sammelliste:(theme|look|filter|bycat:|sf:|cf:)/.test(k)) prefsDirty(); return true; } catch(e){ return false; } }
  function parse(s){ try { return JSON.parse(s); } catch(e){ return null; } }
  function uid(p){ return p + Date.now().toString(36) + Math.random().toString(36).slice(2, 6); }
  function validList(l){ return !!l && Array.isArray(l.groups) && Array.isArray(l.items); }
  function validData(d){ return !!d && Array.isArray(d.lists) && d.lists.every(validList); }
  function blankList(t){ return {id: uid('l'), t: t, groups: [{id: uid('g'), t: 'Allgemein'}], items: []}; }
  function untouched(x){ return !x.shared && !x.items.length && x.t === 'Meine Liste'; }
  // Category l.k switches features on/off; lists without one ('other') keep everything as before.
  var KINDS = {
    shop:    {t:'Einkaufsliste', done:'gekauft', price:1, qty:1, who:1, remember:1, bill:1, clear:1, tiles:1, shop:1},
    collect: {t:'Sammelliste', done:'gesammelt', price:1, qty:1, progress:1, cond:1, wish:1},
    todo:    {t:'To-Do-Liste', done:'erledigt', who:1, clear:1, due:1, pri:1},
    other:   {t:'Andere (alles)', done:'erledigt', price:1, qty:1, who:1, remember:1, bill:1, clear:1, tiles:1, shop:1, pri:1}
  };
  function kind(l){ return KINDS[l.k] || KINDS.other; }
  function rem(l){ return !!l.remember && !!kind(l).remember; }
  function kindSelect(id, val, onchange){
    return h('select', {id: id, 'aria-label':'Art der Liste', onchange: onchange}, Object.keys(KINDS).map(function(k){
      return h('option', {value: k, text: KINDS[k].t, selected: k === (val || 'other')}); }));
  }

  // Data v2 = several lists; v1 (one Pokémon list under the old key) is taken over once and left in place.
  // A new install starts with one empty list.
  var data = parse(lsGet(KEY + ':data'));
  if (!validData(data)){
    var old = parse(lsGet(OLD + ':state'));
    data = validList(old) ? {v: 2, current: 'pokemon', lists: [{id: 'pokemon', t: 'Pokémon-Spiele', groups: old.groups, items: old.items}]}
                          : {v: 2, lists: [blankList('Meine Liste')]};
    lsSet(KEY + ':data', JSON.stringify(data));
  }
  // Version 3 added an example "Testliste" once; remove it once again.
  if (!data.testRemoved){
    data.testRemoved = true;
    data.lists = data.lists.filter(function(x){ return x.t !== 'Testliste'; });
    lsSet(KEY + ':data', JSON.stringify(data));
  }
  function cur(){
    if (!data.lists.length) data.lists.push(blankList('Meine Liste'));
    var l = data.lists.filter(function(x){ return x.id === data.current && !x.archived; })[0] || data.lists.filter(function(x){ return !x.archived; })[0];
    if (!l){ l = blankList('Meine Liste'); data.lists.push(l); }
    data.current = l.id;
    return l;
  }

  var $ = function(id){ return document.getElementById(id); };
  // Theme per phone: '' = follow Android, 'light' / 'dark' = fixed (index.html has the tokens for data-theme).
  function applyTheme(){
    var t = lsGet(KEY + ':theme') || '', root = document.documentElement;
    if (t) root.setAttribute('data-theme', t); else root.removeAttribute('data-theme');
    [].forEach.call(document.querySelectorAll('meta[name="theme-color"]'), function(m){
      if (!m.dataset.c) m.dataset.c = m.getAttribute('content');
      m.setAttribute('content', t ? (t === 'dark' ? '#11151C' : '#EEF1F5') : m.dataset.c);
    });
  }
  var LOOK_DEF = {accent: '', font: '', hfont: '', size: '1', tick: '', strike: true, compact: false};
  var ACCENTS = {
    '':     ['Rot (Standard)', '#D93A1E', '#FBE4DE', '#FF5B3A', '#3A1F1A'],
    blue:   ['Blau', '#1E6FD9', '#DDE9FB', '#5B9BFF', '#1A2740'],
    green:  ['Grün', '#23874D', '#DDF1E5', '#5CC98A', '#173225'],
    purple: ['Lila', '#7A3FD1', '#ECE2FB', '#A77BFF', '#281D3D'],
    orange: ['Orange', '#C9630F', '#FBE9DA', '#FF9A4A', '#3A2716'],
    teal:   ['Türkis', '#12857F', '#D7F0EE', '#3CC7BE', '#123230'],
    pink:   ['Pink', '#C81D68', '#FADDEA', '#FF5C9F', '#3A1828']
  };
  var FONTS = {'': ['Nunito Sans (Standard)', ''], system: ['System', 'system-ui,-apple-system,"Segoe UI",Roboto,sans-serif'],
    serif: ['Serif', 'Georgia,"Noto Serif","Times New Roman",serif'], mono: ['Schreibmaschine', 'ui-monospace,"Roboto Mono",Consolas,monospace'],
    pixel: ['Pixel', '"Pixelify Sans","Courier New",monospace']};
  // '' = circle with tick; the CSS default (no data-tick) is the Pokéball, see applyLook. Old values: check = '', hfont text = ''.
  var TICKS = {'': 'Kreis mit Haken (Standard)', square: 'Kästchen mit Haken', star: 'Stern', heart: 'Herz', ball: 'Pokéball'};
  function oldLook(o){ if (o.tick === 'check') o.tick = ''; if (o.hfont === 'text') o.hfont = ''; return o; }
  function look(){ var o = parse(lsGet(KEY + ':look')) || {}, out = {}; for (var k in LOOK_DEF) out[k] = o[k] !== undefined ? o[k] : LOOK_DEF[k]; return oldLook(out); }
  // Accent colours as CSS (light + dark, also when the theme is forced), built once.
  (function(){
    var css = '';
    Object.keys(ACCENTS).forEach(function(k){
      if (!k) return;
      var a = ACCENTS[k], lt = '--accent:' + a[1] + ';--accent-soft:' + a[2], dk = '--accent:' + a[3] + ';--accent-soft:' + a[4];
      css += ':root[data-accent="' + k + '"]{' + lt + '}@media (prefers-color-scheme:dark){:root[data-accent="' + k + '"]:not([data-theme="light"]){' + dk + '}}' +
        ':root[data-accent="' + k + '"][data-theme="dark"]{' + dk + '}';
    });
    // Headings = everything that uses the pixel font by default (list title, group and sheet titles, tile letters).
    var HEAD = ['h1', 'h1 *', 'h2', 'h2 *', 'h3', '.grouphead input', '.tile .tl'];
    var under = function(pre){ return HEAD.map(function(x){ return pre + ' ' + x; }).join(','); };
    Object.keys(FONTS).forEach(function(k){
      if (!k) return;
      css += ':root[data-font="' + k + '"] body,:root[data-font="' + k + '"] body *' + HEAD.map(function(x){ return ':not(' + x + ')'; }).join('') + '{font-family:' + FONTS[k][1] + ' !important}';
    });
    css += under(':root[data-hfont="text"]') + '{font-family:"Nunito Sans",system-ui,sans-serif !important;letter-spacing:.02em !important}';
    Object.keys(FONTS).forEach(function(k){
      if (k) css += under(':root[data-hfont="text"][data-font="' + k + '"]') + '{font-family:' + FONTS[k][1] + ' !important}';
    });
    document.head.appendChild(h('style', {text: css}));
  })();
  var LIST_KEYS = ['accent', 'font', 'hfont', 'tick'];
  function effLook(l){
    var o = look(), own = (l && l.look) || {};
    LIST_KEYS.forEach(function(k){ if (own[k] !== undefined) o[k] = own[k]; });
    return oldLook(o);
  }
  function applyLook(){
    // Design → "Alle Listen" previews the general look, without the open list's own values
    var l = mode === 'look' && lookScope !== 'list' ? null : data.lists.filter(function(x){ return x.id === data.current; })[0];
    var o = effLook(l), root = document.documentElement;
    ['accent', 'font'].forEach(function(k){ if (o[k]) root.setAttribute('data-' + k, o[k]); else root.removeAttribute('data-' + k); });
    if (o.tick === 'ball') root.removeAttribute('data-tick'); else root.setAttribute('data-tick', o.tick || 'check');
    if (o.hfont === 'pixel') root.removeAttribute('data-hfont'); else root.setAttribute('data-hfont', 'text');
    root.classList.toggle('nostrike', !o.strike);
    root.classList.toggle('compact', !!o.compact);
    document.body.style.zoom = o.size === '1' ? '' : o.size;
  }
  applyTheme();
  applyLook();
  var filter = lsGet(KEY + ':filter') || 'all';
  // mode: '' = normal, 'items' | 'groups' | 'list' | 'konto' | 'look' | 'backup' = one edit area; adding = add sheet open (group id or '').
  var billing = false;
  var mode = '', adding = null, addGroup = null, attFor = null, openId = null, status = '', showLists = false, confirmKey = null, pendingRender = false;
  var collapsed = parse(lsGet(KEY + ':collapsed')) || {}, linkFor = null, viewer = null;

  // Shared lists: Firestore doc lists/<sid> = {t, groups, items: {<itemId>: {g,n,note,p,d,o}}}; a list with
  // l.shared = sid mirrors that doc. Anyone with the secret link may edit (rules: get/create/update only).
  var FB_CONFIG = {
    apiKey: 'AIzaSyCRqfc_tIbug2j45mXRHGpC04nZIDnVFHQ',
    authDomain: 'nika-c3127.firebaseapp.com',
    projectId: 'nika-c3127',
    storageBucket: 'nika-c3127.firebasestorage.app',
    messagingSenderId: '872210210643',
    appId: '1:872210210643:web:34c8d7c5e05c0b9bf44ba6'
  };
  var FB_SDK = 'https://www.gstatic.com/firebasejs/12.6.0/';
  var fb = null, fbLoading = null, subs = {}, syncInfo = {}, queue = [];
  // Connected phones share a space doc lists/<spaceId> = {kind: 'space', lists: {<sid>: {t}}}; every list in it
  // shows up on all connected phones. data.hidden = sids removed here, so the space does not bring them back.
  var spaceSub = null, spaceInfo = '', spaceWho = {};
  // Members: lists/<sid>.members.<uid> = {name, seen}; data.nick = this phone's nickname, data.uid = its anonymous id.
  var memberDone = {};
  // Plain German for error codes; the code itself only goes to the console.
  var ERR_TEXT = {'permission-denied': 'keine Berechtigung', 'unavailable': 'keine Verbindung', 'auth/network-request-failed': 'keine Verbindung',
    'deadline-exceeded': 'dauert zu lange', 'not-found': 'nicht gefunden', 'resource-exhausted': 'Limit erreicht', 'unauthenticated': 'nicht angemeldet',
    'auth/popup-closed-by-user': 'Anmeldefenster geschlossen', 'auth/cancelled-popup-request': 'Anmeldefenster geschlossen',
    'auth/popup-blocked': 'Anmeldefenster blockiert – Pop-ups für die App erlauben', 'auth/unauthorized-domain': 'Anmeldung hier nicht möglich',
    'storage/quota-exceeded': 'Speicher voll'};
  function errText(e){
    var c = e && (e.code || e.message) || '';
    if (/\s/.test(c) && !e.message) return c;   // own messages, e.g. "Datei fehlt auf diesem Gerät"
    if (c) try { console.warn(c, e); } catch(x){}
    return ERR_TEXT[c] || (navigator.onLine ? 'Fehler' : 'offline');
  }
  function myUid(){ return (fb && fb.uid) || data.uid || ''; }
  function memberEntry(){ return {name: data.nick || '', seen: fb.fs.serverTimestamp()}; }
  function ensureMember(l){
    if (!fb || !l.shared) return;
    var me = (l.members || {})[fb.uid];
    if (me && me.name === (data.nick || '') && memberDone[l.shared]) return;
    memberDone[l.shared] = true;
    var p = {}; p['members.' + fb.uid] = memberEntry(); push(l, p);
  }
  // Each name once; the own name is left out, too (the same person on another device).
  function others(l){
    var m = l.members || {}, me = myUid(), mine = (data.nick || '').toLowerCase(), seen = {};
    return Object.keys(m).filter(function(k){ return k !== me; }).map(function(k){ return (m[k] && m[k].name) || 'Ohne Namen'; })
      .filter(function(n){ var x = n.toLowerCase(); if (seen[x] || (mine && x === mine)) return false; seen[x] = true; return true; });
  }
  function seenText(x){
    var ms = typeof x === 'number' ? x : x && (x.toMillis ? x.toMillis() : x.seconds ? x.seconds * 1000 : 0);
    if (!ms) return '';
    var d = new Date(ms), today = new Date();
    return d.toDateString() === today.toDateString() ? 'heute ' + d.toLocaleTimeString('de-AT', {hour:'2-digit', minute:'2-digit'})
      : d.toLocaleDateString('de-AT', {day:'2-digit', month:'2-digit', year:'numeric'});
  }
  var DEL = {};
  // inc(n) in a patch becomes a server-side increment, so two phones counting at once both count.
  function inc(n){ return {__inc: n}; }

  function byShared(sid){ return data.lists.filter(function(x){ return x.shared === sid; })[0]; }
  function randomId(n){
    var a = new Uint8Array(n), abc = 'abcdefghijklmnopqrstuvwxyz0123456789', s = '';
    crypto.getRandomValues(a);
    for (var k = 0; k < n; k++) s += abc[a[k] % 36];
    return s;
  }
  function shareLink(sid){ return location.origin + location.pathname + '#join-' + sid; }
  function hide(sid){ data.hidden = (data.hidden || []).concat([sid]); }
  function itemDoc(i){ return {g: i.g, n: i.n, note: i.note || '', p: typeof i.p === 'number' ? i.p : null, d: !!i.d, o: i.o || 0, a: i.a || '', q: qty(i), due: i.due || '', dueT: i.dueT || '', zs: i.zs || '', sel: i.sel || '', rep: i.rep || '', nx: i.nx || '', m: typeof i.m === 'number' ? i.m : null, u: i.u || '', sh: i.sh || '', wish: !!i.wish, later: !!i.later, gen: !!i.gen, pri: i.pri || 0, rot: (i.rot || []).slice(0, 8), vr: i.vr || '', bid: i.bid || '', ph: i.ph ? attDoc(i.ph) : null, sub: (i.sub || []).map(function(x){ return {t: x.t, d: !!x.d}; })}; }
  function dueText(s, tm){
    var d = new Date(s + 'T00:00:00'), t = new Date(); t.setHours(0, 0, 0, 0);
    var n = Math.round((d - t) / 86400000);
    return (n === 0 ? 'heute' : n === 1 ? 'morgen' : n === -1 ? 'gestern' : d.toLocaleDateString('de-AT', {weekday:'short', day:'2-digit', month:'2-digit'})) + (tm ? ' ' + tm : '');
  }
  // Repeat rule i.rep: 'd<n>' every n days, 'w<n>' weeks, 'm<n>' months, 'y1' yearly. Ticking moves the due date on.
  var REPS = [['', 'Nicht wiederholen'], ['d1', 'Täglich'], ['w1', 'Wöchentlich'], ['w2', 'Alle 2 Wochen'], ['m1', 'Monatlich'], ['y1', 'Jährlich'], ['x', 'Alle … Tage']];
  function repText(r){
    var hit = REPS.filter(function(x){ return x[0] === r; })[0];
    return hit ? hit[1] : /^d\d+$/.test(r) ? 'alle ' + r.slice(1) + ' Tage' : '';
  }
  function nextDue(due, r){
    var n = parseInt(r.slice(1), 10) || 1, u = r.charAt(0), d = new Date(due + 'T12:00:00'), t = new Date(today() + 'T12:00:00'), day0 = d.getDate();
    var step = function(){
      if (u === 'd') d.setDate(d.getDate() + n);
      else if (u === 'w') d.setDate(d.getDate() + 7 * n);
      else { d.setDate(1); d.setMonth(d.getMonth() + (u === 'y' ? 12 : n)); d.setDate(Math.min(day0, new Date(d.getFullYear(), d.getMonth() + 1, 0).getDate())); }
    };
    step();
    for (var k = 0; d < t && k < 1000; k++) step();
    var p = function(x){ return (x < 10 ? '0' : '') + x; };
    return d.getFullYear() + '-' + p(d.getMonth() + 1) + '-' + p(d.getDate());
  }
  // A ticked repeating to-do stays done until its next date i.nx; reopenDue() then brings it back with fresh subtasks.
  function advance(l, i){
    i.d = true; i.nx = nextDue(i.due, i.rep);
    pushItem(l, i); changed();
  }
  function nextTurn(i){
    var ix = -1; i.rot.forEach(function(n, x){ if (ix < 0 && n.toLowerCase() === (i.a || '').toLowerCase()) ix = x; });
    return i.rot[(ix + 1) % i.rot.length];
  }
  function reopenDue(){
    var t = today(), any = false;
    data.lists.forEach(function(l){ if (kind(l).due) l.items.forEach(function(i){
      if (i.d && i.rep && i.nx && i.nx <= t){
        i.d = false; i.due = i.nx; i.nx = ''; (i.sub || []).forEach(function(x){ x.d = false; });
        if (i.rot && i.rot.length > 1) i.a = nextTurn(i);
        pushItem(l, i); any = true;
      }
    }); });
    if (any){ save(); render(); }
  }
  // Same name = same colour on every phone (hue from a simple hash).
  function personChip(n){
    var hsh = 0; n = n.trim();
    for (var c = 0; c < n.length; c++) hsh = (hsh * 31 + n.toLowerCase().charCodeAt(c)) % 360;
    return h('span', {class:'pchip', style:'--h:' + hsh, text: n});
  }
  // Subtasks i.sub = [{t, d}]; the form edits them as lines and keeps the ticks of unchanged lines.
  function mergeSubs(old, lines){
    return lines.map(function(t){ var o = (old || []).filter(function(x){ return x.t === t; })[0]; return {t: t, d: !!(o && o.d)}; });
  }
  function overdue(i){ return !i.d && !!i.due && new Date(i.due + 'T' + (i.dueT || '23:59') + ':59') < new Date(); }
  function today(){ var d = new Date(), p = function(x){ return (x < 10 ? '0' : '') + x; }; return d.getFullYear() + '-' + p(d.getMonth() + 1) + '-' + p(d.getDate()); }
  // Open to-dos due today or earlier, over all to-do lists.
  function dueAll(){
    var out = [], t = today();
    data.lists.forEach(function(l){ if (kind(l).due) l.items.forEach(function(i){ if (!i.d && i.due && i.due <= t) out.push({l: l, i: i}); }); });
    return out.sort(function(a, b){ return (a.i.due + (a.i.dueT || '')) < (b.i.due + (b.i.dueT || '')) ? -1 : 1; });
  }
  // .ics file: Android hands it to the default calendar app (e.g. Samsung Kalender); the alarm fires at the due time,
  // without a time at 9:00 on the day.
  function icsFile(l, i){
    var p = function(x){ return (x < 10 ? '0' : '') + x; }, d = i.due.replace(/-/g, ''), now = new Date();
    var esc = function(t){ return String(t).replace(/\\/g, '\\\\').replace(/[,;]/g, function(c){ return '\\' + c; }).replace(/\n/g, '\\n'); };
    var start, end;
    if (i.dueT){
      var e = new Date(i.due + 'T' + i.dueT + ':00'); e.setMinutes(e.getMinutes() + 30);
      start = 'DTSTART:' + d + 'T' + i.dueT.replace(':', '') + '00';
      end = 'DTEND:' + e.getFullYear() + p(e.getMonth() + 1) + p(e.getDate()) + 'T' + p(e.getHours()) + p(e.getMinutes()) + '00';
    } else {
      var n = new Date(i.due + 'T12:00:00'); n.setDate(n.getDate() + 1);
      start = 'DTSTART;VALUE=DATE:' + d;
      end = 'DTEND;VALUE=DATE:' + n.getFullYear() + p(n.getMonth() + 1) + p(n.getDate());
    }
    var stamp = now.toISOString().replace(/[-:]/g, '').replace(/\.\d+/, '');
    var lines = ['BEGIN:VCALENDAR', 'VERSION:2.0', 'PRODID:-//Nika-Liste//DE', 'METHOD:PUBLISH', 'BEGIN:VEVENT',
      'UID:' + uid('t') + '@nika-liste', 'DTSTAMP:' + stamp, start, end, 'SUMMARY:' + esc(i.n),
      'DESCRIPTION:' + esc((i.note ? i.note + '\n' : '') + 'Nika-Liste: ' + l.t),
      'BEGIN:VALARM', 'ACTION:DISPLAY', 'DESCRIPTION:' + esc(i.n), 'TRIGGER:' + (i.dueT ? '-PT0M' : 'PT9H'), 'END:VALARM',
      'END:VEVENT', 'END:VCALENDAR'];
    var url = URL.createObjectURL(new Blob([lines.join('\r\n') + '\r\n'], {type: 'text/calendar'}));
    download(url, (i.n.replace(/[^\wäöüÄÖÜß -]/g, '').trim().slice(0, 40) || 'To-do') + '.ics');
    setTimeout(function(){ URL.revokeObjectURL(url); }, 60000);
  }
  // The service worker cannot read localStorage, so the due to-dos are mirrored into the Cache API for its background check.
  var dueMirror = '';
  function syncDue(){
    if (!('caches' in window)) return;
    var list = [];
    data.lists.forEach(function(l){ if (kind(l).due) l.items.forEach(function(i){ if (!i.d && i.due) list.push({n: i.n, l: l.t, due: i.due, t: i.dueT || ''}); }); });
    var json = JSON.stringify(list);
    if (json === dueMirror) return;
    dueMirror = json;
    caches.open('nika-due').then(function(c){ return c.put('due.json', new Response(json, {headers: {'Content-Type': 'application/json'}})); }).catch(function(){});
  }
  function qty(i){ return i.q > 1 ? Math.round(i.q) : 1; }
  var UNITS = ['Stk.', 'g', 'kg', 'ml', 'l', 'Pkg.'];
  function normUnit(u){
    u = String(u || '').trim().toLowerCase().replace(/\.$/, '');
    return {stk: 'Stk.', 'stück': 'Stk.', stueck: 'Stk.', g: 'g', gramm: 'g', kg: 'kg', kilo: 'kg', ml: 'ml', l: 'l', liter: 'l', pkg: 'Pkg.', packung: 'Pkg.', pck: 'Pkg.'}[u] || '';
  }
  function amtText(i){ return typeof i.m === 'number' && i.m > 0 ? String(Math.round(i.m * 100) / 100).replace('.', ',') + (i.u ? ' ' + i.u : '') : ''; }
  // Same unit: amounts add up; otherwise the existing amount stays.
  function addAmount(ex, m, u){
    if (typeof m !== 'number' || !(m > 0)) return;
    if (typeof ex.m === 'number' && ex.m > 0){ if ((ex.u || '') === (u || '')) ex.m = Math.round((ex.m + m) * 100) / 100; }
    else { ex.m = m; ex.u = u || ''; }
  }
  function cost(i){ return typeof i.p === 'number' ? i.p * qty(i) : 0; }

  // Remembered entries (per list, l.remember on): l.catalog[key] = {n, p}; typing a known name fills in its price.
  function catKey(n){ return n.trim().toLowerCase().replace(/[.~*\/\[\]`]/g, '_'); }
  // bought: from a receipt, so a new entry is "Da" at home; anything only put on the list starts as "Leer" (st out).
  function remember(l, v, edit, bought){
    if (!rem(l)) return;
    // Only the fields this phone changes are written; stock, category and product set on another phone stay intact.
    var k = catKey(v.n), cat = l.catalog = l.catalog || {}, c = cat[k], p = {}, pre = 'catalog.' + k + '.';
    if (!c && isProduct(l, v.n)) return;   // "Milch" when variants of Milch are known: the receipt names the real article
    if (!c){
      c = cat[k] = {n: v.n, p: typeof v.p === 'number' ? v.p : null, g: v.g || '', c: edit ? 0 : 1, t: Date.now(), st: bought ? '' : 'out', sd: !!bought, cat: '', hm: bought ? null : 0, hu: '', pr: ''};
      p['catalog.' + k] = c;
    } else {
      if (c.n !== v.n){ c.n = v.n; p[pre + 'n'] = v.n; }
      if (typeof v.p === 'number' && c.p !== v.p){ c.p = v.p; p[pre + 'p'] = v.p; }
      if (v.g && c.g !== v.g){ c.g = v.g; p[pre + 'g'] = v.g; }
      if (!edit){ c.c = (c.c || 0) + 1; p[pre + 'c'] = inc(1); c.t = Date.now(); p[pre + 't'] = c.t; }
    }
    if (Object.keys(p).length) push(l, p);
    if (!c.cat) queueCat(l, k);
  }
  function isProduct(l, n){ var cat = l.catalog || {}, x = n.trim().toLowerCase(); return Object.keys(cat).some(function(k){ return (cat[k].pr || '').trim().toLowerCase() === x; }); }
  function catSorted(l){
    var cat = l.catalog || {};
    return Object.keys(cat).map(function(k){ return cat[k]; })
      .sort(function(a, b){ return (b.c || 0) - (a.c || 0) || (b.t || 0) - (a.t || 0) || a.n.localeCompare(b.n, 'de'); });
  }
  function openItem(l, n){ return l.items.filter(function(i){ return !i.d && i.n.toLowerCase() === n.toLowerCase(); })[0]; }
  // onPick given: the chip only fills the form (+ dialog); without it, one tap adds the entry ("Öfter gekauft").
  function quickChips(l, list, onPick, picked){
    return list.map(function(c){
      var ex = openItem(l, c.n), sel = picked && picked.toLowerCase() === c.n.toLowerCase();
      return h('button', {type:'button', class:'qchip' + (ex ? ' in' : '') + (sel ? ' sel' : ''), 'aria-pressed': onPick ? String(!!sel) : null,
        'aria-label': c.n + (ex ? ', schon in der Liste' : '') + (onPick ? ' übernehmen' : ' hinzufügen'),
        onclick: function(){ if (onPick) onPick(c); else takeOver(l, c); }}, [h('span', {text: c.n}), ex ? h('span', {class:'qn', text: qty(ex) + '×'}) : null]);
    });
  }
  function toast(msg, undo){
    [].forEach.call(document.querySelectorAll('.toast'), function(x){ x.remove(); });
    var t = h('div', {class:'toast' + (undo ? ' undo' : ''), role:'status'}, [h('span', {text: msg}),
      undo ? h('button', {type:'button', text:'Rückgängig', onclick: function(){ t.remove(); undo(); }}) : null]);
    document.body.appendChild(t);
    setTimeout(function(){ t.remove(); }, undo ? 6000 : 2200);
  }
  // Deleting entries always offers "Rückgängig" for a few seconds; undo writes them back unchanged.
  // Actions of one moment are collected per list and type, then written as one entry each; the log keeps 80 entries.
  var actQ = {};
  function logAct(l, x, names){
    if (!l.shared || !names.length) return;
    var q = actQ[l.id] = actQ[l.id] || {};
    var first = !Object.keys(q).length;
    q[x] = (q[x] || []).concat(names);
    if (first) setTimeout(function(){
      var p = {}, now = Date.now(), all = actQ[l.id] || {};
      delete actQ[l.id];
      l.act = l.act || {};
      Object.keys(all).forEach(function(k, ix){
        var e = {u: myUid(), w: data.nick || '', x: k, n: all[k].slice(0, 4).join(', '), c: all[k].length, t: now + ix}, id = uid('a');
        l.act[id] = e; p['act.' + id] = e;
      });
      var keys = Object.keys(l.act).sort(function(a, b){ return l.act[a].t - l.act[b].t; });
      keys.slice(0, Math.max(0, keys.length - 80)).forEach(function(k){ delete l.act[k]; p['act.' + k] = DEL; });
      push(l, p); save();
    }, 0);
  }
  var ACT = {add: 'hinzugefügt', done: 'abgehakt', undone: 'wieder geöffnet', del: 'gelöscht', bill: 'abgerechnet'};
  function actText(e){ return e.c + (e.c === 1 ? ' Eintrag ' : ' Einträge ') + ACT[e.x] + (e.n ? ' (' + e.n + (e.c > 4 ? ' …' : '') + ')' : ''); }
  // News from the others since this phone last looked at the list.
  function actNews(l){
    if (!l.shared) return [];
    var seen = parse(lsGet(KEY + ':actseen')) || {}, me = myUid();
    if (!seen[l.id]){ seen[l.id] = Date.now(); lsSet(KEY + ':actseen', JSON.stringify(seen)); return []; }
    return Object.keys(l.act || {}).map(function(k){ return l.act[k]; })
      .filter(function(e){ return e.u !== me && e.t > seen[l.id]; }).sort(function(a, b){ return a.t - b.t; });
  }
  function actSeen(l){ var seen = parse(lsGet(KEY + ':actseen')) || {}; seen[l.id] = Date.now(); lsSet(KEY + ':actseen', JSON.stringify(seen)); }
  function actBanner(l){
    var news = actNews(l);
    if (!news.length) return null;
    var by = {};
    news.forEach(function(e){ var w = e.w || 'Jemand'; (by[w] = by[w] || []).push(e); });
    return h('div', {class:'actbanner'}, [h('div', null, Object.keys(by).map(function(w){
      return h('div', null, [h('b', {text: w + ': '}), document.createTextNode(by[w].map(actText).join(' · '))]); })),
      h('button', {type:'button', text:'OK', onclick: function(){ actSeen(l); render(); }})]);
  }
  function actHistory(l){
    if (!l.shared) return null;
    var es = Object.keys(l.act || {}).map(function(k){ return l.act[k]; }).sort(function(a, b){ return b.t - a.t; }).slice(0, 30), me = myUid();
    return h('details', {class:'rememberbox acthist'}, [h('summary', {text:'Verlauf (' + es.length + ')'}),
      es.length ? h('ul', {class:'members'}, es.map(function(e){
        return h('li', null, [h('b', {text: (e.u === me ? 'Du' : e.w || 'Jemand')}), h('span', {text: actText(e) + ' · ' + seenText(e.t)})]); }))
        : h('p', {class:'hint', text:'Noch nichts passiert.'})]);
  }
  function dropItems(l, gone, msg){
    if (!gone.length) return;
    var p = {}, ids = {};
    gone.forEach(function(i){ p['items.' + i.id] = DEL; ids[i.id] = true; });
    l.items = l.items.filter(function(i){ return !ids[i.id]; });
    push(l, p); logAct(l, 'del', gone.map(function(i){ return i.n; })); changed();
    toast(msg, function(){
      var back = {};
      gone.forEach(function(i){ if (!l.items.some(function(x){ return x.id === i.id; })){ l.items.push(i); back['items.' + i.id] = itemDoc(i); } });
      l.items.sort(function(a, b){ return (a.o || 0) - (b.o || 0); });
      push(l, back); changed(); toast('Wiederhergestellt');
    });
  }
  function attDoc(a){
    return a.kind === 'link' ? {id: a.id, kind: 'link', name: a.name, url: a.url}
      : {id: a.id, kind: 'file', name: a.name, type: a.type || '', size: a.size || 0, n: a.n || 0};
  }
  function groupsDoc(l){ return l.groups.map(function(g){ return {id: g.id, t: g.t, att: (g.att || []).map(attDoc)}; }); }

  // Attachments: g.att = [{id, kind: 'link', name, url} | {id, kind: 'file', name, type, size, n}]. File bytes live in
  // IndexedDB on the phone; in shared lists also as base64 chunk docs lists/<id>-<k>, k < n (n = 0: not uploaded).
  var CHUNK = 700000, MAX_FILE = 5 * 1024 * 1024, idbP = null;
  function idb(){
    if (!idbP) idbP = new Promise(function(res, rej){
      var r = indexedDB.open('nika-liste', 1);
      r.onupgradeneeded = function(){ r.result.createObjectStore('files'); };
      r.onsuccess = function(){ res(r.result); };
      r.onerror = function(){ rej(r.error); };
    });
    return idbP;
  }
  function idbDo(mode, fn){
    return idb().then(function(db){ return new Promise(function(res, rej){
      var tx = db.transaction('files', mode), req = fn(tx.objectStore('files'));
      tx.oncomplete = function(){ res(req.result); };
      tx.onerror = function(){ rej(tx.error); };
    }); });
  }
  function idbGet(k){ return idbDo('readonly', function(st){ return st.get(k); }).catch(function(){ return null; }); }
  function idbPut(k, v){ return idbDo('readwrite', function(st){ return st.put(v, k); }); }
  function idbDel(k){ return idbDo('readwrite', function(st){ return st.delete(k); }).catch(function(){}); }
  function blobToB64(blob){
    return new Promise(function(res, rej){
      var r = new FileReader();
      r.onload = function(){ res(String(r.result).split(',')[1] || ''); };
      r.onerror = function(){ rej(r.error); };
      r.readAsDataURL(blob);
    });
  }
  function b64ToBlob(b64, type){
    var bin = atob(b64), a = new Uint8Array(bin.length);
    for (var k = 0; k < bin.length; k++) a[k] = bin.charCodeAt(k);
    return new Blob([a], {type: type || 'application/octet-stream'});
  }
  function fileSize(n){ return n < 1048576 ? Math.max(1, Math.round(n / 1024)) + ' KB' : (n / 1048576).toFixed(1).replace('.', ',') + ' MB'; }
  function safeUrl(u){ return /^https?:\/\//i.test(u || '') ? u : null; }

  // data.pendUp = attachment ids whose upload failed; their bytes are still in IndexedDB.
  function markUpload(a, failed){
    var p = (data.pendUp || []).filter(function(x){ return x.id !== a.id; });
    if (failed) p.push({id: a.id, type: a.type || ''});
    data.pendUp = p; save();
  }
  var retrying = false;
  function retryUploads(){
    if (retrying || !(data.pendUp || []).length || !navigator.onLine) return;
    retrying = true;
    var list = data.pendUp.slice();
    Promise.all(list.map(function(x){ return uploadFile({id: x.id, type: x.type}).catch(function(){}); }))
      .then(function(){ retrying = false; if (!(data.pendUp || []).length) toast('Anhänge nachgeladen'); }, function(){ retrying = false; });
  }
  function uploadFile(a){
    return Promise.all([initFirebase(), idbGet(a.id)]).then(function(r){
      if (!r[1]) throw {code: 'Datei fehlt auf diesem Gerät'};
      return blobToB64(r[1]);
    }).then(function(b64){
      var fs = fb.fs, n = Math.max(1, Math.ceil(b64.length / CHUNK));
      var failed = false;
      for (var k = 0; k < n; k++) fs.setDoc(fs.doc(fb.db, 'lists', a.id + '-' + k), {kind: 'chunk', b: b64.slice(k * CHUNK, (k + 1) * CHUNK)})
        .catch(function(e){
          if (failed) return; failed = true;
          markUpload(a, true);
          status = 'Anhang nicht hochgeladen (' + errText(e) + ') – wird später erneut versucht.'; render();
        });
      a.n = n;
      if (!failed) markUpload(a, false);
    });
  }
  function blankChunks(a){
    if (!a.n || !fb) return;
    for (var k = 0; k < a.n; k++) fb.fs.setDoc(fb.fs.doc(fb.db, 'lists', a.id + '-' + k), {kind: 'chunk', b: ''}).catch(function(){});
  }
  function dropFile(a){ if (a.kind === 'file'){ idbDel(a.id); blankChunks(a); } }

  function fetchFile(a){
    return idbGet(a.id).then(function(blob){
      if (blob) return blob;
      if (!a.n) throw {code: 'noch nicht hochgeladen'};
      return initFirebase().then(function(){
        var fs = fb.fs, g = [];
        for (var k = 0; k < a.n; k++) g.push(fs.getDoc(fs.doc(fb.db, 'lists', a.id + '-' + k)));
        return Promise.all(g);
      }).then(function(snaps){
        if (snaps.some(function(x){ return !x.exists() || !x.data().b; })) throw {code: 'noch nicht hochgeladen'};
        var b = b64ToBlob(snaps.map(function(x){ return x.data().b; }).join(''), a.type);
        idbPut(a.id, b).catch(function(){});
        return b;
      });
    });
  }

  // Photos are scaled to 1600 px and saved as JPEG so they stay small in shared lists.
  function prepare(file){
    if (!/^image\/(jpeg|png|webp)$/.test(file.type) || !window.createImageBitmap) return Promise.resolve(file);
    return createImageBitmap(file).then(function(img){
      var sc = Math.min(1, 1600 / Math.max(img.width, img.height));
      if (sc === 1 && file.size < 600000) return file;
      var c = document.createElement('canvas');
      c.width = Math.round(img.width * sc); c.height = Math.round(img.height * sc);
      c.getContext('2d').drawImage(img, 0, 0, c.width, c.height);
      return new Promise(function(res){ c.toBlob(function(b){ res(b || file); }, 'image/jpeg', 0.82); });
    }).catch(function(){ return file; });
  }

  function addFile(l, g, file){
    if (!file) return;
    status = 'Anhang wird gespeichert …'; render();
    prepare(file).then(function(blob){
      if (blob.size > MAX_FILE) throw {code: 'größer als 5 MB'};
      var a = {id: randomId(24), kind: 'file', name: file.name || 'Anhang', type: blob.type || file.type || 'application/octet-stream', size: blob.size};
      return idbPut(a.id, blob).then(function(){ return l.shared ? uploadFile(a) : null; }).then(function(){
        g.att = (g.att || []).concat([a]);
        push(l, {groups: groupsDoc(l)});
        changed('Anhang hinzugefügt');
      });
    }).catch(function(e){ status = 'Anhang nicht gespeichert (' + aiErr(e) + ').'; render(); });
  }

  function addLink(l, g, url, name){
    url = url.trim(); if (!url) return;
    if (!/^https?:\/\//i.test(url)) url = 'https://' + url;
    var a = {id: randomId(24), kind: 'link', name: name.trim() || url.replace(/^https?:\/\//i, '').split('/')[0], url: url};
    g.att = (g.att || []).concat([a]); linkFor = null;
    push(l, {groups: groupsDoc(l)});
    changed('Link hinzugefügt');
  }

  function openAtt(a){
    status = 'Anhang wird geladen …'; render();
    fetchFile(a).then(function(blob){
      status = '';
      var url = URL.createObjectURL(blob);
      if (/^image\//.test(a.type) || isPdf(a)){
        viewer = {url: url, name: a.name};
        if (isPdf(a)){ viewer.pages = h('div', {class:'pdfpages'}, [h('p', {class:'pdfmsg', text:'PDF wird geöffnet …'})]); showPdf(viewer, blob); }
        return render();
      }
      download(url, a.name);
      setTimeout(function(){ URL.revokeObjectURL(url); }, 60000);
      render();
    }, function(e){ status = 'Anhang nicht verfügbar (' + errText(e) + ').'; render(); });
  }
  function isPdf(a){ return a.type === 'application/pdf' || /\.pdf$/i.test(a.name || ''); }

  // PDFs render page by page into canvases with PDF.js (lib/, loaded on first use); pinch zoom is the browser's.
  var pdfLib = null;
  function loadPdfJs(){
    if (!pdfLib) pdfLib = new Promise(function(res, rej){
      var sc = document.createElement('script');
      sc.src = 'lib/pdf.min.js';
      sc.onload = function(){ window.pdfjsLib.GlobalWorkerOptions.workerSrc = 'lib/pdf.worker.min.js'; res(window.pdfjsLib); };
      sc.onerror = function(){ pdfLib = null; rej(new Error('PDF-Anzeige nicht geladen')); };
      document.head.appendChild(sc);
    });
    return pdfLib;
  }
  function showPdf(v, blob){
    var box = v.pages;
    loadPdfJs().then(function(lib){
      return blob.arrayBuffer().then(function(buf){ return lib.getDocument({data: buf}).promise; });
    }).then(function(doc){
      if (viewer !== v) return doc.destroy();
      box.textContent = '';
      var width = Math.min(box.clientWidth || window.innerWidth - 32, 900), ratio = Math.min(window.devicePixelRatio || 1, 2);
      var chain = Promise.resolve();
      for (var p = 1; p <= doc.numPages; p++) (function(p){
        chain = chain.then(function(){
          if (viewer !== v) return;
          return doc.getPage(p).then(function(page){
            var vp = page.getViewport({scale: width / page.getViewport({scale: 1}).width * ratio});
            var c = document.createElement('canvas');
            c.width = Math.floor(vp.width); c.height = Math.floor(vp.height);
            box.appendChild(c);
            return page.render({canvasContext: c.getContext('2d'), viewport: vp}).promise;
          });
        });
      })(p);
      return chain;
    }).catch(function(e){
      box.textContent = '';
      box.appendChild(h('p', {class:'pdfmsg', text:'Das PDF lässt sich hier nicht anzeigen. Über „Speichern“ kannst du es mit einer anderen App öffnen.'}));
    });
  }

  function download(url, name){
    var link = h('a', {href: url, download: name});
    document.body.appendChild(link); link.click(); link.remove();
  }
  function closeViewer(){
    if (!viewer) return;
    URL.revokeObjectURL(viewer.url); viewer = null; render();
  }
  // Back button closes the topmost open layer instead of leaving the app: one guard history entry while any layer is open.
  var guard = false, dropGuard = false;
  function layered(){ return !!(viewer || varPick || scanner || aiAdd || recEdit || recOpen || homeEdit || cook || aisleEdit || picker || editId || billEdit || billing || adding !== null || attFor !== null || openId || linkFor || showLists || mode); }
  function guardHistory(){
    var on = layered();
    try {
      if (on && !guard){ history.pushState({guard: 1}, ''); guard = true; }
      else if (!on && guard){ guard = false; dropGuard = true; history.back(); }
    } catch(e){}
  }
  function closeTop(){
    if (viewer){ URL.revokeObjectURL(viewer.url); viewer = null; }
    else if (varPick) varPick = null;
    else if (scanner) stopScanner();
    else if (aiAdd){ aiAdd = null; aiText = ''; }
    else if (recEdit) recEdit = null;
    else if (cook) cook = null;
    else if (aisleEdit) aisleEdit = null;
    else if (homeEdit) homeEdit = null;
    else if (recOpen) recOpen = null;
    else if (detail) detail = null;
    else if (picker){ picker = false; pickQ = ''; }
    else if (editId) editId = null;
    else if (billEdit){ billEdit = null; billVals = {}; }
    else if (billing){ billing = false; scan = null; billVals = {}; }
    else if (adding !== null){ adding = null; prefill = null; }
    else if (attFor !== null) attFor = null;
    else if (openId) openId = null;
    else if (linkFor) linkFor = null;
    else if (showLists) showLists = false;
    else if (mode){ mode = ''; confirmKey = null; }
    render();
  }
  window.addEventListener('popstate', function(){
    if (dropGuard){ dropGuard = false; return; }
    guard = false; closeTop();
  });

  function initFirebase(){
    if (fbLoading) return fbLoading;
    fbLoading = Promise.all([import(FB_SDK + 'firebase-app.js'), import(FB_SDK + 'firebase-auth.js'), import(FB_SDK + 'firebase-firestore.js')])
      .then(function(m){
        var app = m[0].getApps().length ? m[0].getApp() : m[0].initializeApp(FB_CONFIG), auth = m[1].getAuth(app), fs = m[2], db;
        try { db = fs.initializeFirestore(app, {localCache: fs.persistentLocalCache({tabManager: fs.persistentMultipleTabManager()})}); }
        catch(e){ db = fs.getFirestore(app); }
        return auth.authStateReady().then(function(){ return auth.currentUser || m[1].signInAnonymously(auth); })
          .then(function(){
            fb = {db: db, fs: fs, uid: auth.currentUser.uid, auth: auth, authMod: m[1], user: auth.currentUser};
            if (!auth.currentUser.isAnonymous){ data.account = {uid: auth.currentUser.uid, name: auth.currentUser.displayName || '', email: auth.currentUser.email || ''}; subscribeUser(); }
            if (data.uid !== fb.uid){ data.uid = fb.uid; save(); }
            subscribeAll();
            queue.splice(0).forEach(function(q){ push(q[0], q[1]); });
            setTimeout(retryUploads, 2000);
            return fb;
          });
      });
    fbLoading.catch(function(){ fbLoading = null; status = 'Keine Verbindung zum Teilen-Dienst – geteilte Listen gleichen sich später ab.'; render(); });
    return fbLoading;
  }

  var pending = {}, lastSync = {};
  function syncText(l){
    var sid = l.shared, n = pending[sid] || 0, t = lastSync[sid], at = t ? ' · zuletzt ' + new Date(t).toLocaleTimeString('de-AT', {hour:'2-digit', minute:'2-digit'}) : '';
    if (!navigator.onLine) return 'Offline' + (n ? ' · ' + n + (n === 1 ? ' Änderung wartet' : ' Änderungen warten') : ' · Änderungen werden später gesendet') + at;
    if (!fb) return 'Geteilt · verbindet …';
    if (n) return 'Geteilt · sendet ' + n + (n === 1 ? ' Änderung …' : ' Änderungen …');
    return syncInfo[sid] || 'Geteilt';
  }
  window.addEventListener('online', function(){ retryUploads(); requestRender(); });
  window.addEventListener('offline', requestRender);
  function push(l, patch){
    if (!l.shared) return;
    if (!fb){ queue.push([l, patch]); initFirebase(); return; }
    var fs = fb.fs, upd = {}, sid = l.shared;
    for (var k in patch) upd[k] = patch[k] === DEL ? fs.deleteField() : patch[k] && patch[k].__inc !== undefined ? fs.increment(patch[k].__inc) : patch[k];
    pending[sid] = (pending[sid] || 0) + 1;
    // The promise settles when the server has the write (offline: later, from the persistent queue).
    fs.updateDoc(fs.doc(fb.db, 'lists', sid), upd).then(function(){ pending[sid]--; lastSync[sid] = Date.now(); requestRender(); }, function(e){
      pending[sid]--; status = 'Änderung nicht geteilt (' + errText(e) + ').'; render();
    });
  }
  function pushItem(l, i){ var p = {}; p['items.' + i.id] = itemDoc(i); push(l, p); }

  function subscribeAll(){
    if (!fb) return;
    var live = {};
    data.lists.forEach(function(l){
      if (!l.shared) return;
      live[l.shared] = true;
      if (subs[l.shared]) return;
      var sid = l.shared, fs = fb.fs;
      subs[sid] = fs.onSnapshot(fs.doc(fb.db, 'lists', sid), {includeMetadataChanges: true}, function(snap){ applySnap(sid, snap); },
        function(e){ syncInfo[sid] = 'Abgleich fehlgeschlagen (' + errText(e) + ')'; requestRender(); });
    });
    for (var sid in subs) if (!live[sid]){ subs[sid](); delete subs[sid]; }
    subscribeSpace();
  }

  function subscribeSpace(){
    var sp = data.space, fs = fb.fs;
    if (spaceSub && spaceSub.id !== sp){ spaceSub.off(); spaceSub = null; }
    if (!sp || spaceSub) return;
    spaceSub = {id: sp, off: fs.onSnapshot(fs.doc(fb.db, 'lists', sp), function(snap){ applySpace(sp, snap); },
      function(e){ spaceInfo = 'Verbindung gestört (' + errText(e) + ')'; requestRender(); })};
  }

  function spacePush(patch){
    if (!data.space || !fb) return;
    var fs = fb.fs, upd = {};
    for (var k in patch) upd[k] = patch[k] === DEL ? fs.deleteField() : patch[k];
    fs.updateDoc(fs.doc(fb.db, 'lists', data.space), upd).catch(function(){});
  }

  function applySpace(sp, snap){
    if (data.space !== sp) return;
    if (!snap.exists()){
      if (snap.metadata.fromCache) return;
      delete data.space; save();
      status = 'Diese Verbindung gibt es nicht – ist der Link vollständig?';
      return requestRender();
    }
    var ls = snap.data().lists || {}, hidden = data.hidden || [], added = 0, p = {}, own = 0;
    spaceWho = snap.data().who || {};
    if (fb && spaceWho[fb.uid] !== (data.nick || '')){ p['who.' + fb.uid] = data.nick || ''; own++; }
    Object.keys(ls).forEach(function(sid){
      if (byShared(sid) || hidden.indexOf(sid) >= 0 || !/^[a-z0-9]{20,40}$/.test(sid)) return;
      data.lists.push({id: uid('l'), t: (ls[sid] && ls[sid].t) || 'Geteilte Liste', groups: [], items: [], shared: sid, joining: true});
      added++;
    });
    data.lists.forEach(function(l){ if (l.shared && !l.joining && !l.priv && !ls[l.shared]){ p['lists.' + l.shared] = {t: l.t}; own++; } });
    if (own) spacePush(p);
    spaceInfo = 'Verbunden';
    if (added){ data.lists = data.lists.filter(function(x){ return !untouched(x); }); save(); subscribeAll(); }
    requestRender();
  }

  function connectSpace(){
    status = 'Wird verbunden …'; render();
    initFirebase().then(function(){
      var id = randomId(24), ls = {};
      var who = {}; who[fb.uid] = data.nick || '';
      data.lists.forEach(function(l){ if (l.shared && !l.priv) ls[l.shared] = {t: l.t}; });
      return fb.fs.setDoc(fb.fs.doc(fb.db, 'lists', id), {kind: 'space', lists: ls, who: who, created: fb.fs.serverTimestamp()})
        .then(function(){ data.space = id; changed(); return makeInvite('space', id); });
    }).catch(function(e){ status = 'Verbinden fehlgeschlagen' + ' (' + errText(e) + ')' + ' – bist du online?'; render(); });
  }

  function applySnap(sid, snap){
    var l = byShared(sid);
    if (!l) return;
    if (!snap.exists()){
      if (snap.metadata.fromCache) return;
      syncInfo[sid] = 'Geteilte Liste nicht gefunden';
      if (!l.items.length && l.joining){
        data.lists = data.lists.filter(function(x){ return x !== l; });
        hide(sid);
        status = 'Diese geteilte Liste gibt es nicht – ist der Link vollständig?';
        save();
      }
      return requestRender();
    }
    var d = snap.data(), items = d.items || {};
    if (d.del){
      dropShared(l);
      status = '„' + (d.t || l.t) + '“ wurde ' + (d.delBy ? 'von ' + d.delBy + ' ' : '') + 'für alle gelöscht';
      return requestRender();
    }
    l.owner = d.owner || '';
    l.t = d.t || l.t;
    l.groups = Array.isArray(d.groups) ? d.groups : [];
    l.items = Object.keys(items).map(function(k){ var i = items[k]; i.id = k; return i; })
      .sort(function(a, b){ return (a.o || 0) - (b.o || 0); });
    l.members = d.members || {};
    l.remember = !!d.remember;
    if (d.k) l.k = d.k;
    l.log = d.log || {};
    l.bills = d.bills || {};
    l.look = d.look || {};
    l.cats = d.cats || [];
    l.aisles = d.aisles || {};
    l.act = d.act || {};
    l.settled = d.settled || 0;
    l.catalog = d.catalog || {};
    l.recipes = d.recipes || {};
    l.plan = d.plan || {};
    delete l.joining;
    ensureMember(l);
    if (!snap.metadata.hasPendingWrites && !snap.metadata.fromCache) lastSync[sid] = Date.now();
    syncInfo[sid] = snap.metadata.fromCache ? 'Geteilt · wartet auf Verbindung' + (lastSync[sid] ? ' · zuletzt ' + new Date(lastSync[sid]).toLocaleTimeString('de-AT', {hour:'2-digit', minute:'2-digit'}) : '')
      : snap.metadata.hasPendingWrites ? 'Geteilt · wird abgeglichen …' : 'Geteilt · aktuell';
    save();
    requestRender();
  }

  // Removes a shared list here, from the account and from the connected phones (deleted for everyone).
  function dropShared(l){
    var sid = l.shared, p = {};
    data.lists = data.lists.filter(function(x){ return x !== l; });
    hide(sid); userListDel(sid);
    if (data.space && !l.priv){ p['lists.' + sid] = DEL; spacePush(p); }
    cur(); save(); subscribeAll();
  }
  // Admin only (rules check owner): the doc is emptied and marked, every member's app then removes the list.
  function deleteForAll(l){
    var sid = l.shared, t = l.t, owner = l.owner;
    dropShared(l); mode = ''; status = '„' + t + '“ für alle gelöscht'; render();
    initFirebase().then(function(){
      return fb.fs.setDoc(fb.fs.doc(fb.db, 'lists', sid), {t: t, owner: owner, del: true, delBy: data.nick || '', delAt: fb.fs.serverTimestamp()});
    }).catch(function(e){ status = 'Löschen für alle fehlgeschlagen (' + errText(e) + ')'; render(); });
  }

  // priv: the list only goes into the account (login, new list while signed in), not to the connected phones
  function shareList(l, priv){
    status = 'Wird geteilt …'; render();
    return initFirebase().then(function(){
      var files = [];
      l.groups.forEach(function(g){ (g.att || []).forEach(function(a){ if (a.kind === 'file' && !a.n) files.push(a); }); });
      l.items.forEach(function(i){ if (i.ph && !i.ph.n) files.push(i.ph); });
      Object.keys(l.recipes || {}).forEach(function(id){ (l.recipes[id].ph || []).forEach(function(a){ if (!a.n) files.push(a); }); });
      Object.keys(l.catalog || {}).forEach(function(k){ var a = l.catalog[k].ph; if (a && !a.n) files.push(a); });
      return Promise.all(files.map(function(a){ return uploadFile(a).catch(function(){}); }));
    }).then(function(){
      var sid = randomId(24), items = {};
      l.items.forEach(function(i, ix){ if (typeof i.o !== 'number') i.o = ix; items[i.id] = itemDoc(i); });
      return fb.fs.setDoc(fb.fs.doc(fb.db, 'lists', sid), {t: l.t, groups: groupsDoc(l), items: items, log: l.log || {}, bills: l.bills || {}, look: l.look || {}, cats: l.cats || [], aisles: l.aisles || {}, settled: l.settled || 0, k: l.k || 'other', remember: !!l.remember, catalog: l.catalog || {}, recipes: l.recipes || {}, plan: l.plan || {}, members: (function(){ var m = {}; m[fb.uid] = memberEntry(); return m; })(), owner: fb.uid, created: fb.fs.serverTimestamp()})
        .then(function(){
          l.shared = sid; l.owner = fb.uid;
          if (priv) l.priv = true;
          else { var p = {}; p['lists.' + sid] = {t: l.t}; spacePush(p); }
          changed(data.account ? 'In deinem Konto gespeichert' : data.space ? 'Geteilt – erscheint auch bei ' + whoText() : 'Geteilt – jetzt den Link senden');
        });
    }).catch(function(e){ status = 'Teilen fehlgeschlagen' + ' (' + errText(e) + ')' + ' – bist du online?'; render(); });
  }

  function joinFromHash(){
    var m = /^#(space|join|code)-([A-Za-z0-9]{8,40})$/.exec(location.hash);
    if (!m) return;
    try { history.replaceState(null, '', location.pathname); } catch(e){}
    if (m[1] === 'code') return joinInput(m[2]);
    joinRef(m[1], m[2]);
  }
  function joinRef(kind, id, from){
    if (!/^[a-z0-9]{20,40}$/.test(id)) return;
    if (kind === 'space'){
      data.space = id; showLists = true; mode = '';
      return changed(from ? 'Mit ' + from + ' verbunden' : 'Wird verbunden …');
    }
    data.lists = data.lists.filter(function(x){ return !untouched(x); });
    var l = byShared(id);
    if (!l){
      l = {id: uid('l'), t: 'Geteilte Liste wird geladen …', groups: [], items: [], shared: id, joining: true};
      data.lists.push(l);
    }
    data.current = l.id; showLists = false; mode = '';
    changed(from ? 'Liste von ' + from + ' wird geladen …' : '');
  }

  // Invite codes instead of links (links often open the browser, not the installed app):
  // codes/<CODE> = {kind: 'space' | 'list', id, t, from, exp}; the rules allow get until exp, never list or update.
  var CODE_ABC = 'ABCDEFGHJKMNPQRSTUVWXYZ23456789', invite = null;
  var linkShown = null;   // sid whose share link is open in Bearbeiten → Liste
  function newCode(){
    var a = new Uint32Array(8); crypto.getRandomValues(a);
    return Array.prototype.map.call(a, function(n){ return CODE_ABC[n % CODE_ABC.length]; }).join('');
  }
  function fmtCode(c){ return c.slice(0, 4) + '-' + c.slice(4); }
  function makeInvite(kind, id, t, tries){
    status = 'Code wird erstellt …'; render();
    return initFirebase().then(function(){
      var c = newCode();
      return fb.fs.setDoc(fb.fs.doc(fb.db, 'codes', c), {kind: kind, id: id, t: t || '', from: data.nick || '', exp: fb.fs.Timestamp.fromMillis(Date.now() + 864e5)})
        .then(function(){ invite = {code: c, id: id}; status = ''; render(); }, function(e){
          // an existing code cannot be overwritten (rules), so a clash shows up as permission-denied
          if (e.code === 'permission-denied' && (tries || 0) < 2) return makeInvite(kind, id, t, (tries || 0) + 1);
          throw e;
        });
    }).catch(function(e){ status = 'Code nicht erstellt (' + errText(e) + ') – bist du online?'; render(); });
  }
  function joinInput(v){
    v = (v || '').trim();
    var link = /#(space|join)-([a-z0-9]{20,40})/.exec(v);
    if (link) return joinRef(link[1], link[2]);
    // also takes the whole shared message: "Mein Code …: K7QM-4XPA (…)"
    var c = /#code-([A-Za-z0-9]{8})/.exec(v) || /\b([A-HJKMNP-Z2-9]{4}-[A-HJKMNP-Z2-9]{4})\b/.exec(v), code = (c ? c[1] : v).replace(/[\s-]/g, '').toUpperCase();
    if (!/^[A-Z0-9]{8}$/.test(code)){ status = 'Das ist kein gültiger Code oder Link.'; return render(); }
    status = 'Code wird geprüft …'; render();
    initFirebase().then(function(){ return fb.fs.getDoc(fb.fs.doc(fb.db, 'codes', code)); }).then(function(snap){
      var d = snap.exists() && snap.data();
      if (!d) throw {code: 'not-found'};
      joinRef(d.kind === 'space' ? 'space' : 'join', d.id, d.from);
    }).catch(function(e){
      status = e && (e.code === 'permission-denied' || e.code === 'not-found') ? 'Code unbekannt oder abgelaufen' : 'Code nicht geprüft – bist du online?';
      render();
    });
  }
  // Link to the app itself (the installed app has no address bar): QR code to scan + the phone's share menu.
  var appQr = null;
  function appShareBox(){
    var url = location.origin + location.pathname, qr = h('div', {class:'qr', 'aria-label':'QR-Code zur App'});
    if (appQr) qr.innerHTML = appQr;
    else loadQr().then(function(make){ var q = make(0, 'M'); q.addData(url); q.make(); appQr = q.createSvgTag({cellSize: 4, margin: 2, scalable: true}); render(); }, function(){});
    return h('div', {class:'invite'}, [qr, h('small', {class:'hint', text: url}),
      h('p', {class:'hint', text:'Mit der Handykamera scannen oder den Link schicken, dann in Chrome „App installieren“.'}),
      h('button', {type:'button', class:'ghost', text:'Link teilen', onclick: function(){
        if (navigator.share) navigator.share({title: 'Nika-Liste', text: 'Die Nika-Liste – in Chrome öffnen und „App installieren“:', url: url}).catch(function(){});
        else if (navigator.clipboard) navigator.clipboard.writeText(url).then(function(){ toast('Link kopiert'); });
      }})]);
  }
  function inviteView(id){
    if (!invite || invite.id !== id) return null;
    var text = 'Mein Code für die Nika-Liste: ' + fmtCode(invite.code) + ' (App öffnen → Bearbeiten → Konto → „Code oder Link“, 24 Stunden gültig)';
    var qr = h('div', {class:'qr', 'aria-label':'QR-Code ' + fmtCode(invite.code)}), inv = invite;
    if (inv.svg) qr.innerHTML = inv.svg;
    else loadQr().then(function(make){
      var q = make(0, 'M'); q.addData(location.origin + location.pathname + '#code-' + inv.code); q.make();
      inv.svg = q.createSvgTag({cellSize: 4, margin: 2, scalable: true}); if (invite === inv) render();
    }, function(){});
    return h('div', {class:'invite'}, [qr, h('b', {class:'invcode', text: fmtCode(invite.code)}),
      h('p', {class:'hint', text:'24 Stunden gültig. Die andere Person öffnet die App, geht auf Bearbeiten → Konto und gibt den Code unter „Code oder Link“ ein oder scannt den QR-Code.'}),
      h('div', {class:'row'}, [
        h('button', {type:'button', class:'ghost', text:'Kopieren', onclick: function(){
          if (navigator.clipboard && navigator.clipboard.writeText) navigator.clipboard.writeText(text).then(function(){ status = 'Code kopiert'; render(); });
        }}),
        navigator.share ? h('button', {type:'button', text:'Senden', onclick: function(){ navigator.share({text: text}).catch(function(){}); }}) : null]),
      h('button', {type:'button', class:'ghost', text:'Code schließen', onclick: function(){ invite = null; render(); }})]);
  }
  function joinForm(){
    var inp = h('input', {id:'code-in', placeholder:'Code oder Link', 'aria-label':'Code oder Link', autocomplete:'off', autocapitalize:'characters'});
    var form = h('form', {class:'row', onsubmit: function(e){ e.preventDefault(); joinInput(inp.value); }}, [inp, h('button', {type:'submit', text:'Verbinden'})]);
    return BD && navigator.mediaDevices ? h('div', {class:'codejoin'}, [form,
      h('button', {type:'button', class:'ghost', text:'QR-Code scannen', onclick: function(){ showLists = false; openScanner(true); }})]) : form;
  }
  // QR codes are drawn with qrcode-generator (lib/, loaded on first use, like PDF.js)
  var qrLib = null;
  function loadQr(){
    if (!qrLib) qrLib = new Promise(function(res, rej){
      var sc = document.createElement('script');
      sc.src = 'lib/qrcode.min.js';
      sc.onload = function(){ res(window.qrcode); };
      sc.onerror = function(){ qrLib = null; rej(new Error('QR-Code nicht geladen')); };
      document.head.appendChild(sc);
    });
    return qrLib;
  }
  // A list shows up for the connected person unless l.priv; local-only lists get shared first.
  function setSpaceShare(l, on){
    if (on && !l.shared) return shareList(l);
    var p = {}; p['lists.' + l.shared] = on ? {t: l.t} : DEL; spacePush(p);
    if (on) delete l.priv; else l.priv = true;
    changed(on ? '„' + l.t + '“ wird mit ' + whoText() + ' geteilt' : '„' + l.t + '“ nicht mehr geteilt – bei ' + whoText() + ' bleibt sie, bis sie dort gelöscht wird');
  }
  function whoText(){
    var me = myUid(), n = Object.keys(spaceWho).filter(function(k){ return k !== me && spaceWho[k] && spaceWho[k] !== (data.nick || ''); }).map(function(k){ return spaceWho[k]; });
    return n.length ? n.join(', ') : 'der verbundenen Person';
  }

  // Snapshots can arrive while someone types; re-render after the field loses focus instead.
  function requestRender(){
    var a = document.activeElement;
    if (a && $('root').contains(a) && /^(INPUT|TEXTAREA|SELECT)$/.test(a.tagName) && a.type !== 'checkbox') pendingRender = true;
    else render();
  }
  document.addEventListener('focusout', function(){
    if (pendingRender) setTimeout(function(){ if (pendingRender){ pendingRender = false; requestRender(); } }, 0);
  });

  function h(tag, attrs, kids){
    var el = document.createElement(tag);
    if (attrs) for (var k in attrs){
      var v = attrs[k];
      if (v == null || v === false) continue;
      if (k === 'text') el.textContent = v;
      else if (k.slice(0,2) === 'on') el.addEventListener(k.slice(2), v);
      else el.setAttribute(k, v === true ? '' : v);
    }
    (kids || []).forEach(function(c){ if (c) el.appendChild(c); });
    return el;
  }
  function euro(p){
    return (p % 1 ? p.toLocaleString('de-AT', {minimumFractionDigits: 2, maximumFractionDigits: 2}) : p.toLocaleString('de-AT')) + ' €';
  }

  // Item assignee i.a (free text, suggested from list members and names already used); costs are summed per person.
  function personNames(l){
    var seen = {}, out = [];
    var add = function(n){ n = (n || '').trim(); if (n && !seen[n.toLowerCase()]){ seen[n.toLowerCase()] = 1; out.push(n); } };
    add(data.nick);
    Object.keys(l.members || {}).forEach(function(k){ add(l.members[k] && l.members[k].name); });
    l.items.forEach(function(i){ add(i.a); });
    return out;
  }
  var costOpen = lsGet(KEY + ':costs') === '1';
  // Expenses: after shopping the ticked items are billed into l.log[id] = {n, q, p, a (paid by), t}. Entries newer
  // than l.settled count for the balance, split equally between the people involved (members, this phone, payers).
  function money(x){ return (Math.round(x * 100) / 100).toLocaleString('de-AT', {minimumFractionDigits: 2, maximumFractionDigits: 2}) + ' €'; }
  function hasLog(l){ return !!Object.keys(l.log || {}).length; }
  function logOpen(l){
    var lg = l.log || {}, st = l.settled || 0;
    return Object.keys(lg).map(function(k){ return {id: k, e: lg[k]}; })
      .filter(function(x){ return (x.e.t || 0) > st; })
      .sort(function(a, b){ return (b.e.t || 0) - (a.e.t || 0); });
  }
  function payerNames(l){
    var seen = {}, out = [];
    var add = function(n){ n = (n || '').trim(); if (n && !seen[n.toLowerCase()]){ seen[n.toLowerCase()] = 1; out.push(n); } };
    add(data.nick);
    Object.keys(l.members || {}).forEach(function(k){ add(l.members[k] && l.members[k].name); });
    Object.keys(l.log || {}).forEach(function(k){ add(l.log[k].a); });
    Object.keys(l.bills || {}).forEach(function(k){ var b = l.bills[k]; add(b.a); (b.items || []).forEach(function(x){ add(x.w); }); });
    return out;
  }
  function normName(l, n){
    n = (n || '').trim();
    return payerNames(l).filter(function(x){ return x.toLowerCase() === n.toLowerCase(); })[0] || n;
  }
  function balance(l){
    var ents = logOpen(l), paid = {}, total = 0, people = payerNames(l);
    ents.forEach(function(x){
      if (typeof x.e.p !== 'number') return;
      var amt = x.e.p * (x.e.q || 1), k = (x.e.a || '').toLowerCase();
      total += amt; paid[k] = (paid[k] || 0) + amt;
    });
    var share = people.length ? total / people.length : 0;
    var rows = people.map(function(n){ var p = paid[n.toLowerCase()] || 0; return {n: n, paid: p, diff: p - share}; });
    var debt = rows.filter(function(r){ return r.diff < -0.005; }).map(function(r){ return {n: r.n, v: -r.diff}; });
    var cred = rows.filter(function(r){ return r.diff > 0.005; }).map(function(r){ return {n: r.n, v: r.diff}; });
    var moves = [];
    debt.forEach(function(d){
      cred.forEach(function(c){
        var v = Math.min(d.v, c.v);
        if (v > 0.005){ moves.push({from: d.n, to: c.n, v: v}); d.v -= v; c.v -= v; }
      });
    });
    return {ents: ents, total: total, share: share, rows: rows, moves: moves};
  }

  // Receipts: l.bills[id] = {t, a (paid at the shop), shop, items: [{n, q, p, w (for whom, '' = everyone)}], open, done}.
  // Items with a person are owed by that person, the rest is split equally; a receipt stays open until payment is confirmed.
  // Price trend: the last two receipts that contain the item with a price, newest first.
  function priceTrend(l, name){
    var k = name.trim().toLowerCase(), out = [];
    Object.keys(l.bills || {}).map(function(id){ return l.bills[id]; }).sort(function(a, b){ return (b.t || 0) - (a.t || 0); }).forEach(function(b){
      if (out.length >= 2) return;
      var x = (b.items || []).filter(function(it){ return it.n.toLowerCase() === k && typeof it.p === 'number'; })[0];
      if (x) out.push({p: x.p, t: b.t});
    });
    return out;
  }
  function trendChip(diff, since){
    if (Math.abs(diff) < 0.005) return null;
    return h('span', {class:'trend ' + (diff > 0 ? 'up' : 'down'), text: (diff > 0 ? '+' : '−') + money(Math.abs(diff)) + (since ? ' ggü. ' + new Date(since).toLocaleDateString('de-AT', {day:'2-digit', month:'2-digit'}) : '')});
  }
  function billTotal(b){ return (b.items || []).reduce(function(s, x){ return s + (typeof x.p === 'number' ? x.p * (x.q || 1) : 0); }, 0); }
  function billDebts(l, b){
    var people = payerNames(l), owe = {}, payer = (b.a || '').toLowerCase(), shared = 0;
    var name = function(n){ return people.filter(function(x){ return x.toLowerCase() === n.toLowerCase(); })[0] || n; };
    (b.items || []).forEach(function(x){
      var c = typeof x.p === 'number' ? x.p * (x.q || 1) : 0;
      if (!x.w) shared += c;
      else if (x.w.toLowerCase() !== payer) owe[name(x.w)] = (owe[name(x.w)] || 0) + c;
    });
    if (shared && people.length > 1) people.forEach(function(n){ if (n.toLowerCase() !== payer) owe[n] = (owe[n] || 0) + shared / people.length; });
    return Object.keys(owe).filter(function(n){ return owe[n] > 0.005; }).map(function(n){ return {from: n, to: b.a, v: owe[n]}; });
  }
  // Monthly overview over all receipts: total, paid per person, the five biggest items.
  function monthStats(l, all){
    var months = {};
    all.forEach(function(x){
      var d = new Date(x.b.t), key = d.getFullYear() + '-' + (d.getMonth() < 9 ? '0' : '') + (d.getMonth() + 1);
      var m = months[key] || (months[key] = {t: d, total: 0, paid: {}, items: {}});
      var sum = billTotal(x.b); m.total += sum; m.paid[x.b.a || '?'] = (m.paid[x.b.a || '?'] || 0) + sum;
      (x.b.items || []).forEach(function(it){ if (typeof it.p === 'number'){ var k = it.n.toLowerCase(); m.items[k] = m.items[k] || {n: it.n, v: 0}; m.items[k].v += it.p * (it.q || 1); } });
    });
    var keys = Object.keys(months).sort().reverse();
    if (!keys.length) return null;
    return h('details', {class:'billdone'}, [h('summary', {text:'Auswertung pro Monat'})].concat(keys.slice(0, 12).map(function(k){
      var m = months[k], top = Object.keys(m.items).map(function(x){ return m.items[x]; }).sort(function(a, b){ return b.v - a.v; }).slice(0, 5);
      return h('div', {class:'month'}, [
        h('div', {class:'billtop'}, [h('span', {text: m.t.toLocaleDateString('de-AT', {month:'long', year:'numeric'})}), h('b', {text: money(m.total)})]),
        h('div', {class:'costline', text: Object.keys(m.paid).map(function(n){ return n + ' ' + money(m.paid[n]); }).join(' · ')}),
        top.length ? h('div', {class:'costline', text: 'Am meisten: ' + top.map(function(t){ return t.n + ' ' + money(t.v); }).join(', ')}) : null]);
    })));
  }
  var billsOpen = lsGet(KEY + ':bills') === '1', billOpenId = null, billEdit = null;
  // Open receipts stay editable: payer, shop and every line (name, quantity, price, for whom); lines can be added or removed.
  function billEditor(l, id, b){
    var lines = billEdit.items, close = function(){ billEdit = null; billVals = {}; render(); };
    var inp = function(k, attrs){ attrs.id = 'be-' + k; if (attrs.value !== undefined) attrs.value = bv(attrs.id, attrs.value); return keep(h('input', attrs)); };
    var payer = inp('payer', {'aria-label':'Bezahlt von', placeholder:'Bezahlt von', value: billEdit.a !== undefined ? billEdit.a : b.a || '', list:'bill-people', autocomplete:'off', maxlength:'30'});
    var shop = inp('shop', {'aria-label':'Geschäft', placeholder:'Geschäft (optional)', value: billEdit.shop !== undefined ? billEdit.shop : b.shop || '', maxlength:'60'});
    var rows = lines.map(function(x, ix){
      var r = {
        n: inp('n' + ix, {'aria-label':'Artikel', placeholder:'Artikel', value: x.n || '', maxlength:'120'}),
        q: inp('q' + ix, {class:'bq', type:'number', inputmode:'numeric', min:'1', step:'1', value: String(x.q || 1), 'aria-label':'Anzahl'}),
        p: inp('p' + ix, {class:'bp', type:'number', inputmode:'decimal', step:'0.01', value: typeof x.p === 'number' ? String(x.p) : '', placeholder:'€/Stück', 'aria-label':'Preis pro Stück'}),
        w: inp('w' + ix, {class:'bw', placeholder:'alle', value: x.w || '', list:'bill-people', autocomplete:'off', maxlength:'30', 'aria-label':'Für wen'})};
      r.el = h('li', null, [h('div', {class:'brow2'}, [r.n, h('button', {type:'button', class:'del', 'aria-label':'Zeile entfernen', text:'×', onclick: function(){
        readBack(); lines.splice(ix, 1); billVals = {}; render(); }})]), h('div', {class:'brow'}, [r.q, r.p, r.w])]);
      return r;
    });
    // Line indices shift on add/remove, so the typed values are written back first.
    function readBack(){
      rows.forEach(function(r, ix){ var pr = parseFloat(r.p.value), q = parseInt(r.q.value, 10);
        lines[ix] = {n: r.n.value.trim(), q: q > 1 ? q : 1, p: isNaN(pr) ? null : pr, w: normName(l, r.w.value)}; });
      billEdit.a = payer.value; billEdit.shop = shop.value;
    }
    return h('form', {class:'add bill beditor', onsubmit: function(e){
      e.preventDefault(); readBack();
      var who = normName(l, payer.value);
      if (!who){ payer.focus(); return; }
      var items = lines.filter(function(x){ return x.n; });
      b.a = who; b.shop = shop.value.trim(); b.items = items;
      var p = {}; p['bills.' + id + '.a'] = b.a; p['bills.' + id + '.shop'] = b.shop; p['bills.' + id + '.items'] = items;
      push(l, p); billEdit = null; billVals = {}; changed(); toast('Beleg geändert');
    }}, [
      h('div', {class:'sheethead'}, [h('h3', {text:'Beleg ändern'}), h('button', {type:'button', class:'ghost', text:'Abbrechen', onclick: close})]),
      h('label', {class:'blabel', for: payer.id, text:'Bezahlt von (an der Kassa)'}), payer, shop,
      h('datalist', {id:'bill-people'}, payerNames(l).map(function(n){ return h('option', {value: n}); })),
      h('div', {class:'brow bhead', 'aria-hidden':'true'}, [h('span', {text:'Anzahl'}), h('span', {text:'€ pro Stück'}), h('span', {text:'Für'})]),
      h('ul', {class:'blist'}, rows.map(function(r){ return r.el; })),
      h('button', {type:'button', class:'ghost', text:'+ Artikel', onclick: function(){ readBack(); lines.push({n: '', q: 1, p: null, w: ''}); billVals = {}; render();
        var last = $('be-n' + (lines.length - 1)); if (last) last.focus(); }}),
      h('button', {type:'submit', text:'Speichern'})]);
  }
  function billsCard(l){
    var all = Object.keys(l.bills || {}).map(function(k){ return {id: k, b: l.bills[k]}; }).sort(function(a, b){ return (b.b.t || 0) - (a.b.t || 0); });
    if (!all.length) return null;
    var open = all.filter(function(x){ return x.b.open; }), closed = all.filter(function(x){ return !x.b.open; });
    var sum = {};
    open.forEach(function(x){ billDebts(l, x.b).forEach(function(d){ var k = d.from + ' → ' + d.to; sum[k] = (sum[k] || 0) + d.v; }); });
    var head = h('button', {type:'button', class:'costhead', 'aria-expanded': String(billsOpen), onclick: function(){
      billsOpen = !billsOpen; billEdit = null; lsSet(KEY + ':bills', billsOpen ? '1' : '0'); render();
    }}, [h('b', {text: open.length ? 'Offene Belege (' + open.length + ')' : 'Belege – alles bezahlt'}), h('span', {class:'caret', 'aria-hidden':'true', text: billsOpen ? '▾' : '▸'})]);
    var owed = Object.keys(sum).map(function(k){ var p = k.split(' → ');
      return h('div', {class:'move'}, [h('b', {text: p[0]}), document.createTextNode(' schuldet '), h('b', {text: p[1]}), document.createTextNode(' ' + money(sum[k]))]); });
    if (!billsOpen) return h('div', {class:'costs'}, [head].concat(owed.length ? owed : open.length ? [h('div', {class:'costline', text:'Niemand schuldet etwas.'})] : []));
    var card = function(x){
      var b = x.b, debts = billDebts(l, b), det = billOpenId === x.id;
      var when = new Date(b.t).toLocaleDateString('de-AT', {weekday:'short', day:'2-digit', month:'2-digit'});
      return h('div', {class:'billcard' + (b.open ? '' : ' closed')}, [
        h('button', {type:'button', class:'billtop', 'aria-expanded': String(det), onclick: function(){ billOpenId = det ? null : x.id; billEdit = null; render(); }}, [
          h('span', {text: when + (b.shop ? ' · ' + b.shop : '') + ' · bezahlt von ' + (b.a || '?')}), h('b', {text: money(billTotal(b))})]),
        b.open ? (debts.length ? h('div', null, debts.map(function(d){ return h('div', {class:'move'}, [h('b', {text: d.from}), document.createTextNode(' schuldet '),
          h('b', {text: d.to}), document.createTextNode(' ' + money(d.v))]); })) : h('div', {class:'costline', text:'Niemand schuldet etwas.'}))
          : h('div', {class:'costline', text:'Bezahlt' + (b.done ? ' am ' + new Date(b.done).toLocaleDateString('de-AT') : '') + (b.by ? ' – bestätigt von ' + b.by : '')}),
        det && billEdit && billEdit.id === x.id ? billEditor(l, x.id, b) : det ? h('div', {class:'hist'}, (b.items || []).map(function(it){
          return h('div', {class:'entry'}, [h('span', {class:'en', text: ((it.q || 1) > 1 ? it.q + '× ' : '') + it.n}), h('span', {class:'ea', text: it.w || 'alle'}),
            h('span', {class:'ev', text: typeof it.p === 'number' ? money(it.p * (it.q || 1)) : 'ohne Preis'})]);
        })) : null,
        b.open && !(billEdit && billEdit.id === x.id) ? h('div', {class:'billbtns'}, [
          confirmBtn('bpaid:' + x.id, debts.length ? 'Bezahlt – Beleg abschließen' : 'Beleg abschließen', 'Wirklich bezahlt?', 'billbtn', function(){
            b.open = false; b.done = Date.now(); b.by = data.nick || '';
            var p = {}; p['bills.' + x.id + '.open'] = false; p['bills.' + x.id + '.done'] = b.done; p['bills.' + x.id + '.by'] = b.by;
            push(l, p); changed(); toast('Beleg abgeschlossen');
          }),
          det && !billEdit ? h('button', {type:'button', class:'clearbtn', text:'Ändern', onclick: function(){
            billEdit = {id: x.id, items: (b.items || []).map(function(it){ return {n: it.n, q: it.q, p: it.p, w: it.w}; })}; billVals = {}; render();
          }}) : null,
          det && !billEdit ? confirmBtn('bdel:' + x.id, 'Löschen', 'Beleg löschen?', 'clearbtn', function(){
            delete l.bills[x.id]; var p = {}; p['bills.' + x.id] = DEL; push(l, p); changed('Beleg gelöscht');
          }) : null]) : null]);
    };
    return h('div', {class:'costs'}, [head].concat(owed, open.map(card), [monthStats(l, all)],
      closed.length ? [h('details', {class:'billdone'}, [h('summary', {text:'Abgeschlossen (' + closed.length + ')'})].concat(closed.slice(0, 20).map(card)))] : []));
  }

  var expOpen = lsGet(KEY + ':expenses') === '1';
  function expenseCard(l){
    var b = balance(l);
    var head = h('button', {type:'button', class:'costhead', 'aria-expanded': String(expOpen), onclick: function(){
      expOpen = !expOpen; lsSet(KEY + ':expenses', expOpen ? '1' : '0'); render();
    }}, [h('b', {text:'Ausgaben ' + money(b.total)}), h('span', {class:'caret', 'aria-hidden':'true', text: expOpen ? '▾' : '▸'})]);
    var moveLines = b.moves.map(function(m){ return h('div', {class:'move'}, [h('b', {text: m.from}), document.createTextNode(' zahlt '),
      h('b', {text: m.to}), document.createTextNode(' ' + money(m.v))]); });
    if (!b.ents.length) return h('div', {class:'costs'}, [head, h('div', {class:'costline', text:'Seit der letzten Abrechnung keine Ausgaben.'})]);
    if (!expOpen) return h('div', {class:'costs'}, [head, h('div', {class:'costline', text: b.rows.filter(function(r){ return r.paid; })
      .map(function(r){ return r.n + ' ' + money(r.paid); }).join(' · ')})].concat(moveLines.length ? moveLines : [h('div', {class:'costline', text:'Alles ausgeglichen.'})]));
    var rows = b.rows.map(function(r){
      return h('tr', null, [h('th', {scope:'row', text: r.n}), h('td', {text: money(r.paid)}),
        h('td', {class: r.diff > 0.005 ? 'plus' : r.diff < -0.005 ? 'minus' : '', text: (r.diff > 0.005 ? '+' : '') + money(r.diff)})]);
    });
    var byDay = {};
    b.ents.forEach(function(x){ var d = new Date(x.e.t).toLocaleDateString('de-AT', {weekday:'short', day:'2-digit', month:'2-digit'}); (byDay[d] = byDay[d] || []).push(x); });
    var hist = Object.keys(byDay).map(function(d){
      return h('div', {class:'day'}, [h('div', {class:'dayhead', text: d})].concat(byDay[d].map(function(x){
        var e = x.e, amt = typeof e.p === 'number' ? money(e.p * (e.q || 1)) : 'ohne Preis';
        return h('div', {class:'entry'}, [h('span', {class:'en', text: ((e.q || 1) > 1 ? e.q + '× ' : '') + e.n}), h('span', {class:'ea', text: e.a || '?'}),
          h('span', {class:'ev', text: amt}),
          confirmBtn('log:' + x.id, '×', 'Löschen?', 'attdel', function(){
            delete l.log[x.id]; var p = {}; p['log.' + x.id] = DEL; push(l, p); changed('Ausgabe gelöscht');
          })]);
      })));
    });
    return h('div', {class:'costs'}, [head,
      h('div', {class:'costwrap'}, [h('table', null, [
        h('thead', null, [h('tr', null, [h('th', {scope:'col', text:'Person'}), h('th', {scope:'col', text:'Bezahlt'}), h('th', {scope:'col', text:'Saldo'})])]),
        h('tbody', null, rows)])]),
      h('div', {class:'costline', text: b.rows.length > 1 ? 'Gleich geteilt: ' + money(b.share) + ' pro Person' : 'Mehr Personen? Teile die Liste oder trag beim Abrechnen andere Namen ein.'})]
      .concat(moveLines, [h('div', {class:'hist'}, hist),
        confirmBtn('settle', 'Abgerechnet – neu beginnen', 'Wirklich alles als ausgeglichen markieren?', 'clearbtn', function(){
          l.settled = Date.now(); push(l, {settled: l.settled}); changed(); toast('Abgerechnet – neue Runde beginnt');
        })]));
  }

  // Tile picker (big +): tiles = remembered entries (most used first) plus entries on the list, by group.
  // Tap puts an entry on the list or takes it off again; a long press opens its details.
  var picker = false, pickQ = '', detail = null, pickScroll = 0;
  function openPicker(){
    picker = true; pickQ = ''; detail = null; status = '';
    render();
  }
  function closePicker(){ try { history.back(); } catch(e){ picker = false; render(); } }
  // Each tile also carries cat (category), c (times bought), t (last bought) and on (on the list) for sorting and filters.
  function pickEntries(l){
    var map = {}, out = [], cat = l.catalog || {};
    var put = function(n, g, p, c){
      var k = (n || '').trim().toLowerCase(); if (!k) return;
      if (!map[k]){ map[k] = {n: n.trim(), g: g, p: typeof p === 'number' ? p : null, cat: c ? c.cat || '' : catOf(l, n), c: c ? c.c || 0 : 0, t: c ? c.t || 0 : 0}; out.push(map[k]); }
    };
    var prods = products(l);
    var putP = function(pr, g, c){
      var k = 'p:' + pr.toLowerCase();
      if (!map[k]){ map[k] = {n: prods[pr.toLowerCase()].n, g: g, p: null, prod: true, cat: c ? c.cat || '' : '', c: 0, t: 0}; out.push(map[k]); }
      if (c){ map[k].c += c.c || 0; map[k].t = Math.max(map[k].t, c.t || 0); if (!map[k].cat) map[k].cat = c.cat || ''; }
    };
    catSorted(l).forEach(function(c){ if (c.pr && prods[c.pr.toLowerCase()]) putP(c.pr, c.g, c); else put(c.n, c.g, c.p, c); });
    l.items.forEach(function(i){
      if (i.d) return;
      var pr = i.gen ? i.n : prodOf(l, i.n) && prodOf(l, i.n).n;
      if (pr && prods[pr.toLowerCase()]) putP(pr, i.g); else put(i.n, i.g, i.p);
    });
    out.forEach(function(e){
      var vs = e.prod ? variants(l, e.n).map(function(c){ return c.n.toLowerCase(); }) : [];
      e.on = l.items.some(function(i){ return !i.d && !i.later && (i.n.toLowerCase() === e.n.toLowerCase() || vs.indexOf(i.n.toLowerCase()) >= 0); });
    });
    return out;
  }
  function groupFor(l, gid){
    var g = l.groups.filter(function(x){ return x.id === gid; })[0] || l.groups.filter(function(x){ return x.id === addGroup; })[0] || l.groups[0];
    if (!g){ g = {id: uid('g'), t: 'Allgemein'}; l.groups.push(g); push(l, {groups: groupsDoc(l)}); }
    return g;
  }
  function togglePick(l, e){
    var ex = openItem(l, e.n);
    if (ex && ex.later){ ex.later = false; pushItem(l, ex); return changed(); }
    if (ex){
      l.items = l.items.filter(function(x){ return x !== ex; });
      var p = {}; p['items.' + ex.id] = DEL; push(l, p); logAct(l, 'del', [ex.n]);
      return changed();
    }
    var g = groupFor(l, e.g);
    var ni = {id: uid('i'), g: g.id, n: e.n, note: '', p: typeof e.p === 'number' ? e.p : null, d: false, o: Date.now(), a: '', q: 1};
    l.items.push(ni); pushItem(l, ni); logAct(l, 'add', [ni.n]);
    remember(l, {n: e.n, p: e.p, g: g.id});
    if (collapsed[l.id + '/' + g.id]){ delete collapsed[l.id + '/' + g.id]; lsSet(KEY + ':collapsed', JSON.stringify(collapsed)); }
    changed();
  }
  function tile(l, e, isNew){
    if (e.prod){
      var vs = variants(l, e.n), onP = l.items.filter(function(i){ return !i.d && !i.later && (i.n.toLowerCase() === e.n.toLowerCase() || vs.some(function(c){ return c.n.toLowerCase() === i.n.toLowerCase(); })); });
      return h('button', {type:'button', class:'tile' + (onP.length ? ' on' : ''), 'aria-label': e.n + ', ' + vs.length + ' Sorten', onclick: function(){ varPick = {pr: e.n}; render(); }},
        [h('span', {class:'tl', 'aria-hidden':'true', text: e.n.charAt(0).toUpperCase()}), h('span', {class:'tn', text: e.n}),
         h('span', {class:'ts', text: vs.length === 1 ? '1 Sorte' : vs.length + ' Sorten'})]);
    }
    var ex = isNew ? null : openItem(l, e.n), long = false, timer = null;
    var stop = function(){ clearTimeout(timer); };
    var holdOpen = function(){ long = true; detail = {n: e.n, g: e.g}; render(); };
    return h('button', {type:'button', class:'tile' + (ex ? ' on' : '') + (isNew ? ' new' : ''), 'aria-pressed': String(!!ex),
      'aria-label': (isNew ? 'Neu: ' : '') + e.n + (ex ? ', auf der Liste' : ''),
      onclick: function(){ if (long){ long = false; return; } if (isNew){ pickQ = ''; } togglePick(l, e); },
      oncontextmenu: function(ev){ ev.preventDefault(); stop(); if (!long) holdOpen(); },
      onpointerdown: function(){ long = false; stop(); timer = setTimeout(holdOpen, 550); },
      onpointerup: stop, onpointerleave: stop, onpointercancel: stop},
      [h('span', {class:'tl', 'aria-hidden':'true', text: isNew ? '+' : e.n.charAt(0).toUpperCase()}),
       h('span', {class:'tn', text: isNew ? 'Neu: ' + e.n : e.n}),
       ex && qty(ex) > 1 ? h('span', {class:'tq', text: qty(ex) + '×'}) : null]);
  }
  function pickerPage(l){
    var body = h('div', {class:'pickbody'});
    // Sort, filters and grouping per phone: s = c (often) / n (name) / t (last bought), f = '' / on / off, c = category ('~' = none), bc = by category
    var po = {s: 'c', f: '', c: '', bc: false}; try { var sv = JSON.parse(lsGet(KEY + ':pick') || '{}'); for (var x in sv) po[x] = sv[x]; } catch(e){}
    var setPo = function(k, v){ po[k] = v; lsSet(KEY + ':pick', JSON.stringify(po)); render(); };
    var cats = rem(l) ? catList(l) : [];
    var pill = function(label, k, opts){ return h('select', {class:'condsel', 'aria-label': label, onchange: function(e){ setPo(k, e.target.value); }},
      opts.map(function(o){ return h('option', {value: o[0], text: o[1], selected: String(po[k]) === o[0]}); })); };
    var opts = h('div', {class:'chips pickopts', role:'group', 'aria-label':'Sortieren und filtern'}, [
      pill('Sortieren', 's', [['c', '↕ Häufig gekauft'], ['n', '↕ Name A–Z'], ['t', '↕ Zuletzt gekauft']]),
      pill('Filter', 'f', [['', 'Alle'], ['on', 'Auf der Liste'], ['off', 'Nicht auf der Liste']]),
      cats.length ? pill('Kategorie', 'c', [['', 'Alle Kategorien']].concat(cats.map(function(c){ return [c, c]; }), [['~', 'Ohne Kategorie']])) : null,
      cats.length ? h('button', {class:'chip', type:'button', 'aria-pressed': String(!!po.bc), text:'Nach Kategorie', onclick: function(){ setPo('bc', !po.bc); }}) : null]);
    var fill = function(){
      body.textContent = '';
      var q = pickQ.trim().toLowerCase(), all = pickEntries(l);
      var ents = all.filter(function(e){ return (!q || e.n.toLowerCase().indexOf(q) >= 0) && (!po.f || (po.f === 'on') === e.on)
        && (!po.c || !cats.length || (po.c === '~' ? cats.indexOf(e.cat) < 0 : e.cat === po.c)); });
      ents.sort(function(a, b){ return po.s === 'n' ? a.n.localeCompare(b.n, 'de') : po.s === 't' ? (b.t || 0) - (a.t || 0) || a.n.localeCompare(b.n, 'de') : 0; });
      if (q && !all.some(function(e){ return e.n.toLowerCase() === q; }))
        body.appendChild(h('div', {class:'tiles'}, [tile(l, {n: pickQ.trim(), g: addGroup, p: null}, true)]));
      var ids = l.groups.map(function(g){ return g.id; }), grid = body.appendChild(h('div', {class:'groups'}));
      // sections: the list's groups, or the categories (largest first, like Zuhause)
      var secs = po.bc && cats.length ? cats.concat(['']).map(function(c){ return {t: c || 'Ohne Kategorie', es: ents.filter(function(e){ return c ? e.cat === c : cats.indexOf(e.cat) < 0; })}; })
          .sort(function(a, b){ return b.es.length - a.es.length; })
        : l.groups.map(function(g){ return {t: g.t, es: ents.filter(function(e){ return (ids.indexOf(e.g) >= 0 ? e.g : ids[0]) === g.id; })}; });
      secs.forEach(function(sc){
        if (!sc.es.length) return;
        grid.appendChild(h('section', {class:'pickgrp'}, [h('h2', null, [h('span', {text: sc.t}), h('span', {text: String(sc.es.length)})]),
          h('div', {class:'tiles'}, sc.es.map(function(e){ return tile(l, e); }))]));
      });
      if (all.length && !ents.length && !q) body.appendChild(h('p', {class:'pickhint', text:'Nichts passt zu diesem Filter.'}));
      if (!all.length && !q) body.appendChild(h('p', {class:'pickhint', text:'Noch keine Einträge – tippe oben einen Namen ein. Mit „Einträge merken“ (Bearbeiten → Liste) erscheinen hier alle bekannten Einträge.'}));
    };
    var search = h('input', {id:'pick-q', type:'search', placeholder:'Suchen oder neu …', 'aria-label':'Suchen oder neuen Eintrag', value: pickQ,
      autocomplete:'off', enterkeyhint:'done', oninput: function(e){ pickQ = e.target.value; fill(); },
      onkeydown: function(e){
        if (e.key !== 'Enter') return;
        e.preventDefault();
        var t = pickQ.trim(); if (!t) return;
        var hit = pickEntries(l).filter(function(x){ return x.n.toLowerCase() === t.toLowerCase(); })[0];
        pickQ = '';
        togglePick(l, hit || {n: t, g: addGroup, p: null});
        var s2 = $('pick-q'); if (s2) s2.focus();
      }});
    fill();
    var onList = l.items.filter(function(i){ return !i.d; }).length;
    return h('div', {class:'picker', role:'dialog', 'aria-label':'Eintrag wählen'}, [
      h('div', {class:'pickhead'}, [h('div', null, [h('h3', {text:'Eintrag wählen'}), h('small', {text: l.t + ' · ' + onList + ' auf der Liste'})]),
        h('button', {type:'button', class:'editbtn on', text:'✓ Fertig', onclick: closePicker})]),
      search,
      aiTools(),
      opts,
      h('p', {class:'pickhelp', text:'Tippen = auf die Liste / wieder runter · lange drücken = Anzahl, Person, Notiz'}),
      body]);
  }
  function detailSheet(l){
    var ex = openItem(l, detail.n), f = fields(l, ex, 'd', groupFor(l, detail.g).id);
    if (!ex) f.name.value = detail.n;
    f.quick = null;
    var close = function(){ detail = null; render(); };
    return h('div', null, [
      h('div', {class:'backdrop', onclick: close}),
      h('div', {class:'addsheet', role:'dialog', 'aria-label':'Eintrag bearbeiten'}, [
        h('form', {class:'add', onsubmit: function(e){
          e.preventDefault();
          var v = read(l, f); if (!v) return; fixRep(v);
          if (ex){ ex.n = v.n; ex.note = v.note; ex.p = v.p; ex.g = v.g; ex.a = v.a; ex.q = v.q; ex.due = v.due; ex.dueT = v.dueT; ex.zs = v.zs; ex.sel = v.sel; ex.rep = v.rep; ex.sub = mergeSubs(ex.sub, v.sub); ex.m = v.m; ex.u = v.u; ex.sh = v.sh; ex.wish = v.wish; ex.pri = v.pri; ex.rot = v.rot; pushItem(l, ex); remember(l, v, true); }
          else {
            var ni = {id: uid('i'), g: v.g, n: v.n, note: v.note, p: v.p, d: false, o: Date.now(), a: v.a, q: v.q, due: v.due, dueT: v.dueT, zs: v.zs, sel: v.sel, rep: v.rep, sub: mergeSubs([], v.sub), m: v.m, u: v.u, sh: v.sh, wish: v.wish, pri: v.pri, rot: v.rot};
            l.items.push(ni); pushItem(l, ni); logAct(l, 'add', [ni.n]); remember(l, v);
          }
          detail = null; changed();
        }}, [h('div', {class:'sheethead'}, [h('h3', {text: ex ? 'Auf der Liste' : 'Hinzufügen'}),
            h('button', {type:'button', class:'ghost', text:'Schließen', onclick: close})])]
          .concat(formBody(f, l), [h('div', {class:'row'}, [
            ex ? h('button', {type:'button', class:'ghost', text:'Von der Liste nehmen', onclick: function(){ detail = null; togglePick(l, {n: ex.n}); }})
               : h('button', {type:'button', class:'ghost', text:'Abbrechen', onclick: close}),
            h('button', {type:'submit', text: ex ? 'Übernehmen' : 'Hinzufügen'})])]))])]);
  }

  // Receipt scan: Gemini (Firebase AI Logic, free Gemini Developer API) reads the photo; App Check (reCAPTCHA
  // Enterprise) is mandatory for AI Logic, so the scan stays off until RECAPTCHA_KEY is set.
  // AI_KEY: the old key, which still has the Gemini API; new keys cannot get it without a service account.
  var AI_KEY = 'AIzaSyA4A8NVEzrqIBQN0WBfYNMKhcpb1_hc0_0';
  var RECAPTCHA_KEY = '6Le0jT4uAAAAACiO2JcEJy8L7Y4ixw72gW0oL6zp', AI_MODELS = ['gemini-4-hydrogen', 'gemini-3.8-flash', 'gemini-3.5-flash-lite'];
  var aiLoading = null, scan = null, billVals = {};
  // AI jobs: a busy AI window can go to the background; a chip at the top shows it, a tap reopens the result.
  // Busy background jobs are kept in localStorage, so after Android dropped the page they show up as "abgebrochen".
  var jobs = (parse(lsGet(KEY + ':jobs')) || []).map(function(j){ return {id: j.id, label: j.label, state: 'lost'}; }), jobSeq = Date.now();
  function newJob(l, label){ return {id: ++jobSeq, lid: l.id, label: label, state: 'busy', bg: false}; }
  function saveJobs(){ lsSet(KEY + ':jobs', JSON.stringify(jobs.filter(function(j){ return j.state === 'busy'; }).map(function(j){ return {id: j.id, label: j.label}; }))); }
  function toBackground(job){
    job.bg = true; jobs.push(job); saveJobs();
    try { if ('Notification' in window && Notification.permission === 'default') Notification.requestPermission(); } catch(e){}
  }
  // Result of a background job: open() rebuilds the window the user would have seen; a notification if the app is not in view.
  function jobDone(job, ok, open){
    job.state = ok ? 'done' : 'err'; job.open = open; saveJobs();
    if (document.hidden && 'Notification' in window && Notification.permission === 'granted' && navigator.serviceWorker)
      navigator.serviceWorker.ready.then(function(reg){
        return reg.showNotification('Nika-Liste', {body: job.label + (ok ? ' fertig – antippen zum Prüfen' : ' nicht gelesen'), tag: 'nika-ai-' + job.id, icon: 'nika-192.png', badge: 'nika-192.png'});
      }).catch(function(){});
    requestRender();
  }
  function openJob(job){
    if (job.state === 'busy'){ status = job.label + ' wird noch gelesen …'; return render(); }
    jobs = jobs.filter(function(j){ return j !== job; }); saveJobs();
    if (job.open){
      adding = null; prefill = null; aiAdd = null; billing = false; scan = null; billVals = {}; picker = false; showLists = false; mode = ''; status = '';
      if (job.lid && data.lists.some(function(x){ return x.id === job.lid; })){ data.current = job.lid; save(); }
      job.open();
    }
    render();
  }
  function jobChip(j){
    var t = j.state === 'busy' ? 'KI liest ' + j.label + ' …' : j.state === 'done' ? j.label + ' fertig' : j.state === 'lost' ? j.label + ' abgebrochen – nochmal versuchen' : j.label + ' nicht gelesen';
    return h('button', {type:'button', class:'jobchip ' + j.state, onclick: function(){ openJob(j); }}, [
      j.state === 'busy' ? h('span', {class:'spin', 'aria-hidden':'true'}) : h('span', {class:'jic', 'aria-hidden':'true', text: j.state === 'done' ? '✓' : '×'}),
      h('span', {text: t})]);
  }
  function bgBtn(onclick){ return h('button', {type:'button', class:'ghost', text:'Im Hintergrund weiterlaufen lassen', onclick: onclick}); }
  function aiBase(){
    if (!RECAPTCHA_KEY) return Promise.reject({message: 'KI noch nicht eingerichtet'});
    if (aiLoading) return aiLoading;
    aiLoading = initFirebase().then(function(){
      return Promise.all([import(FB_SDK + 'firebase-app.js'), import(FB_SDK + 'firebase-app-check.js'), import(FB_SDK + 'firebase-ai.js')]);
    }).then(function(m){
      var ai = m[2], app = m[0].getApps().some(function(a){ return a.name === 'ai'; }) ? m[0].getApp('ai')
        : m[0].initializeApp(Object.assign({}, FB_CONFIG, {apiKey: AI_KEY}), 'ai');
      m[1].initializeAppCheck(app, {provider: new m[1].ReCaptchaEnterpriseProvider(RECAPTCHA_KEY), isTokenAutoRefreshEnabled: true});
      return {ai: ai, S: ai.Schema, inst: ai.getAI(app, {backend: new ai.GoogleAIBackend()})};
    });
    aiLoading.catch(function(){ aiLoading = null; });
    return aiLoading;
  }
  function aiErr(e){
    var m = String(e && e.message || ''), st = /\[(\d{3})/.exec(m) || /\b(4\d\d|5\d\d)\b/.exec(m);
    var code = st ? +st[1] : 0;
    if (code === 429) return 'Tageslimit der KI erreicht – meist ab 9 Uhr wieder frei';
    if (code === 503 || code === 500 || code === 504 || isBusy(e)) return 'KI gerade überlastet – gleich nochmal';
    if (code === 403) return 'KI gerade nicht erreichbar – App neu öffnen und nochmal versuchen';
    if (code === 400) return 'Die KI konnte das nicht lesen – anders formulieren oder ein anderes Foto nehmen';
    try { console.warn(e); } catch(x){}
    return navigator.onLine ? 'Die KI hat gerade nicht geantwortet – später nochmal versuchen' : 'Keine Verbindung – die KI braucht Internet';
  }
  // One retry for passing overloads (429 / 5xx / network).
  // One retry for passing overloads (5xx / network); 429 is handled by switching the model instead.
  function aiRetry(fn){
    return fn().catch(function(e){
      var m = String(e && e.message || '');
      if (/429/.test(m) || !/fetch-error|5\d\d|network/i.test((e && e.code || '') + ' ' + m)) throw e;
      return new Promise(function(res){ setTimeout(res, 2500); }).then(fn);
    });
  }
  var aiCoolUntil = 0, modelIx = 0;
  function aiCount(field, model){
    var u = parse(lsGet(KEY + ':aiuse')) || {}, t = today(), d = u[t] = u[t] || {ok: 0, quota: 0, err: 0, m: {}};
    d[field]++; if (model) d.m[model] = (d.m[model] || 0) + 1;
    Object.keys(u).sort().slice(0, -14).forEach(function(k){ delete u[k]; });
    lsSet(KEY + ':aiuse', JSON.stringify(u));
  }
  function aiUsageBox(){
    if (!RECAPTCHA_KEY) return null;
    var u = parse(lsGet(KEY + ':aiuse')) || {}, d = u[today()] || {ok: 0, quota: 0, err: 0, m: {}}, week = 0, now = new Date();
    Object.keys(u).forEach(function(k){ if ((now - new Date(k + 'T12:00:00')) / 86400000 < 7) week += u[k].ok; });
    var alt = Object.keys(d.m).reduce(function(a, n){ return a + (n === AI_MODELS[0] ? 0 : d.m[n]); }, 0);
    return h('div', {class:'rememberbox'}, [h('h3', {text:'KI-Nutzung (dieses Gerät)'}),
      h('p', {class:'hint', text:'Heute: ' + d.ok + (d.ok === 1 ? ' Anfrage' : ' Anfragen') + ' beantwortet' +
        (d.quota ? ' · ' + d.quota + '× Limit erreicht' : '') + (d.err ? ' · ' + d.err + ' Fehler' : '') + ' · letzte 7 Tage: ' + week}),
      alt ? h('p', {class:'hint', text:'Davon ' + alt + '× mit der Ersatz-KI, weil die Haupt-KI überlastet oder am Limit war.'}) : null,
      Date.now() < aiCoolUntil ? h('p', {class:'hint', text:'KI-Limit für heute erreicht – automatisches Einsortieren pausiert.'}) : null,
      h('p', {class:'hint', text:'Gezählt wird nur auf diesem Gerät.'})]);
  }
  function is429(e){ return /429/.test(String(e && e.message || '')); }
  // Free requests are dropped first when Google is busy (503 / 504 / DEADLINE_EXCEEDED).
  function isBusy(e){ return /\b50[34]\b|DEADLINE_EXCEEDED|deadline exceeded|UNAVAILABLE|overloaded/i.test(String(e && e.message || '')); }
  // A model-like object whose generateContent walks through AI_MODELS on 429 (each free model has its own quota)
  // and on "busy"; only a quota switch sticks for the next requests.
  function aiChain(make){
    return aiBase().then(function(b){
      return {generateContent: function(parts){
        var tryAt = function(ix, busyHop){
          return make(b, AI_MODELS[ix]).generateContent(parts).then(function(r){ if (!busyHop) modelIx = ix; aiCount('ok', AI_MODELS[ix]); return r; }, function(e){
            aiCount(is429(e) ? 'quota' : 'err');
            if (is429(e) && ix + 1 < AI_MODELS.length) return tryAt(ix + 1, busyHop);
            if (isBusy(e) && ix + 1 < AI_MODELS.length) return tryAt(ix + 1, true);
            if (is429(e)) aiCoolUntil = Date.now() + 15 * 60 * 1000;
            throw e;
          });
        };
        return tryAt(modelIx);
      }};
    });
  }
  function aiModel(schema){
    return aiChain(function(b, name){ return b.ai.getGenerativeModel(b.inst, {model: name, generationConfig: {responseMimeType: 'application/json', responseSchema: schema(b.S)}}); });
  }
  function initAI(){
    return aiModel(function(S){ return S.object({properties: {
      items: S.array({items: S.object({properties: {name: S.string(), text: S.string(), qty: S.number(), unitPrice: S.number(), lineTotal: S.number(), match: S.string(), amount: S.number(), unit: S.string()}, optionalProperties: ['text', 'lineTotal', 'match', 'amount', 'unit']})}),
      discounts: S.array({items: S.object({properties: {name: S.string(), amount: S.number()}})}),
      total: S.number(), shop: S.string()}, optionalProperties: ['discounts', 'total', 'shop']}); });
  }

  // "Mit KI hinzufügen": recipe or list as text, photo or dictation -> preview with ticks -> entries.
  var aiAdd = null, aiText = '';
  var SR = window.SpeechRecognition || window.webkitSpeechRecognition;
  function dictate(onText){
    if (!SR) return;
    var r = new SR();
    r.lang = 'de-AT'; r.interimResults = false; r.maxAlternatives = 1;
    aiAdd = aiAdd || {}; aiAdd.listening = true; aiAdd.err = ''; render();
    r.onresult = function(e){ aiAdd.listening = false; onText(e.results[0][0].transcript); };
    r.onerror = function(e){ aiAdd.listening = false; aiAdd.err = e.error === 'not-allowed' ? 'Mikrofon nicht erlaubt – in den App-Einstellungen freigeben.' : 'Nichts verstanden (' + e.error + ').'; render(); };
    r.onend = function(){ if (aiAdd && aiAdd.listening){ aiAdd.listening = false; render(); } };
    try { r.start(); } catch(err){ aiAdd.listening = false; render(); }
  }
  function aiFromUrl(l, url){
    aiAdd = {busy: true}; render();
    aiChain(function(b, name){ return b.ai.getGenerativeModel(b.inst, {model: name, tools: [{urlContext: {}}]}); }).then(function(m){
      return m.generateContent('Lies die Seite ' + url + ' und gib nur die Zutaten bzw. die Artikel als einfache Liste zurück, ' +
        'eine Zeile pro Artikel mit Menge (z. B. „500 g Mehl“). Ohne Einleitung, ohne Zubereitung.');
    }).then(function(res){
      var t = (res.response.text() || '').trim();
      if (!t) throw {message: 'Seite nicht lesbar'};
      aiText = t; aiRead(l, null);
    }).catch(function(e){
      aiAdd = {err: 'Link nicht gelesen (' + aiErr(e) + ') – den Rezepttext kopieren und hier einfügen.'}; aiText = url; render();
    });
  }
  // Launches from outside: share target (?title&text&url) and app shortcuts (?do=add|dictate|scan).
  function handleLaunch(){
    var q = new URLSearchParams(location.search), d = q.get('do'), shared = q.has('text') || q.has('url') || q.has('title');
    if (!shared && !d) return;
    try { history.replaceState(null, '', location.pathname); } catch(e){}
    var l = cur(), k = kind(l);
    if (shared){
      var text = [q.get('title'), q.get('text')].filter(Boolean).join('\n').trim(), url = q.get('url') || (/^https?:\/\/\S+$/.test(text) ? text : '');
      if (!url){ var m = /https?:\/\/\S+/.exec(text || ''); if (m && text.replace(m[0], '').trim().length < 40) url = m[0]; }
      if (!RECAPTCHA_KEY){ adding = ''; status = 'Geteilt: ' + (text || url); return render(); }
      aiAdd = {}; aiText = text || url;
      if (url && (!text || text === url || text.length < 120)) return aiFromUrl(l, url);
      return aiRead(l, null);
    }
    if (d === 'add'){ if (k.tiles) openPicker(); else openAdd(''); }
    else if (d === 'dictate') openAiAdd(!!SR);
    else if (d === 'scan'){
      if (!k.bill){ var sl = data.lists.filter(function(x){ return kind(x).bill; })[0]; if (sl){ data.current = sl.id; save(); } }
      billing = true; scan = null; billVals = {}; render();
    }
  }
  function openAiAdd(dictateNow){
    adding = null; aiAdd = {}; aiText = ''; status = ''; render();
    if (dictateNow) dictate(function(t){ aiText = t; aiRead(cur(), null); });
  }
  // A receipt read via "Foto erkennen" or "Foto / PDF" goes to "Abrechnen", so ticked items get their price instead of new entries.
  function toBill(l, file, job){
    if (!(job && job.bg)){ aiAdd = null; aiText = ''; adding = null; picker = false; billing = true; }
    scanReceipt(l, file, l.groups[0] && l.groups[0].id, false, job);
  }
  // Simple lists without AI: "2 l Milch, Brot und 500 g Mehl", one entry per line, or dictated ("zwei Liter Milch Brot").
  // Returns null when the text looks like more (recipe, long sentences): then the AI reads it.
  var NUMS = {ein: 1, eine: 1, einen: 1, einem: 1, zwei: 2, drei: 3, vier: 4, 'fünf': 5, sechs: 6, sieben: 7, acht: 8, neun: 9, zehn: 10, elf: 11, 'zwölf': 12,
    zwanzig: 20, halb: 0.5, halbe: 0.5, halben: 0.5, halbes: 0.5, einhalb: 0.5, eineinhalb: 1.5, anderthalb: 1.5};
  var UNIT_WORDS = {g: 'g', gr: 'g', gramm: 'g', kg: 'kg', kilo: 'kg', kilogramm: 'kg', ml: 'ml', milliliter: 'ml', l: 'l', liter: 'l', stk: 'Stk.', 'stück': 'Stk.'};
  var PACKS = /^(pkg|packung|packungen|pack|packerl|dose|dosen|flasche|flaschen|becher|glas|gläser|netz|kiste|kisten|sack|tray|beutel|tüte|tüten|sackerl)$/;
  function parseList(l, text){
    if (text.length > 800 || /zubereitung|portion|rezept|backofen|vorheizen|minuten|°c|\bgrad\b|https?:\/\/|www\./i.test(text)) return null;
    var cat = l.catalog || {}, known = function(w){ return !!cat[catKey(w)] || !!kwOf(w); };
    var parts = text.replace(/(\d),(\d)/g, '$1.$2').replace(/\(([^)]*)\)/g, ' ($1)').split(/\n|[,;]|\s+(?:und|sowie|plus)\s+/i), out = [];
    for (var pi = 0; pi < parts.length; pi++){
      var s = parts[pi].replace(/^\s*(?:[-*•–]|\d+[.)])\s+/, '').trim(), note = '';
      s = s.replace(/^(?:wir |ich )?(?:brauche[n]?|kaufe[n]?|hole[n]?|besorge[n]?)\b/i, '').replace(/^(?:\s*(?:noch|bitte|auch)\b)+/i, '')
        .replace(/\s+(?:kaufen|holen|besorgen|mitnehmen)\s*$/i, '').replace(/[.!?]+$/, '').trim();
      s = s.replace(/\(([^)]*)\)/, function(m, x){ note = x.trim(); return ''; }).trim();
      if (!s) continue;
      var w = s.split(/\s+/);
      if (w.length > 5) return null;
      // amount in front ("2 l", "500g", "zwei Liter", "2x"), or behind ("Mehl 500 g", "Milch x2")
      var m = null, u = '', q = 1, num = function(x){ x = x.toLowerCase(); if (NUMS[x] !== undefined) return NUMS[x]; x = x.replace(',', '.').replace('½', '.5');
        if (/^\d+\/\d+$/.test(x)){ var f = x.split('/'); return f[0] / f[1]; } return /^\d*\.?\d+$/.test(x) ? parseFloat(x) : null; };
      var glued = function(x){ var r = /^(\d+(?:[.,]\d+)?)(g|gr|kg|ml|l|x)$/i.exec(x); return r ? [r[1], r[2].toLowerCase()] : null; };
      var front = function(){
        var gl = glued(w[0]), n = gl ? num(gl[0]) : num(w[0]), un = gl ? gl[1] : null, used = 1;
        if (n === null || w.length < 2) return 0;
        var nx = w[1].toLowerCase().replace(/\.$/, '');
        if (!un && (UNIT_WORDS[nx] || PACKS.test(nx) || nx === 'x')){ un = nx; used = 2; }
        if (un === 'x' || (un && PACKS.test(un))) q = Math.max(1, Math.round(n));
        else if (un){ m = n; u = UNIT_WORDS[un]; }
        else if (!(n === 1 && /^ein/i.test(w[0]))){ m = n; u = 'Stk.'; }
        return used;
      };
      var used = front();
      if (used) w = w.slice(used);
      else if (w.length > 1){
        // behind: "Mehl 500 g" / "Milch 2 l" / "Milch x2" / "Milch 2x"
        var last = w[w.length - 1].toLowerCase().replace(/\.$/, ''), prev = w[w.length - 2], gl2 = glued(last), xr = /^x(\d+)$/.exec(last);
        if (xr){ q = +xr[1]; w = w.slice(0, -1); }
        else if (gl2 && num(gl2[0]) !== null){ if (gl2[1] === 'x') q = Math.max(1, Math.round(num(gl2[0]))); else { m = num(gl2[0]); u = UNIT_WORDS[gl2[1]]; } w = w.slice(0, -1); }
        else if (UNIT_WORDS[last] && num(prev) !== null && w.length > 2){ m = num(prev); u = UNIT_WORDS[last]; w = w.slice(0, -2); }
        else if (num(last) !== null){ m = num(last); u = 'Stk.'; w = w.slice(0, -1); }
      }
      if (!w.length) continue;
      // dictated without commas: "Milch Brot Butter" = three articles when each word alone is known and the whole is not
      var group = [w.join(' ')];
      if (w.length > 1 && !cat[catKey(w.join(' '))] && w.every(known)) group = w;
      group.forEach(function(nm, gi){
        var single = cat[catKey(nm)] || Object.keys(cat).map(function(k){ return cat[k]; }).filter(function(c){ return c.n.indexOf(' ') < 0 && nm.indexOf(' ') < 0 && stem(c.n.toLowerCase()) === stem(nm.toLowerCase()); })[0];
        var n = single ? single.n : nm.charAt(0).toUpperCase() + nm.slice(1);
        var gr = single && l.groups.filter(function(x){ return x.id === single.g; })[0];
        out.push({n: n.slice(0, 120), q: gi ? 1 : q, m: gi ? null : m, u: gi ? '' : u || '', note: gi ? '' : note.slice(0, 160), g: gr ? gr.id : ''});
      });
    }
    return out.length ? out : null;
  }
  // ai: true = skip the local reading ("Doch mit KI lesen").
  function aiRead(l, file, job, ai){
    var text = job && job.bg ? '' : aiText.trim();
    if (!text && !file) return;
    var k = kind(l), cat = l.catalog || {};
    var loc = !file && !ai && !(job && job.bg) ? parseList(l, text) : null;
    if (loc){ aiAdd = {title: '', own: false, por0: null, por: null, file: null, local: true, items: withHome(l, loc, false)}; render(); return; }
    if (!RECAPTCHA_KEY){ aiAdd = {err: 'Nicht erkannt – bitte als Liste schreiben, z. B. „2 l Milch, Brot, 500 g Mehl“.'}; render(); return; }
    job = job || newJob(l, file ? 'Foto' : 'Rezept / Liste');
    if (!job.bg){ aiAdd = {busy: true, job: job}; render(); }
    var prompt = (file && k.bill ? 'Ist es ein Kassenbon oder eine Rechnung über einen erledigten Einkauf, setze nur isReceipt = true und items leer. ' : '') +
      'Mache aus ' + (file ? 'dem Bild' : 'dem Text') + ' Einträge für die Liste „' + l.t + '“ (' + k.t + '). ' +
      'Ist es ein Rezept, liste die Zutaten als Einkaufsartikel (gleiche Zutaten zusammenfassen; Grundzutaten wie Salz, Pfeffer, Wasser und Öl weglassen) und setze title = Name des Rezepts und servings = Anzahl Portionen, für die die Mengen gelten (bei einer Auswahl die gewählte). ' +
      'Zutaten, die im Rezept mehrmals vorkommen, zusammenzählen. Pro Eintrag: name = kurzer Artikelname ohne Mengenangabe, ' +
      'amount + unit = benötigte Menge (unit genau eine von: Stk., g, kg, ml, l, Pkg.; z. B. 3 Eier = amount 3, unit Stk.; 500 g Mehl = amount 500, unit g), ' +
      'qty = Anzahl Packungen zum Kaufen, nur wenn ausdrücklich genannt, sonst 1, note = sonstiger kurzer Hinweis oder leer, ' +
      'group = die passendste dieser Gruppen oder leer: ' + JSON.stringify(l.groups.map(function(g){ return g.t; })) + '. ' +
      'Bekannte Einträge, deren Schreibweise du übernimmst: ' + JSON.stringify(Object.keys(cat).map(function(c){ return cat[c].n; }).slice(0, 150)) + '.' +
      (text ? ' Text: ' + text : '');
    var model = aiModel(function(S){ return S.object({optionalProperties: ['isReceipt', 'title', 'servings'], properties: {isReceipt: S.boolean(), title: S.string(), servings: S.number(), items: S.array({items: S.object({properties: {
      name: S.string(), qty: S.number(), amount: S.number(), unit: S.string(), note: S.string(), group: S.string()}, optionalProperties: ['amount', 'unit', 'note', 'group']})})}}); });
    Promise.all([model, file ? (/pdf/.test(file.type) ? file : scanImage(file)) : null]).then(function(r){
      var parts = [{text: prompt}];
      if (!r[1]) return r[0].generateContent(parts);
      return blobToB64(r[1]).then(function(b64){ parts.push({inlineData: {mimeType: r[1].type || 'image/jpeg', data: b64}}); return r[0].generateContent(parts); });
    }).then(function(res){
      var out = JSON.parse(res.response.text()), items = (out.items || []).filter(function(x){ return x && x.name; });
      if (out.isReceipt && file && k.bill) return toBill(l, file, job);
      if (!items.length) throw {message: 'nichts erkannt'};
      var title = String(out.title || '').trim().slice(0, 60);
      var por0 = out.servings >= 1 ? Math.round(out.servings) : title ? 2 : null;
      var res2 = {title: title, own: !!title, por0: por0, por: por0, file: file && /^image\//.test(file.type || '') ? file : null, items: withHome(l, items.map(function(x){
        var g = l.groups.filter(function(gr){ return x.group && gr.t.toLowerCase() === String(x.group).toLowerCase(); })[0];
        return {n: String(x.name).slice(0, 120), q: x.qty >= 1 ? Math.round(x.qty) : 1, m: x.amount > 0 ? Math.round(x.amount * 100) / 100 : null, u: x.amount > 0 ? normUnit(x.unit) : '',
          note: String(x.note || '').slice(0, 160), g: g ? g.id : ''};
      }), !!title)};
      if (job.bg) return jobDone(job, true, function(){ aiAdd = res2; });
      if (!aiAdd || aiAdd.job !== job) return;   // window closed meanwhile
      aiAdd = res2; render();
    }).catch(function(e){
      var er = {err: 'Nicht gelesen (' + aiErr(e) + ').'};
      if (job.bg) return jobDone(job, false, function(){ aiAdd = er; });
      if (!aiAdd || aiAdd.job !== job) return;
      aiAdd = er; render();
    });
  }
  // What is at home for an ingredient: the remembered article itself or the variants of a product with that name.
  // Loose match for ingredients: singular/plural ("Zwiebeln" = "Zwiebel"), a counting word ("Knoblauchzehe" = "Knoblauch"),
  // one word of several ("Rote Zwiebel" = "Zwiebel"), extras after a comma ("Zitrone, gewachst").
  var PARTS = ['zeh', 'knoll', 'stang', 'bund', 'blatt', 'blätt', 'scheib', 'würfel', 'zweig', 'stück'];
  function stem(w){ return w.length > 4 ? w.replace(/(en|n|e|s)$/, '') : w; }
  function sameThing(a, b){
    var wa = String(a).split(/[,(]/)[0].toLowerCase().replace(/[^a-zäöüß]+/g, ' ').trim().split(' '), wb = String(b).split(/[,(]/)[0].toLowerCase().replace(/[^a-zäöüß]+/g, ' ').trim().split(' ');
    var eq = function(x, y){
      if (!x || !y) return false; if (x === y || x + 'er' === y || y + 'er' === x) return true;
      var lg = x.length > y.length ? x : y, sh = lg === x ? y : x;
      // German compounds name the thing at the end: an "Ofenkartoffel" is a "Kartoffel"
      return sh.length >= 4 && lg.indexOf(sh) === 0 && PARTS.indexOf(stem(lg.slice(sh.length))) >= 0 || sh.length >= 5 && lg.slice(-sh.length) === sh;
    };
    if (eq(stem(wa.join('')), stem(wb.join('')))) return true;
    // one word against several: any of them ("Petersilie glatt", "Rote Zwiebel")
    var one = wa.length === 1 ? wa : wb.length === 1 ? wb : null, many = one === wa ? wb : wa;
    return !!one && many.length > 1 && many.some(function(w){ return eq(stem(w), stem(one[0])); });
  }
  // need = {m, u, q} of the entry: compared with pieces × size at home (g/kg and ml/l converted); enough null = cannot tell.
  var BASE = {g: ['g', 1], kg: ['g', 1000], ml: ['ml', 1], l: ['ml', 1000], 'Stk.': ['stk', 1], '': ['stk', 1], 'Pkg.': ['pkg', 1]};
  function homeInfo(l, n, need){
    if (!rem(l)) return null;
    var cat = l.catalog || {}, vs = Object.keys(cat).map(function(k){ return cat[k]; }).filter(function(v){ return sameThing(v.n, n) || v.pr && sameThing(v.pr, n); });
    if (!vs.length) return null;
    var da = vs.filter(knownHome);
    if (!da.length) return vs.some(function(v){ return v.st === 'out'; }) ? {have: false, txt: 'zuhause leer'} : null;
    var enough = null;
    if (da.every(function(v){ return v.st === 'low'; })) enough = false;
    else if (need){
      var nb = need.m > 0 ? BASE[need.u || ''] : BASE[''], amt = need.m > 0 ? need.m * nb[1] : need.q || 1, tot = 0, sure = true;
      da.forEach(function(v){
        var k = homeCnt(v), z = homeSize(v), zb = z && BASE[z.u || ''];
        if (k === null) sure = false;
        else if (nb[0] === 'stk' || nb[0] === 'pkg') tot += k;
        else if (zb && zb[0] === nb[0]) tot += k * z.m * zb[1];
        else sure = false;
      });
      enough = tot >= amt - 1e-9 ? true : sure ? false : null;
    }
    // three or more sorts at home: only the sum, not every sort
    if (da.length > 2){
      var cnt = da.map(homeCnt).filter(function(x){ return x !== null; }), sum = cnt.reduce(function(s, x){ return s + x; }, 0);
      return {have: true, enough: enough, txt: 'zuhause: ' + (cnt.length ? String(Math.round(sum * 100) / 100).replace('.', ',') + (cnt.length < da.length ? '+' : '') + ' Stk. in ' : '') +
        da.length + ' Sorten' + (enough === false && need ? ' – zu wenig' : '')};
    }
    return {have: true, enough: enough, txt: 'zuhause: ' + da.map(function(v){
      var k = homeCnt(v), z = homeSize(v);
      return (vs.length > 1 || v.n.toLowerCase() !== n.trim().toLowerCase() ? v.n + ' ' : '') + (k !== null ? String(Math.round(k * 100) / 100).replace('.', ',') + ' Stk.' + (z ? ' à ' + sizeText(z) : '') : v.st === 'low' ? 'wenig' : 'da');
    }).join(', ') + (enough === false && need && da.some(function(v){ return v.st !== 'low'; }) ? ' – zu wenig' : '')};
  }
  // yellow = there (enough or cannot tell), green = there but too little, grey = empty
  function hiNote(hi){ return hi ? h('small', {class:'bscan ' + homeCls(hi), text: hi.txt}) : null; }
  function homeCls(hi){ return 'home-' + (!hi.have ? 'out' : hi.enough === false ? 'low' : 'ok'); }
  function withHome(l, items, recipe){
    return items.map(function(x){ var hi = homeInfo(l, x.n, x); x.on = !(recipe && hi && hi.have && hi.enough !== false); return x; });
  }
  // Saved recipes: l.recipes.<id> = {t, items: [{n, q, m, u, note, g}]}, shared with the list.
  // Portions: amounts are kept for the recipe's own portions (m0) and scaled for the chosen ones; pieces are rounded up.
  function scaleAmt(m, u, f){
    if (!(m > 0)) return m; var v = m * f;
    return u === 'Stk.' || u === 'Pkg.' ? Math.ceil(v - 0.001) : v < 10 ? Math.round(v * 10) / 10 : Math.round(v);
  }
  function applyPor(a){
    var f = a.por0 > 0 && a.por > 0 ? a.por / a.por0 : 1;
    a.items.forEach(function(x){ if (x.m0 === undefined) x.m0 = x.m; x.m = x.m0 > 0 ? scaleAmt(x.m0, x.u, f) : x.m; });
  }
  function porRow(a, onChange, base){
    var setP = function(v){ a.por = Math.max(1, Math.min(99, v)); onChange(); };
    return h('div', {class:'porrow'}, [h('b', {text:'Portionen'}),
      h('div', {class:'stepper'}, [h('button', {type:'button', text:'−', 'aria-label':'weniger Portionen', onclick: function(){ setP(a.por - 1); }}),
        h('input', {class:'hmin', type:'number', inputmode:'numeric', min:'1', step:'1', value: String(a.por), 'aria-label':'Portionen', onchange: function(e){ setP(parseInt(e.target.value, 10) || 1); }}),
        h('button', {type:'button', text:'+', 'aria-label':'mehr Portionen', onclick: function(){ setP(a.por + 1); }})]),
      base ? h('label', {class:'porbase'}, [document.createTextNode('Rezept für '), h('input', {class:'hmin', type:'number', inputmode:'numeric', min:'1', step:'1', value: String(a.por0),
        'aria-label':'Rezept ist für so viele Portionen', onchange: function(e){ a.por0 = Math.max(1, parseInt(e.target.value, 10) || 1); onChange(); }})])
        : h('small', {class:'porbase', text:'Rezept für ' + a.por0})]);
  }
  function saveRecipe(l, t, items, por){
    var id = uid('r'), rc = {t: t, por: por || null, ph: [], items: items.map(function(x){ var m = x.m0 !== undefined ? x.m0 : x.m; return {n: x.n, q: x.q || 1, m: m || null, u: x.u || '', note: x.note || '', g: x.g || ''}; })};
    l.recipes = l.recipes || {}; l.recipes[id] = rc;
    var p = {}; p['recipes.' + id] = rc; push(l, p);
    return id;
  }
  function openRecipe(l, id, por){
    var rc = (l.recipes || {})[id]; if (!rc) return;
    aiAdd = {rid: id, title: rc.t, own: true, por0: rc.por || 2, por: por || rc.por || 2, items: withHome(l, rc.items.map(function(x){ return {n: x.n, q: x.q || 1, m: x.m, u: x.u || '', note: x.note || '', g: x.g || ''}; }), true)};
    applyPor(aiAdd);
    render();
  }
  function recAddPhoto(l, id, f){
    var rc = (l.recipes || {})[id]; if (!f || !rc) return;
    status = 'Foto wird gespeichert …'; render();
    prepare(f).then(function(blob){
      if (blob.size > MAX_FILE) throw {code: 'größer als 5 MB'};
      var a = {id: randomId(24), kind: 'file', name: 'Foto ' + rc.t, type: blob.type || 'image/jpeg', size: blob.size};
      return idbPut(a.id, blob).then(function(){ return l.shared ? uploadFile(a) : null; }).then(function(){
        rc.ph = (rc.ph || []).concat([a]); var p = {}; p['recipes.' + id + '.ph'] = rc.ph; push(l, p); changed('Foto gespeichert');
      });
    }).catch(function(err){ status = 'Foto nicht gespeichert (' + aiErr(err) + ').'; render(); });
  }
  // What is missing for a recipe at its own portions: miss = at home empty or not enough, free = not tracked in Zuhause (salt, water).
  function recNeed(l, rc){
    var miss = [], free = 0;
    rc.items.forEach(function(x){ var hi = homeInfo(l, x.n, x); if (!hi) free++; else if (!hi.have || hi.enough === false) miss.push(x.n); });
    return {miss: miss, free: free};
  }
  // Tab "Rezepte": tiles with the first photo; a tap opens the recipe (photos for the preparation, ingredients with stock).
  // "Was kann ich kochen?" (per phone): tiles sorted by what is missing, plus the Fertiggerichte at home.
  function recipeView(l){
    var rs = l.recipes || {}, ids = Object.keys(rs).sort(function(a, b){ return rs[a].t.localeCompare(rs[b].t, 'de'); });
    var can = lsGet(KEY + ':reccan') === '1', need = {}, cat = l.catalog || {};
    if (can){
      ids.forEach(function(id){ need[id] = recNeed(l, rs[id]); });
      ids.sort(function(a, b){ return need[a].miss.length - need[b].miss.length || need[a].free - need[b].free || rs[a].t.localeCompare(rs[b].t, 'de'); });
    }
    var meals = can ? Object.keys(cat).filter(function(k){ return cat[k].meal && knownHome(cat[k]); }).map(function(k){ return cat[k].n; }).sort(function(a, b){ return a.localeCompare(b, 'de'); }) : [];
    var chips = h('div', {class:'chips homechips', role:'group', 'aria-label':'Ansicht'}, [['0', 'Alle A–Z'], ['1', 'Was kann ich kochen?']].map(function(o){
      return h('button', {class:'chip', type:'button', 'aria-pressed': String((can ? '1' : '0') === o[0]), text: o[1], onclick: function(){ lsSet(KEY + ':reccan', o[0]); render(); }});
    }));
    return [h('button', {type:'button', class:'ghost catai', text:'+ Rezept', onclick: function(){ recEdit = {t: '', por: 2, items: [{n: '', m: null, u: '', q: 1}]}; render(); }}),
      ids.length ? chips : null,
      meals.length ? h('p', {class:'hint recmeals', text:'Fertiggerichte zuhause: ' + meals.join(', ')}) : null,
      ids.length ? h('div', {class:'rectiles'}, ids.map(function(id){
        var rc = rs[id], ph = (rc.ph || [])[0], nd = need[id];
        var info = !nd ? rc.items.length + ' Zutaten' : !nd.miss.length ? 'alles da' : nd.miss.length <= 3 ? 'fehlt nur: ' + nd.miss.join(', ') : 'fehlen ' + nd.miss.length + ' von ' + rc.items.length;
        return h('button', {type:'button', class:'rectile' + (nd && !nd.miss.length ? ' cando' : ''), onclick: function(){ recOpen = id; render(); }}, [
          ph ? recImg(ph) : h('span', {class:'recph', 'aria-hidden':'true', text: rc.t.charAt(0).toUpperCase()}),
          h('b', {text: rc.t}), h('small', {class: nd && nd.miss.length ? 'recmiss' : nd ? 'recok' : null, text: info})]);
      })) : h('p', {class:'hint', text:'Noch keine Rezepte. Lege eines an oder scanne ein Rezept über „Rezept / Liste (KI)“ und speichere es.'})];
  }
  // Tab "Wochenplan": l.plan.d<yyyymmdd> = [{r: recipe id, por} or {a: catalog key, por = pieces}], shared with the list; one shopping list for the shown week.
  // Articles marked "Fertiggericht" (catalog.<key>.meal) are planned directly, without a recipe.
  function dayKey(d){ return 'd' + d.getFullYear() + String(d.getMonth() + 1).padStart(2, '0') + String(d.getDate()).padStart(2, '0'); }
  function weekDays(off){
    var t = new Date(), mo = new Date(t.getFullYear(), t.getMonth(), t.getDate() - (t.getDay() + 6) % 7 + off * 7);
    return [0, 1, 2, 3, 4, 5, 6].map(function(i){ return new Date(mo.getFullYear(), mo.getMonth(), mo.getDate() + i); });
  }
  function kw(d){ var t = new Date(d.getFullYear(), d.getMonth(), d.getDate() + 3 - (d.getDay() + 6) % 7), y = new Date(t.getFullYear(), 0, 4); return 1 + Math.round(((t - y) / 864e5 - 3 + (y.getDay() + 6) % 7) / 7); }
  function setPlan(l, k, arr){
    l.plan = l.plan || {}; var p = {};
    if (arr.length){ l.plan[k] = arr; p['plan.' + k] = arr; } else { delete l.plan[k]; p['plan.' + k] = DEL; }
    push(l, p); changed();
  }
  // Same name and unit add up (g/kg and ml/l in the smaller unit); without an amount ("Salz") it is listed once.
  function weekItems(l, days){
    var rs = l.recipes || {}, cat = l.catalog || {}, out = [], ix = {};
    days.forEach(function(d){ ((l.plan || {})[dayKey(d)] || []).forEach(function(e){
      var ac = e.a && cat[e.a], rc = ac ? {t: ac.n, por: 1, items: [{n: ac.n, m: 1, u: 'Stk.', g: ac.g}]} : rs[e.r]; if (!rc) return;
      var f = (e.por || rc.por || 2) / (rc.por || 2);
      rc.items.forEach(function(x){
        var m = scaleAmt(x.m, x.u, f), b = m > 0 ? BASE[x.u || ''] || BASE[''] : null, key = x.n.trim().toLowerCase() + '|' + (b ? b[0] : '-');
        var o = ix[key];
        if (!o){ o = ix[key] = {n: x.n.trim(), q: 0, m: null, u: b ? (b[0] === 'g' ? 'g' : b[0] === 'ml' ? 'ml' : x.u) : '', note: '', g: x.g || '', from: []}; out.push(o); }
        if (b) o.m = Math.round(((o.m || 0) + m * (b[0] === 'g' || b[0] === 'ml' ? b[1] : 1)) * 10) / 10; else o.q = Math.max(o.q, x.q || 1);
        if (!ac && o.from.indexOf(rc.t) < 0) o.from.push(rc.t);
      });
    }); });
    return out.map(function(o){
      if (o.m >= 1000 && (o.u === 'g' || o.u === 'ml')){ o.m = Math.round(o.m / 100) / 10; o.u = o.u === 'g' ? 'kg' : 'l'; }
      o.q = o.q || 1; o.note = o.from.join(', '); delete o.from; return o;
    });
  }
  // Holidays computed on the phone (no service): l = country, s = German state. open = shops mostly open, short = shops close early.
  var HOL_C = {AT: 'Österreich', DE: 'Deutschland', CH: 'Schweiz', '': 'Keine Feiertage'};
  var DE_STATES = {BW: 'Baden-Württemberg', BY: 'Bayern', BE: 'Berlin', BB: 'Brandenburg', HB: 'Bremen', HH: 'Hamburg', HE: 'Hessen', MV: 'Mecklenburg-Vorpommern',
    NI: 'Niedersachsen', NW: 'Nordrhein-Westfalen', RP: 'Rheinland-Pfalz', SL: 'Saarland', SN: 'Sachsen', ST: 'Sachsen-Anhalt', SH: 'Schleswig-Holstein', TH: 'Thüringen'};
  function holCfg(){ var c = parse(lsGet(KEY + ':hol')); return c && typeof c === 'object' ? c : {c: 'AT', s: ''}; }
  function easter(y){
    var a = y % 19, b = Math.floor(y / 100), c = y % 100, d = Math.floor(b / 4), e = b % 4, f = Math.floor((b + 8) / 25), g = Math.floor((b - f + 1) / 3);
    var hh = (19 * a + b - d - g + 15) % 30, i = Math.floor(c / 4), k = c % 4, L = (32 + 2 * e + 2 * i - hh - k) % 7, m = Math.floor((a + 11 * hh + 22 * L) / 451);
    return new Date(y, Math.floor((hh + L - 7 * m + 114) / 31) - 1, (hh + L - 7 * m + 114) % 31 + 1);
  }
  var holCache = {};
  function holidays(y, cfg){
    var ck = y + cfg.c + cfg.s; if (holCache[ck]) return holCache[ck];
    var out = {}, E = easter(y), st = cfg.s || '';
    var fix = function(m, d, n, o){ out[dayKey(new Date(y, m - 1, d))] = Object.assign({n: n}, o || {}); };
    var rel = function(off, n, o){ out[dayKey(new Date(y, E.getMonth(), E.getDate() + off))] = Object.assign({n: n}, o || {}); };
    var inS = function(list){ return list.split(' ').indexOf(st) >= 0; };
    if (cfg.c === 'AT'){
      fix(1, 1, 'Neujahr'); fix(1, 6, 'Heilige Drei Könige'); rel(1, 'Ostermontag'); fix(5, 1, 'Staatsfeiertag'); rel(39, 'Christi Himmelfahrt'); rel(50, 'Pfingstmontag');
      rel(60, 'Fronleichnam'); fix(8, 15, 'Mariä Himmelfahrt'); fix(10, 26, 'Nationalfeiertag'); fix(11, 1, 'Allerheiligen');
      fix(12, 8, 'Mariä Empfängnis', {open: true}); fix(12, 24, 'Heiliger Abend', {short: true, work: true}); fix(12, 25, 'Christtag'); fix(12, 26, 'Stefanitag');
      fix(12, 31, 'Silvester', {short: true, work: true});
    } else if (cfg.c === 'DE'){
      fix(1, 1, 'Neujahr'); rel(-2, 'Karfreitag'); rel(1, 'Ostermontag'); fix(5, 1, 'Tag der Arbeit'); rel(39, 'Christi Himmelfahrt'); rel(50, 'Pfingstmontag');
      fix(10, 3, 'Tag der Deutschen Einheit'); fix(12, 24, 'Heiligabend', {short: true, work: true}); fix(12, 25, '1. Weihnachtstag'); fix(12, 26, '2. Weihnachtstag');
      fix(12, 31, 'Silvester', {short: true, work: true});
      if (inS('BW BY ST')) fix(1, 6, 'Heilige Drei Könige');
      if (inS('BE MV')) fix(3, 8, 'Frauentag');
      if (inS('BW BY HE NW RP SL')) rel(60, 'Fronleichnam');
      if (inS('SL')) fix(8, 15, 'Mariä Himmelfahrt');
      if (inS('TH')) fix(9, 20, 'Weltkindertag');
      if (inS('BB HB HH MV NI SN ST SH TH')) fix(10, 31, 'Reformationstag');
      if (inS('BW BY NW RP SL')) fix(11, 1, 'Allerheiligen');
      if (inS('SN')){ var bb = new Date(y, 10, 22); bb.setDate(22 - (bb.getDay() + 4) % 7); out[dayKey(bb)] = {n: 'Buß- und Bettag'}; }
    } else if (cfg.c === 'CH'){
      fix(1, 1, 'Neujahr'); fix(1, 2, 'Berchtoldstag', {part: true}); rel(-2, 'Karfreitag', {part: true}); rel(1, 'Ostermontag', {part: true}); rel(39, 'Auffahrt');
      rel(50, 'Pfingstmontag', {part: true}); fix(8, 1, 'Bundesfeiertag'); fix(12, 24, 'Heiligabend', {short: true, work: true}); fix(12, 25, 'Weihnachten');
      fix(12, 26, 'Stephanstag', {part: true}); fix(12, 31, 'Silvester', {short: true, work: true});
    }
    return (holCache[ck] = out);
  }
  // Shops closed: Sundays and holidays (not "open"/"short" ones).
  function dayInfo(d){
    var cfg = holCfg(), ho = cfg.c ? holidays(d.getFullYear(), cfg)[dayKey(d)] : null;
    return {hol: ho && !ho.work ? ho : null, note: ho && ho.work ? ho : null, closed: d.getDay() === 0 || !!(ho && !ho.open && !ho.work)};
  }
  // Text under the day: holiday, "Geschäfte zu" on Sundays, or a warning on the last open day before 2+ closed days / a holiday.
  function dayText(d){
    var di = dayInfo(d);
    if (di.hol) return {cls: di.closed ? 'closed' : '', t: di.hol.n + (di.hol.open ? ' · Geschäfte meist offen' : ' · Geschäfte zu') + (di.hol.part ? ' (nicht in allen Kantonen)' : '')};
    if (di.closed) return {cls: 'closed', t: 'Geschäfte zu'};
    var n = 0, hd = false;
    for (var i = 1; i < 6; i++){ var x = dayInfo(new Date(d.getFullYear(), d.getMonth(), d.getDate() + i)); if (!x.closed) break; n++; if (x.hol) hd = true; }
    var pre = di.note ? di.note.n + ' · Geschäfte schließen früher' : '';
    if (n >= 2 || hd) return {cls: 'warn', short: di.note ? di.note.n : '', t: (pre ? pre + ' – ' : '') + 'danach ' + (n === 1 ? '1 Tag' : n + ' Tage') + ' zu, vorher einkaufen'};
    return pre ? {cls: 'warn', short: di.note.n, t: pre} : null;
  }
  function holidayBox(){
    var cfg = holCfg(), set = function(p){ lsSet(KEY + ':hol', JSON.stringify(Object.assign(cfg, p))); holCache = {}; render(); };
    return h('div', {class:'holbox'}, [h('h3', {text:'Feiertage im Wochenplan'}),
      h('p', {class:'hint', text:'Sonn- und Feiertage sind im Wochenplan markiert, dazu der letzte Einkaufstag davor. Gilt für dieses Gerät.'}),
      h('select', {id:'hol-c', 'aria-label':'Land für Feiertage', onchange: function(e){ set({c: e.target.value, s: ''}); }},
        Object.keys(HOL_C).map(function(c){ return h('option', {value: c, text: HOL_C[c], selected: cfg.c === c}); })),
      cfg.c === 'DE' ? h('select', {id:'hol-s', 'aria-label':'Bundesland', onchange: function(e){ set({s: e.target.value}); }},
        [h('option', {value:'', text:'Bundesland … (sonst nur bundesweite)'})].concat(Object.keys(DE_STATES).map(function(k){ return h('option', {value: k, text: DE_STATES[k], selected: cfg.s === k}); }))) : null]);
  }
  function planView(l){
    var rs = l.recipes || {}, ids = Object.keys(rs).sort(function(a, b){ return rs[a].t.localeCompare(rs[b].t, 'de'); });
    var cat = l.catalog || {}, meals = Object.keys(cat).filter(function(k){ return cat[k].meal; }).sort(function(a, b){ return cat[a].n.localeCompare(cat[b].n, 'de'); });
    var days = weekDays(planWeek), today = dayKey(new Date()), fmt = function(d){ return d.getDate() + '.' + (d.getMonth() + 1) + '.'; };
    var title = 'KW ' + kw(days[0]) + ' · ' + fmt(days[0]) + '–' + fmt(days[6]);
    var nav = h('div', {class:'weeknav'}, [h('button', {type:'button', class:'ghost', text:'Heute', disabled: !planWeek, onclick: function(){ planWeek = 0; render(); }}),
      h('button', {type:'button', class:'ghost', 'aria-label':'Vorige Woche', text:'‹', onclick: function(){ planWeek--; render(); }}),
      h('button', {type:'button', class:'ghost', 'aria-label':'Nächste Woche', text:'›', onclick: function(){ planWeek++; render(); }}), h('b', {text: title})]);
    if (!ids.length && !meals.length) return [nav, h('p', {class:'hint', text:'Noch keine Rezepte. Lege im Reiter „Rezepte“ welche an oder setze in „Zuhause“ bei einem Artikel „Fertiggericht“, dann kannst du sie hier auf die Tage legen.'})];
    var n = 0;
    // drag an entry to another place or day: key = day:index
    var planMove = function(key, box, bef){
      var sd = key.split(':')[0], plan = l.plan || {}, src = (plan[sd] || []).slice(), ent = src[+key.split(':')[1]];
      if (!ent) return;
      var bref = bef ? (plan[bef.split(':')[0]] || [])[+bef.split(':')[1]] : null;
      src.splice(src.indexOf(ent), 1);
      var dst = box === sd ? src : (plan[box] || []).slice();
      dst.push(ent); moveBefore(dst, ent, bref);
      var p = {};
      (box === sd ? [[sd, src]] : [[sd, src], [box, dst]]).forEach(function(x){ if (x[1].length){ plan[x[0]] = x[1]; p['plan.' + x[0]] = x[1]; } else { delete plan[x[0]]; p['plan.' + x[0]] = DEL; } });
      l.plan = plan; push(l, p); changed();
    };
    var secs = days.map(function(d){
      var k = dayKey(d), arr = ((l.plan || {})[k] || []).slice();
      n += arr.length;
      var add = h('select', {class:'catsel', 'aria-label':'Rezept für ' + d.toLocaleDateString('de-AT', {weekday:'long'}), onchange: function(e){
        var v = e.target.value; if (!v) return;
        setPlan(l, k, arr.concat([v.charAt(0) === 'a' ? {a: v.slice(2), por: 1} : {r: v.slice(2), por: rs[v.slice(2)].por || 2}])); }},
        [h('option', {value:'', text: meals.length ? '+ Essen …' : '+ Rezept …'}),
          ids.length ? h('optgroup', {label:'Rezepte'}, ids.map(function(id){ return h('option', {value: 'r:' + id, text: rs[id].t}); })) : null,
          meals.length ? h('optgroup', {label:'Fertiggerichte'}, meals.map(function(x){ return h('option', {value: 'a:' + x, text: cat[x].n}); })) : null]);
      var dt = dayText(d);
      // shopping hint: yellow card, the text behind a small ! (tap or hover)
      var info = !dt ? null : dt.cls !== 'warn' ? h('div', {class:'dayinfo ' + dt.cls, text: dt.t})
        : h('div', {class:'dayinfo warn'}, [h('span', {text: dt.short || 'Einkaufen'}), h('button', {type:'button', class:'qbtn', title: dt.t, 'aria-label': dt.t, 'aria-expanded': String(!!planInfo[k]),
            text:'!', onclick: function(){ planInfo[k] = !planInfo[k]; render(); }}), planInfo[k] ? h('small', {class:'dayfull', text: dt.t}) : null]);
      return h('section', {class: [k === today ? 'today' : '', dt ? (dt.cls === 'closed' ? 'closed' : dt.cls === 'warn' ? 'warnday' : '') : ''].join(' ').trim() || null}, [h('h2', null, [h('span', {text: d.toLocaleDateString('de-AT', {weekday:'long'})}), h('span', {text: fmt(d)})]),
        // the note sits inside the card, so all days start at the same height
        h('div', {class:'list', 'data-sbox':'plan', 'data-box': k}, (info ? [info] : []).concat(arr.map(function(e, ix){
          var ac = e.a && cat[e.a], rc = !e.a && rs[e.r], setPor = function(v){ var x = Object.assign({}, e); x.por = Math.max(1, Math.min(99, v)); arr[ix] = x; setPlan(l, k, arr); };
          var show = function(){ recOpen = e.r; recPor[e.r] = {por0: rc.por || 2, por: e.por || rc.por || 2}; render(); }, ph = rc ? (rc.ph || [])[0] : ac && ac.ph;
          return h('div', {class:'planrow', 'data-sort':'plan', 'data-key': k + ':' + ix}, [sortGrip('plan', planMove), ph ? rc ? h('button', {type:'button', class:'planimg', 'aria-label': rc.t + ' öffnen', onclick: show}, [recImg(ph)]) : h('span', {class:'planimg'}, [recImg(ph)]) : null,
            rc ? h('button', {type:'button', class:'rcbtn', text: rc.t, onclick: show}) : ac ? h('span', {class:'rcbtn', text: ac.n})
              : h('span', {class:'rcbtn hint', text: e.a ? 'Artikel gelöscht' : 'Rezept gelöscht'}),
            h('div', {class:'stepper'}, [h('button', {type:'button', text:'−', 'aria-label':'weniger Portionen', onclick: function(){ setPor((e.por || 2) - 1); }}),
              h('span', {class:'hlab', text: (e.por || 2) + (e.a ? ' Stk.' : ' P.')}),
              h('button', {type:'button', text:'+', 'aria-label':'mehr Portionen', onclick: function(){ setPor((e.por || 2) + 1); }})]),
            h('button', {type:'button', class:'attdel', 'aria-label':'Aus dem Plan nehmen', text:'×', onclick: function(){ arr.splice(ix, 1); setPlan(l, k, arr); }})]);
        })).concat([h('div', {class:'planrow'}, [add])]))]);
    });
    return [nav, n ? h('button', {type:'button', class:'catai', text:'Einkaufsliste für die Woche', onclick: function(){
        aiAdd = {title: 'Wochenplan KW ' + kw(days[0]), own: false, week: true, items: withHome(l, weekItems(l, days), true)}; render();
      }}) : h('p', {class:'hint', text:'Wähle pro Tag ein Rezept; danach machst du hier eine Einkaufsliste für die ganze Woche.'}),
      h('div', {class:'groups weekgrid'}, secs)];
  }
  function recImg(a){
    var img = h('img', {alt:'', 'data-ph': a.id, class:'recimg'});
    var u = thumbs[a.id];
    if (u && u !== 'loading') img.src = u;
    else if (!u){ thumbs[a.id] = 'loading'; fetchFile(a).then(function(b){ thumbs[a.id] = URL.createObjectURL(b);
      [].forEach.call(document.querySelectorAll('img[data-ph="' + a.id + '"]'), function(x){ x.src = thumbs[a.id]; }); }, function(){ delete thumbs[a.id]; }); }
    return img;
  }
  function recSheet(l){
    var id = recOpen, rc = (l.recipes || {})[id], close = function(){ recOpen = null; render(); };
    if (!rc){ recOpen = null; return h('div'); }
    var ps = recPor[id] = recPor[id] || {por0: rc.por || 2, por: rc.por || 2}, f = ps.por / ps.por0;
    var pf = h('input', {type:'file', id:'rec-ph', class:'visually-hidden', accept: PHOTO_ACCEPT, onchange: function(e){ recAddPhoto(l, id, e.target.files && e.target.files[0]); }});
    return h('div', null, [h('div', {class:'backdrop', onclick: close}),
      h('div', {class:'addsheet', role:'dialog', 'aria-label': rc.t}, [h('div', {class:'add'}, [
        h('div', {class:'sheethead'}, [h('h3', {text: rc.t}), h('button', {type:'button', class:'ghost', text:'Schließen', onclick: close})]),
        h('div', {class:'recphotos'}, (rc.ph || []).map(function(a, ix){
          return h('div', {class:'recphoto'}, [thumb(a), confirmBtn('rcph:' + a.id, '×', 'Weg?', 'attdel', function(){
            dropFile(a); rc.ph.splice(ix, 1); var p = {}; p['recipes.' + id + '.ph'] = rc.ph; push(l, p); changed('Foto entfernt'); })]);
        }).concat([h('label', {class:'filepick small', for:'rec-ph', text:'+ Foto'}), pf])),
        h('h3', {text:'Zutaten'}), porRow(ps, render, false),
        h('ul', {class:'recitems'}, rc.items.map(function(x){
          var sm = scaleAmt(x.m, x.u, f), hi = homeInfo(l, x.n, {m: sm, u: x.u, q: x.q}), amt = x.m > 0 ? String(sm).replace('.', ',') + (x.u ? ' ' + x.u : '') : x.q > 1 ? x.q + ' Stk.' : '';
          return h('li', null, [h('span', {text: (amt ? amt + ' ' : '') + x.n}), hi ? h('small', {class:'bscan ' + homeCls(hi), text: hi.txt}) : null]);
        })),
        h('button', {type:'button', text:'Zutaten auf die Liste', onclick: function(){ recOpen = null; openRecipe(l, id, ps.por); }}),
        rem(l) ? h('button', {type:'button', class:'ghost', text:'Gekocht – vom Vorrat abziehen', onclick: function(){ openCook(l, id, ps.por); }}) : null,
        h('div', {class:'row'}, [h('button', {type:'button', class:'ghost', text:'Bearbeiten', onclick: function(){
            recEdit = {id: id, t: rc.t, por: rc.por || 2, items: rc.items.map(function(x){ return {n: x.n, m: x.m, u: x.u, q: x.q || 1, note: x.note || '', g: x.g || ''}; })}; render(); }}),
          confirmBtn('rcdel:' + id, 'Rezept löschen', 'Wirklich löschen?', 'danger', function(){
            (rc.ph || []).forEach(dropFile); delete l.recipes[id]; var p = {}; p['recipes.' + id] = DEL; push(l, p); recOpen = null; changed('Rezept gelöscht'); })])])])]);
  }
  // Pieces to take off for an ingredient: Stk. directly, g/ml through the size of one piece; 0 when it cannot be worked out.
  function piecesFor(c, m, u){
    var nb = BASE[u || ''] || BASE[''], z = homeSize(c), zb = z && BASE[z.u || ''];
    if (!(m > 0)) return 1;
    if (nb[0] === 'stk' || nb[0] === 'pkg') return m;
    return zb && zb[0] === nb[0] && z.m > 0 ? Math.round(m * nb[1] / (z.m * zb[1]) * 100) / 100 : 0;
  }
  function openCook(l, id, por){
    var rc = l.recipes[id], f = (por || rc.por || 2) / (rc.por || 2), cat = l.catalog || {}, keys = Object.keys(cat);
    cook = {id: id, por: por, rows: rc.items.map(function(x){
      var m = scaleAmt(x.m, x.u, f), cand = keys.filter(function(k){ return sameThing(cat[k].n, x.n) || cat[k].pr && sameThing(cat[k].pr, x.n); });
      var k = cand.filter(function(k){ return knownHome(cat[k]); })[0] || cand[0] || '';
      return {n: x.n, m: m, u: x.u, k: k, x: k ? piecesFor(cat[k], m, x.u) : 0, on: !!k};
    })};
    recOpen = null; render();
  }
  function cookSheet(l){
    var rc = (l.recipes || {})[cook.id], cat = l.catalog || {}, close = function(){ cook = null; render(); };
    if (!rc){ cook = null; return h('div'); }
    var all = Object.keys(cat).sort(function(a, b){ return cat[a].n.localeCompare(cat[b].n, 'de'); });
    return h('div', null, [h('div', {class:'backdrop', onclick: close}),
      h('div', {class:'addsheet', role:'dialog', 'aria-label':'Gekocht: ' + rc.t}, [h('form', {class:'add', onsubmit: function(ev){
        ev.preventDefault();
        var n = 0, low = [];
        cook.rows.forEach(function(r){
          var c = r.on && r.k && cat[r.k]; if (!c || !(r.x > 0)) return;
          var cur = homeCnt(c); if (cur === null) return;
          var v = Math.max(0, Math.round((cur - r.x) * 100) / 100), pt = countPatch(c, v), p = {};
          if (v === 0){ pt.st = 'out'; pt.sd = false; }
          for (var fl in pt){ c[fl] = pt[fl]; p['catalog.' + r.k + '.' + fl] = pt[fl]; }
          push(l, p); n++;
          var b = belowMin(l, r.k); if (b) low.push(b);
        });
        cook = null;
        changed(n + (n === 1 ? ' Zutat' : ' Zutaten') + ' vom Vorrat abgezogen' + (low.length ? ' – auf die Liste: ' + low.join(', ') : ''));
      }}, [
        h('div', {class:'sheethead'}, [h('h3', {text:'Gekocht: ' + rc.t}), h('button', {type:'button', class:'ghost', text:'Schließen', onclick: close})]),
        h('p', {class:'hint', text:'Prüfen, was abgezogen wird – Artikel und Stück lassen sich ändern. Ohne Häkchen bleibt der Vorrat, wie er ist.'}),
        h('ul', {class:'blist'}, cook.rows.map(function(r, ix){
          var c = r.k && cat[r.k], cur = c ? homeCnt(c) : null;
          var cb = h('input', {type:'checkbox', id:'ck-' + ix, checked: r.on, onchange: function(e){ r.on = e.target.checked; }});
          var sel = h('select', {class:'catsel', 'aria-label':'Artikel zuhause für ' + r.n, onchange: function(e){ r.k = e.target.value; r.x = r.k ? piecesFor(cat[r.k], r.m, r.u) : 0; r.on = !!r.k; render(); }},
            [h('option', {value:'', text:'nicht im Vorrat'})].concat(all.map(function(k){ return h('option', {value: k, text: cat[k].n, selected: r.k === k}); })));
          var xin = h('input', {class:'hmin', type:'number', inputmode:'decimal', min:'0', step:'any', value: r.x > 0 ? String(r.x) : '', placeholder:'0', 'aria-label':'Stück abziehen ' + r.n,
            oninput: function(e){ var v = parseFloat(String(e.target.value).replace(',', '.')); r.x = v > 0 ? v : 0; }});
          var amt = r.m > 0 ? String(r.m).replace('.', ',') + (r.u ? ' ' + r.u : '') : '';
          return h('li', null, [h('label', {class:'bn', for: cb.id}, [cb, h('span', {text: (amt ? amt + ' ' : '') + r.n}),
              h('small', {class:'bscan', text: !c ? 'nicht im Vorrat' : cur === null ? 'Stück zuhause unbekannt – erst in Zuhause eintragen' : 'zuhause: ' + String(cur).replace('.', ',') + ' Stk.' + (homeSize(c) ? ' à ' + sizeText(homeSize(c)) : '')})]),
            h('div', {class:'cookrow'}, [sel, h('span', {class:'hlab', text:'−'}), xin, h('span', {class:'hlab', text:'Stk.'})])]);
        })),
        h('button', {type:'submit', text:'Vom Vorrat abziehen'})])])]);
  }
  function recEditSheet(l){
    var e = recEdit, close = function(){ recEdit = null; render(); };
    var nm = h('input', {id:'rce-name', placeholder:'Name des Rezepts', 'aria-label':'Name des Rezepts', value: e.t, maxlength:'60', oninput: function(ev){ e.t = ev.target.value; }});
    return h('div', null, [h('div', {class:'backdrop', onclick: close}),
      h('div', {class:'addsheet', role:'dialog', 'aria-label':'Rezept bearbeiten'}, [h('form', {class:'add', onsubmit: function(ev){
        ev.preventDefault();
        var t = e.t.trim(), items = e.items.filter(function(x){ return x.n.trim(); });
        if (!t){ nm.focus(); return; }
        if (e.id && l.recipes[e.id]){
          var rc = l.recipes[e.id]; rc.t = t; rc.por = e.por; delete recPor[e.id]; rc.items = items.map(function(x){ return {n: x.n.trim(), q: x.q || 1, m: x.m || null, u: x.u || '', note: x.note || '', g: x.g || ''}; });
          var p = {}; p['recipes.' + e.id + '.t'] = rc.t; p['recipes.' + e.id + '.por'] = rc.por; p['recipes.' + e.id + '.items'] = rc.items; push(l, p); recOpen = e.id;
        } else recOpen = saveRecipe(l, t, items.map(function(x){ x.n = x.n.trim(); return x; }), e.por);
        recEdit = null; changed('Rezept gespeichert');
      }}, [
        h('div', {class:'sheethead'}, [h('h3', {text: e.id ? 'Rezept bearbeiten' : 'Neues Rezept'}), h('button', {type:'button', class:'ghost', text:'Schließen', onclick: close})]),
        nm,
        h('label', {class:'porbase', for:'rce-por'}, [document.createTextNode('Mengen gelten für '), h('input', {id:'rce-por', class:'hmin', type:'number', inputmode:'numeric', min:'1', step:'1', value: String(e.por || 2),
          oninput: function(ev){ e.por = Math.max(1, parseInt(ev.target.value, 10) || 1); }}), document.createTextNode(' Portionen')]),
        h('div', {class:'brow bhead recrow', 'aria-hidden':'true'}, [h('span'), h('span', {text:'Zutat'}), h('span', {text:'Menge'}), h('span', {text:'Einheit'})]),
        h('ul', {class:'blist', 'data-sbox':'ing', 'data-box':'i'}, e.items.map(function(x, ix){
          return h('li', {'data-sort':'ing', 'data-key': String(ix)}, [h('div', {class:'brow recrow'}, [sortGrip('ing', function(k, b, bef){ moveBefore(e.items, e.items[+k], bef != null ? e.items[+bef] : null); render(); }),
            h('input', {id:'rce-n-' + ix, placeholder:'Zutat', 'aria-label':'Zutat ' + (ix + 1), value: x.n, maxlength:'120', oninput: function(ev){ x.n = ev.target.value; }}),
            h('input', {id:'rce-m-' + ix, type:'number', inputmode:'decimal', min:'0', step:'any', placeholder:'–', 'aria-label':'Menge ' + (ix + 1), value: x.m > 0 ? String(x.m) : '',
              oninput: function(ev){ var v = parseFloat(ev.target.value); x.m = v > 0 ? v : null; }}),
            h('select', {id:'rce-u-' + ix, 'aria-label':'Einheit ' + (ix + 1), onchange: function(ev){ x.u = ev.target.value; }},
              [h('option', {value:'', text:'–'})].concat(UNITS.map(function(u){ return h('option', {value: u, text: u, selected: x.u === u}); }))),
            h('button', {type:'button', class:'attdel', 'aria-label':'Zutat entfernen', text:'×', onclick: function(){ e.items.splice(ix, 1); render(); }})])]);
        })),
        h('button', {type:'button', class:'ghost', text:'+ Zutat', onclick: function(){ e.items.push({n: '', m: null, u: '', q: 1}); render(); var f = $('rce-n-' + (e.items.length - 1)); if (f) f.focus(); }}),
        h('button', {type:'submit', text:'Speichern'})])])]);
  }
  function recipeList(l){
    var rs = l.recipes || {}, ids = Object.keys(rs).sort(function(a, b){ return rs[a].t.localeCompare(rs[b].t, 'de'); });
    if (!ids.length) return [];
    return [h('h3', {text:'Gespeicherte Rezepte'}), h('div', {class:'recipes'}, ids.map(function(id){
      return h('div', {class:'recipe'}, [
        h('button', {type:'button', class:'ghost rcbtn', onclick: function(){ openRecipe(l, id); }}, [h('b', {text: rs[id].t}), h('small', {text: ' · ' + rs[id].items.length + ' Zutaten'})]),
        confirmBtn('rc:' + id, '×', 'Löschen?', 'attdel', function(){
          delete l.recipes[id]; var p = {}; p['recipes.' + id] = DEL; push(l, p); changed('Rezept gelöscht'); })]);
    }))];
  }
  function aiApply(l){
    var k = kind(l), n = 0, rg = null;
    // "In eigene Gruppe": the ingredients of a recipe go into a group named after it
    if (aiAdd.own && aiAdd.title && aiAdd.items.some(function(x){ return x.on; })){
      rg = l.groups.filter(function(g){ return g.t.toLowerCase() === aiAdd.title.toLowerCase(); })[0];
      if (!rg){ rg = {id: uid('g'), t: aiAdd.title}; l.groups.push(rg); push(l, {groups: groupsDoc(l)}); }
    }
    n = addParsed(l, aiAdd.items.filter(function(x){ return x.on; }), rg);
    aiAdd = null; aiText = ''; picker = false;
    changed(); toast(n + (n === 1 ? ' Eintrag' : ' Einträge') + ' hinzugefügt');
  }
  // Entries {n, q, m, u, note, g} onto the list (same name already open: amount/count added); rg = one group for all.
  function addParsed(l, items, rg){
    var k = kind(l), n = 0;
    items.forEach(function(x){
      var g = rg || groupFor(l, x.g || addGroup), ex = k.qty ? openItem(l, x.n) : null;
      if (ex){ if (x.q > 1 || !(x.m > 0)) ex.q = qty(ex) + x.q; addAmount(ex, x.m, x.u); if (x.note && !ex.note) ex.note = x.note; pushItem(l, ex); }
      else {
        var c = (l.catalog || {})[catKey(x.n)];
        var ni = {id: uid('i'), g: g.id, n: x.n, note: x.note, p: c && typeof c.p === 'number' ? c.p : null, d: false, o: Date.now() + n, a: '', q: x.q, m: x.m, u: x.u};
        l.items.push(ni); pushItem(l, ni); logAct(l, 'add', [ni.n]);
      }
      remember(l, {n: x.n, p: null, g: g.id});
      n++;
    });
    return n;
  }
  var MIC = '<svg viewBox="0 0 24 24" width="18" height="18" aria-hidden="true"><path fill="currentColor" d="M12 14a3 3 0 0 0 3-3V5a3 3 0 0 0-6 0v6a3 3 0 0 0 3 3zm5-3a5 5 0 0 1-10 0H5a7 7 0 0 0 6 6.9V21h2v-3.1A7 7 0 0 0 19 11h-2z"/></svg>';
  function micBtn(label, onclick){
    var b = h('button', {type:'button', class:'ghost mic', 'aria-label': label, onclick: onclick});
    b.innerHTML = MIC; b.appendChild(document.createTextNode(' ' + label));
    return b;
  }
  var prefill = null;
  function recognize(l, file){
    if (!file) return;
    var k = kind(l), job = newJob(l, 'Foto');
    adding = null; aiAdd = {busy: true, job: job}; render();
    var prompt = (k.bill ? 'Zeigt das Bild einen Kassenbon oder eine Rechnung über einen erledigten Einkauf, setze nur isReceipt = true und name = „Rechnung“. ' : '') +
      'Zeigt das Bild ein Rezept, eine Zutatenliste oder eine Einkaufsliste (also mehrere Artikel), setze nur isList = true und name = „Liste“. ' +
      'Sonst erkenne den Gegenstand auf dem Foto für die Liste „' + l.t + '“ (' + k.t + '). ' +
      'name = kurzer, eindeutiger Name (bei Spielen, Karten oder Sammelobjekten der genaue Titel mit Plattform oder Edition; bei Lebensmitteln Produkt und Marke), ' +
      'group = die passendste dieser Gruppen oder leer: ' + JSON.stringify(l.groups.map(function(g){ return g.t; })) + ', ' +
      'note = kurzer hilfreicher Hinweis oder leer' +
      (k.cond ? ', condition = Zustand, falls erkennbar (neu, wie neu, gebraucht, OVP, beschädigt), rarity = Seltenheit nur wenn sicher bekannt' : '') +
      (k.qty ? ', amount + unit = Packungsgröße, falls aufgedruckt (unit eine von Stk., g, kg, ml, l, Pkg.)' : '') + '.';
    var pdf = /pdf/.test(file.type) || /\.pdf$/i.test(file.name || '');
    Promise.all([aiModel(function(S){ return S.object({properties: {isList: S.boolean(), isReceipt: S.boolean(), name: S.string(), group: S.string(), note: S.string(), condition: S.string(), rarity: S.string(),
      amount: S.number(), unit: S.string()}, optionalProperties: ['isList', 'isReceipt', 'group', 'note', 'condition', 'rarity', 'amount', 'unit']}); }), pdf ? file : scanImage(file)]).then(function(r){
      return blobToB64(r[1]).then(function(b64){ return r[0].generateContent([{text: prompt}, {inlineData: {mimeType: pdf ? 'application/pdf' : r[1].type || 'image/jpeg', data: b64}}]); });
    }).then(function(res){
      var x = JSON.parse(res.response.text());
      if (!job.bg && (!aiAdd || aiAdd.job !== job)) return;   // window closed meanwhile
      if (x && x.isReceipt && k.bill) return toBill(l, file, job);
      if (x && x.isList){ if (!job.bg){ aiAdd = {}; aiText = ''; } return aiRead(l, file, job); }
      if (!x || !x.name) throw {message: 'nichts erkannt'};
      var g = l.groups.filter(function(gr){ return x.group && gr.t.toLowerCase() === String(x.group).toLowerCase(); })[0];
      var pf = {file: file, n: String(x.name).slice(0, 120), note: String(x.note || '').slice(0, 160), g: g ? g.id : '',
        zs: String(x.condition || '').slice(0, 30), sel: String(x.rarity || '').slice(0, 30), m: x.amount > 0 ? x.amount : null, u: x.amount > 0 ? normUnit(x.unit) : ''};
      var show = function(){ prefill = pf; aiAdd = null; adding = pf.g || addGroup || ''; status = 'Von der KI erkannt – bitte prüfen, dann „Hinzufügen“.'; };
      if (job.bg) return jobDone(job, true, show);
      show(); render();
    }).catch(function(e){
      var er = {err: 'Foto nicht erkannt (' + aiErr(e) + ').'};
      if (job.bg) return jobDone(job, false, function(){ aiAdd = er; });
      if (!aiAdd || aiAdd.job !== job) return;
      aiAdd = er; render();
    });
  }
  // accept = images only opens Android's gallery-only photo picker; adding PDF brings back the chooser with the camera.
  var PHOTO_ACCEPT = 'image/*,application/pdf,.pdf';
  // Categories belong to the remembered article (catalog.<key>.cat), independent of the list's groups.
  var CATS = ['Obst & Gemüse', 'Brot & Gebäck', 'Kühlregal', 'Fleisch & Fisch', 'Tiefkühl', 'Vorrat & Konserven', 'Süßes & Snacks', 'Getränke', 'Drogerie', 'Haushalt', 'Sonstiges'];
  function catList(l){ return CATS.concat((l.cats || []).filter(function(c){ return CATS.indexOf(c) < 0; })); }
  function catOf(l, n){ var c = (l.catalog || {})[catKey(n)]; return c && c.cat || ''; }
  function catRank(l, n){ var c = catOf(l, n), ix = aisleOrder(l).indexOf(c); return c && ix >= 0 ? ix : 999; }
  // Order in the shop: l.aisles.<key> = [categories] per shop ('all' = Alle Geschäfte, also the fallback); new categories go to the end.
  function aisleKey(l){ var f = shopFilter(l); return f && f !== '~' ? 's_' + f.toLowerCase().replace(/[^a-z0-9äöüß]+/g, '_') : 'all'; }
  function aisleOrder(l, key){
    var a = l.aisles || {}, o = a[key || aisleKey(l)] || a.all || [], cats = catList(l);
    return o.filter(function(c){ return cats.indexOf(c) >= 0; }).concat(cats.filter(function(c){ return o.indexOf(c) < 0; }));
  }
  function aisleSheet(l){
    var e = aisleEdit, close = function(){ aisleEdit = null; render(); };
    var move = function(ix, d){ var j = ix + d; if (j < 0 || j >= e.order.length) return; var x = e.order[ix]; e.order[ix] = e.order[j]; e.order[j] = x; render(); };
    return h('div', null, [h('div', {class:'backdrop', onclick: close}),
      h('div', {class:'addsheet', role:'dialog', 'aria-label':'Reihenfolge im Laden'}, [h('div', {class:'add'}, [
        h('div', {class:'sheethead'}, [h('h3', {text:'Reihenfolge: ' + e.name}), h('button', {type:'button', class:'ghost', text:'Schließen', onclick: close})]),
        h('p', {class:'hint', text: e.key === 'all' ? 'So, wie du durch den Laden gehst. Gilt für alle Geschäfte ohne eigene Reihenfolge.' : 'So, wie du durch dieses Geschäft gehst. Ohne Einkaufsfilter gilt die allgemeine Reihenfolge.'}),
        h('ul', {class:'blist aisles', 'data-sbox':'aisle', 'data-box':'a'}, e.order.map(function(c, ix){
          return h('li', {'data-sort':'aisle', 'data-key': c}, [h('div', {class:'aislerow'}, [sortGrip('aisle', function(k, b, bef){ moveBefore(e.order, k, bef); render(); }),
            h('span', {class:'aislen', text: (ix + 1) + '. ' + c}),
            h('button', {type:'button', class:'ghost', 'aria-label': c + ' nach oben', text:'↑', disabled: ix === 0, onclick: function(){ move(ix, -1); }}),
            h('button', {type:'button', class:'ghost', 'aria-label': c + ' nach unten', text:'↓', disabled: ix === e.order.length - 1, onclick: function(){ move(ix, 1); }})])]);
        })),
        h('div', {class:'row'}, [(l.aisles || {})[e.key] ? h('button', {type:'button', class:'ghost', text:'Zurücksetzen', onclick: function(){
            delete l.aisles[e.key]; var p = {}; p['aisles.' + e.key] = DEL; push(l, p); aisleEdit = null; changed('Reihenfolge zurückgesetzt'); }}) : null,
          h('button', {type:'button', text:'Speichern', onclick: function(){
            l.aisles = l.aisles || {}; l.aisles[e.key] = e.order.slice(); var p = {}; p['aisles.' + e.key] = l.aisles[e.key]; push(l, p); aisleEdit = null; changed('Reihenfolge gespeichert'); }})])])])]);
  }
  // Categories without AI: keywords per default category; the longest keyword in the name wins.
  // Keywords up to 3 letters count only as a whole word ("eis" must not hit "Reis").
  var CAT_WORDS = {
    'Obst & Gemüse': 'obst gemüse apfel äpfel banane birne orange zitrone limette mandarine clementine traube weintraube beere erdbeer himbeer heidelbeer brombeer kiwi mango ananas melone wassermelone pfirsich marille nektarine pflaume zwetschke kirsche avocado tomate paradeiser gurke paprika zucchini karotte möhre kartoffel erdäpfel zwiebel knoblauch salat spinat brokkoli karfiol blumenkohl kohl kraut lauch porree sellerie radieschen rettich kürbis pilz champignon ingwer petersilie schnittlauch basilikum kräuter rucola fenchel spargel aubergine melanzani granatapfel feige dattel',
    'Brot & Gebäck': 'brot semmel weckerl brötchen toast baguette gebäck croissant kipferl laugen brezel ciabatta knäckebrot wrap krapfen striezel bagel',
    'Kühlregal': 'milch joghurt jogurt topfen quark käse butter rahm sahne schlagobers obers sauerrahm crème_fraîche creme_fraiche mozzarella feta gouda parmesan frischkäse ei eier aufstrich hummus tofu margarine pudding kefir buttermilch skyr gnocchi',
    'Fleisch & Fisch': 'fleisch faschiertes hackfleisch huhn hühner hähnchen hendl pute truthahn rind schwein kalb lamm steak schnitzel wurst würstel schinken salami speck leberkäse lachs forelle garnelen fisch kebab',
    'Tiefkühl': 'tiefkühl tk eis eiswürfel eiscreme speiseeis vanilleeis schokoeis erdbeereis eislutscher pommes fischstäbchen pizza gefroren',
    'Vorrat & Konserven': 'nudeln pasta spaghetti penne fusilli lasagne reis mehl zucker salz pfeffer öl olivenöl rapsöl essig gewürz zimt paprikapulver currypulver gurkerl essiggurke dose konserve bohnen linsen kichererbsen thunfisch tomatenmark passata sugo ketchup senf mayonnaise mayo honig marmelade konfitüre nutella müsli haferflocken cornflakes brühe suppe backpulver hefe germ vanillezucker grieß couscous quinoa polenta sauce soße',
    'Süßes & Snacks': 'schokolade schoko chips keks kekse gummibärchen bonbon süßigkeit riegel popcorn nüsse erdnüsse salzstangen waffel kuchen torte praline snack cracker',
    'Getränke': 'wasser mineral vöslauer römerquelle gasteiner waldquelle preblauer juvina gießhübler alpquell evian volvic pellegrino gerolsteiner saft limo limonade cola fanta sprite bier wein sekt prosecco eistee energy monster red_bull spritzer sirup getränk kombucha smoothie radler schnaps gin rum vodka whisky kaffee tee kakao früchtetee kräutertee schwarztee',
    'Drogerie': 'shampoo spülung duschgel duschbad seife zahnpasta zahncreme zahnbürste zahnseide deo deodorant creme lotion lippenpflege labello rasier tampon binden slipeinlagen windeln feuchttücher wattepads wattestäbchen taschentücher sonnencreme haarspray pflaster corega tabletten vitamin medikament parfum nagellack kosmetik',
    'Haushalt': 'spülmittel geschirrspül spültabs waschmittel weichspüler reiniger putzmittel schwamm müllsack müllbeutel sackerl alufolie frischhaltefolie backpapier küchenrolle küchenpapier klopapier toilettenpapier glühbirne batterie kerze servietten entkalker'
  };
  var catWordList = null;
  function catWords(){
    // "_" in the list above stands for a space inside a keyword
    if (!catWordList){ catWordList = []; Object.keys(CAT_WORDS).forEach(function(c){ CAT_WORDS[c].split(' ').forEach(function(w){ catWordList.push({w: w.replace(/_/g, ' '), c: c}); }); }); }
    return catWordList;
  }
  function hasWord(name, w){
    if (w.length > 3) return name.indexOf(w) >= 0;
    return (' ' + name.replace(/[^a-zäöüß]+/g, ' ') + ' ').indexOf(' ' + w + ' ') >= 0;
  }
  function kwOf(name){
    var best = null; name = name.toLowerCase();
    catWords().forEach(function(x){ if (hasWord(name, x.w) && (!best || x.w.length > best.w.length)) best = x; });
    return best;
  }
  // Own assignments win: the same name in any list, a sort of the same product, then what the user did with
  // articles sharing the keyword (e.g. all "…milch" under "Getränke"); the keyword's default category last.
  function guessCat(l, k){
    var cat = l.catalog || {}, c = cat[k], cats = catList(l), ok = function(x){ return x && cats.indexOf(x) >= 0 ? x : ''; };
    var all = [].concat.apply([], data.lists.map(function(x){ var cc = x.catalog || {}; return Object.keys(cc).map(function(y){ return cc[y]; }); }))
      .filter(function(x){ return x && x !== c && x.cat; });
    var same = all.filter(function(x){ return x.n.toLowerCase() === c.n.toLowerCase() && ok(x.cat); })[0];
    if (same) return same.cat;
    var pr = (c.pr || '').toLowerCase(), sib = pr && Object.keys(cat).map(function(y){ return cat[y]; }).filter(function(x){ return x !== c && x.cat && (x.pr || '').toLowerCase() === pr && ok(x.cat); })[0];
    if (sib) return sib.cat;
    var kw = kwOf(c.n);
    if (!kw) return '';
    var votes = {}, nv = 0;
    all.forEach(function(x){ var m = kwOf(x.n); if (m && m.w === kw.w && ok(x.cat)){ votes[x.cat] = (votes[x.cat] || 0) + 1; nv++; } });
    var top = Object.keys(votes).sort(function(a, b){ return votes[b] - votes[a]; })[0];
    if (top && votes[top] >= 2 && votes[top] * 2 > nv) return top;
    return ok(kw.c);
  }
  // A known product whose name is a word of the article or the end of one ("Hafermilch" → Milch, "Monster Mango" → Monster …).
  function guessProd(l, k){
    var n = ' ' + l.catalog[k].n.toLowerCase().replace(/[^a-zäöüß0-9]+/g, ' ') + ' ', ps = products(l);
    return Object.keys(ps).map(function(x){ return ps[x].n; }).filter(function(pn){
      return pn.toLowerCase().split(/[^a-zäöüß0-9]+/).some(function(w){ return w.length >= 4 && n.indexOf(w + ' ') >= 0; });
    })[0] || '';
  }
  // Sort suggestions without AI: articles without product that share a word ("Monster Mango", "Monster Ultra" → Monster)
  // or end with the same thing ("Hafermilch", "Sojamilch" → Milch; the end must be a keyword or another article).
  // Also an existing product, when guessProd finds it. Each article goes to its biggest group; groups need 2 sorts.
  var PROD_STOP = ['bio', 'frisch', 'groß', 'gross', 'klein', 'light', 'zero', 'extra', 'natur', 'classic', 'original', 'packung', 'stück', 'mini', 'maxi', 'family', 'vegan', 'neue', 'neu'];
  function suggestProds(l){
    var cat = l.catalog || {}, pool = Object.keys(cat).filter(function(k){ return !cat[k].pr; }), ps = products(l), cand = {};
    var heads = {}; catWords().forEach(function(x){ if (x.w.length >= 4 && x.w.indexOf(' ') < 0) heads[x.w] = 1; });
    pool.forEach(function(k){ var n = cat[k].n.toLowerCase(); if (n.indexOf(' ') < 0 && n.length >= 4) heads[n] = 1; });
    var add = function(w, k){ (cand[w] = cand[w] || {}); cand[w][k] = 1; };
    pool.forEach(function(k){
      var raw = cat[k].n.toLowerCase().split(/[^a-zäöüß0-9]+/).filter(Boolean), ws = raw.filter(function(w){ return w.length >= 4 && PROD_STOP.indexOf(w) < 0; });
      if (raw.length > 1) ws.forEach(function(w){ add(w, k); });
      ws.forEach(function(w){ Object.keys(heads).forEach(function(hw){ if (w !== hw && w.length > hw.length && w.slice(-hw.length) === hw) add(hw, k); }); });
      var ep = guessProd(l, k); if (ep) add('\u0001' + ep, k);
    });
    // biggest group first; an article named like the product itself ("Milch") is not a sort of it
    var order = Object.keys(cand).sort(function(a, b){ return Object.keys(cand[b]).length - Object.keys(cand[a]).length || b.length - a.length; }), taken = {}, out = [];
    order.forEach(function(w){
      var isOld = w.charAt(0) === '\u0001', name = isOld ? w.slice(1) : w;
      var ks = Object.keys(cand[w]).filter(function(k){ return !taken[k] && cat[k].n.toLowerCase() !== name.toLowerCase(); });
      if (ks.length < (isOld ? 1 : 2)) return;
      ks.forEach(function(k){ taken[k] = 1; });
      var spell = isOld ? name : (pool.map(function(k){ return cat[k].n; }).filter(function(n){ return n.toLowerCase() === name; })[0] || name.charAt(0).toUpperCase() + name.slice(1));
      out.push({n: spell, keys: ks, old: isOld && !!ps[name.toLowerCase()]});
    });
    return out;
  }
  // Local pass first; returns the keys it could not place (those may still go to the AI).
  function localCat(l, keys){
    var cat = l.catalog || {}, p = {}, rest = [];
    keys.forEach(function(k){
      var c = cat[k]; if (!c) return;
      if (!c.pr){ var pr = guessProd(l, k); if (pr && pr.toLowerCase() !== c.n.toLowerCase()){ c.pr = pr; p['catalog.' + k + '.pr'] = pr; } }
      if (c.cat) return;
      var g = guessCat(l, k);
      if (g){ c.cat = g; p['catalog.' + k + '.cat'] = g; } else rest.push(k);
    });
    if (Object.keys(p).length) push(l, p);
    return rest;
  }
  // New articles: local guess only. Unknown ones stay without category until the user sorts them in
  // (Zuhause → "n ohne Kategorie – einsortieren": pick by hand, the AI only on request).
  function queueCat(l, k){ localCat(l, [k]); }
  function autoCat(l, keys){ return aiRetry(function(){ return autoCat1(l, keys); }); }
  function autoCat1(l, keys){
    var cat = l.catalog || {}, cats = catList(l);
    keys = keys.filter(function(k){ return cat[k] && !cat[k].cat; });
    if (!keys.length) return Promise.resolve(0);
    var known = Object.keys(products(l)).map(function(x){ return products(l)[x].n; });
    return aiModel(function(S){ return S.object({properties: {items: S.array({items: S.object({properties: {name: S.string(), cat: S.string(), product: S.string()}, optionalProperties: ['product']})})}}); })
      .then(function(m){ return m.generateContent('Ordne jeden Artikel genau einer dieser Kategorien zu (exakt so geschrieben): ' + JSON.stringify(cats) +
        '. product = eines dieser Produkte, wenn der Artikel eine Sorte oder Marke davon ist, sonst leer: ' + JSON.stringify(known) +
        '. Artikel: ' + JSON.stringify(keys.map(function(k){ return cat[k].n; })) + '. name = der Artikel genau wie angegeben.'); })
      .then(function(res){
        var out = JSON.parse(res.response.text()).items || [], p = {}, n = 0;
        out.forEach(function(x){
          var k = catKey(String(x.name || '')), c = cat[k], cc = cats.filter(function(z){ return z.toLowerCase() === String(x.cat || '').toLowerCase(); })[0];
          if (c && cc && !c.cat){ c.cat = cc; p['catalog.' + k + '.cat'] = cc; n++; }
          var kp = known.filter(function(z){ return z.toLowerCase() === String(x.product || '').toLowerCase(); })[0];
          if (c && kp && !c.pr){ c.pr = kp; p['catalog.' + k + '.pr'] = kp; n++; }
        });
        if (n){ push(l, p); save(); render(); }
        return n;
      });
  }
  // Products: remembered articles with the same catalog.<key>.pr are variants (flavours, brands) of one product.
  function products(l){
    var cat = l.catalog || {}, out = {};
    Object.keys(cat).forEach(function(k){ var pr = (cat[k].pr || '').trim(); if (pr) (out[pr.toLowerCase()] = out[pr.toLowerCase()] || {n: pr, keys: []}).keys.push(k); });
    // one sort is enough (v139), unless that sort is named like the product itself
    Object.keys(out).forEach(function(x){ if (out[x].keys.length < 2 && cat[out[x].keys[0]].n.trim().toLowerCase() === x) delete out[x]; });
    return out;
  }
  function prodOf(l, n){ var c = (l.catalog || {})[catKey(n)], ps = products(l); return c && c.pr && ps[c.pr.toLowerCase()] ? ps[c.pr.toLowerCase()] : null; }
  function variants(l, pr){ var p = products(l)[String(pr).toLowerCase()]; return p ? p.keys.map(function(k){ return l.catalog[k]; }) : []; }
  function cheapest(vs){ var ps = vs.filter(function(c){ return typeof c.p === 'number'; }); return ps.length > 1 ? Math.min.apply(null, ps.map(function(c){ return c.p; })) : null; }
  // sorte (optional): the wanted sort goes into the note of the product entry ("Alpenmilch, Hafermilch").
  function addGeneric(l, pr, sorte){
    var ex = l.items.filter(function(i){ return !i.d && i.gen && i.n.toLowerCase() === pr.toLowerCase(); })[0], any = 'egal welche Sorte';
    if (ex){
      ex.q = qty(ex) + 1;
      if (sorte){ var ns = !ex.note || ex.note === any ? [] : ex.note.split(', '); if (ns.indexOf(sorte) < 0) ns.push(sorte); ex.note = ns.join(', '); }
      pushItem(l, ex);
    } else {
      var cc = l.catalog || {}, v = variants(l, pr)[0] || Object.keys(cc).map(function(x){ return cc[x]; }).filter(function(c){ return (c.pr || '').toLowerCase() === pr.toLowerCase(); })[0];
      var g = groupFor(l, v && v.g);
      ex = {id: uid('i'), g: g.id, n: pr, note: sorte || any, p: null, d: false, o: Date.now(), a: '', q: 1, gen: true};
      l.items.push(ex); pushItem(l, ex); logAct(l, 'add', [ex.n]);
    }
    changed(); toast('„' + pr + '“ (' + (sorte || any) + ') auf der Liste');
  }
  function autoProd(l){ return aiRetry(function(){ return autoProd1(l); }); }
  function autoProd1(l){
    var cat = l.catalog || {}, keys = Object.keys(cat).filter(function(k){ return !cat[k].pr; }).slice(0, 150), known = Object.keys(products(l)).map(function(x){ return products(l)[x].n; });
    if (!keys.length) return Promise.resolve(0);
    return aiModel(function(S){ return S.object({properties: {items: S.array({items: S.object({properties: {name: S.string(), product: S.string()}, optionalProperties: ['product']})})}}); })
      .then(function(m){ return m.generateContent('Fasse Artikel zusammen, die Sorten, Geschmacksrichtungen, Größen oder Marken desselben Produkts sind ' +
        '(z. B. verschiedene Milch-Marken → „Milch“, Monster Ultra White und Mango Loco → „Monster Energy“). product = kurzer allgemeiner Produktname, ' +
        'nur wenn mindestens ein anderer Artikel dazugehört oder er zu einem dieser vorhandenen Produkte passt: ' + JSON.stringify(known) + '; sonst leer. ' +
        'Artikel: ' + JSON.stringify(keys.map(function(k){ return cat[k].n; })) + '. name = der Artikel genau wie angegeben.'); })
      .then(function(res){
        var out = JSON.parse(res.response.text()).items || [], p = {}, n = 0;
        out.forEach(function(x){
          var k = catKey(String(x.name || '')), c = cat[k], pr = String(x.product || '').trim().slice(0, 40);
          if (c && pr && !c.pr){ c.pr = pr; p['catalog.' + k + '.pr'] = pr; n++; }
        });
        if (n){ push(l, p); changed(); }
        return n;
      });
  }
  // Variant picker: "add" from a product tile / Zuhause, "tick" when a generic entry is ticked.
  var varPick = null;
  function varSheet(l){
    var vs = variants(l, varPick.pr).slice().sort(function(a, b){ return (typeof a.p === 'number' ? a.p : 1e9) - (typeof b.p === 'number' ? b.p : 1e9) || a.n.localeCompare(b.n, 'de'); });
    var low = cheapest(vs), it = varPick.id ? l.items.filter(function(x){ return x.id === varPick.id; })[0] : null;
    var close = function(){ varPick = null; render(); };
    var pick = function(c){
      if (it){
        logAct(l, 'done', [c.n]); it.vr = c.n; it.d = true; if (it.p === null && typeof c.p === 'number') it.p = c.p;
        pushItem(l, it); homeBought(l, c.n);
      } else togglePick(l, {n: c.n, g: c.g, p: c.p});
      varPick = null; changed();
    };
    return h('div', null, [h('div', {class:'backdrop', onclick: close}),
      h('div', {class:'addsheet', role:'dialog', 'aria-label':'Sorte wählen'}, [
        h('div', {class:'sheethead'}, [h('h3', {text: it ? 'Welche Sorte war es?' : varPick.pr}), h('button', {type:'button', class:'ghost', text:'Schließen', onclick: close})]),
        h('div', {class:'varlist'}, vs.map(function(c){
          var on = !it && !!openItem(l, c.n);
          return h('button', {type:'button', class:'varbtn' + (on ? ' on' : ''), onclick: function(){ pick(c); }}, [h('span', {class:'vn', text: c.n}),
            h('span', {class:'vp'}, [typeof c.p === 'number' ? h('b', {text: euro(c.p)}) : null, low !== null && c.p === low ? h('span', {class:'best', text:'günstigste'}) : null,
              on ? h('span', {class:'onlist', text:'auf der Liste'}) : null])]);
        })),
        h('button', {type:'button', class:'varbtn gen', onclick: function(){
          if (it){ it.d = true; pushItem(l, it); varPick = null; changed(); } else { varPick = null; addGeneric(l, vs[0] ? vs[0].pr : ''); }
        }}, [h('span', {class:'vn', text: it ? 'Ohne Sorte abhaken' : 'Egal welche Sorte'})])])]);
  }
  function setCat(l, k, v){
    var c = l.catalog[k]; c.cat = v;
    var p = {}; p['catalog.' + k + '.cat'] = v; push(l, p); changed();
  }
  // Home stock: every remembered entry has a state; "leer" puts it on the list, buying it (tick / receipt) resets it.
  // homeView[list id]: true = Zuhause, 'rec' = Rezepte, 'plan' = Wochenplan; homeOn = any of the two (they hide the list, progress and receipts).
  var homeView = {}, recOpen = null, recEdit = null, recPor = {}, homeRen = null, homeEdit = null, homePr = null, cook = null, homeFreeze = null, planWeek = 0, aisleEdit = null, planInfo = {};
  var homeDrop = null;   // {l, fn}: Zuhause article dropped on the "Einkaufsliste" tab (set by homeList)
  var prodPick = null;   // {l, groups: [{n, old, keys, on}]}: sort suggestions without AI, ticked ones become sorts of n
  function prodPickSheet(l){
    var cat = l.catalog || {}, gs = prodPick.groups, close = function(){ prodPick = null; render(); };
    var apply = function(){
      var p = {}, n = 0;
      gs.forEach(function(g){
        var pr = g.n.trim().slice(0, 40); if (!pr) return;
        g.on.forEach(function(k){ if (cat[k] && !cat[k].pr){ cat[k].pr = pr; p['catalog.' + k + '.pr'] = pr; n++; } });
      });
      prodPick = null;
      if (n){ push(l, p); changed(); toast(n + ' Sorten verknüpft'); } else render();
    };
    return h('div', null, [h('div', {class:'backdrop', onclick: close}),
      h('div', {class:'addsheet', role:'dialog', 'aria-label':'Sorten zusammenfassen'}, [h('div', {class:'add'}, [
        h('div', {class:'sheethead'}, [h('h3', {text:'Sorten zusammenfassen'}), h('button', {type:'button', class:'ghost', text:'Schließen', onclick: close})]),
        h('p', {class:'hint', text: gs.length ? 'Ohne KI gefunden – Produktname änderbar, abwählen, was nicht dazugehört:' : 'Ohne KI nichts gefunden.'}),
        h('div', {class:'catpick'}, [].concat.apply([], gs.map(function(g, gi){
          return [h('input', {class:'prodname', value: g.n, maxlength:'40', 'aria-label':'Produktname', oninput: function(e){ g.n = e.target.value; }}),
            g.old ? h('small', {class:'hint', text:'vorhandenes Produkt'}) : null]
            .concat(g.keys.map(function(k, ki){
              var id = 'pp-' + gi + '-' + ki;
              return h('label', {class:'catpickrow', for: id}, [h('span', {text: cat[k].n}), h('input', {type:'checkbox', id: id, checked: g.on.indexOf(k) >= 0, onchange: function(e){
                g.on = g.on.filter(function(x){ return x !== k; }); if (e.target.checked) g.on.push(k); }})]);
            }));
        }))),
        gs.length ? h('button', {type:'button', text:'Übernehmen', onclick: apply}) : null,
        RECAPTCHA_KEY ? h('button', {type:'button', class:'ghost', text: gs.length ? 'Übernehmen, Rest mit KI zusammenfassen' : 'Mit KI zusammenfassen', onclick: function(e){
          if (gs.length) apply(); else prodPick = null;
          var b = e.target; b.disabled = true; b.textContent = 'KI fasst zusammen …';
          autoProd(l).then(function(n){ toast(n ? n + ' Artikel von der KI verknüpft' : 'KI hat nichts gefunden'); render(); }, function(err){ toast('Nicht zusammengefasst (' + aiErr(err) + ')'); render(); });
        }}) : null])])]);
  }
  var catPick = null;    // {l, keys}: the articles of one "einsortieren" run; unknown ones on top, the sorted ones below to check
  function catPickSheet(l){
    var cat = l.catalog || {}, all = catPick.keys.filter(function(k){ return cat[k]; }), cats = catList(l);
    var open = all.filter(function(k){ return !cat[k].cat; }), done = all.filter(function(k){ return cat[k].cat; });
    var close = function(){ catPick = null; render(); };
    if (!all.length){ catPick = null; return null; }
    var rowOf = function(k){
      return h('label', {class:'catpickrow'}, [h('span', {text: cat[k].n}), h('select', {class:'catsel', 'aria-label':'Kategorie von ' + cat[k].n, onchange: function(e){ setCat(l, k, e.target.value); }},
        [h('option', {value:'', text:'Kategorie …'})].concat(cats.map(function(x){ return h('option', {value: x, text: x, selected: cat[k].cat === x}); })))]);
    };
    return h('div', null, [h('div', {class:'backdrop', onclick: close}),
      h('div', {class:'addsheet', role:'dialog', 'aria-label':'Kategorien zuordnen'}, [h('div', {class:'add'}, [
        h('div', {class:'sheethead'}, [h('h3', {text:'Einsortieren'}), h('button', {type:'button', class:'ghost', text:'Fertig', onclick: close})]),
        h('div', {class:'catpick'}, (open.length ? [h('h4', {text: open.length + ' unbekannt'})].concat(open.map(rowOf)) : [])
          .concat(done.length ? [h('h4', {text: done.length + ' einsortiert – bei Bedarf ändern'})].concat(done.map(rowOf)) : [])),
        open.length && RECAPTCHA_KEY ? h('button', {type:'button', text:'Unbekannte mit KI einsortieren (' + open.length + ')', onclick: function(e){
          e.target.disabled = true; e.target.textContent = 'KI sortiert ein …';
          autoCat(l, open).then(function(n){ toast(n + ' von ' + open.length + ' einsortiert'); render(); },
            function(err){ toast('Nicht einsortiert (' + aiErr(err) + ')'); render(); });
        }}) : null])])]);
  }
  function homeOn(l){ return rem(l) && !!homeView[l.id]; }
  function recOn(l){ return rem(l) && homeView[l.id] === 'rec'; }
  function planOn(l){ return rem(l) && homeView[l.id] === 'plan'; }
  function homeBought(l, n){
    var k = catKey(n), c = (l.catalog || {})[k];
    if (!c || (!c.st && c.sd)) return;
    c.st = ''; c.sd = true; var p = {}; p['catalog.' + k + '.st'] = ''; p['catalog.' + k + '.sd'] = true; push(l, p);
  }
  // Renaming moves the entry to its new key; open list entries with the old name follow. An existing name is not overwritten.
  function renameHome(l, k, t){
    homeRen = null; t = String(t || '').trim();
    var cat = l.catalog || {}, c = cat[k], nk = catKey(t);
    if (!c || !t || t === c.n) return render();
    if (nk !== k && cat[nk]){ toast('„' + cat[nk].n + '“ gibt es schon'); return render(); }
    var old = c.n, p = {}; c.n = t;
    if (nk === k) p['catalog.' + k + '.n'] = t;
    else { delete cat[k]; cat[nk] = c; p['catalog.' + k] = DEL; p['catalog.' + nk] = c; }
    l.items.forEach(function(i){ if (!i.bid && i.n === old){ i.n = t; p['items.' + i.id + '.n'] = t; } });
    push(l, p); changed('Umbenannt in „' + t + '“');
  }
  function setHome(l, k, patch){
    var c = l.catalog[k], p = {};
    for (var f in patch){ c[f] = patch[f]; p['catalog.' + k + '.' + f] = patch[f]; }
    push(l, p);
    var low = 'hm' in patch || 'min' in patch ? belowMin(l, k) : '';
    changed(low ? '„' + low + '“ ist unter dem Mindestbestand – auf die Liste gesetzt' : '');
  }
  // Minimum stock (catalog.<key>.min, pieces): below it the article goes on the shopping list by itself, once.
  function belowMin(l, k){
    var c = (l.catalog || {})[k], n = c && homeCnt(c);
    if (!c || !(c.min > 0) || n === null || n >= c.min || openItem(l, c.n)) return '';
    var g = l.groups.filter(function(x){ return x.id === c.g; })[0] || l.groups[0];
    if (!g){ g = {id: uid('g'), t: 'Allgemein'}; l.groups.push(g); push(l, {groups: groupsDoc(l)}); }
    var ni = {id: uid('i'), g: g.id, n: c.n, note: 'Mindestbestand ' + c.min + ' Stk.', p: typeof c.p === 'number' ? c.p : null, d: false, o: Date.now(), a: '', q: 1};
    l.items.push(ni); pushItem(l, ni); logAct(l, 'add', [ni.n]);
    return c.n;
  }
  // Stock at home: hm = pieces, sm + su = size of one piece (e.g. 2 × 1 l). Older entries kept a total amount in hm + hu.
  // At home for sure: pieces counted, 'Wenig', or confirmed (sd) by Da, ticking, a receipt or adding it by hand.
  // An entry that only came from the list (older ones stood on 'Da' without anyone saying so) counts as unknown.
  function knownHome(c){ return c.st !== 'out' && (homeCnt(c) > 0 || c.st === 'low' || !!c.sd); }
  function homeCnt(c){ return c.hu ? (c.hm > 0 ? 1 : c.hm === 0 ? 0 : null) : typeof c.hm === 'number' ? c.hm : null; }
  function homeSize(c){ return c.sm > 0 ? {m: c.sm, u: c.su || ''} : c.hu && c.hm > 0 ? {m: c.hm, u: c.hu} : null; }
  function sizeText(z){ return z ? String(Math.round(z.m * 1000) / 1000).replace('.', ',') + (z.u ? ' ' + z.u : '') : ''; }
  function parseSize(t){ var m = /^\s*([\d]+(?:[.,]\d+)?)\s*([a-zA-Zä.]*)\s*$/.exec(String(t || '')); if (!m) return null; var v = parseFloat(m[1].replace(',', '.')); return v > 0 ? {m: v, u: normUnit(m[2])} : null; }
  // A count change also moves an old total amount into the size, so nothing is lost.
  function countPatch(c, v){ var z = homeSize(c), pt = {hm: v, hu: ''}; if (z && !(c.sm > 0)){ pt.sm = z.m; pt.su = z.u; } return pt; }
  // Receipt saved: pieces are added, the size taken over, the entry counts as "Da".
  function homeAdd(l, n, q, z, p){
    var k = catKey(n), c = (l.catalog || {})[k]; if (!c) return;
    // pk = pieces in one purchase (1 × Popcorn = 3 bags); a size from the receipt is then for the whole pack
    var pk = c.pk > 1 ? c.pk : 1;
    if (z && pk > 1) z = c.sm > 0 ? null : {m: Math.round(z.m / pk * 100) / 100, u: z.u};
    var pt = countPatch(c, Math.round(((homeCnt(c) || 0) + q * pk) * 100) / 100); pt.st = ''; pt.sd = true;
    if (z){ pt.sm = z.m; pt.su = z.u; }
    for (var f in pt){ c[f] = pt[f]; p['catalog.' + k + '.' + f] = pt[f]; }
  }
  // "Leer" also sets the amount at home to 0.
  function setStock(l, k, st){ var c = l.catalog[k]; setHome(l, k, st === 'out' ? Object.assign(countPatch(c, 0), {st: st, sd: false}) : {st: st, sd: true}); }
  function homeList(l){
    var cat = l.catalog || {}, keys = Object.keys(cat), cats = catList(l);
    // New article by hand: it counts as "Da"; amount, size and category are set in its row (category also by the AI).
    var ni = h('input', {id:'home-new', placeholder:'Neuer Artikel, z. B. Reis', 'aria-label':'Neuer Artikel für Zuhause', maxlength:'120', autocomplete:'off'});
    var newForm = h('form', {class:'add row homenew', onsubmit: function(e){
      e.preventDefault(); var n = ni.value.trim(); if (!n) return;
      if (cat[catKey(n)]){ toast('„' + cat[catKey(n)].n + '“ gibt es schon'); return; }
      remember(l, {n: n, p: null, g: ''}, true, true);
      if (!(l.catalog || {})[catKey(n)]){ toast('„' + n + '“ ist ein Produkt mit Sorten – bitte die Sorte eintragen'); return; }
      lsSet(KEY + ':homef', 'all'); changed('„' + n + '“ angelegt'); var f = $('home-new'); if (f) f.focus();
    }}, [ni, h('button', {type:'submit', text:'Anlegen'})]);
    if (!keys.length) return [newForm, h('p', {class:'hint', text:'Noch keine gemerkten Einträge. Alles, was du einkaufst, erscheint hier – oder lege oben einen an.'})];
    var order = [['out', 'Leer'], ['low', 'Wenig'], ['', 'Da']], none = keys.filter(function(k){ return !cat[k].cat; });
    // Local first (keywords, own assignments); the unknown rest opens a sheet: pick by hand, or hand it to the AI.
    var top = none.length ? [h('button', {type:'button', class:'ghost catai', text: none.length + ' ohne Kategorie – einsortieren', onclick: function(){
      var rest = localCat(l, none);
      catPick = {l: l, keys: none};
      changed(); toast((none.length - rest.length) + ' von ' + none.length + ' ohne KI einsortiert');
    }})] : [];
    var prods = products(l), prodNames = Object.keys(prods).map(function(x){ return prods[x].n; });
    var allPr = keys.map(function(k){ return (cat[k].pr || '').trim(); }).filter(function(x, i, a){ return x && a.map(function(y){ return y.toLowerCase(); }).indexOf(x.toLowerCase()) === i; }).sort(function(a, b){ return a.localeCompare(b, 'de'); });
    // Sort order per phone: status (default), name, amount at home, last bought, most often bought.
    var hs = lsGet(KEY + ':homesort') || 'st', byName = function(a, b){ return cat[a].n.localeCompare(cat[b].n, 'de'); };
    var hmOf = function(k){ var n = homeCnt(cat[k]); return n !== null ? n : cat[k].st === 'out' ? 0 : Infinity; };
    // st = Da, Wenig, unknown, Leer (default); out = Leer zuerst
    var stOf = function(k){ var c = cat[k]; return c.st === 'out' ? 3 : c.st === 'low' ? 1 : knownHome(c) ? 0 : 2; };
    var baseRank = function(a, b){
      return hs === 'name' ? byName(a, b) : hs === 'hm' ? hmOf(a) - hmOf(b) || byName(a, b) : hs === 'new' ? (cat[b].t || 0) - (cat[a].t || 0) || byName(a, b)
        : hs === 'often' ? (cat[b].c || 0) - (cat[a].c || 0) || byName(a, b) : hs === 'out' ? stOf(b) - stOf(a) || byName(a, b) : stOf(a) - stOf(b) || byName(a, b); };
    // Filter per phone: stock state or "on the list", plus one category ('~' = without category).
    var compact = lsGet(KEY + ':homecompact') !== '0';
    var hf = lsGet(KEY + ':homef') || 'have', hc = lsGet(KEY + ':homecat') || '';
    var baseFm = function(k){ var c = cat[k]; return hf === 'have' ? c.st !== 'out' : hf === 'out' ? c.st === 'out' : hf === 'low' ? c.st === 'low' : hf === 'ok' ? knownHome(c) && !c.st : hf === 'list' ? !!openItem(l, c.n) : true; };
    // Order and filter stay frozen while you edit; they apply again on "Neu sortieren", another sort/filter or after leaving "Zuhause".
    var fk = l.id + '|' + hs + '|' + hf + '|' + hc + '|' + compact;
    if (!homeFreeze || homeFreeze.k !== fk){
      homeFreeze = {k: fk, pos: {}, vis: {}};
      keys.slice().sort(baseRank).forEach(function(k, i){ homeFreeze.pos[k] = i; if (baseFm(k)) homeFreeze.vis[k] = true; });
    }
    var pos = homeFreeze.pos, vis = homeFreeze.vis;
    // articles new since the freeze go to the end
    var stRank = function(a, b){ var pa = pos[a], pb = pos[b]; return pa !== undefined && pb !== undefined ? pa - pb : pa !== undefined ? -1 : pb !== undefined ? 1 : baseRank(a, b); };
    var fm = function(k){ return !!vis[k] || baseFm(k); };
    var stale = keys.some(function(k){ return vis[k] && !baseFm(k); }) || keys.slice().sort(baseRank).some(function(k, i, a){ return i && stRank(a[i - 1], k) > 0; });
    var pill = function(label, key, val, opts){ return h('select', {class:'condsel', 'aria-label': label, onchange: function(e){ lsSet(KEY + key, e.target.value); render(); }},
      opts.map(function(o){ return h('option', {value: o[0], text: o[1], selected: val === o[0]}); })); };
    top.unshift(h('div', {class:'chips homechips', role:'group', 'aria-label':'Filter'},
      [['have', 'Vorhanden'], ['all', 'Alle'], ['ok', 'Da'], ['low', 'Wenig'], ['out', 'Leer'], ['list', 'Auf der Liste']].map(function(o){
        return h('button', {class:'chip', type:'button', 'aria-pressed': String(hf === o[0]), text: o[1], onclick: function(){ lsSet(KEY + ':homef', o[0]); render(); }});
      }).concat([pill('Nach Kategorie filtern', ':homecat', hc, [['', 'Alle Kategorien']].concat(cats.map(function(x){ return [x, x]; }), [['~', 'Ohne Kategorie']])),
        pill('Sortieren', ':homesort', hs, [['st', '↕ Da zuerst'], ['out', '↕ Leer zuerst'], ['name', '↕ Name A–Z'], ['hm', '↕ Menge, wenig zuerst'], ['new', '↕ Zuletzt gekauft'], ['often', '↕ Am häufigsten gekauft']])])));
    // Swipe left per phone: "out" = empty the article (default), "sort" = the exact sort to the list.
    var sw = lsGet(KEY + ':homeswipe') || 'out';
    if (compact) top[0].appendChild(pill('Wischen nach links', ':homeswipe', sw, [['out', '← Leeren'], ['sort', '← Genaue Sorte']]));
    if (stale) top[0].appendChild(h('button', {class:'chip', type:'button', text:'↻ Neu sortieren', onclick: function(){ homeFreeze = null; render(); }}));
    top.splice(1, 0, newForm);
    // Suggestions without AI first, in a sheet to check; the AI only from there.
    if (keys.length > 1) top.push(h('button', {type:'button', class:'ghost catai', text:'Sorten zusammenfassen', onclick: function(){
      prodPick = {l: l, groups: suggestProds(l).map(function(g){ return {n: g.n, old: g.old, keys: g.keys, on: g.keys.slice()}; })}; render();
    }}));
    var homeOf = function(k){ var p = cat[k].pr && prods[cat[k].pr.toLowerCase()]; return p ? cat[p.keys.slice().sort(stRank)[0]].cat : cat[k].cat; };
    // Product head (name, sorts, total, "+ egal welche"), shared by the detailed and the compact list.
    var prodHead = function(p, cls, compact){
      var cs = p.keys.map(function(k){ return cat[k]; });
      var known = cs.filter(function(c){ return homeCnt(c) !== null; }), total = known.length ? known.reduce(function(s, c){ return s + homeCnt(c); }, 0) : null;
      var allOut = cs.every(function(c){ return c.st === 'out'; }), anyLow = cs.some(function(c){ return c.st; });
      var onGen = l.items.some(function(i){ return !i.d && i.gen && i.n.toLowerCase() === p.n.toLowerCase(); });
      return {out: allOut, el: h('div', {class: cls}, [h('div', drag(p.keys[0], {class:'name'}, true), [h('b', {text: p.n}), h('span', {class:'pmeta', text: ' · ' + cs.length + ' Sorten' +
          (total !== null ? ' · ' + String(Math.round(total * 100) / 100).replace('.', ',') + ' Stk. gesamt' : '') + (allOut ? ' · leer' : anyLow ? ' · knapp' : '')})]),
        onGen ? h('span', {class:'onlist', text:'auf der Liste'}) : compact ? null : h('button', {type:'button', class:'tolist', text:'+ egal welche', onclick: function(){ addGeneric(l, p.n); }})])};
    };
    var prodBlock = function(p){
      var hd = prodHead(p, 'prodhead');
      return h('div', {class:'prod' + (hd.out ? ' st-out' : '')}, [hd.el].concat(p.keys.slice().sort(stRank).filter(fm).map(function(k){ return homeRow(k, true); })));
    };
    var compactProd = function(p){
      var hd = prodHead(p, 'prodhead cphead', true);
      return h('div', {class:'cprod' + (hd.out ? ' st-out' : '')}, [slide(hd.el, false, function(dir){ if (dir === 'l' && sw === 'out') empty(p.keys, p.n); else addGeneric(l, p.n); }, null,
          sw === 'out' ? {r: 'Auf die Einkaufsliste', l: 'Alle Sorten leeren'} : null)]
        .concat(p.keys.slice().sort(stRank).filter(fm).map(function(k){ return compactRow(k, true); })));
    };
    // To the shopping list: a sort adds its product with the sort as note, anything else itself.
    // exact: the article itself, not its product (swipe to the left).
    function toList(k, head, exact){
      // a product set on the article counts even with only one sort so far
      var c = cat[k], p = !exact && c.pr && (prods[c.pr.toLowerCase()] || {n: c.pr.trim()});
      // the note drops the product word: "Apfel Pink Lady" under Apfel → "Pink Lady" ("Hafermilch" stays whole)
      var s = p && c.n.replace(new RegExp('(^|\\s)' + p.n.replace(/[.*+?^${}()|[\]\\]/g, '\\$&') + '(?=\\s|$)', 'i'), ' ').replace(/\s+/g, ' ').trim();
      if (p) addGeneric(l, p.n, head ? '' : s || c.n); else takeOver(l, c);
    }
    homeDrop = {l: l, fn: toList};
    // Swipe left in "out" mode: amount 0 and "Leer", with "Rückgängig" in the toast.
    function empty(ks, n){
      ks = ks.filter(function(x){ return cat[x].st !== 'out' || homeCnt(cat[x]) !== 0; });
      if (!ks.length){ toast('„' + n + '“ ist schon leer'); return; }
      var old = {};
      ks.forEach(function(x){
        var c = cat[x], pt = Object.assign(countPatch(c, 0), {st: 'out', sd: false}), o = {};
        for (var f in pt) o[f] = c[f] === undefined ? null : c[f];
        old[x] = o; setStock(l, x, 'out');
      });
      toast('„' + n + '“ geleert', function(){ Object.keys(old).forEach(function(x){ if (l.catalog[x]) setHome(l, x, old[x]); }); });
    }
    // Compact rows on the phone: swipe right = to the shopping list, left = empty or exact sort (with a mouse: double click or drag onto the tab).
    // Touch and pen swipe; a mouse drags to a category instead, so for touch and pen the row is not draggable.
    // act(dir): 'r' = swiped right (or double click), 'l' = left; labels = {r, l} shown behind the row.
    function slide(el, inProd, act, cancel, labels){
      labels = labels || {r: 'Auf die Einkaufsliste', l: 'Auf die Einkaufsliste'};
      // Shift + double click = like swiping left (the exact sort)
      if (fine) el.addEventListener('dblclick', function(e){ e.preventDefault(); if (cancel) cancel(); act(e.shiftKey ? 'l' : 'r'); });
      var x0 = 0, y0 = 0, dx = 0, w = 0, on = false, mouse = false;
      var wrap = h('div', {class:'hswipe' + (inProd ? ' cvar' : '')}, [h('div', {class:'hbg', 'aria-hidden':'true'}, [h('span', {class:'r', text: labels.r}), h('span', {class:'l', text: labels.l})]), el]);
      el.addEventListener('pointerdown', function(e){
        mouse = e.pointerType === 'mouse';
        var d = e.target.closest && e.target.closest('[draggable]'); if (d && fine) d.draggable = mouse;
        x0 = e.clientX; y0 = e.clientY; dx = 0; on = false; w = el.offsetWidth || 300;
      });
      el.addEventListener('pointermove', function(e){
        if (mouse || (e.pointerType !== 'touch' && !e.buttons)) return;
        var mx = e.clientX - x0, my = e.clientY - y0;
        if (!on && Math.abs(mx) > 16 && Math.abs(mx) > Math.abs(my) * 1.5){ on = true; if (cancel) cancel(); el.classList.add('dragging'); try { el.setPointerCapture(e.pointerId); } catch(err){} }
        if (!on) return;
        dx = mx; el.style.transform = 'translateX(' + dx + 'px)';
        wrap.classList.toggle('right', dx > 0); wrap.classList.toggle('armed', Math.abs(dx) > w * 0.35);
      });
      var end = function(e){
        if (!on) return;
        on = false; blockUntil = Date.now() + 400;
        el.classList.remove('dragging'); el.style.transform = ''; wrap.classList.remove('armed');
        if (e.type !== 'pointercancel' && Math.abs(dx) > w * 0.35) act(dx > 0 ? 'r' : 'l');
      };
      el.addEventListener('pointerup', end); el.addEventListener('pointercancel', end);
      return wrap;
    }
    // Drag and drop to another category, only with a mouse (on the phone a long press stays "edit").
    var fine = !!(window.matchMedia && matchMedia('(pointer:fine)').matches);
    // head: a product head (on the "Einkaufsliste" tab it adds the product without a sort).
    function drag(k, attrs, head){
      if (!fine) return attrs;
      attrs.draggable = 'true';
      attrs.ondragstart = function(e){
        e.stopPropagation(); e.dataTransfer.setData('text/plain', 'home:' + k + (head ? '#p' : '')); e.dataTransfer.effectAllowed = 'move';
        // Empty categories appear only while dragging; a DOM change inside dragstart would cancel the drag.
        setTimeout(function(){ document.body.classList.add('homedrag'); }, 0);
      };
      attrs.ondragend = function(){ document.body.classList.remove('homedrag'); };
      return attrs;
    }
    // A product moves with all its sorts, otherwise it would stay where its first sort is.
    function moveCat(k, cn){
      var p = cat[k].pr && prods[cat[k].pr.toLowerCase()], ks = p ? p.keys : [k], pt = {};
      if (ks.every(function(x){ return (cat[x].cat || '') === cn; })) return;
      ks.forEach(function(x){ cat[x].cat = cn; pt['catalog.' + x + '.cat'] = cn; });
      push(l, pt); changed('„' + (p ? p.n : cat[k].n) + '“ → ' + (cn || 'Ohne Kategorie'));
    }
    // Categories with the most entries come first.
    var sections = cats.concat(['']).filter(function(cn){ return !hc || (hc === '~' ? !cn : cn === hc); }).map(function(cn){
      var inCat = function(k){ var hk = homeOf(k); return cn ? hk === cn : cats.indexOf(hk) < 0; };
      var single = keys.filter(function(k){ return inCat(k) && fm(k) && !(cat[k].pr && prods[cat[k].pr.toLowerCase()]); }).sort(stRank);
      var blocks = Object.keys(prods).filter(function(x){ return inCat(prods[x].keys[0]) && prods[x].keys.some(fm); }).map(function(x){ return prods[x]; })
        .sort(function(a, b){ return stRank(a.keys.slice().sort(stRank)[0], b.keys.slice().sort(stRank)[0]); });
      var empty = !single.length && !blocks.length;
      if (empty && !fine) return null;
      var knapp = single.concat([].concat.apply([], blocks.map(function(p){ return p.keys; }))).filter(function(k){ return cat[k].st; }).length;
      var n = empty ? -1 : single.length + blocks.reduce(function(s, p){ return s + p.keys.filter(fm).length; }, 0);
      var sec = h('section', fine ? {class: empty ? 'emptycat' : null,
        ondragover: function(e){ e.preventDefault(); e.dataTransfer.dropEffect = 'move'; sec.classList.add('dropon'); },
        ondragleave: function(e){ if (!sec.contains(e.relatedTarget)) sec.classList.remove('dropon'); },
        ondrop: function(e){ e.preventDefault(); sec.classList.remove('dropon'); document.body.classList.remove('homedrag');
          var d = e.dataTransfer.getData('text/plain'), k = d.slice(5).split('#')[0];
          if (d.slice(0, 5) === 'home:' && cat[k]) moveCat(k, cn); }} : null,
        empty ? [h('h2', null, [h('span', {text: cn || 'Ohne Kategorie'}), h('span', {text: 'leer'})]), h('div', {class:'empty', text:'Hierher ziehen'})]
        : [h('h2', null, [h('span', {text: cn || 'Ohne Kategorie'}), h('span', {text: knapp + ' knapp'})]),
        // Compact: a product sorts by its first sort, its sorts are indented below the head.
        h('div', {class:'list'}, compact ? blocks.map(function(p){ return {k: p.keys.filter(fm).sort(stRank)[0], p: p}; }).concat(single.map(function(k){ return {k: k}; }))
            .sort(function(a, b){ return stRank(a.k, b.k); }).map(function(u){ return u.p ? compactProd(u.p) : compactRow(u.k, false); })
          : blocks.map(prodBlock).concat(single.map(function(k){ return homeRow(k, false); })))]);
      return {n: n, el: sec};
    }).filter(Boolean).sort(function(a, b){ return b.n - a.n; }).map(function(x){ return x.el; });
    function homeRow(k, inProd){
      var c = cat[k], on = !!openItem(l, c.n);
      // Product: a real choice list of all products in use, plus "Neues Produkt …" (then a text field)
      var pin = homePr === k ? h('input', {id:'home-pr', class:'prin', 'aria-label':'Neues Produkt für ' + c.n, placeholder:'Neues Produkt …', value: '', maxlength:'40',
          onkeydown: function(e){ if (e.key === 'Enter'){ e.preventDefault(); e.target.blur(); } else if (e.key === 'Escape'){ homePr = null; render(); } },
          onblur: function(e){ homePr = null; var v = e.target.value.trim(); if (v) setHome(l, k, {pr: v}); else render(); }})
        : h('select', {class:'catsel prin', 'aria-label':'Produkt von ' + c.n, onchange: function(e){
            if (e.target.value === '~new'){ homePr = k; render(); var f = document.getElementById('home-pr'); if (f) f.focus(); } else setHome(l, k, {pr: e.target.value}); }},
          [h('option', {value:'', text:'Produkt …'})].concat(allPr.map(function(x){ return h('option', {value: x, text: x, selected: (c.pr || '').toLowerCase() === x.toLowerCase()}); }),
            [h('option', {value:'~new', text:'+ Neues Produkt …'})]));
      var cs = inProd ? null : h('select', {class:'catsel', 'aria-label':'Kategorie von ' + c.n, onchange: function(e){ setCat(l, k, e.target.value); }},
        [h('option', {value:'', text:'Kategorie …'})].concat(cats.map(function(x){ return h('option', {value: x, text: x, selected: c.cat === x}); })));
      // Pieces at home (stepper; 0 counts as empty, more than 0 as "da" again) and the size of one piece.
      var hm = homeCnt(c), z = homeSize(c);
      var setCnt = function(v){
        var pt = countPatch(c, v);
        if (v === 0) pt.st = 'out'; else if (v > 0 && c.st === 'out') pt.st = '';
        setHome(l, k, pt);
      };
      // pieces may be fractions: 0,7 Stk. à 100 g = 70 g left; −/+ keeps the fraction
      var step = function(d){ setCnt(Math.max(0, Math.round(((hm || 0) + d) * 100) / 100)); };
      var amt = h('input', {class:'hmin', type:'number', inputmode:'decimal', min:'0', step:'any', value: hm !== null ? String(hm) : '', placeholder:'–',
        'aria-label':'Stück zuhause ' + c.n, onchange: function(e){ var v = parseFloat(String(e.target.value).replace(',', '.')); if (isNaN(v)) setHome(l, k, countPatch(c, null)); else setCnt(Math.max(0, v)); }});
      var szIn = h('input', {class:'hmin hsz', type:'number', inputmode:'decimal', min:'0', step:'any', value: z ? String(z.m) : '', placeholder:'Größe',
        'aria-label':'Größe pro Stück ' + c.n, onchange: function(e){ var v = parseFloat(e.target.value); setHome(l, k, v > 0 ? {sm: v, su: z ? z.u : 'g', hu: '', hm: hm} : {sm: null, su: ''}); }});
      var un = h('select', {class:'catsel hu', 'aria-label':'Einheit der Größe ' + c.n, onchange: function(e){ setHome(l, k, z ? {sm: z.m, su: e.target.value, hu: '', hm: hm} : {su: e.target.value}); }},
        ['g', 'kg', 'ml', 'l', 'Stk.'].map(function(u){ return h('option', {value: u, text: u, selected: (z ? z.u : c.su || 'g') === u}); }));
      return h('div', {class:'home st-' + (c.st || 'ok') + (inProd ? ' variant' : '')}, [
        h('div', {class:'hrow'}, [homeRen === k ? h('input', {id:'home-ren', class:'bname', value: c.n, maxlength:'120', 'aria-label':'Neuer Name für ' + c.n,
            onkeydown: function(e){ if (e.key === 'Enter'){ e.preventDefault(); e.target.blur(); } else if (e.key === 'Escape'){ homeRen = null; render(); } },
            onblur: function(e){ renameHome(l, k, e.target.value); }})
          : h('div', drag(k, {class:'name'}), [document.createTextNode(c.n + ' '), h('button', {type:'button', class:'renbtn', 'aria-label': c.n + ' umbenennen', text:'✎', onclick: function(){ homeRen = k; render(); var f = $('home-ren'); if (f){ f.focus(); f.select(); } }})]),
          confirmBtn('home:' + k, '×', 'Entfernen?', 'attdel', function(){
            if (c.ph) dropFile(c.ph); delete l.catalog[k]; var p = {}; p['catalog.' + k] = DEL; push(l, p); changed('„' + c.n + '“ entfernt'); })]),
        h('div', {class:'hrow hphoto'}, [c.ph ? thumb(c.ph) : null,
          h('label', {class:'tolist', for:'cph-' + k, text: c.ph ? 'Foto ändern' : '+ Foto'}),
          h('input', {type:'file', id:'cph-' + k, class:'visually-hidden', accept:'image/*', onchange: function(e){ catPhoto(l, k, e.target.files && e.target.files[0]); }}),
          c.ph ? confirmBtn('cph:' + k, '×', 'Weg?', 'attdel', function(){ dropFile(c.ph); setHome(l, k, {ph: null}); }) : null]),
        h('div', {class:'note'}, [cs, pin, on ? h('span', {class:'onlist', text:'auf der Liste'})
          : h('button', {type:'button', class:'tolist', text:'+ auf die Liste', onclick: function(){ takeOver(l, c); }})]),
        h('div', {class:'hrow'}, [h('div', {class:'stepper'}, [h('button', {type:'button', text:'−', 'aria-label':'weniger', onclick: function(){ step(-1); }}), amt,
            h('button', {type:'button', text:'+', 'aria-label':'mehr', onclick: function(){ step(1); }}), h('span', {class:'hlab', text:'Stk. à'}), szIn, un]),
          h('label', {class:'pkl'}, [document.createTextNode('Mindestens '), h('input', {class:'hmin', type:'number', inputmode:'decimal', min:'0', step:'any', value: c.min > 0 ? String(c.min) : '', placeholder:'–',
            'aria-label':'Mindestbestand ' + c.n, onchange: function(e){ var v = parseFloat(e.target.value); setHome(l, k, {min: v > 0 ? v : null}); }}), document.createTextNode(' Stk.')]),
          h('label', {class:'pkl'}, [h('input', {type:'checkbox', checked: !!c.meal, onchange: function(e){ setHome(l, k, {meal: e.target.checked || null}); }}), document.createTextNode(' Fertiggericht')]),
          h('label', {class:'pkl'}, [document.createTextNode('1 Kauf = '), h('input', {class:'hmin', type:'number', inputmode:'numeric', min:'1', step:'1', value: c.pk > 1 ? String(c.pk) : '', placeholder:'1',
            'aria-label':'Stück pro Kauf ' + c.n, onchange: function(e){ var v = parseInt(e.target.value, 10); setHome(l, k, {pk: v > 1 ? v : null}); }}), document.createTextNode(' Stk.')]),
          h('div', {class:'stock', role:'group', 'aria-label':'Vorrat ' + c.n}, order.map(function(o){
            return h('button', {type:'button', class:'stbtn ' + (o[0] || 'ok'), 'aria-pressed': String(o[0] ? c.st === o[0] : knownHome(c) && !c.st), text: o[1],
              onclick: function(){ setStock(l, k, o[0]); }});
          }))])]);
    }
    var nc = h('input', {id:'new-cat', placeholder:'Neue Kategorie', 'aria-label':'Neue Kategorie', maxlength:'40'});
    var add = h('form', {class:'add row', onsubmit: function(e){
      e.preventDefault(); var t = nc.value.trim(); if (!t || catList(l).indexOf(t) >= 0) return;
      l.cats = (l.cats || []).concat([t]); push(l, {cats: l.cats}); changed('Kategorie „' + t + '“ angelegt');
    }}, [nc, h('button', {type:'submit', text:'Kategorie anlegen'})]);
    if (!sections.some(function(s){ return !s.classList.contains('emptycat'); })) sections = [h('p', {class:'hint', text:'Nichts passt zu diesem Filter.'})];
    function compactRow(k, inProd){
      var c = cat[k], n = homeCnt(c), z = homeSize(c), long = false, timer = null, stop = function(){ clearTimeout(timer); };
      var open = function(){ long = true; homeEdit = k; render(); };
      var amt = n !== null && n > 0 ? String(Math.round(n * 100) / 100).replace('.', ',') + ' Stk.' + (z ? ' à ' + sizeText(z) : '') : c.st === 'out' ? 'leer' : c.st === 'low' ? 'wenig' : knownHome(c) ? 'da' : '?';
      return slide(h('button', drag(k, {type:'button', class:'hcomp st-' + (c.st || (knownHome(c) ? 'ok' : 'unk')) + (inProd ? ' cvar' : ''), 'aria-label': c.n + ', ' + amt + ' – lange drücken zum Ändern',
        onclick: function(){ if (long){ long = false; return; } },
        oncontextmenu: function(ev){ ev.preventDefault(); stop(); if (!long) open(); },
        onpointerdown: function(){ long = false; stop(); timer = setTimeout(open, 550); }, onpointerup: stop, onpointerleave: stop, onpointercancel: stop}),
        [c.ph ? h('span', {class:'hpic', 'aria-hidden':'true'}, [recImg(c.ph)]) : h('i', {class:'hdot', 'aria-hidden':'true'}), h('span', {class:'hn', text: c.n}), h('span', {class:'ha', text: amt})]), inProd,
        function(dir){ if (dir === 'l' && sw === 'out') empty([k], c.n); else toList(k, false, dir === 'l'); }, stop,
        sw === 'out' ? {r: c.pr ? 'Produkt auf die Liste' : 'Auf die Einkaufsliste', l: 'Leeren'} : c.pr ? {r: 'Produkt auf die Liste', l: 'Genau diese Sorte'} : null);
    }
    var tog = h('button', {type:'button', class:'ghost catai', text: compact ? 'Ausführliche Liste' : 'Kompakte Liste', onclick: function(){ lsSet(KEY + ':homecompact', compact ? '0' : '1'); render(); }});
    if (homeEdit && !cat[homeEdit]) homeEdit = null;
    var sheet = homeEdit ? h('div', null, [h('div', {class:'backdrop', onclick: function(){ homeEdit = null; render(); }}),
      h('div', {class:'addsheet', role:'dialog', 'aria-label': cat[homeEdit].n}, [h('div', {class:'add'}, [
        h('div', {class:'sheethead'}, [h('h3', {text: cat[homeEdit].n}), h('button', {type:'button', class:'ghost', text:'Fertig', onclick: function(){ homeEdit = null; render(); }})]),
        h('div', {class:'list'}, [homeRow(homeEdit, false)])])])]) : null;
    return top.concat([h('datalist', {id:'prod-names'}, prodNames.map(function(n){ return h('option', {value: n}); }))], [h('div', {class:'groups'}, sections)], [tog, add, sheet, catPick && catPick.l === l ? catPickSheet(l) : null, prodPick && prodPick.l === l ? prodPickSheet(l) : null]);
  }
  // ---------- Barcode: live camera + BarcodeDetector, name from Open Food Facts, then the prefilled + sheet
  var BD = window.BarcodeDetector, scanner = null;
  function stopScanner(){
    if (scanner && scanner.stream) scanner.stream.getTracks().forEach(function(t){ t.stop(); });
    if (scanner) clearInterval(scanner.timer);
    scanner = null;
  }
  // join = true: reads an invite QR code instead of a product barcode
  function openScanner(join){
    adding = null; scanner = {msg: 'Kamera wird gestartet …', join: join === true}; render();
    var det;
    try { det = new BD({formats: scanner.join ? ['qr_code'] : ['ean_13', 'ean_8', 'upc_a', 'upc_e', 'code_128']}); } catch(e){ scanner.msg = 'Barcode-Erkennung nicht verfügbar.'; return render(); }
    navigator.mediaDevices.getUserMedia({video: {facingMode: 'environment'}, audio: false}).then(function(stream){
      if (!scanner){ stream.getTracks().forEach(function(t){ t.stop(); }); return; }
      scanner.stream = stream; scanner.msg = (scanner.join ? 'QR-Code' : 'Barcode') + ' in den Rahmen halten …'; render();
      var v = $('scan-video'); if (v){ v.srcObject = stream; v.play().catch(function(){}); }
      scanner.timer = setInterval(function(){
        var vid = $('scan-video'); if (!vid || vid.readyState < 2 || scanner.busy) return;
        scanner.busy = true;
        det.detect(vid).then(function(codes){
          scanner.busy = false;
          if (codes.length && scanner){ var code = codes[0].rawValue, join = scanner.join; try { navigator.vibrate && navigator.vibrate(30); } catch(e){} stopScanner(); if (join) joinInput(code); else lookupCode(code); }
        }, function(){ scanner.busy = false; });
      }, 300);
    }).catch(function(e){ if (scanner){ scanner.msg = e && e.name === 'NotAllowedError' ? 'Kamera nicht erlaubt – in den App-Einstellungen freigeben.' : 'Kamera nicht verfügbar.'; render(); } });
  }
  function lookupCode(code){
    var l = cur();
    status = 'Barcode ' + code + ' – suche Produkt …'; adding = addGroup || ''; prefill = {n: '', note: '', g: '', zs: '', sel: '', m: null, u: ''}; render();
    fetch('https://world.openfoodfacts.org/api/v2/product/' + encodeURIComponent(code) + '.json?fields=product_name,product_name_de,product_name_en,product_name_fr,product_name_it,product_name_es,product_name_nl,generic_name_de,generic_name,brands,quantity,serving_quantity,serving_quantity_unit,categories')
      .then(function(r){ return r.json(); }).then(function(d){
        // Many entries only have a name in another language, or only brand + category; take the first that exists.
        var p = d && d.status === 1 && d.product;
        if (!p) throw 0;
        var brand = (p.brands || '').split(',')[0].trim();
        var name = ['product_name_de', 'product_name', 'product_name_en', 'product_name_fr', 'product_name_it', 'product_name_es', 'product_name_nl', 'generic_name_de', 'generic_name']
          .map(function(k){ return (p[k] || '').trim(); }).filter(Boolean)[0] || ((p.categories || '').split(',').pop() || '').trim();
        if (!name && !brand) throw 0;
        var q = /([\d.,]+)\s*(g|kg|ml|l|cl|stk|stück)\b/i.exec(p.quantity || (p.serving_quantity ? p.serving_quantity + ' ' + (p.serving_quantity_unit || '') : '')), m = q ? parseFloat(q[1].replace(',', '.')) : null, u = q ? q[2].toLowerCase() : '';
        if (u === 'cl'){ m = m * 10; u = 'ml'; }
        var short = brand.replace(/\s+(company|gmbh|ag|inc\.?|ltd\.?|co\.?)$/i, '');
        prefill = {n: ((short && name.toLowerCase().indexOf(short.toLowerCase().split(' ')[0]) < 0 ? short + ' ' : '') + name).trim(), note: '', g: '', zs: '', sel: '', m: m, u: m ? normUnit(u) : ''};
        status = 'Produkt gefunden – bitte prüfen, dann „Hinzufügen“.';
      }).catch(function(){
        prefill = {n: '', note: 'Barcode ' + code, g: '', zs: '', sel: '', m: null, u: ''};
        status = 'Produkt nicht gefunden – Namen eintippen oder oben „Foto erkennen (KI)“ nutzen.';
      }).then(function(){ if (adding !== null) render(); });
  }
  function scannerSheet(){
    var close = function(){ stopScanner(); render(); };
    return h('div', null, [h('div', {class:'backdrop', onclick: close}),
      h('div', {class:'addsheet scansheet', role:'dialog', 'aria-label': scanner.join ? 'QR-Code scannen' : 'Barcode scannen'}, [
        h('div', {class:'sheethead'}, [h('h3', {text: scanner.join ? 'QR-Code scannen' : 'Barcode scannen'}), h('button', {type:'button', class:'ghost', text:'Schließen', onclick: close})]),
        h('div', {class:'scanframe'}, [h('video', {id:'scan-video', playsinline: true, muted: true, autoplay: true})]),
        h('p', {class:'hint', text: scanner.msg})])]);
  }
  function aiTools(){
    var bc = BD && navigator.mediaDevices ? h('button', {type:'button', class:'ghost', text:'Barcode', onclick: openScanner}) : null;
    if (!RECAPTCHA_KEY) return bc ? h('div', {class:'aitools'}, [bc]) : null;
    var l = cur(), pf = h('input', {type:'file', id:'rec-file', class:'visually-hidden', accept: PHOTO_ACCEPT, onchange: function(e){ recognize(l, e.target.files && e.target.files[0]); }});
    return h('div', {class:'aitools'}, [
      h('label', {class:'aibtn', for:'rec-file', text:'Foto erkennen (KI)'}), pf,
      h('button', {type:'button', class:'ghost', text:'Rezept / Liste (KI)', onclick: function(){ openAiAdd(false); }}),
      SR ? micBtn('Diktieren', function(){ openAiAdd(true); }) : null, bc]);
  }
  function aiSheet(l){
    var close = function(){ aiAdd = null; aiText = ''; render(); };
    var a = aiAdd, body;
    if (a.busy) body = [h('p', {class:'hint', text:'KI liest …'}), a.job ? bgBtn(function(){ toBackground(a.job); aiAdd = null; aiText = ''; render(); }) : null];
    else if (a.items) body = [a.por0 ? porRow(a, function(){ applyPor(a); render(); }, !a.rid) : null,
      a.local ? h('div', {class:'row'}, [h('p', {class:'hint', text:'Ohne KI erkannt.'}),
        RECAPTCHA_KEY ? h('button', {type:'button', class:'ghost', text:'Doch mit KI lesen', onclick: function(){ aiRead(l, null, null, true); }}) : null]) : null,
      h('p', {class:'hint', text: a.title ? '„' + a.title + '“ – abwählen, was nicht auf die Liste soll:' : 'Abwählen, was nicht auf die Liste soll:'}),
      h('div', {class:'brow bhead aibrow', 'aria-hidden':'true'}, [h('span', {text:'Menge'}), h('span', {text:'Einheit'}), h('span', {text:'Packungen'})]),
      h('ul', {class:'blist'}, a.items.map(function(x, ix){
        var cb = h('input', {type:'checkbox', id:'ai-' + ix, checked: x.on, onchange: function(){ x.on = cb.checked; }});
        var g = l.groups.filter(function(gr){ return gr.id === x.g; })[0];
        var am = h('input', {id:'aim-' + ix, type:'number', inputmode:'decimal', min:'0', step:'any', placeholder:'Menge', 'aria-label':'Menge ' + x.n,
          value: x.m > 0 ? String(x.m) : '', oninput: function(e){ var v = parseFloat(e.target.value); x.m = v > 0 ? v : null; if (a.por0 > 0) x.m0 = x.m ? x.m * a.por0 / a.por : null; }});
        var un = h('select', {id:'aiu-' + ix, 'aria-label':'Einheit ' + x.n, onchange: function(e){ x.u = e.target.value; }},
          [h('option', {value:'', text:'–'})].concat(UNITS.map(function(u){ return h('option', {value: u, text: u, selected: x.u === u}); })));
        var qn = h('input', {id:'aiq-' + ix, type:'number', inputmode:'numeric', min:'1', step:'1', 'aria-label':'Anzahl ' + x.n, value: String(x.q),
          oninput: function(e){ var v = parseInt(e.target.value, 10); x.q = v > 1 ? v : 1; }});
        return h('li', null, [h('label', {class:'bn aiitem', for: cb.id}, [cb, h('span', {text: x.n}),
          h('small', {class:'bscan', text: [x.note, g ? g.t : ''].filter(Boolean).join(' · ')}),
          hiNote(homeInfo(l, x.n, x))]),
          h('div', {class:'brow aibrow'}, [am, un, qn])]);
      })),
      a.week ? h('p', {class:'hint', text:'Zutaten aller Rezepte der Woche, zusammengezählt – was zuhause reicht, ist abgewählt.'})
        : a.rid ? h('p', {class:'hint', text:'Gespeichertes Rezept „' + a.title + '“ – was zuhause ist, ist abgewählt.'})
        : recipeSave(l, a),
      a.title ? h('label', {class:'toggle', for:'ai-own'}, [h('input', {type:'checkbox', id:'ai-own', checked: !!a.own, onchange: function(e){ a.own = e.target.checked; }}),
        h('span', null, [h('b', {text:'In eigene Gruppe „' + a.title + '“'})])]) : null,
      h('div', {class:'row'}, [h('button', {type:'button', class:'ghost', text:'Zurück', onclick: function(){ aiAdd = {}; render(); }}),
        h('button', {type:'submit', text:'Hinzufügen'})])];
    else {
      var ta = h('textarea', {id:'ai-text', rows:'5', placeholder:'Rezept oder Liste einfügen, z. B. „Milch, 2 Paprika, Eier“', oninput: function(e){ aiText = e.target.value; }});
      ta.value = aiText;
      var file = h('input', {type:'file', id:'ai-file', class:'visually-hidden', accept:'image/*,application/pdf,.pdf', onchange: function(e){
        var f = e.target.files && e.target.files[0]; if (f) aiRead(l, f); }});
      body = [ta, a.listening ? h('p', {class:'hint', text:'Ich höre zu …'}) : null, a.err ? h('p', {class:'hint', text: a.err}) : null,
        h('div', {class:'row'}, [h('label', {class:'filepick small', for:'ai-file', text:'Foto / PDF'}), file,
          SR ? micBtn('Diktieren', function(){ dictate(function(t){ aiText = (aiText ? aiText + ', ' : '') + t; aiRead(l, null); }); }) : null]),
        h('button', {type:'submit', text:'Auslesen'})].concat(recipeList(l));
    }
    return h('div', null, [
      h('div', {class:'backdrop', onclick: close}),
      h('div', {class:'addsheet', role:'dialog', 'aria-label':'Mit KI hinzufügen'}, [
        h('form', {class:'add', onsubmit: function(e){ e.preventDefault(); if (a.items) aiApply(l); else aiRead(l, null); }},
          [h('div', {class:'sheethead'}, [h('h3', {text:'Mit KI hinzufügen'}), h('button', {type:'button', class:'ghost', text:'Schließen', onclick: close})])].concat(body))])]);
  }
  function recipeSave(l, a){
    if (a.saved) return h('p', {class:'hint', text:'Als Rezept „' + a.saved + '“ gespeichert.'});
    var nm = h('input', {id:'rc-name', placeholder:'Name des Rezepts', 'aria-label':'Name des Rezepts', value: a.title || '', maxlength:'60'});
    return h('div', {class:'row'}, [nm, h('button', {type:'button', class:'ghost', text:'Als Rezept speichern', onclick: function(){
      var t = nm.value.trim(); if (!t){ nm.focus(); return; }
      var id = saveRecipe(l, t, a.items, a.por0); a.saved = t; a.title = a.title || t; save(); render(); toast('Rezept „' + t + '“ gespeichert');
      if (a.file) recAddPhoto(l, id, a.file);
    }})]);
  }
  // Long receipts need more pixels than the 1600 px used for attachments.
  function scanImage(file){
    if (!window.createImageBitmap) return Promise.resolve(file);
    return createImageBitmap(file).then(function(img){
      var sc = Math.min(1, 2400 / Math.max(img.width, img.height)), c = document.createElement('canvas');
      c.width = Math.round(img.width * sc); c.height = Math.round(img.height * sc);
      c.getContext('2d').drawImage(img, 0, 0, c.width, c.height);
      return new Promise(function(res){ c.toBlob(function(b){ res(b || file); }, 'image/jpeg', 0.85); });
    }).catch(function(){ return file; });
  }
  function scanReceipt(l, file, gid, attached, job){
    if (!file) return;
    job = job || newJob(l, 'Rechnung'); job.label = 'Rechnung';
    var pdf = file.type === 'application/pdf' || /\.pdf$/i.test(file.name || '');
    var names = l.items.filter(function(i){ return !i.bid; }).map(function(i){ return i.n; }).filter(function(n, ix, a){ return a.indexOf(n) === ix; });
    var cat = l.catalog || {}, known = Object.keys(cat).sort(function(a, b){ return (cat[b].c || 0) - (cat[a].c || 0); }).slice(0, 250).map(function(k){ return cat[k].n; });
    // Closing, saving or a newer scan replaces scan, so a late result is dropped – unless the job went to the background.
    var mine = {busy: true, g: gid, job: job};
    if (!job.bg){ scan = mine; render(); }
    Promise.all([initAI(), pdf ? file : scanImage(file)]).then(function(r){
      var blob = r[1];
      return blobToB64(blob).then(function(b64){
        return r[0].generateContent([{text:
          'Das Foto bzw. PDF zeigt einen Kassenbon oder eine Rechnung. Lies alle gekauften Artikel aus. Pro Artikel: name = gut lesbarer Name ohne Artikelnummern, ' +
          'qty = gekaufte Stückzahl (bei Gewichtsware 1); steht in der Zeile oder in einer Zeile darüber oder darunter z. B. „2 x 1,49“ oder „2 Stk“, ist qty 2; ' +
          'derselbe Artikel in mehreren Zeilen wird zu einer Zeile zusammengezählt. unitPrice = Preis pro Stück in Euro nach Rabatten, die zu dieser Zeile gehören (Pfand dazurechnen), ' +
          'lineTotal = Betrag der ganzen Zeile nach diesen Rabatten. amount + unit = Packungsgröße pro Stück, nur wenn sie auf dem Bon steht (z. B. „1L“ = 1 l, „500G“ = 500 g; unit eine von g, kg, ml, l, Stk.). ' +
          'text = Originaltext der Bon-Zeile. ' +
          'match = wenn der Artikel einem dieser Einträge der Einkaufsliste entspricht, genau dessen Text, sonst leer lassen; ein Eintrag kann auch nur ein Oberbegriff sein (z. B. „Milch“ für „Guten Morgen Milch“): ' + JSON.stringify(names) + '. ' +
          (known.length ? 'Ist der Artikel dasselbe Produkt wie einer dieser gemerkten Artikel (gleiche Marke und Sorte, nur andere Schreibweise, Händlerkürzel oder Größenangabe), ' +
          'dann name = genau dessen Text: ' + JSON.stringify(known) + '. ' : '') +
          'Summen, Zwischensummen, MwSt., Zahlungsart und Rückgeld sind keine Artikel. discounts = Rabatte, Gutscheine oder Bonus auf den ganzen Einkauf, die keiner Artikelzeile gehören ' +
          '(z. B. „Rabatt -2,00“ am Ende), name = Text vom Bon, amount = Betrag positiv. total = Endsumme des Bons, shop = Name des Geschäfts.'},
          {inlineData: {mimeType: pdf ? 'application/pdf' : blob.type || 'image/jpeg', data: b64}}]);
      });
    }).then(function(res){
      if (!job.bg && scan !== mine) return;
      var out = JSON.parse(res.response.text()), lines = (out.items || []).filter(function(x){ return x && x.name; });
      if (!lines.length) throw {message: 'keine Artikel erkannt'};
      var used = {};
      var sc = {g: gid, total: typeof out.total === 'number' ? out.total : null, shop: out.shop || '', lines: lines.map(function(x){
        // the AI's match first (exact, then loose), else the article or the receipt text itself; ticked entries first, each entry once
        var free = l.items.filter(function(i){ return !i.bid && !used[i.id]; }).sort(function(a, b){ return (b.d ? 1 : 0) - (a.d ? 1 : 0); });
        var mt = String(x.match || '').toLowerCase(), m = mt ? free.filter(function(i){ return i.n.toLowerCase() === mt; })[0] || free.filter(function(i){ return sameThing(i.n, mt); })[0] : null;
        if (!m) m = free.filter(function(i){ return sameThing(i.n, x.name) || x.text && sameThing(i.n, x.text); })[0] || null;
        if (m) used[m.id] = true;
        // The line amount corrects a missed quantity, e.g. 2.98 at 1.49 per piece = 2.
        var q = x.qty >= 1 ? Math.round(x.qty) : 1, up = x.unitPrice, f = up > 0 && x.lineTotal > 0 ? Math.round(x.lineTotal / up) : 0;
        if (f > q && Math.abs(f * up - x.lineTotal) < 0.02) q = f;
        return {n: String(x.name).slice(0, 120), raw: String(x.text || x.name).slice(0, 120), q: q, p: typeof up === 'number' ? Math.round(up * 100) / 100 : null, m: m ? m.id : null, on: true,
          z: x.amount > 0 ? {m: x.amount, u: normUnit(x.unit)} : null};
      }).concat((out.discounts || []).filter(function(d){ return d && d.amount > 0; }).map(function(d){
        return {n: String(d.name || 'Rabatt').slice(0, 120), q: 1, p: -Math.round(d.amount * 100) / 100, m: null, on: true, disc: true};
      }))};
      var g = l.groups.filter(function(x){ return x.id === gid; })[0];
      var rf = attached ? null : new File([file], 'Rechnung ' + new Date().toLocaleDateString('de-AT') + (sc.shop ? ' ' + sc.shop : '') + (pdf ? '.pdf' : '.jpg'), {type: pdf ? 'application/pdf' : file.type || 'image/jpeg'});
      // "Als neue Gruppe" attaches the receipt on save, when the group exists.
      if (g && rf) addFile(l, g, rf); else sc.file = rf;
      if (job.bg) return jobDone(job, true, function(){ billing = true; scan = sc; billVals = {}; });
      scan = sc; render();
    }).catch(function(e){
      var er = {g: gid, err: 'Rechnung nicht gelesen (' + aiErr(e) + ').'};
      if (job.bg) return jobDone(job, false, function(){ billing = true; scan = er; billVals = {}; });
      if (scan !== mine) return;
      scan = er; render();
    });
  }
  // Photos and PDFs already attached to a group can be read without attaching them again.
  function scanAtts(l){
    var list = [];
    l.groups.forEach(function(g){ (g.att || []).forEach(function(a){ if (a.kind === 'file' && (isPdf(a) || /^image\//.test(a.type))) list.push({a: a, g: g}); }); });
    if (!list.length) return null;
    return h('div', {class:'scanatts'}, [h('p', {class:'hint', text:'oder einen Anhang lesen:'}), h('div', {class:'atts'}, list.map(function(x){
      return h('button', {type:'button', class:'att', onclick: function(){
        var mine = scan = {busy: true, g: x.g.id}; render();
        fetchFile(x.a).then(function(blob){
          if (scan !== mine) return;
          scanReceipt(l, new File([blob], x.a.name, {type: x.a.type || blob.type}), x.g.id, true);
        }, function(e){ if (scan !== mine) return; scan = {g: x.g.id, err: 'Anhang nicht verfügbar (' + errText(e) + ').'}; render(); });
      }}, [h('span', {class:'ic', 'aria-hidden':'true', text: isPdf(x.a) ? '▤' : '▣'}), h('span', {class:'nm', text: x.a.name}), h('span', {class:'sz', text: x.g.t})]);
    }))]);
  }
  // Typed values survive re-renders (snapshots, scan results) while the sheet is open.
  function bv(id, def){ return billVals[id] !== undefined ? billVals[id] : def; }
  function keep(el){ el.addEventListener('input', function(){ billVals[el.id] = el.type === 'checkbox' ? el.checked : el.value; }); return el; }
  var NEWG = '+new';
  // A list entry like "Milch" matched to the receipt line "Guten Morgen Milch" is a generic term: the real article is remembered.
  // x.nn = article name typed in the bill window ("Unsere Besten" -> "Ciabatta")
  function specOf(i, x){ var xn = x && (x.nn || x.n); return xn && !i.vr && xn.trim().toLowerCase() !== i.n.trim().toLowerCase() ? xn : ''; }
  function linkVariant(l, gen, spec, p){
    var cat = l.catalog || {}, ck = catKey(spec), c = cat[ck], gk = catKey(gen), gc = cat[gk];
    if (c && !c.pr){ c.pr = gen; p['catalog.' + ck + '.pr'] = gen; }
    // the placeholder entry of the generic term goes, unless it was bought itself before
    if (gc && gk !== ck && typeof gc.p !== 'number'){ delete cat[gk]; p['catalog.' + gk] = DEL; }
  }
  function billSheet(l){
    var lines = scan && scan.lines || [], hit = {};
    lines.forEach(function(x){ if (x.m) hit[x.m] = x; });
    var items = l.items.filter(function(i){ return !i.bid && (i.d || hit[i.id]); });
    var extra = lines.filter(function(x){ return !x.m || !l.items.some(function(i){ return i.id === x.m; }); });
    if (!items.length && !extra.length && !scan && !RECAPTCHA_KEY){ billing = false; return null; }
    var close = function(){ billing = false; scan = null; billVals = {}; render(); };
    var people = h('datalist', {id:'bill-people'}, payerNames(l).map(function(n){ return h('option', {value: n}); }));
    var payer = keep(h('input', {id:'bill-payer', 'aria-label':'Bezahlt von', placeholder:'Name', value: bv('bill-payer', data.lastPayer || data.nick || ''),
      list:'bill-people', autocomplete:'off', maxlength:'30'}));
    var sum = h('p', {class:'bsum'}), hint = h('p', {class:'hint autohint'});
    var mk = function(key, label, q, pre, w, z){
      return {
        q: keep(h('input', {id:'bq-' + key, class:'bq', type:'number', inputmode:'numeric', min:'1', step:'1', value: bv('bq-' + key, String(q)), 'aria-label':'Anzahl ' + label})),
        z: keep(h('input', {id:'bz-' + key, class:'bz', value: bv('bz-' + key, sizeText(z)), placeholder:'Größe', autocomplete:'off', maxlength:'12', 'aria-label':'Größe pro Stück ' + label})),
        p: keep(h('input', {id:'bp-' + key, class:'bp', type:'number', inputmode:'decimal', step:'0.01', value: bv('bp-' + key, pre !== null ? String(pre) : ''),
          placeholder:'€/Stück', 'aria-label':'Preis pro Stück ' + label})),
        who: keep(h('input', {id:'bw-' + key, class:'bw', placeholder:'alle', value: bv('bw-' + key, w || ''), list:'bill-people', autocomplete:'off', maxlength:'30', 'aria-label':'Für wen: ' + label}))};
    };
    var rows = items.map(function(i){
      var nm = i.vr || i.n, c = (l.catalog || {})[catKey(nm)], x = hit[i.id];
      var pre = x && x.p !== null ? x.p : typeof i.p === 'number' ? i.p : c && typeof c.p === 'number' ? c.p : null;
      var sp = specOf(i, x), cz = (l.catalog || {})[catKey(sp || nm)];
      var r = mk(i.id, nm, x ? x.q : qty(i), pre, i.a, x && x.z || (cz ? homeSize(cz) : null));
      r.i = i; r.spec = sp; r.hx = x;
      r.tr = h('span', {class:'trendslot'}); r.last = priceTrend(l, nm)[0];
      var scanNote = x ? h('small', {class:'bscan', text: (i.d ? '' : 'nicht abgehakt · ') + 'Bon: ' + (x.raw || x.n)}) : null;
      if (x && !i.d){
        // Unticking a wrongly matched entry keeps it open on the list; the receipt line becomes "neu vom Bon".
        var cb = h('input', {type:'checkbox', id:'bm-' + i.id, checked: true, 'aria-label': nm + ' übernehmen', onchange: function(){ x.m = null; render(); }});
        r.el = h('li', null, [h('label', {class:'bn', for: cb.id}, [cb, h('span', {text: nm + (r.spec ? ' → ' + r.spec : '')}), r.tr, scanNote]), h('div', {class:'brow brow4'}, [r.q, r.z, r.p, r.who])]);
      }
      else r.el = h('li', null, [h('div', {class:'bn'}, [document.createTextNode(nm + (r.spec ? ' → ' + r.spec : '')), r.tr, scanNote]),
        h('div', {class:'brow brow4'}, [r.q, r.z, r.p, r.who])]);
      if (x) r.el.appendChild(assignBox(x));
      return r;
    }).concat(extra.map(function(x){
      var cx = (l.catalog || {})[catKey(x.n)], key = 'x' + lines.indexOf(x), r = mk(key, x.n, x.q, x.p, '', x.z || (cx ? homeSize(cx) : null));
      r.x = x;
      r.on = keep(h('input', {type:'checkbox', id:'bo-' + key, checked: bv('bo-' + key, x.on), 'aria-label': x.n + ' übernehmen'}));
      r.on.addEventListener('change', function(){ billVals[r.on.id] = r.on.checked; upd(); });
      r.tr = h('span', {class:'trendslot'}); r.last = priceTrend(l, x.n)[0];
      r.el = h('li', {class:'bextra'}, [h('label', {class:'bn', for: r.on.id}, [r.on, h('span', {text: x.n}), r.tr, h('small', {class:'bscan', text: x.disc ? 'Rabatt vom Bon' : (l.catalog || {})[catKey(x.n)] ? 'gemerkt' + (x.raw && x.raw !== x.n ? ' · Bon: ' + x.raw : '') : 'neu vom Bon'})]),
        h('div', {class:'brow brow4'}, [r.q, r.z, r.p, r.who])]);
      if (!x.disc) r.el.appendChild(assignBox(x));
      return r;
    }));
    // Every receipt line can be given to another list entry (or none = "neu vom Bon") and get a better name;
    // a line taking an entry another line had frees that one.
    function assignBox(x){
      var open = l.items.filter(function(i){ return !i.bid; });
      var sel = h('select', {class:'catsel', 'aria-label':'Bon-Zeile zuordnen: ' + (x.raw || x.n), onchange: function(e){
        var v = e.target.value || null;
        if (v) lines.forEach(function(o){ if (o !== x && o.m === v) o.m = null; });
        x.m = v; render(); }},
        [h('option', {value:'', text:'neu vom Bon (kein Listeneintrag)'})].concat(open.map(function(i){ return h('option', {value: i.id, text: 'für: ' + (i.vr || i.n) + (i.d ? ' ✓' : ''), selected: x.m === i.id}); })));
      var nm = h('input', {class:'bname', value: x.nn || x.n, maxlength:'120', placeholder:'Artikelname', 'aria-label':'Gemerkt als', oninput: function(e){ x.nn = e.target.value.trim(); }});
      return h('div', {class:'bassign'}, [sel, h('label', {class:'bnamel'}, [document.createTextNode('gemerkt als'), nm])]);
    }
    var upd = function(){
      var t = rows.reduce(function(s, r){ if (r.on && !r.on.checked) return s; var p = parseFloat(r.p.value), q = parseInt(r.q.value, 10) || 1; return s + (isNaN(p) ? 0 : p * q); }, 0);
      sum.textContent = 'Summe ' + money(t) + (scan && scan.total !== null && scan.total !== undefined ? ' · Bon ' + money(scan.total) : '');
      return t;
    };
    var trend = function(r){ r.tr.textContent = ''; var p = parseFloat(r.p.value); if (!r.last || isNaN(p)) return; var c = trendChip(p - r.last.p, r.last.t); if (c) r.tr.appendChild(c); };
    rows.forEach(function(r){ r.p.addEventListener('input', upd); r.q.addEventListener('input', upd); r.p.addEventListener('input', function(){ trend(r); }); trend(r); });
    upd();
    var gs = bv('scan-group', scan ? scan.g : data.billNew ? NEWG : l.groups[0] && l.groups[0].id);
    var groupSel = keep(h('select', {id:'scan-group', 'aria-label':'Rechnung anheften an'}, [h('option', {value: NEWG, text:'als neue Gruppe ablegen (mit Rechnung)', selected: gs === NEWG}),
      h('option', {value:'', text:'nicht anheften', selected: gs === ''})].concat(
      l.groups.map(function(g){ return h('option', {value: g.id, text: 'an „' + g.t + '“ anheften', selected: g.id === gs}); }))));
    var file = h('input', {type:'file', id:'scan-file', class:'visually-hidden', accept:'image/*,application/pdf,.pdf', onchange: function(e){
      scanReceipt(l, e.target.files && e.target.files[0], groupSel.value); }});
    var scanBox = !RECAPTCHA_KEY ? null : h('div', {class:'scanbox'}, scan && scan.busy ? [h('p', {class:'hint', text:'Rechnung wird gelesen …'}),
      scan.job ? bgBtn(function(){ toBackground(scan.job); billing = false; scan = null; billVals = {}; render(); }) : null] : [
      h('label', {class:'filepick', for:'scan-file', text: scan && scan.lines ? 'Andere Rechnung (Foto / PDF)' : 'Rechnung fotografieren oder PDF wählen (KI)'}), file, groupSel,
      scanAtts(l),
      scan && scan.err ? h('p', {class:'hint', text: scan.err}) : null,
      scan && scan.lines ? h('p', {class:'hint', text: lines.length + ' Artikel erkannt' + (scan.shop ? ' (' + scan.shop + ')' : '') + ' – bitte kurz prüfen.'}) : null]);
    if (scanBox && !rows.length && !(scan && scan.busy)) scanBox.appendChild(h('p', {class:'hint', text:'Noch nichts abgehakt – fotografiere die Rechnung, dann ergänzt die KI die Einträge.'}));
    return h('div', null, [
      h('div', {class:'backdrop', onclick: close}),
      h('div', {class:'addsheet', role:'dialog', 'aria-label':'Einkauf abrechnen'}, [
        h('form', {class:'add bill', onsubmit: function(e){
          e.preventDefault();
          if (scan && scan.busy) return;
          var use = rows.filter(function(r){ return !r.on || r.on.checked; });
          if (!use.length){ hint.textContent = 'Nichts zum Speichern.'; return; }
          var who = normName(l, payer.value);
          if (!who){ hint.textContent = 'Bitte eintragen, wer bezahlt hat.'; payer.focus(); return; }
          var p = {}, now = Date.now(), total = upd(), gone = {}, bid = uid('b');
          var bill = {t: now, a: who, shop: scan && scan.shop || shopFilter(l).replace(/^~$/, ''), open: true, items: []};
          var file = groupSel.value === NEWG, ng = null, tg = l.groups.filter(function(g){ return g.id === groupSel.value; })[0];
          if (file){
            ng = {id: uid('g'), t: 'Einkauf ' + new Date(now).toLocaleDateString('de-AT') + (bill.shop ? ' · ' + bill.shop : '')};
            l.groups.push(ng); p.groups = groupsDoc(l);
            collapsed[l.id + '/' + ng.id] = true; lsSet(KEY + ':collapsed', JSON.stringify(collapsed));
          }
          use.forEach(function(r, ix){
            if (r.i) r.spec = specOf(r.i, r.hx);   // the name may have been changed after the last render
            var pr = parseFloat(r.p.value), n = r.i ? r.i.vr || r.spec || r.i.n : (r.x.nn || r.x.n).trim(), q = parseInt(r.q.value, 10) > 1 ? parseInt(r.q.value, 10) : 1, w = normName(l, r.who.value);
            var og = r.i ? r.i.g : scan && scan.g && scan.g !== NEWG ? scan.g : l.groups[0] && l.groups[0].id;
            bill.items.push({n: n, q: q, p: isNaN(pr) ? null : pr, w: w});
            if (ng && !(r.x && r.x.disc)){
              // Filed purchases stay as ticked entries of the new group, marked with the bill so they are not billed again.
              var it = r.i || {id: uid('i'), n: n, note: '', o: now + ix, sh: ''};
              if (r.spec) it.vr = r.spec;
              it.g = ng.id; it.d = true; it.bid = bid; it.p = isNaN(pr) ? null : pr; it.q = q; it.a = w; it.later = false;
              if (!r.i) l.items.push(it);
              p['items.' + it.id] = itemDoc(it);
            }
            else if (r.i){ p['items.' + r.i.id] = DEL; gone[r.i.id] = true; }
            if (r.x && r.x.disc) return;
            if (rem(l)) homeBought(l, n);
            if (!isNaN(pr) || r.spec) remember(l, {n: n, p: isNaN(pr) ? null : pr, g: og}, !!r.i && !r.spec, true);
            if (r.spec && rem(l)) linkVariant(l, r.i.n, r.spec, p);
            if (rem(l)) homeAdd(l, n, q, parseSize(r.z.value), p);
          });
          l.bills = l.bills || {}; l.bills[bid] = bill; p['bills.' + bid] = bill;
          logAct(l, 'bill', bill.items.map(function(x){ return x.n; }));
          l.items = l.items.filter(function(i){ return !gone[i.id]; });
          push(l, p);
          billsOpen = true; lsSet(KEY + ':bills', '1');
          var rf = scan && scan.file, at = ng || tg;
          data.lastPayer = who; data.billNew = file; billing = false; scan = null; billVals = {};
          if (rf && at) addFile(l, at, rf);
          changed(); toast('Beleg gespeichert – ' + money(total) + ', offen bis bezahlt');
        }}, [
          h('div', {class:'sheethead'}, [h('h3', {text:'Einkauf abrechnen'}), h('button', {type:'button', class:'ghost', text:'Schließen', onclick: close})]),
          scanBox,
          h('label', {class:'blabel', for:'bill-payer', text:'Bezahlt von (an der Kassa)'}), payer, people, hint,
          // "Für" of every line at once: all for the payer, or back to everyone (empty = alle)
          rows.length ? h('div', {class:'row'}, [
            h('button', {type:'button', class:'ghost', text:'Alles für den Zahler', onclick: function(){
              var v = payer.value.trim(); if (!v){ hint.textContent = 'Bitte zuerst eintragen, wer bezahlt hat.'; payer.focus(); return; }
              rows.forEach(function(r){ r.who.value = v; billVals[r.who.id] = v; }); upd(); }}),
            h('button', {type:'button', class:'ghost', text:'Alles für alle', onclick: function(){
              rows.forEach(function(r){ r.who.value = ''; billVals[r.who.id] = ''; }); upd(); }})]) : null,
          rows.length ? h('div', {class:'brow brow4 bhead', 'aria-hidden':'true'}, [h('span', {text:'Anzahl'}), h('span', {text:'Größe'}), h('span', {text:'€ pro Stück'}), h('span', {text:'Für'})]) : null,
          h('ul', {class:'blist'}, rows.map(function(r){ return r.el; })),
          sum,
          h('p', {class:'hint', text:'„Bezahlt von“ = wer an der Kassa bezahlt hat. „Für“ = wer den Artikel übernimmt, leer = alle teilen. Der Beleg bleibt offen, bis die Bezahlung bestätigt ist.'}),
          h('button', {type:'submit', disabled: !!(scan && scan.busy), text: scan && scan.busy ? 'Warte auf die Rechnung …' : 'Speichern'})])])]);
  }

  function costCard(l){
    var per = {}, any = false;
    l.items.forEach(function(i){
      if (typeof i.p !== 'number' || i.bid) return;
      if (i.a) any = true;
      var k = (i.a || '').toLowerCase(), x = per[k] || (per[k] = {o: 0, d: 0, n: i.a || ''});
      if (i.d) x.d += cost(i); else x.o += cost(i);
    });
    if (!any) return null;
    var names = Object.keys(per).sort(function(a, b){ return a === '' ? 1 : b === '' ? -1 : a.localeCompare(b, 'de'); });
    var label = function(k){ return per[k].n || 'Niemand'; };
    var head = h('button', {type:'button', class:'costhead', 'aria-expanded': String(costOpen), onclick: function(){
      costOpen = !costOpen; lsSet(KEY + ':costs', costOpen ? '1' : '0'); render();
    }}, [h('b', {text:'Kosten pro Person'}), h('span', {class:'caret', 'aria-hidden':'true', text: costOpen ? '▾' : '▸'})]);
    if (!costOpen) return h('div', {class:'costs'}, [head, h('div', {class:'costline', text: names.filter(function(n){ return per[n].o; })
      .map(function(n){ return label(n) + ' ' + euro(per[n].o); }).join(' · ') || 'Alles erledigt'})]);
    var tot = {o: 0, d: 0};
    var rows = names.map(function(n){
      tot.o += per[n].o; tot.d += per[n].d;
      return h('tr', null, [h('th', {scope:'row', text: label(n)}), h('td', {text: euro(per[n].o)}), h('td', {text: euro(per[n].d)}), h('td', {text: euro(per[n].o + per[n].d)})]);
    });
    rows.push(h('tr', {class:'sum'}, [h('th', {scope:'row', text:'Summe'}), h('td', {text: euro(tot.o)}), h('td', {text: euro(tot.d)}), h('td', {text: euro(tot.o + tot.d)})]));
    return h('div', {class:'costs'}, [head, h('div', {class:'costwrap'}, [h('table', null, [
      h('thead', null, [h('tr', null, [h('th', {scope:'col', text:'Person'}), h('th', {scope:'col', text:'Offen'}), h('th', {scope:'col', text:'Erledigt'}), h('th', {scope:'col', text:'Gesamt'})])]),
      h('tbody', null, rows)])])]);
  }
  function doneOf(l){ return l.items.filter(function(i){ return i.d; }).length; }

  // Delete buttons ask a second time in place (the viewer has no confirm dialog).
  function confirmBtn(key, label, ask, cls, action){
    var armed = confirmKey === key;
    return h('button', {type:'button', class: cls + (armed ? ' armed' : ''), text: armed ? ask : label,
      onclick: function(e){ e.preventDefault(); if (armed){ confirmKey = null; action(); } else { confirmKey = key; render(); } }});
  }

  function render(){
    guardHistory();
    applyLook();
    var root = $('root'), l = cur(), k = kind(l), f = (filter === 'wish' && !k.wish) || (filter === 'today' && !k.due) ? 'all' : filter, td = today();
    // "Später kaufen" entries are kept out of the list, the count and the budget (shown in their own section).
    var items = !mode && k.shop ? l.items.filter(function(i){ return !i.later; }) : l.items, open1 = items.filter(function(i){ return !i.bid; }), done = open1.filter(function(i){ return i.d; }).length;
    var byCat = k.shop && rem(l) && lsGet(KEY + ':bycat:' + l.id) === '1';
    var open = items.filter(function(i){ return !i.d && typeof i.p === 'number'; })
                    .reduce(function(s, i){ return s + cost(i); }, 0);
    var pbOld = document.querySelector('.pickbody'); if (pbOld) pickScroll = pbOld.scrollTop;
    root.textContent = '';
    document.title = l.t + ' – Nika-Liste';

    var title = h('h1', null, [h('button', {class:'listbtn', type:'button', 'aria-expanded': String(showLists),
      'aria-label': 'Liste wechseln, aktuell ' + l.t, onclick: function(){ showLists = !showLists; render(); }},
      [h('span', {class:'lt', text: l.t}), h('span', {class:'caret', 'aria-hidden':'true', text: showLists ? '▴' : '▾'})])]);
    var editBtn = mode
      ? h('button', {class:'editbtn on', type:'button', 'aria-pressed':'true', text:'✓ Fertig', onclick: function(){ setMode(''); }})
      : h('button', {class:'editbtn', type:'button', 'aria-pressed':'false', text:'Bearbeiten', onclick: function(){ setMode('items'); }});
    var bar = h('div', {class:'bar'}, [h('i')]);
    bar.firstChild.style.width = (open1.length ? done / open1.length * 100 : 0) + '%';
    var cnt = h('div', {class:'count'});
    cnt.appendChild(h('b', {text: String(done)}));
    cnt.appendChild(document.createTextNode(' von ' + open1.length + ' ' + k.done));

    var chips = h('div', {class:'chips', role:'group', 'aria-label':'Filter'},
      [['all','Alle'],['open','Offen'],['done','Erledigt']].concat(k.due ? [['today','Heute fällig']] : [], k.wish ? [['wish','Gewünscht']] : []).map(function(fl){
        return h('button', {class:'chip', type:'button', 'aria-pressed': String(f === fl[0]), text: fl[1],
          onclick: function(){ filter = fl[0]; lsSet(KEY + ':filter', filter); render(); }});
      }).concat(k.shop && rem(l) ? [h('button', {class:'chip', type:'button', 'aria-pressed': String(byCat), text:'Nach Kategorie', onclick: function(){
        lsSet(KEY + ':bycat:' + l.id, byCat ? '0' : '1'); render(); }})] : [],
        byCat ? [h('button', {class:'chip', type:'button', text:'↕ Reihenfolge', onclick: function(){
          var f = shopFilter(l), key = aisleKey(l); aisleEdit = {key: key, name: key === 'all' ? 'Alle Geschäfte' : f, order: aisleOrder(l, key)}; render(); }})] : [], k.cond ? [condSelect(l)] : [], k.shop ? [shopSelect(l)] : [], k.wish ? [wishShare(l)] : []));
    var budget = h('div', {class:'budget'});
    if (k.price && open > 0){ budget.appendChild(document.createTextNode('Offenes Budget ')); budget.appendChild(h('b', {text: euro(open)})); }

    root.appendChild(h('header', {class:'top'}, [
      h('div', {class:'titlerow'}, [title, editBtn]),
      jobs.length ? h('div', {class:'jobs'}, jobs.map(jobChip)) : null,
      mode ? h('div', {class:'tabs', role:'tablist', 'aria-label':'Bearbeiten'}, Object.keys(MODES).map(function(m){
        return h('button', {type:'button', class:'tab', role:'tab', 'aria-selected': String(m === mode), text: MODES[m], onclick: function(){ setMode(m); }});
      })) : null,
      !mode && rem(l) ? h('div', {class:'tabs scope', role:'tablist', 'aria-label':'Ansicht'}, [[false, 'Einkaufsliste'], [true, 'Zuhause'], ['rec', 'Rezepte'], ['plan', 'Wochenplan']].map(function(x){
        var drop = x[0] === false && homeOn(l) && homeDrop && homeDrop.l === l;
        return h('button', {type:'button', class:'tab', role:'tab', 'aria-selected': String((homeView[l.id] || false) === x[0]), text: x[1], onclick: function(){ homeView[l.id] = x[0]; render(); },
          ondragover: drop ? function(e){ e.preventDefault(); e.currentTarget.classList.add('dropon'); } : null,
          ondragleave: drop ? function(e){ e.currentTarget.classList.remove('dropon'); } : null,
          ondrop: drop ? function(e){ e.preventDefault(); e.currentTarget.classList.remove('dropon'); document.body.classList.remove('homedrag');
            var d = e.dataTransfer.getData('text/plain').slice(5).split('#');
            if (e.dataTransfer.getData('text/plain').slice(0, 5) === 'home:' && (l.catalog || {})[d[0]]) homeDrop.fn(d[0], d[1] === 'p'); } : null});
      })) : null,
      // Zuhause shows neither the progress nor the receipts.
      !mode && homeOn(l) ? null : cnt, !mode && homeOn(l) ? null : bar, (!mode && !homeOn(l)) || mode === 'items' ? h('div', {class:'meta'}, [chips, budget]) : null,
      l.shared ? h('div', {class:'sync'}, [
        h('span', {class: navigator.onLine ? null : 'offline', text: syncText(l) +
          (others(l).length ? ' · mit ' + others(l).join(', ') : ' · noch niemand sonst')}),
        data.nick ? null : h('button', {type:'button', class:'nicklink', text:'Deinen Namen festlegen', onclick: function(){ setMode('list'); }})]) : null
    ]));
    var dues = mode ? [] : dueAll();
    if (dues.length) root.appendChild(h('button', {type:'button', class:'duebanner', onclick: function(){
      var other = dues.filter(function(x){ return x.l !== l; })[0];
      if (other && dues.every(function(x){ return x.l !== l; })){ data.current = other.l.id; changed(); }
    }}, [h('b', {text: dues.length + (dues.length === 1 ? ' To-do fällig: ' : ' To-dos fällig: ')}),
      document.createTextNode(dues.slice(0, 4).map(function(x){ return x.i.n + (x.l !== l ? ' (' + x.l.t + ')' : ''); }).join(', ') + (dues.length > 4 ? ' …' : ''))]));
    if (!mode){ var ab = actBanner(l); if (ab) root.appendChild(ab); }
    // The list chooser drops down over the content, just below the list name, instead of pushing it down.
    if (showLists){
      var ls = listSheet(l), tb = root.querySelector('.listbtn');
      root.appendChild(h('div', {class:'backdrop dropbg', onclick: function(){ showLists = false; render(); }}));
      root.appendChild(ls);
      ls.style.top = Math.max(8, tb ? tb.getBoundingClientRect().bottom + 6 : 64) + 'px';
    }
    if (!mode && !homeOn(l)){
      var bc = k.bill ? billsCard(l) : null, old = k.bill && logOpen(l).length ? expenseCard(l) : null;
      var cc = bc || old ? null : k.price && k.who && !hasLog(l) ? costCard(l) : null;
      [bc, old, cc].forEach(function(x){ if (x) root.appendChild(x); });
    }
    if (mode === 'list') root.appendChild(listSettings(l));
    if (mode === 'backup') root.appendChild(backup());
    if (mode === 'konto') root.appendChild(accountSettings());
    if (mode === 'look') root.appendChild(lookSettings());

    if (mode || !homeOn(l) || recOn(l) || planOn(l)) homeFreeze = null;
    if (!mode && homeOn(l)) (recOn(l) ? recipeView(l) : planOn(l) ? planView(l) : homeList(l)).forEach(function(x){ if (x) root.appendChild(x); });
    // Groups sit in their own container: 2–3 columns on wide screens (CSS), one column on the phone.
    else if (mode !== 'list' && mode !== 'backup' && mode !== 'look' && mode !== 'konto'){
      if (!mode) root.appendChild(quickAdd(l));
      var grid = root.appendChild(h('div', mode === 'groups' ? {class:'groups', 'data-sbox':'grp', 'data-box':'g'} : {class:'groups'})); l.groups.forEach(function(g){
      var all = items.filter(function(i){ return i.g === g.id; });
      var shown = all.filter(function(i){ return (f === 'all' || (f === 'wish' ? i.wish && !i.d : f === 'today' ? !i.d && !!i.due && i.due <= td : (f === 'done') === !!i.d)) && condMatch(l, i) && shopMatch(l, i); })
        .sort(function(a, b){ return (a.d ? 1 : 0) - (b.d ? 1 : 0) || (byCat ? catRank(l, a.n) - catRank(l, b.n) : 0) || (k.pri ? (a.pri || 9) - (b.pri || 9) : 0) || (k.due ? (a.due || '9') < (b.due || '9') ? -1 : (a.due || '9') > (b.due || '9') ? 1 : 0 : 0); });
      var list = h('div', {class:'list'});
      shown.forEach(function(i){ list.appendChild(row(l, i)); });
      if (!shown.length) list.appendChild(h('div', {class:'empty', text: !all.length ? 'Noch keine Einträge.' :
        filter === 'done' ? 'Noch nichts erledigt.' : 'Alles erledigt.'}));
      var closed = !mode && !!collapsed[l.id + '/' + g.id];
      grid.appendChild(h('section', mode === 'groups' ? {'data-sort':'grp', 'data-key': g.id} : mode ? null : groupDrop(l, g),
        mode === 'groups' ? [groupHead(l, g, all.length), attEditor(l, g)]
        : mode === 'items' ? [plainTitle(g, all), list]
        : [groupTitle(l, g, all, closed), k.progress ? groupBar(all) : null, closed ? null : attRow(g), closed ? null : list]));
    }); }

    if (mode === 'groups') root.appendChild(groupAdd(l));
    if (!mode && !homeOn(l) && k.shop){
      var lat = l.items.filter(function(i){ return i.later; });
      if (lat.length){
        var lk = l.id + '/__later', lc = !!collapsed[lk], ll = h('div', {class:'list'});
        lat.forEach(function(i){ ll.appendChild(row(l, i)); });
        grid.appendChild(h('section', {class:'latersec'}, [h('h2', null, [h('button', {type:'button', class:'gtoggle', 'aria-expanded': String(!lc), onclick: function(){
          if (lc) delete collapsed[lk]; else collapsed[lk] = true; lsSet(KEY + ':collapsed', JSON.stringify(collapsed)); render();
        }}, [h('span', {class:'caret', 'aria-hidden':'true', text: lc ? '▸' : '▾'}), h('span', {text:'Später kaufen'})]), h('span', {text: String(lat.length)})]),
          lc ? null : h('p', {class:'pickhelp', text:'Nach rechts wischen holt einen Artikel zurück auf die Liste.'}), lc ? null : ll]));
      }
    }
    if (!mode && !homeOn(l)){ var often = oftenSection(l); if (often) grid.appendChild(often); }
    if (!mode && !homeOn(l) && ((done && k.clear) || (k.bill && (done || RECAPTCHA_KEY)))) root.appendChild(h('div', {class:'clearrow'}, [
      !k.bill || !(done || RECAPTCHA_KEY) ? null : h('button', {type:'button', class:'billbtn', text: done ? 'Einkauf abrechnen (' + done + ')' : 'Rechnung abrechnen', onclick: function(){ billing = true; scan = null; billVals = {}; status = ''; render(); }}),
      !k.clear || !done ? null : confirmBtn('clear', 'Erledigte entfernen (' + done + ')',
      done + (done === 1 ? ' Eintrag' : ' Einträge') + ' wirklich entfernen?', 'clearbtn', function(){
        dropItems(l, l.items.filter(function(i){ return i.d && !i.bid && !(k.due && i.rep); }), 'Erledigte entfernt');
      })]));
    wideLayout(l, root);
    document.body.classList.toggle('pickopen', !!picker);
    if (!mode && !viewer && !picker) root.appendChild(h('button', {type:'button', class:'fab', 'aria-label':'Eintrag hinzufügen', text:'+',
      onclick: k.tiles ? openPicker : function(){ openAdd(''); }}));
    Object.keys(sel).forEach(function(id){ if (!l.items.some(function(x){ return x.id === id; })) delete sel[id]; });
    if (!mode && Object.keys(sel).length) root.appendChild(selBar(l));
    if (adding !== null) root.appendChild(addSheet(l));
    if (editId && !mode){ var es = editSheet(l); if (es) root.appendChild(es); }
    if (attFor !== null) root.appendChild(attSheet(l));
    if (billing){ var bs = billSheet(l); if (bs) root.appendChild(bs); }
    if (picker){ var pp = pickerPage(l); root.appendChild(pp); pp.querySelector('.pickbody').scrollTop = pickScroll; }
    if (picker && detail) root.appendChild(detailSheet(l));
    if (aiAdd) root.appendChild(aiSheet(l));
    else if (recEdit) root.appendChild(recEditSheet(l));
    else if (cook) root.appendChild(cookSheet(l));
    else if (recOpen) root.appendChild(recSheet(l));
    else if (aisleEdit) root.appendChild(aisleSheet(l));
    if (varPick) root.appendChild(varSheet(l));
    if (scanner){ root.appendChild(scannerSheet()); var sv = $('scan-video'); if (sv && scanner.stream && sv.srcObject !== scanner.stream){ sv.srcObject = scanner.stream; sv.play().catch(function(){}); } }
    root.appendChild(h('div', {class:'status', role:'status', text: status}));
    root.appendChild(h('div', {class:'status', text: 'Version ' + APP_VERSION}));
    if (viewer) root.appendChild(h('div', {class:'viewer' + (viewer.pages ? ' pdf' : ''), role:'dialog', 'aria-label': viewer.name}, [
      viewer.pages || h('img', {src: viewer.url, alt: viewer.name}),
      h('div', {class:'vbar'}, [h('span', {text: viewer.name}),
        h('button', {type:'button', text:'Speichern', onclick: function(){ download(viewer.url, viewer.name); }}),
        h('button', {type:'button', text:'Schließen', onclick: function(){ try { history.back(); } catch(e){ closeViewer(); } }})])]));
  }

  var MODES = {items: 'Einträge', groups: 'Gruppen', list: 'Liste', konto: 'Konto', look: 'Design', backup: 'Backup'};
  function setMode(m){
    mode = m; showLists = false; openId = null; confirmKey = null; linkFor = null; status = '';
    render(); window.scrollTo(0, 0);
  }
  function openAdd(gid){
    adding = gid; status = ''; render();
    var n = $('add-name'); if (n) n.focus();
  }
  function addSheet(l){
    return h('div', null, [
      h('div', {class:'backdrop', onclick: function(){ adding = null; render(); }}),
      h('div', {class:'addsheet', role:'dialog', 'aria-label':'Eintrag hinzufügen'}, [addForm(l)])]);
  }

  var ACCEPT = 'image/*,application/pdf,.doc,.docx,.xls,.xlsx,.odt,.ods,.txt,.csv';
  function attSheet(l){
    var g = l.groups.filter(function(x){ return x.id === attFor; })[0];
    if (!g){ attFor = null; return null; }
    var close = function(){ attFor = null; render(); };
    var file = h('input', {type:'file', id:'att-file', class:'visually-hidden', accept: ACCEPT, onchange: function(e){
      var f = e.target.files && e.target.files[0]; attFor = null; addFile(l, g, f); }});
    var url = h('input', {id:'att-url', inputmode:'url', autocapitalize:'off', placeholder:'https://…', 'aria-label':'Adresse'});
    var nm = h('input', {id:'att-name', placeholder:'Titel (optional)', 'aria-label':'Titel', maxlength:'80'});
    return h('div', null, [
      h('div', {class:'backdrop', onclick: close}),
      h('div', {class:'addsheet', role:'dialog', 'aria-label':'Anhang hinzufügen'}, [
        h('form', {class:'add', onsubmit: function(e){
          e.preventDefault(); if (!url.value.trim()) return;
          attFor = null; addLink(l, g, url.value, nm.value);
        }}, [
          h('div', {class:'sheethead'}, [h('h3', {text:'Anhang zu „' + g.t + '“'}), h('button', {type:'button', class:'ghost', text:'Schließen', onclick: close})]),
          h('label', {class:'filepick', for:'att-file', text:'Foto oder Datei wählen'}), file,
          h('p', {class:'hint', text:'oder einen Link anheften:'}),
          url, nm, h('button', {type:'submit', class:'ghost', text:'Link anheften'})])])]);
  }

  function oftenSection(l){
    var list = rem(l) ? catSorted(l) : [];
    if (!list.length) return null;
    var key = l.id + '/__often', closed = !!collapsed[key];
    var toggle = h('button', {type:'button', class:'gtoggle', 'aria-expanded': String(!closed), onclick: function(){
      if (closed) delete collapsed[key]; else collapsed[key] = true;
      lsSet(KEY + ':collapsed', JSON.stringify(collapsed)); render();
    }}, [h('span', {class:'caret', 'aria-hidden':'true', text: closed ? '▸' : '▾'}), h('span', {text:'Öfter gekauft'})]);
    return h('section', {class:'often'}, [h('h2', null, [toggle, h('span', {text: String(list.length)})]),
      closed ? null : h('div', {class:'quick'}, quickChips(l, list))]);
  }

  function plainTitle(g, all){
    return h('h2', null, [h('span', {text: g.t}), h('span', {text: all.filter(function(i){ return i.d; }).length + '/' + all.length})]);
  }

  function groupAdd(l){
    var gname = h('input', {id:'new-group', placeholder:'Neue Gruppe', 'aria-label':'Name der neuen Gruppe', maxlength:'60'});
    return h('form', {class:'add row', onsubmit: function(e){
      e.preventDefault();
      var t = gname.value.trim(); if (!t) return;
      l.groups.push({id: uid('g'), t: t}); push(l, {groups: groupsDoc(l)}); changed('Gruppe hinzugefügt');
    }}, [gname, h('button', {type:'submit', text:'Gruppe hinzufügen'})]);
  }

  // Collections: bar + percentage per group, "komplett" once everything is ticked.
  function groupBar(all){
    var d = all.filter(function(i){ return i.d; }).length, pct = all.length ? Math.round(d / all.length * 100) : 0;
    var bar = h('div', {class:'gbar' + (all.length && d === all.length ? ' full' : ''), role:'progressbar', 'aria-valuenow': String(pct),
      'aria-valuemin':'0', 'aria-valuemax':'100'}, [h('i')]);
    bar.firstChild.style.width = pct + '%';
    return bar;
  }
  function groupCount(l, all){
    var d = all.filter(function(i){ return i.d; }).length;
    if (!kind(l).progress || !all.length) return d + '/' + all.length;
    return d === all.length ? '✓ komplett · ' + d + '/' + all.length : d + '/' + all.length + ' · ' + Math.round(d / all.length * 100) + ' %';
  }
  function groupTitle(l, g, all, closed){
    var key = l.id + '/' + g.id, n = (g.att || []).length;
    var toggle = h('button', {type:'button', class:'gtoggle', 'aria-expanded': String(!closed), onclick: function(){
      if (closed) delete collapsed[key]; else collapsed[key] = true;
      lsSet(KEY + ':collapsed', JSON.stringify(collapsed)); render();
    }}, [h('span', {class:'caret', 'aria-hidden':'true', text: closed ? '▸' : '▾'}), h('span', {text: g.t})]);
    return h('h2', MOUSE.matches ? {draggable:'true', title:'Ziehen: Gruppe verschieben', ondragstart: dragStart('group:' + g.id)} : null, [toggle, h('span', {class:'gright'}, [
      h('span', {class: kind(l).progress && all.length && all.every(function(i){ return i.d; }) ? 'gfull' : null,
        text: (closed && n ? n + (n === 1 ? ' Anhang · ' : ' Anhänge · ') : '') + groupCount(l, all)}),
      h('button', {type:'button', class:'gadd', 'aria-label':'Anhang zu ' + g.t + ' hinzufügen', text:'+', onclick: function(){ attFor = g.id; status = ''; render(); }})])]);
  }

  function attChip(a){
    var ic = a.kind === 'link' ? '↗' : /^image\//.test(a.type) ? '▣' : '▤';
    var kids = [h('span', {class:'ic', 'aria-hidden':'true', text: ic}), h('span', {class:'nm', text: a.name})];
    if (a.kind === 'file' && a.size) kids.push(h('span', {class:'sz', text: fileSize(a.size)}));
    var url = a.kind === 'link' ? safeUrl(a.url) : null;
    if (url) return h('a', {class:'att', href: url, target:'_blank', rel:'noopener noreferrer'}, kids);
    return h('button', {type:'button', class:'att', onclick: function(){ if (a.kind === 'file') openAtt(a); }}, kids);
  }
  function attRow(g){
    if (!g.att || !g.att.length) return null;
    return h('div', {class:'atts'}, g.att.map(attChip));
  }
  function attEditor(l, g){
    var chips = (g.att || []).map(function(a){
      return h('span', {class:'att'}, [h('span', {class:'ic', 'aria-hidden':'true', text: a.kind === 'link' ? '↗' : '▤'}),
        h('span', {class:'nm', text: a.name}),
        confirmBtn('a:' + a.id, '×', 'Löschen?', 'attdel', function(){
          g.att = (g.att || []).filter(function(x){ return x !== a; });
          dropFile(a); push(l, {groups: groupsDoc(l)}); changed();
        })]);
    });
    var file = h('input', {type:'file', id:'file-' + g.id, class:'visually-hidden',
      accept: ACCEPT,
      onchange: function(e){ addFile(l, g, e.target.files && e.target.files[0]); }});
    chips.push(h('label', {class:'att add', for: 'file-' + g.id, text:'+ Foto / Datei'}), file);
    chips.push(h('button', {type:'button', class:'att add', text:'+ Link', onclick: function(){ linkFor = linkFor === g.id ? null : g.id; render(); }}));
    if (linkFor === g.id){
      var url = h('input', {id:'link-url-' + g.id, inputmode:'url', autocapitalize:'off', placeholder:'https://…', 'aria-label':'Adresse'});
      var nm = h('input', {id:'link-name-' + g.id, placeholder:'Titel (optional)', 'aria-label':'Titel', maxlength:'80'});
      chips.push(h('form', {class:'linkform', onsubmit: function(e){ e.preventDefault(); addLink(l, g, url.value, nm.value); }},
        [url, nm, h('button', {type:'submit', text:'Link hinzufügen'})]));
    }
    return h('div', {class:'atts'}, chips);
  }

  function groupHead(l, g, n){
    var byId = function(id){ return l.groups.filter(function(x){ return x.id === id; })[0]; };
    return h('div', {class:'grouphead'}, [sortGrip('grp', function(k, b, bef){
        moveBefore(l.groups, byId(k), bef ? byId(bef) : null); push(l, {groups: groupsDoc(l)}); changed('Gruppe „' + byId(k).t + '“ verschoben'); }),
      h('input', {id:'g-' + g.id, 'aria-label':'Gruppenname', value: g.t, maxlength:'60', onchange: function(e){
        var t = e.target.value.trim(); if (t){ g.t = t; push(l, {groups: groupsDoc(l)}); changed(); } }}),
      confirmBtn('g:' + g.id, '×', n ? 'Mit ' + n + ' Einträgen löschen?' : 'Löschen?', 'del', function(){
        var p = {};
        (g.att || []).forEach(dropFile);
        l.items.forEach(function(i){ if (i.g === g.id) p['items.' + i.id] = DEL; });
        l.groups = l.groups.filter(function(x){ return x !== g; });
        l.items = l.items.filter(function(i){ return i.g !== g.id; });
        p.groups = groupsDoc(l); push(l, p);
        changed();
      })]);
  }

  var newKind = 'shop', newTpl = '';
  // Copies: groups get new ids, entries are copied open (no ticks, no people), photos stay with the original.
  function copyList(src, title){
    var map = {}, nl = blankList(title);
    nl.groups = src.groups.map(function(g){ var id = uid('g'); map[g.id] = id; return {id: id, t: g.t}; });
    nl.items = src.items.map(function(i, ix){ return {id: uid('i'), g: map[i.g] || nl.groups[0].id, n: i.n, note: i.note || '', p: typeof i.p === 'number' ? i.p : null,
      d: false, o: ix, a: '', q: qty(i), m: i.m, u: i.u, sh: i.sh, pri: i.pri, rep: i.rep, due: i.due, dueT: i.dueT, sub: (i.sub || []).map(function(x){ return {t: x.t, d: false}; })}; });
    nl.k = src.k; nl.remember = src.remember; nl.look = src.look ? JSON.parse(JSON.stringify(src.look)) : undefined;
    if (src.catalog) nl.catalog = JSON.parse(JSON.stringify(src.catalog));
    return nl;
  }
  function templateOf(l){ var c = copyList(l, l.t); return {t: l.t, k: l.k, remember: l.remember, look: c.look, groups: c.groups, items: c.items}; }
  function listMove(k, b, bef){
    var byId = function(id){ return data.lists.filter(function(x){ return x.id === id; })[0]; };
    moveBefore(data.lists, byId(k), bef ? byId(bef) : null); changed();
  }
  function listSheet(l){
    var name = h('input', {id:'new-list', placeholder:'Neue Liste, z. B. Switch-Spiele', 'aria-label':'Name der neuen Liste', maxlength:'60'});
    var nk = kindSelect('new-kind', newKind, function(e){ newKind = e.target.value; });
    var tp = (data.templates || []).length ? h('select', {id:'new-tpl', 'aria-label':'Vorlage', onchange: function(e){ newTpl = e.target.value; }},
      [h('option', {value:'', text:'Ohne Vorlage'})].concat(data.templates.map(function(t, ix){ return h('option', {value: String(ix), text:'Vorlage: ' + t.t, selected: newTpl === String(ix)}); }))) : null;
    var archived = data.lists.filter(function(x){ return x.archived; });
    return h('div', {class:'sheet drop'}, [h('div', {'data-sbox':'list', 'data-box':'l'}, data.lists.filter(function(x){ return !x.archived; }).map(function(x){
      return h('div', {class:'lwrap', 'data-sort':'list', 'data-key': x.id}, [sortGrip('list', listMove), h('button', {type:'button', class:'lrow', 'aria-current': String(x === l), onclick: function(){
        data.current = x.id; showLists = false; openId = null; confirmKey = null; changed(); }},
        [h('b', null, [h('i', {class:'ldot', style:'background:' + (ACCENTS[effLook(x).accent || ''] || ACCENTS[''])[1]}), document.createTextNode(x.t)]), h('span', {text: (x.k && x.k !== 'other' && KINDS[x.k] ? KINDS[x.k].t + ' · ' : '') + (x.shared ? 'geteilt · ' : '') + doneOf(x) + '/' + x.items.length})])]);
    }))].concat([h('form', {onsubmit: function(e){
      e.preventDefault();
      var t = name.value.trim(); if (!t) return;
      var tpl = newTpl !== '' && (data.templates || [])[+newTpl], nl = tpl ? copyList(tpl, t) : blankList(t);
      setKind(nl, tpl ? tpl.k || newKind : newKind);
      data.lists.push(nl); data.current = nl.id; showLists = false; mode = '';
      changed('Liste angelegt');
      if (data.account) shareList(nl, true);
    }}, [name, nk, tp, h('button', {type:'submit', text:'Anlegen'})]), archived.length ? h('details', {class:'archive'}, [h('summary', {text:'Archiv (' + archived.length + ')'})].concat(archived.map(function(x){
      return h('div', {class:'lrow arch'}, [h('b', {text: x.t}), h('button', {type:'button', class:'ghost', text:'Wiederherstellen', onclick: function(){
        delete x.archived; data.current = x.id; showLists = false; changed('„' + x.t + '“ wiederhergestellt'); }})]); }))) : null,
      h('button', {type:'button', class:'ghost acctlink', text: data.account ? 'Konto und Verbinden' : 'Anmelden und Verbinden', onclick: function(){ setMode('konto'); }})]));
  }

  // Google account: users/<uid> = {lists: {sid: {t, arch}}, prefs: {t, nick, look, theme, templates, filter, per: {sid: {bycat, sf, cf}}}}.
  // Signed in, every list lives in the cloud (it is "shared" with yourself); other people still join per link.
  var userSub = null, prefsTimer = null, lastPrefs = '', userReady = false;
  function acct(){ return fb && fb.user && !fb.user.isAnonymous ? fb.user : null; }
  function prefsDirty(){
    if (typeof data === 'undefined' || !data || !data.account) return;
    clearTimeout(prefsTimer); prefsTimer = setTimeout(pushPrefs, 800);
  }
  function prefsNow(){
    var per = {}, lists = {};
    data.lists.forEach(function(l){
      if (!l.shared) return;
      lists[l.shared] = {t: l.t, arch: !!l.archived, priv: !!l.priv};
      var x = {}; ['bycat', 'sf', 'cf'].forEach(function(f){ var v = lsGet(KEY + ':' + f + ':' + l.id); if (v) x[f] = v; });
      if (Object.keys(x).length) per[l.shared] = x;
    });
    return {prefs: {space: data.space || '', nick: data.nick || '', look: parse(lsGet(KEY + ':look')) || {}, theme: lsGet(KEY + ':theme') || '', templates: data.templates || [],
      filter: lsGet(KEY + ':filter') || 'all', per: per}, lists: lists};
  }
  function pushPrefs(){
    // Nothing is sent before the account copy has been read once, so a fresh device cannot overwrite it with defaults.
    var a = acct(); if (!a || !userReady) return;
    var now = prefsNow(), js = JSON.stringify(now);
    if (js === lastPrefs) return;
    lastPrefs = js; now.prefs.t = data.prefsT = Date.now();
    fb.fs.setDoc(fb.fs.doc(fb.db, 'users', a.uid), now, {merge: true})
      .catch(function(e){ status = 'Konto-Abgleich fehlgeschlagen (' + errText(e) + ')'; render(); });
  }
  function userListDel(sid){
    var a = acct(); if (!a) return;
    var p = {}; p['lists.' + sid] = fb.fs.deleteField();
    fb.fs.updateDoc(fb.fs.doc(fb.db, 'users', a.uid), p).catch(function(){});
  }
  function subscribeUser(){
    var a = acct(); if (!a || userSub) return;
    userSub = fb.fs.onSnapshot(fb.fs.doc(fb.db, 'users', a.uid), applyUser,
      function(e){ status = 'Konto nicht erreichbar (' + errText(e) + ') – später nochmal versuchen'; requestRender(); });
  }
  function applyUser(snap){
    if (!snap.exists()){ if (!snap.metadata.fromCache){ userReady = true; lastPrefs = ''; pushPrefs(); } return; }
    if (!snap.metadata.fromCache) userReady = true;
    var d = snap.data(), ls = d.lists || {}, known = data.acctSids || [], hidden = data.hidden || [], pr = d.prefs, newer = pr && pr.t > (data.prefsT || 0), any = false;
    // lists deleted on another device disappear here as well
    data.lists = data.lists.filter(function(l){ if (l.shared && known.indexOf(l.shared) >= 0 && !ls[l.shared]){ any = true; return false; } return true; });
    Object.keys(ls).forEach(function(sid){
      var l = byShared(sid);
      if (!l && hidden.indexOf(sid) < 0 && /^[a-z0-9]{20,40}$/.test(sid)){
        data.lists.push({id: uid('l'), t: ls[sid].t || 'Liste', groups: [], items: [], shared: sid, joining: true, archived: !!ls[sid].arch, priv: !!ls[sid].priv}); any = true;
      } else if (l && newer && (!!l.archived !== !!ls[sid].arch || !!l.priv !== !!ls[sid].priv)){ l.archived = !!ls[sid].arch; l.priv = !!ls[sid].priv; any = true; }
    });
    data.acctSids = Object.keys(ls);
    if (newer){
      data.prefsT = pr.t;
      if (pr.nick) data.nick = pr.nick;
      if (typeof pr.space === 'string' && pr.space !== (data.space || '')){ if (pr.space) data.space = pr.space; else delete data.space; spaceInfo = ''; spaceWho = {}; }
      data.templates = pr.templates || [];
      try {
        localStorage.setItem(KEY + ':look', JSON.stringify(pr.look || {}));
        localStorage.setItem(KEY + ':theme', pr.theme || '');
        localStorage.setItem(KEY + ':filter', pr.filter || 'all');
        Object.keys(pr.per || {}).forEach(function(sid){ var l = byShared(sid); if (!l) return;
          ['bycat', 'sf', 'cf'].forEach(function(f){ if (pr.per[sid][f] !== undefined) localStorage.setItem(KEY + ':' + f + ':' + l.id, pr.per[sid][f]); }); });
      } catch(e){}
      filter = pr.filter || filter; applyTheme(); any = true;
    }
    if (any){ data.lists = data.lists.filter(function(x){ return !untouched(x); }); cur(); }
    if (newer) lastPrefs = JSON.stringify(prefsNow());
    if (any){ save(); subscribeAll(); }
    prefsDirty();
    requestRender();
  }
  function afterAuth(){
    var u = fb.auth.currentUser, old = fb.user && fb.user.isAnonymous && fb.uid !== u.uid ? fb.uid : '';
    // Signing in to an account used before replaces this device's anonymous id: its nameless member entries go.
    if (old) data.lists.forEach(function(l){
      if (!l.shared || !(l.members || {})[old]) return;
      delete l.members[old]; var p = {}; p['members.' + old] = DEL; push(l, p);
    });
    fb.user = u; fb.uid = u.uid; data.uid = u.uid;
    data.account = u.isAnonymous ? null : {uid: u.uid, name: u.displayName || '', email: u.email || ''};
    if (data.account && !data.nick && u.displayName) data.nick = u.displayName.split(' ')[0];
    memberDone = {}; data.lists.forEach(ensureMember);
    if (userSub){ userSub(); userSub = null; }
    userReady = false;
    save();
    if (data.account){
      subscribeUser();
      // local-only lists move into the account, one after another
      data.lists.filter(function(l){ return !l.shared && !untouched(l); }).reduce(function(p, l){ return p.then(function(){ return shareList(l, true); }); }, Promise.resolve())
        .then(function(){ prefsDirty(); });
    }
    render();
  }
  function signIn(){
    status = 'Anmeldung …'; render();
    initFirebase().then(function(){
      var A = fb.authMod, prov = new A.GoogleAuthProvider();
      // Linking keeps this device's id (and its list memberships); an account used before signs in instead.
      return A.linkWithPopup(fb.auth.currentUser, prov).catch(function(e){
        var cred = (e.code === 'auth/credential-already-in-use' || e.code === 'auth/email-already-in-use') && A.GoogleAuthProvider.credentialFromError(e);
        if (cred) return A.signInWithCredential(fb.auth, cred);
        throw e;
      });
    }).then(function(){ status = ''; afterAuth(); toast('Angemeldet – deine Listen werden abgeglichen'); })
      .catch(function(e){ status = 'Anmeldung fehlgeschlagen (' + errText(e) + ')'; render(); });
  }
  function signOutNow(){
    var A = fb.authMod;
    A.signOut(fb.auth).then(function(){ return A.signInAnonymously(fb.auth); }).then(function(){ afterAuth(); toast('Abgemeldet – die Listen bleiben auf diesem Gerät'); });
  }
  // Bearbeiten → Konto: Google account, own name, connection to another person
  function accountSettings(){
    return h('div', {class:'add'}, [
      h('h3', {text:'Konto'}), accountBox(),
      h('h3', {text:'App weitergeben'}), appShareBox(),
      h('h3', {text:'Dein Name'}),
      h('p', {class:'hint', text:'So sehen dich die anderen in geteilten Listen. Gilt für alle deine Listen.'}),
      h('input', {id:'nick', 'aria-label':'Dein Name', placeholder:'z. B. Nika', value: data.nick || '', maxlength:'30', onchange: function(e){
        data.nick = e.target.value.trim();
        data.lists.forEach(ensureMember);
        changed(data.nick ? 'Name gespeichert' : 'Name entfernt');
      }}),
      h('h3', {text:'Mit Person verbinden'}), spaceBox()]);
  }
  function accountBox(){
    var a = data.account;
    if (!a) return h('div', {class:'spacebox acct'}, [
      h('p', {class:'hint', text:'Mit Google anmelden: Alle Listen, Name und Design sind dann auf jedem Gerät da, auf dem du angemeldet bist (Handy, PC).'}),
      h('button', {type:'button', class:'ghost', text:'Mit Google anmelden', onclick: signIn})]);
    return h('div', {class:'spacebox acct'}, [
      h('p', {class:'hint'}, [document.createTextNode('Angemeldet als '), h('b', {text: a.name || a.email}), document.createTextNode(a.name && a.email ? ' (' + a.email + ')' : '')]),
      confirmBtn('signout', 'Abmelden', 'Wirklich abmelden?', 'ghost', signOutNow)]);
  }
  function spaceBox(){
    var joinPart = [h('p', {class:'hint', text:'Code oder Link bekommen? Hier eingeben oder einfügen:'}), joinForm()];
    if (!data.space) return h('div', {class:'spacebox'}, [
      h('p', {class:'hint', text:'Mit einer anderen Person verbinden: Die Listen, die du auswählst, habt ihr dann beide.' + (data.account ? ' Die Verbindung gilt auf allen Geräten deines Kontos.' : '')}),
      h('button', {type:'button', class:'ghost', text:'Person einladen', onclick: connectSpace})].concat(joinPart));
    var mine = data.lists.filter(function(l){ return !l.archived && !untouched(l); });
    return h('div', {class:'spacebox'}, [
      h('p', {class:'hint', text: spaceInfo && spaceInfo !== 'Verbunden' ? spaceInfo + '.'
        : !spaceInfo ? 'Verbindung wird hergestellt …'
        : whoText() !== 'der verbundenen Person' ? 'Du bist mit ' + whoText() + ' verbunden. Die angehakten Listen seht ihr beide:'
        : 'Du bist mit einer anderen Person verbunden. Die angehakten Listen seht ihr beide:'}),
      h('ul', {class:'spacelists'}, mine.map(function(l){
        var cb = h('input', {type:'checkbox', id:'sp-' + l.id, checked: !!l.shared && !l.priv, onchange: function(){ setSpaceShare(l, cb.checked); }});
        return h('li', null, [h('label', {for: cb.id}, [cb, h('span', {text: l.t})])]);
      })),
      h('button', {type:'button', class:'ghost', text:'Code für eine weitere Person', onclick: function(){ makeInvite('space', data.space); }}),
      inviteView(data.space)].concat(joinPart).concat([
      confirmBtn('space', 'Verbindung trennen', 'Wirklich trennen?', 'ghost', function(){
        delete data.space; spaceInfo = ''; spaceWho = {}; invite = null; changed('Verbindung getrennt – geteilte Listen bleiben erhalten');
      })]));
  }

  function linkTools(link, id, title, text){
    var out = h('input', {id: id, readonly:true, value: link, 'aria-label':'Link', onfocus: function(e){ e.target.select(); }});
    return [out, h('div', {class:'row'}, [
      h('button', {type:'button', class:'ghost', text:'Link kopieren', onclick: function(){
        var ok = function(){ status = 'Link kopiert'; render(); };
        if (navigator.clipboard && navigator.clipboard.writeText) navigator.clipboard.writeText(link).then(ok, function(){ out.select(); });
        else out.select();
      }}),
      navigator.share ? h('button', {type:'button', text:'Senden', onclick: function(){
        navigator.share({title: title, text: text, url: link}).catch(function(){});
      }}) : null])];
  }

  // Background check: Chrome fires 'periodicsync' for installed apps about once or twice a day, at its own choosing.
  var remindInfo = '';
  function reminderBox(){
    var ok = 'Notification' in window && 'serviceWorker' in navigator, perm = ok ? Notification.permission : 'denied';
    return h('div', {class:'rememberbox'}, [h('h3', {text:'Erinnerungen'}),
      h('p', {class:'hint', text: !ok ? 'Dieses Gerät unterstützt keine Benachrichtigungen.' : perm === 'denied' ? 'Benachrichtigungen sind blockiert – in den App-Einstellungen von Android erlauben.'
        : 'Die App schaut im Hintergrund etwa ein- bis zweimal am Tag nach fälligen To-dos und meldet sich. Wann genau, entscheidet Chrome. Für eine feste Uhrzeit: To-do ändern → „In Kalender eintragen“.'}),
      remindInfo ? h('p', {class:'hint', text: remindInfo}) : null,
      ok && perm !== 'denied' ? h('div', {class:'row'}, [
        h('button', {type:'button', class:'ghost', text: perm === 'granted' ? 'Erneut einschalten' : 'Erinnerungen einschalten', onclick: enableReminders}),
        h('button', {type:'button', class:'ghost', text:'Jetzt prüfen', onclick: function(){
          navigator.serviceWorker.ready.then(function(r){ if (r.active) r.active.postMessage('due-check'); });
          remindInfo = 'Prüfung gestartet – die Benachrichtigung sollte gleich erscheinen.'; render();
        }})]) : null]);
  }
  function enableReminders(){
    Notification.requestPermission().then(function(p){
      if (p !== 'granted'){ remindInfo = 'Ohne Erlaubnis für Benachrichtigungen geht es nicht.'; return render(); }
      return navigator.serviceWorker.ready.then(function(r){
        if (!r.periodicSync){ remindInfo = 'Benachrichtigungen erlaubt, aber der Hintergrund-Check fehlt hier (nur Chrome mit installierter App). Der Hinweis in der App bleibt.'; return render(); }
        return r.periodicSync.register('due-check', {minInterval: 12 * 3600 * 1000}).then(function(){
          remindInfo = 'Erinnerungen sind eingeschaltet.'; render();
        }, function(){ remindInfo = 'Chrome hat den Hintergrund-Check abgelehnt – ist die App installiert (nicht nur im Browser offen)?'; render(); });
      });
    });
  }
  // Suggestions: the usual values plus everything already used in this list.
  var ZS = ['neu', 'wie neu', 'gebraucht', 'OVP', 'beschädigt'], SEL = ['häufig', 'selten', 'sehr selten', 'legendär'];
  function condValues(l, f, base){
    var seen = {}, out = [];
    base.concat(l.items.map(function(i){ return i[f] || ''; })).forEach(function(n){ if (n && !seen[n.toLowerCase()]){ seen[n.toLowerCase()] = 1; out.push(n); } });
    return out;
  }
  // Filter per phone and list: '' or 'zs:<value>' / 'sel:<value>'.
  function condFilter(l){ return lsGet(KEY + ':cf:' + l.id) || ''; }
  function condMatch(l, i){
    var f = condFilter(l); if (!f || !kind(l).cond) return true;
    var ix = f.indexOf(':'); return (i[f.slice(0, ix)] || '').toLowerCase() === f.slice(ix + 1).toLowerCase();
  }
  // Shops: names used on entries and receipts; filter per phone and list ('' = all, '~' = without shop).
  function shopNames(l){
    var seen = {}, out = [];
    var add = function(n){ n = (n || '').trim(); if (n && !seen[n.toLowerCase()]){ seen[n.toLowerCase()] = 1; out.push(n); } };
    l.items.forEach(function(i){ add(i.sh); });
    Object.keys(l.bills || {}).forEach(function(k){ add(l.bills[k].shop); });
    return out;
  }
  function shopFilter(l){ return kind(l).shop ? lsGet(KEY + ':sf:' + l.id) || '' : ''; }
  function shopMatch(l, i){
    var f = shopFilter(l); if (!f) return true;
    return f === '~' ? !i.sh : (i.sh || '').toLowerCase() === f.toLowerCase();
  }
  function shopSelect(l){
    var used = []; l.items.forEach(function(i){ if (i.sh && used.every(function(x){ return x.toLowerCase() !== i.sh.toLowerCase(); })) used.push(i.sh); });
    var cur = shopFilter(l);
    if (!used.length && !cur) return null;
    return h('select', {class:'condsel', 'aria-label':'Nach Geschäft filtern', onchange: function(e){ lsSet(KEY + ':sf:' + l.id, e.target.value); render(); }},
      [h('option', {value:'', text:'Alle Geschäfte'})].concat(used.map(function(v){ return h('option', {value: v, text: v, selected: cur.toLowerCase() === v.toLowerCase()}); }),
        [h('option', {value:'~', text:'Ohne Geschäft', selected: cur === '~'})]));
  }
  // Wish list: open entries marked "gewünscht", shared as plain text (WhatsApp etc.).
  function wishShare(l){
    var ws = l.items.filter(function(i){ return i.wish && !i.d; });
    if (!ws.length) return null;
    var text = 'Wunschliste „' + l.t + '“:\n' + l.groups.map(function(g){
      var gi = ws.filter(function(i){ return i.g === g.id; });
      return gi.length ? g.t + ':\n' + gi.map(function(i){ return '– ' + i.n + (i.note ? ' (' + i.note + ')' : ''); }).join('\n') : '';
    }).filter(Boolean).join('\n\n');
    return h('button', {type:'button', class:'chip', text:'Wunschliste teilen', onclick: function(){
      if (navigator.share) navigator.share({title: 'Wunschliste ' + l.t, text: text}).catch(function(){});
      else if (navigator.clipboard) navigator.clipboard.writeText(text).then(function(){ toast('Wunschliste kopiert'); });
    }});
  }
  function condSelect(l){
    var used = function(fld){ var seen = {}, out = []; l.items.forEach(function(i){ var v = i[fld]; if (v && !seen[v.toLowerCase()]){ seen[v.toLowerCase()] = 1; out.push(v); } }); return out; };
    var zs = used('zs'), sel = used('sel'), cur = condFilter(l);
    if (!zs.length && !sel.length) return null;
    return h('select', {class:'condsel', 'aria-label':'Nach Zustand oder Seltenheit filtern', onchange: function(e){ lsSet(KEY + ':cf:' + l.id, e.target.value); render(); }},
      [h('option', {value:'', text:'Alle Zustände'})].concat(
        zs.map(function(v){ return h('option', {value:'zs:' + v, text:'Zustand: ' + v, selected: cur.toLowerCase() === ('zs:' + v).toLowerCase()}); }),
        sel.map(function(v){ return h('option', {value:'sel:' + v, text:'Seltenheit: ' + v, selected: cur.toLowerCase() === ('sel:' + v).toLowerCase()}); })));
  }
  function kindHint(l){
    var k = kind(l), on = [];
    if (k.qty) on.push('Anzahl'); if (k.price) on.push('Preise'); if (k.who) on.push('Person'); if (k.due) on.push('Fälligkeit mit Erinnerung'); if (k.progress) on.push('Fortschritt pro Gruppe'); if (k.cond) on.push('Zustand und Seltenheit'); if (k.wish) on.push('Wunschliste'); if (k.shop) on.push('Geschäft pro Eintrag'); if (k.pri) on.push('Priorität');
    if (k.remember) on.push('Einträge merken'); if (k.bill) on.push('Abrechnen'); if (k.tiles) on.push('Kachel-Auswahl');
    return 'Bestimmt, welche Funktionen die Liste zeigt: ' + (on.length ? on.join(', ') : 'nur Abhaken') + '.';
  }
  // A new shopping list remembers entries right away; other categories only hide features, data stays.
  function setKind(l, k){
    l.k = k; var p = {k: k};
    if (k === 'shop' && !l.remember){ l.remember = true; p.remember = true; rememberExisting(l); }
    push(l, p);
  }
  function listSettings(l){
    return h('div', {class:'add'}, [
      h('h3', {text:'Name der Liste'}),
      h('input', {id:'list-name', 'aria-label':'Name der Liste', value: l.t, maxlength:'60', onchange: function(e){
        var t = e.target.value.trim(); if (t){ l.t = t; push(l, {t: t}); changed(); } }}),
      h('h3', {text:'Art der Liste'}),
      h('p', {class:'hint', text: kindHint(l)}),
      kindSelect('list-kind', l.k, function(e){ setKind(l, e.target.value); changed('Art: ' + kind(l).t); }),
      kind(l).remember ? rememberBox(l) : null,
      rem(l) ? holidayBox() : null,
      kind(l).due ? reminderBox() : null,
      aiUsageBox(),
      actHistory(l),
      shareBox(l),
      h('h3', {text:'Kopieren und Vorlagen'}),
      h('div', {class:'row'}, [
        h('button', {type:'button', class:'ghost', text:'Liste duplizieren', onclick: function(){
          var nl = copyList(l, l.t + ' (Kopie)'); data.lists.push(nl); data.current = nl.id; mode = ''; changed('Kopie angelegt');
        }}),
        h('button', {type:'button', class:'ghost', text:'Als Vorlage speichern', onclick: function(){
          data.templates = (data.templates || []).filter(function(t){ return t.t !== l.t; }).concat([templateOf(l)]);
          changed('Vorlage „' + l.t + '“ gespeichert');
        }})]),
      (data.templates || []).length ? h('ul', {class:'members'}, data.templates.map(function(t, ix){
        return h('li', null, [h('b', {text: t.t}), h('span', {text: t.items.length + ' Einträge'}),
          confirmBtn('tpl:' + ix, '×', 'Löschen?', 'attdel', function(){ data.templates.splice(ix, 1); changed('Vorlage gelöscht'); })]); })) : null,
      h('h3', {text:'Archiv'}),
      h('button', {type:'button', class:'ghost', text:'Liste archivieren', onclick: function(){
        l.archived = true;
        var next = data.lists.filter(function(x){ return !x.archived; })[0];
        if (next) data.current = next.id; else { var nl = blankList('Meine Liste'); data.lists.push(nl); data.current = nl.id; }
        mode = ''; changed('„' + l.t + '“ archiviert – in der Listen-Auswahl unter „Archiv“');
      }}),
      confirmBtn('list', 'Liste löschen', l.shared ? 'Nur für mich löschen?' : 'Liste „' + l.t + '“ wirklich löschen?', 'danger', function(){
        data.lists = data.lists.filter(function(x){ return x !== l; });
        if (l.shared){ hide(l.shared); userListDel(l.shared); }
        mode = ''; changed('Liste gelöscht');
      }),
      l.shared && l.owner && l.owner === myUid() ? confirmBtn('listall', 'Für alle löschen', 'Für alle Mitglieder löschen?', 'danger', function(){ deleteForAll(l); }) : null,
      l.shared && !l.owner ? h('button', {type:'button', class:'ghost', text:'Mich als Admin festlegen', onclick: function(){
        l.owner = myUid(); push(l, {owner: l.owner}); changed('Du bist Admin dieser Liste und kannst sie für alle löschen');
      }}) : null
    ]);
  }

  // One tap adds a remembered entry; if it is already open in the list, its quantity goes up by one.
  var catOpen = false;
  function takeOver(l, c){
    var ex = openItem(l, c.n), msg;
    if (ex){ ex.q = qty(ex) + 1; pushItem(l, ex); msg = '„' + c.n + '“: jetzt ' + ex.q + ' Stück'; }
    else {
      var g = l.groups.filter(function(x){ return x.id === c.g; })[0] || l.groups.filter(function(x){ return x.id === addGroup; })[0] || l.groups[0];
      if (!g){ g = {id: uid('g'), t: 'Allgemein'}; l.groups.push(g); push(l, {groups: groupsDoc(l)}); }
      var ni = {id: uid('i'), g: g.id, n: c.n, note: '', p: typeof c.p === 'number' ? c.p : null, d: false, o: Date.now(), a: '', q: 1};
      l.items.push(ni); pushItem(l, ni); logAct(l, 'add', [ni.n]);
      msg = '„' + c.n + '“ hinzugefügt';
    }
    remember(l, {n: c.n, p: c.p, g: c.g});
    changed(msg); toast(msg);
  }

  function unremembered(l){
    var cat = l.catalog || {}, seen = {};
    return l.items.filter(function(i){
      var k = catKey(i.n);
      if (cat[k] || seen[k]) return false;
      return (seen[k] = true);
    });
  }
  function rememberExisting(l){
    var miss = unremembered(l), p = {};
    l.catalog = l.catalog || {};
    miss.forEach(function(i){ var k = catKey(i.n); l.catalog[k] = {n: i.n, p: typeof i.p === 'number' ? i.p : null, g: i.g, c: 1, t: i.o || Date.now()}; p['catalog.' + k] = l.catalog[k]; });
    if (miss.length) push(l, p);
    return miss.length;
  }

  function rememberBox(l){
    var on = !!l.remember, cat = l.catalog || {}, keys = Object.keys(cat).sort(function(a, b){
      return (cat[b].c || 0) - (cat[a].c || 0) || cat[a].n.localeCompare(cat[b].n, 'de'); });
    var box = [h('label', {class:'toggle', for:'remember'}, [
      h('input', {type:'checkbox', id:'remember', checked: on, onchange: function(e){
        l.remember = e.target.checked; push(l, {remember: l.remember});
        var n = l.remember ? rememberExisting(l) : 0;
        if (n) catOpen = true;
        changed(!l.remember ? 'Einträge werden nicht mehr gemerkt' : n ? 'Einträge werden gemerkt – ' + n + ' vorhandene übernommen' : 'Einträge werden gemerkt');
      }}),
      h('span', null, [h('b', {text:'Einträge merken'}), h('small', {text:'Jeder Eintrag wird gespeichert und unter „Öfter gekauft“ und im +-Fenster zum schnellen Hinzufügen angeboten. Preis und Gruppe werden übernommen.'})])])];
    var miss = on ? unremembered(l).length : 0;
    if (miss) box.push(h('button', {type:'button', class:'ghost', text: miss + (miss === 1 ? ' vorhandenen Eintrag' : ' vorhandene Einträge') + ' merken',
      onclick: function(){ var n = rememberExisting(l); catOpen = true; changed(n + ' Einträge gemerkt'); }}));
    if (on && !keys.length && !miss) box.push(h('p', {class:'hint', text:'Noch nichts gemerkt – neue Einträge werden ab jetzt gespeichert.'}));
    if (on && keys.length) box.push(h('details', {class:'catalog', open: catOpen, ontoggle: function(e){ catOpen = e.target.open; }},
      [h('summary', {text:'Gemerkte Einträge (' + keys.length + ')'}),
      h('ul', null, keys.map(function(k){
        var c = cat[k], save = function(f, msg){ var p = {}; p['catalog.' + k + '.' + f] = c[f]; push(l, p); changed(msg); };
        return h('li', null, [
          h('div', {class:'ctop'}, [h('span', {class:'cn', text: c.n}), (function(){ var t = priceTrend(l, c.n); return t.length > 1 ? trendChip(t[0].p - t[1].p) : null; })(), h('span', {class:'cc', text: (c.c || 0) + '× gekauft'})]),
          h('div', {class:'cbot'}, [
          h('select', {id:'cg-' + k, class:'cgin', 'aria-label':'Gruppe für ' + c.n, onchange: function(e){
            c.g = e.target.value; save('g', 'Gruppe von „' + c.n + '“ gespeichert'); }},
            [h('option', {value:'', text:'Gruppe …', selected: !l.groups.some(function(g){ return g.id === c.g; })})].concat(
            l.groups.map(function(g){ return h('option', {value: g.id, text: g.t, selected: g.id === c.g}); }))),
          h('input', {id:'cp-' + k, class:'cpin', type:'number', inputmode:'decimal', min:'0', step:'0.01', value: typeof c.p === 'number' ? String(c.p) : '', placeholder:'€',
            'aria-label':'Preis pro Stück für ' + c.n, onchange: function(e){
              var v = parseFloat(e.target.value);
              c.p = isNaN(v) ? null : v;
              save('p', c.p === null ? 'Preis von „' + c.n + '“ entfernt' : 'Preis von „' + c.n + '“ gespeichert');
            }}),
          confirmBtn('cat:' + k, '×', 'Vergessen?', 'attdel', function(){
            if (c.ph) dropFile(c.ph); delete l.catalog[k]; var p = {}; p['catalog.' + k] = DEL; push(l, p); changed('„' + c.n + '“ vergessen');
          })])]);
      }))]));
    return h('div', {class:'rememberbox'}, box);
  }

  function shareBox(l){
    if (!l.shared) return h('button', {type:'button', class:'ghost', text:'Liste teilen', onclick: function(){ shareList(l); }});
    return h('div', {class:'sharebox'}, [
      h('p', {class:'hint', text: data.space && !l.priv ? 'Geteilt mit ' + whoText() + '. Mit Code oder Link kann zusätzlich jemand nur diese Liste öffnen:'
        : data.space ? 'Nur bei dir, nicht bei ' + whoText() + '. Mit Code oder Link kann jemand nur diese Liste öffnen:'
        : 'Geteilt: Wer diesen Link in der App öffnet, sieht und bearbeitet die Liste mit. Gib ihn nur an Leute weiter, die mitmachen sollen.'})]
      .concat([memberList(l)])
      .concat(data.space ? [h('button', {type:'button', class:'ghost', text: l.priv ? 'Mit ' + whoText() + ' teilen' : 'Nicht mehr mit ' + whoText() + ' teilen', onclick: function(){ setSpaceShare(l, !!l.priv); }})] : [])
      .concat([h('button', {type:'button', class:'ghost', text:'Code für diese Liste', onclick: function(){ makeInvite('list', l.shared, l.t); }}), inviteView(l.shared)])
      .concat(linkShown === l.shared ? linkTools(shareLink(l.shared), 'share-link', l.t, 'Liste „' + l.t + '“ in der Nika-Liste:') : [])
      .concat([h('button', {type:'button', class:'ghost', text: linkShown === l.shared ? 'Link schließen' : 'Link anzeigen', onclick: function(){ linkShown = linkShown === l.shared ? null : l.shared; render(); }})])
      .concat([confirmBtn('unshare', 'Teilen beenden', 'Ab jetzt nur noch für mich?', 'ghost', function(){
        var p = {}; p['lists.' + l.shared] = DEL; spacePush(p); hide(l.shared);
        delete l.shared; changed('Liste wird nicht mehr abgeglichen');
      })]));
  }

  function memberList(l){
    var m = l.members || {}, me = myUid(), keys = Object.keys(m);
    if (!keys.length) return h('p', {class:'hint', text:'Noch keine Mitglieder bekannt.'});
    keys.sort(function(a, b){ return (a === me ? -1 : b === me ? 1 : 0); });
    return h('ul', {class:'members', 'aria-label':'Mitglieder'}, keys.map(function(k){
      var name = (m[k] && m[k].name) || 'Ohne Namen', seen = seenText(m[k] && m[k].seen);
      // Nameless entries are mostly old device ids (e.g. before a sign-in) and can be removed.
      var drop = k !== me && !(m[k] && m[k].name) ? confirmBtn('member:' + k, '×', 'Entfernen?', 'attdel', function(){
        delete m[k]; var p = {}; p['members.' + k] = DEL; push(l, p); changed('Eintrag „Ohne Namen“ entfernt'); }) : null;
      return h('li', null, [h('b', {text: name + (k === me ? ' (du)' : '') + (k === l.owner ? ' · Admin' : '')}), seen ? h('span', {text: 'zuletzt ' + seen}) : null, drop]);
    }));
  }

  // PC / tablet. WIDE (≥ 1200 px): lists on the left, cards on the right, tile page as a side panel.
  var mq = function(q){ try { return window.matchMedia(q); } catch(e){ return {matches: false}; } };
  var WIDE = mq('(min-width:1200px)'), MOUSE = mq('(pointer:fine)');
  try { WIDE.addEventListener('change', function(){ render(); }); } catch(e){}
  // Typing field above the groups (shown from 900 px): "2 l Milch, Brot" + Enter, read like "Text ohne KI".
  function quickAdd(l){
    var cat = l.catalog || {};
    var inp = h('input', {id:'quick-add', list:'quick-names', autocomplete:'off', placeholder:'Eintrag hinzufügen – z. B. 2 l Milch, Brot', 'aria-label':'Eintrag hinzufügen', maxlength:'300'});
    return h('form', {class:'quickadd', onsubmit: function(e){
      e.preventDefault(); var t = inp.value.trim(); if (!t) return;
      var items = parseList(l, t) || [{n: t.slice(0, 120), q: 1, m: null, u: '', note: '', g: ''}];
      var n = addParsed(l, items);
      changed(); toast(n === 1 ? '„' + items[0].n + '“ hinzugefügt' : n + ' Einträge hinzugefügt');
      var f = $('quick-add'); if (f) f.focus();
    }}, [inp, h('datalist', {id:'quick-names'}, Object.keys(cat).map(function(k){ return h('option', {value: cat[k].n}); })),
      h('button', {type:'submit', text:'Hinzufügen'})]);
  }
  // Lists on the left, with "Bearbeiten" (the header's button is hidden then); folds to a narrow strip (per device).
  function listNav(l){
    var folded = lsGet(KEY + ':navc') === '1', fold = function(){ lsSet(KEY + ':navc', folded ? '0' : '1'); render(); };
    var edit = mode ? h('button', {type:'button', class:'editbtn on', 'aria-pressed':'true', title:'Fertig', text: folded ? '✓' : '✓ Fertig', onclick: function(){ setMode(''); }})
      : h('button', {type:'button', class:'editbtn', 'aria-pressed':'false', title:'Bearbeiten', text: folded ? '✎' : 'Bearbeiten', onclick: function(){ setMode('items'); }});
    if (folded) return h('nav', {class:'lside folded', 'aria-label':'Listen'}, [
      h('button', {type:'button', class:'navfold', title:'Listen zeigen', 'aria-label':'Listen zeigen', text:'»', onclick: fold}), edit]);
    return h('nav', {class:'lside', 'aria-label':'Listen'}, [h('div', {class:'navhead'}, [h('h3', {text:'Listen'}),
      h('button', {type:'button', class:'navfold', title:'Einklappen', 'aria-label':'Listen einklappen', text:'«', onclick: fold})]), edit]
      .concat([h('div', {'data-sbox':'list', 'data-box':'l'}, data.lists.filter(function(x){ return !x.archived; }).map(function(x){
      return h('div', {class:'lwrap', 'data-sort':'list', 'data-key': x.id}, [sortGrip('list', listMove), h('button', {type:'button', class:'lrow', 'aria-current': String(x === l), onclick: function(){ data.current = x.id; openId = null; confirmKey = null; sel = {}; changed(); }},
        [h('b', null, [h('i', {class:'ldot', style:'background:' + (ACCENTS[effLook(x).accent || ''] || ACCENTS[''])[1]}), document.createTextNode(x.t)]),
         h('span', {text: doneOf(x) + '/' + x.items.length})])]);
    }))], [h('button', {type:'button', class:'ghost', text:'+ Neue Liste · Archiv', onclick: function(){ showLists = true; render(); }})]));
  }
  // Wide page: lists | (header across the whole width, below it the content and the cards on the right).
  // The header never shares its width with the cards, so its buttons stay put when the cards come and go.
  // Only flow content is in root yet (sheets come later in render).
  function wideLayout(l, root){
    root.classList.toggle('wide3', WIDE.matches);
    if (!WIDE.matches) return;
    var main = h('div', {class:'wmain'}), head = h('div', {class:'whead'}), body = h('div', {class:'wbody'}), cont = h('div', {class:'wcont'}), side = h('aside', {class:'wside', 'aria-label':'Übersicht'});
    var isHead = function(c){ return c.classList && ['top', 'duebanner', 'actbanner', 'backdrop', 'drop'].some(function(x){ return c.classList.contains(x); }); };
    [].slice.call(root.childNodes).forEach(function(c){ (isHead(c) ? head : c.classList && c.classList.contains('costs') ? side : cont).appendChild(c); });
    [].forEach.call(cont.querySelectorAll('.groups > .often, .groups > .latersec'), function(c){ side.appendChild(c); });
    body.appendChild(cont); if (side.children.length) body.appendChild(side);
    main.appendChild(head); main.appendChild(body);
    root.appendChild(listNav(l)); root.appendChild(main);
  }
  // Drag with the mouse: an entry (grip ⠿) onto another group or before another entry; a group by its title.
  function groupDrop(l, g){
    if (!MOUSE.matches) return null;
    var on = function(e){ e.preventDefault(); e.currentTarget.classList.add('dropon'); };
    return {'data-g': g.id, ondragover: on, ondragleave: function(e){ if (!e.currentTarget.contains(e.relatedTarget)) e.currentTarget.classList.remove('dropon'); },
      ondrop: function(e){
        e.preventDefault(); e.currentTarget.classList.remove('dropon');
        var d = e.dataTransfer.getData('text/plain');
        if (d.slice(0, 6) === 'group:'){
          var src = l.groups.filter(function(x){ return x.id === d.slice(6); })[0];
          if (!src || src === g) return;
          l.groups = l.groups.filter(function(x){ return x !== src; }); l.groups.splice(l.groups.indexOf(g), 0, src);
          push(l, {groups: groupsDoc(l)}); return changed('Gruppe „' + src.t + '“ verschoben');
        }
        if (d.slice(0, 5) !== 'item:') return;
        var it = l.items.filter(function(x){ return x.id === d.slice(5); })[0]; if (!it) return;
        var before = e.target.closest && e.target.closest('.swipe'), ids = [].map.call(e.currentTarget.querySelectorAll('.swipe[data-id]'), function(x){ return x.dataset.id; })
          .filter(function(id){ return id !== it.id; });
        var at = before && before.dataset.id !== it.id ? ids.indexOf(before.dataset.id) : -1;
        if (at < 0) ids.push(it.id); else ids.splice(at, 0, it.id);
        if (it.g !== g.id){ it.g = g.id; it.later = false; pushItem(l, it); }
        saveOrder(l, ids);
      }};
  }
  // Sorting at the grip ⠿ with finger, pen or mouse: rows carry data-sort=<zone> + data-key, their box data-sbox=<zone> + data-box.
  // drop(key, box, beforeKey): beforeKey null = at the end of that box.
  function sortGrip(zone, drop){
    return h('span', {class:'sgrip', title:'Ziehen zum Sortieren', 'aria-hidden':'true', text:'⠿', onpointerdown: function(e){
      if (e.button > 0) return;
      e.preventDefault(); e.stopPropagation();
      var g = e.currentTarget, row = g.closest('[data-sort="' + zone + '"]'); if (!row) return;
      try { g.setPointerCapture(e.pointerId); } catch(err){}
      // a floating copy follows the pointer above everything (lists clip their rows); the row itself stays as a faded placeholder
      var x0 = e.clientX, y0 = e.clientY, rc = row.getBoundingClientRect(), mark = null, tgt = null, ghost = row.cloneNode(true);
      ghost.classList.add('sortghost'); ghost.style.left = rc.left + 'px'; ghost.style.top = rc.top + 'px'; ghost.style.width = rc.width + 'px';
      // the copy sits in box-less copies of its ancestors (display:contents), so their CSS still applies (e.g. the calendar columns)
      var gRoot = ghost;
      for (var an = row.parentElement; an && an !== document.body; an = an.parentElement){ var w = document.createElement(an.tagName); w.className = an.className; w.style.display = 'contents'; w.appendChild(gRoot); gRoot = w; }
      document.body.appendChild(gRoot); row.classList.add('sortsrc');
      var clear = function(){ if (mark) mark.classList.remove('sortbefore', 'sortafter', 'sortinto'); mark = null; };
      var move = function(ev){
        ghost.style.transform = 'translate(' + (ev.clientX - x0) + 'px,' + (ev.clientY - y0) + 'px)';
        var el = document.elementFromPoint(ev.clientX, ev.clientY);
        var r = el && el.closest('[data-sort="' + zone + '"]'), b = el && el.closest('[data-sbox="' + zone + '"]');
        clear(); tgt = null;
        if (r && r !== row){
          var bx = r.closest('[data-sbox="' + zone + '"]'), bb = r.getBoundingClientRect(), after = ev.clientY > bb.top + bb.height / 2;
          var rows = [].filter.call(bx.querySelectorAll('[data-sort="' + zone + '"]'), function(x){ return x !== row; }), nx = rows[rows.indexOf(r) + (after ? 1 : 0)];
          mark = r; r.classList.add(after ? 'sortafter' : 'sortbefore'); tgt = {box: bx.dataset.box, before: nx ? nx.dataset.key : null};
        } else if (b && !r){ mark = b; b.classList.add('sortinto'); tgt = {box: b.dataset.box, before: null}; }
        // near the screen edge the page scrolls along
        var vh = window.innerHeight; if (ev.clientY < 60 || ev.clientY > vh - 60) window.scrollBy(0, ev.clientY < 60 ? -12 : 12);
      };
      var end = function(ev){
        g.removeEventListener('pointermove', move); g.removeEventListener('pointerup', end); g.removeEventListener('pointercancel', end);
        gRoot.remove(); row.classList.remove('sortsrc'); clear();
        if (ev.type === 'pointerup' && tgt && tgt.before !== row.dataset.key) drop(row.dataset.key, tgt.box, tgt.before);
      };
      g.addEventListener('pointermove', move); g.addEventListener('pointerup', end); g.addEventListener('pointercancel', end);
    }});
  }
  // Moves x in arr in front of the element bef (or to the end); returns arr.
  function moveBefore(arr, x, bef){ arr.splice(arr.indexOf(x), 1); var at = bef != null ? arr.indexOf(bef) : -1; if (at < 0) arr.push(x); else arr.splice(at, 0, x); return arr; }
  function dragStart(data){ return function(e){ e.stopPropagation(); e.dataTransfer.setData('text/plain', data); e.dataTransfer.effectAllowed = 'move'; }; }
  // Several entries at once: Ctrl/Cmd click toggles one, Shift click a range; a bar at the bottom acts on all.
  var sel = {}, selLast = null;
  function selClick(l, i, e){
    if (!(e.ctrlKey || e.metaKey || e.shiftKey) || mode) return false;
    e.preventDefault(); e.stopImmediatePropagation();
    if (e.shiftKey && selLast){
      var ids = [].map.call(document.querySelectorAll('.swipe[data-id]'), function(x){ return x.dataset.id; }), a = ids.indexOf(selLast), b = ids.indexOf(i.id);
      if (a >= 0 && b >= 0) ids.slice(Math.min(a, b), Math.max(a, b) + 1).forEach(function(id){ sel[id] = true; });
    } else if (sel[i.id]) delete sel[i.id]; else sel[i.id] = true;
    selLast = i.id; render(); return true;
  }
  function selBar(l){
    var its = l.items.filter(function(x){ return sel[x.id]; }), k = kind(l), done = function(msg){ sel = {}; changed(); toast(msg); };
    return h('div', {class:'selbar', role:'toolbar', 'aria-label':'Auswahl'}, [h('b', {text: its.length + ' ausgewählt'}),
      h('button', {type:'button', text:'Abhaken', onclick: function(){
        var p = {}; its.forEach(function(x){ x.d = true; p['items.' + x.id + '.d'] = true; if (rem(l)) homeBought(l, x.n); });
        push(l, p); logAct(l, 'done', its.map(function(x){ return x.n; })); done(its.length + ' abgehakt'); }}),
      k.shop ? h('button', {type:'button', text:'Später', onclick: function(){ its.forEach(function(x){ x.later = !x.later; pushItem(l, x); }); done(its.length + ' verschoben'); }}) : null,
      h('select', {'aria-label':'In Gruppe verschieben', onchange: function(e){
        var gid = e.target.value; if (!gid) return;
        its.forEach(function(x){ x.g = gid; x.later = false; pushItem(l, x); }); done(its.length + ' verschoben'); }},
        [h('option', {value:'', text:'In Gruppe …'})].concat(l.groups.map(function(g){ return h('option', {value: g.id, text: g.t}); }))),
      h('button', {type:'button', class:'danger', text:'Löschen', onclick: function(){ sel = {}; dropItems(l, its, its.length + ' gelöscht'); }}),
      h('button', {type:'button', class:'ghost', text:'Aufheben', onclick: function(){ sel = {}; render(); }})]);
  }
  document.addEventListener('keydown', function(e){ if (e.key === 'Escape' && Object.keys(sel).length){ sel = {}; render(); } });
  // Mouse: small buttons on the row (edit, later, delete) and the grip to drag it.
  function hoverActs(l, i){
    if (mode || !MOUSE.matches) return null;
    var b = function(t, lab, fn, cls){ return h('button', {type:'button', class: cls || null, 'aria-label': lab + ' ' + i.n, title: lab, text: t,
      onclick: function(e){ e.preventDefault(); e.stopPropagation(); fn(); }}); };
    return h('span', {class:'hacts', onpointerdown: function(e){ e.stopPropagation(); }}, [
      b('✎', 'Ändern', function(){ editId = i.id; status = ''; render(); }),
      kind(l).shop ? b(i.later ? '↑' : '↓', i.later ? 'Jetzt kaufen' : 'Später kaufen', function(){ i.later = !i.later; pushItem(l, i); changed(); toast(i.later ? '„' + i.n + '“ auf später verschoben' : '„' + i.n + '“ wieder auf der Liste'); }) : null,
      b('×', 'Löschen', function(){ dropItems(l, [i], '„' + i.n + '“ gelöscht'); }, 'hdel'),
      h('span', {class:'grip', draggable:'true', title:'Ziehen: andere Gruppe oder Reihenfolge', 'aria-hidden':'true', text:'⠿', ondragstart: dragStart('item:' + i.id),
        onpointerdown: function(e){ e.stopPropagation(); }, onclick: function(e){ e.preventDefault(); e.stopPropagation(); }})]);
  }
  function row(l, i){
    if (mode === 'items' && openId === i.id) return editForm(l, i);
    var cb = h('input', {type:'checkbox', id:'c-' + i.id, checked: i.d,
      'aria-label': i.n, onchange: function(){
        if (cb.checked && kind(l).due && i.rep && i.due) return advance(l, i);
        if (cb.checked && i.gen && variants(l, i.n).length){ cb.checked = false; varPick = {pr: i.n, id: i.id}; return render(); }
        if (!cb.checked && i.gen) i.vr = '';
        if (!cb.checked) i.nx = '';
        i.d = cb.checked; var p = {}; p['items.' + i.id + '.d'] = i.d; push(l, p);
        if (i.d && rem(l)) homeBought(l, i.n);
        logAct(l, i.d ? 'done' : 'undone', [i.n]);
        changed(); }});
    var k = kind(l), q = k.qty ? qty(i) : 1, each = q > 1 && k.price && typeof i.p === 'number' ? q + ' × ' + euro(i.p) : '', who = k.who ? i.a : '', due = k.due && i.due && !(i.d && i.rep) ? i.due : '', cond = k.cond ? [i.zs, i.sel].filter(Boolean).join(' · ') : '', shp = k.shop ? i.sh || '' : '', ctg = k.shop && rem(l) && lsGet(KEY + ':bycat:' + l.id) === '1' ? catOf(l, i.n) : '', wsh = k.wish && i.wish && !i.d, subs = k.due ? i.sub || [] : [], rp = k.due && i.rep ? repText(i.rep) + (i.d && i.nx ? ' · wieder ' + dueText(i.nx) : '') + (i.rot && i.rot.length > 1 ? ' · ' + (i.d ? 'dann ' + nextTurn(i) : 'abwechselnd') : '') : '',
      pr = k.pri && i.pri && !i.d ? ['', 'hoch', 'mittel', 'niedrig'][i.pri] : '';
    // open shopping entries say what is already at home (only when something is there)
    var hi = k.shop && rem(l) && !i.d ? homeInfo(l, i.n, {m: i.m, u: i.u, q: qty(i)}) : null; if (hi && !hi.have && hi.txt === 'zuhause leer') hi = null;
    var txt = h('div', {class:'txt'}, [h('div', {class:'name'}, [q > 1 ? h('span', {class:'qty', text: q + '×'}) : null, k.qty && amtText(i) ? h('span', {class:'amt', text: amtText(i)}) : null, document.createTextNode(i.n)]),
      i.note || who || each || due || cond || rp || pr || subs.length || shp || wsh || ctg || i.vr || hi ? h('div', {class:'note'}, [hi ? h('span', {class: homeCls(hi), text: hi.txt}) : null, i.vr ? h('span', {class:'ctg', text: '→ ' + i.vr}) : null, ctg ? h('span', {class:'ctg', text: ctg}) : null, wsh ? h('span', {class:'wish', text:'★ gewünscht'}) : null,
        shp ? h('span', {class:'shop', text: shp}) : null,
        cond ? h('span', {class:'cond', text: cond}) : null,
        pr ? h('span', {class:'pri p' + i.pri, text: pr}) : null,
        rp ? h('span', {class:'rep', text: '↻ ' + rp}) : null,
        subs.length ? h('span', {class:'subcount', text: subs.filter(function(x){ return x.d; }).length + '/' + subs.length}) : null, due ? h('span', {class:'due' + (overdue(i) ? ' late' : ''), text: 'fällig ' + dueText(due, i.dueT)}) : null,
        who ? h('span', {class:'who', text: who}) : null, each ? h('span', {text: each}) : null,
        i.note ? h('span', {text: i.note}) : null]) : null,
      subs.length && !i.d ? h('div', {class:'subs', onclick: function(e){
        if (e.target.tagName === 'INPUT') return;
        e.preventDefault();
        var line = e.target.closest('.sub'), sb = line && line.querySelector('input');
        if (sb){ sb.checked = !sb.checked; sb.dispatchEvent(new Event('change')); }
      }}, subs.map(function(x, ix){
        var sc = h('input', {type:'checkbox', class:'subcb', id:'s-' + i.id + '-' + ix, checked: x.d, 'aria-label': x.t, onchange: function(){
          x.d = sc.checked; pushItem(l, i); changed(); }});
        var m = /^(.*?)\s*\(([^()]+)\)\s*$/.exec(x.t);
        return h('div', {class:'sub' + (x.d ? ' done' : '')}, [sc, h('span', {text: m ? m[1] : x.t}), m ? personChip(m[2]) : null]);
      })) : null]);
    var kids = [cb, i.ph ? thumb(i.ph) : null, txt];
    if (k.price && typeof i.p === 'number') kids.push(h('span', {class:'price', text: euro(cost(i))}));
    if (mode === 'items'){
      kids.push(h('button', {class:'chg', type:'button', 'aria-label': i.n + ' ändern', text:'Ändern',
        onclick: function(e){ e.preventDefault(); openId = i.id; render(); }}));
      kids.push(h('button', {class:'del', type:'button', 'aria-label': i.n + ' entfernen', text:'×',
        onclick: function(e){ e.preventDefault(); dropItems(l, [i], '„' + i.n + '“ gelöscht'); }}));
    }
    kids.push(hoverActs(l, i));
    var el = h('label', {class:'item' + (i.d ? ' done' : '') + (sel[i.id] ? ' sel' : ''), for: 'c-' + i.id}, kids);
    el.addEventListener('click', function(e){ selClick(l, i, e); });
    return mode ? el : gestures(l, i, el);
  }
  // Swipe left past 40 % of the row deletes it in one go (slides out, collapses, "Rückgängig" in the toast). A long
  // press arms the row: moving up/down then sorts it, releasing opens the edit sheet (so the finger never lands in it).
  // Both swallow the click that would tick the box.
  var blockUntil = 0;
  ['click', 'mousedown', 'mouseup'].forEach(function(t){ document.addEventListener(t, function(e){
    if (Date.now() < blockUntil){ e.preventDefault(); e.stopPropagation(); } }, true); });
  var editId = null;
  function gestures(l, i, el){
    var x0 = 0, y0 = 0, dx = 0, w = 0, drag = false, moved = false, eat = false, armed = false, timer = null, later = null;
    var sorting = false, sib = [], rects = [], me = 0, target = 0, hgt = 0;
    var openEdit = function(){ clearTimeout(later); if (!armed) return; armed = false; blockUntil = Date.now() + 400; editId = i.id; status = ''; render(); };
    var bg = h('div', {class:'sdel', 'aria-hidden':'true'}, [h('span', {text:'Löschen'})]);
    var bgr = kind(l).shop ? h('div', {class:'slater', 'aria-hidden':'true'}, [h('span', {text: i.later ? 'Jetzt kaufen' : 'Später'})]) : null;
    var wrap = h('div', {class:'swipe', 'data-id': i.id}, [bg, bgr, el]);
    var set = function(v){ el.style.transform = v ? 'translateX(' + v + 'px)' : ''; };
    var ptype = '';
    el.addEventListener('pointerdown', function(e){
      ptype = e.pointerType;
      if (ptype === 'mouse' && e.button !== 0) return;   // right click: see contextmenu
      x0 = e.clientX; y0 = e.clientY; dx = 0; drag = false; moved = false; eat = false; armed = false; w = el.offsetWidth || 300;
      clearTimeout(timer);
      timer = setTimeout(function(){ if (!moved){ armed = true; eat = true; el.classList.add('held'); try { navigator.vibrate && navigator.vibrate(15); } catch(err){} } }, 500);
    });
    var startSort = function(){
      sorting = true; armed = false; el.classList.remove('held');
      sib = [].filter.call(wrap.parentNode.children, function(c){ return c.classList.contains('swipe'); });
      rects = sib.map(function(c){ return c.getBoundingClientRect(); });
      me = sib.indexOf(wrap); target = me; hgt = rects[me].height;
      wrap.classList.add('lifted');
      sib.forEach(function(c){ if (c !== wrap) c.classList.add('shifting'); });
      try { navigator.vibrate && navigator.vibrate(10); } catch(err){}
    };
    var moveSort = function(my){
      var lo = rects[0].top - rects[me].top, hi = rects[rects.length - 1].bottom - rects[me].bottom;
      my = Math.max(lo, Math.min(hi, my));
      wrap.style.transform = 'translateY(' + my + 'px)';
      var center = rects[me].top + hgt / 2 + my, t = 0;
      sib.forEach(function(c, j){ if (j !== me && rects[j].top + rects[j].height / 2 < center) t++; });
      target = t;
      sib.forEach(function(c, j){
        if (j === me) return;
        var k = j < me ? j : j - 1, sh = j < me && k >= target ? hgt : j > me && k < target ? -hgt : 0;
        c.style.transform = sh ? 'translateY(' + sh + 'px)' : '';
      });
    };
    var endSort = function(){
      sorting = false; eat = true;
      var off = target === me ? 0 : target > me ? rects[target].bottom - rects[me].bottom : rects[target].top - rects[me].top;
      wrap.classList.add('settle'); wrap.style.transform = off ? 'translateY(' + off + 'px)' : '';
      setTimeout(function(){
        if (target === me){ sib.forEach(function(c){ c.classList.remove('shifting', 'lifted', 'settle'); c.style.transform = ''; }); return; }
        var order = sib.filter(function(c){ return c !== wrap; });
        order.splice(target, 0, wrap);
        saveOrder(l, order.map(function(c){ return c.dataset.id; }));
      }, 190);
    };
    // After the hold, the browser must not start scrolling: cancel the touch moves ourselves.
    el.addEventListener('touchmove', function(e){ if (armed || sorting) e.preventDefault(); }, {passive: false});
    el.addEventListener('pointermove', function(e){
      // A mouse or pen also moves without touching (hover): only a drag counts.
      if (e.pointerType !== 'touch' && !e.buttons) return;
      var mx = e.clientX - x0, my = e.clientY - y0;
      if (sorting){ moveSort(my); return; }
      if (armed){ if (Math.abs(my) > 8){ clearTimeout(later); try { el.setPointerCapture(e.pointerId); } catch(err){} startSort(); moveSort(my); } return; }
      if (!moved && Math.abs(mx) < 10 && Math.abs(my) < 10) return;
      moved = true; clearTimeout(timer);
      if (!drag && (mx < -16 || (mx > 16 && kind(l).shop)) && Math.abs(mx) > Math.abs(my) * 1.5){ drag = true; el.classList.add('dragging'); try { el.setPointerCapture(e.pointerId); } catch(err){} }
      if (drag){ dx = kind(l).shop ? mx : Math.min(0, mx); set(dx); wrap.classList.toggle('right', dx > 0); wrap.classList.toggle('armed', Math.abs(dx) > w * 0.4); }
    });
    var end = function(e){
      clearTimeout(timer);
      if (sorting){ endSort(); return; }
      if (armed){ el.classList.remove('held'); if (e.type === 'pointercancel') armed = false; else later = setTimeout(openEdit, 300); return; }
      if (!drag) return;
      drag = false; eat = true; el.classList.remove('dragging');
      if (e.type === 'pointercancel' || Math.abs(dx) <= w * 0.4){ set(0); wrap.classList.remove('armed'); return; }
      if (dx > 0){
        set(w + 20);
        wrap.style.height = wrap.offsetHeight + 'px';
        setTimeout(function(){ wrap.classList.add('gone'); wrap.style.height = '0px'; }, 160);
        setTimeout(function(){ i.later = !i.later; pushItem(l, i); changed(); toast(i.later ? '„' + i.n + '“ auf später verschoben' : '„' + i.n + '“ wieder auf der Liste'); }, 380);
        return;
      }
      set(-w - 20);
      wrap.style.height = wrap.offsetHeight + 'px';
      setTimeout(function(){ wrap.classList.add('gone'); wrap.style.height = '0px'; }, 160);
      setTimeout(function(){ dropItems(l, [i], '„' + i.n + '“ gelöscht'); }, 380);
    };
    el.addEventListener('pointerup', end);
    el.addEventListener('pointercancel', end);
    // Right click opens the edit sheet at once (on touch the long press above does it).
    el.addEventListener('contextmenu', function(e){
      e.preventDefault();
      if (ptype !== 'mouse') return;
      clearTimeout(timer); armed = false; el.classList.remove('held'); editId = i.id; status = ''; render();
    });
    el.addEventListener('click', function(e){
      if (eat){ eat = false; e.preventDefault(); if (armed) openEdit(); }
    });
    return wrap;
  }
  function editSheet(l){
    var i = l.items.filter(function(x){ return x.id === editId; })[0];
    if (!i){ editId = null; return null; }
    var close = function(){ editId = null; render(); };
    return h('div', null, [
      h('div', {class:'backdrop', onclick: close}),
      h('div', {class:'addsheet', role:'dialog', 'aria-label':'Eintrag ändern'}, [
        h('div', {class:'sheethead'}, [h('h3', {text:'Eintrag ändern'}), h('button', {type:'button', class:'ghost', text:'Schließen', onclick: close})]),
        editForm(l, i)])]);
  }

  function fields(l, i, prefix, preG){
    var cat = rem(l) ? l.catalog || {} : {}, f;
    f = {
      name: h('input', {id: prefix + '-name', 'aria-label':'Titel', placeholder:'Titel', value: i ? i.n : null, required:true, maxlength:'120',
        list: rem(l) ? prefix + '-known' : null, autocomplete:'off', oninput: function(){
          var c = cat[catKey(f.name.value)];
          if (c && c.g && !f.grp.dataset.touched && l.groups.some(function(g){ return g.id === c.g; })) f.grp.value = c.g;
          if (c && typeof c.p === 'number' && (!f.price.value || f.price.dataset.auto)){ f.price.value = String(c.p); f.price.dataset.auto = '1'; f.hint.textContent = 'Preis von „' + c.n + '“ übernommen'; }
          else if ((!c || typeof c.p !== 'number') && f.price.dataset.auto){ f.price.value = ''; delete f.price.dataset.auto; f.hint.textContent = ''; }
          if (f.quick) f.fillQuick(f.name.value);
        }}),
      known: rem(l) ? h('datalist', {id: prefix + '-known'}, Object.keys(cat).map(function(k){ return h('option', {value: cat[k].n}); })) : null,
      hint: h('p', {class:'hint autohint', 'aria-live':'polite'}),
      sh: h('input', {id: prefix + '-sh', 'aria-label':'Geschäft', placeholder:'Geschäft (optional)', value: i ? i.sh || '' : (lsGet(KEY + ':sf:' + l.id) || '').replace(/^~$/, '') || null,
        maxlength:'40', list: prefix + '-shl', autocomplete:'off'}),
      shl: h('datalist', {id: prefix + '-shl'}, shopNames(l).map(function(n){ return h('option', {value: n}); })),
      wish: h('input', {type:'checkbox', id: prefix + '-wish', class:'subcb', checked: !!(i && i.wish)}),
      amt: h('input', {id: prefix + '-amt', 'aria-label':'Menge', type:'number', inputmode:'decimal', min:'0', step:'any', placeholder:'Menge', value: i && typeof i.m === 'number' ? String(i.m) : null}),
      unit: h('select', {id: prefix + '-unit', 'aria-label':'Einheit'}, [h('option', {value:'', text:'Einheit'})].concat(UNITS.map(function(u){
        return h('option', {value: u, text: u, selected: !!i && i.u === u}); }))),
      qty: h('input', {id: prefix + '-qty', 'aria-label':'Anzahl', type:'number', inputmode:'numeric', min:'1', step:'1', placeholder:'Anzahl', value: i && qty(i) > 1 ? String(qty(i)) : null}),
      note: h('input', {id: prefix + '-note', 'aria-label':'Notiz', placeholder:'Notiz (optional)', value: i ? i.note || '' : null, maxlength:'160'}),
      price: h('input', {id: prefix + '-price', 'aria-label':'Preis in €', type:'number', inputmode:'decimal', min:'0', step:'0.01',
        placeholder:'Preis € (optional)', value: i && typeof i.p === 'number' ? String(i.p) : null}),
      grp: h('select', {id: prefix + '-group', 'aria-label':'Gruppe'}, l.groups.map(function(g){
        return h('option', {value:g.id, text:g.t, selected: i ? g.id === i.g : g.id === preG}); })),
      who: h('input', {id: prefix + '-who', 'aria-label':'Person', placeholder:'Person (optional)', value: i ? i.a || '' : null, maxlength:'30',
        list: prefix + '-people', autocomplete:'off'}),
      due: h('input', {id: prefix + '-due', 'aria-label':'Fällig am', type:'date', value: i ? i.due || '' : null}),
      dueT: h('input', {id: prefix + '-duet', 'aria-label':'Uhrzeit (optional)', type:'time', value: i ? i.dueT || '' : null}),
      rep: h('select', {id: prefix + '-rep', 'aria-label':'Wiederholen'}, REPS.map(function(o){
        var cur = i ? i.rep || '' : '', custom = /^d\d+$/.test(cur) && cur !== 'd1';
        return h('option', {value: o[0], text: o[0] === 'x' && custom ? repText(cur) : o[1], selected: o[0] === cur || (o[0] === 'x' && custom)}); })),
      every: h('input', {id: prefix + '-every', 'aria-label':'Alle wie viele Tage', type:'number', inputmode:'numeric', min:'2', step:'1', placeholder:'Tage',
        value: i && /^d\d+$/.test(i.rep || '') && i.rep !== 'd1' ? i.rep.slice(1) : null}),
      pri: h('select', {id: prefix + '-pri', 'aria-label':'Priorität'}, [[0, 'Priorität: keine'], [1, 'Priorität: hoch'], [2, 'Priorität: mittel'], [3, 'Priorität: niedrig']].map(function(o){
        return h('option', {value: String(o[0]), text: o[1], selected: (i ? i.pri || 0 : 0) === o[0]}); })),
      rot: h('input', {id: prefix + '-rot', 'aria-label':'Abwechselnd zuständig', placeholder:'Abwechselnd (optional): Nico, Max', maxlength:'120', list: prefix + '-people', autocomplete:'off',
        value: i && i.rot && i.rot.length ? i.rot.join(', ') : null}),
      sub: h('textarea', {id: prefix + '-sub', 'aria-label':'Unteraufgaben', rows:'3', placeholder:'Unteraufgaben (optional, eine pro Zeile, Person in Klammern: Fenster putzen (Max))'}),
      zs: h('input', {id: prefix + '-zs', 'aria-label':'Zustand', placeholder:'Zustand (optional)', value: i ? i.zs || '' : null, maxlength:'30', list: prefix + '-zsl', autocomplete:'off'}),
      zsl: h('datalist', {id: prefix + '-zsl'}, condValues(l, 'zs', ZS).map(function(n){ return h('option', {value: n}); })),
      sel: h('input', {id: prefix + '-sel', 'aria-label':'Seltenheit', placeholder:'Seltenheit (optional)', value: i ? i.sel || '' : null, maxlength:'30', list: prefix + '-sell', autocomplete:'off'}),
      sell: h('datalist', {id: prefix + '-sell'}, condValues(l, 'sel', SEL).map(function(n){ return h('option', {value: n}); })),
      people: h('datalist', {id: prefix + '-people'}, personNames(l).map(function(n){ return h('option', {value: n}); }))
    };
    f.price.addEventListener('input', function(){ delete f.price.dataset.auto; f.hint.textContent = ''; });
    f.sub.value = i ? (i.sub || []).map(function(x){ return x.t; }).join('\n') : '';
    f.dueLbl = h('span');
    f.dueClr = h('button', {type:'button', class:'ghost dueclr', 'aria-label':'Datum und Uhrzeit leeren', text:'×', onclick: function(){ f.due.value = ''; f.dueT.value = ''; }});
    var showEvery = function(){
      f.every.hidden = f.rep.value !== 'x';
      f.rot.hidden = !f.rep.value;
      f.dueLbl.textContent = f.rep.value ? 'Nächstes Mal' : 'Fällig am';
      f.due.title = f.rep.value ? 'Leer = ab heute' : '';
    };
    f.rep.addEventListener('change', showEvery); showEvery();
    f.grp.addEventListener('change', function(){ f.grp.dataset.touched = '1'; });
    if (rem(l) && !i && catSorted(l).length){
      f.quick = h('div', {class:'quick', 'aria-label':'Öfter gekauft'});
      f.fillQuick = function(q){
        q = (q || '').trim().toLowerCase();
        var list = catSorted(l).filter(function(c){ return !q || c.n.toLowerCase().indexOf(q) >= 0; }).slice(0, 12);
        f.quick.textContent = '';
        quickChips(l, list, function(c){
          f.name.value = c.n;
          f.name.dispatchEvent(new Event('input'));
          f.hint.textContent = '„' + c.n + '“ übernommen – Anzahl, Person oder Preis anpassen, dann „Hinzufügen“.';
        }, f.name.value.trim()).forEach(function(b){ f.quick.appendChild(b); });
      };
      f.fillQuick('');
    }
    f.price.setAttribute('placeholder', 'Preis/Stück €');
    return f;
  }
  // Hidden fields stay out of the DOM but keep their values, so switching the category loses nothing.
  function formBody(f, l){
    var k = kind(l);
    return [f.name, f.known, f.quick, f.note, h('div', {class:'row'}, [f.grp, k.who ? f.who : null]), f.people,
      k.due ? h('div', {class:'duerow three'}, [h('label', {class:'duelabel', for: f.due.id}, [f.dueLbl, f.due]), f.dueT, f.dueClr]) : null,
      k.due ? h('div', {class:'duerow'}, [f.rep, f.every]) : null, k.due ? f.rot : null, k.pri ? f.pri : null, k.due ? f.sub : null,
      k.cond ? h('div', {class:'row'}, [f.zs, f.sel]) : null, k.cond ? f.zsl : null, k.cond ? f.sell : null,
      k.qty ? h('div', {class:'row'}, [f.amt, f.unit]) : null,
      k.shop ? f.sh : null, k.shop ? f.shl : null,
      k.wish ? h('label', {class:'wishrow', for: f.wish.id}, [f.wish, h('span', {text:'Gewünscht (auf die Wunschliste)'})]) : null,
      k.qty || k.price ? h('div', {class:'row'}, [k.qty ? f.qty : null, k.price ? f.price : null]) : null, f.hint];
  }
  function read(l, f){
    var n = f.name.value.trim(), p = parseFloat(f.price.value), g = f.grp.value;
    if (!n) return null;
    if (!g){ g = uid('g'); l.groups.push({id: g, t: 'Allgemein'}); push(l, {groups: groupsDoc(l)}); }
    var a = f.who.value.trim(), known = personNames(l).filter(function(x){ return x.toLowerCase() === a.toLowerCase(); })[0];
    var q = parseInt(f.qty.value, 10);
    return {n:n, note:f.note.value.trim(), p: isNaN(p) ? null : p, g:g, a: known || a, q: q > 1 ? q : 1, due: f.due.value || '', dueT: f.due.value ? f.dueT.value || '' : '', zs: f.zs.value.trim(), sel: f.sel.value.trim(),
      rep: f.rep.value === 'x' ? (parseInt(f.every.value, 10) > 1 ? 'd' + parseInt(f.every.value, 10) : '') : f.rep.value,
      sh: f.sh.value.trim(), wish: f.wish.checked, pri: parseInt(f.pri.value, 10) || 0,
      rot: f.rep.value ? f.rot.value.split(',').map(function(t){ return normName(l, t.trim()).slice(0, 30); }).filter(Boolean) : [],
      m: parseFloat(f.amt.value) > 0 ? parseFloat(f.amt.value) : null, u: parseFloat(f.amt.value) > 0 ? f.unit.value : '',
      sub: f.sub.value.split('\n').map(function(t){ return t.trim().slice(0, 120); }).filter(Boolean)};
  }

  // Photo per entry: stored like a group attachment (IndexedDB, chunks in Firestore for shared lists), item field ph.
  function attachPhoto(l, i, f){
    if (!f) return;
    status = 'Foto wird gespeichert …'; render();
    prepare(f).then(function(blob){
      if (blob.size > MAX_FILE) throw {code: 'größer als 5 MB'};
      var a = {id: randomId(24), kind: 'file', name: 'Foto ' + i.n, type: blob.type || 'image/jpeg', size: blob.size};
      return idbPut(a.id, blob).then(function(){ return l.shared ? uploadFile(a) : null; }).then(function(){
        if (i.ph) dropFile(i.ph);
        i.ph = a; pushItem(l, i); changed('Foto gespeichert');
      });
    }).catch(function(err){ status = 'Foto nicht gespeichert (' + aiErr(err) + ').'; render(); });
  }
  // Photo per remembered article (catalog.<key>.ph), stored like an entry photo; shown in Zuhause and the Wochenplan.
  function catPhoto(l, k, f){
    var c = (l.catalog || {})[k]; if (!f || !c) return;
    status = 'Foto wird gespeichert …'; render();
    prepare(f).then(function(blob){
      if (blob.size > MAX_FILE) throw {code: 'größer als 5 MB'};
      var a = {id: randomId(24), kind: 'file', name: 'Foto ' + c.n, type: blob.type || 'image/jpeg', size: blob.size};
      return idbPut(a.id, blob).then(function(){ return l.shared ? uploadFile(a) : null; }).then(function(){
        if (c.ph) dropFile(c.ph);
        setHome(l, k, {ph: a}); toast('Foto gespeichert');
      });
    }).catch(function(err){ status = 'Foto nicht gespeichert (' + aiErr(err) + ').'; render(); });
  }
  // Thumbnail in the row: the blob comes from IndexedDB (or the shared chunks) once and stays as an object URL.
  var thumbs = {};
  function thumb(a){
    var b = h('button', {type:'button', class:'thumb', 'aria-label':'Foto öffnen', onclick: function(e){ e.preventDefault(); e.stopPropagation(); openAtt(a); }});
    if (isPdf(a)){ b.textContent = 'PDF'; return b; }
    var img = h('img', {alt:'', 'data-ph': a.id});
    b.appendChild(img);
    var u = thumbs[a.id];
    if (u && u !== 'loading') img.src = u;
    else if (!u){
      thumbs[a.id] = 'loading';
      fetchFile(a).then(function(blob){
        thumbs[a.id] = URL.createObjectURL(blob);
        [].forEach.call(document.querySelectorAll('img[data-ph="' + a.id + '"]'), function(x){ x.src = thumbs[a.id]; });
      }, function(){ delete thumbs[a.id]; });
    }
    return b;
  }
  function photoBox(l, i){
    var file = h('input', {type:'file', id:'ph-' + i.id, class:'visually-hidden', accept: PHOTO_ACCEPT, onchange: function(e){
      attachPhoto(l, i, e.target.files && e.target.files[0]);
    }});
    return h('div', {class:'row'}, [h('label', {class:'filepick small', for: file.id, text: i.ph ? 'Foto ersetzen' : 'Foto hinzufügen'}), file,
      i.ph ? h('button', {type:'button', class:'ghost', text:'Foto entfernen', onclick: function(){ dropFile(i.ph); i.ph = null; pushItem(l, i); changed('Foto entfernt'); }}) : null]);
  }
  // Renumber o for the rows of one list block in their new DOM order (o slots of the group are reused).
  function saveOrder(l, ids){
    var group = ids.map(function(id){ return l.items.filter(function(x){ return x.id === id; })[0]; }).filter(Boolean);
    var slots = group.map(function(x, ix){ return typeof x.o === 'number' ? x.o : ix; }).sort(function(a, b){ return a - b; });
    var p = {};
    group.forEach(function(x, ix){ var o = slots[ix] + (ix && slots[ix] <= slots[ix - 1] ? ix * 0.001 : 0); if (x.o !== o){ x.o = o; p['items.' + x.id + '.o'] = o; } });
    l.items.sort(function(a, b){ return (a.o || 0) - (b.o || 0); });
    push(l, p); changed();
  }
  function fixRep(v){ if (v.rep && !v.due) v.due = today(); if (v.rot && v.rot.length && !v.a) v.a = v.rot[0]; return v; }
  function editForm(l, i){
    var f = fields(l, i, 'e');
    return h('form', {class:'add' + (editId ? ' insheet' : ' edit'), onsubmit: function(e){
      e.preventDefault();
      var v = read(l, f); if (!v) return; fixRep(v);
      i.n = v.n; i.note = v.note; i.p = v.p; i.g = v.g; i.a = v.a; i.q = v.q; i.due = v.due; i.dueT = v.dueT; i.zs = v.zs; i.sel = v.sel; i.rep = v.rep; i.sub = mergeSubs(i.sub, v.sub); i.m = v.m; i.u = v.u; i.sh = v.sh; i.wish = v.wish; i.pri = v.pri; i.rot = v.rot; if (v.rot.length && !v.a) i.a = v.rot[0];
      pushItem(l, i); remember(l, v, true); openId = null; editId = null; changed();
    }}, formBody(f, l).concat([
      h('div', {class:'row'}, [
        h('button', {type:'button', class:'ghost', text:'Abbrechen', onclick: function(){ openId = null; editId = null; render(); }}),
        h('button', {type:'submit', text:'Übernehmen'})]),
      photoBox(l, i),
      kind(l).due && i.due ? h('button', {type:'button', class:'ghost', text:'In Kalender eintragen', onclick: function(){
        icsFile(l, {n: f.name.value.trim() || i.n, note: f.note.value.trim(), due: f.due.value || i.due, dueT: f.due.value ? f.dueT.value : i.dueT});
        toast('Kalenderdatei geladen – unten „Öffnen“ tippen');
      }}) : null]));
  }

  function addForm(l){
    var f = fields(l, null, 'add', adding || addGroup), pre = prefill;
    if (pre){
      f.name.value = pre.n; f.note.value = pre.note; if (pre.g) f.grp.value = pre.g;
      f.zs.value = pre.zs; f.sel.value = pre.sel;
      if (pre.m){ f.amt.value = String(pre.m); f.unit.value = pre.u; }
      f.name.dispatchEvent(new Event('input'));
    }
    return h('form', {class:'add', onsubmit: function(e){
      e.preventDefault();
      var v = read(l, f); if (!v) return; fixRep(v);
      var ex = kind(l).qty ? openItem(l, v.n) : null, msg;
      if (ex){
        ex.q = qty(ex) + v.q;
        if (v.p !== null) ex.p = v.p;
        if (v.a) ex.a = v.a;
        if (v.note) ex.note = v.note;
        if (v.due){ ex.due = v.due; ex.dueT = v.dueT; }
        if (v.zs) ex.zs = v.zs;
        if (v.sel) ex.sel = v.sel;
        if (v.rep) ex.rep = v.rep;
        addAmount(ex, v.m, v.u);
        if (v.sh) ex.sh = v.sh;
        if (v.wish) ex.wish = true;
        if (v.pri) ex.pri = v.pri;
        if (v.rot.length) ex.rot = v.rot;
        if (v.sub.length) ex.sub = mergeSubs(ex.sub, (ex.sub || []).map(function(x){ return x.t; }).concat(v.sub.filter(function(t){ return !(ex.sub || []).some(function(x){ return x.t === t; }); })));
        pushItem(l, ex); v.g = ex.g; msg = '„' + ex.n + '“: jetzt ' + ex.q + ' Stück';
      } else {
        var ni = {id: uid('i'), g:v.g, n:v.n, note:v.note, p:v.p, d:false, o: Date.now(), a: v.a, q: v.q, due: v.due, dueT: v.dueT, zs: v.zs, sel: v.sel, rep: v.rep, sub: mergeSubs([], v.sub), m: v.m, u: v.u, sh: v.sh, wish: v.wish, pri: v.pri, rot: v.rot};
        l.items.push(ni); pushItem(l, ni); logAct(l, 'add', [ni.n]); msg = '„' + v.n + '“ hinzugefügt';
      }
      remember(l, v);
      if (pre && pre.file) attachPhoto(l, ex || ni, pre.file);
      prefill = null; addGroup = v.g; adding = null;
      if (collapsed[l.id + '/' + v.g]){ delete collapsed[l.id + '/' + v.g]; lsSet(KEY + ':collapsed', JSON.stringify(collapsed)); }
      changed(msg); toast(msg);
    }}, [h('div', {class:'sheethead'}, [h('h3', {text:'Eintrag hinzufügen'}),
        h('button', {type:'button', class:'ghost', text:'Schließen', onclick: function(){ adding = null; prefill = null; render(); }})]),
      pre && pre.n ? null : aiTools()].concat(formBody(f, l), [h('button', {type:'submit', text:'Hinzufügen'}),
      status ? h('p', {class:'hint', text: status}) : null]));
  }

  // Design page (Bearbeiten → Design): everything applies at once and only on this phone.
  var lookScope = 'all';
  function lookSettings(){
    var l = cur(), own = l.look || {}, list = lookScope === 'list', o = list ? effLook(l) : look();
    var set = function(k, v){
      if (list){
        l.look = l.look || {};
        if (v === '~') delete l.look[k]; else l.look[k] = v;
        push(l, {look: l.look}); changed();
      } else { var p = look(); p[k] = v; lsSet(KEY + ':look', JSON.stringify(p)); render(); }
    };
    // In list scope every select gets "wie überall" (~) on top; the current value is the list's own one or ~.
    var withInherit = function(map){ if (!list) return map; var m = {'~': 'Wie überall'}; for (var k in map) m[k] = map[k]; return m; };
    var cur2 = function(k){ return list ? (own[k] !== undefined ? oldLook({tick: own.tick, hfont: own.hfont, accent: own.accent, font: own.font})[k] : '~') : o[k]; };
    var sel = function(id, label, map, val, on){
      return [h('label', {class:'blabel', for: id, text: label}), h('select', {id: id, onchange: function(e){ on(e.target.value); }},
        (Array.isArray(map) ? map : Object.keys(map).map(function(k){ return [k, Array.isArray(map[k]) ? map[k][0] : map[k]]; })).map(function(x){
          return h('option', {value: x[0], text: x[1], selected: x[0] === val}); }))];
    };
    var tog = function(id, label, val, on){
      return h('label', {class:'toggle', for: id}, [h('input', {type:'checkbox', id: id, checked: val, onchange: function(e){ on(e.target.checked); }}), h('span', null, [h('b', {text: label})])]);
    };
    var OWN_NAMES = {accent: 'Akzentfarbe', font: 'Schriftart', hfont: 'Überschriften', tick: 'Abhak-Symbol'};
    var ownKeys = LIST_KEYS.filter(function(k){ return own[k] !== undefined; });
    var demo = [['Kaffeebohnen', false], ['Milch', true], ['Brot', false]];
    var preview = h('div', {class:'list lookdemo', 'aria-label':'Vorschau'}, demo.map(function(d, ix){
      var cb = h('input', {type:'checkbox', id:'demo-' + ix, checked: d[1], onchange: function(){ lab.classList.toggle('done', cb.checked); }});
      var lab = h('label', {class:'item' + (d[1] ? ' done' : ''), for: cb.id}, [cb, h('div', {class:'txt'}, [h('div', {class:'name', text: d[0]}), h('div', {class:'note', text:'Vorschau'})]),
        ix === 0 ? h('span', {class:'price', text:'19,99 €'}) : null]);
      return lab;
    }));
    return h('div', {class:'add'}, [
      h('div', {class:'tabs scope', role:'tablist', 'aria-label':'Gilt für'}, [['all', 'Alle Listen'], ['list', 'Nur „' + l.t + '“']].map(function(x){
        return h('button', {type:'button', class:'tab', role:'tab', 'aria-selected': String(lookScope === x[0]), text: x[1], onclick: function(){ lookScope = x[0]; render(); }});
      })),
      h('p', {class:'hint', text: list ? 'Farbe, Schrift und Abhak-Symbol nur für diese Liste – bei geteilten Listen auch bei den anderen. „Wie überall“ übernimmt die allgemeine Einstellung.'
        : 'Gilt für alle deine Listen, außer eine Liste hat unter „Nur …“ etwas Eigenes.'}),
      // own values of the open list win over "Alle Listen" – say so, otherwise a change seems to do nothing
      !list && ownKeys.length ? h('div', {class:'rememberbox'}, [
        h('p', {class:'hint', text:'Die Vorschau zeigt das Design für alle Listen. „' + l.t + '“ hat eigene Einstellungen für ' + ownKeys.map(function(k){ return OWN_NAMES[k]; }).join(', ') + ' – die gelten dort weiter.'}),
        h('button', {type:'button', class:'ghost', text:'Eigene Einstellungen von „' + l.t + '“ entfernen', onclick: function(){ l.look = {}; push(l, {look: {}}); changed('„' + l.t + '“ nutzt jetzt das Design für alle Listen'); }})]) : null,
      h('h3', {text:'Vorschau'}), h('h2', null, [h('span', {text:'Gruppe'}), h('span', {text:'1/3'})]), preview,
      h('h3', {text:'Farben'})].concat(
      list ? [] : sel('theme', 'Hell / Dunkel', {'': 'Automatisch (wie Android)', light: 'Hell', dark: 'Dunkel'}, lsGet(KEY + ':theme') || '', function(v){ lsSet(KEY + ':theme', v); applyTheme(); render(); }),
      sel('look-accent', 'Akzentfarbe', withInherit(ACCENTS), cur2('accent'), function(v){ set('accent', v); }),
      [h('h3', {text:'Schrift'})],
      sel('look-font', 'Schriftart', withInherit(FONTS), cur2('font'), function(v){ set('font', v); }),
      sel('look-hfont', 'Überschriften (Listenname, Gruppen, Fenster)', withInherit({'': 'Wie die Schriftart (Standard)', pixel: 'Pixel'}), cur2('hfont'), function(v){ set('hfont', v); }),
      list ? [] : sel('look-size', 'Größe', [['0.9', 'Klein'], ['1', 'Normal'], ['1.12', 'Groß'], ['1.25', 'Sehr groß']], o.size, function(v){ set('size', v); }),
      [h('h3', {text:'Einträge'})],
      sel('look-tick', 'Abhak-Symbol', withInherit(TICKS), cur2('tick'), function(v){ set('tick', v); }),
      list ? [] : [tog('look-strike', 'Erledigte durchstreichen', o.strike, function(v){ set('strike', v); }),
       tog('look-compact', 'Kompakte Zeilen', o.compact, function(v){ set('compact', v); })],
      [h('button', {type:'button', class:'ghost', text: list ? 'Eigenes Design dieser Liste entfernen' : 'Auf Standard zurücksetzen', onclick: function(){
        if (list){ l.look = {}; push(l, {look: {}}); changed(); toast('Liste nutzt wieder das allgemeine Design'); }
        else { lsSet(KEY + ':look', '{}'); render(); toast('Design zurückgesetzt'); }
      }})]));
  }

  // Backup: all lists live only on this phone, so offer copy / paste of the JSON.
  function backup(){
    var ta = h('textarea', {id:'backup-text', rows:'3', 'aria-label':'Backup', placeholder:'Backup hier einfügen'});
    return h('div', {class:'add'}, [
      h('h3', {text:'Backup'}),
      h('p', {class:'hint', text:'Ohne Anmeldung und ohne Teilen sind Listen nur auf diesem Gerät gespeichert. Kopiere dann ab und zu ein Backup, z. B. in eine Notiz. Datei-Anhänge sind im Backup nicht enthalten.'}),
      ta,
      h('div', {class:'row'}, [
        h('button', {type:'button', class:'ghost', text:'Backup kopieren', onclick: function(){
          var txt = JSON.stringify(data);
          ta.value = txt;
          var ok = function(){ status = 'Backup in die Zwischenablage kopiert'; render(); };
          if (navigator.clipboard && navigator.clipboard.writeText) navigator.clipboard.writeText(txt).then(ok, function(){ ta.select(); });
          else ta.select();
        }}),
        h('button', {type:'button', text:'Backup laden', onclick: function(){
          var s = parse(ta.value);
          if (validData(s)){ data = s; mode = ''; return changed('Backup geladen'); }
          if (validList(s)){
            var nl = {id: uid('l'), t: s.t || 'Importierte Liste', groups: s.groups, items: s.items};
            data.lists.push(nl); data.current = nl.id; mode = ''; return changed('Liste aus Backup hinzugefügt');
          }
          status = 'Das ist kein gültiges Backup – bitte den kompletten kopierten Text einfügen.'; render();
        }})])
    ]);
  }

  function save(){ syncDue(); prefsDirty(); return lsSet(KEY + ':data', JSON.stringify(data)); }
  function changed(msg){
    cur();
    status = save() ? (msg || '') : 'Speichern nicht möglich – Speicher voll oder gesperrt.';
    if (fb) subscribeAll();
    else if (data.space || data.lists.some(function(x){ return x.shared; })) initFirebase();
    render();
  }

  if (navigator.storage && navigator.storage.persist) navigator.storage.persist().catch(function(){});
  if ('serviceWorker' in navigator) window.addEventListener('load', function(){ navigator.serviceWorker.register('sw.js').catch(function(){}); });
  window.addEventListener('hashchange', joinFromHash);
  syncDue();
  reopenDue();
  document.addEventListener('visibilitychange', function(){ if (!document.hidden){ reopenDue(); if (fb) retryUploads(); } });
  render();
  joinFromHash();
  handleLaunch();
  if (data.account || data.space || data.lists.some(function(x){ return x.shared; })) initFirebase();
})();
