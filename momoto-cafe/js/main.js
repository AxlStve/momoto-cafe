/* =========================================================
   Momoto Café — behaviour (no libraries, no build step)
   1. Split headings into letters      5. Header + mobile menu
   2. Reveal on scroll                 6. Menu page (from data/menu.json)
   3. Videos: load late, loop clean    7. Footer year
   4. Background stage crossfade       8. WhatsApp chat panel
                                       9. Locations map
   ========================================================= */
(function () {
  "use strict";

  /* 1. Split headings into letters --------------------------
     <h2 data-split>Fríos</h2> → one <span class="char" style="--i:n"> per letter.
     The CSS staggers them with --i. aria-label keeps the word readable for screen readers. */
  function splitText(root) {
    root.querySelectorAll("[data-split]").forEach(function (el) {
      if (el.dataset.splitDone) return;
      var text = el.textContent.trim();
      el.dataset.splitDone = "1";
      el.setAttribute("aria-label", text);
      el.textContent = "";
      var i = 0;
      text.split(" ").forEach(function (word, w, words) {
        var wordEl = document.createElement("span");
        wordEl.className = "word";
        wordEl.setAttribute("aria-hidden", "true");
        Array.from(word).forEach(function (letter) {
          var c = document.createElement("span");
          c.className = "char";
          c.textContent = letter;
          c.style.setProperty("--i", i++);
          wordEl.appendChild(c);
        });
        el.appendChild(wordEl);
        if (w < words.length - 1) el.appendChild(document.createTextNode(" "));
      });
    });
  }

  /* 2. Reveal on scroll --------------------------------------
     When an element enters the screen it gets .is-in once; CSS animates it. */
  var revealer = new IntersectionObserver(function (entries) {
    entries.forEach(function (entry) {
      if (!entry.isIntersecting) return;
      entry.target.classList.add("is-in");
      revealer.unobserve(entry.target);
    });
  }, { threshold: 0.12, rootMargin: "0px 0px -50px 0px" });

  function watchReveals(root) {
    root.querySelectorAll("[data-split], [data-reveal], .reel").forEach(function (el) {
      revealer.observe(el);
    });
  }

  splitText(document);
  watchReveals(document);

  /* 3. Videos --------------------------------------------------
     Videos have data-src instead of src, so nothing downloads until needed.
     A video only loads if it is actually displayed (phone vs computer).
     data-end="30" loops before the logo card at the end of a reel. */
  function isShown(el) { return el.getClientRects().length > 0; }

  function playVideo(video) {
    if (!isShown(video)) return;
    if (!video.src && video.dataset.src) video.src = video.dataset.src;
    var p = video.play();
    if (p) p.catch(function () { /* autoplay blocked (e.g. power saving): the poster stays */ });
  }

  document.querySelectorAll("video[data-end]").forEach(function (video) {
    var end = parseFloat(video.dataset.end);
    video.addEventListener("timeupdate", function () {
      if (video.currentTime >= end) video.currentTime = 0;
    });
  });

  // Reel cards (computers): play while visible, pause when not.
  var reelWatcher = new IntersectionObserver(function (entries) {
    entries.forEach(function (entry) {
      var video = entry.target.querySelector("video");
      if (!video) return;
      if (entry.isIntersecting) playVideo(video); else video.pause();
    });
  }, { threshold: 0.25 });
  document.querySelectorAll("[data-reel]").forEach(function (reel) { reelWatcher.observe(reel); });

  /* 4. Background stage crossfade ------------------------------
     A thin line across the middle of the screen: the <section data-section="x">
     crossing it switches on <div class="stage-layer" data-layer="x">. */
  var layers = document.querySelectorAll(".stage-layer");
  var sections = document.querySelectorAll("[data-section]");

  function showLayer(name) {
    layers.forEach(function (layer) {
      var active = layer.dataset.layer === name;
      layer.classList.toggle("is-active", active);
      layer.querySelectorAll("video").forEach(function (video) {
        if (active) playVideo(video); else video.pause();
      });
    });
  }

  if (layers.length && sections.length) {
    var stageWatcher = new IntersectionObserver(function (entries) {
      entries.forEach(function (entry) {
        if (entry.isIntersecting) showLayer(entry.target.dataset.section);
      });
    }, { rootMargin: "-50% 0px -50% 0px" });
    sections.forEach(function (s) { stageWatcher.observe(s); });
  }

  /* 5. Header + mobile menu ------------------------------------ */
  var header = document.getElementById("siteHeader");
  function onScroll() { if (header) header.classList.toggle("is-scrolled", window.scrollY > 30); }
  window.addEventListener("scroll", onScroll, { passive: true });
  onScroll();

  var toggle = document.getElementById("navToggle");
  var mobileMenu = document.getElementById("mobileMenu");
  function setMenu(open) {
    if (!toggle || !mobileMenu) return;
    mobileMenu.hidden = !open;
    toggle.setAttribute("aria-expanded", String(open));
    toggle.setAttribute("aria-label", open ? "Cerrar menú" : "Abrir menú");
    document.body.style.overflow = open ? "hidden" : "";
  }
  if (toggle && mobileMenu) {
    toggle.addEventListener("click", function () { setMenu(toggle.getAttribute("aria-expanded") !== "true"); });
    mobileMenu.querySelectorAll("a").forEach(function (a) { a.addEventListener("click", function () { setMenu(false); }); });
    document.addEventListener("keydown", function (e) { if (e.key === "Escape") setMenu(false); });
  }

  /* 6. Menu page -------------------------------------------------
     Reads data/menu.json (the file the owner edits) and builds a minimalist
     "carta" adapted from their printed menu: drinks on cream paper, food on
     charcoal, a thin title + rule + one-line drawing per category.
     On computers categories sit in a two-column spread: related ones side by
     side (hot | iced, matcha | smoothies…); the HTML order stays the printed
     order, so phones and screen readers read it top to bottom.
     Text is inserted with textContent, never as HTML, so a typo in the
     file can't break the page. */
  var menuRoot = document.getElementById("menuRoot");
  if (menuRoot) {
    fetch("data/menu.json")
      .then(function (r) { if (!r.ok) throw new Error(r.status); return r.json(); })
      .then(buildMenu)
      .catch(function () {
        menuRoot.innerHTML = '<p class="menu-fallback">No pudimos cargar el menú. <a href="assets/menu-momoto-batahola-2026.pdf">Descarga el PDF</a>.</p>';
      });
  }

  function el(tag, cls, text) {
    var e = document.createElement(tag);
    if (cls) e.className = cls;
    if (text != null) e.textContent = text;
    return e;
  }

  // One-line drawings (64×64, stroke only), in the spirit of the printed menu.
  // Each path "draws itself" with CSS (stroke-dashoffset) when it scrolls into view.
  var ICONS = {
    "taza": ["M16 30h28v6c0 8-6 14-14 14s-14-6-14-14z", "M44 33h3a5 5 0 0 1 0 10h-4", "M10 54c8 3 36 3 44 0", "M25 24c-3-4 3-6 0-10", "M33 24c-3-4 3-6 0-10"],
    "vaso-helado": ["M17 22h30", "M19 22c0-7 6-11 13-11s13 4 13 11", "M20 22l3.5 34h17L44 22", "M35 11l5-9h6", "M26 36l6-2 2 6-6 2z", "M32 45l6-1 1 6-6 1z"],
    "matcha": ["M8 34h48c0 12-10 20-24 20S8 46 8 34z", "M24 54v4h16v-4", "M47 6l-9 16", "M38 22c-5 2-8 7-7 12", "M38 22c-1 4 0 9 3 12", "M38 22c3 3 6 7 6 12"],
    "smoothie": ["M20 16h24l-3 42H23z", "M21.5 27h21", "M37 3v30", "M42 16a7 7 0 0 1 14 0z", "M49 9v7"],
    "mocktail": ["M14 20h36l-4 36H18z", "M22 34l7-3 3 7-7 3z", "M33 40l7-2 2 7-7 2z", "M26 47l6 1-1 6-6-1z", "M43 20a8 8 0 0 0 13-7z"],
    "coctel": ["M12 16h40c0 12-9 20-20 20S12 28 12 16z", "M32 36v18", "M22 56h20", "M44 6l-10 15", "M44 6a3 3 0 1 0 .1 0"],
    "plato": ["M32 16a16 16 0 1 0 .01 0", "M32 22a10 10 0 1 0 .01 0", "M8 12v9a3 3 0 0 0 6 0v-9", "M11 12v9", "M11 24v28", "M55 12c-4 5-4 14 0 18v22"],
    "sarten": ["M26 18a14 14 0 1 0 .01 0", "M39.5 35l18 7", "M18 31c0-5 6-7 9-5s9 1 8 7-6 8-11 7-6-4-6-9z", "M26 28a3 3 0 1 0 .01 0"],
    "panini": ["M8 46L32 16l24 30z", "M8 46v5h48v-5", "M20 40l10-12", "M28 43l10-12", "M37 44l7-9"],
    "hamburguesa": ["M10 30c0-10 10-16 22-16s22 6 22 16z", "M10 35c4 3 7-3 11 0s7 3 11 0 7-3 11 0 7 3 11 0", "M11 40h42a3 3 0 0 1 0 6H11a3 3 0 0 1 0-6z", "M12 50h40c0 4-3 6-6 6H18c-3 0-6-2-6-6z", "M25 21l2 1", "M32 19l2 1", "M39 22l2 1"],
    "ensalada": ["M8 34h48c0 12-10 20-24 20S8 46 8 34z", "M18 34c-2-9 6-14 12-10", "M28 34c0-11 12-14 16-6", "M41 34c2-6 10-7 12-2", "M24 26c2 2 3 5 3 8"],
    "wrap": ["M22 58L12 20c10-6 30-6 40 0L42 58z", "M12 20c3-7 9-10 13-6 4-6 11-6 14 0 4-3 10-1 13 6", "M16 36c10 3 22 3 32 0", "M19 47c8 2 18 2 26 0"],
    "papas": ["M16 28h32l-4 30H20z", "M21 28l-3-17", "M27 28l-1-21", "M33 28l1-19", "M39 28l3-17", "M45 28l3-11", "M20 40h24"],
    "postre": ["M10 52V41l42-15v26z", "M10 41l42-15", "M10 46l42-14", "M32 25a3 3 0 1 0 .01 0", "M34 23l3-6"]
  };

  function icon(name) {
    var NS = "http://www.w3.org/2000/svg";
    var svg = document.createElementNS(NS, "svg");
    svg.setAttribute("viewBox", "0 0 64 64");
    svg.setAttribute("class", "cat-icon");
    svg.setAttribute("aria-hidden", "true");
    (ICONS[name] || []).forEach(function (d, i) {
      var p = document.createElementNS(NS, "path");
      p.setAttribute("d", d);
      p.setAttribute("pathLength", "1");
      p.style.setProperty("--p", i);
      svg.appendChild(p);
    });
    return svg;
  }

  function buildMenu(data) {
    var nav = document.getElementById("menuNav");
    var index = document.getElementById("menuIndex");
    var groups = {};
    menuRoot.textContent = "";

    data.secciones.forEach(function (sec) {
      // A group = one "paper": Bebidas (light) or Comida (dark)
      var g = groups[sec.grupo];
      if (!g) {
        var mood = sec.grupo === "Comida" ? "dark" : "light";
        var groupId = "grupo-" + normalize(sec.grupo);
        var wrap = el("section", "carta-group");
        wrap.id = groupId;
        wrap.dataset.mood = mood;
        var head = el("header", "carta-group-head");
        head.appendChild(el("p", "script", mood === "dark" ? "para comer" : "para tomar"));
        var gt = el("h2", "carta-group-title", sec.grupo);
        gt.setAttribute("data-split", "");
        head.appendChild(gt);
        wrap.appendChild(head);
        // Two-column "spread" on computers (one column on phones), see css .carta-grid
        var grid = el("div", "carta-grid");
        wrap.appendChild(grid);
        menuRoot.appendChild(wrap);

        var col = el("div", "carta-index-col");
        var colTitle = el("a", "carta-index-group", sec.grupo);
        colTitle.href = "#" + groupId;
        col.appendChild(colTitle);
        var ul = el("ul");
        col.appendChild(ul);
        if (index) index.appendChild(col);
        g = groups[sec.grupo] = { wrap: wrap, grid: grid, list: ul, cell: null };
      }

      var label = sec.subtitulo ? sec.titulo.split(" ")[0] + " " + sec.subtitulo.toLowerCase() : sec.titulo;
      var link = el("a", null, label);
      link.href = "#" + sec.id;
      link.dataset.menuLink = sec.id;
      nav.appendChild(link);
      var li = el("li");
      var indexLink = el("a", null, label);
      indexLink.href = "#" + sec.id;
      li.appendChild(indexLink);
      g.list.appendChild(li);

      var section = el("section", "cat");
      section.id = sec.id;
      section.dataset.menuSection = sec.id;

      // Title ——————————— drawing      (like the printed menu)
      var head2 = el("header", "cat-head");
      head2.setAttribute("data-reveal", "");
      var titleRow = el("div", "cat-title-row");
      titleRow.appendChild(el("h3", "cat-title", sec.titulo));
      titleRow.appendChild(icon(sec.icono));
      head2.appendChild(titleRow);
      head2.appendChild(el("span", "cat-rule"));
      if (sec.subtitulo) head2.appendChild(el("p", "cat-sub", sec.subtitulo));
      section.appendChild(head2);

      if (sec.items.length) {
        var list = el("ul", "cat-items");
        sec.items.forEach(function (it, i) {
          var item = el("li", "it");
          item.setAttribute("data-reveal", "");
          item.style.setProperty("--d", i % 4);
          item.style.setProperty("--n", Math.min(i, 12)); // spotlight stagger
          var row = el("div", "it-row");
          var name = el("h4", "it-name");
          if (it.favorito) { var s = el("span", "it-mark", "★"); s.title = "Favorito de la casa"; name.appendChild(s); }
          if (it.vegetariano) { var v = el("span", "it-mark it-mark--veg", "V"); v.title = "Vegetariano"; name.appendChild(v); }
          name.appendChild(document.createTextNode(it.nombre));
          row.appendChild(name);
          row.appendChild(el("span", "it-price", "C$" + it.precio));
          item.appendChild(row);
          if (it.descripcion) item.appendChild(el("p", "it-desc", it.descripcion));
          list.appendChild(item);
        });
        section.appendChild(list);
      }

      if (sec.notas && sec.notas.length) {
        var notes = el("ul", sec.items.length ? "cat-notes" : "cat-notes cat-notes--box");
        sec.notas.forEach(function (t) { notes.appendChild(el("li", null, t)); });
        notes.setAttribute("data-reveal", "");
        section.appendChild(notes);
      }
      // A cell = one slot of the spread. "con_anterior": true stacks this
      // category under the previous one (e.g. Omelettes under Desayunos), so
      // short categories share a column and the two columns stay balanced.
      if (!sec.con_anterior || !g.cell) {
        g.cell = el("div", "carta-cell");
        g.grid.appendChild(g.cell);
      }
      g.cell.appendChild(section);
    });

    var note = document.getElementById("menuNote");
    if (note && data.nota) note.textContent = data.nota;

    splitText(menuRoot);
    watchReveals(menuRoot);
    setupScrollSpy(nav);
    setupMood();
    if (location.hash) { var t = document.getElementById(location.hash.slice(1)); if (t) t.scrollIntoView(); }
  }

  // The page "turns" from cream paper (drinks) to charcoal (food), like the printed menu.
  function setupMood() {
    var body = document.body;
    var moodWatcher = new IntersectionObserver(function (entries) {
      entries.forEach(function (entry) {
        if (entry.isIntersecting) body.dataset.mood = entry.target.dataset.mood || "dark";
      });
    }, { rootMargin: "-50% 0px -50% 0px" });
    document.querySelectorAll("main [data-mood]").forEach(function (s) { moodWatcher.observe(s); });
  }

  // Which category is "current", and the spotlight when you jump to one.
  // On computers two categories share a row (Ensaladas | Wraps), so "the one
  // crossing the reading line" can be two at once. Rule: the one you tapped
  // wins while it is on screen; otherwise the column under the mouse, and
  // with no mouse (phones have one column anyway) the left-hand one.
  function setupScrollSpy(nav) {
    var links = nav.querySelectorAll("[data-menu-link]");
    var sections = [].slice.call(document.querySelectorAll("[data-menu-section]"));
    var root = document.getElementById("menuRoot");
    var chosen = null;     // id the visitor tapped
    var locked = false;    // true from the tap until the visitor scrolls by themselves
    var pointerX = null;
    var current = null;
    var spotTimer = null;
    var ticking = false;

    function setCurrent(id) {
      if (id === current) return;
      current = id;
      sections.forEach(function (sec) { sec.classList.toggle("is-current", sec.id === id); });
      links.forEach(function (link) {
        var active = link.dataset.menuLink === id;
        link.classList.toggle("is-active", active);
        if (active && nav.scrollWidth > nav.clientWidth) {
          nav.scrollTo({ left: link.offsetLeft - (nav.clientWidth - link.offsetWidth) / 2, behavior: "smooth" });
        }
      });
    }

    function update() {
      ticking = false;
      var line = nav.getBoundingClientRect().bottom + window.innerHeight * 0.18;
      var hits = sections.filter(function (sec) {
        var r = sec.getBoundingClientRect();
        return r.top <= line && r.bottom > line;
      });
      // Tapped: it stays lit until the visitor scrolls on their own (wheel,
      // touch, keys). Works even for Postres, which can never reach the line.
      if (chosen && locked) { setCurrent(chosen); return; }
      if (!hits.length) {
        // Above the first category (the cover): nothing is current.
        if (sections.length && sections[0].getBoundingClientRect().top > line) setCurrent(null);
        return;
      }
      var tapped = chosen && hits.filter(function (sec) { return sec.id === chosen; })[0];
      if (!tapped && chosen) {
        // The tapped category scrolled away: forget it once it is fully off screen.
        var r = document.getElementById(chosen).getBoundingClientRect();
        if (r.bottom < 0 || r.top > window.innerHeight) chosen = null;
      }
      var underMouse = pointerX === null ? null : hits.filter(function (sec) {
        var r = sec.getBoundingClientRect();
        return pointerX >= r.left - 40 && pointerX <= r.right + 40;
      })[0];
      setCurrent((tapped || underMouse || hits[0]).id);
    }

    // Spotlight: the other categories fade back for a moment, the tapped one
    // draws its line and icon again in gold, and its dishes light up one by one.
    function spotlight(sec) {
      clearTimeout(spotTimer);
      sections.forEach(function (s) { s.classList.remove("is-spot"); });
      void sec.offsetWidth; // restart the animation if it is the same one
      sec.classList.add("is-spot");
      root.classList.add("has-spot");
      spotTimer = setTimeout(function () { root.classList.remove("has-spot"); }, 2600);
      setTimeout(function () { sec.classList.remove("is-spot"); }, 4200);
    }

    document.addEventListener("click", function (e) {
      var a = e.target.closest && e.target.closest("a[href^=\"#\"]");
      if (!a) return;
      var sec = document.getElementById(a.getAttribute("href").slice(1));
      if (!sec || !sec.hasAttribute("data-menu-section")) return;
      e.preventDefault();
      chosen = sec.id;
      locked = true;
      setCurrent(sec.id);
      var reduce = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
      sec.scrollIntoView({ behavior: reduce ? "auto" : "smooth", block: "start" });
      history.replaceState(null, "", "#" + sec.id);
      spotlight(sec);
    });

    window.addEventListener("scroll", function () {
      if (!ticking) { ticking = true; requestAnimationFrame(update); }
    }, { passive: true });
    window.addEventListener("resize", update);
    var release = function () { if (locked) { locked = false; if (!ticking) { ticking = true; requestAnimationFrame(update); } } };
    window.addEventListener("wheel", release, { passive: true });
    window.addEventListener("touchmove", release, { passive: true });
    window.addEventListener("keydown", function (e) {
      if (["ArrowUp", "ArrowDown", "PageUp", "PageDown", "Home", "End", " "].indexOf(e.key) > -1) release();
    });
    window.addEventListener("mousemove", function (e) {
      var before = pointerX;
      pointerX = e.clientX;
      if (before === null || (before < window.innerWidth / 2) !== (pointerX < window.innerWidth / 2)) {
        if (!ticking) { ticking = true; requestAnimationFrame(update); }
      }
    }, { passive: true });
    update();
  }

  function normalize(s) { return s.toLowerCase().normalize("NFD").replace(/[̀-ͯ]/g, ""); }

  /* 6b. Manifesto ("Si llueve. Si está soleado…") ------------------
     The section is tall and its content is pinned (position: sticky). How far
     you have scrolled through it decides how many lines are lit: one more line
     per step, letter by letter. Scrolling back up dims them again. */
  var manifesto = document.querySelector(".manifesto");
  var lines = document.querySelectorAll(".manifesto [data-line]");
  if (manifesto && lines.length) {
    var ticking = false;
    var lightLines = function () {
      ticking = false;
      var r = manifesto.getBoundingClientRect();
      var travel = Math.max(1, r.height - window.innerHeight);
      var progress = Math.min(1, Math.max(0, -r.top / travel));
      var count = Math.floor(progress * (lines.length + 0.6) + 0.35);
      lines.forEach(function (line, i) { line.classList.toggle("is-lit", i < count); });
    };
    window.addEventListener("scroll", function () {
      if (!ticking) { ticking = true; requestAnimationFrame(lightLines); }
    }, { passive: true });
    window.addEventListener("resize", lightLines);
    lightLines();
  }

  /* 8. WhatsApp chat ---------------------------------------------
     The green button is a normal wa.me link (works without JS). Here we turn it
     into a small chat panel with ready-made messages, like a simple chatbot,
     and show a greeting bubble once per visit after a few seconds. */
  var WHATSAPP = "50586568304"; // TODO(owner): confirm the number
  var WA_OPTIONS = [
    ["Quiero hacer un pedido", "Hola Momoto, quiero hacer un pedido."],
    ["Tengo una pregunta sobre el menú", "Hola Momoto, tengo una pregunta sobre el menú."],
    ["Reservar para un grupo o evento", "Hola Momoto, quiero información para reservar para un grupo o evento."],
    ["Talleres de café", "Hola Momoto, quiero información sobre los talleres de café."],
    ["Otra consulta", "Hola Momoto, "]
  ];
  function waLink(text) { return "https://wa.me/" + WHATSAPP + "?text=" + encodeURIComponent(text); }

  var fab = document.getElementById("waFab");
  if (fab) {
    var panel = el("div", "wa-panel");
    panel.id = "waPanel";
    panel.hidden = true;
    panel.setAttribute("role", "dialog");
    panel.setAttribute("aria-label", "Escríbenos por WhatsApp");

    var head = el("div", "wa-head");
    var avatar = el("img", "wa-avatar");
    avatar.src = "assets/brand/apple-touch-icon.png"; avatar.alt = ""; avatar.width = 40; avatar.height = 40;
    head.appendChild(avatar);
    var who = el("div");
    who.appendChild(el("strong", null, "Momoto Café"));
    who.appendChild(el("span", null, "Te respondemos de 8:00 am a 8:00 pm"));
    head.appendChild(who);
    var close = el("button", "wa-close", "×");
    close.type = "button"; close.setAttribute("aria-label", "Cerrar");
    head.appendChild(close);
    panel.appendChild(head);

    var chat = el("div", "wa-body");
    chat.appendChild(el("p", "wa-bubble", "¡Hola! ☕ ¿En qué te podemos ayudar?"));
    var opts = el("div", "wa-options");
    WA_OPTIONS.forEach(function (o) {
      var a = el("a", "wa-option", o[0]);
      a.href = waLink(o[1]); a.target = "_blank"; a.rel = "noopener";
      opts.appendChild(a);
    });
    chat.appendChild(opts);
    panel.appendChild(chat);
    panel.appendChild(el("p", "wa-foot", "Se abrirá WhatsApp con tu mensaje listo para enviar."));

    var teaser = el("button", "wa-teaser", "¿Se te antoja un café? Escríbenos");
    teaser.type = "button";
    teaser.hidden = true;

    document.body.appendChild(panel);
    document.body.appendChild(teaser);
    fab.setAttribute("aria-controls", "waPanel");
    fab.setAttribute("aria-expanded", "false");

    var setPanel = function (open) {
      panel.hidden = !open;
      fab.setAttribute("aria-expanded", String(open));
      fab.classList.toggle("is-open", open);
      teaser.hidden = true;
      if (open) panel.querySelector(".wa-option").focus();
    };
    fab.addEventListener("click", function (e) { e.preventDefault(); setPanel(panel.hidden); });
    teaser.addEventListener("click", function () { setPanel(true); });
    close.addEventListener("click", function () { setPanel(false); fab.focus(); });
    document.addEventListener("keydown", function (e) { if (e.key === "Escape" && !panel.hidden) { setPanel(false); fab.focus(); } });
    // Other "WhatsApp" buttons on the page open the same panel.
    document.querySelectorAll("[data-wa-open]").forEach(function (b) {
      b.addEventListener("click", function (e) { e.preventDefault(); setPanel(true); });
    });

    try {
      if (!sessionStorage.getItem("waTeaser")) {
        setTimeout(function () {
          if (panel.hidden) { teaser.hidden = false; sessionStorage.setItem("waTeaser", "1"); }
          setTimeout(function () { teaser.hidden = true; }, 9000);
        }, 6000);
      }
    } catch (err) { /* private mode: no greeting, button still works */ }
  }

  /* 9. Locations map ----------------------------------------------
     The Google map loads only when the section is near (it's heavy),
     and clicking a location card moves the map to it. */
  var map = document.getElementById("locMap");
  if (map) {
    var mapWatcher = new IntersectionObserver(function (entries) {
      if (!entries[0].isIntersecting) return;
      map.src = map.dataset.src;
      mapWatcher.disconnect();
    }, { rootMargin: "400px 0px" });
    mapWatcher.observe(map);

    var cards = document.querySelectorAll(".loc-card[data-map]");
    cards.forEach(function (card) {
      card.querySelector(".loc-select").addEventListener("click", function () {
        cards.forEach(function (c) {
          var on = c === card;
          c.classList.toggle("is-active", on);
          c.querySelector(".loc-select").setAttribute("aria-pressed", String(on));
        });
        var src = "https://maps.google.com/maps?q=" + encodeURIComponent(card.dataset.map) + "&z=16&output=embed";
        map.dataset.src = src;
        map.src = src;
        map.title = "Mapa de " + card.querySelector("h3").textContent;
        if (window.innerWidth < 900) map.scrollIntoView({ behavior: "smooth", block: "center" });
      });
    });
  }

  /* 7. Footer year ---------------------------------------------- */
  document.querySelectorAll("[data-year]").forEach(function (e) { e.textContent = new Date().getFullYear(); });
})();
