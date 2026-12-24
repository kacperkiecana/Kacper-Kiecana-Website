(function () {
  const reduce = window.matchMedia("(prefers-reduced-motion: reduce)");
  document.documentElement.classList.add("js-motion");
  const header = document.querySelector(".top");
  const progress = document.createElement("div");
  progress.className = "scroll-progress";
  progress.setAttribute("aria-hidden", "true");
  document.body.prepend(progress);

  const toTop = document.createElement("button");
  toTop.type = "button";
  toTop.className = "to-top";
  toTop.setAttribute("data-i18n-aria", "ui.top");
  toTop.setAttribute("aria-label", "Wróć na górę");
  toTop.innerHTML = "<span aria-hidden=\"true\">↑</span>";
  document.body.append(toTop);

  function uiTop() {
    if (window.I18N) {
      toTop.setAttribute("aria-label", window.I18N.ui("ui.top"));
    }
  }

  function onScroll() {
    const max = document.documentElement.scrollHeight - window.innerHeight;
    const ratio = max > 0 ? Math.min(1, window.scrollY / max) : 0;
    progress.style.transform = "scaleX(" + ratio + ")";
    if (header) header.classList.toggle("is-scrolled", window.scrollY > 12);
    toTop.classList.toggle("is-on", window.scrollY > 420);
    spy();
    parallax();
  }

  function spy() {
    if (!document.querySelector(".hero")) return;
    const links = document.querySelectorAll(".top nav a[href^='#']");
    if (!links.length) return;
    let current = "";
    links.forEach((link) => {
      const id = link.getAttribute("href").slice(1);
      const section = document.getElementById(id);
      if (section && section.getBoundingClientRect().top < 180) current = id;
    });
    links.forEach((link) => {
      const on = link.getAttribute("href") === "#" + current;
      if (on) link.setAttribute("aria-current", "true");
      else link.removeAttribute("aria-current");
    });
  }

  function parallax() {
    if (reduce.matches) return;
    const gallery = document.querySelector(".hero-gallery:not([hidden])");
    const copy = document.querySelector(".hero-copy");
    const shift = Math.min(28, window.scrollY * 0.08);
    if (gallery) gallery.style.setProperty("--hero-shift", shift + "px");
    if (copy) copy.style.setProperty("--hero-copy-shift", -Math.min(36, window.scrollY * 0.1) + "px");
  }

  function stagger(root) {
    root.querySelectorAll(".project-preview, .gear-card, .contact-item").forEach((node, index) => {
      node.style.setProperty("--stagger", Math.min(index, 8) * 70 + "ms");
      if (!node.classList.contains("reveal")) node.classList.add("reveal");
    });
  }

  function inView(node) {
    const rect = node.getBoundingClientRect();
    return rect.width > 0 && rect.height > 0 && rect.bottom > 40 && rect.top < window.innerHeight - 20;
  }

  function observe(node) {
    if (node.classList.contains("is-in")) return;
    if (!("IntersectionObserver" in window) || reduce.matches || inView(node)) {
      node.classList.add("is-in");
      return;
    }
    const watcher = new IntersectionObserver(
      (entries) => {
        for (const entry of entries) {
          if (entry.isIntersecting) {
            entry.target.classList.add("is-in");
            watcher.unobserve(entry.target);
          }
        }
      },
      { threshold: 0.04, rootMargin: "0px 0px -4% 0px" },
    );
    watcher.observe(node);
  }

  function paintMoreLinks() {
    document.querySelectorAll(".more-link").forEach((link) => {
      const source = link.querySelector("[data-i18n='home.more']");
      const text = (
        (window.I18N && window.I18N.ui("home.more")) ||
        (source && source.textContent) ||
        "Czytaj więcej"
      ).trim();
      const label = link.querySelector(".more-link-label");
      if (!label) return;
      label.replaceChildren();
      Array.from(text).forEach((char, index) => {
        const span = document.createElement("span");
        span.className = char === " " ? "more-link-space" : "more-link-letter";
        span.style.setProperty("--i", String(index));
        span.textContent = char === " " ? "\u00a0" : char;
        label.append(span);
      });
    });
  }

  function refresh() {
    paintMoreLinks();
    stagger(document);
    document.querySelectorAll(".reveal:not(.is-in)").forEach(observe);
    document.querySelectorAll(".home-section, .band, .page > .eyebrow, .page > h1, .page-lead, .home-section-head, .portfolio-tabs, .portfolio-tools, .detail-gallery, .project-facts, .project-copy, .foot, .back-link").forEach((node) => {
      if (!node.classList.contains("reveal")) {
        node.classList.add("reveal");
        observe(node);
      }
    });
    document.querySelectorAll(".gallery-thumb").forEach((node, index) => {
      node.style.setProperty("--stagger", Math.min(index, 8) * 70 + "ms");
      if (!node.classList.contains("reveal")) {
        node.classList.add("reveal");
        observe(node);
      }
    });
    document.querySelectorAll(".gear-card li").forEach((node, index) => {
      node.style.setProperty("--item", String(Math.min(index, 10)));
    });
    document.querySelectorAll(".band .rich-text p, .project-copy p").forEach((node, index) => {
      node.style.setProperty("--stagger", Math.min(index, 6) * 90 + "ms");
    });
    uiTop();
    onScroll();
    const revealVisible = () => {
      document.querySelectorAll(".reveal:not(.is-in)").forEach((node) => {
        if (inView(node)) node.classList.add("is-in");
      });
    };
    requestAnimationFrame(revealVisible);
    window.setTimeout(revealVisible, 180);
  }

  toTop.addEventListener("click", () => {
    window.scrollTo({ top: 0, behavior: reduce.matches ? "auto" : "smooth" });
  });

  window.addEventListener("scroll", onScroll, { passive: true });
  window.addEventListener("resize", onScroll);
  document.addEventListener("site-rendered", refresh);
  document.addEventListener("jezyk", () => {
    uiTop();
    paintMoreLinks();
  });
  document.body.classList.add("is-ready");
  refresh();
})();
