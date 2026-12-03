// MARCORP · Mission AURORA · page « EVA du secteur 7 »
// Fait vivre le suivi de la sortie : statut, horloge, fil des mises à jour,
// tracé et position de l'équipe sur la carte, mesures et images, à partir du
// minutage écrit dans la page (bloc « eva-plan » de eva.html).
//   - Pendant la sortie, la page suit l'heure qu'il est : c'est le direct.
//   - Après, elle montre l'état final, et permet de rejouer la sortie en
//     accéléré ou de revenir à n'importe quel moment avec le curseur.
// Sans ce script, la page affiche l'état final, fil complet.
// Aucune dépendance.

(function () {
  'use strict';

  var main = document.querySelector('.eva');
  var planEl = document.getElementById('eva-plan');
  var plan = null;

  try {
    plan = JSON.parse(planEl.textContent);
  } catch (error) {}
  if (!main || !plan || !plan.etapes || plan.etapes.length < 2) return;

  var calm = window.matchMedia ? window.matchMedia('(prefers-reduced-motion: reduce)') : { matches: false };

  function one(name) {
    return main.querySelector('[data-eva="' + name + '"]');
  }

  function all(selector) {
    return Array.prototype.slice.call(main.querySelectorAll(selector));
  }

  function clamp(value, low, high) {
    return Math.max(low, Math.min(high, value));
  }

  function setText(elements, text) {
    elements.forEach(function (el) {
      if (el.textContent !== text) el.textContent = text;
    });
  }

  // ----- Le temps : tout se compte en minutes depuis le départ -----
  function minutesOfDay(clock) {
    var parts = clock.split(':');
    return Number(parts[0]) * 60 + Number(parts[1]);
  }

  var startClock = minutesOfDay(plan.etapes[0].heure);

  // "22:01" → 41 ; une heure plus petite que celle du départ est le lendemain.
  function sinceStart(clock) {
    var minutes = minutesOfDay(clock) - startClock;
    return minutes < 0 ? minutes + 1440 : minutes;
  }

  var walked = 0;
  var keys = plan.etapes.map(function (step, index) {
    if (index) walked += Math.abs(step.s - plan.etapes[index - 1].s);
    return { t: sinceStart(step.heure), s: step.s, walked: walked, place: step.lieu };
  });
  var END = keys[keys.length - 1].t;
  var START = new Date(plan.debut).getTime();

  function two(value) {
    return (value < 10 ? '0' : '') + value;
  }

  function clockAt(t) {
    var minutes = Math.floor(startClock + t + 1e-6);
    return two(Math.floor(minutes / 60) % 24) + ':' + two(minutes % 60);
  }

  function dayAt(t) {
    return plan.jours[Math.min(plan.jours.length - 1, Math.floor((startClock + t) / 1440))];
  }

  // Où en est l'équipe à l'instant t : part de l'aller parcourue (s), part
  // marchée en tout (walked, aller et retour), point le plus loin atteint (far).
  function stateAt(t) {
    var index = 0;
    var far = 0;
    for (var i = 0; i < keys.length - 1; i += 1) {
      if (t >= keys[i].t) {
        index = i;
        far = Math.max(far, keys[i].s);
      }
    }
    var from = keys[index];
    var to = keys[index + 1];
    var part = clamp((t - from.t) / ((to.t - from.t) || 1), 0, 1);
    var s = from.s + (to.s - from.s) * part;
    return {
      s: s,
      walked: from.walked + (to.walked - from.walked) * part,
      far: Math.max(far, s),
      place: t >= END ? to.place : from.place,
      moving: to.s !== from.s,
      back: to.s < from.s,
      span: to.t - from.t
    };
  }

  // Rediffusion : une minute et demie de sortie par seconde pendant la marche,
  // plus vite pendant les longues haltes et sur le chemin du retour.
  function rate(state) {
    if (state.back) return 3;
    if (!state.moving && state.span > 30) return 6;
    return 1.5;
  }

  // ----- Les éléments de la page -----
  var statusEl = all('[data-eva="status"]');
  var noteEl = all('[data-eva="note"]');
  var clockEl = all('[data-eva="clock"]');
  var dayEl = all('[data-eva="day"]');
  var elapsedEl = all('[data-eva="elapsed"]');
  var distanceEl = all('[data-eva="distance"]');
  var placeEl = all('[data-eva="place"]');
  var altitudeEl = all('[data-eva="altitude"]');
  var lastEl = all('[data-eva="last"]');
  var announce = one('announce');
  var transport = one('transport');
  var playBtn = one('play');
  var endBtn = one('end');
  var slider = one('time');
  var mapEl = one('map');
  var viewport = one('viewport');
  var layer = one('layer');
  var team = one('team');
  var traces = all('[data-eva="trace"]');
  var tools = one('tools');
  var zoomBtn = one('zoom');
  var centerBtn = one('center');
  var tabsBox = one('tabs');
  var feedBox = one('feed-box');
  var profile = one('profile');
  var profileDot = one('profile-dot');
  var profileTodo = one('profile-todo');
  var stops = all('.stop[data-stop]');
  var tabs = all('[data-tab]');
  var cards = all('[data-card]');
  var entries = all('.entry[data-from]');

  if (!traces.length || !team || !slider) return;

  // Le parcours : les points du tracé écrit dans la page, à intervalles réguliers.
  var route = traces[0].getAttribute('points').trim().split(/\s+/).map(function (pair) {
    var xy = pair.split(',');
    return [Number(xy[0]), Number(xy[1])];
  });
  var box = (traces[0].ownerSVGElement.getAttribute('viewBox') || '0 0 1000 720').split(/\s+/).map(Number);

  function along(s) {
    var at = clamp(s, 0, 1) * (route.length - 1);
    var index = Math.min(route.length - 2, Math.floor(at));
    var part = at - index;
    return [
      route[index][0] + (route[index + 1][0] - route[index][0]) * part,
      route[index][1] + (route[index + 1][1] - route[index][1]) * part
    ];
  }

  function traceTo(s) {
    var count = Math.floor(clamp(s, 0, 1) * (route.length - 1));
    var points = route.slice(0, count + 1);
    points.push(along(s));
    return points.map(function (p) { return p[0].toFixed(1) + ',' + p[1].toFixed(1); }).join(' ');
  }

  // Le profil : une altitude par point du parcours.
  var altitudes = profile ? profile.getAttribute('data-altitudes').trim().split(/\s+/).map(Number) : [];
  var low = profile ? Number(profile.getAttribute('data-low')) : 0;
  var high = profile ? Number(profile.getAttribute('data-high')) : 1;

  function altitudeAt(s) {
    if (!altitudes.length) return 0;
    var at = clamp(s, 0, 1) * (altitudes.length - 1);
    var index = Math.min(altitudes.length - 2, Math.floor(at));
    return altitudes[index] + (altitudes[index + 1] - altitudes[index]) * (at - index);
  }

  // Tout ce qui apparaît (data-from) ou disparaît (data-until) à une heure donnée.
  var timed = all('[data-from], [data-until]').map(function (el) {
    return {
      el: el,
      from: el.hasAttribute('data-from') ? sinceStart(el.getAttribute('data-from')) : -Infinity,
      until: el.hasAttribute('data-until') ? sinceStart(el.getAttribute('data-until')) : Infinity,
      entry: el.classList.contains('entry')
    };
  });

  var stopAt = {}; // part du parcours de chaque étape, lue sur les repères de la carte
  stops.forEach(function (stop) {
    var from = sinceStart(stop.getAttribute('data-from'));
    stopAt[stop.getAttribute('data-stop')] = stateAt(from).s;
  });

  // ----- L'état de la page -----
  var t = END;          // l'instant affiché
  var mode = 'fini';    // 'direct', 'rejoue', 'pause', 'fini' ou 'attente'
  var selected = null;  // l'étape dont la fiche est ouverte
  var follow = false;   // la fiche suit-elle la dernière mise à jour ?
  var tracking = true;  // carte zoomée : reste-t-elle centrée sur l'équipe ?
  var latest = null;    // la mise à jour la plus récente affichée
  var lastFrame = 0;
  var liveTimer = 0;

  function liveTime() {
    return (Date.now() - START) / 60000;
  }

  function running() {
    return mode === 'direct' || mode === 'rejoue';
  }

  function formatDistance(meters) {
    if (meters < 1000) return Math.round(meters / 10) * 10 + ' m';
    return (Math.round(meters / 100) / 10).toFixed(1).replace('.', ',') + ' km';
  }

  function formatAltitude(value) {
    var meters = Math.round(value);
    return (meters > 0 ? '+' : meters < 0 ? '−' : '') + Math.abs(meters) + ' m';
  }

  function center(x, y, smooth) {
    if (!mapEl.classList.contains('is-zoomed')) return;
    var left = layer.offsetWidth * x - viewport.clientWidth / 2;
    var top = layer.offsetHeight * y - viewport.clientHeight / 2;
    if (smooth && !calm.matches && viewport.scrollTo) viewport.scrollTo({ left: left, top: top, behavior: 'smooth' });
    else { viewport.scrollLeft = left; viewport.scrollTop = top; }
  }

  function select(id) {
    if (!id || id === selected) return;
    selected = id;
    stops.forEach(function (stop) {
      stop.setAttribute('aria-pressed', stop.getAttribute('data-stop') === id ? 'true' : 'false');
    });
    tabs.forEach(function (tab) {
      tab.setAttribute('aria-pressed', tab.getAttribute('data-tab') === id ? 'true' : 'false');
    });
    cards.forEach(function (card) {
      card.hidden = card.getAttribute('data-card') !== id;
    });
  }

  function render() {
    var state = stateAt(t);
    var over = t >= END;
    var here = along(state.s);
    var x = here[0] / box[2];
    var y = here[1] / box[3];
    var newest = null;
    var atStop = false;

    // Statut et mode.
    main.setAttribute('data-state', mode === 'attente' ? 'attente' : over ? 'terminee' : 'en-cours');
    setText(statusEl, mode === 'attente' ? 'EVA en préparation' : over ? 'EVA terminée' : 'EVA en cours');
    setText(noteEl,
      mode === 'attente' ? 'Départ prévu le ' + dayAt(0) + ' à ' + clockAt(0) + '.' :
      mode === 'direct' ? 'En direct de la surface de Kepler-452c.' :
      mode === 'rejoue' ? 'Rediffusion accélérée de la sortie.' :
      mode === 'pause' ? 'Rediffusion en pause : la sortie telle qu\'elle était à ' + clockAt(t) + '.' :
      'Sortie close le ' + dayAt(END) + ' à ' + clockAt(END) + '. Le fil, la carte et les relevés restent consultables.');

    // Chiffres.
    setText(clockEl, clockAt(t));
    setText(dayEl, dayAt(t));
    setText(elapsedEl, Math.floor((t + 1e-6) / 60) + ' h ' + two(Math.floor(t + 1e-6) % 60));
    setText(distanceEl, formatDistance(state.walked * plan.longueur));
    setText(placeEl, mode === 'attente' ? keys[keys.length - 1].place : state.place);
    setText(altitudeEl, formatAltitude(altitudeAt(state.s)));

    // Ce qui est arrivé à cette heure, et ce qui ne l'est pas encore.
    timed.forEach(function (item) {
      var show = t >= item.from && t < item.until;
      if (item.el.hidden === show) {
        item.el.hidden = !show;
        if (item.entry) item.el.classList.toggle('is-new', show && running());
      }
      if (show && item.entry && (!newest || item.from > newest.from)) newest = item;
    });

    if (newest !== latest) {
      entries.forEach(function (entry) { entry.classList.toggle('is-latest', Boolean(newest) && entry === newest.el); });
      if (newest) {
        var time = newest.el.querySelector('time');
        var title = newest.el.querySelector('.entry__title');
        setText(lastEl, time ? time.textContent : '');
        if (running() && announce) announce.textContent = (time ? time.textContent + ' : ' : '') + (title ? title.textContent : '');
        // Le fil défile dans sa fiche : la nouvelle mise à jour se place en haut.
        if (running() && feedBox && feedBox.scrollTop) feedBox.scrollTop = 0;
      }
      latest = newest;
    }
    if (follow && newest) select(newest.el.getAttribute('data-stop'));

    // Carte : chemin parcouru et position de l'équipe.
    var points = traceTo(state.far);
    traces.forEach(function (trace) { trace.setAttribute('points', points); });
    team.style.setProperty('--x', (x * 100).toFixed(2) + '%');
    team.style.setProperty('--y', (y * 100).toFixed(2) + '%');
    Object.keys(stopAt).forEach(function (id) {
      if (Math.abs(stopAt[id] - state.s) < 0.006) atStop = true;
    });
    team.classList.toggle('is-at-stop', atStop);
    team.classList.toggle('is-near-right', x > 0.8);
    team.classList.toggle('is-near-left', x < 0.16);
    if (tracking) center(x, y, false);

    // Profil : le point suit l'équipe, la partie à venir reste estompée.
    if (profileDot) {
      profileDot.style.setProperty('--x', (state.s * 100).toFixed(2) + '%');
      profileDot.style.setProperty('--y', ((172 - (altitudeAt(state.s) - low) / ((high - low) || 1) * 140) / 2).toFixed(2) + '%');
      profileTodo.style.setProperty('--x', (state.far * 100).toFixed(2) + '%');
    }

    // Commandes.
    slider.value = Math.round(t);
    slider.setAttribute('aria-valuetext', dayAt(t) + ' à ' + clockAt(t));
    playBtn.textContent = mode === 'rejoue' ? 'Pause' : mode === 'pause' ? 'Reprendre' :
      mode === 'direct' ? 'Revoir depuis le départ' : 'Revoir l\'EVA';
    playBtn.hidden = mode === 'attente';
    endBtn.textContent = canGoLive() ? 'Revenir au direct' : 'Aller à la fin';
    endBtn.hidden = mode === 'direct' || mode === 'fini' || mode === 'attente';
  }

  function canGoLive() {
    var now = liveTime();
    return now >= 0 && now < END;
  }

  // ----- Les quatre façons d'avancer -----
  function frame(now) {
    if (mode !== 'rejoue') return;
    // Au plus un dixième de seconde par image : au retour d'un onglet masqué,
    // la rediffusion reprend là où elle en était.
    var seconds = Math.min(0.1, Math.max(0, (now - lastFrame) / 1000));
    lastFrame = now;
    t = Math.min(END, t + seconds * rate(stateAt(t)));
    // Pendant la sortie, la rediffusion ne devance pas le direct : elle le rejoint.
    if (canGoLive() && t >= liveTime()) { goLive(); return; }
    if (t >= END) mode = 'fini';
    render();
    if (mode === 'rejoue') window.requestAnimationFrame(frame);
  }

  function replay(from) {
    t = clamp(from, 0, END);
    if (t >= END) t = 0;
    mode = 'rejoue';
    follow = true;
    tracking = true;
    lastFrame = window.performance && performance.now ? performance.now() : 0;
    render();
    window.requestAnimationFrame(frame);
  }

  function tick() {
    var now = liveTime();
    if (mode === 'attente' && now >= 0) mode = 'direct';
    if (mode !== 'direct' && mode !== 'attente') return;
    if (now >= END) { mode = 'fini'; t = END; }
    else t = Math.max(0, now);
    render();
  }

  function goLive() {
    var now = liveTime();
    follow = true;
    tracking = true;
    if (now < 0) { mode = 'attente'; t = 0; }
    else if (now < END) { mode = 'direct'; t = now; }
    else { mode = 'fini'; t = END; }
    render();
  }

  playBtn.addEventListener('click', function () {
    if (mode === 'rejoue') { mode = 'pause'; render(); }
    else if (mode === 'pause') replay(t);
    else replay(0);
  });

  endBtn.addEventListener('click', goLive);

  slider.addEventListener('input', function () {
    var live = liveTime();
    t = clamp(Number(slider.value), 0, END);
    // On ne devance pas le direct.
    if (live >= 0 && live < END) t = Math.min(t, live);
    mode = t >= END ? 'fini' : 'pause';
    follow = true;
    render();
  });

  // ----- Étapes : repères de la carte, liste, liens du fil -----
  function choose(id, onMap) {
    follow = false;
    select(id);
    if (onMap && stopAt[id] !== undefined) {
      var point = along(stopAt[id]);
      tracking = false;
      center(point[0] / box[2], point[1] / box[3], true);
    }
  }

  stops.forEach(function (stop) {
    stop.addEventListener('click', function () { choose(stop.getAttribute('data-stop'), false); });
  });

  tabs.forEach(function (tab) {
    tab.addEventListener('click', function () { choose(tab.getAttribute('data-tab'), true); });
  });

  // « Étape N sur la carte » : la carte revient à l'écran, le repère est choisi.
  all('[data-locate]').forEach(function (link) {
    link.addEventListener('click', function (event) {
      var id = link.getAttribute('data-locate');
      var stop = main.querySelector('.stop[data-stop="' + id + '"]');
      if (!stop || stop.hidden) return; // sans repère : le lien mène à la fiche
      event.preventDefault();
      choose(id, true);
      mapEl.scrollIntoView({ behavior: calm.matches ? 'auto' : 'smooth', block: 'start' });
      stop.focus({ preventScroll: true });
    });
  });

  // ----- Zoom : la carte double de taille et défile dans son cadre -----
  if (zoomBtn && centerBtn) {
    zoomBtn.addEventListener('click', function () {
      var zoomed = mapEl.classList.toggle('is-zoomed');
      var here = along(stateAt(t).s);
      zoomBtn.setAttribute('aria-pressed', zoomed ? 'true' : 'false');
      centerBtn.hidden = !zoomed;
      tracking = true;
      if (zoomed) center(here[0] / box[2], here[1] / box[3], false);
      else { viewport.scrollLeft = 0; viewport.scrollTop = 0; }
    });

    centerBtn.addEventListener('click', function () {
      var here = along(stateAt(t).s);
      tracking = true;
      center(here[0] / box[2], here[1] / box[3], true);
    });

    // Dès qu'on déplace la carte soi-même, elle cesse de suivre l'équipe.
    ['wheel', 'touchstart', 'pointerdown'].forEach(function (type) {
      viewport.addEventListener(type, function () { tracking = false; }, { passive: true });
    });
  }

  // L'onde de l'équipe ne tourne que si la carte est à l'écran.
  if ('IntersectionObserver' in window) {
    new IntersectionObserver(function (found) {
      found.forEach(function (entry) { mapEl.classList.toggle('is-live', entry.isIntersecting); });
    }, { rootMargin: '10% 0px' }).observe(mapEl);
  } else {
    mapEl.classList.add('is-live');
  }

  // ----- Mise en route -----
  transport.hidden = false;
  if (tools) tools.hidden = false;
  if (tabsBox) tabsBox.hidden = false;
  slider.max = END;

  var wanted = null;
  try {
    wanted = new URLSearchParams(window.location.search).get('eva');
  } catch (error) {}

  if (wanted === 'direct') {
    // Aperçu : la sortie rejouée depuis le départ (sans démarrer toute seule
    // si l'on a demandé moins d'animations).
    t = 0;
    mode = 'pause';
    follow = true;
    if (calm.matches) render();
    else replay(0);
  } else if (/^\d{1,2}:\d{2}$/.test(wanted || '')) {
    // Aperçu : la page telle qu'elle était à cette heure-là.
    t = clamp(sinceStart(wanted), 0, END);
    mode = t >= END ? 'fini' : 'pause';
    follow = true;
    render();
  } else {
    goLive();
    // Sortie terminée : on ouvre d'office la fiche de l'étape la plus marquante.
    if (mode === 'fini' && plan.vedette) choose(plan.vedette, false);
  }

  liveTimer = window.setInterval(tick, 1000);
})();
