// MARCORP · La découverte du secteur 7 (decouverte.html)
// La lumière de la page respire au rythme mesuré sur place (4,7 secondes
// depuis le 04/12 à 10:31, 47 secondes auparavant) :
// ce script cale ce cycle sur l'horloge, écrit le temps restant avant le
// prochain maximum, fait onduler les courbes de niveau du héro et copie la
// phrase destinée aux médias.
// Sans ce script, la page reste complète : seuls le compte à rebours et le
// bouton de copie disparaissent.
// Aucune dépendance.

(function () {
  'use strict';

  var page = document.querySelector('.find');
  if (!page) return;

  // Secondes entre deux maximums de lumière : la dernière valeur mesurée.
  // Si elle change, changer aussi les durées « 4.7s » de decouverte.css.
  var PERIOD = 4.7;
  var PERIOD_TEXT = String(PERIOD).replace('.', ',');
  // Le cycle de la page part de l'heure de cette mesure. C'est un repère
  // arbitraire : la page suit le rythme mesuré, elle n'est pas synchronisée
  // avec la structure (les légendes le disent).
  var EPOCH = Date.parse('2026-12-04T10:31:00+01:00');
  var calm = window.matchMedia ? window.matchMedia('(prefers-reduced-motion: reduce)') : { matches: false };

  // Nombre de cycles écoulés depuis le repère (la partie décimale est la phase).
  function cycles(now) {
    return (now - EPOCH) / 1000 / PERIOD;
  }

  // Secondes écoulées depuis le dernier minimum, de 0 à la période.
  function elapsed(now) {
    var turns = cycles(now);
    return (turns - Math.floor(turns)) * PERIOD;
  }

  // ----- La lumière : les animations de decouverte.css, calées sur l'horloge -----
  // Un délai négatif fait démarrer chaque animation là où en est le cycle.
  function sync() {
    page.classList.remove('is-cycling');
    void page.offsetWidth; // les animations repartent du nouveau délai
    page.style.setProperty('--find-delay', (-elapsed(Date.now())).toFixed(2) + 's');
    page.classList.add('is-cycling');
  }

  sync();
  // Au retour sur l'onglet (ou après une mise en veille), on recale.
  document.addEventListener('visibilitychange', function () {
    if (!document.hidden) sync();
  });
  window.addEventListener('pageshow', function (event) {
    if (event.persisted) sync();
  });

  // ----- Le compte à rebours : prochain maximum, phase, cycles vus -----
  var arrival = Date.now();
  var fields = {
    next: page.querySelectorAll('[data-find="next"]'),
    countdown: page.querySelectorAll('[data-find="countdown"]'),
    phase: page.querySelectorAll('[data-find="phase"]'),
    count: page.querySelectorAll('[data-find="count"]')
  };
  var shown = {};

  // Deux signes au moins : en Roboto Mono, la phrase garde ainsi sa largeur.
  function pad(value) {
    return (value < 10 ? ' ' : '') + value;
  }

  function write(name, text) {
    if (shown[name] === text) return;
    shown[name] = text;
    Array.prototype.forEach.call(fields[name], function (el) { el.textContent = text; });
  }

  function tick() {
    var now = Date.now();
    var seconds = elapsed(now);
    // Le maximum tombe au milieu du cycle.
    var wait = (PERIOD / 2 - seconds + PERIOD) % PERIOD;
    var atPeak = wait > PERIOD - Math.min(1.5, PERIOD / 4); // il vient de passer : on le dit, un instant
    var left = Math.ceil(wait);
    var seen = Math.floor(cycles(now) - 0.5) - Math.floor(cycles(arrival) - 0.5);

    write('next', atPeak ? 'Maximum de lumière' : 'Prochain maximum dans ' + pad(left) + ' s');
    write('countdown', atPeak ? 'Maintenant' : 'Dans ' + pad(left) + ' s');
    write('phase', seconds.toFixed(1).replace('.', ',') + ' s sur ' + PERIOD_TEXT);
    write('count', String(seen));
  }

  tick();
  setInterval(tick, 250);

  // ----- Les courbes de niveau du héro ondulent -----
  // Chaque ellipse du dessin devient une courbe fermée, recalculée à chaque
  // image : son rayon et sa hauteur varient le long du tour, et cette houle
  // tourne en 3,2 secondes environ. Hors de l'écran, tout s'arrête ; si l'on a
  // demandé moins d'animations, les courbes sont dessinées une fois, immobiles.
  var group = page.querySelector('[data-find="rings"]');
  var hero = page.querySelector('.find__hero');

  if (group && hero) {
    var SVG = 'http://www.w3.org/2000/svg';
    var POINTS = 60;
    var SPEED = 2 * Math.PI / 3.2;
    var cx = parseFloat(group.getAttribute('data-cx'));
    var cy = parseFloat(group.getAttribute('data-cy'));
    var onScreen = true;
    var frame = 0;
    var origin = 0;

    var rings = Array.prototype.map.call(group.querySelectorAll('ellipse'), function (ellipse, index) {
      var path = document.createElementNS(SVG, 'path');
      path.setAttribute('stroke-opacity', ellipse.getAttribute('stroke-opacity'));
      group.replaceChild(path, ellipse);
      return {
        path: path,
        rx: parseFloat(ellipse.getAttribute('rx')),
        ry: parseFloat(ellipse.getAttribute('ry')),
        seed: index * 1.7,
        lift: 5 + index * 2.2 // hauteur de la houle, en unités du dessin
      };
    });

    var point = function (ring, k, time) {
      var angle = (k / POINTS) * 2 * Math.PI;
      var swell = 0.06 * (0.6 * Math.sin(3 * angle + SPEED * time + ring.seed) +
        0.4 * Math.sin(5 * angle - 1.3 * SPEED * time + 2 * ring.seed));
      var wave = ring.lift * Math.sin(4 * angle - SPEED * time + ring.seed);
      return [
        cx + ring.rx * (1 + swell) * Math.cos(angle),
        cy + ring.ry * (1 + swell) * Math.sin(angle) + wave
      ];
    };

    // Une courbe lisse : chaque point sert de poignée entre deux milieux.
    var draw = function (time) {
      rings.forEach(function (ring) {
        var previous = point(ring, POINTS - 1, time);
        var current = point(ring, 0, time);
        var d = 'M' + ((previous[0] + current[0]) / 2).toFixed(1) + ' ' + ((previous[1] + current[1]) / 2).toFixed(1);
        for (var k = 0; k < POINTS; k += 1) {
          var next = point(ring, (k + 1) % POINTS, time);
          d += 'Q' + current[0].toFixed(1) + ' ' + current[1].toFixed(1) + ' ' +
            ((current[0] + next[0]) / 2).toFixed(1) + ' ' + ((current[1] + next[1]) / 2).toFixed(1);
          current = next;
        }
        ring.path.setAttribute('d', d + 'Z');
      });
    };

    var loop = function (now) {
      if (!origin) origin = now;
      draw((now - origin) / 1000);
      frame = requestAnimationFrame(loop);
    };

    var update = function () {
      cancelAnimationFrame(frame);
      frame = 0;
      if (calm.matches) draw(0);
      else if (onScreen) frame = requestAnimationFrame(loop);
    };

    draw(0);

    if ('IntersectionObserver' in window) {
      new IntersectionObserver(function (entries) {
        onScreen = entries[entries.length - 1].isIntersecting;
        update();
      }).observe(hero);
    } else {
      update();
    }

    if (calm.addEventListener) calm.addEventListener('change', update);
  }

  // ----- Pour les médias : copier la phrase de synthèse -----
  var copy = page.querySelector('[data-find="copy"]');
  var summary = page.querySelector('[data-find="summary"]');
  var done = page.querySelector('[data-find="copied"]');

  if (copy && summary) {
    if (!navigator.clipboard || !navigator.clipboard.writeText) {
      copy.hidden = true;
    } else {
      var doneTimer = 0;
      var say = function (text) {
        if (!done) return;
        done.textContent = text;
        clearTimeout(doneTimer);
        doneTimer = setTimeout(function () { done.textContent = ''; }, 4000);
      };

      copy.addEventListener('click', function () {
        navigator.clipboard.writeText(summary.textContent.replace(/\s+/g, ' ').trim()).then(function () {
          say('Phrase copiée.');
        }, function () {
          say('Copie impossible : sélectionnez le texte.');
        });
      });
    }
  }
})();
