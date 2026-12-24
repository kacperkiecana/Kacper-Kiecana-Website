(function () {
  const status = document.getElementById("status");
  const loginScreen = document.getElementById("login-screen");
  const panelShell = document.getElementById("panel-shell");
  const loginForm = document.getElementById("login-form");
  const loginLead = document.getElementById("login-lead");
  const loginError = document.getElementById("login-error");
  const loginSubmit = document.getElementById("login-submit");
  const loginPassword = document.getElementById("login-password");
  const loginRepeat = document.getElementById("login-repeat");
  const loginCurrent = document.getElementById("login-current");
  const loginRepeatWrap = document.getElementById("login-repeat-wrap");
  const loginCurrentWrap = document.getElementById("login-current-wrap");
  let data = null;
  let currentId = null;
  let currentTab = null;
  let replacePinnedId = null;
  let csrf = "";
  let loginMode = "login";
  let panelReady = false;

  const titles = {
    start: ["Strona główna", "Teksty na starcie"],
    kontakt: ["Kontakt", "Pozycje i odnośniki"],
    sprzet: ["Oprogramowanie i sprzęt", "Grupy i pozycje"],
    portfolio: ["Portfolio", "Projekty, zdjęcia i odnośniki"],
  };

  document.querySelectorAll("[data-view]").forEach((button) => {
    button.addEventListener("click", () => show(button.dataset.view));
  });
  document.querySelectorAll("[data-save]").forEach((button) => {
    button.addEventListener("click", saveAll);
  });
  document.getElementById("add-group").addEventListener("click", () => {
    data.sprzet.push({ grupa: "", pozycje: [""] });
    renderGear();
  });
  document.getElementById("add-contact").addEventListener("click", () => {
    collect();
    if (!data.kontakt || !Array.isArray(data.kontakt.pozycje)) {
      data.kontakt = { pozycje: [] };
    }
    data.kontakt.pozycje.push({
      id: "kontakt-" + Date.now(),
      typ: "strona",
      etykieta: "",
      wartosc: "",
    });
    renderContact();
  });
  document.getElementById("add-project").addEventListener("click", addProject);
  document.getElementById("add-role").addEventListener("click", () => {
    const project = currentProject();
    if (!project) return;
    readProjectForm(project);
    project.role.push({ rola: "", inni: "" });
    renderRoles(project);
  });
  document.getElementById("add-creator").addEventListener("click", () => {
    const project = currentProject();
    if (!project) return;
    readProjectForm(project);
    project.tworcy.push({ rola: "", osoba: "" });
    renderCreators(project);
  });
  document.getElementById("add-link").addEventListener("click", () => {
    const project = currentProject();
    if (!project) return;
    project.linki = [...document.querySelectorAll("#link-list [data-link]")].map((input) => input.value.trim());
    project.linki.push("");
    renderLinks(project);
  });
  document.getElementById("add-tab").addEventListener("click", addTab);
  document.getElementById("rename-tab").addEventListener("click", renameTab);
  document.getElementById("delete-tab").addEventListener("click", deleteTab);
  document.getElementById("project-form").addEventListener("submit", (event) => {
    event.preventDefault();
    saveProject();
  });
  document.getElementById("przypiety").addEventListener("change", onPinToggle);
  document.getElementById("pin-swap-cancel").addEventListener("click", cancelPinSwap);
  document.getElementById("copy-project").addEventListener("click", copyProject);
  document.getElementById("delete-project").addEventListener("click", deleteProject);
  document.getElementById("photos").addEventListener("change", uploadPhotos);
  document.getElementById("start-photos").addEventListener("change", uploadStartPhotos);
  document.querySelectorAll(".editor").forEach((editor) => {
    Format.bindEditor(editor.querySelector("[data-editor-bar]"), editor.querySelector(".editor-area"));
  });
  loginForm.addEventListener("submit", submitLogin);
  document.getElementById("login-cancel").addEventListener("click", () => enterPanel());
  document.getElementById("logout").addEventListener("click", logout);
  document.getElementById("show-password").addEventListener("click", () => showLogin("change"));

  boot();

  async function boot() {
    try {
      const session = await readSession();
      if (session.zalogowany) {
        csrf = session.csrf || "";
        await enterPanel();
        return;
      }
      showLogin(session.wymagaUstawienia ? "setup" : "login", session);
    } catch (error) {
      showLogin("login");
      loginError.textContent = "Panel działa tylko przy uruchomionym serwerze strony.";
    }
  }

  async function readSession() {
    const response = await fetch("/api/sesja", { credentials: "same-origin" });
    if (!response.ok) throw new Error("session");
    return response.json();
  }

  function showLogin(mode, session) {
    loginMode = mode;
    document.body.classList.add("is-login");
    loginScreen.hidden = false;
    panelShell.hidden = true;
    window.scrollTo(0, 0);
    loginError.textContent = "";
    loginPassword.value = "";
    loginRepeat.value = "";
    loginCurrent.value = "";
    const setup = mode === "setup";
    const change = mode === "change";
    loginRepeatWrap.hidden = !setup && !change;
    loginCurrentWrap.hidden = !change;
    document.getElementById("login-cancel").hidden = !change;
    loginRepeat.required = setup || change;
    loginCurrent.required = change;
    loginPassword.autocomplete = setup || change ? "new-password" : "current-password";
    if (setup) {
      loginLead.textContent = session && session.moznaUstawic === false
        ? "Hasło panelu trzeba najpierw ustawić na komputerze, na którym stoi strona."
        : "Ustaw hasło panelu. Będzie potrzebne przy każdym logowaniu.";
      loginSubmit.textContent = "Ustaw hasło";
      loginSubmit.disabled = Boolean(session && session.moznaUstawic === false);
    } else if (change) {
      loginLead.textContent = "Podaj obecne hasło i ustaw nowe.";
      loginSubmit.textContent = "Zapisz nowe hasło";
      loginSubmit.disabled = false;
    } else {
      loginLead.textContent = "Zaloguj się, żeby edytować stronę.";
      loginSubmit.textContent = "Zaloguj się";
      loginSubmit.disabled = false;
    }
    (change ? loginCurrent : loginPassword).focus();
  }

  async function enterPanel() {
    document.body.classList.remove("is-login");
    loginScreen.hidden = true;
    panelShell.hidden = false;
    if (!panelReady) {
      panelReady = true;
    }
    await load();
  }

  async function submitLogin(event) {
    event.preventDefault();
    loginError.textContent = "";
    const password = loginPassword.value;
    const repeat = loginRepeat.value;
    try {
      let response;
      if (loginMode === "setup") {
        response = await fetch("/api/haslo", {
          method: "POST",
          credentials: "same-origin",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ haslo: password, powtorz: repeat }),
        });
      } else if (loginMode === "change") {
        response = await api("/api/haslo-zmiana", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ stare: loginCurrent.value, haslo: password, powtorz: repeat }),
        });
      } else {
        response = await fetch("/api/logowanie", {
          method: "POST",
          credentials: "same-origin",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ haslo: password }),
        });
      }
      const result = await response.json();
      if (!response.ok) {
        loginError.textContent = result.blad || "Nie udało się zalogować.";
        return;
      }
      csrf = result.csrf || "";
      loginPassword.value = "";
      loginRepeat.value = "";
      loginCurrent.value = "";
      await enterPanel();
    } catch (error) {
      loginError.textContent = "Nie udało się połączyć z serwerem.";
    }
  }

  async function logout() {
    try {
      await api("/api/wylogowanie", { method: "POST" });
    } catch (error) {
      /* sesja i tak znika po stronie przeglądarki po ponownym wejściu */
    }
    csrf = "";
    data = null;
    showLogin("login");
  }

  async function api(url, options = {}) {
    const headers = Object.assign({}, options.headers || {});
    if (csrf && options.method && options.method !== "GET") {
      headers["X-CSRF-Token"] = csrf;
    }
    const response = await fetch(url, Object.assign({}, options, {
      credentials: "same-origin",
      headers,
    }));
    if (response.status === 401 || response.status === 403) {
      csrf = "";
      showLogin("login");
      loginError.textContent = "Sesja wygasła. Zaloguj się ponownie.";
    }
    return response;
  }

  async function load() {
    const response = await api("/api/tresc");
    if (!response.ok) {
      setStatus("Panel działa tylko przy uruchomionym serwerze strony.");
      return;
    }
    data = await response.json();
    if (!Array.isArray(data.zakladki)) data.zakladki = [];
    if (!Array.isArray(data.projekty)) data.projekty = [];
    data.projekty.forEach(normalizeProject);
    data.kontakt = normalizeKontakt(data.kontakt);
    if (!Array.isArray(data.profil.zdjecia)) data.profil.zdjecia = [];
    if (!data.podpisy || typeof data.podpisy !== "object") data.podpisy = {};
    currentTab = data.zakladki[0] ? data.zakladki[0].id : null;
    fillStart();
    fillLeads();
    renderContact();
    renderGear();
    renderTabs();
    renderProjects();
  }

  function show(view) {
    document.querySelectorAll("[data-view]").forEach((button) => {
      button.classList.toggle("is-on", button.dataset.view === view);
    });
    document.querySelectorAll("[data-panel]").forEach((panel) => {
      panel.hidden = panel.dataset.panel !== view;
    });
    document.getElementById("view-kicker").textContent = titles[view][0];
    document.getElementById("view-title").textContent = titles[view][1];
  }

  function fillStart() {
    document.getElementById("imie").value = data.profil.imie || "";
    document.getElementById("miasto").value = data.profil.miasto || "";
    document.getElementById("rola").value = data.profil.rola || "";
    document.getElementById("lead").innerHTML = Format.toEditorHtml(data.profil.lead || "");
    document.getElementById("o-mnie").innerHTML = Format.toEditorHtml(data.profil.oMnie || []);
    renderStartPhotos();
  }

  function fillLeads() {
    const podpisy = data.podpisy || {};
    document.getElementById("portfolio-podpis").value = podpisy.portfolio || "";
    document.getElementById("sprzet-podpis").value = podpisy.sprzet || "";
    document.getElementById("kontakt-podpis").value = podpisy.kontakt || "";
  }

  function renderStartPhotos() {
    const root = document.getElementById("start-photo-list");
    root.replaceChildren();
    (data.profil.zdjecia || []).forEach((src) => {
      const box = document.createElement("div");
      box.className = "photo";
      const img = document.createElement("img");
      img.src = src;
      img.alt = "";
      const remove = document.createElement("button");
      remove.type = "button";
      remove.textContent = "Usuń";
      remove.addEventListener("click", () => removeStartPhoto(src));
      box.append(img, remove);
      root.append(box);
    });
  }

  async function uploadStartPhotos(event) {
    const files = [...event.target.files];
    event.target.value = "";
    if (!files.length) return;
    collect();
    if (!Array.isArray(data.profil.zdjecia)) data.profil.zdjecia = [];
    for (const file of files) {
      const response = await api("/api/zdjecie?miejsce=start", {
        method: "POST",
        headers: {
          "Content-Type": file.type || "application/octet-stream",
          "X-Filename": file.name,
        },
        body: file,
      });
      const result = await response.json();
      if (!response.ok) {
        setStatus(result.blad || "Nie udało się dodać zdjęcia.");
        return;
      }
      data.profil.zdjecia.push(result.sciezka);
    }
    renderStartPhotos();
    await saveAll();
  }

  async function removeStartPhoto(src) {
    collect();
    await api("/api/zdjecie/usun", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ sciezka: src }),
    });
    data.profil.zdjecia = (data.profil.zdjecia || []).filter((item) => item !== src);
    renderStartPhotos();
    await saveAll();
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

  const CONTACT_TYPES = [
    ["email", "E-mail"],
    ["telefon", "Telefon"],
    ["linkedin", "LinkedIn"],
    ["instagram", "Instagram"],
    ["soundcloud", "SoundCloud"],
    ["youtube", "YouTube"],
    ["spotify", "Spotify"],
    ["strona", "Inna strona"],
  ];

  function renderContact() {
    const root = document.getElementById("kontakt-list");
    root.replaceChildren();
    (data.kontakt.pozycje || []).forEach((item, index) => {
      const box = document.createElement("div");
      box.className = "contact-item";
      box.innerHTML = `
        <label>Rodzaj
          <select data-contact-type></select>
        </label>
        <label>Podpis <input data-contact-label /></label>
        <label>Adres, numer albo link <input data-contact-value /></label>
        <button type="button" class="danger">Usuń pozycję</button>
      `;
      const select = box.querySelector("[data-contact-type]");
      CONTACT_TYPES.forEach(([value, label]) => {
        const option = document.createElement("option");
        option.value = value;
        option.textContent = label;
        option.selected = item.typ === value;
        select.append(option);
      });
      box.querySelector("[data-contact-label]").value = item.etykieta || "";
      box.querySelector("[data-contact-value]").value = item.wartosc || "";
      box.querySelector("button").addEventListener("click", () => {
        collect();
        data.kontakt.pozycje.splice(index, 1);
        renderContact();
      });
      root.append(box);
    });
  }

  function collect() {
    data.profil.imie = document.getElementById("imie").value.trim();
    data.profil.miasto = document.getElementById("miasto").value.trim();
    data.profil.rola = document.getElementById("rola").value.trim();
    data.profil.lead = Format.sanitize(document.getElementById("lead").innerHTML);
    data.profil.oMnie = [Format.sanitize(document.getElementById("o-mnie").innerHTML)].filter(Boolean);
    data.podpisy = {
      portfolio: document.getElementById("portfolio-podpis").value.trim(),
      sprzet: document.getElementById("sprzet-podpis").value.trim(),
      kontakt: document.getElementById("kontakt-podpis").value.trim(),
    };
    data.kontakt = {
      pozycje: [...document.querySelectorAll("#kontakt-list .contact-item")].map((box, index) => ({
        id: (data.kontakt.pozycje[index] && data.kontakt.pozycje[index].id) || "kontakt-" + Date.now() + "-" + index,
        typ: box.querySelector("[data-contact-type]").value,
        etykieta: box.querySelector("[data-contact-label]").value.trim(),
        wartosc: box.querySelector("[data-contact-value]").value.trim(),
      })),
    };
    data.sprzet = [...document.querySelectorAll(".group")].map((group) => ({
      grupa: group.querySelector("[data-group]").value.trim(),
      pozycje: group.querySelector("[data-items]").value.split("\n").map((line) => line.trim()).filter(Boolean),
    }));
  }

  function renderGear() {
    const root = document.getElementById("sprzet-list");
    root.replaceChildren();
    data.sprzet.forEach((group, index) => {
      const box = document.createElement("div");
      box.className = "group";
      box.innerHTML = `
        <label>Nazwa grupy <input data-group /></label>
        <label>Pozycje, jedna w linii <textarea data-items rows="5"></textarea></label>
        <button type="button" class="danger">Usuń grupę</button>
      `;
      box.querySelector("[data-group]").value = group.grupa || "";
      box.querySelector("[data-items]").value = (group.pozycje || []).join("\n");
      box.querySelector("button").addEventListener("click", () => {
        data.sprzet.splice(index, 1);
        renderGear();
      });
      root.append(box);
    });
  }

  function renderTabs() {
    const root = document.getElementById("tab-list");
    root.replaceChildren();
    data.zakladki.forEach((tab) => {
      const button = document.createElement("button");
      button.type = "button";
      button.textContent = tab.nazwa || "Bez nazwy";
      button.classList.toggle("is-on", tab.id === currentTab);
      button.addEventListener("click", () => selectTab(tab.id));
      root.append(button);
    });
    const manage = document.getElementById("tab-manage");
    const tab = data.zakladki.find((item) => item.id === currentTab);
    manage.hidden = !tab;
    if (tab) document.getElementById("tab-rename").value = tab.nazwa || "";
    document.getElementById("add-project").hidden = !tab;
  }

  function selectTab(id) {
    currentTab = id;
    currentId = null;
    document.getElementById("project-form").hidden = true;
    renderTabs();
    renderProjects();
  }

  async function addTab() {
    const name = document.getElementById("tab-name").value.trim();
    if (!name) {
      setStatus("Zakładka potrzebuje nazwy.");
      return;
    }
    const tab = { id: "zakladka-" + Date.now(), nazwa: name };
    data.zakladki.push(tab);
    document.getElementById("tab-name").value = "";
    currentTab = tab.id;
    currentId = null;
    document.getElementById("project-form").hidden = true;
    renderTabs();
    renderProjects();
    await saveAll();
  }

  async function renameTab() {
    const tab = data.zakladki.find((item) => item.id === currentTab);
    const name = document.getElementById("tab-rename").value.trim();
    if (!tab) return;
    if (!name) {
      setStatus("Zakładka potrzebuje nazwy.");
      return;
    }
    tab.nazwa = name;
    renderTabs();
    await saveAll();
  }

  async function deleteTab() {
    const tab = data.zakladki.find((item) => item.id === currentTab);
    if (!tab) return;
    const used = data.projekty.some((project) => project.zakladka === tab.id);
    if (used) {
      setStatus("Najpierw przenieś albo usuń projekty z tej zakładki.");
      return;
    }
    if (!confirm("Usunąć tę zakładkę?")) return;
    data.zakladki = data.zakladki.filter((item) => item.id !== tab.id);
    currentTab = data.zakladki[0] ? data.zakladki[0].id : null;
    renderTabs();
    renderProjects();
    await saveAll();
  }

  function fillTabSelect(selected) {
    const select = document.getElementById("zakladka");
    select.replaceChildren();
    data.zakladki.forEach((tab) => {
      const option = document.createElement("option");
      option.value = tab.id;
      option.textContent = tab.nazwa || "Bez nazwy";
      option.selected = tab.id === selected;
      select.append(option);
    });
  }

  function renderProjects() {
    const root = document.getElementById("project-list");
    root.replaceChildren();
    data.projekty
      .filter((project) => !currentTab || project.zakladka === currentTab)
      .forEach((project) => {
        const button = document.createElement("button");
        button.type = "button";
        button.textContent = project.tytul || "Bez tytułu";
        button.classList.toggle("is-on", project.id === currentId);
        button.addEventListener("click", () => openProject(project.id));
        root.append(button);
      });
  }

  function addProject() {
    if (!currentTab) {
      setStatus("Najpierw dodaj zakładkę.");
      return;
    }
    const id = "projekt-" + Date.now();
    const project = {
      id,
      zakladka: currentTab,
      tytul: "",
      opis: "",
      udzial: "",
      role: [{ rola: "", inni: "" }],
      tworcy: [],
      data: "",
      miejsce: "",
      link: "",
      linki: [""],
      zdjecia: [],
      przypiety: false,
    };
    data.projekty.unshift(project);
    openProject(id);
    renderProjects();
  }

  async function copyProject() {
    const source = currentProject();
    if (!source) return;
    readProjectForm(source);
    const id = "projekt-" + Date.now();
    const copy = {
      id,
      zakladka: source.zakladka || currentTab,
      tytul: source.tytul ? source.tytul + " (kopia)" : "",
      opis: source.opis || "",
      udzial: source.udzial || "",
      role: (source.role || []).map((item) => ({ rola: item.rola || "", inni: item.inni || "" })),
      tworcy: (source.tworcy || []).map((item) => ({ rola: item.rola || "", osoba: item.osoba || "" })),
      data: source.data || "",
      miejsce: source.miejsce || "",
      link: source.link || "",
      linki: [...(source.linki || [])],
      zdjecia: [],
      przypiety: false,
    };
    if (!copy.role.length) copy.role = [{ rola: "", inni: "" }];
    if (!copy.linki.length) copy.linki = [""];
    data.projekty.unshift(copy);
    currentTab = copy.zakladka || currentTab;
    openProject(id);
    let photosOk = true;
    for (const src of source.zdjecia || []) {
      try {
        const fileResponse = await fetch(src);
        if (!fileResponse.ok) throw new Error("plik");
        const blob = await fileResponse.blob();
        const filename = src.split("/").pop() || "zdjecie.jpg";
        const response = await api("/api/zdjecie?projekt=" + encodeURIComponent(id), {
          method: "POST",
          headers: {
            "Content-Type": blob.type || "application/octet-stream",
            "X-Filename": filename,
          },
          body: blob,
        });
        const result = await response.json();
        if (!response.ok) throw new Error(result.blad || "plik");
        copy.zdjecia.push(result.sciezka);
      } catch (error) {
        photosOk = false;
      }
    }
    renderPhotos(copy);
    const saved = await saveAll();
    if (!saved) return;
    setStatus(
      photosOk
        ? "Skopiowano projekt. Zmień szczegóły i zapisz, jeśli coś poprawisz."
        : "Projekt skopiowany, ale nie udało się skopiować wszystkich zdjęć.",
    );
  }

  function openProject(id) {
    currentId = id;
    const project = data.projekty.find((item) => item.id === id);
    const form = document.getElementById("project-form");
    form.hidden = !project;
    if (!project) return;
    document.getElementById("tytul").value = project.tytul || "";
    document.getElementById("opis").innerHTML = Format.toEditorHtml(project.opis || "");
    document.getElementById("data").value = project.data || "";
    renderRoles(project);
    renderCreators(project);
    renderLinks(project);
    document.getElementById("miejsce").value = project.miejsce || "";
    document.getElementById("przypiety").checked = Boolean(project.przypiety);
    replacePinnedId = null;
    hidePinSwap();
    fillTabSelect(project.zakladka || currentTab);
    renderPhotos(project);
    renderProjects();
  }

  function renderPhotos(project) {
    const root = document.getElementById("photo-list");
    root.replaceChildren();
    (project.zdjecia || []).forEach((src) => {
      const box = document.createElement("div");
      box.className = "photo";
      const media = isVideoSrc(src) ? document.createElement("video") : document.createElement("img");
      media.src = src;
      if (media.tagName === "VIDEO") {
        media.muted = true;
        media.playsInline = true;
        media.preload = "metadata";
      } else {
        media.alt = "";
      }
      const remove = document.createElement("button");
      remove.type = "button";
      remove.textContent = "Usuń";
      remove.addEventListener("click", () => removePhoto(src));
      box.append(media, remove);
      root.append(box);
    });
  }

  function currentProject() {
    return data.projekty.find((item) => item.id === currentId);
  }

  function readProjectForm(project) {
    project.tytul = document.getElementById("tytul").value.trim();
    project.opis = Format.sanitize(document.getElementById("opis").innerHTML);
    project.role = [...document.querySelectorAll("#role-list .role-item")].map((box) => ({
      rola: box.querySelector("[data-role]").value.trim(),
      inni: box.querySelector("[data-role-others]").value.trim(),
    })).filter((item) => item.rola || item.inni);
    project.tworcy = [...document.querySelectorAll("#creator-list .creator-item")].map((box) => ({
      rola: box.querySelector("[data-creator-role]").value.trim(),
      osoba: box.querySelector("[data-creator-name]").value.trim(),
    })).filter((item) => item.rola || item.osoba);
    project.udzial = formatUdzial(project.role);
    project.data = document.getElementById("data").value.trim();
    project.miejsce = document.getElementById("miejsce").value.trim();
    project.linki = [...document.querySelectorAll("#link-list [data-link]")]
      .map((input) => input.value.trim())
      .filter(Boolean);
    project.link = project.linki[0] || "";
    project.zakladka = document.getElementById("zakladka").value || currentTab;
    project.przypiety = document.getElementById("przypiety").checked;
  }

  async function saveProject() {
    const project = currentProject();
    if (!project) return;
    readProjectForm(project);
    if (!project.tytul) {
      setStatus("Projekt potrzebuje tytułu.");
      return;
    }
    if (project.przypiety) {
      const pinned = otherPinned(project.id);
      if (pinned.length >= 3) {
        const replacement = pinned.find((item) => item.id === replacePinnedId);
        if (!replacement) {
          showPinSwap(pinned);
          setStatus("Wybierz projekt, który ma ustąpić miejsca na stronie głównej.");
          return;
        }
        replacement.przypiety = false;
      }
    } else {
      replacePinnedId = null;
      hidePinSwap();
    }
    await saveAll();
    replacePinnedId = null;
    hidePinSwap();
    currentTab = project.zakladka;
    renderTabs();
    renderProjects();
  }

  async function uploadPhotos(event) {
    const project = currentProject();
    const files = [...event.target.files];
    event.target.value = "";
    if (!project || !files.length) return;
    readProjectForm(project);
    for (const file of files) {
      const response = await api("/api/zdjecie?projekt=" + encodeURIComponent(project.id), {
        method: "POST",
        headers: {
          "Content-Type": file.type || "application/octet-stream",
          "X-Filename": file.name,
        },
        body: file,
      });
      const result = await response.json();
      if (!response.ok) {
        setStatus(result.blad || "Nie udało się dodać pliku.");
        return;
      }
      project.zdjecia.push(result.sciezka);
    }
    renderPhotos(project);
    await saveAll();
  }

  function photoUsedElsewhere(src, projectId) {
    return data.projekty.some((project) => project.id !== projectId && (project.zdjecia || []).includes(src));
  }

  async function removePhoto(src) {
    const project = currentProject();
    if (!project) return;
    if (!photoUsedElsewhere(src, project.id)) {
      await api("/api/zdjecie/usun", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ sciezka: src }),
      });
    }
    project.zdjecia = project.zdjecia.filter((item) => item !== src);
    renderPhotos(project);
    await saveAll();
  }

  async function deleteProject() {
    const project = currentProject();
    if (!project) return;
    if (!confirm("Usunąć ten projekt z portfolio?")) return;
    for (const src of project.zdjecia || []) {
      if (photoUsedElsewhere(src, project.id)) continue;
      await api("/api/zdjecie/usun", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ sciezka: src }),
      });
    }
    data.projekty = data.projekty.filter((item) => item.id !== project.id);
    currentId = null;
    document.getElementById("project-form").hidden = true;
    renderProjects();
    await saveAll();
  }

  async function saveAll() {
    collect();
    const response = await api("/api/tresc", {
      method: "PUT",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(data),
    });
    const result = await response.json();
    setStatus(response.ok ? "Zapisane." : result.blad || "Nie udało się zapisać.");
    return response.ok;
  }

  function normalizeProject(project) {
    if (!Array.isArray(project.role) || !project.role.length) {
      project.role = splitUdzial(project.udzial);
    }
    if (!project.role.length) project.role = [{ rola: "", inni: "" }];
    if (!Array.isArray(project.tworcy)) project.tworcy = [];
    if (!Array.isArray(project.linki) || !project.linki.length) {
      project.linki = project.link ? [project.link] : [""];
    }
  }

  function splitUdzial(value) {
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
        if (current.trim()) parts.push(parseRolePart(current));
        current = "";
        if (rest.startsWith(" oraz ")) index += 5;
        if (rest.startsWith(" and ")) index += 4;
        continue;
      }
      current += char;
    }
    if (current.trim()) parts.push(parseRolePart(current));
    return parts;
  }

  function parseRolePart(value) {
    const text = String(value || "").trim();
    const match = text.match(/^(.*?)\s*\((.*)\)\s*$/);
    if (match) return { rola: match[1].trim(), inni: match[2].trim() };
    return { rola: text, inni: "" };
  }

  function formatUdzial(rows) {
    return (rows || [])
      .map((item) => {
        const role = String(item.rola || "").trim();
        const others = String(item.inni || "").trim();
        if (role && others) return role + " (" + others + ")";
        if (role) return role;
        if (others) return "(" + others + ")";
        return "";
      })
      .filter(Boolean)
      .join(", ");
  }

  function renderRoles(project) {
    const root = document.getElementById("role-list");
    root.replaceChildren();
    const rows = project.role && project.role.length ? project.role : [{ rola: "", inni: "" }];
    rows.forEach((item, index) => {
      const box = document.createElement("div");
      box.className = "role-item";
      box.innerHTML = `
        <button type="button" class="row-drag" aria-label="Przeciągnij, żeby zmienić kolejność">⋮⋮</button>
        <label>Rola <input data-role placeholder="np. Reżyser dźwięku" /></label>
        <label>Osoby, które też to robiły <input data-role-others placeholder="np. Jan Kowalski, Anna Nowak" /></label>
        <button type="button" class="danger">Usuń</button>
      `;
      box.querySelector("[data-role]").value = item.rola || "";
      box.querySelector("[data-role-others]").value = item.inni || "";
      box.querySelector(".danger").addEventListener("click", () => {
        readProjectForm(project);
        project.role.splice(index, 1);
        if (!project.role.length) project.role = [{ rola: "", inni: "" }];
        renderRoles(project);
      });
      root.append(box);
    });
    bindListDrag(root, ".role-item");
  }

  function bindListDrag(root, itemSelector) {
    let dragItem = null;
    root.querySelectorAll(".row-drag").forEach((handle) => {
      handle.addEventListener("pointerdown", (event) => {
        if (event.button !== 0) return;
        event.preventDefault();
        dragItem = handle.closest(itemSelector);
        dragItem.classList.add("is-dragging");
        handle.setPointerCapture(event.pointerId);
      });
      handle.addEventListener("pointermove", (event) => {
        if (!dragItem) return;
        const over = document.elementFromPoint(event.clientX, event.clientY);
        const target = over && over.closest(itemSelector);
        root.querySelectorAll(itemSelector).forEach((item) => {
          item.classList.toggle("is-over", Boolean(target && item === target && item !== dragItem && root.contains(target)));
        });
        if (!target || target === dragItem || !root.contains(target)) return;
        const rect = target.getBoundingClientRect();
        const before = event.clientY < rect.top + rect.height / 2;
        root.insertBefore(dragItem, before ? target : target.nextSibling);
      });
      const finish = () => {
        if (!dragItem) return;
        dragItem.classList.remove("is-dragging");
        root.querySelectorAll(itemSelector).forEach((item) => item.classList.remove("is-over"));
        dragItem = null;
        const project = currentProject();
        if (project) readProjectForm(project);
      };
      handle.addEventListener("pointerup", finish);
      handle.addEventListener("pointercancel", finish);
    });
  }

  function renderCreators(project) {
    const root = document.getElementById("creator-list");
    root.replaceChildren();
    (project.tworcy || []).forEach((item, index) => {
      const box = document.createElement("div");
      box.className = "creator-item";
      box.innerHTML = `
        <button type="button" class="row-drag" aria-label="Przeciągnij, żeby zmienić kolejność">⋮⋮</button>
        <label>Funkcja <input data-creator-role placeholder="np. Reżyser" /></label>
        <label>Imię i nazwisko <input data-creator-name /></label>
        <button type="button" class="danger">Usuń</button>
      `;
      box.querySelector("[data-creator-role]").value = item.rola || "";
      box.querySelector("[data-creator-name]").value = item.osoba || "";
      box.querySelector(".danger").addEventListener("click", () => {
        readProjectForm(project);
        project.tworcy.splice(index, 1);
        renderCreators(project);
      });
      root.append(box);
    });
    bindListDrag(root, ".creator-item");
  }

  function renderLinks(project) {
    const root = document.getElementById("link-list");
    root.replaceChildren();
    const rows = project.linki && project.linki.length ? project.linki : [""];
    rows.forEach((value, index) => {
      const box = document.createElement("div");
      box.className = "link-item";
      box.innerHTML = `
        <label>Link <input data-link placeholder="https://" /></label>
        <button type="button" class="danger">Usuń</button>
      `;
      box.querySelector("[data-link]").value = value || "";
      box.querySelector("button").addEventListener("click", () => {
        project.linki = [...document.querySelectorAll("#link-list [data-link]")].map((input) => input.value.trim());
        project.linki.splice(index, 1);
        if (!project.linki.length) project.linki = [""];
        project.link = project.linki.find(Boolean) || "";
        renderLinks(project);
      });
      root.append(box);
    });
  }

  function otherPinned(projectId) {
    return data.projekty.filter((item) => item.przypiety && item.id !== projectId);
  }

  function onPinToggle() {
    const project = currentProject();
    const checked = document.getElementById("przypiety").checked;
    if (!project || !checked) {
      replacePinnedId = null;
      hidePinSwap();
      return;
    }
    const pinned = otherPinned(project.id);
    if (pinned.length >= 3) showPinSwap(pinned);
    else hidePinSwap();
  }

  function showPinSwap(pinned) {
    const box = document.getElementById("pin-swap");
    const list = document.getElementById("pin-swap-list");
    box.hidden = false;
    list.replaceChildren();
    pinned.forEach((item) => {
      const button = document.createElement("button");
      button.type = "button";
      button.textContent = item.tytul || "Bez tytułu";
      button.classList.toggle("is-on", item.id === replacePinnedId);
      button.addEventListener("click", () => {
        replacePinnedId = item.id;
        showPinSwap(pinned);
        setStatus("Ten projekt zastąpi: " + (item.tytul || "Bez tytułu") + ". Zapisz projekt.");
      });
      list.append(button);
    });
  }

  function hidePinSwap() {
    document.getElementById("pin-swap").hidden = true;
    document.getElementById("pin-swap-list").replaceChildren();
  }

  function cancelPinSwap() {
    replacePinnedId = null;
    document.getElementById("przypiety").checked = false;
    hidePinSwap();
    setStatus("Przypięcie anulowane.");
  }

  function isVideoSrc(src) {
    return /\.(mp4|webm|mov)$/i.test(String(src || ""));
  }

  function setStatus(text) {
    status.textContent = text;
  }
})();
