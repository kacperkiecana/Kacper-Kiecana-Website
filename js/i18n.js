window.I18N = (function () {
  const LANG_KEY = "jezyk";
  const CACHE_KEY = "tlumaczenia";

  const UI = {
    pl: {
      "nav.portfolio": "Portfolio",
      "nav.gear": "Oprogramowanie i sprzęt",
      "nav.contact": "Kontakt",
      "nav.label": "Strona",
      "lang.label": "Język",
      "home.portfolio": "Portfolio",
      "home.write": "Napisz",
      "home.more": "Czytaj więcej",
      "home.about": "O mnie",
      "portfolio.eyebrow": "Realizacje",
      "portfolio.title": "Portfolio",
      "portfolio.lead": "Wybrane prace z opisem i zdjęciami.",
      "portfolio.empty": "Realizacje pojawią się tutaj.",
      "portfolio.tabEmpty": "W tej zakładce nie ma jeszcze projektów.",
      "portfolio.all": "Wszystko",
      "portfolio.role": "Rola",
      "portfolio.roleAll": "Wszystkie role",
      "portfolio.sort": "Sortowanie",
      "portfolio.newest": "Od najnowszych",
      "portfolio.oldest": "Od najstarszych",
      "portfolio.filterEmpty": "Brak projektów dla wybranych filtrów.",
      "gear.eyebrow": "Warsztat",
      "gear.title": "Oprogramowanie i sprzęt",
      "gear.lead": "Programy i sprzęt, na których pracuję przy nagraniach.",
      "contact.eyebrow": "Kraków",
      "contact.title": "Kontakt",
      "contact.lead": "Napisz albo znajdź mnie w sieci.",
      "project.role": "Mój udział w projekcie:",
      "project.shared": "wspólnie z",
      "project.creators": "Twórcy:",
      "project.date": "Data wykonania projektu:",
      "project.place": "Miejsce projektu:",
      "project.link": "Sprawdź:",
      "project.back": "Wróć do portfolio",
      "project.missing": "Nie znaleziono projektu.",
      "gallery.prev": "Poprzednie zdjęcie",
      "gallery.next": "Następne zdjęcie",
      "gallery.close": "Zamknij podgląd",
      "ui.top": "Wróć na górę",
    },
    en: {
      "nav.portfolio": "Portfolio",
      "nav.gear": "Software and gear",
      "nav.contact": "Contact",
      "nav.label": "Site",
      "lang.label": "Language",
      "home.portfolio": "Portfolio",
      "home.write": "Write",
      "home.more": "Read more",
      "home.about": "About",
      "portfolio.eyebrow": "Work",
      "portfolio.title": "Portfolio",
      "portfolio.lead": "Selected work, with notes and images.",
      "portfolio.empty": "Work will appear here.",
      "portfolio.tabEmpty": "There are no projects in this section yet.",
      "portfolio.all": "All",
      "portfolio.role": "Role",
      "portfolio.roleAll": "All roles",
      "portfolio.sort": "Sort",
      "portfolio.newest": "Newest first",
      "portfolio.oldest": "Oldest first",
      "portfolio.filterEmpty": "No projects match the selected filters.",
      "gear.eyebrow": "Studio",
      "gear.title": "Software and gear",
      "gear.lead": "The software and gear I use for recordings.",
      "contact.eyebrow": "Kraków",
      "contact.title": "Contact",
      "contact.lead": "Write, or find me online.",
      "project.role": "My role on the project:",
      "project.shared": "together with",
      "project.creators": "Credits:",
      "project.date": "Project date:",
      "project.place": "Project location:",
      "project.link": "Check:",
      "project.back": "Back to portfolio",
      "project.missing": "Project not found.",
      "gallery.prev": "Previous photo",
      "gallery.next": "Next photo",
      "gallery.close": "Close preview",
      "ui.top": "Back to top",
    },
  };

  const MANUAL = {
    "Reżyseria dźwięku": "Sound direction",
    "Nagrywam, aranżuję i układam dźwięk. Gram na fortepianie i perkusji.":
      "I record, arrange, and shape sound. I play piano and drums.",
    "Gram w zespole Studio pod Lupą i w orkiestrze dętej. Zajmuję się nagraniem, aranżacją, reżyserią dźwięku i montażem.":
      "I play with the band Studio pod Lupą and in a brass orchestra. I work on recording, arrangement, sound direction, and editing.",
    "Osobno pracuję przy instalacjach sanitarnych.":
      "I also work on sanitary installations.",
    "Dźwięk i obraz": "Sound and picture",
    "Projekty": "Projects",
    "Oprogramowanie, którego używam": "Software I use",
    "Rejestratory": "Recorders",
    "Mikrofony": "Microphones",
    "Inne": "Other",
    "Dźwięk w filmie": "Sound for film",
    "Dźwięk w grach": "Sound for games",
    "Realizacje muzyczne": "Music productions",
    "Dźwięk na planie": "Production sound",
    "Kompozytor": "Composer",
    "Reżyser dźwięku": "Sound director",
    "Realizacja nagrania": "Recording",
    "mix": "Mix",
    "mastering": "Mastering",
    "W trakcie": "In progress",
    "Telefon": "Phone",
  };

  const KEEP = new Set([
    "Kacper Kiecana",
    "Kraków",
    "LinkedIn",
    "Instagram",
    "SoundCloud",
    "YouTube",
    "Spotify",
    "E-mail",
    "Reaper",
    "FL Studio",
    "DaVinci Resolve",
    "MuseScore",
    "Studio pod Lupą",
  ]);

  function lang() {
    return localStorage.getItem(LANG_KEY) === "en" ? "en" : "pl";
  }

  function setLang(next) {
    const value = next === "en" ? "en" : "pl";
    localStorage.setItem(LANG_KEY, value);
    document.documentElement.lang = value;
    document.dispatchEvent(new CustomEvent("jezyk"));
  }

  function ui(key) {
    return UI[lang()][key] || UI.pl[key] || key;
  }

  function readCache() {
    try {
      return JSON.parse(localStorage.getItem(CACHE_KEY) || "{}");
    } catch (error) {
      return {};
    }
  }

  function shouldKeep(text) {
    if (!text) return true;
    if (KEEP.has(text)) return true;
    if (text.includes("@") || text.startsWith("http") || text.startsWith("mailto:")) return true;
    if (/^[\d\s+().-]+$/.test(text)) return true;
    return false;
  }

  async function translate(text) {
    const source = String(text || "").trim();
    if (!source || lang() === "pl" || shouldKeep(source)) return source;
    if (MANUAL[source]) return MANUAL[source];
    const cache = readCache();
    if (cache[source]) return cache[source];
    try {
      const url =
        "https://api.mymemory.translated.net/get?q=" +
        encodeURIComponent(source) +
        "&langpair=pl|en";
      const response = await fetch(url);
      const data = await response.json();
      const translated = data && data.responseData && data.responseData.translatedText;
      if (translated && Number(data.responseStatus) === 200) {
        cache[source] = translated;
        localStorage.setItem(CACHE_KEY, JSON.stringify(cache));
        return translated;
      }
    } catch (error) {
      return source;
    }
    return source;
  }

  function applyChrome() {
    const current = lang();
    document.documentElement.lang = current;
    document.querySelectorAll("[data-i18n]").forEach((node) => {
      node.textContent = ui(node.getAttribute("data-i18n"));
    });
    document.querySelectorAll("[data-i18n-aria]").forEach((node) => {
      node.setAttribute("aria-label", ui(node.getAttribute("data-i18n-aria")));
    });
    const title = document.body.getAttribute("data-title-" + current);
    if (title) document.title = title;
    document.querySelectorAll("[data-set-lang]").forEach((button) => {
      button.setAttribute("aria-pressed", String(button.getAttribute("data-set-lang") === current));
    });
  }

  function bind() {
    document.querySelectorAll("[data-set-lang]").forEach((button) => {
      button.addEventListener("click", () => setLang(button.getAttribute("data-set-lang")));
    });
  }

  document.documentElement.lang = lang();
  return { lang, setLang, ui, translate, applyChrome, bind };
})();
