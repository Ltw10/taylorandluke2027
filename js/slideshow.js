(function () {
  const slides = Array.from(document.querySelectorAll(".hero-slide"));
  if (slides.length < 2) return;
  if (window.matchMedia("(prefers-reduced-motion: reduce)").matches) return;

  let index = Math.max(0, slides.findIndex((slide) => slide.classList.contains("is-active")));
  let timer = 0;

  function show(next) {
    slides[index].classList.remove("is-active");
    slides[index].setAttribute("aria-hidden", "true");
    index = next;
    slides[index].classList.add("is-active");
    slides[index].setAttribute("aria-hidden", "false");
  }

  function advance() {
    show((index + 1) % slides.length);
  }

  function start() {
    window.clearInterval(timer);
    timer = window.setInterval(advance, 6800);
  }

  document.addEventListener("visibilitychange", function () {
    if (document.hidden) window.clearInterval(timer);
    else start();
  });

  document.addEventListener("wedding-reset-slideshow", function () {
    show(0);
    start();
  });

  start();
})();
