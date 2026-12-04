/* Centre de crise : deux aides, et rien d'autre.
   - copier le texte du démenti ;
   - l'imprimer (toutes les réponses sont dépliées le temps de l'impression).
   La page se lit en entier sans ce script. */
(function () {
  'use strict';

  var statement = document.querySelector('[data-crisis="statement"]');
  var copy = document.querySelector('[data-crisis="copy"]');
  var status = document.querySelector('[data-crisis="copied"]');
  var print = document.querySelector('[data-crisis="print"]');

  if (copy && statement) {
    if (!navigator.clipboard || !navigator.clipboard.writeText) {
      copy.hidden = true;
    } else {
      copy.addEventListener('click', function () {
        var text = statement.innerText.replace(/\n{3,}/g, '\n\n').trim();
        navigator.clipboard.writeText(text).then(function () {
          status.textContent = 'Texte copié.';
        }, function () {
          status.textContent = 'Copie impossible : sélectionnez le texte.';
        });
      });
    }
  }

  if (print) {
    print.addEventListener('click', function () {
      window.print();
    });
  }

  // À l'impression, les réponses repliées s'ouvrent, puis reprennent leur état.
  var closed = [];
  window.addEventListener('beforeprint', function () {
    closed = Array.prototype.slice.call(document.querySelectorAll('details:not([open])'));
    closed.forEach(function (item) { item.open = true; });
  });
  window.addEventListener('afterprint', function () {
    closed.forEach(function (item) { item.open = false; });
    closed = [];
  });
})();
