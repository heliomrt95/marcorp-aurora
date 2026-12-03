// MARCORP · Mission AURORA
// Menu mobile, journal de bord (compteurs + filtres) et apparition des blocs
// au défilement. Aucune dépendance.

(function () {
  'use strict';

  // ----- Menu mobile -----
  var toggle = document.querySelector('.nav-toggle');
  var nav = document.getElementById('nav');

  function closeNav() {
    nav.classList.remove('is-open');
    toggle.setAttribute('aria-expanded', 'false');
  }

  if (toggle && nav) {
    toggle.addEventListener('click', function () {
      var open = nav.classList.toggle('is-open');
      toggle.setAttribute('aria-expanded', open ? 'true' : 'false');
    });

    nav.addEventListener('click', function (event) {
      if (event.target.closest('a')) closeNav();
    });

    document.addEventListener('keydown', function (event) {
      if (event.key === 'Escape' && nav.classList.contains('is-open')) {
        closeNav();
        toggle.focus();
      }
    });
  }

  // ----- Journal de bord : compteurs et filtres -----
  // Les compteurs sont recalculés à partir des fiches (data-status),
  // pour rester justes quand on ajoute ou qu'on clôt un incident.
  var incidents = Array.prototype.slice.call(document.querySelectorAll('.incident'));
  var filters = Array.prototype.slice.call(document.querySelectorAll('.filters__btn'));
  var empty = document.querySelector('.journal__empty');

  Array.prototype.forEach.call(document.querySelectorAll('[data-count]'), function (el) {
    var status = el.getAttribute('data-count');
    el.textContent = incidents.filter(function (incident) {
      return incident.getAttribute('data-status') === status;
    }).length;
  });

  filters.forEach(function (button) {
    button.addEventListener('click', function () {
      var wanted = button.getAttribute('data-filter');
      var shown = 0;

      filters.forEach(function (other) {
        other.setAttribute('aria-pressed', other === button ? 'true' : 'false');
      });

      incidents.forEach(function (incident) {
        var match = wanted === 'tous' || incident.getAttribute('data-status') === wanted;
        incident.hidden = !match;
        if (match) {
          shown += 1;
          incident.classList.add('is-visible'); // une fiche filtrée n'attend pas le défilement
        }
      });

      if (empty) empty.hidden = shown > 0;
    });
  });

  // ----- Apparition au défilement -----
  var items = document.querySelectorAll('.reveal');

  if (!('IntersectionObserver' in window)) {
    items.forEach(function (el) { el.classList.add('is-visible'); });
    return;
  }

  var observer = new IntersectionObserver(function (entries) {
    entries.forEach(function (entry) {
      if (!entry.isIntersecting) return;
      var el = entry.target;
      // Léger décalage entre les blocs d'une même rangée.
      var index = Array.prototype.indexOf.call(el.parentNode.children, el);
      el.style.transitionDelay = (index % 3) * 80 + 'ms';
      el.classList.add('is-visible');
      observer.unobserve(el);
    });
  }, { rootMargin: '0px 0px -8% 0px', threshold: 0.1 });

  items.forEach(function (el) { observer.observe(el); });
})();
