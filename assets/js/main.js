// MARCORP · Mission AURORA
// Menu mobile, journal de bord (compteurs + filtres), visionneuse de la galerie
// et apparition des blocs au défilement. Aucune dépendance.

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

  // ----- Galerie : visionneuse -----
  // Sans JavaScript (ou sans <dialog>), chaque vignette reste un lien
  // vers la grande image. Les grandes images ne sont chargées qu'à l'ouverture.
  var shots = Array.prototype.slice.call(document.querySelectorAll('.shot__link'));
  var box = document.querySelector('.lightbox');

  if (shots.length && box && typeof box.showModal === 'function') {
    var boxImg = box.querySelector('.lightbox__img');
    var boxCaption = box.querySelector('.lightbox__caption');
    var boxCount = box.querySelector('.lightbox__count');
    var current = 0;
    var opener = null;
    var touchX = null;

    var showShot = function (index) {
      current = (index + shots.length) % shots.length;
      var link = shots[current];
      var thumb = link.querySelector('img');
      var caption = link.parentNode.querySelector('figcaption');

      // La vignette (déjà chargée) sert de fond en attendant la grande image.
      boxImg.style.backgroundImage = 'url("' + (thumb.currentSrc || thumb.src) + '")';
      boxImg.width = Number(link.getAttribute('data-w'));
      boxImg.height = Number(link.getAttribute('data-h'));
      boxImg.alt = thumb.alt;
      boxImg.src = link.href;

      boxCaption.innerHTML = caption ? caption.innerHTML : '';
      boxCount.textContent = (current + 1) + ' / ' + shots.length;

      // Précharge la suivante pour que la navigation soit immédiate.
      new Image().src = shots[(current + 1) % shots.length].href;
    };

    shots.forEach(function (link, index) {
      link.addEventListener('click', function (event) {
        if (event.metaKey || event.ctrlKey || event.shiftKey) return; // nouvel onglet : on laisse faire
        event.preventDefault();
        opener = link;
        showShot(index);
        box.showModal();
      });
    });

    box.querySelector('.lightbox__nav--prev').addEventListener('click', function () { showShot(current - 1); });
    box.querySelector('.lightbox__nav--next').addEventListener('click', function () { showShot(current + 1); });
    box.querySelector('.lightbox__close').addEventListener('click', function () { box.close(); });

    // Un clic à côté de l'image ferme la visionneuse.
    box.addEventListener('click', function (event) {
      if (event.target === box || event.target.classList.contains('lightbox__stage')) box.close();
    });

    box.addEventListener('keydown', function (event) {
      if (event.key === 'ArrowLeft') showShot(current - 1);
      if (event.key === 'ArrowRight') showShot(current + 1);
    });

    // Balayage horizontal sur écran tactile.
    box.addEventListener('touchstart', function (event) {
      touchX = event.changedTouches[0].clientX;
    }, { passive: true });

    box.addEventListener('touchend', function (event) {
      if (touchX === null) return;
      var delta = event.changedTouches[0].clientX - touchX;
      touchX = null;
      if (Math.abs(delta) > 48) showShot(current + (delta < 0 ? 1 : -1));
    }, { passive: true });

    box.addEventListener('close', function () {
      boxImg.removeAttribute('src');
      if (opener) opener.focus();
    });
  }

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
