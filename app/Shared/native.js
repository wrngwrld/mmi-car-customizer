// The customizer's page behind the apps' own controls. The app shows the page's canvas and builds its settings from what this file describes: which there are, what they
// are called in both languages, and what they are set to. The page keeps their rules, the car and everything that is built. A new setting of the page is added here only.
// The app calls native.set / native.go / native.stage, and hears of every change (say, one JSON text). It is put into the page when its document is there.
(() => {
  const $ = (id) => document.getElementById(id), de = window.nativeLang === 'de', L = (d, e) => (de ? d : e), IN_CAR = new URLSearchParams(location.search).has('car');
  const tell = (s) => (window.webkit?.messageHandlers?.look ? webkit.messageHandlers.look.postMessage(s) : window.nativeApp?.look(s));

  // ---- the page's words in German; what is not here stays as it is
  const WORDS = { 'Main menu': 'Hauptmenü', 'Navigation compass': 'Navigation', 'Parking aid': 'Einparkhilfe', 'Trailer assist': 'Anhängerassistent', Black: 'Schwarz', 'Dark grey': 'Dunkelgrau', Silver: 'Silber', White: 'Weiß', 'Dark blue': 'Dunkelblau', Blue: 'Blau', Red: 'Rot', Green: 'Grün', Grey: 'Grau', Yellow: 'Gelb', None: 'Keine',
    'Body colour': 'Wagenfarbe', 'Own colour': 'Eigene Farbe', 'As it is': 'Wie original', Anthracite: 'Anthrazit', 'Gloss black': 'Glanzschwarz', '5-Y-spoke': '5-Y-Speichen', '5-twin-spoke': '5-Doppelspeichen', '10-Y-spoke': '10-Y-Speichen', '10-spoke': '10-Speichen',
    '5-arm': '5-Arm', '5-double-spoke': '5-Stern', Standard: 'Serie', 'Leave as is': 'Nicht ändern', Off: 'Aus', Petrol: 'Benzin', 'stock height': 'Serienhöhe', stock: 'Serie', off: 'aus',
    'A4 sedan': 'A4 Limousine', 'A3 sedan': 'A3 Limousine', 'A3 3-door': 'A3 Dreitürer', Comfort: 'Comfort', Efficiency: 'Efficiency', Dynamic: 'Dynamic', Building: 'Wird gebaut', 'Sending to the MMI': 'Wird ans MMI geschickt',
    'Your look is on its way': 'Dein Look ist unterwegs', "Audi's originals are on their way back": 'Audis Originale kommen zurück', 'Update the card': 'Karte aktualisieren', 'Update it now': 'Jetzt aktualisieren', 'Try again': 'Noch einmal',
    "Audi's, as in the MMI's 3D model.": 'Von Audi, wie im 3D-Modell des MMI.', 'Front, grille and rear of model year 2019, modelled for this project.': 'Front, Grill und Heck vom Modelljahr 2019, für dieses Projekt modelliert.',
    'Honeycomb grille, large intakes, oval tailpipes and wider wheel arches, modelled for this project.': 'Wabengrill, große Lufteinlässe, ovale Endrohre und breitere Radläufe, für dieses Projekt modelliert.',
    'The animation on your MMI stays as it is.': 'Die Animation auf deinem MMI bleibt, wie sie ist.', 'The start-up animation with your paint, trim and ride height. Choose the lettering of your car.': 'Die Startanimation mit deinem Lack, deinen Leisten und deiner Höhe. Wähle den Schriftzug deines Autos.',
    "The first time, a car's file is loaded from the MMI (about 6 MB).": 'Beim ersten Mal wird die Datei des anderen Autos vom MMI geladen (etwa 6 MB).', 'not an original file of this firmware': 'keine Originaldatei dieser Firmware' };
  const ALSO = [[/, on the ground$/, ', auf dem Boden'], [/^about (\d+) (s|min) left · /, 'noch etwa $1 $2 · '], [/^Loading the (.+) rims from the MMI: (\d+ %)$/, 'Felgen vom $1 werden vom MMI geladen: $2'], [/^Loading the (.+) rims from the MMI …$/, 'Felgen vom $1 werden vom MMI geladen …'],
    [/^Loading (\S+) from the MMI$/, '$1 wird vom MMI geladen'], [/^Loading stopped: /, 'Laden abgebrochen: '], [/^(\S+) is not on the card\.$/, '$1 ist nicht auf der Karte.'], [/^Version on the card: (.+?)\. /, 'Version auf der Karte: $1. '], [/It is up to date\.$/, 'Sie ist aktuell.'], [/The app brings (\S+) along\.$/, 'Die App bringt $1 mit.'],
    [/^This card has (.+), the app brings (.+) along\. Update.*$/, 'Auf der Karte ist $1, die App bringt $2 mit. Aktualisiere die Karte einmal: Ab dann bekommt sie neue Versionen zusammen mit einem Look von selbst.'], [/^The card gets (.+) by itself with the next look you install\. It has (.+) now\.$/, 'Die Karte bekommt $1 von selbst mit dem nächsten Look. Jetzt ist $2 darauf.'],
    [/^This app has (\S+): update it.*$/, 'Diese App hat $1: Aktualisiere sie auf ihrer ersten Seite.'], [/^(\S+) is on its way to the card.*$/, '$1 ist auf dem Weg zur Karte. Das MMI zeigt danach eine neue PIN.'], [/^The card is being updated\. Wait.*$/, 'Die Karte wird gerade aktualisiert. Warte auf die neue PIN auf dem MMI, gib sie ein und versuche es dann noch einmal.'], [/^No update: /, 'Kein Update: '], [/^Needs (.+): backup mode copies (it|them).*$/, 'Dafür fehlt $1 aus deinem Backup.'],
    [/^Install this look for the (.+)\? Leave.*$/, 'Diesen Look für den $1 installieren? Lass die Zündung an, bis das MMI neu gestartet ist.'], [/^Put Audi's original (.+) back.*$/, 'Audis originalen $1 auf allen Anzeigen wiederherstellen? Das MMI startet danach von selbst neu.'], [/: changed by another mod on this MMI, stays as it is\.$/, ': von einer anderen Mod geändert, bleibt so.'],
    [/^The (.+) has not been tried in a car yet\.$/, 'Der $1 wurde noch in keinem Auto ausprobiert.'], [/^Front, (honeycomb )?grille, rear, (oval )?tailpipes and lettering of the (.+), modelled for this project from photos\.$/, 'Front, Grill, Heck, Endrohre und Schriftzüge vom $3, nach Fotos für dieses Projekt modelliert.'],
    [/ \(optional: (.+) rims\)$/, ' (optional: Felgen vom $1)'], [/ \(optional: boot animation\)$/, ' (optional: Startanimation)'], [/ \(another mod's, stays as it is\)$/, ' (von einer anderen Mod, bleibt so)'], [/ \(stock\)$/, ' (Serie)'], [/: not an original file of this firmware$/, ': keine Originaldatei dieser Firmware'], [/ rpm$/, ' U/min'],
    [/the MMI asks for the PIN again$/, 'das MMI fragt wieder nach der PIN'], [/(\S+) did not arrive whole$/, '$1 kam nicht vollständig an'], [/(\S+) did not arrive \((.*)\)\. Nothing was installed\.$/, '$1 kam nicht an ($2). Es wurde nichts installiert.'], [/(\S+) did not arrive \((.*)\)\. The card is unchanged\.$/, '$1 kam nicht an ($2). Die Karte ist unverändert.'],
    [/(\S+) is not on the card$/, '$1 ist nicht auf der Karte'], [/the MMI says: /, 'das MMI meldet: '], [/no connection/, 'keine Verbindung'], [/too slow/, 'zu langsam'], [/^the (.+) parts could not be loaded/, 'die Teile vom $1 konnten nicht geladen werden']];
  const tr = (s) => { s = (s || '').trim(); if (!de || !s) return s; if (WORDS[s]) return WORDS[s]; for (const [a, b] of ALSO) s = s.replace(a, b); return s; };

  // ---- the settings: [group, title, sections of [title, settings, words below]]. A setting: what the app draws, the page's element, its name
  const pick = (id, name, more) => ({ kind: 'pick', id, name, ...more }), dots = (id, name, more) => ({ kind: 'dots', id, name, ...more }), slider = (id, name, text) => ({ kind: 'slider', id, name, text }), toggle = (id, name) => ({ kind: 'toggle', id, name });
  const text = (id) => () => tr($(id).textContent), DYE = { silver: '#9a9da1', grey: '#4a4d51', red: '#b81018', black: '#0e0f10', blue: '#1c4fae', yellow: '#e0b010' };
  const GROUPS = [
    ['paint', L('Lack', 'Paint'), [
      [L('Farbe', 'Colour'), [dots('swatches', L('Farbe', 'Colour'), { own: 'paint' })]],
      ['', [slider('gloss', L('Glanz', 'Gloss'), 'glossOut'), slider('shine', L('Spiegelungen', 'Reflections'), 'shineOut')], () => L('Glanz: links seidenmatt, rechts hart und hell. Schwarz braucht wenig Spiegelungen, sonst wirkt es grau.', 'Gloss: soft on the left, hard and bright on the right. Black needs little reflection, or it looks grey.')],
      ['', [pick('mirrors', L('Spiegelkappen', 'Mirror caps'), { own: 'mirrorColour', when: 'own' }), toggle('blackOptic', L('Optik schwarz', 'Black optic')), toggle('glassRoof', L('Panoramadach', 'Panoramic roof'))], () => L('Optik schwarz: Ringe, Schriftzüge, Fensterleisten, Dachreling und Grillrahmen in Glanzschwarz.', 'Black optic: rings, badges, window trim, roof rails and grille frame in gloss black.')]]],
    ['wheels', L('Felgen', 'Wheels'), [
      ['Design', [{ kind: 'rims', id: 'wheels', name: 'Design', also: 'otherRims' }], () => (IN_CAR || /Loading|not on the card|stopped/.test($('wheelsHint').textContent) ? [/Loading|not on the card|stopped/.test($('wheelsHint').textContent) ? tr($('wheelsHint').textContent) : '', tr($('otherHint').textContent)].filter(Boolean).join(' ') : '')],
      ['', [pick('rimColours', L('Felgenfarbe', 'Rim colour'), { own: 'rimOwn', when: 'own' }), toggle('rimPolish', L('Polierte Flächen bleiben hell', 'Polished faces stay bright')), slider('rimSize', L('Größe', 'Size'), 'rimOut')]],
      [L('Bremssättel', 'Brake calipers'), [dots('calipers', L('Bremssättel', 'Brake calipers'))]]]],
    ['body', L('Karosserie', 'Body'), [
      ['', [pick('bumpers', L('Stoßstangen', 'Bumpers')), toggle('reflectors', L('Rückstrahler hinten', 'Rear reflectors'))], text('bumpersHint')],
      ['', [slider('lowerCm', L('Tiefer', 'Lowered'), 'lowerOut'), slider('windowTint', L('Scheibentönung', 'Window tint'), 'tintOut')]]]],
    ['menu', 'MMI', [
      [L('Eigene Menüs', 'Own menus'), [toggle('menus', L('Eigene Menüs installieren', 'Install own menus')), pick('shift', L('Schaltlichter', 'Shift lights')), slider('shiftAt', L('Schalten bei', 'Shift at'), 'shiftOut'), toggle('obd', L('Werte vom OBD-Adapter', 'Values from an OBD adapter'))],
        () => ($('menus').disabled ? tr($('menusHint').textContent) : L('Zwölf Designs mit deinem Auto für Hauptmenü, Einstellungen, Drive Select, Radio und Medien. Das Design wählst du im MMI: MENU, MMI-Einstellungen, Design. Mach vorher die Rettungskarte dieser Version: Ältere kennen diese Menüs nicht.', 'Twelve designs with your car for main menu, settings, drive select, radio and media. Choose one in the MMI: MENU, MMI settings, Design. Make the rescue card of this version first: older ones do not know these menus.'))],
      [L('Startanimation', 'Boot animation'), [pick('boot', L('Schriftzug', 'Lettering'))], text('bootHint')]]],
  ];
  const hidden = (e) => { for (; e && e.id !== 'studio'; e = e.parentElement) if (e.hidden) return true; return false; };
  function setting({ kind, id, name, text: out, own, when, also }) {
    const e = $(id); if (!e || hidden(e)) return null; const s = { kind, id, name };
    if (kind === 'slider') return { ...s, value: +e.value, low: +e.min, high: +e.max, step: +e.step, text: tr($(out).textContent) };
    if (kind === 'toggle') return { ...s, on: e.checked, off: e.disabled };
    const all = [e, also && $(also)].filter(Boolean).flatMap((x) => [...x.querySelectorAll('button')]).filter((b) => !b.hidden), on = (b) => b.classList.contains('on');
    s.choices = all.map((b) => { const v = b.dataset.v, label = b.title || b.textContent; return { v, label: kind === 'rims' && v === 'a4' ? L('Serie', 'Stock') : tr(label), on: on(b), off: b.disabled, ...(kind === 'dots' ? { colour: v[0] === '#' ? v : DYE[v] || '' } : {}), ...(kind === 'rims' ? { picture: v === 'a4' ? $('model').value : v } : {}) }; });
    if (own && (!when || all.some((b) => b.dataset.v === when && on(b)))) s.own = { id: own, colour: $(own).value, on: !when && !all.some(on) };
    return s;
  }
  const bar = (id) => { const b = $(id); if (!b || b.hidden || b.classList.contains('wait')) return null; const [what, how] = b.querySelectorAll('.what span'); return { text: tr(what?.textContent), more: tr(how?.textContent), part: (+b.getAttribute('aria-valuenow') || 0) / 100 }; };
  const state = () => {
    const there = document.body.classList.contains('loaded'), log = $('log').textContent, failed = /^FAILED: (.*)$/m.exec(log);
    return { ready: there, car: $('model').value, cars: [...$('model').options].map((o) => ({ id: o.value, label: tr(o.textContent) })), note: $('modelHint').hidden ? '' : tr($('modelHint').textContent),
      files: there ? [] : [...$('fileList').children].map((li) => ({ text: tr(li.textContent), is: li.className })), missing: !$('missing').hidden, loading: there ? null : bar('loadBar'), says: /^(Loading from the MMI|Checking the files)/.test($('carState').textContent) ? '' : tr($('carState').textContent), stopped: /^Loading stopped/.test($('carState').textContent),
      groups: there ? GROUPS.map(([id, name, sections]) => ({ id, name, sections: sections.map(([title, all, below], i) => ({ id: id + i, title, settings: all.map(setting).filter(Boolean), below: below?.() || '' })).filter((s) => s.settings.length) })) : [],
      view: [...$('views').children].find((b) => b.classList.contains('on'))?.dataset.v || '', pages: [...$('page').options].map((o) => ({ id: o.value, label: o.textContent })), page: $('page').value, mode: $('mode').value, stage, menus: !$('menusBox').hidden, boots: !$('bootBox').hidden, caption: $('menusCaption').textContent, gauges: !$('menusPage').hidden,
      building: $('build').disabled, bar: bar('buildBar'), sent: $('sent').hidden ? '' : tr($('sentTitle').textContent), failed: failed && !$('build').disabled ? tr(failed[1]) : '', done: $('done').hidden ? '' : $('download').download, log,
      online: tr($('online').textContent), update: $('update').hidden ? null : { text: tr($('updateText').textContent), button: $('updateGo').hidden ? '' : tr($('updateGo').textContent), off: $('updateGo').disabled } };
  };
  let before = '', stage = 'car', due = 0;
  const look = () => { due = 0; let s; try { s = JSON.stringify(state()); } catch (e) { return void console.error(e); } if (s !== before) { before = s; tell(s); } };
  const soon = () => { due ||= setTimeout(look, 60); };

  // ---- what the app may do
  const fire = (e, ...names) => { for (const n of names) e.dispatchEvent(new Event(n, { bubbles: true })); };
  let sure = false; const ask = window.confirm.bind(window), warn = window.alert.bind(window); window.confirm = (m) => (sure ? true : ask(tr(m))); window.alert = (m) => warn(tr(m));
  window.native = {
    again() { before = ''; look(); },
    set(id, v) {
      const e = $(id); if (!e) return;
      if (e.type === 'checkbox') { if (e.checked !== v) e.click(); } else if (e.tagName === 'INPUT') { e.value = v; fire(e, 'input', 'change'); } else if (e.tagName === 'SELECT') { e.value = v; fire(e, 'change'); }
      else (e.querySelector(`button[data-v="${v}"]`) || (id === 'wheels' && $('otherRims').querySelector(`button[data-v="${v}"]`)))?.click();
      soon();
    },
    /** what the canvas on top shows: the car, the own menus, the boot animation, or Audi's pictures with the car in them */
    stage(s) { stage = s; if (s === 'pics') for (const c of document.querySelectorAll('#pics figcaption')) c.textContent = tr(c.textContent); document.documentElement.dataset.stage = s; if (s === 'car') window.a4?.preview?.draw(); if (s === 'boot') $('bootPlay').click(); soon(); },
    /** the app has asked already */
    go(what) { sure = true; try { $(what)?.click(); } finally { setTimeout(() => { sure = false; }, 0); } soon(); },
    stock(on) { $('compare').dispatchEvent(new Event(on ? 'pointerdown' : 'pointerup')); },
    /** files chosen in the app: [[name, address]] */
    async add(all) { const files = await Promise.all(all.map(async ([name, at]) => new File([await (await fetch(at)).arrayBuffer()], name))); await $('pick').onchange({ target: { files } }); soon(); },
  };
  navigator.canShare = () => false;                   // pictures go through the app's own share sheet

  const css = document.createElement('style');
  css.textContent = `html,body{background:#000!important;overflow:hidden!important;margin:0!important;padding:0!important;height:100%!important}body>*:not(main){display:none!important}.panel,.display>*,.hud,.intro,#compare{display:none!important}
    main.layout{display:block!important;padding:0!important;margin:0!important;max-width:none!important}.display{position:static!important}
    .bezel{display:block!important}.bezel,.screen{position:fixed!important;inset:0!important;border:0!important;border-radius:0!important;padding:0!important;margin:0!important;width:100%!important;height:100%!important;max-width:none!important;aspect-ratio:auto!important;box-shadow:none!important;background:#000!important}
    #gl{display:block;width:100%!important;height:100%!important}
    html[data-stage]:not([data-stage=car]) .bezel{visibility:hidden}
    html[data-stage=menus] #menusBox:not([hidden]),html[data-stage=boot] #bootBox:not([hidden]){display:flex!important;position:fixed!important;inset:0;margin:0!important;padding:0!important;border:0!important;background:#000!important;align-items:center;justify-content:center;z-index:2}
    #menusBox figcaption,#bootBox figcaption{display:none!important}#menusBox canvas,#bootBox canvas{width:100%!important;height:auto!important;border:0!important;border-radius:0!important}
    html[data-stage=pics],html[data-stage=pics] body{overflow:auto!important}html[data-stage=pics] .bezel{display:none!important}html[data-stage=pics] #pics{display:grid!important;margin:0!important;padding:12px 16px!important}`;
  document.head.append(css);
  const start = () => { new MutationObserver(soon).observe(document.body, { subtree: true, childList: true, characterData: true, attributes: true, attributeFilter: ['hidden', 'class', 'disabled', 'aria-valuenow'] });
    for (const n of ['input', 'change', 'click']) document.addEventListener(n, soon); look(); };
  const wait = () => { if ($('swatches')?.querySelector('button')) start(); else setTimeout(wait, 40); }; wait();
  // a car seen from all sides, not one of the MMI's own views
  const free = setInterval(() => { if (document.body.classList.contains('loaded') && window.a4) { clearInterval(free); document.querySelector('#views [data-v=orbit]')?.click(); soon(); } }, 60);
})();
