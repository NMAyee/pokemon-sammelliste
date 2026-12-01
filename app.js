(function(){
  var APP_VERSION = 6;   // keep equal to VERSION in sw.js
  var KEY = 'sammelliste', OLD = 'pkmn-sammelliste';
  function lsGet(k){ try { return localStorage.getItem(k); } catch(e){ return null; } }
  function lsSet(k, v){ try { localStorage.setItem(k, v); return true; } catch(e){ return false; } }
  function parse(s){ try { return JSON.parse(s); } catch(e){ return null; } }
  function uid(p){ return p + Date.now().toString(36) + Math.random().toString(36).slice(2, 6); }
  function validList(l){ return !!l && Array.isArray(l.groups) && Array.isArray(l.items); }
  function validData(d){ return !!d && Array.isArray(d.lists) && d.lists.every(validList); }
  function blankList(t){ return {id: uid('l'), t: t, groups: [{id: uid('g'), t: 'Allgemein'}], items: []}; }
  function untouched(x){ return !x.shared && !x.items.length && x.t === 'Meine Liste'; }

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
    var l = data.lists.filter(function(x){ return x.id === data.current; })[0] || data.lists[0];
    data.current = l.id;
    return l;
  }

  var $ = function(id){ return document.getElementById(id); };
  var filter = lsGet(KEY + ':filter') || 'all';
  var editing = false, openId = null, status = '', showLists = false, confirmKey = null, pendingRender = false;

  // Shared lists: Firestore doc lists/<sid> = {t, groups, items: {<itemId>: {g,n,note,p,d,o}}}; a list with
  // l.shared = sid mirrors that doc. Anyone with the secret link may edit (rules: get/create/update only).
  var FB_CONFIG = {
    apiKey: 'AIzaSyA4A8NVEzrqIBQN0WBfYNMKhcpb1_hc0_0',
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
  var spaceSub = null, spaceInfo = '';
  var DEL = {};

  function byShared(sid){ return data.lists.filter(function(x){ return x.shared === sid; })[0]; }
  function randomId(n){
    var a = new Uint8Array(n), abc = 'abcdefghijklmnopqrstuvwxyz0123456789', s = '';
    crypto.getRandomValues(a);
    for (var k = 0; k < n; k++) s += abc[a[k] % 36];
    return s;
  }
  function shareLink(sid){ return location.origin + location.pathname + '#join-' + sid; }
  function spaceLink(id){ return location.origin + location.pathname + '#space-' + id; }
  function hide(sid){ data.hidden = (data.hidden || []).concat([sid]); }
  function itemDoc(i){ return {g: i.g, n: i.n, note: i.note || '', p: typeof i.p === 'number' ? i.p : null, d: !!i.d, o: i.o || 0}; }
  function groupsDoc(l){ return l.groups.map(function(g){ return {id: g.id, t: g.t}; }); }

  function initFirebase(){
    if (fbLoading) return fbLoading;
    fbLoading = Promise.all([import(FB_SDK + 'firebase-app.js'), import(FB_SDK + 'firebase-auth.js'), import(FB_SDK + 'firebase-firestore.js')])
      .then(function(m){
        var app = m[0].getApps().length ? m[0].getApp() : m[0].initializeApp(FB_CONFIG), auth = m[1].getAuth(app), fs = m[2], db;
        try { db = fs.initializeFirestore(app, {localCache: fs.persistentLocalCache({tabManager: fs.persistentMultipleTabManager()})}); }
        catch(e){ db = fs.getFirestore(app); }
        return auth.authStateReady().then(function(){ return auth.currentUser || m[1].signInAnonymously(auth); })
          .then(function(){
            fb = {db: db, fs: fs};
            subscribeAll();
            queue.splice(0).forEach(function(q){ push(q[0], q[1]); });
            return fb;
          });
      });
    fbLoading.catch(function(){ fbLoading = null; status = 'Keine Verbindung zum Teilen-Dienst – geteilte Listen gleichen sich später ab.'; render(); });
    return fbLoading;
  }

  function push(l, patch){
    if (!l.shared) return;
    if (!fb){ queue.push([l, patch]); initFirebase(); return; }
    var fs = fb.fs, upd = {};
    for (var k in patch) upd[k] = patch[k] === DEL ? fs.deleteField() : patch[k];
    fs.updateDoc(fs.doc(fb.db, 'lists', l.shared), upd).catch(function(e){
      status = 'Änderung nicht geteilt (' + (e.code || 'Fehler') + ').'; render();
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
        function(e){ syncInfo[sid] = 'Abgleich fehlgeschlagen (' + (e.code || 'Fehler') + ')'; requestRender(); });
    });
    for (var sid in subs) if (!live[sid]){ subs[sid](); delete subs[sid]; }
    subscribeSpace();
  }

  function subscribeSpace(){
    var sp = data.space, fs = fb.fs;
    if (spaceSub && spaceSub.id !== sp){ spaceSub.off(); spaceSub = null; }
    if (!sp || spaceSub) return;
    spaceSub = {id: sp, off: fs.onSnapshot(fs.doc(fb.db, 'lists', sp), function(snap){ applySpace(sp, snap); },
      function(e){ spaceInfo = 'Verbindung gestört (' + (e.code || 'Fehler') + ')'; requestRender(); })};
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
    Object.keys(ls).forEach(function(sid){
      if (byShared(sid) || hidden.indexOf(sid) >= 0 || !/^[a-z0-9]{20,40}$/.test(sid)) return;
      data.lists.push({id: uid('l'), t: (ls[sid] && ls[sid].t) || 'Geteilte Liste', groups: [], items: [], shared: sid, joining: true});
      added++;
    });
    data.lists.forEach(function(l){ if (l.shared && !l.joining && !ls[l.shared]){ p['lists.' + l.shared] = {t: l.t}; own++; } });
    if (own) spacePush(p);
    spaceInfo = 'Verbunden';
    if (added){ data.lists = data.lists.filter(function(x){ return !untouched(x); }); save(); subscribeAll(); }
    requestRender();
  }

  function connectSpace(){
    status = 'Wird verbunden …'; render();
    initFirebase().then(function(){
      var id = randomId(24), ls = {};
      data.lists.forEach(function(l){ if (l.shared) ls[l.shared] = {t: l.t}; });
      return fb.fs.setDoc(fb.fs.doc(fb.db, 'lists', id), {kind: 'space', lists: ls, created: fb.fs.serverTimestamp()})
        .then(function(){ data.space = id; changed('Verbunden – jetzt den Link ans andere Handy senden'); });
    }).catch(function(e){ status = 'Verbinden fehlgeschlagen' + (e && e.code ? ' (' + e.code + ')' : '') + ' – bist du online?'; render(); });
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
    l.t = d.t || l.t;
    l.groups = Array.isArray(d.groups) ? d.groups : [];
    l.items = Object.keys(items).map(function(k){ var i = items[k]; i.id = k; return i; })
      .sort(function(a, b){ return (a.o || 0) - (b.o || 0); });
    delete l.joining;
    syncInfo[sid] = snap.metadata.hasPendingWrites || snap.metadata.fromCache ? 'Geteilt · wird abgeglichen …' : 'Geteilt · aktuell';
    save();
    requestRender();
  }

  function shareList(l){
    status = 'Wird geteilt …'; render();
    initFirebase().then(function(){
      var sid = randomId(24), items = {};
      l.items.forEach(function(i, ix){ if (typeof i.o !== 'number') i.o = ix; items[i.id] = itemDoc(i); });
      return fb.fs.setDoc(fb.fs.doc(fb.db, 'lists', sid), {t: l.t, groups: groupsDoc(l), items: items, created: fb.fs.serverTimestamp()})
        .then(function(){
          l.shared = sid;
          var p = {}; p['lists.' + sid] = {t: l.t}; spacePush(p);
          changed(data.space ? 'Geteilt – erscheint auch auf den verbundenen Handys' : 'Geteilt – jetzt den Link senden');
        });
    }).catch(function(e){ status = 'Teilen fehlgeschlagen' + (e && e.code ? ' (' + e.code + ')' : '') + ' – bist du online?'; render(); });
  }

  function joinFromHash(){
    var sp = /^#space-([a-z0-9]{20,40})$/.exec(location.hash);
    if (sp){
      try { history.replaceState(null, '', location.pathname); } catch(e){}
      data.space = sp[1]; showLists = true; editing = false;
      return changed('Wird verbunden …');
    }
    var m = /^#join-([a-z0-9]{20,40})$/.exec(location.hash);
    if (!m) return;
    try { history.replaceState(null, '', location.pathname); } catch(e){}
    data.lists = data.lists.filter(function(x){ return !untouched(x); });
    var l = byShared(m[1]);
    if (!l){
      l = {id: uid('l'), t: 'Geteilte Liste wird geladen …', groups: [], items: [], shared: m[1], joining: true};
      data.lists.push(l);
    }
    data.current = l.id; showLists = false; editing = false;
    changed();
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
  function euro(p){ return p.toLocaleString('de-AT') + ' €'; }
  function doneOf(l){ return l.items.filter(function(i){ return i.d; }).length; }

  // Delete buttons ask a second time in place (the viewer has no confirm dialog).
  function confirmBtn(key, label, ask, cls, action){
    var armed = confirmKey === key;
    return h('button', {type:'button', class: cls + (armed ? ' armed' : ''), text: armed ? ask : label,
      onclick: function(e){ e.preventDefault(); if (armed){ confirmKey = null; action(); } else { confirmKey = key; render(); } }});
  }

  function render(){
    var root = $('root'), l = cur(), items = l.items, done = doneOf(l);
    var open = items.filter(function(i){ return !i.d && typeof i.p === 'number'; })
                    .reduce(function(s, i){ return s + i.p; }, 0);
    root.textContent = '';
    document.title = l.t + ' – Sammelliste';

    var title = h('h1', null, [h('button', {class:'listbtn', type:'button', 'aria-expanded': String(showLists),
      'aria-label': 'Liste wechseln, aktuell ' + l.t, onclick: function(){ showLists = !showLists; render(); }},
      [h('span', {class:'lt', text: l.t}), h('span', {class:'caret', 'aria-hidden':'true', text: showLists ? '▴' : '▾'})])]);
    var editBtn = h('button', {class:'editbtn', type:'button', 'aria-pressed': String(editing),
      text: editing ? 'Fertig' : 'Bearbeiten', onclick: function(){ editing = !editing; openId = null; confirmKey = null; status = ''; render(); }});
    var bar = h('div', {class:'bar'}, [h('i')]);
    bar.firstChild.style.width = (items.length ? done / items.length * 100 : 0) + '%';
    var cnt = h('div', {class:'count'});
    cnt.appendChild(h('b', {text: String(done)}));
    cnt.appendChild(document.createTextNode(' von ' + items.length + ' erledigt'));

    var chips = h('div', {class:'chips', role:'group', 'aria-label':'Filter'},
      [['all','Alle'],['open','Offen'],['done','Erledigt']].map(function(f){
        return h('button', {class:'chip', type:'button', 'aria-pressed': String(filter === f[0]), text: f[1],
          onclick: function(){ filter = f[0]; lsSet(KEY + ':filter', filter); render(); }});
      }));
    var budget = h('div', {class:'budget'});
    if (open > 0){ budget.appendChild(document.createTextNode('Offenes Budget ')); budget.appendChild(h('b', {text: euro(open)})); }

    root.appendChild(h('header', {class:'top'}, [
      h('div', {class:'titlerow'}, [title, editBtn]),
      cnt, bar, h('div', {class:'meta'}, [chips, budget]),
      l.shared ? h('div', {class:'sync', text: syncInfo[l.shared] || (fb ? 'Geteilt' : 'Geteilt · verbindet …')}) : null
    ]));
    if (showLists) root.appendChild(listSheet(l));
    if (editing) root.appendChild(listSettings(l));

    l.groups.forEach(function(g){
      var all = items.filter(function(i){ return i.g === g.id; });
      var shown = all.filter(function(i){ return filter === 'all' || (filter === 'done') === !!i.d; });
      var list = h('div', {class:'list'});
      shown.forEach(function(i){ list.appendChild(row(l, i)); });
      if (!shown.length) list.appendChild(h('div', {class:'empty', text: !all.length ? 'Noch keine Einträge.' :
        filter === 'done' ? 'Noch nichts erledigt.' : 'Alles erledigt.'}));
      root.appendChild(h('section', null, [editing ? groupHead(l, g, all.length) : groupTitle(g, all), list]));
    });

    if (editing){ root.appendChild(addForm(l)); root.appendChild(backup()); }
    root.appendChild(h('div', {class:'status', role:'status', text: status}));
    root.appendChild(h('div', {class:'status', text: 'Version ' + APP_VERSION}));
  }

  function groupTitle(g, all){
    var h2 = h('h2', {text: g.t});
    h2.appendChild(h('span', {text: all.filter(function(i){ return i.d; }).length + '/' + all.length}));
    return h2;
  }

  function groupHead(l, g, n){
    return h('div', {class:'grouphead'}, [
      h('input', {id:'g-' + g.id, 'aria-label':'Gruppenname', value: g.t, maxlength:'60', onchange: function(e){
        var t = e.target.value.trim(); if (t){ g.t = t; push(l, {groups: groupsDoc(l)}); changed(); } }}),
      confirmBtn('g:' + g.id, '×', n ? 'Mit ' + n + ' Einträgen löschen?' : 'Löschen?', 'del', function(){
        var p = {};
        l.items.forEach(function(i){ if (i.g === g.id) p['items.' + i.id] = DEL; });
        l.groups = l.groups.filter(function(x){ return x !== g; });
        l.items = l.items.filter(function(i){ return i.g !== g.id; });
        p.groups = groupsDoc(l); push(l, p);
        changed();
      })]);
  }

  function listSheet(l){
    var name = h('input', {id:'new-list', placeholder:'Neue Liste, z. B. Switch-Spiele', 'aria-label':'Name der neuen Liste', maxlength:'60'});
    return h('div', {class:'sheet'}, data.lists.map(function(x){
      return h('button', {type:'button', class:'lrow', 'aria-current': String(x === l), onclick: function(){
        data.current = x.id; showLists = false; openId = null; confirmKey = null; changed(); }},
        [h('b', {text: x.t}), h('span', {text: (x.shared ? 'geteilt · ' : '') + doneOf(x) + '/' + x.items.length})]);
    }).concat([h('form', {onsubmit: function(e){
      e.preventDefault();
      var t = name.value.trim(); if (!t) return;
      var nl = blankList(t);
      data.lists.push(nl); data.current = nl.id; showLists = false; editing = true;
      changed('Liste angelegt – jetzt Einträge hinzufügen');
    }}, [name, h('button', {type:'submit', text:'Anlegen'})]), spaceBox()]));
  }

  function spaceBox(){
    if (!data.space) return h('div', {class:'spacebox'}, [
      h('p', {class:'hint', text:'Mit einem anderen Handy verbinden: Jede geteilte Liste erscheint dann automatisch auf beiden Handys.'}),
      h('button', {type:'button', class:'ghost', text:'Handy verbinden', onclick: connectSpace})]);
    return h('div', {class:'spacebox'}, [
      h('p', {class:'hint', text: (spaceInfo || (fb ? 'Verbunden' : 'Verbindet …')) + ' – geteilte Listen erscheinen auf allen verbundenen Handys. Dieser Link verbindet ein weiteres Handy:'})]
      .concat(linkTools(spaceLink(data.space), 'space-link', 'Sammelliste verbinden', 'Verbinde dein Handy mit meiner Sammelliste:'))
      .concat([confirmBtn('space', 'Verbindung trennen', 'Wirklich trennen?', 'ghost', function(){
        delete data.space; spaceInfo = ''; changed('Verbindung getrennt – geteilte Listen bleiben erhalten');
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

  function listSettings(l){
    var gname = h('input', {id:'new-group', placeholder:'Neue Gruppe', 'aria-label':'Name der neuen Gruppe', maxlength:'60'});
    return h('div', {class:'add'}, [
      h('h3', {text:'Liste'}),
      h('input', {id:'list-name', 'aria-label':'Name der Liste', value: l.t, maxlength:'60', onchange: function(e){
        var t = e.target.value.trim(); if (t){ l.t = t; push(l, {t: t}); changed(); } }}),
      h('form', {class:'row', onsubmit: function(e){
        e.preventDefault();
        var t = gname.value.trim(); if (!t) return;
        l.groups.push({id: uid('g'), t: t}); push(l, {groups: groupsDoc(l)}); changed();
      }}, [gname, h('button', {type:'submit', class:'ghost', text:'Gruppe hinzufügen'})]),
      shareBox(l),
      confirmBtn('list', 'Liste löschen', l.shared ? 'Nur auf diesem Handy löschen?' : 'Liste „' + l.t + '“ wirklich löschen?', 'danger', function(){
        data.lists = data.lists.filter(function(x){ return x !== l; });
        if (l.shared) hide(l.shared);
        editing = false; changed('Liste gelöscht');
      })
    ]);
  }

  function shareBox(l){
    if (!l.shared) return h('button', {type:'button', class:'ghost', text:'Liste teilen', onclick: function(){ shareList(l); }});
    return h('div', {class:'sharebox'}, [
      h('p', {class:'hint', text: data.space ? 'Geteilt – erscheint automatisch auf den verbundenen Handys. Mit diesem Link kann zusätzlich jemand nur diese Liste öffnen:'
        : 'Geteilt: Wer diesen Link in der App öffnet, sieht und bearbeitet die Liste mit. Gib ihn nur an Leute weiter, die mitmachen sollen.'})]
      .concat(linkTools(shareLink(l.shared), 'share-link', l.t, 'Liste „' + l.t + '“ in der Sammelliste:'))
      .concat([confirmBtn('unshare', 'Teilen beenden', 'Ab jetzt nur noch auf diesem Handy?', 'ghost', function(){
        var p = {}; p['lists.' + l.shared] = DEL; spacePush(p); hide(l.shared);
        delete l.shared; changed('Liste wird nicht mehr abgeglichen');
      })]));
  }

  function row(l, i){
    if (editing && openId === i.id) return editForm(l, i);
    var cb = h('input', {type:'checkbox', id:'c-' + i.id, checked: i.d,
      'aria-label': i.n, onchange: function(){ i.d = cb.checked; var p = {}; p['items.' + i.id + '.d'] = i.d; push(l, p); changed(); }});
    var txt = h('div', {class:'txt'}, [h('div', {class:'name', text: i.n}), i.note ? h('div', {class:'note', text: i.note}) : null]);
    var kids = [cb, txt];
    if (typeof i.p === 'number') kids.push(h('span', {class:'price', text: euro(i.p)}));
    if (editing){
      kids.push(h('button', {class:'chg', type:'button', 'aria-label': i.n + ' ändern', text:'Ändern',
        onclick: function(e){ e.preventDefault(); openId = i.id; render(); }}));
      kids.push(h('button', {class:'del', type:'button', 'aria-label': i.n + ' entfernen', text:'×',
        onclick: function(e){ e.preventDefault(); l.items = l.items.filter(function(x){ return x !== i; });
          var p = {}; p['items.' + i.id] = DEL; push(l, p); changed(); }}));
    }
    return h('label', {class:'item' + (i.d ? ' done' : ''), for: 'c-' + i.id}, kids);
  }

  function fields(l, i, prefix){
    return {
      name: h('input', {id: prefix + '-name', 'aria-label':'Titel', placeholder:'Titel', value: i ? i.n : null, required:true, maxlength:'120'}),
      note: h('input', {id: prefix + '-note', 'aria-label':'Notiz', placeholder:'Notiz (optional)', value: i ? i.note || '' : null, maxlength:'160'}),
      price: h('input', {id: prefix + '-price', 'aria-label':'Preis in €', type:'number', inputmode:'decimal', min:'0', step:'0.01',
        placeholder:'Preis € (optional)', value: i && typeof i.p === 'number' ? String(i.p) : null}),
      grp: h('select', {id: prefix + '-group', 'aria-label':'Gruppe'}, l.groups.map(function(g){
        return h('option', {value:g.id, text:g.t, selected: !!i && g.id === i.g}); }))
    };
  }
  function read(l, f){
    var n = f.name.value.trim(), p = parseFloat(f.price.value), g = f.grp.value;
    if (!n) return null;
    if (!g){ g = uid('g'); l.groups.push({id: g, t: 'Allgemein'}); push(l, {groups: groupsDoc(l)}); }
    return {n:n, note:f.note.value.trim(), p: isNaN(p) ? null : p, g:g};
  }

  function editForm(l, i){
    var f = fields(l, i, 'e');
    return h('form', {class:'add edit', onsubmit: function(e){
      e.preventDefault();
      var v = read(l, f); if (!v) return;
      i.n = v.n; i.note = v.note; i.p = v.p; i.g = v.g;
      pushItem(l, i); openId = null; changed();
    }}, [f.name, f.note, h('div', {class:'row'}, [f.grp, f.price]),
      h('div', {class:'row'}, [
        h('button', {type:'button', class:'ghost', text:'Abbrechen', onclick: function(){ openId = null; render(); }}),
        h('button', {type:'submit', text:'Übernehmen'})])]);
  }

  function addForm(l){
    var f = fields(l, null, 'add');
    return h('form', {class:'add', onsubmit: function(e){
      e.preventDefault();
      var v = read(l, f); if (!v) return;
      var ni = {id: uid('i'), g:v.g, n:v.n, note:v.note, p:v.p, d:false, o: Date.now()};
      l.items.push(ni); pushItem(l, ni);
      changed();
      var again = $('add-name'); if (again) again.focus();
    }}, [h('h3', {text:'Eintrag hinzufügen'}), f.name, f.note, h('div', {class:'row'}, [f.grp, f.price]), h('button', {type:'submit', text:'Hinzufügen'})]);
  }

  // Backup: all lists live only on this phone, so offer copy / paste of the JSON.
  function backup(){
    var ta = h('textarea', {id:'backup-text', rows:'3', 'aria-label':'Backup', placeholder:'Backup hier einfügen'});
    return h('div', {class:'add'}, [
      h('h3', {text:'Backup'}),
      h('p', {class:'hint', text:'Nicht geteilte Listen sind nur auf diesem Handy gespeichert. Kopiere ab und zu ein Backup, z. B. in eine Notiz.'}),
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
          if (validData(s)){ data = s; editing = false; return changed('Backup geladen'); }
          if (validList(s)){
            var nl = {id: uid('l'), t: s.t || 'Importierte Liste', groups: s.groups, items: s.items};
            data.lists.push(nl); data.current = nl.id; editing = false; return changed('Liste aus Backup hinzugefügt');
          }
          status = 'Das ist kein gültiges Backup – bitte den kompletten kopierten Text einfügen.'; render();
        }})])
    ]);
  }

  function save(){ return lsSet(KEY + ':data', JSON.stringify(data)); }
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
  render();
  joinFromHash();
  if (data.space || data.lists.some(function(x){ return x.shared; })) initFirebase();
})();
