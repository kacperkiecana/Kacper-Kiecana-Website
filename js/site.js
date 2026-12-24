(async function () {
  const i18n = window.I18N;
  let profil = {};
  let kontakt = {};
  let projekty = [];
  let sprzet = [];
  let zakladki = [];
  let podpisy = {};
  let aktywnaZakladka = "wszystko";
  let aktywnaRola = "";
  let sortowanie = "najnowsze";
  let widok = "kafelki";
  let renderId = 0;
  let heroTimer = null;

  try {
    const response = await fetch("dane/tresc.json", { cache: "no-store" });
    const data = await response.json();
    profil = data.profil || {};
    kontakt = normalizeKontakt(data.kontakt);
    projekty = Array.isArray(data.projekty) ? data.projekty : [];
    sprzet = Array.isArray(data.sprzet) ? data.sprzet : [];
    zakladki = Array.isArray(data.zakladki) ? data.zakladki : [];
    podpisy = data.podpisy && typeof data.podpisy === "object" ? data.podpisy : {};
    const params = new URLSearchParams(location.search);
    const requestedTab = params.get("zakladka");
    aktywnaZakladka = zakladki.some((tab) => tab.id === requestedTab) ? requestedTab : "wszystko";
    aktywnaRola = params.get("rola") || "";
    sortowanie = params.get("sort") === "najstarsze" ? "najstarsze" : "najnowsze";
    const requestedView = params.get("widok");
    if (requestedView === "lista" || requestedView === "kafelki") widok = requestedView;
    else widok = localStorage.getItem("portfolio-widok") === "lista" ? "lista" : "kafelki";
  } catch (error) {
    profil = {};
  }

  i18n.bind();
  document.addEventListener("jezyk", render);
  render();
  reveal();

  async function render() {
    const id = ++renderId;
    closeLightbox();
    i18n.applyChrome();

    document.querySelectorAll("[data-name]").forEach((node) => {
      if (profil.imie) node.textContent = profil.imie;
    });

    const eyebrows = document.querySelectorAll("[data-eyebrow]");
    if (eyebrows.length && profil.rola && profil.miasto) {
      const role = await i18n.translate(profil.rola);
      if (id !== renderId) return;
      eyebrows.forEach((eyebrow) => {
        eyebrow.textContent = role + " · " + profil.miasto;
      });
    }

    renderHeroPhotos();

    const lead = document.querySelector("[data-lead]");
    if (lead) {
      if (profil.lead) {
        const html = await translateHtml(profil.lead);
        if (id !== renderId) return;
        lead.innerHTML = html;
      } else {
        lead.replaceChildren();
      }
    }

    const about = document.querySelector("[data-about]");
    if (about) {
      if (Array.isArray(profil.oMnie) && profil.oMnie.length) {
        const html = await translateHtml(profil.oMnie);
        if (id !== renderId) return;
        about.innerHTML = html;
      } else {
        about.replaceChildren();
      }
    }

    const pageLead = document.querySelector("[data-page-lead]");
    if (pageLead) {
      const key = pageLead.getAttribute("data-page-lead");
      const source = Object.prototype.hasOwnProperty.call(podpisy, key)
        ? String(podpisy[key] || "").trim()
        : pageLead.textContent.trim();
      if (source) {
        pageLead.hidden = false;
        pageLead.textContent = await i18n.translate(source);
        if (id !== renderId) return;
      } else {
        pageLead.hidden = true;
        pageLead.textContent = "";
      }
    }

    const mail = document.querySelector("[data-mail]");
    const emailItem = contactItems().find((item) => item.typ === "email");
    if (mail && emailItem) {
      mail.href = contactHref(emailItem);
      mail.textContent = emailItem.wartosc;
    }

    const contact = document.querySelector("[data-contact]");
    if (contact) {
      await renderContact(contact, id);
      if (id !== renderId) return;
    }

    const tabsRoot = document.querySelector("[data-zakladki]");
    if (tabsRoot) {
      tabsRoot.replaceChildren();
      const tabs = [{ id: "wszystko", nazwa: i18n.ui("portfolio.all") }, ...zakladki];
      for (const tab of tabs) {
        const button = document.createElement("button");
        button.type = "button";
        button.textContent = tab.id === "wszystko" ? tab.nazwa : await i18n.translate(tab.nazwa || "");
        if (id !== renderId) return;
        button.classList.toggle("is-on", tab.id === aktywnaZakladka);
        button.addEventListener("click", () => {
          aktywnaZakladka = tab.id;
          if (aktywnaRola && !rolesForTab(aktywnaZakladka).includes(aktywnaRola)) aktywnaRola = "";
          syncPortfolioUrl();
          render();
        });
        tabsRoot.append(button);
      }
    }

    const tools = document.querySelector("[data-portfolio-tools]");
    if (tools) {
      const roleSelect = tools.querySelector("[data-filtr-rola]");
      const sortSelect = tools.querySelector("[data-sortowanie]");
      const roles = rolesForTab(aktywnaZakladka);
      if (aktywnaRola && !roles.includes(aktywnaRola)) aktywnaRola = "";
      roleSelect.replaceChildren();
      const allRoles = document.createElement("option");
      allRoles.value = "";
      allRoles.textContent = i18n.ui("portfolio.roleAll");
      roleSelect.append(allRoles);
      for (const role of roles) {
        const option = document.createElement("option");
        option.value = role;
        option.textContent = await i18n.translate(role);
        if (id !== renderId) return;
        roleSelect.append(option);
      }
      roleSelect.value = aktywnaRola;
      sortSelect.value = sortowanie;
      roleSelect.onchange = () => {
        aktywnaRola = roleSelect.value;
        syncPortfolioUrl();
        render();
      };
      sortSelect.onchange = () => {
        sortowanie = sortSelect.value === "najstarsze" ? "najstarsze" : "najnowsze";
        syncPortfolioUrl();
        render();
      };
      tools.querySelectorAll("[data-widok]").forEach((button) => {
        const value = button.getAttribute("data-widok") === "lista" ? "lista" : "kafelki";
        button.classList.toggle("is-on", widok === value);
        button.setAttribute("aria-pressed", String(widok === value));
        button.onclick = () => {
          widok = value;
          localStorage.setItem("portfolio-widok", widok);
          syncPortfolioUrl();
          render();
        };
      });
    }

    const projectsRoot = document.querySelector("[data-projekty]");
    if (projectsRoot) {
      projectsRoot.replaceChildren();
      projectsRoot.classList.toggle("is-list", widok === "lista");
      const visible = visibleProjects();
      if (!visible.length) {
        const empty = document.createElement("p");
        empty.className = "empty";
        empty.textContent = i18n.ui(
          projekty.length ? (aktywnaRola ? "portfolio.filterEmpty" : "portfolio.tabEmpty") : "portfolio.empty",
        );
        projectsRoot.append(empty);
      }
      for (const project of visible) {
        const card = await projectPreview(project, id);
        if (id !== renderId) return;
        if (card) {
          projectsRoot.append(card);
          observe(card);
        }
      }
    }

    const featuredRoot = document.querySelector("[data-wyroznione]");
    if (featuredRoot) {
      featuredRoot.replaceChildren();
      const featured = projekty.filter((project) => project.przypiety).slice(0, 3);
      if (!featured.length) {
        const empty = document.createElement("p");
        empty.className = "empty";
        empty.textContent = i18n.ui("portfolio.empty");
        featuredRoot.append(empty);
      }
      for (const project of featured) {
        const card = await projectPreview(project, id);
        if (id !== renderId) return;
        if (card) {
          featuredRoot.append(card);
          observe(card);
        }
      }
    }

    const gearPreview = document.querySelector("[data-sprzet-skrot]");
    if (gearPreview) {
      gearPreview.replaceChildren();
      for (const group of sprzet) {
        const items = group.pozycje || [];
        const section = document.createElement("section");
        const heading = document.createElement("h2");
        const count = document.createElement("p");
        const list = document.createElement("ul");
        heading.textContent = await i18n.translate(group.grupa || "");
        if (id !== renderId) return;
        count.className = "gear-count";
        count.textContent = gearCountLabel(items.length);
        const shown = items.slice(0, 3);
        for (const item of shown) {
          const li = document.createElement("li");
          li.textContent = item;
          list.append(li);
        }
        section.className = "gear-card reveal";
        section.append(heading, count, list);
        const hidden = items.length - shown.length;
        if (hidden > 0) {
          const more = document.createElement("p");
          more.className = "gear-more";
          more.textContent = gearMoreLabel(hidden);
          section.append(more);
        }
        gearPreview.append(section);
      }
    }

    const contactPreview = document.querySelector("[data-kontakt-skrot]");
    if (contactPreview) {
      await renderContact(contactPreview, id);
      if (id !== renderId) return;
    }

    const detailRoot = document.querySelector("[data-projekt]");
    if (detailRoot) {
      await renderProjectPage(detailRoot, id);
      if (id !== renderId) return;
    }

    const gearRoot = document.querySelector("[data-sprzet]");
    if (gearRoot) {
      const groups = [];
      for (const group of sprzet) {
        groups.push({
          name: await i18n.translate(group.grupa),
          items: group.pozycje || [],
        });
        if (id !== renderId) return;
      }
      gearRoot.replaceChildren();
      for (const group of groups) {
        const section = document.createElement("section");
        const heading = document.createElement("h2");
        const list = document.createElement("ul");
        heading.textContent = group.name;
        for (const item of group.items) {
          const li = document.createElement("li");
          li.textContent = item;
          list.append(li);
        }
        section.className = "gear-card reveal";
        section.append(heading, list);
        gearRoot.append(section);
      }
    }

    reveal();
    document.dispatchEvent(new CustomEvent("site-rendered"));
  }

  function projectRoleRows(project) {
    if (Array.isArray(project.role) && project.role.some((item) => item && (item.rola || item.inni))) {
      return project.role
        .map((item) => ({
          rola: String((item && item.rola) || "").trim(),
          inni: String((item && item.inni) || "").trim(),
        }))
        .filter((item) => item.rola || item.inni);
    }
    return splitLegacyRoles(project.udzial);
  }

  function splitLegacyRoles(value) {
    const source = String(value || "").trim();
    if (!source) return [];
    const parts = [];
    let current = "";
    let depth = 0;
    for (let index = 0; index < source.length; index += 1) {
      const char = source[index];
      if (char === "(") depth += 1;
      if (char === ")") depth = Math.max(0, depth - 1);
      const rest = source.slice(index).toLowerCase();
      const separator = depth === 0 && (
        char === "," || char === ";" || char === "/" ||
        rest.startsWith(" oraz ") || rest.startsWith(" and ")
      );
      if (separator) {
        if (current.trim()) parts.push(parseLegacyRole(current));
        current = "";
        if (rest.startsWith(" oraz ")) index += 5;
        if (rest.startsWith(" and ")) index += 4;
        continue;
      }
      current += char;
    }
    if (current.trim()) parts.push(parseLegacyRole(current));
    return parts;
  }

  function parseLegacyRole(value) {
    const text = String(value || "").trim();
    const match = text.match(/^(.*?)\s*\((.*)\)\s*$/);
    if (match) return { rola: match[1].trim(), inni: match[2].trim() };
    return { rola: text, inni: "" };
  }

  function projectRoles(project) {
    return projectRoleRows(project).map((item) => item.rola).filter(Boolean);
  }

  async function formatProjectRole(project) {
    const parts = [];
    for (const item of projectRoleRows(project)) {
      const role = item.rola ? await i18n.translate(item.rola) : "";
      if (role) parts.push(role);
    }
    return parts.join(", ");
  }

  function sharedRoleNote(others) {
    const names = String(others || "").trim();
    if (!names) return "";
    const prefix = i18n.ui("project.shared");
    if (names.toLowerCase().startsWith(prefix.toLowerCase())) return names;
    return prefix + " " + names;
  }

  async function projectRoleDetails(project) {
    const rows = [];
    for (const item of projectRoleRows(project)) {
      rows.push({
        role: item.rola ? await i18n.translate(item.rola) : "",
        others: item.inni || "",
      });
    }
    return rows.filter((item) => item.role || item.others);
  }

  async function formatCreators(project) {
    const rows = Array.isArray(project.tworcy) ? project.tworcy : [];
    const lines = [];
    for (const item of rows) {
      const role = String((item && item.rola) || "").trim();
      const person = String((item && item.osoba) || "").trim();
      if (!role && !person) continue;
      lines.push({
        role: role ? await i18n.translate(role) : "",
        person,
      });
    }
    return lines;
  }

  function rolesForTab(tabId) {
    const source = tabId === "wszystko" ? projekty : projekty.filter((project) => project.zakladka === tabId);
    return [...new Set(source.flatMap(projectRoles))].sort((a, b) => a.localeCompare(b, "pl"));
  }

  function visibleProjects() {
    const filtered = projekty.filter((project) => {
      const tabOk = aktywnaZakladka === "wszystko" || !zakladki.length || project.zakladka === aktywnaZakladka;
      const roleOk = !aktywnaRola || projectRoles(project).includes(aktywnaRola);
      return tabOk && roleOk;
    });
    return filtered.sort((a, b) => {
      const left = projectDateValue(a);
      const right = projectDateValue(b);
      if (left == null && right == null) return 0;
      if (left == null) return 1;
      if (right == null) return -1;
      return sortowanie === "najstarsze" ? left - right : right - left;
    });
  }

  function projectDateValue(project) {
    const raw = String(project.data || "").trim();
    if (!raw) return null;
    const text = raw
      .toLowerCase()
      .normalize("NFD")
      .replace(/[\u0300-\u036f]/g, "");
    if (/(w trakcie|in progress|obecnie|current)/.test(text)) return Date.now();
    const iso = text.match(/\b((?:19|20)\d{2})-(\d{1,2})(?:-(\d{1,2}))?\b/);
    if (iso) return Date.UTC(Number(iso[1]), Number(iso[2]) - 1, Number(iso[3] || 1));
    const dmy = text.match(/\b(\d{1,2})[./-](\d{1,2})[./-]((?:19|20)\d{2})\b/);
    if (dmy) return Date.UTC(Number(dmy[3]), Number(dmy[2]) - 1, Number(dmy[1]));
    const yearMatch = text.match(/\b((?:19|20)\d{2})\b/);
    const year = yearMatch ? Number(yearMatch[1]) : null;
    const months = [];
    const names = {
      styczen: 1, stycznia: 1, january: 1,
      luty: 2, lutego: 2, february: 2,
      marzec: 3, marca: 3, march: 3,
      kwiecien: 4, kwietnia: 4, april: 4,
      maj: 5, maja: 5, may: 5,
      czerwiec: 6, czerwca: 6, june: 6,
      lipiec: 7, lipca: 7, july: 7,
      sierpien: 8, sierpnia: 8, august: 8,
      wrzesien: 9, wrzesnia: 9, september: 9,
      pazdziernik: 10, pazdziernika: 10, october: 10,
      listopad: 11, listopada: 11, november: 11,
      grudzien: 12, grudnia: 12, december: 12,
    };
    for (const [name, month] of Object.entries(names)) {
      if (new RegExp("\\b" + name + "\\b").test(text)) months.push(month);
    }
    if (year && months.length) return Date.UTC(year, Math.max(...months) - 1, 1);
    if (year) return Date.UTC(year, 0, 1);
    return null;
  }

  function syncPortfolioUrl() {
    if (!document.querySelector("[data-projekty]")) return;
    const url = new URL(location.href);
    if (aktywnaZakladka && aktywnaZakladka !== "wszystko") url.searchParams.set("zakladka", aktywnaZakladka);
    else url.searchParams.delete("zakladka");
    if (aktywnaRola) url.searchParams.set("rola", aktywnaRola);
    else url.searchParams.delete("rola");
    if (sortowanie === "najstarsze") url.searchParams.set("sort", "najstarsze");
    else url.searchParams.delete("sort");
    if (widok === "lista") url.searchParams.set("widok", "lista");
    else url.searchParams.delete("widok");
    history.replaceState(null, "", url);
  }

  async function translateHtml(value) {
    const html = Format.toEditorHtml(value);
    if (!html || i18n.lang() === "pl") return html;
    const wrap = document.createElement("div");
    wrap.innerHTML = html;
    const walker = document.createTreeWalker(wrap, NodeFilter.SHOW_TEXT);
    const nodes = [];
    while (walker.nextNode()) nodes.push(walker.currentNode);
    for (const node of nodes) {
      const original = node.textContent;
      const trimmed = original.trim();
      if (!trimmed) continue;
      const translated = await i18n.translate(trimmed);
      node.textContent = original.replace(trimmed, translated);
    }
    return wrap.innerHTML;
  }

  function gearCountLabel(count) {
    if (i18n.lang() === "en") return count === 1 ? "1 item" : count + " items";
    if (count === 1) return "1 pozycja";
    const mod10 = count % 10;
    const mod100 = count % 100;
    if (mod10 >= 2 && mod10 <= 4 && (mod100 < 12 || mod100 > 14)) return count + " pozycje";
    return count + " pozycji";
  }

  function gearMoreLabel(count) {
    if (i18n.lang() === "en") return count === 1 ? "and 1 more" : "and " + count + " more";
    if (count === 1) return "i 1 kolejna";
    const mod10 = count % 10;
    const mod100 = count % 100;
    if (mod10 >= 2 && mod10 <= 4 && (mod100 < 12 || mod100 > 14)) return "i " + count + " kolejne";
    return "i " + count + " kolejnych";
  }

  function normalizeKontakt(raw) {
    if (raw && Array.isArray(raw.pozycje)) return raw;
    const pozycje = [];
    if (raw && raw.email) {
      pozycje.push({ id: "kontakt-email", typ: "email", etykieta: "E-mail", wartosc: raw.email });
    }
    if (raw && raw.telefon) {
      pozycje.push({ id: "kontakt-telefon", typ: "telefon", etykieta: "Telefon", wartosc: raw.telefon });
    }
    if (raw && raw.linkedin) {
      pozycje.push({
        id: "kontakt-linkedin",
        typ: "linkedin",
        etykieta: raw.linkedinPodpis || "LinkedIn",
        wartosc: raw.linkedin,
      });
    }
    return { pozycje };
  }

  function contactItems() {
    return (kontakt.pozycje || []).filter((item) => String(item.wartosc || "").trim());
  }

  function contactHref(item) {
    const value = String(item.wartosc || "").trim();
    if (!value) return "";
    if (item.typ === "email") return value.startsWith("mailto:") ? value : "mailto:" + value;
    if (item.typ === "telefon") return "tel:" + value.replace(/\s+/g, "");
    if (/^https?:\/\//i.test(value)) return value;
    const handle = value.replace(/^@/, "");
    if (item.typ === "instagram") return "https://www.instagram.com/" + handle;
    if (item.typ === "soundcloud") return "https://soundcloud.com/" + handle;
    if (item.typ === "linkedin") return "https://www.linkedin.com/in/" + handle;
    if (item.typ === "youtube") return "https://www.youtube.com/" + handle;
    if (item.typ === "spotify") return "https://open.spotify.com/" + handle;
    if (value.includes(".")) return "https://" + value.replace(/^\/\//, "");
    return value;
  }

  function contactLabel(item) {
    if (item.typ === "email" || item.typ === "telefon") return item.wartosc;
    return item.etykieta || item.wartosc;
  }

  async function renderContact(root, id) {
    const items = [];
    for (const item of contactItems()) {
      items.push({
        item,
        label: await i18n.translate(contactLabel(item)),
      });
      if (id !== renderId) return;
    }
    root.replaceChildren();
    for (const entry of items) {
      root.append(contactLink(entry.item, entry.label));
    }
  }

  function contactLink(item, label) {
    const href = contactHref(item);
    const anchor = document.createElement("a");
    anchor.className = "contact-item reveal";
    anchor.href = href;
    const text = document.createElement("span");
    text.textContent = label;
    anchor.append(contactIcon(item.typ), text);
    if (href.startsWith("http")) {
      anchor.target = "_blank";
      anchor.rel = "noopener noreferrer";
    }
    return anchor;
  }

  function contactIcon(type) {
    const paths = {
      email: "M20 4H4c-1.1 0-2 .9-2 2v12c0 1.1.9 2 2 2h16c1.1 0 2-.9 2-2V6c0-1.1-.9-2-2-2zm0 4-8 5L4 8V6l8 5 8-5v2z",
      telefon: "M6.62 10.79a15.05 15.05 0 0 0 6.59 6.59l2.2-2.2a1 1 0 0 1 1.01-.24c1.12.37 2.33.57 3.58.57a1 1 0 0 1 1 1V20a1 1 0 0 1-1 1C10.4 21 3 13.6 3 4a1 1 0 0 1 1-1h3.5a1 1 0 0 1 1 1c0 1.25.2 2.46.57 3.58a1 1 0 0 1-.25 1.02l-2.2 2.19z",
      linkedin: "M19 3H5a2 2 0 0 0-2 2v14a2 2 0 0 0 2 2h14a2 2 0 0 0 2-2V5a2 2 0 0 0-2-2zM8.34 18.34H5.67V9.75h2.67v8.59zM7 8.57A1.55 1.55 0 1 1 7 5.47a1.55 1.55 0 0 1 0 3.1zm11.34 9.77h-2.67v-4.18c0-1-.02-2.28-1.39-2.28-1.39 0-1.6 1.09-1.6 2.21v4.25H9.99V9.75h2.56v1.17h.04c.36-.68 1.23-1.39 2.53-1.39 2.7 0 3.2 1.78 3.2 4.09v4.72z",
      instagram: "M7.5 3h9A4.5 4.5 0 0 1 21 7.5v9a4.5 4.5 0 0 1-4.5 4.5h-9A4.5 4.5 0 0 1 3 16.5v-9A4.5 4.5 0 0 1 7.5 3zm0 1.8A2.7 2.7 0 0 0 4.8 7.5v9a2.7 2.7 0 0 0 2.7 2.7h9a2.7 2.7 0 0 0 2.7-2.7v-9a2.7 2.7 0 0 0-2.7-2.7h-9zM12 8.2A3.8 3.8 0 1 1 12 15.8 3.8 3.8 0 0 1 12 8.2zm0 1.8A2 2 0 1 0 12 14a2 2 0 0 0 0-4zm4.55-3.05a1.05 1.05 0 1 1 0 2.1 1.05 1.05 0 0 1 0-2.1z",
      soundcloud: "M17.2 10.2c-.2 0-.4 0-.6.1C16.2 8.4 14.6 7 12.6 7c-1.5 0-2.8.8-3.5 2-.3-.1-.6-.2-.9-.2-1.6 0-2.9 1.2-3.1 2.7C3.8 11.8 3 12.8 3 14c0 1.4 1.1 2.5 2.5 2.5h11.7c1.5 0 2.8-1.2 2.8-2.8 0-1.5-1.2-2.7-2.8-2.7zM6.2 16.1H5.4v-3.3h.8v3.3zm1.5 0h-.8V12h.8v4.1zm1.5 0h-.8v-4.6h.8v4.6zm1.5 0h-.8V10.8h.8v5.3z",
      youtube: "M21.6 8.2a2.7 2.7 0 0 0-1.9-1.9C18 5.8 12 5.8 12 5.8s-6 0-7.7.5A2.7 2.7 0 0 0 2.4 8.2 28 28 0 0 0 2 12a28 28 0 0 0 .4 3.8 2.7 2.7 0 0 0 1.9 1.9c1.7.5 7.7.5 7.7.5s6 0 7.7-.5a2.7 2.7 0 0 0 1.9-1.9A28 28 0 0 0 22 12a28 28 0 0 0-.4-3.8ZM10.2 15.1V8.9L15.5 12l-5.3 3.1Z",
      spotify: "M12 3.5A8.5 8.5 0 1 0 12 20.5 8.5 8.5 0 0 0 12 3.5Zm3.9 12.26a.66.66 0 0 1-.9.22c-2.47-1.5-5.58-1.85-9.24-1.01a.66.66 0 1 1-.3-1.28c4-.92 7.44-.52 10.22 1.17.31.19.41.6.22.9Zm1.04-2.32a.82.82 0 0 1-1.13.27c-2.82-1.74-7.13-2.24-10.47-1.23a.82.82 0 1 1-.48-1.57c3.82-1.16 8.56-.6 11.8 1.4.39.24.51.75.28 1.13Zm.09-2.42C13.7 8.9 8.4 8.72 5.3 9.66a.99.99 0 1 1-.57-1.89c3.56-1.08 9.4-.87 13.1 1.33a.99.99 0 0 1-1 1.7Z",
      strona: "M12 3.5A8.5 8.5 0 1 0 12 20.5 8.5 8.5 0 0 0 12 3.5Zm6.7 7.75h-2.86a13.3 13.3 0 0 0-1.3-4.3 6.9 6.9 0 0 1 4.16 4.3ZM12 5.2c.7 1 1.5 2.86 1.86 6.05H10.14C10.5 8.06 11.3 6.2 12 5.2ZM5.3 12.75h2.86c.16 1.58.6 3.05 1.3 4.3A6.9 6.9 0 0 1 5.3 12.75Zm2.86-1.5H5.3A6.9 6.9 0 0 1 9.46 6.95a13.3 13.3 0 0 0-1.3 4.3ZM12 18.8c-.7-1-1.5-2.86-1.86-6.05h3.72C13.5 15.94 12.7 17.8 12 18.8Zm2.54-1.75c.7-1.25 1.14-2.72 1.3-4.3h2.86a6.9 6.9 0 0 1-4.16 4.3Z",
    };
    const svg = document.createElementNS("http://www.w3.org/2000/svg", "svg");
    svg.setAttribute("viewBox", "0 0 24 24");
    svg.setAttribute("aria-hidden", "true");
    svg.classList.add("contact-icon");
    const path = document.createElementNS("http://www.w3.org/2000/svg", "path");
    path.setAttribute("d", paths[type] || paths.strona);
    path.setAttribute("fill", "currentColor");
    svg.append(path);
    return svg;
  }

  async function projectPreview(project, id) {
    const title = await i18n.translate(project.tytul || "");
    const role = await formatProjectRole(project);
    const date = project.data ? await i18n.translate(project.data) : "";
    if (id !== renderId) return null;

    const link = document.createElement("a");
    link.className = "project-preview reveal";
    link.href = "prace/" + encodeURIComponent(project.id) + ".html";
    const media = document.createElement("span");
    media.className = "project-media";
    const images = projectMedia(project);
    if (images[0]) {
      media.append(mediaPreview(images[0], title));
    } else {
      const placeholder = document.createElement("img");
      placeholder.className = "preview-empty";
      placeholder.src = "img/brak-zdjecia.svg?v=analog";
      placeholder.alt = "";
      media.append(placeholder);
    }
    link.append(media);
    const heading = document.createElement("h2");
    heading.textContent = title;
    link.append(heading);
    if (role) {
      const meta = document.createElement("p");
      meta.className = "project-role";
      meta.textContent = role;
      link.append(meta);
    }
    if (date) {
      const when = document.createElement("p");
      when.className = "preview-date";
      when.textContent = date;
      link.append(when);
    }
    return link;
  }

  async function renderProjectPage(root, id) {
    const projectId = root.getAttribute("data-project-id") || new URLSearchParams(location.search).get("id");
    const project = projekty.find((item) => item.id === projectId);
    root.replaceChildren();
    if (!project) {
      const missing = document.createElement("p");
      missing.className = "empty";
      missing.textContent = i18n.ui("project.missing");
      root.append(missing);
      return;
    }

    const title = await i18n.translate(project.tytul || "");
    const description = project.opis ? await translateHtml(project.opis) : "";
    const roles = await projectRoleDetails(project);
    const creators = await formatCreators(project);
    const place = project.miejsce ? await i18n.translate(project.miejsce) : "";
    if (id !== renderId) return;

    document.title = title + " — " + (profil.imie || "Kacper Kiecana");

    const back = document.createElement("a");
    back.className = "back-link";
    back.href = project.zakladka
      ? "portfolio.html?zakladka=" + encodeURIComponent(project.zakladka)
      : "portfolio.html";
    back.textContent = i18n.ui("project.back");

    const heading = document.createElement("h1");
    heading.textContent = title;

    const images = projectMedia(project);
    root.append(back, heading);
    root.append(projectGallery(images.length ? images : ["img/brak-zdjecia.svg?v=analog"], title));
    if (description) {
      const text = document.createElement("div");
      text.className = "project-copy rich-text";
      text.innerHTML = description;
      root.append(text);
    }

    const facts = document.createElement("dl");
    facts.className = "project-facts";
    addFactRoles(facts, i18n.ui("project.role"), roles);
    addFactCreators(facts, i18n.ui("project.creators"), creators);
    addFact(facts, i18n.ui("project.date"), project.data || "");
    addFact(facts, i18n.ui("project.place"), place);
    addFactLinks(facts, i18n.ui("project.link"), projectLinks(project));
    if (facts.childElementCount) root.append(facts);
  }

  function projectGallery(images, title) {
    const gallery = document.createElement("div");
    gallery.className = "detail-gallery";
    const stage = document.createElement("button");
    stage.type = "button";
    stage.className = "gallery-stage";
    let featured = mediaPreview(images[0], title, false);
    stage.append(featured);
    stage.addEventListener("click", () => openLightbox(images, 0, title));
    gallery.append(stage);

    if (images.length > 1) {
      const thumbs = document.createElement("div");
      thumbs.className = "gallery-thumbs";
      images.forEach((src, index) => {
        const thumb = document.createElement("button");
        thumb.type = "button";
        thumb.className = "gallery-thumb";
        thumb.append(mediaPreview(src, "", true));
        thumb.addEventListener("click", () => {
          const next = mediaPreview(src, title, false);
          featured.replaceWith(next);
          featured = next;
          openLightbox(images, index, title);
        });
        thumbs.append(thumb);
      });
      gallery.append(thumbs);
    }
    return gallery;
  }

  function projectMedia(project) {
    return Array.isArray(project.zdjecia) ? project.zdjecia.filter(Boolean) : [];
  }

  function isVideoSrc(src) {
    return /\.(mp4|webm|mov)$/i.test(String(src || ""));
  }

  function mediaPreview(src, title, mutedThumb) {
    if (!isVideoSrc(src)) {
      const img = document.createElement("img");
      img.src = src;
      img.alt = title || "";
      return img;
    }
    const video = document.createElement("video");
    video.src = src;
    video.muted = true;
    video.playsInline = true;
    video.preload = "metadata";
    if (!mutedThumb) video.controls = false;
    return video;
  }

  function openLightbox(images, start, title) {
    closeLightbox();
    let index = start;
    const box = document.createElement("div");
    box.className = "lightbox";
    box.setAttribute("role", "dialog");
    box.setAttribute("aria-modal", "true");
    box.setAttribute("aria-label", title);

    const image = document.createElement("img");
    image.alt = title;
    const video = document.createElement("video");
    video.controls = true;
    video.playsInline = true;
    video.hidden = true;

    const prev = document.createElement("button");
    prev.type = "button";
    prev.className = "lightbox-nav prev";
    prev.setAttribute("aria-label", i18n.ui("gallery.prev"));
    prev.textContent = "‹";

    const next = document.createElement("button");
    next.type = "button";
    next.className = "lightbox-nav next";
    next.setAttribute("aria-label", i18n.ui("gallery.next"));
    next.textContent = "›";

    const close = document.createElement("button");
    close.type = "button";
    close.className = "lightbox-close";
    close.setAttribute("aria-label", i18n.ui("gallery.close"));
    close.textContent = "×";

    function show(nextIndex) {
      index = (nextIndex + images.length) % images.length;
      const src = images[index];
      image.classList.remove("is-shown");
      video.classList.remove("is-shown");
      if (isVideoSrc(src)) {
        image.hidden = true;
        video.hidden = false;
        video.src = src;
        video.classList.add("is-shown");
        video.play().catch(() => {});
      } else {
        video.pause();
        video.removeAttribute("src");
        video.hidden = true;
        image.hidden = false;
        image.src = src;
        image.classList.add("is-shown");
      }
    }

    prev.hidden = images.length < 2;
    next.hidden = images.length < 2;
    prev.addEventListener("click", (event) => {
      event.stopPropagation();
      show(index - 1);
    });
    next.addEventListener("click", (event) => {
      event.stopPropagation();
      show(index + 1);
    });
    close.addEventListener("click", closeLightbox);
    box.addEventListener("click", (event) => {
      if (event.target === box) closeLightbox();
    });

    function onKey(event) {
      if (event.key === "Escape") closeLightbox();
      if (event.key === "ArrowLeft") show(index - 1);
      if (event.key === "ArrowRight") show(index + 1);
    }

    box.tabIndex = -1;
    document.addEventListener("keydown", onKey);
    box.dataset.keys = "on";
    box._onKey = onKey;
    show(index);
    box.append(prev, image, video, next, close);
    document.body.append(box);
    document.body.classList.add("lightbox-open");
    close.focus();
  }

  function closeLightbox() {
    const box = document.querySelector(".lightbox");
    if (!box) return;
    const playing = box.querySelector("video");
    if (playing) playing.pause();
    if (box._onKey) document.removeEventListener("keydown", box._onKey);
    box.remove();
    document.body.classList.remove("lightbox-open");
  }

  function addFact(list, label, value) {
    if (!value) return;
    const row = document.createElement("div");
    const term = document.createElement("dt");
    const detail = document.createElement("dd");
    term.textContent = label;
    detail.textContent = value;
    row.append(term, detail);
    list.append(row);
  }

  function addFactRoles(list, label, rows) {
    if (!rows || !rows.length) return;
    const row = document.createElement("div");
    const term = document.createElement("dt");
    const detail = document.createElement("dd");
    const items = document.createElement("ul");
    term.textContent = label;
    rows.forEach((entry) => {
      const item = document.createElement("li");
      if (entry.role) {
        const role = document.createElement("span");
        role.className = "role-name";
        role.textContent = entry.role;
        item.append(role);
      }
      if (entry.others) {
        const shared = document.createElement("span");
        shared.className = "role-shared";
        shared.textContent = sharedRoleNote(entry.others);
        item.append(shared);
      }
      items.append(item);
    });
    detail.append(items);
    row.append(term, detail);
    list.append(row);
  }

  function addFactCreators(list, label, rows) {
    if (!rows || !rows.length) return;
    const row = document.createElement("div");
    const term = document.createElement("dt");
    const detail = document.createElement("dd");
    const items = document.createElement("ul");
    term.textContent = label;
    rows.forEach((entry) => {
      const item = document.createElement("li");
      if (entry.role) {
        const role = document.createElement("span");
        role.className = "role-name";
        role.textContent = entry.person ? entry.role + ": " : entry.role;
        item.append(role);
      }
      if (entry.person) {
        const person = document.createElement("span");
        person.className = "creator-name";
        person.textContent = entry.person;
        item.append(person);
      }
      items.append(item);
    });
    detail.append(items);
    row.append(term, detail);
    list.append(row);
  }

  function projectLinks(project) {
    const source = Array.isArray(project.linki) && project.linki.length
      ? project.linki
      : project.link
        ? [project.link]
        : [];
    return source.map((item) => String(item || "").trim()).filter(Boolean);
  }

  function addFactLinks(list, label, urls) {
    if (!urls.length) return;
    const row = document.createElement("div");
    const term = document.createElement("dt");
    const detail = document.createElement("dd");
    const wrap = document.createElement("div");
    term.textContent = label;
    wrap.className = "project-links";
    urls.forEach((url) => {
      const kind = linkKind(url);
      const anchor = document.createElement("a");
      anchor.href = url;
      anchor.target = "_blank";
      anchor.rel = "noopener noreferrer";
      anchor.className = "project-link project-link-" + kind;
      const label = document.createElement("span");
      label.textContent = linkLabel(url);
      anchor.append(linkIcon(kind), label);
      wrap.append(anchor);
    });
    detail.append(wrap);
    row.append(term, detail);
    list.append(row);
  }

  function linkKind(url) {
    const value = url.toLowerCase();
    if (value.includes("soundcloud.")) return "soundcloud";
    if (value.includes("spotify.")) return "spotify";
    if (value.includes("youtube.") || value.includes("youtu.be")) return "youtube";
    if (value.includes("vimeo.")) return "vimeo";
    if (value.includes("bandcamp.")) return "bandcamp";
    if (value.includes("instagram.")) return "instagram";
    return "strona";
  }

  function linkLabel(url) {
    const labels = {
      soundcloud: "SoundCloud",
      spotify: "Spotify",
      youtube: "YouTube",
      vimeo: "Vimeo",
      bandcamp: "Bandcamp",
      instagram: "Instagram",
    };
    return labels[linkKind(url)] || url;
  }

  function linkIcon(kind) {
    const svg = document.createElementNS("http://www.w3.org/2000/svg", "svg");
    svg.setAttribute("viewBox", "0 0 24 24");
    svg.setAttribute("aria-hidden", "true");
    svg.classList.add("project-link-icon");
    const addPath = (d, fill) => {
      const path = document.createElementNS("http://www.w3.org/2000/svg", "path");
      path.setAttribute("d", d);
      path.setAttribute("fill", fill);
      svg.append(path);
    };
    if (kind === "youtube") {
      addPath("M21.6 8.2a2.7 2.7 0 0 0-1.9-1.9C18 5.8 12 5.8 12 5.8s-6 0-7.7.5A2.7 2.7 0 0 0 2.4 8.2 28 28 0 0 0 2 12a28 28 0 0 0 .4 3.8 2.7 2.7 0 0 0 1.9 1.9c1.7.5 7.7.5 7.7.5s6 0 7.7-.5a2.7 2.7 0 0 0 1.9-1.9A28 28 0 0 0 22 12a28 28 0 0 0-.4-3.8Z", "#ff0033");
      addPath("M10.2 15.1V8.9L15.5 12l-5.3 3.1Z", "#ffffff");
      return svg;
    }
    if (kind === "spotify") {
      addPath("M12 3.5A8.5 8.5 0 1 0 12 20.5 8.5 8.5 0 0 0 12 3.5Z", "#1ed760");
      addPath("M15.9 15.76a.66.66 0 0 1-.9.22c-2.47-1.5-5.58-1.85-9.24-1.01a.66.66 0 1 1-.3-1.28c4-.92 7.44-.52 10.22 1.17.31.19.41.6.22.9Zm1.04-2.32a.82.82 0 0 1-1.13.27c-2.82-1.74-7.13-2.24-10.47-1.23a.82.82 0 1 1-.48-1.57c3.82-1.16 8.56-.6 11.8 1.4.39.24.51.75.28 1.13Zm.09-2.42C13.7 8.9 8.4 8.72 5.3 9.66a.99.99 0 1 1-.57-1.89c3.56-1.08 9.4-.87 13.1 1.33a.99.99 0 0 1-1 1.7Z", "#04140a");
      return svg;
    }
    const fills = {
      soundcloud: "#ff5500",
      vimeo: "#1ab7ea",
      bandcamp: "#1da0c3",
      instagram: "#e4405f",
      strona: "#d97724",
    };
    const paths = {
      soundcloud: "M17.2 10.2c-.2 0-.4 0-.6.1C16.2 8.4 14.6 7 12.6 7c-1.5 0-2.8.8-3.5 2-.3-.1-.6-.2-.9-.2-1.6 0-2.9 1.2-3.1 2.7C3.8 11.8 3 12.8 3 14c0 1.4 1.1 2.5 2.5 2.5h11.7c1.5 0 2.8-1.2 2.8-2.8 0-1.5-1.2-2.7-2.8-2.7zM6.2 16.1H5.4v-3.3h.8v3.3zm1.5 0h-.8V12h.8v4.1zm1.5 0h-.8v-4.6h.8v4.6zm1.5 0h-.8V10.8h.8v5.3z",
      vimeo: "M22 8.2c-.1 2.2-1.6 5.2-4.6 9-3.1 3.9-5.7 5.8-7.8 5.8-1.3 0-2.4-1.2-3.3-3.6L4.7 13c-.6-2.2-1.3-3.3-2-3.3-.2 0-.7.3-1.6 1L0 9.4c1-.9 2-1.8 3-2.7 1.4-1.2 2.4-1.8 3.1-1.9 1.6-.2 2.6 1 3 3.4.4 2.6.7 4.2.9 4.8.5 2.2 1 3.3 1.6 3.3.4 0 1.1-.7 2-2 .9-1.3 1.4-2.3 1.5-3 .1-1.1-.3-1.6-1.3-1.6-.5 0-1 .1-1.5.3.9-3.1 2.7-4.6 5.4-4.5 2 .1 2.9 1.3 2.8 3.7Z",
      bandcamp: "M3 6.5h18L16.5 17.5H3L7.5 6.5Z",
      instagram: "M7.5 3h9A4.5 4.5 0 0 1 21 7.5v9a4.5 4.5 0 0 1-4.5 4.5h-9A4.5 4.5 0 0 1 3 16.5v-9A4.5 4.5 0 0 1 7.5 3zm0 1.8A2.7 2.7 0 0 0 4.8 7.5v9a2.7 2.7 0 0 0 2.7 2.7h9a2.7 2.7 0 0 0 2.7-2.7v-9a2.7 2.7 0 0 0-2.7-2.7h-9zM12 8.2A3.8 3.8 0 1 1 12 15.8 3.8 3.8 0 0 1 12 8.2zm0 1.8A2 2 0 1 0 12 14a2 2 0 0 0 0-4zm4.55-3.05a1.05 1.05 0 1 1 0 2.1 1.05 1.05 0 0 1 0-2.1z",
      strona: "M12 3.5A8.5 8.5 0 1 0 12 20.5 8.5 8.5 0 0 0 12 3.5Zm6.7 7.75h-2.86a13.3 13.3 0 0 0-1.3-4.3 6.9 6.9 0 0 1 4.16 4.3ZM12 5.2c.7 1 1.5 2.86 1.86 6.05H10.14C10.5 8.06 11.3 6.2 12 5.2ZM5.3 12.75h2.86c.16 1.58.6 3.05 1.3 4.3A6.9 6.9 0 0 1 5.3 12.75Zm2.86-1.5H5.3A6.9 6.9 0 0 1 9.46 6.95a13.3 13.3 0 0 0-1.3 4.3ZM12 18.8c-.7-1-1.5-2.86-1.86-6.05h3.72C13.5 15.94 12.7 17.8 12 18.8Zm2.54-1.75c.7-1.25 1.14-2.72 1.3-4.3h2.86a6.9 6.9 0 0 1-4.16 4.3Z",
    };
    addPath(paths[kind] || paths.strona, fills[kind] || fills.strona);
    return svg;
  }

  function renderHeroPhotos() {
    const gallery = document.querySelector("[data-hero-zdjecia]");
    const wave = document.querySelector(".hero-wave");
    const hero = document.querySelector(".hero");
    if (heroTimer) {
      clearInterval(heroTimer);
      heroTimer = null;
    }
    if (!gallery) return;
    const photos = Array.isArray(profil.zdjecia) ? profil.zdjecia.filter(Boolean) : [];
    gallery.replaceChildren();
    if (!photos.length) {
      gallery.hidden = true;
      gallery.classList.remove("is-ready");
      if (wave) wave.hidden = true;
      if (hero) hero.classList.add("is-text-only");
      return;
    }
    gallery.hidden = false;
    gallery.classList.add("is-ready");
    if (wave) wave.hidden = true;
    if (hero) hero.classList.remove("is-text-only");
    photos.forEach((src, index) => {
      const img = document.createElement("img");
      img.src = src;
      img.alt = "";
      img.classList.toggle("is-on", index === 0);
      gallery.append(img);
    });
    if (photos.length < 2 || window.matchMedia("(prefers-reduced-motion: reduce)").matches) return;
    let current = 0;
    heroTimer = setInterval(() => {
      const images = gallery.querySelectorAll("img");
      if (images.length < 2) return;
      images[current].classList.remove("is-on");
      current = (current + 1) % images.length;
      images[current].classList.add("is-on");
    }, 3000);
  }

  function reveal() {
    document.querySelectorAll(".reveal").forEach(observe);
  }

  function observe(node) {
    if (node.classList.contains("is-in")) return;
    const rect = node.getBoundingClientRect();
    const visible = rect.bottom > 0 && rect.top < window.innerHeight;
    if (!("IntersectionObserver" in window) || window.matchMedia("(prefers-reduced-motion: reduce)").matches || visible) {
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
      { threshold: 0.08, rootMargin: "0px 0px -6% 0px" },
    );
    watcher.observe(node);
  }
})();
