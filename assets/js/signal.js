/* ==========================================================================
   MARCORP · Le signal du secteur 7 (signal.html)
   1. Le visualiseur : la pulsation, calée sur l'horloge, et ses relevés.
   2. Le décodeur : cinq étapes, des barres qui se transforment.
   Aucune dépendance. Sans ce script, la page reste lisible.
   ========================================================================== */

(function () {
  'use strict';

  var NBSP = ' ';
  var reduced = window.matchMedia && window.matchMedia('(prefers-reduced-motion: reduce)').matches;

  // Les instants de référence, à l'heure du CCA (UTC+1).
  var DISCOVERY = Date.parse('2026-12-03T22:01:00+01:00'); // l'EVA atteint la structure
  var MEASURE = Date.parse('2026-12-04T00:01:00+01:00'); // cycle de 47 s mesuré
  var SHIFT = Date.parse('2026-12-04T10:31:00+01:00'); // cycle passé à 4,7 s

  function fr(value, digits) {
    return value.toFixed(digits).replace('.', ',');
  }

  function group(n) {
    return String(n).replace(/\B(?=(\d{3})+(?!\d))/g, NBSP);
  }

  /* ---------- 1. Le visualiseur ---------- */

  (function () {
    var root = document.querySelector('[data-viz]');
    if (!root) return;

    var MODES = {
      ref: {
        period: 47, epoch: MEASURE, source: 'Relevé du 04/12 à 00:01',
        field: 'Faible', fieldNote: 'Mesurable, relevé du 04/12 à 00:01'
      },
      now: {
        period: 4.7, epoch: SHIFT, source: 'Depuis le 04/12 à 10:31',
        field: '×' + NBSP + '10', fieldNote: 'Par rapport au relevé du 04/12 à 00:01'
      }
    };

    var canvas = root.querySelector('[data-viz-canvas]');
    var context = canvas.getContext('2d');
    var orb = root.querySelector('.orb');
    var tip = root.querySelector('[data-viz-tip]');
    var playButton = root.querySelector('[data-viz-play]');

    var mode = MODES.ref;
    var speed = 1;
    var paused = reduced; // mouvement réduit : la lecture se lance à la demande
    var virtual = Date.now(); // l'instant affiché ; à ×1, c'est l'horloge
    var last = performance.now();
    var hover = null; // position du pointeur sur le tracé, de 0 à 1
    var lastText = 0;

    function get(name) { return root.querySelector('[data-viz-' + name + ']'); }
    function write(name, text) {
      var el = get(name);
      if (el && el.textContent !== text) el.textContent = text;
    }

    // L'intensité relative à un point du cycle (0 à 1) : nulle au début,
    // maximale à mi-parcours. Une forme schématique, pas une mesure.
    function level(phase) {
      var s = Math.sin(Math.PI * phase);
      return s * s;
    }

    function turns() { return (virtual - mode.epoch) / 1000 / mode.period; }

    function seconds(value) {
      return fr(value, mode.period < 10 ? 1 : 0) + NBSP + 's';
    }

    // Les pulsations depuis la découverte : toujours d'après l'horloge réelle.
    function pulses(now) {
      var before = Math.floor((Math.min(now, SHIFT) - DISCOVERY) / 47000);
      var after = now > SHIFT ? Math.floor((now - SHIFT) / 4700) : 0;
      return Math.max(0, before + after);
    }

    function fixed() {
      write('period', fr(mode.period, mode.period < 10 ? 1 : 0) + NBSP + 's');
      write('source', mode.source);
      write('freq', fr(1 / mode.period, mode.period < 10 ? 3 : 4) + NBSP + 'Hz');
      write('rate', fr(60 / mode.period, mode.period < 10 ? 1 : 2));
      write('field', mode.field);
      write('field-note', mode.fieldNote);
      write('t1', seconds(mode.period));
      write('t2', seconds(mode.period * 2));
    }

    function size() {
      var ratio = Math.min(window.devicePixelRatio || 1, 2);
      var box = canvas.getBoundingClientRect();
      canvas.width = Math.max(1, Math.round(box.width * ratio));
      canvas.height = Math.max(1, Math.round(box.height * ratio));
    }

    function draw() {
      var w = canvas.width;
      var h = canvas.height;
      var unit = w / 640; // épaisseurs proportionnelles à la largeur
      var pad = h * 0.14;
      var base = h - pad;
      var top = pad;
      var cursor = ((turns() % 2) + 2) % 2 / 2; // position sur les deux cycles, de 0 à 1
      var x, i, y;

      function yAt(position) { return base - level((position * 2) % 1) * (base - top); }

      context.clearRect(0, 0, w, h);

      // Repères : la ligne de base et la limite entre les deux cycles.
      context.lineWidth = Math.max(1, 1.5 * unit);
      context.strokeStyle = 'rgba(255, 253, 172, 0.28)';
      context.setLineDash([6 * unit, 8 * unit]);
      context.beginPath();
      context.moveTo(0, base); context.lineTo(w, base);
      context.moveTo(w / 2, top * 0.5); context.lineTo(w / 2, base);
      context.stroke();
      context.setLineDash([]);

      // La courbe entière, en violet.
      context.lineJoin = 'round';
      context.lineCap = 'round';
      context.lineWidth = Math.max(2, 3.5 * unit);
      context.strokeStyle = 'rgba(191, 3, 254, 0.75)';
      context.beginPath();
      for (i = 0; i <= 200; i++) {
        x = i / 200;
        if (i === 0) context.moveTo(x * w, yAt(x)); else context.lineTo(x * w, yAt(x));
      }
      context.stroke();

      // La partie déjà parcourue, en jaune, avec son aire.
      var steps = Math.max(2, Math.round(cursor * 200));
      context.beginPath();
      context.moveTo(0, base);
      for (i = 0; i <= steps; i++) {
        x = cursor * i / steps;
        context.lineTo(x * w, yAt(x));
      }
      context.lineTo(cursor * w, base);
      context.closePath();
      context.fillStyle = 'rgba(253, 246, 6, 0.14)';
      context.fill();

      context.strokeStyle = '#FDF606';
      context.lineWidth = Math.max(2.5, 4.5 * unit);
      context.beginPath();
      for (i = 0; i <= steps; i++) {
        x = cursor * i / steps;
        if (i === 0) context.moveTo(x * w, yAt(x)); else context.lineTo(x * w, yAt(x));
      }
      context.stroke();

      // Le curseur : un point qui grossit avec l'intensité.
      y = yAt(cursor);
      var now = level((cursor * 2) % 1);
      context.fillStyle = 'rgba(253, 246, 6, 0.25)';
      context.beginPath();
      context.arc(cursor * w, y, (9 + now * 14) * unit, 0, Math.PI * 2);
      context.fill();
      context.fillStyle = '#FDF606';
      context.beginPath();
      context.arc(cursor * w, y, Math.max(4, 6 * unit), 0, Math.PI * 2);
      context.fill();

      // Le survol : un repère vertical et un point sur la courbe.
      if (hover !== null) {
        context.strokeStyle = 'rgba(255, 255, 255, 0.8)';
        context.lineWidth = Math.max(1, 1.5 * unit);
        context.beginPath();
        context.moveTo(hover * w, top * 0.5); context.lineTo(hover * w, base);
        context.stroke();
        context.fillStyle = '#fff';
        context.beginPath();
        context.arc(hover * w, yAt(hover), Math.max(3, 5 * unit), 0, Math.PI * 2);
        context.fill();
      }
    }

    function texts() {
      var phase = ((turns() % 1) + 1) % 1;
      var value = level(phase);
      var toPeak = ((0.5 - phase + 1) % 1) * mode.period;
      write('level', Math.round(value * 100) + NBSP + '%');
      write('phase', seconds(phase * mode.period) + ' sur ' + fr(mode.period, mode.period < 10 ? 1 : 0));
      write('next', seconds(toPeak));
      write('count', group(pulses(Date.now())));
      var meter = get('meter');
      if (meter) meter.style.transform = 'scaleX(' + value.toFixed(3) + ')';
    }

    function frame(time) {
      var delta = Math.min(time - last, 120);
      last = time;
      if (!paused) {
        virtual = speed === 1 ? Date.now() : virtual + delta * speed;
      }
      var phase = ((turns() % 1) + 1) % 1;
      orb.style.setProperty('--lv', level(phase).toFixed(3));
      draw();
      if (time - lastText > 200) { lastText = time; texts(); }
      requestAnimationFrame(frame);
    }

    function press(buttons, active) {
      Array.prototype.forEach.call(buttons, function (button) {
        var on = button === active;
        button.classList.toggle('is-on', on);
        button.setAttribute('aria-pressed', on ? 'true' : 'false');
      });
    }

    function setPaused(state) {
      paused = state;
      playButton.textContent = paused ? 'Lecture' : 'Pause';
      playButton.setAttribute('aria-pressed', paused ? 'true' : 'false');
      playButton.classList.toggle('is-on', paused);
    }

    var modeButtons = root.querySelectorAll('[data-viz-mode]');
    Array.prototype.forEach.call(modeButtons, function (button) {
      button.addEventListener('click', function () {
        mode = MODES[button.getAttribute('data-viz-mode')];
        press(modeButtons, button);
        fixed();
        texts();
        point(null);
      });
    });

    var speedButtons = root.querySelectorAll('[data-viz-speed]');
    Array.prototype.forEach.call(speedButtons, function (button) {
      button.addEventListener('click', function () {
        speed = Number(button.getAttribute('data-viz-speed'));
        press(speedButtons, button);
      });
    });

    playButton.addEventListener('click', function () { setPaused(!paused); });

    root.querySelector('[data-viz-sync]').addEventListener('click', function () {
      virtual = Date.now();
      speed = 1;
      press(speedButtons, speedButtons[0]);
      setPaused(false);
    });

    // Le survol : lire l'intensité à un instant du cycle.
    function point(event) {
      if (!event) {
        hover = null;
        tip.hidden = true;
        return;
      }
      var box = canvas.getBoundingClientRect();
      hover = Math.min(1, Math.max(0, (event.clientX - box.left) / box.width));
      var inCycle = (hover * 2) % 1;
      tip.textContent = 'À ' + seconds(inCycle * mode.period) + ' du cycle : ' + Math.round(level(inCycle) * 100) + NBSP + '%';
      tip.hidden = false;
    }

    canvas.addEventListener('pointermove', point);
    canvas.addEventListener('pointerdown', point);
    canvas.addEventListener('pointerleave', function () { point(null); });

    window.addEventListener('resize', size);
    size();
    fixed();
    setPaused(paused);
    texts();
    requestAnimationFrame(frame);
  })();

  /* ---------- 2. Le décodeur ---------- */

  (function () {
    var root = document.querySelector('[data-dec]');
    if (!root) return;

    var box = root.querySelector('.dec');
    var bars = root.querySelector('[data-dec-bars]');
    var panels = root.querySelectorAll('[data-dec-panel]');
    var steps = root.querySelectorAll('[data-dec-go]');
    var prev = root.querySelector('[data-dec-prev]');
    var next = root.querySelector('[data-dec-next]');
    var reset = root.querySelector('[data-dec-reset]');
    var status = root.querySelector('[data-dec-status]');
    var LAST = panels.length - 1;
    var STRONG = [2, 3, 5, 7]; // les places des impulsions fortes dans le motif
    // Le « bruit » de réception : des écarts fixes, pour que la page soit la même à chaque visite.
    var NOISE = [0.06, -0.09, 0.04, 0.1, -0.05, 0.08, -0.1, 0.03, -0.07, 0.09,
      -0.08, 0.05, -0.03, 0.07, 0.1, -0.06, 0.02, -0.1, 0.08, -0.04,
      0.09, 0.03, -0.08, -0.02, 0.06, 0.1, -0.05, 0.07, -0.09, 0.04];
    var step = 0;
    var reached = 0;
    var all = [];

    // Trois motifs de dix impulsions.
    for (var b = 0; b < 3; b++) {
      var block = document.createElement('div');
      block.className = 'dec__block';
      for (var rank = 1; rank <= 10; rank++) {
        var strong = STRONG.indexOf(rank) !== -1;
        var clean = strong ? 0.92 : 0.36;
        var bar = document.createElement('i');
        bar.className = 'dec__bar' + (strong ? ' is-strong' : '');
        bar.setAttribute('data-rank', rank);
        bar.style.setProperty('--clean', clean);
        bar.style.setProperty('--raw', Math.min(1, Math.max(0.12, (strong ? 0.82 : 0.44) + NOISE[all.length] * 1.6)).toFixed(3));
        block.appendChild(bar);
        all.push(bar);
      }
      bars.appendChild(block);
    }

    function show(target, announce) {
      step = Math.min(LAST, Math.max(0, target));
      reached = Math.max(reached, step);
      box.setAttribute('data-step', step);
      Array.prototype.forEach.call(panels, function (panel, index) { panel.hidden = index !== step; });
      Array.prototype.forEach.call(steps, function (button, index) {
        button.disabled = index > reached;
        if (index === step) button.setAttribute('aria-current', 'step'); else button.removeAttribute('aria-current');
      });
      prev.disabled = step === 0;
      next.hidden = step === LAST;
      reset.hidden = step !== LAST;
      if (announce) {
        status.textContent = 'Étape ' + (step + 1) + ' sur ' + (LAST + 1) + '.';
      }
    }

    Array.prototype.forEach.call(steps, function (button) {
      button.addEventListener('click', function () { show(Number(button.getAttribute('data-dec-go')), true); });
    });
    prev.addEventListener('click', function () { show(step - 1, true); });
    next.addEventListener('click', function () {
      show(step + 1, true);
      if (step === LAST) reset.focus();
    });
    reset.addEventListener('click', function () {
      reached = 0;
      show(0, true);
      next.focus();
    });

    // L'impulsion en cours, au rythme réel : une toutes les 4,7 s depuis 10:31.
    if (!reduced) {
      var current = -1;
      setInterval(function () {
        var index = ((Math.floor((Date.now() - SHIFT) / 4700) % 30) + 30) % 30;
        if (index === current) return;
        if (all[current]) all[current].classList.remove('is-live');
        current = index;
        all[current].classList.add('is-live');
      }, 250);
    }

    show(0, false);
  })();
})();
