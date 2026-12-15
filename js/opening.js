(function () {
  var opening = document.querySelector("[data-opening]");
  var switcher = document.querySelector(".intro-switch");
  if (!opening || !switcher) return;

  var scenes = {
    envelope: opening.querySelector('[data-scene="envelope"]'),
    doors: opening.querySelector('[data-scene="doors"]'),
  };
  var pageParts = document.querySelectorAll(".site-header, main, .site-footer");
  var reduce = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
  var timers = [];
  var playing = false;

  function clearTimers() {
    timers.forEach(function (timer) { window.clearTimeout(timer); });
    timers = [];
  }

  function later(fn, ms) {
    timers.push(window.setTimeout(fn, ms));
  }

  function currentChoice() {
    var fromUrl = new URLSearchParams(window.location.search).get("intro");
    if (fromUrl === "envelope" || fromUrl === "doors") return fromUrl;
    try {
      var stored = window.localStorage.getItem("wedding-intro");
      if (stored === "envelope" || stored === "doors") return stored;
    } catch (error) {}
    return "envelope";
  }

  function markChoice(name) {
    try {
      window.localStorage.setItem("wedding-intro", name);
    } catch (error) {}
    var url = new URL(window.location.href);
    url.searchParams.set("intro", name);
    window.history.replaceState(null, "", url);
    switcher.querySelectorAll("[data-intro]").forEach(function (button) {
      var on = button.getAttribute("data-intro") === name;
      button.classList.toggle("is-selected", on);
      button.setAttribute("aria-pressed", on ? "true" : "false");
    });
  }

  function setInert(on) {
    pageParts.forEach(function (part) {
      if (on) part.setAttribute("inert", "");
      else part.removeAttribute("inert");
    });
  }

  function resetScene(scene) {
    scene.classList.remove("is-flap", "is-card", "is-become", "is-settle", "is-open", "is-gone");
  }

  function envelopeEl() {
    return scenes.envelope.querySelector(".envelope");
  }

  function namesEl() {
    return opening.querySelector(".opening-names");
  }

  function textBox(el) {
    var range = document.createRange();
    range.selectNodeContents(el);
    return range.getBoundingClientRect();
  }

  function restoreNames() {
    var names = namesEl();
    var card = scenes.envelope.querySelector(".envelope-card");
    var rule = card && card.querySelector(".rule");
    if (!names || !card || !rule) return;
    ["position", "left", "top", "width", "margin", "fontSize", "lineHeight", "letterSpacing", "fontWeight", "fontFamily", "textAlign", "color", "transform", "transformOrigin", "transition", "zIndex"].forEach(function (prop) {
      names.style[prop] = "";
    });
    names.style.removeProperty("text-wrap");
    if (names.parentNode !== card) card.insertBefore(names, rule);
  }

  function aimEnvelope() {
    var names = namesEl();
    var title = document.querySelector(".hero h1");
    var envelope = envelopeEl();
    if (!names || !title || !envelope) return;
    var first = textBox(names);
    var titleBox = title.getBoundingClientRect();
    var dx = titleBox.left - first.left;
    var dy = (titleBox.top + titleBox.height / 2) - (first.top + first.height / 2);
    envelope.style.setProperty("--slide-x", dx.toFixed(2) + "px");
    envelope.style.setProperty("--slide-y", dy.toFixed(2) + "px");
  }

  function placeEnvelope() {
    var names = namesEl();
    var title = document.querySelector(".hero h1");
    if (!names || !title) return;
    restoreNames();
    var first = textBox(names);
    var titleBox = title.getBoundingClientRect();
    var titleCss = window.getComputedStyle(title);

    var padLeft = parseFloat(titleCss.paddingLeft) || 0;
    var padTop = parseFloat(titleCss.paddingTop) || 0;
    names.style.position = "fixed";
    names.style.margin = "0";
    names.style.zIndex = "6";
    names.style.textAlign = "left";
    names.style.color = titleCss.color;
    names.style.fontFamily = titleCss.fontFamily;
    names.style.fontSize = titleCss.fontSize;
    names.style.fontWeight = titleCss.fontWeight;
    names.style.letterSpacing = titleCss.letterSpacing;
    names.style.lineHeight = titleCss.lineHeight;
    names.style.setProperty("text-wrap", titleCss.textWrap || "balance");
    names.style.width = (title.clientWidth - padLeft - (parseFloat(titleCss.paddingRight) || 0)) + "px";
    names.style.left = (titleBox.left + padLeft) + "px";
    names.style.top = (titleBox.top + padTop) + "px";
    names.style.transformOrigin = "top left";
    opening.appendChild(names);

    var landed = textBox(names);
    var heroText = textBox(title);
    names.style.left = (parseFloat(names.style.left) + (heroText.left - landed.left)) + "px";
    names.style.top = (parseFloat(names.style.top) + (heroText.top - landed.top)) + "px";

    var last = textBox(names);
    var elRect = names.getBoundingClientRect();
    var scale = last.width ? first.width / last.width : 1;
    names.style.transformOrigin = (last.left - elRect.left) + "px " + (last.top - elRect.top) + "px";
    names.style.transition = "none";
    names.style.transform = "translate(" + (first.left - last.left).toFixed(2) + "px, " + (first.top - last.top).toFixed(2) + "px) scale(" + scale + ")";
    void names.offsetWidth;
    names.style.transition = "transform 1.1s cubic-bezier(0.22, 0.7, 0.28, 1)";
    names.style.transform = "none";
  }

  function restoreDoorPhoto() {
    var view = opening.querySelector(".door-view");
    var doorway = scenes.doors.querySelector(".doorway");
    if (!view || !doorway) return;
    ["position", "left", "top", "width", "height", "margin", "zIndex", "transition"].forEach(function (prop) {
      view.style[prop] = "";
    });
    if (view.parentNode !== doorway) doorway.insertBefore(view, doorway.firstChild);
  }

  function placeDoorPhoto() {
    var view = scenes.doors.querySelector(".door-view") || opening.querySelector(".door-view");
    var frame = document.querySelector(".hero-frame");
    if (!view || !frame) return;
    var first = view.getBoundingClientRect();
    var last = frame.getBoundingClientRect();
    view.style.position = "fixed";
    view.style.margin = "0";
    view.style.zIndex = "4";
    view.style.left = first.left + "px";
    view.style.top = first.top + "px";
    view.style.width = first.width + "px";
    view.style.height = first.height + "px";
    view.style.transition = "none";
    opening.appendChild(view);
    void view.offsetWidth;
    view.style.transition = "left 1.15s cubic-bezier(0.22, 0.7, 0.28, 1), top 1.15s cubic-bezier(0.22, 0.7, 0.28, 1), width 1.15s cubic-bezier(0.22, 0.7, 0.28, 1), height 1.15s cubic-bezier(0.22, 0.7, 0.28, 1)";
    view.style.left = last.left + "px";
    view.style.top = last.top + "px";
    view.style.width = last.width + "px";
    view.style.height = last.height + "px";
  }

  function finish() {
    playing = false;
    clearTimers();
    document.body.classList.remove("is-opening", "is-opening-envelope", "is-opening-doors", "is-revealing");
    restoreDoorPhoto();
    opening.classList.remove("is-become", "is-settle", "is-fade");
    opening.hidden = true;
    setInert(false);
    switcher.hidden = false;
  }

  function play(name) {
    document.documentElement.classList.remove("skip-intro");
    if (name !== "envelope" && name !== "doors") name = "envelope";
    clearTimers();
    playing = true;
    markChoice(name);
    window.scrollTo(0, 0);
    document.body.classList.add("is-opening");
    document.body.classList.remove("is-revealing");
    document.body.classList.toggle("is-opening-envelope", name === "envelope");
    document.body.classList.toggle("is-opening-doors", name === "doors");
    restoreDoorPhoto();
    setInert(true);
    switcher.hidden = true;
    opening.hidden = false;
    opening.classList.remove("is-become", "is-settle", "is-fade");
    opening.dataset.mode = name;
    restoreNames();
    envelopeEl().style.removeProperty("--slide-x");
    envelopeEl().style.removeProperty("--slide-y");

    Object.keys(scenes).forEach(function (key) {
      resetScene(scenes[key]);
      scenes[key].hidden = key !== name;
    });

    if (reduce) {
      finish();
      return;
    }

    var scene = scenes[name];
    window.requestAnimationFrame(function () {
      void scene.offsetWidth;
      if (name === "envelope") {
        later(function () { scene.classList.add("is-flap"); }, 650);
        later(function () { scene.classList.add("is-card"); }, 1550);
        later(function () {
          aimEnvelope();
          scene.classList.add("is-become");
          opening.classList.add("is-fade");
        }, 3900);
        later(function () {
          placeEnvelope();
          opening.classList.add("is-settle");
        }, 4650);
        later(finish, 6800);
      } else {
        document.dispatchEvent(new CustomEvent("wedding-reset-slideshow"));
        later(function () { scene.classList.add("is-open"); }, 420);
        later(function () { opening.classList.add("is-fade"); }, 2700);
        later(function () {
          placeDoorPhoto();
          opening.classList.add("is-settle");
        }, 3450);
        later(function () {
          document.dispatchEvent(new CustomEvent("wedding-reset-slideshow"));
          finish();
        }, 5200);
      }
    });
  }

  opening.querySelector(".opening-skip").addEventListener("click", finish);
  document.addEventListener("keydown", function (event) {
    if (event.key === "Escape" && playing) finish();
  });

  switcher.querySelectorAll("[data-intro]").forEach(function (button) {
    button.addEventListener("click", function () {
      play(button.getAttribute("data-intro"));
    });
  });

  function skipIntro() {
    playing = false;
    clearTimers();
    document.body.classList.remove("is-opening", "is-opening-envelope", "is-opening-doors", "is-revealing");
    opening.hidden = true;
    setInert(false);
    switcher.hidden = false;
    var name = currentChoice();
    switcher.querySelectorAll("[data-intro]").forEach(function (button) {
      var on = button.getAttribute("data-intro") === name;
      button.classList.toggle("is-selected", on);
      button.setAttribute("aria-pressed", on ? "true" : "false");
    });
    var url = new URL(window.location.href);
    url.searchParams.delete("home");
    window.history.replaceState(null, "", url.pathname + url.search + url.hash);
  }

  if (new URLSearchParams(window.location.search).get("home") === "1") skipIntro();
  else play(currentChoice());
})();
