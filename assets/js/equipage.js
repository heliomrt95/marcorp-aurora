/* ==========================================================================
   MARCORP · Statut de l'équipage (equipage.html)
   Le module lit assets/data/equipage.json, dessine une carte par membre,
   compte les états, filtre, et se recharge toutes les 60 secondes. Si le
   fichier ne répond pas, les cartes écrites dans la page restent en place.
   ========================================================================== */
(function () {
  'use strict';

  var root = document.querySelector('[data-crew]');
  if (!root) return;

  var SOURCE = 'assets/data/equipage.json';
  var REFRESH = 60000; // une lecture du fichier par minute
  var LEVELS = ['ok', 'veille', 'info'];

  var list = root.querySelector('[data-crew-list]');
  var note = root.querySelector('[data-crew-note]');
  var refresh = root.querySelector('[data-crew-refresh]');
  var filters = Array.prototype.slice.call(root.querySelectorAll('[data-crew-filter]'));
  var filter = 'tous';
  var labels = { ok: 'Nouvelle directe', veille: 'Suivi de la structure', info: 'Bilan collectif' };

  function write(name, text) {
    Array.prototype.forEach.call(root.querySelectorAll('[data-crew-out="' + name + '"]'), function (el) {
      el.textContent = text;
    });
  }

  function pad(n) { return n < 10 ? '0' + n : String(n); }

  // « 04/12 · 16:30 », à l'heure du CCA (Paris, UTC+1 en décembre).
  function stamp(iso) {
    var t = Date.parse(iso);
    if (isNaN(t)) return 'Non communiqué';
    var d = new Date(t + 3600000);
    return pad(d.getUTCDate()) + '/' + pad(d.getUTCMonth() + 1) + ' · ' + pad(d.getUTCHours()) + ':' + pad(d.getUTCMinutes());
  }

  // « il y a 2 h 05 », « il y a 3 j ».
  function ago(iso, now) {
    var t = Date.parse(iso);
    if (isNaN(t)) return '';
    var min = Math.floor((now - t) / 60000);
    if (min < 1) return 'à l’instant';
    if (min < 60) return 'il y a ' + min + ' min';
    var h = Math.floor(min / 60);
    if (h < 48) return 'il y a ' + h + ' h ' + pad(min % 60);
    return 'il y a ' + Math.floor(h / 24) + ' j';
  }

  function el(tag, cls, text) {
    var node = document.createElement(tag);
    if (cls) node.className = cls;
    if (text != null) node.textContent = text;
    return node;
  }

  function fact(term, value) {
    var row = el('div');
    row.appendChild(el('dt', '', term));
    row.appendChild(el('dd', '', value || 'Non communiqué'));
    return row;
  }

  function card(m) {
    var level = LEVELS.indexOf(m.niveau) > -1 ? m.niveau : 'info';
    var li = el('li', 'crew-card');
    li.setAttribute('data-crew-level', level);

    var top = el('div', 'crew-card__top');
    var mono = el('span', 'crew-card__mono', String(m.nom || '?').replace(/^.*\s/, '').charAt(0));
    mono.setAttribute('aria-hidden', 'true');
    var who = el('div');
    who.appendChild(el('h3', 'crew-card__name', m.nom || 'Non communiqué'));
    who.appendChild(el('p', 'crew-card__role', m.role || 'Non communiqué'));
    top.appendChild(mono);
    top.appendChild(who);

    var state = el('p', 'crew-card__state');
    var lamp = el('span', 'crew-lamp crew-lamp--' + level);
    lamp.setAttribute('aria-hidden', 'true');
    state.appendChild(lamp);
    state.appendChild(el('b', '', m.etat || 'Non communiqué'));
    state.appendChild(el('span', 'crew-card__level', labels[level] || ''));

    var facts = el('dl', 'crew-card__facts');
    facts.appendChild(fact('Lieu connu', m.lieu));
    facts.appendChild(fact('Santé', m.sante));

    var src = el('p', 'crew-card__src');
    var time = el('time', '', m.heure || stamp(m.date));
    if (m.date) time.setAttribute('datetime', m.date);
    var since = el('span', 'crew-card__ago');
    if (m.date) since.setAttribute('data-crew-ago', m.date);
    src.appendChild(el('span', 'crew-card__src-label', 'Source : transmission du '));
    src.appendChild(time);
    src.appendChild(since);

    li.appendChild(top);
    li.appendChild(state);
    li.appendChild(facts);
    li.appendChild(el('p', 'crew-card__news', m.nouvelle || 'Non communiqué'));
    li.appendChild(src);
    return li;
  }

  // Les « il y a… » avancent seuls, entre deux lectures du fichier.
  function tick() {
    var now = Date.now();
    Array.prototype.forEach.call(root.querySelectorAll('[data-crew-ago]'), function (node) {
      var text = ago(node.getAttribute('data-crew-ago'), now);
      node.textContent = text ? ' · ' + text : '';
    });
  }

  function applyFilter() {
    var shown = 0;
    Array.prototype.forEach.call(list.children, function (li) {
      var keep = filter === 'tous' || li.getAttribute('data-crew-level') === filter;
      li.hidden = !keep;
      if (keep) shown += 1;
    });
    filters.forEach(function (btn) {
      btn.setAttribute('aria-pressed', btn.getAttribute('data-crew-filter') === filter ? 'true' : 'false');
    });
    write('shown', shown + (shown > 1 ? ' membres affichés' : ' membre affiché') + ' sur ' + list.children.length);
  }

  function counts() {
    var total = list.children.length;
    var by = { ok: 0, veille: 0, info: 0 };
    Array.prototype.forEach.call(list.children, function (li) {
      var level = li.getAttribute('data-crew-level');
      if (by[level] != null) by[level] += 1;
    });
    write('total', String(total));
    LEVELS.forEach(function (level) { write('n-' + level, String(by[level])); });
    filters.forEach(function (btn) {
      var key = btn.getAttribute('data-crew-filter');
      var badge = btn.querySelector('i');
      if (badge) badge.textContent = String(key === 'tous' ? total : by[key] || 0);
    });
  }

  function render(data) {
    if (!data || !Array.isArray(data.membres) || !data.membres.length) throw new Error('fichier vide');
    if (data.niveaux) {
      LEVELS.forEach(function (level) { if (data.niveaux[level]) labels[level] = data.niveaux[level]; });
    }
    var fragment = document.createDocumentFragment();
    data.membres.forEach(function (m) { fragment.appendChild(card(m)); });
    list.textContent = '';
    list.appendChild(fragment);

    if (data.maj) write('maj', stamp(data.maj));
    if (data.collectif) {
      write('collectif', data.collectif.texte || '');
      write('collectif-heure', data.collectif.heure || stamp(data.collectif.date));
    }
    if (data.sante) {
      write('sante', data.sante.texte || '');
      write('sante-heure', data.sante.heure || stamp(data.sante.date));
    }
    counts();
    applyFilter();
    tick();
  }

  function say(text, state) {
    if (!note) return;
    note.textContent = text;
    note.setAttribute('data-state', state);
  }

  function load(manual) {
    if (!window.fetch) {
      say('Lecture automatique indisponible sur ce navigateur : la page affiche le dernier état enregistré.', 'off');
      return;
    }
    if (refresh) refresh.disabled = true;
    fetch(SOURCE + '?t=' + Date.now(), { cache: 'no-store' })
      .then(function (response) {
        if (!response.ok) throw new Error('HTTP ' + response.status);
        return response.json();
      })
      .then(function (data) {
        render(data);
        var now = new Date();
        say('Fichier lu à ' + pad(now.getHours()) + ':' + pad(now.getMinutes()) + ':' + pad(now.getSeconds()) +
          (manual ? ' (actualisation manuelle).' : '. Prochaine lecture dans une minute.'), 'ok');
      })
      .catch(function () {
        say('Le fichier de données n’a pas répondu : la page affiche le dernier état connu. Nouvel essai dans une minute.', 'off');
      })
      .then(function () {
        if (refresh) refresh.disabled = false;
      });
  }

  filters.forEach(function (btn) {
    btn.addEventListener('click', function () {
      filter = btn.getAttribute('data-crew-filter');
      applyFilter();
    });
  });

  if (refresh) refresh.addEventListener('click', function () { load(true); });

  // Avant la première lecture : les cartes écrites dans la page sont déjà comptées.
  counts();
  applyFilter();
  tick();
  load(false);

  setInterval(function () { if (!document.hidden) load(false); }, REFRESH);
  setInterval(tick, 30000);
  document.addEventListener('visibilitychange', function () {
    if (!document.hidden) { tick(); load(false); }
  });
})();
