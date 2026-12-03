// MARCORP · Mission AURORA
// Menu mobile, impulsions des éléments cliquables, journal de bord
// (compteurs + filtres), visionneuse de la galerie, dernière alerte (aperçu
// de la version publique), mode dégradé (tempête solaire), cartes qui
// ondulent, apparition des blocs au défilement et mise en veille des ondes
// hors écran.
// Aucune dépendance.

(function () {
  'use strict';

  // ----- Impulsion : chaque élément cliquable émet une onde -----
  // Un anneau discret au survol, deux anneaux francs au clic (souris, doigt
  // ou clavier).
  var INTERACTIVE = 'a[href], button';
  var calm = window.matchMedia ? window.matchMedia('(prefers-reduced-motion: reduce)') : { matches: false };

  function interactive(event) {
    var target = event.target;
    if (!target || !target.closest) return null;
    var el = target.closest(INTERACTIVE);
    return el && !el.classList.contains('skip-link') ? el : null;
  }

  function impulse(el, soft) {
    if (calm.matches) return;

    // Une image de la galerie : l'onde part de toute l'île, pas de la vignette.
    var host = el.classList.contains('shot__link') ? el.closest('.shot') : el;
    var style = window.getComputedStyle(host);
    if (soft && host.querySelector(':scope > .impulse')) return;
    if (style.position === 'static') host.classList.add('impulse-host');

    var ring = document.createElement('span');
    ring.className = 'impulse' + (soft ? ' impulse--soft' : '') +
      (parseFloat(style.borderTopLeftRadius) ? '' : ' impulse--pill');
    ring.setAttribute('aria-hidden', 'true');
    host.appendChild(ring);
    setTimeout(function () { ring.remove(); }, 1000);
  }

  document.addEventListener('pointerover', function (event) {
    if (event.pointerType !== 'mouse') return;
    var el = interactive(event);
    if (!el || (event.relatedTarget && el.contains(event.relatedTarget))) return;

    impulse(el, true);
  });

  // ----- Équipage : survolée, une île presse ses ondes -----
  // Aucune onde en plus : ce sont les isobathes de la carte (et les rides de
  // son monogramme) qui accélèrent le temps d'une vague, puis reprennent leur
  // rythme. Une seule fois par passage de la souris ; au doigt, à chaque appui.
  var SURGE = 1500; // durée de l'accélération, en millisecondes

  Array.prototype.forEach.call(document.querySelectorAll('.card'), function (card) {
    var surging = false;

    function surge() {
      if (surging || calm.matches || !card.getAnimations || !window.requestAnimationFrame) return;

      var waves = card.getAnimations({ subtree: true }).filter(function (animation) {
        return /^onde-/.test(animation.animationName || '');
      });
      var start = 0;
      if (!waves.length) return;
      surging = true;

      window.requestAnimationFrame(function step(now) {
        if (!start) start = now;
        var progress = Math.min(1, (now - start) / SURGE);
        // En cloche : la vitesse monte en douceur jusqu'à 2,6 fois, puis revient à 1.
        var rate = 1 + 1.6 * Math.pow(Math.sin(Math.PI * progress), 2);
        waves.forEach(function (wave) { wave.playbackRate = rate; });
        if (progress < 1) window.requestAnimationFrame(step);
        else surging = false;
      });
    }

    card.addEventListener('pointerenter', function (event) {
      if (event.pointerType === 'mouse') surge();
    });

    card.addEventListener('click', function (event) {
      if (event.pointerType !== 'mouse') surge();
    });
  });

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

  // Le clic : deux anneaux.
  document.addEventListener('click', function (event) {
    var el = interactive(event);
    if (el) impulse(el, false);
  });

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

  // ----- Dernière alerte : aperçu d'un niveau de diffusion -----
  // Le niveau affiché est celui écrit dans la page (data-clearance de la
  // section #alerte). ?alerte=public ou ?alerte=confidentiel dans l'adresse
  // permet de voir l'autre version sans modifier le fichier.
  var watch = document.getElementById('alerte');

  if (watch) {
    try {
      var clearance = new URLSearchParams(window.location.search).get('alerte');
      if (clearance === 'public' || clearance === 'confidentiel') watch.setAttribute('data-clearance', clearance);
    } catch (error) {}
  }

  // ----- Mode dégradé : tempête solaire, protocole COM-DEGRAD -----
  // La classe « is-degraded » de <html> fait tout l'habillage (styles.css) ;
  // le bouton du bandeau la pose ou la retire, et ce choix est retenu le temps
  // de la visite. Ici, on rythme la tempête : à intervalles irréguliers, une
  // rafale (« is-bursting ») brouille les titres, les cartes et quelques mots,
  // et fait chuter le signal affiché dans le bandeau.
  var root = document.documentElement;
  var storm = { on: false, start: 0, end: 0 }; // lu aussi par les cartes vivantes
  // Signes de remplacement : aucun ne change les coupures de ligne autour du mot
  // (ni parenthèse, ni crochet, ni barre oblique, ni ponctuation).
  var GLYPHS = '#%&$@*+=<>01\\_^~';
  var WORD = /[A-Za-zÀ-ÖØ-öø-ÿ]{4,}/g;
  var alertBar = document.querySelector('.alert');
  var comToggle = document.querySelector('.alert__toggle');
  var signalBars = document.querySelector('.alert__bars');
  var signalValue = document.querySelector('.alert__value');
  var corruptible = document.querySelectorAll('main p, main li, main figcaption');
  var monoFont = window.getComputedStyle(document.body).fontFamily;
  var corrupted = []; // les mots brouillés en ce moment : { span, text }
  var signal = 38;    // qualité de la liaison, en pour cent
  var stormTimer = 0;
  var signalTimer = 0;

  function clock() {
    return window.performance && performance.now ? performance.now() : Date.now();
  }

  function showSignal(value) {
    if (!signalBars || !signalValue) return;
    signalValue.textContent = Math.round(value) + ' %';
    signalBars.setAttribute('data-level', Math.ceil(value / 20));
  }

  // Entre deux rafales, le signal flotte entre 22 et 57 %.
  function driftSignal() {
    signal = Math.max(22, Math.min(57, signal + (Math.random() - 0.5) * 16));
    if (!root.classList.contains('is-bursting')) showSignal(signal);
  }

  function scramble(word) {
    var out = '';
    for (var i = 0; i < word.length; i += 1) {
      out += Math.random() < 0.45 ? GLYPHS.charAt(Math.floor(Math.random() * GLYPHS.length)) : word.charAt(i);
    }
    return out === word ? scramble(word) : out;
  }

  // Un morceau de texte qu'on peut brouiller : affiché, en Roboto Mono (signes
  // de même largeur), hors des liens, des boutons et de la galerie. Pas non
  // plus un texte posé à même une rangée flexible ou une grille : le <span>
  // qui isole le mot y deviendrait une case à part.
  function corruptibleText(node) {
    var parent = node.parentNode;
    var style;
    WORD.lastIndex = 0;
    if (!WORD.test(node.nodeValue) ||
      parent.closest('a, button, .shot, .corrupt, .visually-hidden, [aria-hidden="true"]') ||
      !parent.getClientRects().length) return false;
    style = window.getComputedStyle(parent);
    return style.fontFamily === monoFont && !/flex|grid/.test(style.display);
  }

  // Remplace quelques lettres de trois à six mots visibles à l'écran.
  function corruptWords() {
    var selection = window.getSelection ? window.getSelection() : null;
    if (selection && !selection.isCollapsed) return; // on ne touche pas à un texte sélectionné

    var height = window.innerHeight;
    var visible = Array.prototype.filter.call(corruptible, function (el) {
      var rect = el.getBoundingClientRect();
      return rect.width > 0 && rect.bottom > 0 && rect.top < height;
    });
    var wanted = 3 + Math.floor(Math.random() * 4);

    for (var tries = 0; tries < wanted * 3 && corrupted.length < wanted && visible.length; tries += 1) {
      var el = visible[Math.floor(Math.random() * visible.length)];
      var walker = document.createTreeWalker(el, NodeFilter.SHOW_TEXT);
      var nodes = [];
      var words = [];
      var node;
      var found;

      while ((node = walker.nextNode())) {
        if (corruptibleText(node)) nodes.push(node);
      }
      if (!nodes.length) continue;

      node = nodes[Math.floor(Math.random() * nodes.length)];
      WORD.lastIndex = 0;
      while ((found = WORD.exec(node.nodeValue))) words.push(found);
      found = words[Math.floor(Math.random() * words.length)];

      // Le mot est isolé dans un <span>, le reste du texte ne change pas.
      var word = node.splitText(found.index);
      word.splitText(found[0].length);
      var span = document.createElement('span');
      span.className = 'corrupt';
      span.textContent = scramble(found[0]);
      word.parentNode.replaceChild(span, word);
      corrupted.push({ span: span, text: found[0] });
    }
  }

  function rescramble() {
    corrupted.forEach(function (item) { item.span.textContent = scramble(item.text); });
  }

  function restoreWords() {
    corrupted.forEach(function (item) {
      var parent = item.span.parentNode;
      if (!parent) return;
      parent.replaceChild(document.createTextNode(item.text), item.span);
      parent.normalize();
    });
    corrupted = [];
  }

  function burst() {
    var length = 280 + Math.random() * 320; // durée de la rafale, en millisecondes
    var flicker = setInterval(rescramble, 90);

    storm.start = clock();
    storm.end = storm.start + length;
    root.style.setProperty('--burst', Math.round(length) + 'ms');
    root.style.setProperty('--tear-y', Math.round(8 + Math.random() * 80) + '%');
    root.classList.add('is-bursting');
    showSignal(3 + Math.random() * 11);
    corruptWords();

    setTimeout(function () {
      clearInterval(flicker);
      root.classList.remove('is-bursting');
      restoreWords();
      showSignal(signal);
    }, length);
  }

  function nextBurst(delay) {
    clearTimeout(stormTimer);
    stormTimer = setTimeout(function () {
      if (!storm.on) return;
      if (!document.hidden) burst();
      nextBurst(2600 + Math.random() * 4200);
    }, delay);
  }

  // on : mode dégradé ou affichage normal ; remember : retenir ce choix.
  function setStorm(on, remember) {
    root.classList.toggle('is-degraded', on);
    root.classList.remove('is-bursting');
    clearTimeout(stormTimer);
    clearInterval(signalTimer);
    restoreWords();
    showSignal(signal);

    // Si l'on a demandé moins d'animations : l'habillage reste, sans rafales.
    storm.on = on && !calm.matches;
    storm.end = 0;
    if (storm.on) {
      nextBurst(1200);
      signalTimer = setInterval(driftSignal, 1200);
    }

    if (!remember) return;
    try {
      sessionStorage.setItem('marcorp-com', on ? 'degrade' : 'normal');
      // L'adresse ne doit plus imposer l'inverse au prochain chargement.
      var url = new URL(window.location.href);
      if (url.searchParams.has('com')) {
        url.searchParams.delete('com');
        window.history.replaceState(null, '', url);
      }
    } catch (error) {}
  }

  setStorm(root.classList.contains('is-degraded'), false);

  if (comToggle) {
    comToggle.addEventListener('click', function () {
      setStorm(!root.classList.contains('is-degraded'), true);
    });
  }

  // La hauteur du bandeau s'ajoute à celle de l'en-tête (ancres, hauteur du héro).
  if (alertBar) {
    var sizeAlert = function () {
      root.style.setProperty('--alert-h', alertBar.offsetHeight + 'px');
    };
    sizeAlert();
    if ('ResizeObserver' in window) new ResizeObserver(sizeAlert).observe(alertBar);
    else window.addEventListener('resize', sizeAlert);
  }

  // ----- Cartes vivantes : les courbes de niveau ondulent -----
  // Chaque carte (fond du héro, vignettes de la galerie) est redessinée dans un
  // <canvas> WebGL : un nuanceur déplace chaque point de l'image selon trois
  // houles croisées, ce qui fait onduler tous ses traits. En mode dégradé, il
  // décroche aussi des bandes de l'image, dédouble ses couleurs et y sème du
  // grain. Sans WebGL, ou si l'on a demandé moins d'animations, l'image fixe
  // reste en place.
  var VERTEX = 'attribute vec2 a_pos; varying vec2 v_uv;' +
    'void main() { v_uv = a_pos * 0.5 + 0.5; gl_Position = vec4(a_pos, 0.0, 1.0); }';

  var FRAGMENT = [
    '#ifdef GL_FRAGMENT_PRECISION_HIGH',
    'precision highp float;',
    '#else',
    'precision mediump float;',
    '#endif',
    'uniform sampler2D u_map;',
    'uniform vec2 u_size;',   // taille affichée, en pixels CSS
    'uniform vec2 u_image;',  // taille de l'image
    'uniform vec2 u_anchor;', // point d'ancrage du cadrage (0 à 1)
    'uniform vec4 u_phase;',  // avancée de chaque houle, en radians
    'uniform float u_amp;',   // amplitude, en pixels CSS
    'uniform float u_wave;',  // échelle des longueurs d'onde
    'uniform vec3 u_storm;',  // mode dégradé (0 ou 1), force de la rafale (0 à 1), graine du moment
    'varying vec2 v_uv;',
    'float hash(vec2 p) { return fract(sin(dot(p, vec2(12.9898, 78.233))) * 43758.5453); }',
    'void main() {',
    // Une marge de l'amplitude, pour ne jamais lire hors de l'image.
    '  vec2 m = vec2(u_amp + 1.0) / u_size;',
    '  vec2 q = mix(m, 1.0 - m, v_uv);',
    '  vec2 p = q * u_size / u_wave;',
    '  float a = sin(dot(p, vec2(0.011, 0.019)) + u_phase.x);',
    '  float b = sin(dot(p, vec2(-0.021, 0.008)) + u_phase.y);',
    '  float c = sin(dot(p, vec2(0.007, -0.031)) + u_phase.z);',
    '  float d = sin(dot(p, vec2(0.043, 0.037)) + u_phase.w);',
    '  vec2 shift = vec2(a * 0.5 + c * 0.32 + d * 0.18, b * 0.5 + a * c * 0.32 - d * 0.18);',
    '  q += shift * u_amp / u_size;',
    // Même cadrage que « background-size: cover ».
    '  float rc = u_size.x / u_size.y;',
    '  float ri = u_image.x / u_image.y;',
    '  vec2 s = rc > ri ? vec2(1.0, ri / rc) : vec2(rc / ri, 1.0);',
    '  vec2 uv = q * s + (1.0 - s) * u_anchor;',
    '  if (u_storm.x < 0.5) { gl_FragColor = texture2D(u_map, uv); return; }',
    // Tempête : l'image est découpée en bandes horizontales, dont quelques-unes
    // (la moitié pendant une rafale) glissent de côté.
    '  float gust = u_storm.y;',
    '  float band = floor(v_uv.y * u_size.y / (10.0 + 50.0 * hash(vec2(u_storm.z, 0.5))));',
    '  float torn = step(0.97 - 0.5 * gust, hash(vec2(band, u_storm.z)));',
    '  float slip = torn * (hash(vec2(band + 9.0, u_storm.z)) - 0.5) * (16.0 + 120.0 * gust);',
    '  vec2 px = vec2(s.x / u_size.x, 0.0);', // un pixel CSS, à l'échelle de l'image
    '  uv += px * slip;',
    // Le rouge et le bleu sont lus un peu à côté, puis du grain.
    '  float split = 1.2 + 10.0 * gust;',
    '  vec3 color = vec3(texture2D(u_map, uv + px * split).r, texture2D(u_map, uv).g, texture2D(u_map, uv - px * split).b);',
    '  color += (hash(v_uv * u_size + u_storm.z) - 0.5) * (0.06 + 0.14 * gust);',
    '  gl_FragColor = vec4(color, 1.0);',
    '}'
  ].join('\n');

  var SPEEDS = [1.6, -1.2, 2.1, -2.7]; // radians par seconde, une par houle
  var maps = [];
  var mapFrame = 0;

  function compile(gl, type, source) {
    var shader = gl.createShader(type);
    gl.shaderSource(shader, source);
    gl.compileShader(shader);
    return gl.getShaderParameter(shader, gl.COMPILE_STATUS) ? shader : null;
  }

  function clamp(value, low, high) {
    return Math.max(low, Math.min(high, value));
  }

  // host : le bloc qui porte « is-live » ; canvas : où dessiner ;
  // tune(largeur) : [amplitude en pixels, échelle des longueurs d'onde].
  function liveMap(host, canvas, tune) {
    var settings = { alpha: false, antialias: false, depth: false, stencil: false, powerPreference: 'low-power' };
    var gl = null;
    var smooth = false; // WebGL 2 : la texture peut avoir des niveaux réduits

    try {
      gl = canvas.getContext('webgl2', settings);
      smooth = Boolean(gl);
      if (!gl) gl = canvas.getContext('webgl', settings) || canvas.getContext('experimental-webgl', settings);
    } catch (error) {}
    if (!gl) return null;

    var vertex = compile(gl, gl.VERTEX_SHADER, VERTEX);
    var fragment = compile(gl, gl.FRAGMENT_SHADER, FRAGMENT);
    var program = gl.createProgram();
    if (!vertex || !fragment) return null;
    gl.attachShader(program, vertex);
    gl.attachShader(program, fragment);
    gl.linkProgram(program);
    if (!gl.getProgramParameter(program, gl.LINK_STATUS)) return null;
    gl.useProgram(program);

    // Un seul grand triangle couvre tout le canvas.
    gl.bindBuffer(gl.ARRAY_BUFFER, gl.createBuffer());
    gl.bufferData(gl.ARRAY_BUFFER, new Float32Array([-1, -1, 3, -1, -1, 3]), gl.STATIC_DRAW);
    var spot = gl.getAttribLocation(program, 'a_pos');
    gl.enableVertexAttribArray(spot);
    gl.vertexAttribPointer(spot, 2, gl.FLOAT, false, 0, 0);

    var uniform = {};
    ['u_size', 'u_image', 'u_anchor', 'u_phase', 'u_amp', 'u_wave', 'u_storm'].forEach(function (name) {
      uniform[name] = gl.getUniformLocation(program, name);
    });

    gl.bindTexture(gl.TEXTURE_2D, gl.createTexture());
    gl.pixelStorei(gl.UNPACK_FLIP_Y_WEBGL, true);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, gl.LINEAR);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR);

    var map = {
      host: host,
      canvas: canvas,
      ready: false, // une image est chargée dans la texture
      lost: false,
      width: 0,
      height: 0,
      seconds: 0,
      anchor: [0.5, 0.5],

      setImage: function (image) {
        try {
          gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, gl.RGBA, gl.UNSIGNED_BYTE, image);
        } catch (error) {
          return;
        }
        if (smooth) {
          gl.generateMipmap(gl.TEXTURE_2D);
          gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR_MIPMAP_LINEAR);
        }
        gl.uniform2f(uniform.u_image, image.naturalWidth, image.naturalHeight);
        map.ready = true;
        map.resize();
        startMaps();
      },

      resize: function () {
        var width = canvas.clientWidth;
        var height = canvas.clientHeight;
        if (!width || !height) return;
        // Jusqu'à deux pixels par pixel CSS, sans dépasser trois millions de points.
        var ratio = Math.max(1, Math.min(window.devicePixelRatio || 1, 2, Math.sqrt(3e6 / (width * height))));
        var tuned = tune(width);
        map.width = width;
        map.height = height;
        canvas.width = Math.round(width * ratio);
        canvas.height = Math.round(height * ratio);
        gl.viewport(0, 0, canvas.width, canvas.height);
        gl.uniform1f(uniform.u_amp, tuned[0]);
        gl.uniform1f(uniform.u_wave, tuned[1]);
        // Changer la taille efface le canvas : on le redessine aussitôt.
        if (map.ready && !map.lost) map.draw(map.seconds);
      },

      draw: function (seconds) {
        var now = seconds * 1000;
        // La rafale frappe d'un coup, puis s'éteint ; la graine change plus vite pendant.
        var gust = storm.on && now < storm.end ? Math.min(1, 2.2 * (storm.end - now) / (storm.end - storm.start)) : 0;
        map.seconds = seconds;
        gl.uniform3f(uniform.u_storm, storm.on ? 1 : 0, gust, Math.floor(now / (gust ? 70 : 240)) % 61);
        gl.uniform2f(uniform.u_size, map.width, map.height);
        gl.uniform2f(uniform.u_anchor, map.anchor[0], 1 - map.anchor[1]);
        gl.uniform4f(uniform.u_phase,
          (seconds * SPEEDS[0]) % 6.2831853, (seconds * SPEEDS[1]) % 6.2831853,
          (seconds * SPEEDS[2]) % 6.2831853, (seconds * SPEEDS[3]) % 6.2831853);
        gl.drawArrays(gl.TRIANGLES, 0, 3);
        if (!host.classList.contains('has-map')) host.classList.add('has-map');
      }
    };

    // Si la carte graphique reprend la main, on rend l'image fixe.
    canvas.addEventListener('webglcontextlost', function () {
      map.lost = true;
      host.classList.remove('has-map');
    });

    if ('ResizeObserver' in window) new ResizeObserver(map.resize).observe(canvas);
    else window.addEventListener('resize', map.resize);

    maps.push(map);
    return map;
  }

  function drawMaps(now) {
    var busy = false;
    mapFrame = 0;
    if (document.hidden || calm.matches) return;
    maps.forEach(function (map) {
      if (map.lost || !map.ready) return;
      busy = true;
      if (map.width && map.host.classList.contains('is-live')) map.draw(now / 1000);
    });
    if (busy) mapFrame = window.requestAnimationFrame(drawMaps);
  }

  function startMaps() {
    if (!mapFrame && !document.hidden && !calm.matches) mapFrame = window.requestAnimationFrame(drawMaps);
  }

  function mapCanvas(className) {
    var canvas = document.createElement('canvas');
    canvas.className = className;
    canvas.setAttribute('aria-hidden', 'true');
    return canvas;
  }

  if (!calm.matches && window.requestAnimationFrame) {
    document.addEventListener('visibilitychange', startMaps);

    // Le héro : la carte de fond, reprise de la feuille de style (elle change
    // d'image et de cadrage entre le téléphone et l'ordinateur).
    var hero = document.querySelector('.hero');
    if (hero) {
      var heroCanvas = mapCanvas('hero__map');
      hero.insertBefore(heroCanvas, hero.firstChild);
      var heroMap = liveMap(hero, heroCanvas, function (width) { return [clamp(width / 100, 5.5, 9), 1]; });
      var heroSource = '';

      var readHeroMap = function () {
        var style = window.getComputedStyle(hero, '::before');
        var found = /url\(["']?([^"')]+)["']?\)/.exec(style.backgroundImage || '');
        var place = (style.backgroundPosition || '').split(' ');
        if (!found) return;
        heroMap.anchor = [(parseFloat(place[0]) || 0) / 100, (parseFloat(place[1]) || 0) / 100];
        if (found[1] === heroSource) return;
        var source = heroSource = found[1];
        var image = new Image();
        image.onload = function () { if (source === heroSource) heroMap.setImage(image); };
        image.src = source;
      };

      if (heroMap) {
        readHeroMap();
        window.addEventListener('resize', readHeroMap);
      } else {
        heroCanvas.remove();
      }
    }

    // La galerie : chaque vignette reprend l'image qu'elle affiche déjà.
    Array.prototype.forEach.call(document.querySelectorAll('.shot__link'), function (link) {
      var image = link.querySelector('img');
      var shot = link.closest('.shot');
      if (!image || !shot) return;

      var begin = function () {
        var canvas = mapCanvas('shot__map');
        link.insertBefore(canvas, image.nextSibling);
        var map = liveMap(shot, canvas, function (width) {
          return [clamp(width / 90, 3, 6), clamp(width / 700, 0.5, 1)];
        });
        if (map) map.setImage(image);
        else canvas.remove();
      };

      if (image.complete && image.naturalWidth) begin();
      else image.addEventListener('load', begin, { once: true });
    });
  }

  // ----- Anneaux : la taille de chaque bloc, pour des ondes régulières -----
  // Les anneaux animés grandissent par transformation. Pour qu'ils s'écartent
  // du même nombre de pixels sur les quatre côtés, la feuille de style a
  // besoin de 2 / largeur (--kx) et de 2 / hauteur (--ky) de chaque bloc.
  var ringHosts = document.querySelectorAll('.card, .shot, .bubble, .panel--now, .incident, .watch__screen');

  function sizeRing(el) {
    var width = el.offsetWidth;
    var height = el.offsetHeight;
    if (!width || !height) return; // bloc masqué (fiche filtrée)
    el.style.setProperty('--kx', (2 / width).toFixed(5));
    el.style.setProperty('--ky', (2 / height).toFixed(5));
  }

  if ('ResizeObserver' in window) {
    var ringObserver = new ResizeObserver(function (entries) {
      entries.forEach(function (entry) { sizeRing(entry.target); });
    });
    Array.prototype.forEach.call(ringHosts, function (el) { ringObserver.observe(el); });
  } else {
    var sizeRings = function () { Array.prototype.forEach.call(ringHosts, sizeRing); };
    sizeRings();
    window.addEventListener('resize', sizeRings);
  }

  // ----- Apparition au défilement, et ondes en veille hors écran -----
  var items = document.querySelectorAll('.reveal');
  var waves = document.querySelectorAll('.hero, .sea, .card, .shot, .bubble, .panel--now, .incident, .watch__monitor');

  if (!('IntersectionObserver' in window)) {
    Array.prototype.forEach.call(items, function (el) { el.classList.add('is-visible'); });
    Array.prototype.forEach.call(waves, function (el) { el.classList.add('is-live'); });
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

  Array.prototype.forEach.call(items, function (el) { observer.observe(el); });

  // Les animations d'ondes ne tournent que sur les blocs visibles (classe « is-live »).
  var liveObserver = new IntersectionObserver(function (entries) {
    entries.forEach(function (entry) {
      entry.target.classList.toggle('is-live', entry.isIntersecting);
    });
  }, { rootMargin: '10% 0px' });

  Array.prototype.forEach.call(waves, function (el) { liveObserver.observe(el); });
})();
