/* ==========================================================================
   MARCORP · Vrai ou faux (verification.html)
   Le visiteur répond à chaque affirmation, la carte affiche alors le verdict
   du CCA. Ce script tient le compteur, le score, les filtres par verdict, et
   les boutons « Tout révéler » et « Recommencer ». Les verdicts sont écrits
   dans la page (attribut data-verdict de chaque carte) : rien n'est ici.
   ========================================================================== */

(function () {
  'use strict';

  var root = document.querySelector('[data-fact]');
  if (!root) return;

  var LABEL = { vrai: 'Vrai', faux: 'Faux', ouvert: 'Pas établi' };

  var cards = Array.prototype.slice.call(root.querySelectorAll('[data-fact-card]'));
  var live = root.querySelector('[data-fact-live]');
  var doneEl = root.querySelector('[data-fact-done]');
  var rightEl = root.querySelector('[data-fact-right]');
  var plurals = Array.prototype.slice.call(root.querySelectorAll('[data-fact-plural]'));
  var endEl = root.querySelector('[data-fact-end]');
  var noteEl = root.querySelector('[data-fact-note]');
  var chips = Array.prototype.slice.call(root.querySelectorAll('[data-fact-filter]'));
  var allBtn = root.querySelector('[data-fact-all]');
  var resetBtn = root.querySelector('[data-fact-reset]');
  var filter = 'tout';

  function say(text) {
    if (live) live.textContent = text;
  }

  function buttons(card) {
    return Array.prototype.slice.call(card.querySelectorAll('[data-fact-answer]'));
  }

  // Ouvre une carte. « answer » vaut la réponse du visiteur, ou null si le
  // verdict est affiché sans réponse (« Tout révéler », filtre par verdict).
  function open(card, answer) {
    if (card.classList.contains('is-open')) return;
    var verdict = card.getAttribute('data-verdict');
    var you = card.querySelector('[data-fact-you]');
    card.classList.add('is-open');
    card.setAttribute('data-state', answer === null ? 'shown' : (answer === verdict ? 'right' : 'wrong'));
    buttons(card).forEach(function (button) {
      button.disabled = true;
      button.setAttribute('aria-pressed', String(button.getAttribute('data-fact-answer') === answer));
    });
    if (you) {
      you.textContent = answer === null ? '' :
        (answer === verdict ? 'Bonne réponse.' : 'Vous aviez répondu : ' + LABEL[answer] + '.');
    }
  }

  function close(card) {
    var you = card.querySelector('[data-fact-you]');
    card.classList.remove('is-open');
    card.removeAttribute('data-state');
    buttons(card).forEach(function (button) {
      button.disabled = false;
      button.removeAttribute('aria-pressed');
    });
    if (you) you.textContent = '';
  }

  function update() {
    var done = 0;
    var answered = 0;
    var right = 0;
    cards.forEach(function (card) {
      var state = card.getAttribute('data-state');
      if (state) done += 1;
      if (state === 'right' || state === 'wrong') answered += 1;
      if (state === 'right') right += 1;
    });
    if (doneEl) doneEl.textContent = String(done);
    if (rightEl) rightEl.textContent = String(right);
    plurals.forEach(function (el) { el.textContent = right > 1 ? 's' : ''; });
    if (allBtn) allBtn.disabled = done === cards.length;
    if (endEl) {
      if (done === cards.length) {
        endEl.textContent = answered === 0 ?
          'Les sept verdicts sont affichés. Chacun cite sa source : la date et l\'heure de la transmission.' :
          'Vous avez répondu à ' + answered + ' affirmation' + (answered > 1 ? 's' : '') + ' sur ' + cards.length +
          ', avec ' + right + ' bonne' + (right > 1 ? 's' : '') + ' réponse' + (right > 1 ? 's' : '') +
          '. Chaque verdict cite sa source : la date et l\'heure de la transmission.';
        endEl.hidden = false;
      } else {
        endEl.hidden = true;
      }
    }
  }

  function applyFilter() {
    var shown = 0;
    cards.forEach(function (card) {
      var match = filter === 'tout' || card.getAttribute('data-verdict') === filter;
      card.hidden = !match;
      if (match) {
        shown += 1;
        // Filtrer par verdict donne la réponse : autant l'afficher.
        if (filter !== 'tout') open(card, null);
      }
    });
    chips.forEach(function (chip) {
      chip.setAttribute('aria-pressed', String(chip.getAttribute('data-fact-filter') === filter));
    });
    if (noteEl) noteEl.hidden = filter === 'tout';
    update();
    return shown;
  }

  root.addEventListener('click', function (event) {
    var target = event.target;
    if (!target || !target.closest) return;

    var answerBtn = target.closest('[data-fact-answer]');
    if (answerBtn && !answerBtn.disabled) {
      var card = answerBtn.closest('[data-fact-card]');
      var answer = answerBtn.getAttribute('data-fact-answer');
      var verdict = card.getAttribute('data-verdict');
      open(card, answer);
      update();
      say((answer === verdict ? 'Bonne réponse. ' : 'Ce n\'est pas le verdict du CCA. ') +
        'Verdict du CCA : ' + LABEL[verdict] + '.');
      return;
    }

    var chip = target.closest('[data-fact-filter]');
    if (chip) {
      filter = chip.getAttribute('data-fact-filter');
      var shown = applyFilter();
      say(shown + ' affirmation' + (shown > 1 ? 's' : '') + ' affichée' + (shown > 1 ? 's' : '') + '.');
      return;
    }

    if (target.closest('[data-fact-all]')) {
      cards.forEach(function (item) { open(item, null); });
      update();
      say('Les sept verdicts sont affichés.');
      return;
    }

    if (target.closest('[data-fact-reset]')) {
      filter = 'tout';
      cards.forEach(close);
      applyFilter();
      say('Réponses effacées. Les sept affirmations sont de nouveau à vérifier.');
      if (resetBtn && cards[0]) {
        var first = cards[0].querySelector('[data-fact-answer]');
        if (first) first.focus();
      }
    }
  });

  update();
})();
