(function(){
  // Starting content of the first list (used once, when no saved data exists).
  var SEED = {groups:[{id:'main',t:'Main Line'},{id:'md',t:'Mystery Dungeon'},{id:'rumble',t:'Rumble'},{id:'rest',t:'Rest'}], items:[
    {id:'feuerrot',g:'main',n:'Pokémon Feuerrot',note:'GBA – nur Spiel',p:null,d:false},
    {id:'platin',g:'main',n:'Pokémon Platin',note:'Nur Box oder Box + DE-Spiel',p:null,d:false},
    {id:'weiss2',g:'main',n:'Pokémon Weiß 2',note:'Nur Spiel + Anleitung',p:100,d:false},
    {id:'letsgo',g:'main',n:"Pokémon Let's Go Evoli",note:'Habe nur die Online-Version – Hülle reicht',p:30,d:false},
    {id:'arceus',g:'main',n:'Pokémon Legenden: Arceus',note:'Habe nur die Online-Version – Hülle reicht',p:30,d:false},
    {id:'md-dunkel',g:'md',n:'Pokémon Mystery Dungeon: Erkundungsteam Dunkelheit',note:'',p:null,d:false},
    {id:'md-dx',g:'md',n:'Pokémon Mystery Dungeon: Retterteam DX',note:'Habe nur die Online-Version – Hülle reicht',p:null,d:false},
    {id:'rumble-world',g:'rumble',n:'Pokémon Rumble World',note:'',p:null,d:false},
    {id:'rumble-super',g:'rumble',n:'Super Pokémon Rumble',note:'',p:null,d:false},
    {id:'rumble-u',g:'rumble',n:'Pokémon Rumble U',note:'',p:null,d:false},
    {id:'detektiv',g:'rest',n:'Meisterdetektiv Pikachu',note:'',p:null,d:false},
    {id:'detektiv2',g:'rest',n:'Meisterdetektiv Pikachu kehrt zurück',note:'',p:null,d:false},
    {id:'tekken',g:'rest',n:'Pokémon Tekken',note:'',p:null,d:false},
    {id:'snap',g:'rest',n:'Pokémon Snap',note:'',p:null,d:false},
    {id:'newsnap',g:'rest',n:'New Pokémon Snap',note:'Nur Hülle',p:null,d:false},
    {id:'tasten',g:'rest',n:'Pokémon Tastenabenteuer',note:'',p:null,d:false},
    {id:'conquest',g:'rest',n:'Pokémon Conquest',note:'',p:null,d:false},
    {id:'link',g:'rest',n:'Pokémon Link',note:'',p:null,d:false},
    {id:'dash',g:'rest',n:'Pokémon Dash',note:'',p:null,d:false},
    {id:'channel',g:'rest',n:'Pokémon Channel',note:'',p:null,d:false},
    {id:'box',g:'rest',n:'Pokémon Box',note:'',p:null,d:false},
    {id:'stadium',g:'rest',n:'Pokémon Stadium',note:'',p:null,d:false},
    {id:'stadium2',g:'rest',n:'Pokémon Stadium 2',note:'',p:null,d:false},
    {id:'puzzle-league',g:'rest',n:'Pokémon Puzzle League',note:'',p:null,d:false},
    {id:'puzzle-challenge',g:'rest',n:'Pokémon Puzzle Challenge',note:'',p:null,d:false},
    {id:'tcg',g:'rest',n:'Pokémon Trading Card Game',note:'',p:null,d:false}
  ]};

  var APP_VERSION = 3;   // keep equal to VERSION in sw.js
  var KEY = 'sammelliste', OLD = 'pkmn-sammelliste';
  function lsGet(k){ try { return localStorage.getItem(k); } catch(e){ return null; } }
  function lsSet(k, v){ try { localStorage.setItem(k, v); return true; } catch(e){ return false; } }
  function parse(s){ try { return JSON.parse(s); } catch(e){ return null; } }
  function clone(o){ return JSON.parse(JSON.stringify(o)); }
  function uid(p){ return p + Date.now().toString(36) + Math.random().toString(36).slice(2, 6); }
  function validList(l){ return !!l && Array.isArray(l.groups) && Array.isArray(l.items); }
  function validData(d){ return !!d && Array.isArray(d.lists) && d.lists.every(validList); }
  function blankList(t){ return {id: uid('l'), t: t, groups: [{id: uid('g'), t: 'Allgemein'}], items: []}; }

  // Data v2 = several lists; v1 (one Pokémon list under the old key) is taken over once and left in place.
  var data = parse(lsGet(KEY + ':data'));
  if (!validData(data)){
    var old = parse(lsGet(OLD + ':state')), pk = clone(validList(old) ? old : SEED);
    data = {v: 2, current: 'pokemon', lists: [{id: 'pokemon', t: 'Pokémon-Spiele', groups: pk.groups, items: pk.items}]};
    lsSet(KEY + ':data', JSON.stringify(data));
  }
  // One-time example list so the list switcher has something to show; deleting it is fine.
  if (!data.testAdded){
    data.testAdded = true;
    var tg = uid('g'), tg2 = uid('g');
    data.lists.push({id: uid('l'), t: 'Testliste', groups: [{id: tg, t: 'Einkauf'}, {id: tg2, t: 'Erledigungen'}], items: [
      {id: uid('i'), g: tg, n: 'Milch', note: '', p: null, d: true},
      {id: uid('i'), g: tg, n: 'Brot', note: 'Vollkorn', p: null, d: false},
      {id: uid('i'), g: tg, n: 'Controller-Ladekabel', note: 'USB-C', p: 15, d: false},
      {id: uid('i'), g: tg2, n: 'Paket abholen', note: '', p: null, d: false}
    ]});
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
  var editing = false, openId = null, status = '', showLists = false, confirmKey = null;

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
      cnt, bar, h('div', {class:'meta'}, [chips, budget])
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
        var t = e.target.value.trim(); if (t){ g.t = t; changed(); } }}),
      confirmBtn('g:' + g.id, '×', n ? 'Mit ' + n + ' Einträgen löschen?' : 'Löschen?', 'del', function(){
        l.groups = l.groups.filter(function(x){ return x !== g; });
        l.items = l.items.filter(function(i){ return i.g !== g.id; });
        changed();
      })]);
  }

  function listSheet(l){
    var name = h('input', {id:'new-list', placeholder:'Neue Liste, z. B. Switch-Spiele', 'aria-label':'Name der neuen Liste', maxlength:'60'});
    return h('div', {class:'sheet'}, data.lists.map(function(x){
      return h('button', {type:'button', class:'lrow', 'aria-current': String(x === l), onclick: function(){
        data.current = x.id; showLists = false; openId = null; confirmKey = null; changed(); }},
        [h('b', {text: x.t}), h('span', {text: doneOf(x) + '/' + x.items.length})]);
    }).concat([h('form', {onsubmit: function(e){
      e.preventDefault();
      var t = name.value.trim(); if (!t) return;
      var nl = blankList(t);
      data.lists.push(nl); data.current = nl.id; showLists = false; editing = true;
      changed('Liste angelegt – jetzt Einträge hinzufügen');
    }}, [name, h('button', {type:'submit', text:'Anlegen'})])]));
  }

  function listSettings(l){
    var gname = h('input', {id:'new-group', placeholder:'Neue Gruppe', 'aria-label':'Name der neuen Gruppe', maxlength:'60'});
    return h('div', {class:'add'}, [
      h('h3', {text:'Liste'}),
      h('input', {id:'list-name', 'aria-label':'Name der Liste', value: l.t, maxlength:'60', onchange: function(e){
        var t = e.target.value.trim(); if (t){ l.t = t; changed(); } }}),
      h('form', {class:'row', onsubmit: function(e){
        e.preventDefault();
        var t = gname.value.trim(); if (!t) return;
        l.groups.push({id: uid('g'), t: t}); changed();
      }}, [gname, h('button', {type:'submit', class:'ghost', text:'Gruppe hinzufügen'})]),
      confirmBtn('list', 'Liste löschen', 'Liste „' + l.t + '“ wirklich löschen?', 'danger', function(){
        data.lists = data.lists.filter(function(x){ return x !== l; });
        editing = false; changed('Liste gelöscht');
      })
    ]);
  }

  function row(l, i){
    if (editing && openId === i.id) return editForm(l, i);
    var cb = h('input', {type:'checkbox', id:'c-' + i.id, checked: i.d,
      'aria-label': i.n, onchange: function(){ i.d = cb.checked; changed(); }});
    var txt = h('div', {class:'txt'}, [h('div', {class:'name', text: i.n}), i.note ? h('div', {class:'note', text: i.note}) : null]);
    var kids = [cb, txt];
    if (typeof i.p === 'number') kids.push(h('span', {class:'price', text: euro(i.p)}));
    if (editing){
      kids.push(h('button', {class:'chg', type:'button', 'aria-label': i.n + ' ändern', text:'Ändern',
        onclick: function(e){ e.preventDefault(); openId = i.id; render(); }}));
      kids.push(h('button', {class:'del', type:'button', 'aria-label': i.n + ' entfernen', text:'×',
        onclick: function(e){ e.preventDefault(); l.items = l.items.filter(function(x){ return x !== i; }); changed(); }}));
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
    if (!g){ g = uid('g'); l.groups.push({id: g, t: 'Allgemein'}); }
    return {n:n, note:f.note.value.trim(), p: isNaN(p) ? null : p, g:g};
  }

  function editForm(l, i){
    var f = fields(l, i, 'e');
    return h('form', {class:'add edit', onsubmit: function(e){
      e.preventDefault();
      var v = read(l, f); if (!v) return;
      i.n = v.n; i.note = v.note; i.p = v.p; i.g = v.g;
      openId = null; changed();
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
      l.items.push({id: uid('i'), g:v.g, n:v.n, note:v.note, p:v.p, d:false});
      changed();
      var again = $('add-name'); if (again) again.focus();
    }}, [h('h3', {text:'Eintrag hinzufügen'}), f.name, f.note, h('div', {class:'row'}, [f.grp, f.price]), h('button', {type:'submit', text:'Hinzufügen'})]);
  }

  // Backup: all lists live only on this phone, so offer copy / paste of the JSON.
  function backup(){
    var ta = h('textarea', {id:'backup-text', rows:'3', 'aria-label':'Backup', placeholder:'Backup hier einfügen'});
    return h('div', {class:'add'}, [
      h('h3', {text:'Backup'}),
      h('p', {class:'hint', text:'Alle Listen sind nur auf diesem Handy gespeichert. Kopiere ab und zu ein Backup, z. B. in eine Notiz.'}),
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

  function changed(msg){
    cur();
    status = lsSet(KEY + ':data', JSON.stringify(data)) ? (msg || '') : 'Speichern nicht möglich – Speicher voll oder gesperrt.';
    render();
  }

  if (navigator.storage && navigator.storage.persist) navigator.storage.persist().catch(function(){});
  if ('serviceWorker' in navigator) window.addEventListener('load', function(){ navigator.serviceWorker.register('sw.js').catch(function(){}); });
  render();
})();
