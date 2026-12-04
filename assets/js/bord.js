/* Tableau de bord de la mission.
   - l'horloge du CCA, le compteur de mission, le jour en orbite et l'âge de
     la dernière transmission ;
   - les chiffres clés, qui défilent jusqu'à leur valeur ;
   - la chronologie : filtres par famille, ordre, frise dessinée à partir de
     la liste de la page ;
   - la carte : un point d'intérêt choisi, une fiche affichée.
   La page se lit en entier sans ce script. */
(function () {
  'use strict';

  var root = document.querySelector('.bord');
  if (!root) return;

  var HOUR = 36e5;
  var DAY = 864e5;
  var reduce = !!(window.matchMedia && window.matchMedia('(prefers-reduced-motion: reduce)').matches);

  function each(list, fn) { Array.prototype.forEach.call(list, fn); }
  function one(name) { return root.querySelector('[data-bord="' + name + '"]'); }
  function pad(n) { return (n < 10 ? '0' : '') + n; }
  // N'écrit que si le texte change : rien ne bouge pour rien dans la page.
  function put(el, text) { if (el && el.textContent !== text) el.textContent = text; }
  // 1400 → « 1 400 », avec une espace insécable.
  function group(n) { return String(n).replace(/\B(?=(\d{3})+(?!\d))/g, '\u00a0'); }
  function make(tag, className, text) {
    var el = document.createElement(tag);
    if (className) el.className = className;
    if (text) el.textContent = text;
    return el;
  }

  // ----- Les événements : la liste de la page est la source de tout le reste -----
  var list = one('events');
  var events = [];

  each(list ? list.querySelectorAll('.evt') : [], function (item) {
    var time = item.querySelector('time');
    var day = item.querySelector('.evt__day');
    var title = item.querySelector('h3');
    var at = time ? Date.parse(time.getAttribute('datetime')) : NaN;
    if (isNaN(at)) return;
    var dayText = day ? day.textContent.trim() : '';
    events.push({
      el: item,
      at: at,
      cat: item.getAttribute('data-cat'),
      stamp: dayText + ' · ' + time.textContent.replace(dayText, '').trim(),
      title: title ? title.textContent.trim() : ''
    });
  });
  events.sort(function (a, b) { return a.at - b.at; });

  var last = events[events.length - 1];

  // ----- Horloge du CCA, compteur de mission, jour en orbite -----
  // Tout est compté à l'heure de Paris, où que se trouve le visiteur.
  var origin = Date.parse(root.getAttribute('data-origin'));
  var zone = (/[+-]\d\d:\d\d$/.exec(root.getAttribute('data-origin') || '') || ['+01:00'])[0];
  var dayOneText = root.getAttribute('data-day-one') || '';
  var dayOne = dayOneText.split('-');
  var dayOneUTC = Date.UTC(+dayOne[0], dayOne[1] - 1, +dayOne[2]);
  var clockFormat = null;
  var dateFormat = null;
  var partsFormat = null;

  try {
    clockFormat = new Intl.DateTimeFormat('fr-FR', { timeZone: 'Europe/Paris', hour: '2-digit', minute: '2-digit', second: '2-digit', hour12: false });
    dateFormat = new Intl.DateTimeFormat('fr-FR', { timeZone: 'Europe/Paris', weekday: 'long', day: 'numeric', month: 'long' });
    partsFormat = new Intl.DateTimeFormat('en-GB', { timeZone: 'Europe/Paris', year: 'numeric', month: '2-digit', day: '2-digit' });
  } catch (error) {
    clockFormat = dateFormat = partsFormat = null;
  }

  // Le numéro du jour en orbite : 1 le jour de data-day-one, 2 le lendemain...
  function orbitDay(now) {
    var y = now.getFullYear();
    var m = now.getMonth() + 1;
    var d = now.getDate();
    if (partsFormat && partsFormat.formatToParts) {
      partsFormat.formatToParts(now).forEach(function (part) {
        if (part.type === 'year') y = +part.value;
        if (part.type === 'month') m = +part.value;
        if (part.type === 'day') d = +part.value;
      });
    }
    return Math.max(1, Math.round((Date.UTC(y, m - 1, d) - dayOneUTC) / DAY) + 1);
  }

  // « il y a 12 min », « il y a 4 h 13 », « il y a 2 j 3 h ».
  function ago(span) {
    var minutes = Math.floor(span / 60000);
    if (minutes < 1) return 'à l\'instant';
    if (minutes < 60) return 'il y a ' + minutes + '\u00a0min';
    if (minutes < 1440) return 'il y a ' + Math.floor(minutes / 60) + '\u00a0h\u00a0' + pad(minutes % 60);
    return 'il y a ' + Math.floor(minutes / 1440) + '\u00a0j\u00a0' + Math.floor(minutes % 1440 / 60) + '\u00a0h';
  }

  var out = {
    d: one('el-d'), dUnit: one('el-d-unit'), h: one('el-h'), m: one('el-m'), s: one('el-s'),
    clock: one('clock'), date: one('date'), day: one('day'),
    days: one('days'), daysUnit: one('days-unit'),
    ago: one('ago'), last: one('last'), lastFixed: one('last-fixed')
  };
  var nowLine = null; // le repère « maintenant » de la frise, s'il existe
  var axis = null; // { from, to } : les bornes de la frise

  if (last) {
    put(out.last, last.stamp + ' · ' + last.title);
    put(out.lastFixed, last.stamp);
  }

  function tick() {
    var now = new Date();
    var seconds = Math.floor(Math.max(0, now.getTime() - origin) / 1000);
    var days = Math.floor(seconds / 86400);
    var day = orbitDay(now);

    if (!isNaN(origin)) {
      put(out.d, String(days));
      put(out.dUnit, days > 1 ? 'jours' : 'jour');
      put(out.h, pad(Math.floor(seconds % 86400 / 3600)));
      put(out.m, pad(Math.floor(seconds % 3600 / 60)));
      put(out.s, pad(seconds % 60));
    }

    put(out.clock, clockFormat ? clockFormat.format(now) : pad(now.getHours()) + ':' + pad(now.getMinutes()) + ':' + pad(now.getSeconds()));
    if (dateFormat) {
      var date = dateFormat.format(now);
      put(out.date, date.charAt(0).toUpperCase() + date.slice(1) + ' · heure de Paris');
    } else {
      put(out.date, 'Heure de votre appareil');
    }

    put(out.day, String(day));
    if (out.days) {
      out.days.setAttribute('data-bord-num', day);
      if (out.days.settled) put(out.days, group(day));
    }
    put(out.daysUnit, day > 1 ? 'jours en orbite' : 'jour en orbite');

    if (last) put(out.ago, ago(now.getTime() - last.at));

    if (nowLine && axis) {
      var t = (now.getTime() - axis.from) / (axis.to - axis.from);
      nowLine.hidden = t < 0 || t > 1;
      nowLine.style.setProperty('--t', t.toFixed(4));
    }
  }

  // ----- Chiffres clés : chaque nombre défile jusqu'à sa valeur -----
  // Le nombre de transmissions vient de la liste : il reste juste quand on en ajoute une.
  var eventsCount = one('events-count');
  if (eventsCount && events.length) {
    eventsCount.setAttribute('data-bord-num', events.length);
    eventsCount.textContent = group(events.length);
  }

  function settle(el) {
    el.settled = true;
    el.textContent = group(+el.getAttribute('data-bord-num'));
  }

  function roll(el) {
    var target = +el.getAttribute('data-bord-num');
    // Sous 10, un défilement ne montrerait qu'un zéro : la valeur reste en place.
    if (reduce || !window.requestAnimationFrame || !(target >= 10)) { settle(el); return; }

    var length = 900 + Math.min(700, target / 2);
    var start = null;
    // Onglet en arrière-plan : les images ne tournent pas, la valeur finale arrive quand même.
    var guard = window.setTimeout(function () { settle(el); }, length + 800);

    el.textContent = '0';
    window.requestAnimationFrame(function step(time) {
      if (el.settled) return;
      if (start === null) start = time;
      var progress = Math.min(1, (time - start) / length);
      el.textContent = group(Math.round(target * (1 - Math.pow(1 - progress, 3))));
      if (progress < 1) {
        window.requestAnimationFrame(step);
      } else {
        window.clearTimeout(guard);
        settle(el);
      }
    });
  }

  var numbers = root.querySelectorAll('[data-bord-num]');
  if ('IntersectionObserver' in window) {
    var watcher = new IntersectionObserver(function (entries) {
      entries.forEach(function (entry) {
        if (!entry.isIntersecting) return;
        watcher.unobserve(entry.target);
        roll(entry.target);
      });
    }, { threshold: 0.6 });
    each(numbers, function (el) { watcher.observe(el); });
  } else {
    each(numbers, settle);
  }

  // ----- Voyants : la phrase de synthèse se compte sur les fiches -----
  var tally = one('tally');
  if (tally) {
    var levels = { ok: 0, watch: 0, live: 0 };
    each(root.querySelectorAll('.lamp[data-level]'), function (lamp) {
      var level = lamp.getAttribute('data-level');
      if (level in levels) levels[level] += 1;
    });
    var parts = [];
    if (levels.ok) parts.push(levels.ok + (levels.ok > 1 ? ' postes au calme' : ' poste au calme'));
    if (levels.watch) parts.push(levels.watch + ' à suivre');
    if (levels.live) parts.push(levels.live + ' en cours');
    if (parts.length) put(tally, 'En ce moment\u00a0: ' + parts.join(', ') + '.');
  }

  // ----- Chronologie : filtres par famille et ordre de lecture -----
  var chips = root.querySelectorAll('.chip[data-filter]');
  var shown = one('shown');
  var empty = one('empty');
  var lanes = [];
  var names = {}; // le libellé de chaque famille, lu sur son bouton

  function filter(wanted) {
    var count = 0;
    events.forEach(function (event) {
      var match = wanted === 'tout' || event.cat === wanted;
      event.el.hidden = !match;
      if (match) {
        count += 1;
        event.el.classList.add('is-visible'); // un événement filtré n'attend pas le défilement
      }
    });
    each(chips, function (chip) {
      chip.setAttribute('aria-pressed', chip.getAttribute('data-filter') === wanted ? 'true' : 'false');
    });
    lanes.forEach(function (lane) {
      lane.el.classList.toggle('is-dim', wanted !== 'tout' && lane.cat !== wanted);
    });
    if (empty) empty.hidden = count > 0;
    put(shown, count + (count > 1 ? ' événements affichés.' : ' événement affiché.'));
  }

  each(chips, function (chip) {
    var wanted = chip.getAttribute('data-filter');
    var count = events.filter(function (event) { return wanted === 'tout' || event.cat === wanted; }).length;
    names[wanted] = chip.textContent.trim();
    chip.appendChild(document.createTextNode(' '));
    chip.appendChild(make('span', 'chip__count', String(count)));
    chip.addEventListener('click', function () { filter(wanted); });
  });

  var sort = one('sort');
  if (sort && list) {
    sort.addEventListener('click', function () {
      var newestFirst = sort.getAttribute('aria-pressed') !== 'true';
      var order = events.slice();
      if (newestFirst) order.reverse();
      order.forEach(function (event) {
        list.appendChild(event.el);
        event.el.classList.add('is-visible');
      });
      sort.setAttribute('aria-pressed', newestFirst ? 'true' : 'false');
    });
  }

  // ----- Frise : une ligne par famille, un point par événement -----
  // Les graduations tombent toutes les trois heures, à l'heure de Paris. La
  // frise s'arrête un peu après le dernier événement, ou à l'instant présent
  // s'il n'est pas trop loin.
  var strip = one('strip');
  var read = null;
  var READ_HINT = 'Chaque point est un événement\u00a0: touchez-le, ou cliquez, pour y aller.';

  function show(event) {
    if (!read) return;
    read.textContent = '';
    if (!event) { read.textContent = READ_HINT; return; }
    read.appendChild(make('b', '', event.stamp));
    read.appendChild(document.createTextNode(' · ' + event.title));
  }

  function goTo(event) {
    if (event.el.hidden) filter('tout');
    event.el.classList.add('is-visible');
    events.forEach(function (other) { other.el.classList.remove('is-target'); });
    event.el.classList.add('is-target');
    event.el.scrollIntoView({ block: 'center', behavior: reduce ? 'auto' : 'smooth' });
    window.setTimeout(function () { event.el.classList.remove('is-target'); }, 3200);
  }

  if (strip && events.length) {
    var midnight = Date.parse(dayOneText + 'T00:00:00' + zone);
    var every = 3 * HOUR;
    var present = Date.now();
    var end = Math.max(last.at, Math.min(present, last.at + 6 * HOUR));
    var from = midnight + Math.floor((events[0].at - HOUR / 2 - midnight) / every) * every;
    var to = midnight + Math.ceil((end + HOUR / 2 - midnight) / every) * every;
    var plot = make('div', 'strip__plot');
    var foot = make('div', 'strip__foot');
    var ticks = make('div', 'strip__axis');
    var position = function (at) { return ((at - from) / (to - from) * 100).toFixed(2) + '%'; };

    axis = { from: from, to: to };
    strip.appendChild(make('p', 'strip__head', 'Frise · un point par événement'));

    each(chips, function (chip) {
      var cat = chip.getAttribute('data-filter');
      if (cat === 'tout') return;
      var lane = make('div', 'strip__lane');
      var name = make('p', 'strip__name');
      var track = make('div', 'strip__track');

      name.appendChild(make('i', 'mark mark--' + cat));
      name.appendChild(make('span', '', names[cat]));
      lane.appendChild(name);
      lane.appendChild(track);

      events.forEach(function (event) {
        if (event.cat !== cat) return;
        var dot = make('a', 'strip__dot');
        dot.href = '#' + event.el.id;
        dot.tabIndex = -1;
        dot.style.setProperty('--x', position(event.at));
        dot.appendChild(make('i', 'mark mark--' + cat));
        dot.addEventListener('mouseenter', function () { dot.classList.add('is-on'); show(event); });
        dot.addEventListener('mouseleave', function () { dot.classList.remove('is-on'); show(null); });
        dot.addEventListener('click', function (click) {
          click.preventDefault();
          show(event);
          goTo(event);
        });
        track.appendChild(dot);
      });

      plot.appendChild(lane);
      lanes.push({ el: lane, cat: cat });
    });

    for (var mark = from; mark <= to; mark += every) {
      var hours = Math.round((mark - midnight) / HOUR) % 24;
      var isDay = hours === 0;
      var label = make('span', 'strip__tick' + (isDay ? ' strip__tick--day' : '') + (hours % 6 ? ' strip__tick--minor' : ''));
      var local = new Date(mark + (parseInt(zone, 10) || 0) * HOUR);
      label.textContent = isDay ? pad(local.getUTCDate()) + '/' + pad(local.getUTCMonth() + 1) : hours + '\u00a0h';
      label.style.setProperty('--x', position(mark));
      ticks.appendChild(label);

      if (isDay && mark > from && mark < to) {
        var line = make('i', 'strip__line');
        line.style.setProperty('--t', ((mark - from) / (to - from)).toFixed(4));
        plot.appendChild(line);
      }
    }

    foot.appendChild(make('span'));
    foot.appendChild(ticks);
    plot.appendChild(foot);

    nowLine = make('i', 'strip__line strip__line--now');
    nowLine.hidden = true;
    plot.appendChild(nowLine);

    read = make('p', 'strip__read', READ_HINT);
    strip.appendChild(plot);
    strip.appendChild(read);
  }

  // ----- Carte : un point d'intérêt choisi, une fiche affichée -----
  var atlas = one('atlas');
  if (atlas) {
    var cards = atlas.querySelectorAll('.fiche');
    var links = atlas.querySelectorAll('[data-poi]');
    var box = one('cards');

    var select = function (id) {
      each(cards, function (card) { card.hidden = card.getAttribute('data-card') !== id; });
      each(links, function (link) {
        if (link.getAttribute('data-poi') === id) link.setAttribute('aria-current', 'true');
        else link.removeAttribute('aria-current');
      });
    };

    each(links, function (link) {
      link.addEventListener('click', function (click) {
        click.preventDefault();
        select(link.getAttribute('data-poi'));
      });
    });

    // Par défaut, la fiche de la structure ; ou celle que l'adresse demande (#poi-3).
    var fromAddress = function (fallback) {
      var asked = /^#poi-(\d+)$/.exec(window.location.hash);
      if (asked && atlas.querySelector('[data-card="' + asked[1] + '"]')) select(asked[1]);
      else if (fallback) select(fallback);
    };
    fromAddress('5');
    window.addEventListener('hashchange', function () { fromAddress(null); });
    if (box) box.setAttribute('aria-live', 'polite');
  }

  tick();
  window.setInterval(tick, 250);
})();
