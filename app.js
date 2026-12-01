(function(){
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

  var KEY = 'pkmn-sammelliste';
  function lsGet(k){ try { return localStorage.getItem(k); } catch(e){ return null; } }
  function lsSet(k, v){ try { localStorage.setItem(k, v); return true; } catch(e){ return false; } }
  function valid(s){ return s && Array.isArray(s.groups) && Array.isArray(s.items); }

  var state = null;
  try { state = JSON.parse(lsGet(KEY + ':state')); } catch(e){}
  if (!valid(state)) state = JSON.parse(JSON.stringify(SEED));

  var $ = function(id){ return document.getElementById(id); };
  var filter = lsGet(KEY + ':filter') || 'all';
  var editing = false, openId = null, status = '';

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

  function render(){
    var root = $('root');
    var items = state.items, done = items.filter(function(i){ return i.d; }).length;
    var open = items.filter(function(i){ return !i.d && typeof i.p === 'number'; })
                    .reduce(function(s, i){ return s + i.p; }, 0);
    root.textContent = '';

    var editBtn = h('button', {class:'editbtn', type:'button', 'aria-pressed': String(editing),
      text: editing ? 'Fertig' : 'Bearbeiten', onclick: function(){ editing = !editing; openId = null; status = ''; render(); }});
    var bar = h('div', {class:'bar'}, [h('i')]);
    bar.firstChild.style.width = (items.length ? done / items.length * 100 : 0) + '%';
    var cnt = h('div', {class:'count'});
    cnt.appendChild(h('b', {text: String(done)}));
    cnt.appendChild(document.createTextNode(' von ' + items.length + ' gesammelt'));

    var chips = h('div', {class:'chips', role:'group', 'aria-label':'Filter'},
      [['all','Alle'],['open','Offen'],['done','Erledigt']].map(function(f){
        return h('button', {class:'chip', type:'button', 'aria-pressed': String(filter === f[0]), text: f[1],
          onclick: function(){ filter = f[0]; lsSet(KEY + ':filter', filter); render(); }});
      }));
    var budget = h('div', {class:'budget'});
    if (open > 0){ budget.appendChild(document.createTextNode('Offenes Budget ')); budget.appendChild(h('b', {text: euro(open)})); }

    root.appendChild(h('header', {class:'top'}, [
      h('div', {class:'titlerow'}, [h('h1', {text:'Pokémon Sammelliste'}), editBtn]),
      cnt, bar, h('div', {class:'meta'}, [chips, budget])
    ]));

    state.groups.forEach(function(g){
      var all = items.filter(function(i){ return i.g === g.id; });
      var shown = all.filter(function(i){ return filter === 'all' || (filter === 'done') === !!i.d; });
      var gDone = all.filter(function(i){ return i.d; }).length;
      var list = h('div', {class:'list'});
      shown.forEach(function(i){ list.appendChild(row(i)); });
      if (!shown.length) list.appendChild(h('div', {class:'empty', text: filter === 'done' ? 'Noch nichts erledigt.' : 'Alles erledigt.'}));
      var h2 = h('h2', {text: g.t});
      h2.appendChild(h('span', {text: gDone + '/' + all.length}));
      root.appendChild(h('section', null, [h2, list]));
    });

    if (editing){ root.appendChild(addForm()); root.appendChild(backup()); }
    root.appendChild(h('div', {class:'status', role:'status', text: status}));
  }

  function row(i){
    if (editing && openId === i.id) return editForm(i);
    var cb = h('input', {type:'checkbox', id:'c-' + i.id, checked: i.d,
      'aria-label': i.n, onchange: function(){ i.d = cb.checked; changed(); }});
    var txt = h('div', {class:'txt'}, [h('div', {class:'name', text: i.n}), i.note ? h('div', {class:'note', text: i.note}) : null]);
    var kids = [cb, txt];
    if (typeof i.p === 'number') kids.push(h('span', {class:'price', text: euro(i.p)}));
    if (editing){
      kids.push(h('button', {class:'chg', type:'button', 'aria-label': i.n + ' ändern', text:'Ändern',
        onclick: function(e){ e.preventDefault(); openId = i.id; render(); }}));
      kids.push(h('button', {class:'del', type:'button', 'aria-label': i.n + ' entfernen', text:'×',
        onclick: function(e){ e.preventDefault(); state.items = state.items.filter(function(x){ return x !== i; }); changed(); }}));
    }
    return h('label', {class:'item' + (i.d ? ' done' : ''), for: 'c-' + i.id}, kids);
  }

  function fields(i, prefix){
    return {
      name: h('input', {id: prefix + '-name', 'aria-label':'Titel', placeholder:'Titel', value: i ? i.n : null, required:true, maxlength:'120'}),
      note: h('input', {id: prefix + '-note', 'aria-label':'Notiz', placeholder:'Notiz (optional)', value: i ? i.note || '' : null, maxlength:'160'}),
      price: h('input', {id: prefix + '-price', 'aria-label':'Preis in €', type:'number', inputmode:'decimal', min:'0', step:'0.01',
        placeholder:'Preis € (optional)', value: i && typeof i.p === 'number' ? String(i.p) : null}),
      grp: h('select', {id: prefix + '-group', 'aria-label':'Kategorie'}, state.groups.map(function(g){
        return h('option', {value:g.id, text:g.t, selected: !!i && g.id === i.g}); }))
    };
  }
  function read(f){
    var n = f.name.value.trim(), p = parseFloat(f.price.value);
    return n ? {n:n, note:f.note.value.trim(), p: isNaN(p) ? null : p, g:f.grp.value} : null;
  }

  function editForm(i){
    var f = fields(i, 'e');
    return h('form', {class:'add edit', onsubmit: function(e){
      e.preventDefault();
      var v = read(f); if (!v) return;
      i.n = v.n; i.note = v.note; i.p = v.p; i.g = v.g;
      openId = null; changed();
    }}, [f.name, f.note, h('div', {class:'row'}, [f.grp, f.price]),
      h('div', {class:'row'}, [
        h('button', {type:'button', class:'ghost', text:'Abbrechen', onclick: function(){ openId = null; render(); }}),
        h('button', {type:'submit', text:'Übernehmen'})])]);
  }

  function addForm(){
    var f = fields(null, 'add');
    return h('form', {class:'add', onsubmit: function(e){
      e.preventDefault();
      var v = read(f); if (!v) return;
      state.items.push({id:'i' + Date.now().toString(36), g:v.g, n:v.n, note:v.note, p:v.p, d:false});
      changed();
    }}, [h('h3', {text:'Spiel hinzufügen'}), f.name, f.note, h('div', {class:'row'}, [f.grp, f.price]), h('button', {type:'submit', text:'Hinzufügen'})]);
  }

  // Backup: the list lives only on this phone, so offer copy / paste of the JSON.
  function backup(){
    var ta = h('textarea', {id:'backup-text', rows:'3', 'aria-label':'Backup', placeholder:'Backup hier einfügen'});
    return h('div', {class:'add'}, [
      h('h3', {text:'Backup'}),
      h('p', {class:'hint', text:'Die Liste ist nur auf diesem Handy gespeichert. Kopiere ab und zu ein Backup, z. B. in eine Notiz.'}),
      ta,
      h('div', {class:'row'}, [
        h('button', {type:'button', class:'ghost', text:'Backup kopieren', onclick: function(){
          var txt = JSON.stringify(state);
          ta.value = txt;
          var ok = function(){ status = 'Backup in die Zwischenablage kopiert'; render(); };
          if (navigator.clipboard && navigator.clipboard.writeText) navigator.clipboard.writeText(txt).then(ok, function(){ ta.select(); });
          else ta.select();
        }}),
        h('button', {type:'button', text:'Backup laden', onclick: function(){
          var s = null;
          try { s = JSON.parse(ta.value); } catch(e){}
          if (!valid(s)){ status = 'Das ist kein gültiges Backup – bitte den kompletten kopierten Text einfügen.'; return render(); }
          state = s; editing = false; changed('Backup geladen');
        }})])
    ]);
  }

  function changed(msg){
    status = lsSet(KEY + ':state', JSON.stringify(state)) ? (msg || '') : 'Speichern nicht möglich – Speicher voll oder gesperrt.';
    render();
  }

  if (navigator.storage && navigator.storage.persist) navigator.storage.persist().catch(function(){});
  if ('serviceWorker' in navigator) window.addEventListener('load', function(){ navigator.serviceWorker.register('sw.js').catch(function(){}); });
  render();
})();
